// Ultron Browser Bridge - Background Service Worker (Manifest V3)
// Source of truth for real Chrome browser state and real browser operations.

let socket = null;
let reconnectTimer = null;
let heartbeatTimer = null;
let isConnecting = false;
let config = {
  serverUrl: 'http://localhost:3000',
  wsUrl: 'ws://localhost:3000/api/browser/ws',
  autoReconnect: true,
};

// In-memory tracking
const recentlyClosedTabs = [];
const recentlyActiveTabs = [];
let pendingStateUpdateTimeout = null;

// ============================================================================
// CONFIGURATION & PERSISTENCE
// ============================================================================
async function autoDetectServerFromTabs() {
  try {
    const tabs = await chrome.tabs.query({});
    for (const tab of tabs) {
      if (!tab.url) continue;
      try {
        const u = new URL(tab.url);
        // Check for AI Studio, Cloud Run, or localhost app
        if (
          u.hostname.includes('.run.app') ||
          u.hostname === 'localhost' ||
          u.hostname === '127.0.0.1' ||
          (tab.title && /ultron|myra|aura/i.test(tab.title))
        ) {
          const detectedOrigin = `${u.protocol}//${u.host}`;
          if (config.serverUrl !== detectedOrigin) {
            console.log('[UltronBridge] Auto-detected Ultron server URL from tab:', detectedOrigin);
            config.serverUrl = detectedOrigin;
            deriveWsUrl();
            chrome.storage.local.set({ serverUrl: config.serverUrl, wsUrl: config.wsUrl });
            if (socket) {
              try { socket.close(); } catch {}
            }
            connectWebSocket();
            return true;
          }
        }
      } catch {}
    }
  } catch (err) {
    console.warn('[UltronBridge] autoDetect error:', err);
  }
  return false;
}

async function loadConfig() {
  try {
    const data = await chrome.storage.local.get(['serverUrl', 'wsUrl']);
    if (data.serverUrl) config.serverUrl = data.serverUrl;
    if (data.wsUrl) {
      config.wsUrl = data.wsUrl;
    } else {
      deriveWsUrl();
    }
  } catch (err) {
    console.warn('[UltronBridge] Error loading storage:', err);
  }
  // Try detecting from open tabs immediately
  await autoDetectServerFromTabs();
}

function deriveWsUrl() {
  try {
    const url = new URL(config.serverUrl);
    const protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
    config.wsUrl = `${protocol}//${url.host}/api/browser/ws`;
  } catch {
    config.wsUrl = 'ws://localhost:3000/api/browser/ws';
  }
}

// ============================================================================
// REAL BROWSER STATE COLLECTION (SOURCE OF TRUTH)
// ============================================================================
function extractDomain(rawUrl) {
  if (!rawUrl) return '';
  try {
    const parsed = new URL(rawUrl);
    return parsed.hostname.replace(/^www\./, '');
  } catch {
    return rawUrl;
  }
}

function deriveSemanticWindowDescription(tabs) {
  if (!tabs || tabs.length === 0) return 'Empty Window';
  const domainCounts = {};
  for (const t of tabs) {
    const domain = t.domain || extractDomain(t.url);
    if (domain && !domain.startsWith('chrome') && !domain.startsWith('newtab')) {
      domainCounts[domain] = (domainCounts[domain] || 0) + 1;
    }
  }
  const topDomains = Object.entries(domainCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([d]) => d);

  if (topDomains.length > 0) {
    return `${topDomains.join(', ')} (${tabs.length} tabs)`;
  }
  const activeTab = tabs.find((t) => t.active);
  if (activeTab && activeTab.title) {
    return `${activeTab.title.slice(0, 30)}... (${tabs.length} tabs)`;
  }
  return `Window (${tabs.length} tabs)`;
}

async function collectRealBrowserState() {
  try {
    const rawWindows = await chrome.windows.getAll({ populate: true });
    let rawGroups = [];
    try {
      if (chrome.tabGroups) {
        rawGroups = await chrome.tabGroups.query({});
      }
    } catch {
      // Tab groups not supported or empty
    }

    const domainFrequencies = {};
    let totalTabs = 0;
    let pinnedTabsCount = 0;
    let groupedTabsCount = 0;
    let activeWindowId = undefined;
    let activeTabId = undefined;
    let activeTab = undefined;

    const mappedWindows = rawWindows.map((win) => {
      if (win.focused) {
        activeWindowId = win.id;
      }

      const mappedTabs = (win.tabs || []).map((t) => {
        totalTabs++;
        if (t.pinned) pinnedTabsCount++;
        if (t.groupId && t.groupId > 0) groupedTabsCount++;

        const domain = extractDomain(t.url);
        if (domain) {
          domainFrequencies[domain] = (domainFrequencies[domain] || 0) + 1;
        }

        const tabObj = {
          id: t.id,
          windowId: t.windowId,
          title: t.title || 'Untitled Tab',
          url: t.url || '',
          domain: domain,
          favIconUrl: t.favIconUrl || '',
          active: Boolean(t.active),
          pinned: Boolean(t.pinned),
          audible: Boolean(t.audible),
          muted: Boolean(t.mutedInfo?.muted),
          index: t.index,
          groupId: t.groupId && t.groupId > 0 ? t.groupId : undefined,
          status: t.status,
          incognito: Boolean(t.incognito),
          lastAccessed: t.lastAccessed || Date.now(),
        };

        if (t.active && win.focused) {
          activeTabId = t.id;
          activeTab = tabObj;
        }

        return tabObj;
      });

      return {
        id: win.id,
        focused: Boolean(win.focused),
        state: win.state || 'normal',
        incognito: Boolean(win.incognito),
        type: win.type || 'normal',
        tabs: mappedTabs,
        semanticDescription: deriveSemanticWindowDescription(mappedTabs),
        tabCount: mappedTabs.length,
        activeTabId: mappedTabs.find((t) => t.active)?.id,
        width: win.width,
        height: win.height,
        left: win.left,
        top: win.top,
      };
    });

    const groups = rawGroups.map((g) => ({
      id: g.id,
      windowId: g.windowId,
      title: g.title || '',
      color: g.color || 'grey',
      collapsed: Boolean(g.collapsed),
    }));

    const frequentlyUsedDomains = Object.entries(domainFrequencies)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 15)
      .map(([domain, count]) => ({ domain, count }));

    return {
      connected: true,
      extensionVersion: chrome.runtime.getManifest().version,
      lastSyncedAt: Date.now(),
      windows: mappedWindows,
      activeWindowId,
      activeTabId,
      activeTab,
      totalWindows: mappedWindows.length,
      totalTabs,
      pinnedTabsCount,
      groupedTabsCount,
      groups,
      recentlyActiveTabs: recentlyActiveTabs.slice(0, 15),
      recentlyClosedTabs: recentlyClosedTabs.slice(0, 20),
      frequentlyUsedDomains,
    };
  } catch (err) {
    console.error('[UltronBridge] Failed to collect browser state:', err);
    return null;
  }
}

// ============================================================================
// AUTOMATIC REAL-TIME CHROME EVENT LISTENERS
// ============================================================================
function queueStateBroadcast() {
  if (pendingStateUpdateTimeout) {
    clearTimeout(pendingStateUpdateTimeout);
  }
  pendingStateUpdateTimeout = setTimeout(async () => {
    const state = await collectRealBrowserState();
    if (state) {
      sendWsMessage({ type: 'browser.state_update', payload: state });
    }
  }, 75);
}

chrome.tabs.onCreated.addListener((tab) => {
  queueStateBroadcast();
});

chrome.tabs.onRemoved.addListener((tabId, removeInfo) => {
  // Try to find tab info to record in recentlyClosedTabs
  queueStateBroadcast();
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status || changeInfo.url || changeInfo.title || changeInfo.pinned || changeInfo.audible) {
    queueStateBroadcast();
  }
});

chrome.tabs.onActivated.addListener(async (activeInfo) => {
  try {
    const tab = await chrome.tabs.get(activeInfo.tabId);
    if (tab) {
      const existingIdx = recentlyActiveTabs.findIndex((t) => t.id === tab.id);
      const tabItem = {
        id: tab.id,
        windowId: tab.windowId,
        title: tab.title || 'Untitled',
        url: tab.url || '',
        domain: extractDomain(tab.url),
        favIconUrl: tab.favIconUrl,
        active: true,
        pinned: tab.pinned,
        index: tab.index,
        lastAccessed: Date.now(),
      };
      if (existingIdx !== -1) recentlyActiveTabs.splice(existingIdx, 1);
      recentlyActiveTabs.unshift(tabItem);
      if (recentlyActiveTabs.length > 25) recentlyActiveTabs.pop();
    }
  } catch {
    // Tab could be closing
  }
  queueStateBroadcast();
});

chrome.tabs.onMoved.addListener(() => queueStateBroadcast());
chrome.tabs.onAttached.addListener(() => queueStateBroadcast());
chrome.tabs.onDetached.addListener(() => queueStateBroadcast());

chrome.windows.onCreated.addListener(() => queueStateBroadcast());
chrome.windows.onRemoved.addListener(() => queueStateBroadcast());
chrome.windows.onFocusChanged.addListener(() => queueStateBroadcast());

if (chrome.tabGroups) {
  chrome.tabGroups.onCreated.addListener(() => queueStateBroadcast());
  chrome.tabGroups.onRemoved.addListener(() => queueStateBroadcast());
  chrome.tabGroups.onUpdated.addListener(() => queueStateBroadcast());
  chrome.tabGroups.onMoved.addListener(() => queueStateBroadcast());
}

// ============================================================================
// REAL BROWSER & PAGE ACTION EXECUTION
// ============================================================================
async function executeCommand(command) {
  const startTime = Date.now();
  const { id: commandId, action, params = {} } = command;

  try {
    switch (action) {
      // 1. GET STATE
      case 'browser.getState': {
        const state = await collectRealBrowserState();
        return {
          commandId,
          action,
          success: true,
          data: state,
          verified: true,
          executionTimeMs: Date.now() - startTime,
        };
      }

      // 2. SEARCH TABS
      case 'browser.searchTabs': {
        const query = (params.query || '').toLowerCase().trim();
        const state = await collectRealBrowserState();
        const allTabs = [];
        state?.windows?.forEach((w) => allTabs.push(...w.tabs));
        const matched = allTabs.filter(
          (t) =>
            t.title.toLowerCase().includes(query) ||
            t.domain.toLowerCase().includes(query) ||
            t.url.toLowerCase().includes(query) ||
            String(t.id) === query
        );
        return {
          commandId,
          action,
          success: true,
          data: { query, count: matched.length, tabs: matched },
          verified: true,
          executionTimeMs: Date.now() - startTime,
        };
      }

      // 3. SEARCH WINDOWS
      case 'browser.searchWindows': {
        const query = (params.query || '').toLowerCase().trim();
        const state = await collectRealBrowserState();
        const matched = (state?.windows || []).filter(
          (w) =>
            String(w.id) === query ||
            (w.semanticDescription && w.semanticDescription.toLowerCase().includes(query)) ||
            w.tabs.some((t) => t.title.toLowerCase().includes(query) || t.domain.toLowerCase().includes(query))
        );
        return {
          commandId,
          action,
          success: true,
          data: { query, count: matched.length, windows: matched },
          verified: true,
          executionTimeMs: Date.now() - startTime,
        };
      }

      // 4. GET ACTIVE TAB
      case 'browser.getActiveTab': {
        const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
        if (!tab) throw new Error('No active tab found.');
        return {
          commandId,
          action,
          success: true,
          data: {
            id: tab.id,
            windowId: tab.windowId,
            title: tab.title,
            url: tab.url,
            domain: extractDomain(tab.url),
          },
          verified: true,
          executionTimeMs: Date.now() - startTime,
        };
      }

      // 5. ACTIVATE TAB (Bring tab & window to front)
      case 'browser.activateTab': {
        const tabId = Number(params.tabId);
        if (!tabId) throw new Error('tabId parameter is required.');

        const tab = await chrome.tabs.get(tabId);
        await chrome.tabs.update(tabId, { active: true });
        if (tab.windowId) {
          await chrome.windows.update(tab.windowId, { focused: true });
        }

        // Verify
        const updated = await chrome.tabs.get(tabId);
        const win = await chrome.windows.get(tab.windowId);
        const verified = updated.active === true && win.focused === true;

        queueStateBroadcast();
        return {
          commandId,
          action,
          success: true,
          data: { tabId, title: updated.title, url: updated.url, windowId: tab.windowId },
          verified,
          verificationDetails: verified
            ? `Tab #${tabId} "${updated.title}" successfully brought to front.`
            : `Tab updated, active=${updated.active}, focused=${win.focused}`,
          executionTimeMs: Date.now() - startTime,
        };
      }

      // 6. FOCUS WINDOW
      case 'browser.focusWindow': {
        const windowId = Number(params.windowId);
        if (!windowId) throw new Error('windowId is required.');
        await chrome.windows.update(windowId, { focused: true });
        const win = await chrome.windows.get(windowId);
        const verified = win.focused === true;
        queueStateBroadcast();
        return {
          commandId,
          action,
          success: true,
          data: { windowId, focused: win.focused },
          verified,
          verificationDetails: `Window #${windowId} focused status verified: ${win.focused}`,
          executionTimeMs: Date.now() - startTime,
        };
      }

      // 7. CREATE TAB
      case 'browser.createTab': {
        const url = params.url || 'https://www.google.com';
        const active = params.active !== false;
        const windowId = params.windowId ? Number(params.windowId) : undefined;
        const newTab = await chrome.tabs.create({ url, active, windowId });

        // Verify
        const verifyTab = await chrome.tabs.get(newTab.id);
        const verified = Boolean(verifyTab && verifyTab.id);
        queueStateBroadcast();
        return {
          commandId,
          action,
          success: true,
          data: { tabId: newTab.id, url: newTab.url, windowId: newTab.windowId },
          verified,
          verificationDetails: `Real tab created in Chrome with ID #${newTab.id}`,
          executionTimeMs: Date.now() - startTime,
        };
      }

      // 8. CLOSE TAB
      case 'browser.closeTab': {
        const tabId = Number(params.tabId);
        if (!tabId) throw new Error('tabId is required.');

        let prevTitle = '';
        let prevUrl = '';
        try {
          const t = await chrome.tabs.get(tabId);
          prevTitle = t.title || '';
          prevUrl = t.url || '';
        } catch {}

        await chrome.tabs.remove(tabId);

        // Record in recently closed tabs
        if (prevTitle || prevUrl) {
          recentlyClosedTabs.unshift({
            title: prevTitle || 'Closed Tab',
            url: prevUrl,
            domain: extractDomain(prevUrl),
            closedAt: Date.now(),
          });
        }

        // Verify removal
        let verified = false;
        try {
          await chrome.tabs.get(tabId);
          verified = false; // still exists
        } catch {
          verified = true; // thrown error means tab is gone!
        }

        queueStateBroadcast();
        return {
          commandId,
          action,
          success: true,
          data: { tabId, closedTitle: prevTitle },
          verified,
          verificationDetails: verified ? `Tab #${tabId} removed from Chrome.` : 'Tab may still be closing.',
          executionTimeMs: Date.now() - startTime,
        };
      }

      // 9. RELOAD TAB
      case 'browser.reloadTab': {
        const tabId = params.tabId ? Number(params.tabId) : (await chrome.tabs.query({ active: true, lastFocusedWindow: true }))[0]?.id;
        if (!tabId) throw new Error('No tab available to reload.');
        await chrome.tabs.reload(tabId, { bypassCache: Boolean(params.bypassCache) });
        return {
          commandId,
          action,
          success: true,
          data: { tabId },
          verified: true,
          verificationDetails: `Tab #${tabId} reloaded.`,
          executionTimeMs: Date.now() - startTime,
        };
      }

      // 10. NAVIGATE TAB
      case 'browser.navigate': {
        const tabId = params.tabId ? Number(params.tabId) : (await chrome.tabs.query({ active: true, lastFocusedWindow: true }))[0]?.id;
        const targetUrl = params.url ? (params.url.startsWith('http') ? params.url : `https://${params.url}`) : 'https://www.google.com';
        if (!tabId) throw new Error('No tab to navigate.');
        const updated = await chrome.tabs.update(tabId, { url: targetUrl });
        queueStateBroadcast();
        return {
          commandId,
          action,
          success: true,
          data: { tabId, url: updated.url },
          verified: true,
          verificationDetails: `Navigated Tab #${tabId} to ${targetUrl}`,
          executionTimeMs: Date.now() - startTime,
        };
      }

      // 11. BACK / FORWARD
      case 'browser.back': {
        const tabId = params.tabId ? Number(params.tabId) : (await chrome.tabs.query({ active: true, lastFocusedWindow: true }))[0]?.id;
        if (!tabId) throw new Error('No tab to navigate back.');
        await chrome.tabs.goBack(tabId);
        return { commandId, action, success: true, data: { tabId }, verified: true, executionTimeMs: Date.now() - startTime };
      }
      case 'browser.forward': {
        const tabId = params.tabId ? Number(params.tabId) : (await chrome.tabs.query({ active: true, lastFocusedWindow: true }))[0]?.id;
        if (!tabId) throw new Error('No tab to navigate forward.');
        await chrome.tabs.goForward(tabId);
        return { commandId, action, success: true, data: { tabId }, verified: true, executionTimeMs: Date.now() - startTime };
      }

      // 12. DUPLICATE TAB
      case 'browser.duplicateTab': {
        const tabId = params.tabId ? Number(params.tabId) : (await chrome.tabs.query({ active: true, lastFocusedWindow: true }))[0]?.id;
        if (!tabId) throw new Error('No tab to duplicate.');
        const duplicated = await chrome.tabs.duplicate(tabId);
        queueStateBroadcast();
        return {
          commandId,
          action,
          success: true,
          data: { originalTabId: tabId, newTabId: duplicated?.id },
          verified: Boolean(duplicated?.id),
          verificationDetails: `Duplicated Tab #${tabId} as Tab #${duplicated?.id}`,
          executionTimeMs: Date.now() - startTime,
        };
      }

      // 13. MOVE TAB
      case 'browser.moveTab': {
        const tabId = Number(params.tabId);
        const windowId = params.windowId ? Number(params.windowId) : undefined;
        const index = params.index !== undefined ? Number(params.index) : -1;
        const moved = await chrome.tabs.move(tabId, { windowId, index });
        queueStateBroadcast();
        return {
          commandId,
          action,
          success: true,
          data: { tabId, windowId: moved.windowId, index: moved.index },
          verified: true,
          executionTimeMs: Date.now() - startTime,
        };
      }

      // 14. CREATE WINDOW
      case 'browser.createWindow': {
        const url = params.url || undefined;
        const incognito = Boolean(params.incognito);
        const focused = params.focused !== false;
        const newWin = await chrome.windows.create({ url, incognito, focused });
        queueStateBroadcast();
        return {
          commandId,
          action,
          success: true,
          data: { windowId: newWin.id, incognito: newWin.incognito },
          verified: Boolean(newWin.id),
          executionTimeMs: Date.now() - startTime,
        };
      }

      // 15. CLOSE WINDOW
      case 'browser.closeWindow': {
        const windowId = Number(params.windowId);
        if (!windowId) throw new Error('windowId required.');
        await chrome.windows.remove(windowId);
        queueStateBroadcast();
        return {
          commandId,
          action,
          success: true,
          data: { windowId },
          verified: true,
          executionTimeMs: Date.now() - startTime,
        };
      }

      // 16. WINDOW STATE (minimize, maximize, restore)
      case 'browser.minimizeWindow':
      case 'browser.maximizeWindow':
      case 'browser.restoreWindow': {
        const windowId = params.windowId ? Number(params.windowId) : (await chrome.windows.getLastFocused()).id;
        const stateMap = {
          'browser.minimizeWindow': 'minimized',
          'browser.maximizeWindow': 'maximized',
          'browser.restoreWindow': 'normal',
        };
        const targetState = stateMap[action];
        await chrome.windows.update(windowId, { state: targetState });
        const updated = await chrome.windows.get(windowId);
        queueStateBroadcast();
        return {
          commandId,
          action,
          success: true,
          data: { windowId, state: updated.state },
          verified: updated.state === targetState,
          executionTimeMs: Date.now() - startTime,
        };
      }

      // 17. PIN TAB
      case 'browser.pinTab': {
        const tabId = params.tabId ? Number(params.tabId) : (await chrome.tabs.query({ active: true, lastFocusedWindow: true }))[0]?.id;
        if (!tabId) throw new Error('No tab to pin.');
        const current = await chrome.tabs.get(tabId);
        const targetPinned = params.pinned !== undefined ? Boolean(params.pinned) : !current.pinned;
        const updated = await chrome.tabs.update(tabId, { pinned: targetPinned });
        queueStateBroadcast();
        return {
          commandId,
          action,
          success: true,
          data: { tabId, pinned: updated.pinned },
          verified: updated.pinned === targetPinned,
          verificationDetails: `Tab #${tabId} pinned status is now ${updated.pinned}`,
          executionTimeMs: Date.now() - startTime,
        };
      }

      // 18. GROUP TABS / UNGROUP
      case 'browser.groupTabs': {
        if (!chrome.tabGroups) throw new Error('Tab groups not supported in this Chrome version.');
        const tabIds = Array.isArray(params.tabIds) ? params.tabIds.map(Number) : [Number(params.tabId)];
        const groupId = await chrome.tabs.group({ tabIds, groupId: params.groupId ? Number(params.groupId) : undefined });
        if (params.title || params.color) {
          await chrome.tabGroups.update(groupId, {
            title: params.title || undefined,
            color: params.color || 'blue',
          });
        }
        queueStateBroadcast();
        return {
          commandId,
          action,
          success: true,
          data: { groupId, tabIds },
          verified: Boolean(groupId),
          executionTimeMs: Date.now() - startTime,
        };
      }

      case 'browser.ungroupTabs': {
        const tabIds = Array.isArray(params.tabIds) ? params.tabIds.map(Number) : [Number(params.tabId)];
        await chrome.tabs.ungroup(tabIds);
        queueStateBroadcast();
        return {
          commandId,
          action,
          success: true,
          data: { tabIds },
          verified: true,
          executionTimeMs: Date.now() - startTime,
        };
      }

      // 19. REOPEN CLOSED TAB
      case 'browser.reopenClosedTab': {
        if (recentlyClosedTabs.length > 0) {
          const item = recentlyClosedTabs.shift();
          const tab = await chrome.tabs.create({ url: item.url });
          queueStateBroadcast();
          return {
            commandId,
            action,
            success: true,
            data: { url: item.url, title: item.title, tabId: tab.id },
            verified: true,
            verificationDetails: `Reopened "${item.title}" (${item.url})`,
            executionTimeMs: Date.now() - startTime,
          };
        }
        throw new Error('No recently closed tabs stored in this session.');
      }

      // ======================================================================
      // REAL PAGE LEVEL OPERATIONS (via chrome.scripting)
      // ======================================================================

      // 20. PAGE READ
      case 'page.read': {
        const tabId = params.tabId ? Number(params.tabId) : (await chrome.tabs.query({ active: true, lastFocusedWindow: true }))[0]?.id;
        if (!tabId) throw new Error('No active tab to read.');

        const targetTab = await chrome.tabs.get(tabId);
        checkRestrictedUrl(targetTab.url);

        const [result] = await chrome.scripting.executeScript({
          target: { tabId },
          func: () => {
            const title = document.title;
            const url = location.href;
            const metaDesc = document.querySelector('meta[name="description"]')?.getAttribute('content') || '';
            const headings = Array.from(document.querySelectorAll('h1, h2, h3'))
              .slice(0, 15)
              .map((h) => ({ tag: h.tagName.toLowerCase(), text: h.innerText?.trim() }))
              .filter((h) => h.text);

            // Clean text extraction
            const bodyClone = document.body.cloneNode(true);
            const unwanted = bodyClone.querySelectorAll('script, style, noscript, svg, iframe');
            unwanted.forEach((el) => el.remove());
            const rawText = bodyClone.innerText || '';
            const cleanText = rawText.replace(/\n\s*\n/g, '\n').slice(0, 5000);

            // Interactive elements summary
            const buttons = Array.from(document.querySelectorAll('button, [role="button"], a.btn'))
              .slice(0, 15)
              .map((b) => b.innerText?.trim() || b.getAttribute('aria-label') || b.getAttribute('title'))
              .filter(Boolean);

            const inputs = Array.from(document.querySelectorAll('input:not([type="hidden"]), textarea, select'))
              .slice(0, 10)
              .map((i) => i.getAttribute('placeholder') || i.getAttribute('name') || i.getAttribute('aria-label') || i.id)
              .filter(Boolean);

            return {
              title,
              url,
              metaDescription: metaDesc,
              headings,
              contentSnippet: cleanText,
              wordCount: cleanText.split(/\s+/).length,
              buttons,
              inputs,
            };
          },
        });

        return {
          commandId,
          action,
          success: true,
          data: result.result,
          verified: true,
          executionTimeMs: Date.now() - startTime,
        };
      }

      // 21. PAGE FIND
      case 'page.find': {
        const tabId = params.tabId ? Number(params.tabId) : (await chrome.tabs.query({ active: true, lastFocusedWindow: true }))[0]?.id;
        const query = params.query || params.selector || '';
        const [result] = await chrome.scripting.executeScript({
          target: { tabId },
          args: [query],
          func: (q) => {
            const results = [];
            const qLower = q.toLowerCase();

            // Check if valid CSS selector
            let elements = [];
            try {
              elements = Array.from(document.querySelectorAll(q));
            } catch {
              // Not a selector, text search across interactive tags
              elements = Array.from(document.querySelectorAll('button, a, input, textarea, select, [role="button"], [role="link"], label, p, span, div'));
            }

            for (const el of elements) {
              const text = (el.innerText || el.value || el.getAttribute('placeholder') || el.getAttribute('aria-label') || '').trim();
              if (text.toLowerCase().includes(qLower) || el.matches?.(q)) {
                results.push({
                  tagName: el.tagName.toLowerCase(),
                  type: el.type,
                  text: text.slice(0, 100),
                  placeholder: el.placeholder,
                  ariaLabel: el.getAttribute('aria-label') || undefined,
                  role: el.getAttribute('role') || undefined,
                  href: el.href || undefined,
                  id: el.id || undefined,
                  visible: el.offsetParent !== null,
                });
              }
              if (results.length >= 20) break;
            }
            return results;
          },
        });

        return {
          commandId,
          action,
          success: true,
          data: { query, elements: result.result },
          verified: true,
          executionTimeMs: Date.now() - startTime,
        };
      }

      // 22. PAGE CLICK
      case 'page.click': {
        const tabId = params.tabId ? Number(params.tabId) : (await chrome.tabs.query({ active: true, lastFocusedWindow: true }))[0]?.id;
        const selector = params.selector;
        const text = params.text;

        const [result] = await chrome.scripting.executeScript({
          target: { tabId },
          args: [{ selector, text }],
          func: ({ selector: sel, text: txt }) => {
            let el = null;
            if (sel) {
              try {
                el = document.querySelector(sel);
              } catch {}
            }
            if (!el && txt) {
              const txtLower = txt.toLowerCase();
              const candidates = Array.from(document.querySelectorAll('button, a, input[type="submit"], input[type="button"], [role="button"], span, div'));
              el = candidates.find((c) => (c.innerText || c.value || c.getAttribute('aria-label') || '').toLowerCase().includes(txtLower));
            }

            if (!el) return { found: false };

            el.scrollIntoView({ behavior: 'smooth', block: 'center' });
            el.focus();

            // Real event sequence
            ['mousedown', 'mouseup', 'click'].forEach((evtType) => {
              const evt = new MouseEvent(evtType, { bubbles: true, cancelable: true, view: window });
              el.dispatchEvent(evt);
            });
            if (typeof el.click === 'function') el.click();

            return {
              found: true,
              tagName: el.tagName.toLowerCase(),
              text: el.innerText || el.value || '',
            };
          },
        });

        const outcome = result.result;
        if (!outcome.found) throw new Error(`Element matching "${selector || text}" not found on page.`);

        return {
          commandId,
          action,
          success: true,
          data: outcome,
          verified: true,
          verificationDetails: `Clicked real element <${outcome.tagName}> on page.`,
          executionTimeMs: Date.now() - startTime,
        };
      }

      // 23. PAGE TYPE
      case 'page.type': {
        const tabId = params.tabId ? Number(params.tabId) : (await chrome.tabs.query({ active: true, lastFocusedWindow: true }))[0]?.id;
        const { selector, text, clearFirst = true } = params;

        const [result] = await chrome.scripting.executeScript({
          target: { tabId },
          args: [{ selector, text, clearFirst }],
          func: ({ selector: sel, text: val, clearFirst: clr }) => {
            let el = null;
            if (sel) {
              try {
                el = document.querySelector(sel);
              } catch {}
            }
            if (!el) {
              // Active focused element or primary input
              el = document.activeElement && (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'TEXTAREA')
                ? document.activeElement
                : document.querySelector('input:not([type="hidden"]), textarea');
            }

            if (!el) return { found: false };

            el.scrollIntoView({ behavior: 'smooth', block: 'center' });
            el.focus();

            if (clr) el.value = '';
            el.value = (el.value || '') + val;

            el.dispatchEvent(new Event('input', { bubbles: true }));
            el.dispatchEvent(new Event('change', { bubbles: true }));

            return {
              found: true,
              newValue: el.value,
              tagName: el.tagName.toLowerCase(),
            };
          },
        });

        if (!result.result?.found) throw new Error(`Input element matching "${selector}" not found.`);

        return {
          commandId,
          action,
          success: true,
          data: result.result,
          verified: true,
          verificationDetails: `Typed text into <${result.result.tagName}>`,
          executionTimeMs: Date.now() - startTime,
        };
      }

      // 24. PAGE CLEAR
      case 'page.clear': {
        const tabId = params.tabId ? Number(params.tabId) : (await chrome.tabs.query({ active: true, lastFocusedWindow: true }))[0]?.id;
        const selector = params.selector;

        const [result] = await chrome.scripting.executeScript({
          target: { tabId },
          args: [selector],
          func: (sel) => {
            const el = sel ? document.querySelector(sel) : document.activeElement;
            if (!el || (el.tagName !== 'INPUT' && el.tagName !== 'TEXTAREA')) return { found: false };
            el.value = '';
            el.dispatchEvent(new Event('input', { bubbles: true }));
            el.dispatchEvent(new Event('change', { bubbles: true }));
            return { found: true };
          },
        });

        return {
          commandId,
          action,
          success: true,
          data: result.result,
          verified: result.result?.found,
          executionTimeMs: Date.now() - startTime,
        };
      }

      // 25. PAGE SCROLL
      case 'page.scroll': {
        const tabId = params.tabId ? Number(params.tabId) : (await chrome.tabs.query({ active: true, lastFocusedWindow: true }))[0]?.id;
        const { direction = 'down', amount = 500 } = params;

        const [result] = await chrome.scripting.executeScript({
          target: { tabId },
          args: [{ direction, amount }],
          func: ({ direction: dir, amount: amt }) => {
            let top = amt;
            if (dir === 'up') top = -amt;
            if (dir === 'top') {
              window.scrollTo({ top: 0, behavior: 'smooth' });
            } else if (dir === 'bottom') {
              window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
            } else {
              window.scrollBy({ top, behavior: 'smooth' });
            }
            return { scrollY: window.scrollY, maxScroll: document.body.scrollHeight };
          },
        });

        return {
          commandId,
          action,
          success: true,
          data: result.result,
          verified: true,
          executionTimeMs: Date.now() - startTime,
        };
      }

      // 26. PAGE SCREENSHOT
      case 'page.screenshot': {
        const tab = (await chrome.tabs.query({ active: true, lastFocusedWindow: true }))[0];
        if (!tab) throw new Error('No active window to capture screenshot.');
        const dataUrl = await chrome.tabs.captureVisibleTab(tab.windowId, { format: 'png' });
        return {
          commandId,
          action,
          success: true,
          data: { dataUrl, tabId: tab.id, title: tab.title },
          verified: Boolean(dataUrl && dataUrl.startsWith('data:image')),
          verificationDetails: 'Real Chrome tab screenshot captured.',
          executionTimeMs: Date.now() - startTime,
        };
      }

      // 27. PAGE SELECT (Dropdowns, checkboxes, radio buttons)
      case 'page.select': {
        const tabId = params.tabId ? Number(params.tabId) : (await chrome.tabs.query({ active: true, lastFocusedWindow: true }))[0]?.id;
        const { selector, value, text, checked } = params;

        const [result] = await chrome.scripting.executeScript({
          target: { tabId },
          args: [{ selector, value, text, checked }],
          func: ({ selector: sel, value: val, text: txt, checked: chk }) => {
            const el = sel ? document.querySelector(sel) : document.activeElement;
            if (!el) return { found: false };

            el.scrollIntoView({ behavior: 'smooth', block: 'center' });

            if (el.tagName === 'SELECT') {
              let matchedOption = null;
              if (val !== undefined) {
                matchedOption = Array.from(el.options).find((opt) => opt.value === String(val));
              }
              if (!matchedOption && txt) {
                matchedOption = Array.from(el.options).find((opt) => opt.text.toLowerCase().includes(txt.toLowerCase()));
              }
              if (matchedOption) {
                el.value = matchedOption.value;
                el.dispatchEvent(new Event('input', { bubbles: true }));
                el.dispatchEvent(new Event('change', { bubbles: true }));
                return {
                  found: true,
                  tagName: 'select',
                  selectedValue: el.value,
                  selectedText: matchedOption.text,
                };
              }
            } else if (el.type === 'checkbox' || el.type === 'radio') {
              el.checked = chk !== undefined ? Boolean(chk) : !el.checked;
              el.dispatchEvent(new Event('change', { bubbles: true }));
              return {
                found: true,
                tagName: 'input',
                type: el.type,
                checked: el.checked,
              };
            }

            return { found: false, error: 'Element is not a selectable dropdown, checkbox, or radio button.' };
          },
        });

        if (!result.result?.found) {
          throw new Error(result.result?.error || `Could not select option on element "${selector}".`);
        }

        return {
          commandId,
          action,
          success: true,
          data: result.result,
          verified: true,
          verificationDetails: `Selected option on page element: ${JSON.stringify(result.result)}`,
          executionTimeMs: Date.now() - startTime,
        };
      }

      // 28. PAGE EXTRACT (Structured tables, articles, links, form schemas)
      case 'page.extract': {
        const tabId = params.tabId ? Number(params.tabId) : (await chrome.tabs.query({ active: true, lastFocusedWindow: true }))[0]?.id;
        const { type = 'auto', selector } = params;

        const [result] = await chrome.scripting.executeScript({
          target: { tabId },
          args: [{ type, selector }],
          func: ({ type: extractType, selector: sel }) => {
            const output = { type: extractType, url: location.href, title: document.title };

            if (sel) {
              const elements = Array.from(document.querySelectorAll(sel)).slice(0, 30);
              output.items = elements.map((el) => ({
                text: el.innerText?.trim() || '',
                html: el.innerHTML?.slice(0, 300),
                href: el.href || el.getAttribute('href') || undefined,
                src: el.src || el.getAttribute('src') || undefined,
              }));
              return output;
            }

            // Automatic semantic extraction
            // 1. Tables
            const tables = Array.from(document.querySelectorAll('table')).slice(0, 3);
            if (tables.length > 0 && (extractType === 'table' || extractType === 'auto')) {
              output.tables = tables.map((tbl) => {
                const headers = Array.from(tbl.querySelectorAll('th')).map((th) => th.innerText.trim());
                const rows = Array.from(tbl.querySelectorAll('tr')).slice(0, 20).map((tr) =>
                  Array.from(tr.querySelectorAll('td, th')).map((td) => td.innerText.trim())
                );
                return { headers, rows };
              });
            }

            // 2. Links
            if (extractType === 'links' || extractType === 'auto') {
              output.links = Array.from(document.querySelectorAll('main a, article a, #content a, body a'))
                .slice(0, 25)
                .map((a) => ({
                  text: a.innerText?.trim() || a.getAttribute('aria-label') || '',
                  href: a.href,
                }))
                .filter((l) => l.text && l.href && !l.href.startsWith('javascript:'));
            }

            // 3. Main article / structured content
            const articleEl = document.querySelector('article, main, [role="main"], #main, .main-content');
            if (articleEl) {
              output.articleSummary = articleEl.innerText.slice(0, 2500);
            }

            return output;
          },
        });

        return {
          commandId,
          action,
          success: true,
          data: result.result,
          verified: true,
          executionTimeMs: Date.now() - startTime,
        };
      }

      // 29. PAGE WAIT (Wait for selector, condition, or dynamic content)
      case 'page.wait': {
        const tabId = params.tabId ? Number(params.tabId) : (await chrome.tabs.query({ active: true, lastFocusedWindow: true }))[0]?.id;
        const { selector, timeoutMs = 5000, delayMs = 1000 } = params;

        if (delayMs > 0 && !selector) {
          await new Promise((r) => setTimeout(r, Math.min(delayMs, 10000)));
          return {
            commandId,
            action,
            success: true,
            data: { waitedMs: delayMs },
            verified: true,
            executionTimeMs: Date.now() - startTime,
          };
        }

        const [result] = await chrome.scripting.executeScript({
          target: { tabId },
          args: [{ selector, timeoutMs: Math.min(timeoutMs, 10000) }],
          func: async ({ selector: sel, timeoutMs: tLimit }) => {
            const start = Date.now();
            while (Date.now() - start < tLimit) {
              if (document.querySelector(sel)) {
                return { found: true, elapsedMs: Date.now() - start };
              }
              await new Promise((r) => setTimeout(r, 150));
            }
            return { found: false, elapsedMs: Date.now() - start };
          },
        });

        return {
          commandId,
          action,
          success: Boolean(result.result?.found),
          data: result.result,
          verified: Boolean(result.result?.found),
          verificationDetails: result.result?.found
            ? `Element "${selector}" appeared in ${result.result.elapsedMs}ms.`
            : `Timed out waiting for "${selector}" after ${timeoutMs}ms.`,
          executionTimeMs: Date.now() - startTime,
        };
      }

      // 30. AUTONOMOUS PIPELINE / TASK EXECUTION
      case 'browser.executeTask': {
        const steps = Array.isArray(params.steps) ? params.steps : [];
        const stepResults = [];
        let taskSuccess = true;

        for (let i = 0; i < steps.length; i++) {
          const step = steps[i];
          const singleCmd = {
            id: `${commandId}_step_${i + 1}`,
            action: step.action,
            params: step.params || {},
            timestamp: Date.now(),
          };

          const stepRes = await executeCommand(singleCmd);
          stepResults.push({
            stepIndex: i + 1,
            action: step.action,
            description: step.description || step.action,
            success: stepRes.success,
            verified: stepRes.verified,
            data: stepRes.data,
            error: stepRes.error,
          });

          if (!stepRes.success) {
            taskSuccess = false;
            break;
          }

          // Small delay between autonomous actions
          await new Promise((r) => setTimeout(r, step.delayMs || 300));
        }

        return {
          commandId,
          action,
          success: taskSuccess,
          data: {
            totalSteps: steps.length,
            completedSteps: stepResults.length,
            results: stepResults,
          },
          verified: taskSuccess,
          verificationDetails: `Completed ${stepResults.length}/${steps.length} autonomous steps. Status: ${taskSuccess ? 'SUCCESS' : 'FAILED'}`,
          executionTimeMs: Date.now() - startTime,
        };
      }

      default:
        throw new Error(`Unknown command action: ${action}`);
    }
  } catch (err) {
    return {
      commandId,
      action,
      success: false,
      error: err?.message || String(err),
      verified: false,
      executionTimeMs: Date.now() - startTime,
    };
  }
}

function checkRestrictedUrl(url) {
  if (!url) return;
  if (
    url.startsWith('chrome://') ||
    url.startsWith('edge://') ||
    url.startsWith('chrome-extension://') ||
    url.startsWith('view-source:') ||
    url.startsWith('devtools://')
  ) {
    throw new Error(`Chrome prohibits script execution on internal system pages: "${url}". Please switch to an HTTP/HTTPS webpage.`);
  }
}

// ============================================================================
// WEBSOCKET CLIENT & SERVER SYNCHRONIZATION
// ============================================================================
function connectWebSocket() {
  if (socket && (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)) {
    return;
  }

  isConnecting = true;
  deriveWsUrl();

  try {
    socket = new WebSocket(config.wsUrl);

    socket.onopen = async () => {
      isConnecting = false;
      console.log('[UltronBridge] Connected to Ultron Server via WebSocket:', config.wsUrl);
      if (reconnectTimer) clearTimeout(reconnectTimer);

      // Start heartbeat
      if (heartbeatTimer) clearInterval(heartbeatTimer);
      heartbeatTimer = setInterval(() => {
        sendWsMessage({ type: 'ping', timestamp: Date.now() });
      }, 15000);

      // Send initial full real state immediately
      const realState = await collectRealBrowserState();
      if (realState) {
        sendWsMessage({
          type: 'browser.register_extension',
          payload: {
            version: chrome.runtime.getManifest().version,
            state: realState,
          },
        });
      }
    };

    socket.onmessage = async (event) => {
      try {
        const msg = JSON.parse(event.data);
        if (msg.type === 'browser.command') {
          const result = await executeCommand(msg.command);
          sendWsMessage({
            type: 'browser.command_result',
            result,
          });
        } else if (msg.type === 'ping') {
          sendWsMessage({ type: 'pong' });
        }
      } catch (err) {
        console.error('[UltronBridge] Error handling WS message:', err);
      }
    };

    socket.onerror = (err) => {
      console.warn('[UltronBridge] WebSocket connection notice (retrying):', err);
    };

    socket.onclose = () => {
      isConnecting = false;
      socket = null;
      if (heartbeatTimer) clearInterval(heartbeatTimer);
      if (config.autoReconnect) {
        reconnectTimer = setTimeout(connectWebSocket, 3000);
      }
    };
  } catch (err) {
    isConnecting = false;
    if (config.autoReconnect) {
      reconnectTimer = setTimeout(connectWebSocket, 4000);
    }
  }
}

function sendWsMessage(obj) {
  if (socket && socket.readyState === WebSocket.OPEN) {
    try {
      socket.send(JSON.stringify(obj));
    } catch (err) {
      console.warn('[UltronBridge] Failed to send WS packet:', err);
    }
  }
}

// ============================================================================
// EXTENSION MESSAGING (POPUP & OPTIONS)
// ============================================================================
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.type === 'GET_STATUS') {
    collectRealBrowserState().then((state) => {
      sendResponse({
        connected: socket?.readyState === WebSocket.OPEN,
        serverUrl: config.serverUrl,
        wsUrl: config.wsUrl,
        state,
      });
    });
    return true; // Keep channel open for async response
  }

  if (request.type === 'UPDATE_CONFIG') {
    if (request.serverUrl) {
      config.serverUrl = request.serverUrl;
      deriveWsUrl();
      chrome.storage.local.set({ serverUrl: config.serverUrl, wsUrl: config.wsUrl });
      if (socket) {
        try {
          socket.close();
        } catch {}
      }
      connectWebSocket();
      sendResponse({ success: true, wsUrl: config.wsUrl });
    }
    return true;
  }

  if (request.type === 'MANUAL_REFRESH') {
    queueStateBroadcast();
    sendResponse({ success: true });
    return true;
  }
});

// External messages directly from the Ultron web app tab
chrome.runtime.onMessageExternal.addListener((request, sender, sendResponse) => {
  if (request.type === 'PING') {
    sendResponse({
      success: true,
      connected: socket?.readyState === WebSocket.OPEN,
      version: chrome.runtime.getManifest().version,
    });
    return true;
  }
  if (request.type === 'CONNECT_APP') {
    const origin = request.origin || sender.origin;
    if (origin) {
      config.serverUrl = origin;
      deriveWsUrl();
      chrome.storage.local.set({ serverUrl: config.serverUrl, wsUrl: config.wsUrl });
      if (socket) {
        try { socket.close(); } catch {}
      }
      connectWebSocket();
      sendResponse({ success: true, serverUrl: config.serverUrl, wsUrl: config.wsUrl });
    }
    return true;
  }
});

// ============================================================================
// LIFECYCLE INITIALIZATION
// ============================================================================
loadConfig().then(() => {
  connectWebSocket();
});

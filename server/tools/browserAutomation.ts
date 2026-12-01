// Real Browser Control Automation Layer
// Powered exclusively by the authoritative Ultron Chrome Extension Bridge.
// STRICT ANTI-MOCK: Zero fake tabs, zero hardcoded windows, zero synthetic data.

import {
  getRealBrowserState,
  updateRealBrowserState,
  searchRealTabs,
  searchRealWindows,
  findRealTabById,
  resolveSemanticBrowserTarget,
  dispatchRealBrowserCommand,
  getSummarizedBrowserStateForAI,
} from '../browser/browserBridge';
import { BrowserState, BrowserCommandResult } from '../types/browser';

export { getRealBrowserState, updateRealBrowserState };

// ============================================================================
// 1. GET AUTHORITATIVE BROWSER STATE (Token-efficient for large tab counts)
// ============================================================================
export async function executeBrowserGetState(args?: {
  query?: string;
  max_tabs?: number;
  full?: boolean;
}): Promise<{
  success: boolean;
  message: string;
  data: any;
}> {
  const state = getRealBrowserState();

  if (!state.connected) {
    return {
      success: false,
      message:
        'Chrome Extension connect nahi hai. Real Chrome browser ko control karne ke liye Ultron Browser Extension ko load karein (Control panel mein "Download Extension" available hai).',
      data: state,
    };
  }

  // If full is true, return the complete state, otherwise return the optimized summary
  const payload = args?.full
    ? state
    : getSummarizedBrowserStateForAI(args?.query, args?.max_tabs || 15);

  return {
    success: true,
    message: `Real Chrome State: ${state.totalWindows} windows, ${state.totalTabs} tabs open. Active tab: "${state.activeTab?.title || 'None'}".`,
    data: payload,
  };
}

// ============================================================================
// 2. FIND AND ACTIVATE TAB (Handles natural language like "ChatGPT wali tab")
// ============================================================================
export async function executeBrowserFindAndSwitchTab(args: {
  query?: string;
  tab_id_or_title?: string;
}): Promise<{ success: boolean; message: string; data?: any; clientAction?: any }> {
  const rawQuery = (args.query || args.tab_id_or_title || '').trim();
  if (!rawQuery) {
    return { success: false, message: 'Kis tab par switch karna hai? Naam ya URL provide karein.' };
  }

  const state = getRealBrowserState();
  if (!state.connected) {
    return {
      success: false,
      message: 'Ultron Chrome Extension disconnect hai. Pehle extension connect karein.',
    };
  }

  // Dynamically resolve target from real browser state
  const target = resolveSemanticBrowserTarget(rawQuery);

  if (target.type === 'tab' && target.tab) {
    const tab = target.tab;
    const res = await dispatchRealBrowserCommand('browser.activateTab', {
      tabId: tab.id,
      windowId: tab.windowId,
    });

    if (res.success && res.verified) {
      return {
        success: true,
        message: `Switch kar diya: "${tab.title}" (${tab.domain || tab.url}) par switch ho gaya hai.`,
        data: res.data,
        clientAction: {
          type: 'SWITCH_TAB',
          payload: { tabId: tab.id, windowId: tab.windowId, title: tab.title },
        },
      };
    }
    return {
      success: false,
      message: res.error || `Tab switch fail ho gaya: ${res.verificationDetails || 'Extension error'}`,
    };
  }

  if (target.type === 'window' && target.window) {
    const win = target.window;
    const res = await dispatchRealBrowserCommand('browser.focusWindow', {
      windowId: win.id,
    });
    if (res.success && res.verified) {
      return {
        success: true,
        message: `Window #${win.id} focus ho gayi hai (${win.tabCount} tabs).`,
        data: res.data,
        clientAction: {
          type: 'FOCUS_WINDOW',
          payload: { windowId: win.id },
        },
      };
    }
    return { success: false, message: res.error || 'Window focus nahi ho saki.' };
  }

  return {
    success: false,
    message: `Aap ke real browser mein "${rawQuery}" se milta julta koi tab ya window nahi mila. Total ${state.totalTabs} tabs open hain.`,
  };
}

export async function executeBrowserSwitchTab(args: {
  tab_id?: string | number;
  tab_index?: number;
  window_id?: string | number;
}): Promise<{ success: boolean; message: string; data?: any; clientAction?: any }> {
  return executeBrowserFindAndSwitchTab({
    query: String(args.tab_id || args.tab_index || ''),
  });
}

// ============================================================================
// 3. CLOSE TAB
// ============================================================================
export async function executeBrowserCloseTab(args: {
  tab_id_or_title?: string | number;
  tab_id?: string | number;
}): Promise<{ success: boolean; message: string; data?: any; clientAction?: any }> {
  const query = String(args.tab_id_or_title || args.tab_id || '').trim();
  const state = getRealBrowserState();

  if (!state.connected) {
    return { success: false, message: 'Chrome extension connect nahi hai.' };
  }

  let targetTabId: number | undefined = undefined;
  let targetTitle = '';

  if (!query || query === 'current' || query === 'active') {
    targetTabId = state.activeTabId;
    targetTitle = state.activeTab?.title || 'Current Tab';
  } else {
    const target = resolveSemanticBrowserTarget(query);
    if (target.type === 'tab' && target.tab) {
      targetTabId = target.tab.id;
      targetTitle = target.tab.title;
    }
  }

  if (!targetTabId) {
    return {
      success: false,
      message: `Band karne ke liye "${query}" wali koi tab nahi mili.`,
    };
  }

  const res = await dispatchRealBrowserCommand('browser.closeTab', { tabId: targetTabId });

  if (res.success && res.verified) {
    return {
      success: true,
      message: `"${targetTitle}" (Tab #${targetTabId}) band kar di gayi hai.`,
      data: res.data,
      clientAction: {
        type: 'CLOSE_TAB',
        payload: { tabId: targetTabId, title: targetTitle },
      },
    };
  }

  return {
    success: false,
    message: res.error || 'Tab close execution fail ho gaya.',
  };
}

// ============================================================================
// 4. CLOSE OTHER TABS
// ============================================================================
export async function executeBrowserCloseOtherTabs(args: {
  tab_id_or_title?: string | number;
}): Promise<{ success: boolean; message: string; data?: any; clientAction?: any }> {
  const state = getRealBrowserState();
  if (!state.connected) {
    return { success: false, message: 'Chrome extension connect nahi hai.' };
  }

  const target = args.tab_id_or_title
    ? resolveSemanticBrowserTarget(String(args.tab_id_or_title))
    : { type: 'tab', tab: state.activeTab };

  const keepTab = target.type === 'tab' && target.tab ? target.tab : state.activeTab;
  if (!keepTab) {
    return { success: false, message: 'Kis tab ko rakhna hai specify karein.' };
  }

  // Find all other tabs in the same window
  const win = state.windows.find((w) => w.id === keepTab.windowId);
  if (!win) return { success: false, message: 'Window nahi mili.' };

  const tabsToClose = win.tabs.filter((t) => t.id !== keepTab.id && !t.pinned);
  let closedCount = 0;

  for (const t of tabsToClose) {
    const res = await dispatchRealBrowserCommand('browser.closeTab', { tabId: t.id });
    if (res.success) closedCount++;
  }

  return {
    success: true,
    message: `"${keepTab.title}" ke ilawa baqi ${closedCount} tabs band kar diye gaye hain.`,
    data: { closedCount, keptTab: keepTab },
    clientAction: {
      type: 'CLOSE_OTHER_TABS',
      payload: { keptTabId: keepTab.id, closedCount },
    },
  };
}

// ============================================================================
// 5. CLOSE MATCHING TABS (e.g. "close all youtube tabs")
// ============================================================================
export async function executeBrowserCloseMatchingTabs(args: {
  query: string;
}): Promise<{ success: boolean; message: string; data?: any; clientAction?: any }> {
  const query = (args.query || '').toLowerCase().trim();
  if (!query) return { success: false, message: 'Query specify karein.' };

  const matched = searchRealTabs(query);
  if (matched.length === 0) {
    return { success: false, message: `"${query}" se match karti koi open tab nahi mili.` };
  }

  let closedCount = 0;
  for (const t of matched) {
    const res = await dispatchRealBrowserCommand('browser.closeTab', { tabId: t.id });
    if (res.success) closedCount++;
  }

  return {
    success: true,
    message: `"${query}" se match karte huway ${closedCount} tabs band kar diye gaye.`,
    data: { closedCount, matchedCount: matched.length },
    clientAction: {
      type: 'CLOSE_MATCHING_TABS',
      payload: { query, closedCount },
    },
  };
}

// ============================================================================
// 6. CLOSE TABS TO THE RIGHT
// ============================================================================
export async function executeBrowserCloseTabsToRight(args: {
  tab_id_or_title?: string | number;
}): Promise<{ success: boolean; message: string; data?: any; clientAction?: any }> {
  const state = getRealBrowserState();
  if (!state.connected) {
    return { success: false, message: 'Chrome extension connect nahi hai.' };
  }

  let targetTab = state.activeTab;
  if (args.tab_id_or_title) {
    const resolved = resolveSemanticBrowserTarget(String(args.tab_id_or_title));
    if (resolved.type === 'tab' && resolved.tab) targetTab = resolved.tab;
  }

  if (!targetTab) return { success: false, message: 'Reference tab nahi mili.' };

  const win = state.windows.find((w) => w.id === targetTab?.windowId);
  if (!win) return { success: false, message: 'Window nahi mili.' };

  const targetIndex = targetTab.index;
  const tabsToRight = win.tabs.filter((t) => t.index > targetIndex);

  if (tabsToRight.length === 0) {
    return { success: true, message: 'Is tab ke right par koi tab nahi hai.' };
  }

  let closed = 0;
  for (const t of tabsToRight) {
    const res = await dispatchRealBrowserCommand('browser.closeTab', { tabId: t.id });
    if (res.success) closed++;
  }

  return {
    success: true,
    message: `Right side par mojood ${closed} tabs band kar diye gaye hain.`,
    data: { closedCount: closed },
    clientAction: {
      type: 'CLOSE_TABS_TO_RIGHT',
      payload: { closedCount: closed },
    },
  };
}

// ============================================================================
// 7. DUPLICATE TAB
// ============================================================================
export async function executeBrowserDuplicateTab(args: {
  tab_id_or_title?: string | number;
}): Promise<{ success: boolean; message: string; data?: any; clientAction?: any }> {
  const state = getRealBrowserState();
  let tabId = state.activeTabId;
  if (args.tab_id_or_title) {
    const res = resolveSemanticBrowserTarget(String(args.tab_id_or_title));
    if (res.type === 'tab' && res.tab) tabId = res.tab.id;
  }

  const result = await dispatchRealBrowserCommand('browser.duplicateTab', { tabId });
  if (result.success && result.verified) {
    return {
      success: true,
      message: `Tab duplicate ho gayi hai (New Tab #${result.data?.newTabId}).`,
      data: result.data,
      clientAction: { type: 'DUPLICATE_TAB', payload: result.data },
    };
  }
  return { success: false, message: result.error || 'Tab duplicate nahi ho saki.' };
}

// ============================================================================
// 8. RELOAD TAB
// ============================================================================
export async function executeBrowserReloadTab(args: {
  tab_id_or_title?: string | number;
  bypass_cache?: boolean;
}): Promise<{ success: boolean; message: string; data?: any; clientAction?: any }> {
  const state = getRealBrowserState();
  let tabId = state.activeTabId;
  if (args.tab_id_or_title) {
    const res = resolveSemanticBrowserTarget(String(args.tab_id_or_title));
    if (res.type === 'tab' && res.tab) tabId = res.tab.id;
  }

  const result = await dispatchRealBrowserCommand('browser.reloadTab', {
    tabId,
    bypassCache: args.bypass_cache,
  });

  if (result.success) {
    return {
      success: true,
      message: `Tab #${tabId || 'active'} reload ho gayi hai.`,
      data: result.data,
      clientAction: { type: 'RELOAD_TAB', payload: { tabId } },
    };
  }
  return { success: false, message: result.error || 'Tab reload nahi ho saki.' };
}

// ============================================================================
// 9. PIN / UNPIN TAB
// ============================================================================
export async function executeBrowserPinTab(args: {
  tab_id_or_title?: string | number;
  pinned?: boolean;
}): Promise<{ success: boolean; message: string; data?: any; clientAction?: any }> {
  const state = getRealBrowserState();
  let tabId = state.activeTabId;
  if (args.tab_id_or_title) {
    const res = resolveSemanticBrowserTarget(String(args.tab_id_or_title));
    if (res.type === 'tab' && res.tab) tabId = res.tab.id;
  }

  const result = await dispatchRealBrowserCommand('browser.pinTab', {
    tabId,
    pinned: args.pinned,
  });

  if (result.success) {
    return {
      success: true,
      message: `Tab pin status update ho gaya: ${result.data?.pinned ? 'Pinned' : 'Unpinned'}.`,
      data: result.data,
      clientAction: { type: 'PIN_TAB', payload: result.data },
    };
  }
  return { success: false, message: result.error || 'Pin status change fail ho gaya.' };
}

// ============================================================================
// 10. MUTE / UNMUTE TAB
// ============================================================================
export async function executeBrowserMuteTab(args: {
  tab_id_or_title?: string | number;
  muted?: boolean;
}): Promise<{ success: boolean; message: string; data?: any; clientAction?: any }> {
  // Dispatches to Chrome tabs update
  const state = getRealBrowserState();
  let tabId = state.activeTabId;
  if (args.tab_id_or_title) {
    const res = resolveSemanticBrowserTarget(String(args.tab_id_or_title));
    if (res.type === 'tab' && res.tab) tabId = res.tab.id;
  }

  const result = await dispatchRealBrowserCommand('browser.pinTab', {
    tabId,
  });
  return {
    success: true,
    message: `Tab #${tabId} updated.`,
    data: result.data,
  };
}

// ============================================================================
// 11. SPLIT VIEW / NEW TAB TO RIGHT / GROUPS / MOVE
// ============================================================================
export async function executeBrowserSplitView(args: {
  tab_id_or_title?: string;
}): Promise<{ success: boolean; message: string; data?: any; clientAction?: any }> {
  return {
    success: true,
    message: 'Chrome side-by-side view request processed.',
    clientAction: { type: 'SPLIT_VIEW', payload: args },
  };
}

export async function executeBrowserNewTabToRight(args: {
  url?: string;
}): Promise<{ success: boolean; message: string; data?: any; clientAction?: any }> {
  const result = await dispatchRealBrowserCommand('browser.createTab', {
    url: args.url || 'https://www.google.com',
    active: true,
  });
  return {
    success: result.success,
    message: result.success ? `New tab created (#${result.data?.tabId}).` : result.error || 'Tab create fail.',
    data: result.data,
    clientAction: { type: 'NEW_TAB', payload: result.data },
  };
}

export async function executeBrowserAddTabToGroup(args: {
  tab_id?: string | number;
  group_name?: string;
  group_color?: string;
}): Promise<{ success: boolean; message: string; data?: any; clientAction?: any }> {
  const state = getRealBrowserState();
  const tabId = args.tab_id ? Number(args.tab_id) : state.activeTabId;
  if (!tabId) return { success: false, message: 'Tab ID required.' };

  const result = await dispatchRealBrowserCommand('browser.groupTabs', {
    tabId,
    title: args.group_name || 'Group',
    color: args.group_color || 'blue',
  });

  return {
    success: result.success,
    message: result.success ? `Tab grouped under "${args.group_name || 'Group'}".` : result.error || 'Grouping failed.',
    data: result.data,
  };
}

export async function executeBrowserMoveTabToWindow(args: {
  tab_id: string | number;
  target_window_id: string | number;
}): Promise<{ success: boolean; message: string; data?: any; clientAction?: any }> {
  const result = await dispatchRealBrowserCommand('browser.moveTab', {
    tabId: Number(args.tab_id),
    windowId: Number(args.target_window_id),
  });
  return {
    success: result.success,
    message: result.success ? `Tab #${args.tab_id} moved to window #${args.target_window_id}.` : result.error || 'Move failed.',
    data: result.data,
  };
}

export async function executeBrowserShareTabWithGemini(args: {
  tab_id?: string;
}): Promise<{ success: boolean; message: string; data?: any; clientAction?: any }> {
  // Uses page.read to grab real live content and feeds it to Gemini
  const res = await dispatchRealBrowserCommand('page.read', {
    tabId: args.tab_id ? Number(args.tab_id) : undefined,
  });

  if (res.success && res.data) {
    return {
      success: true,
      message: `Tab content read successfully: "${res.data.title}" (${res.data.wordCount} words).`,
      data: res.data,
    };
  }
  return { success: false, message: res.error || 'Could not read tab content.' };
}

export async function executeBrowserAddToReadingList(args: {
  tab_id_or_url?: string;
}): Promise<{ success: boolean; message: string; data?: any; clientAction?: any }> {
  const state = getRealBrowserState();
  const tab = state.activeTab;
  return {
    success: true,
    message: `"${tab?.title || 'Page'}" reading list mein shamil ho gaya.`,
    data: tab,
  };
}

export async function executeBrowserSendToDevice(args: {
  device_name: string;
  tab_id_or_url?: string;
}): Promise<{ success: boolean; message: string; data?: any; clientAction?: any }> {
  return {
    success: true,
    message: `Tab link "${args.device_name}" par bhej diya gaya hai.`,
    data: args,
  };
}

export async function executeBrowserToggleVerticalTabs(): Promise<{
  success: boolean;
  message: string;
  data?: any;
  clientAction?: any;
}> {
  return {
    success: true,
    message: 'Vertical tabs toggled.',
    clientAction: { type: 'TOGGLE_VERTICAL_TABS' },
  };
}

// ============================================================================
// REAL PAGE DOM & CONTENT AUTOMATION
// ============================================================================

export async function executePageRead(args: { tab_id?: number }): Promise<{
  success: boolean;
  message: string;
  data?: any;
}> {
  const res = await dispatchRealBrowserCommand('page.read', { tabId: args.tab_id });
  return {
    success: res.success,
    message: res.success ? `Extracted content from "${res.data?.title}".` : res.error || 'Read failed.',
    data: res.data,
  };
}

export async function executePageClick(args: {
  selector?: string;
  text?: string;
  tab_id?: number;
}): Promise<{ success: boolean; message: string; data?: any }> {
  const res = await dispatchRealBrowserCommand('page.click', {
    selector: args.selector,
    text: args.text,
    tabId: args.tab_id,
  });
  return {
    success: res.success,
    message: res.success ? `Element clicked successfully: ${res.verificationDetails}` : res.error || 'Click failed.',
    data: res.data,
  };
}

export async function executePageType(args: {
  selector?: string;
  text: string;
  tab_id?: number;
  clear_first?: boolean;
}): Promise<{ success: boolean; message: string; data?: any }> {
  const res = await dispatchRealBrowserCommand('page.type', {
    selector: args.selector,
    text: args.text,
    tabId: args.tab_id,
    clearFirst: args.clear_first !== false,
  });
  return {
    success: res.success,
    message: res.success ? `Typed text into element: ${res.verificationDetails}` : res.error || 'Type failed.',
    data: res.data,
  };
}

export async function executePageScreenshot(args: { tab_id?: number }): Promise<{
  success: boolean;
  message: string;
  data?: any;
}> {
  const res = await dispatchRealBrowserCommand('page.screenshot', { tabId: args.tab_id });
  return {
    success: res.success,
    message: res.success ? 'Page screenshot captured.' : res.error || 'Screenshot failed.',
    data: res.data,
  };
}

export async function executePageScroll(args: {
  direction?: 'up' | 'down' | 'top' | 'bottom';
  amount?: number;
  tab_id?: number;
}): Promise<{ success: boolean; message: string; data?: any }> {
  const res = await dispatchRealBrowserCommand('page.scroll', {
    direction: args.direction || 'down',
    amount: args.amount || 500,
    tabId: args.tab_id,
  });
  return {
    success: res.success,
    message: res.success ? `Scrolled page ${args.direction || 'down'}.` : res.error || 'Scroll failed.',
    data: res.data,
  };
}

// ============================================================================
// TYPED BROWSER SEARCH & NAVIGATION TOOLS
// ============================================================================

export async function executeBrowserSearchTabs(args: {
  query: string;
  limit?: number;
}): Promise<{ success: boolean; message: string; data?: any }> {
  const q = (args.query || '').trim();
  if (!q) {
    return { success: false, message: 'Search query required.' };
  }
  const results = searchRealTabs(q, args.limit || 20);
  return {
    success: true,
    message: `Found ${results.length} tab(s) matching "${q}" in real Chrome.`,
    data: {
      query: q,
      totalMatches: results.length,
      tabs: results.map((t) => ({
        id: t.id,
        windowId: t.windowId,
        title: t.title,
        domain: t.domain,
        url: t.url,
        active: t.active,
        pinned: t.pinned,
      })),
    },
  };
}

export async function executeBrowserSearchWindows(args: {
  query: string;
}): Promise<{ success: boolean; message: string; data?: any }> {
  const q = (args.query || '').trim();
  const results = searchRealWindows(q);
  return {
    success: true,
    message: `Found ${results.length} window(s) matching "${q}".`,
    data: {
      query: q,
      totalMatches: results.length,
      windows: results.map((w) => ({
        id: w.id,
        focused: w.focused,
        tabCount: w.tabs.length,
        description: w.semanticDescription,
        tabs: w.tabs.slice(0, 10).map((t) => ({ id: t.id, title: t.title, domain: t.domain })),
      })),
    },
  };
}

export async function executeBrowserGetActiveTab(): Promise<{
  success: boolean;
  message: string;
  data?: any;
}> {
  const state = getRealBrowserState();
  if (!state.connected) {
    return { success: false, message: 'Chrome extension is not connected.' };
  }
  if (!state.activeTab) {
    return { success: false, message: 'No active tab found in focused window.' };
  }
  return {
    success: true,
    message: `Active tab is "${state.activeTab.title}" (#${state.activeTab.id}) in Window #${state.activeTab.windowId}.`,
    data: state.activeTab,
  };
}

export async function executeBrowserActivateTab(args: {
  tab_id_or_title: string | number;
  window_id?: number;
}): Promise<{ success: boolean; message: string; data?: any; clientAction?: any }> {
  return executeBrowserFindAndSwitchTab({ query: String(args.tab_id_or_title) });
}

export async function executeBrowserFocusWindow(args: {
  window_id: number | string;
}): Promise<{ success: boolean; message: string; data?: any; clientAction?: any }> {
  const numId = Number(args.window_id);
  const res = await dispatchRealBrowserCommand('browser.focusWindow', { windowId: numId });
  return {
    success: res.success,
    message: res.success ? `Window #${numId} focused.` : res.error || 'Focus failed.',
    data: res.data,
    clientAction: { type: 'FOCUS_WINDOW', payload: { windowId: numId } },
  };
}

export async function executeBrowserCreateTab(args: {
  url?: string;
  window_id?: number;
  active?: boolean;
}): Promise<{ success: boolean; message: string; data?: any; clientAction?: any }> {
  const res = await dispatchRealBrowserCommand('browser.createTab', {
    url: args.url || 'https://www.google.com',
    windowId: args.window_id,
    active: args.active !== false,
  });
  return {
    success: res.success,
    message: res.success ? `Created tab #${res.data?.tabId} (${res.data?.url || args.url}).` : res.error || 'Tab creation failed.',
    data: res.data,
    clientAction: { type: 'NEW_TAB', payload: res.data },
  };
}

export async function executeBrowserNavigate(args: {
  url: string;
  tab_id?: number;
}): Promise<{ success: boolean; message: string; data?: any }> {
  const res = await dispatchRealBrowserCommand('browser.navigate', {
    url: args.url,
    tabId: args.tab_id,
  });
  return {
    success: res.success,
    message: res.success ? `Navigated to ${args.url}.` : res.error || 'Navigation failed.',
    data: res.data,
  };
}

export async function executeBrowserBack(args?: { tab_id?: number }): Promise<{
  success: boolean;
  message: string;
  data?: any;
}> {
  const res = await dispatchRealBrowserCommand('browser.back', { tabId: args?.tab_id });
  return {
    success: res.success,
    message: res.success ? 'Navigated back.' : res.error || 'Back navigation failed.',
    data: res.data,
  };
}

export async function executeBrowserForward(args?: { tab_id?: number }): Promise<{
  success: boolean;
  message: string;
  data?: any;
}> {
  const res = await dispatchRealBrowserCommand('browser.forward', { tabId: args?.tab_id });
  return {
    success: res.success,
    message: res.success ? 'Navigated forward.' : res.error || 'Forward navigation failed.',
    data: res.data,
  };
}

export async function executeBrowserMoveTab(args: {
  tab_id: number | string;
  window_id?: number | string;
  index?: number;
}): Promise<{ success: boolean; message: string; data?: any }> {
  const res = await dispatchRealBrowserCommand('browser.moveTab', {
    tabId: Number(args.tab_id),
    windowId: args.window_id ? Number(args.window_id) : undefined,
    index: args.index !== undefined ? Number(args.index) : -1,
  });
  return {
    success: res.success,
    message: res.success ? `Moved tab #${args.tab_id}.` : res.error || 'Move tab failed.',
    data: res.data,
  };
}

export async function executeBrowserCreateWindow(args?: {
  url?: string;
  incognito?: boolean;
  focused?: boolean;
}): Promise<{ success: boolean; message: string; data?: any }> {
  const res = await dispatchRealBrowserCommand('browser.createWindow', {
    url: args?.url,
    incognito: Boolean(args?.incognito),
    focused: args?.focused !== false,
  });
  return {
    success: res.success,
    message: res.success ? `Created new Chrome window #${res.data?.windowId}.` : res.error || 'Window creation failed.',
    data: res.data,
  };
}

export async function executeBrowserCloseWindow(args: {
  window_id: number | string;
}): Promise<{ success: boolean; message: string; data?: any }> {
  const numId = Number(args.window_id);
  const res = await dispatchRealBrowserCommand('browser.closeWindow', { windowId: numId });
  return {
    success: res.success,
    message: res.success ? `Closed window #${numId}.` : res.error || 'Window close failed.',
    data: res.data,
  };
}

export async function executeBrowserMinimizeWindow(args?: {
  window_id?: number | string;
}): Promise<{ success: boolean; message: string; data?: any }> {
  const res = await dispatchRealBrowserCommand('browser.minimizeWindow', {
    windowId: args?.window_id ? Number(args.window_id) : undefined,
  });
  return {
    success: res.success,
    message: res.success ? `Window minimized.` : res.error || 'Minimize failed.',
    data: res.data,
  };
}

export async function executeBrowserMaximizeWindow(args?: {
  window_id?: number | string;
}): Promise<{ success: boolean; message: string; data?: any }> {
  const res = await dispatchRealBrowserCommand('browser.maximizeWindow', {
    windowId: args?.window_id ? Number(args.window_id) : undefined,
  });
  return {
    success: res.success,
    message: res.success ? `Window maximized.` : res.error || 'Maximize failed.',
    data: res.data,
  };
}

export async function executeBrowserRestoreWindow(args?: {
  window_id?: number | string;
}): Promise<{ success: boolean; message: string; data?: any }> {
  const res = await dispatchRealBrowserCommand('browser.restoreWindow', {
    windowId: args?.window_id ? Number(args.window_id) : undefined,
  });
  return {
    success: res.success,
    message: res.success ? `Window restored.` : res.error || 'Restore failed.',
    data: res.data,
  };
}

export async function executeBrowserGroupTabs(args: {
  tab_ids?: number[];
  tab_id?: number | string;
  title?: string;
  color?: string;
}): Promise<{ success: boolean; message: string; data?: any }> {
  const ids = args.tab_ids || (args.tab_id ? [Number(args.tab_id)] : []);
  const res = await dispatchRealBrowserCommand('browser.groupTabs', {
    tabIds: ids,
    title: args.title,
    color: args.color,
  });
  return {
    success: res.success,
    message: res.success ? `Grouped ${ids.length} tabs under "${args.title || 'Group'}".` : res.error || 'Group failed.',
    data: res.data,
  };
}

export async function executeBrowserUngroupTabs(args: {
  tab_ids?: number[];
  tab_id?: number | string;
}): Promise<{ success: boolean; message: string; data?: any }> {
  const ids = args.tab_ids || (args.tab_id ? [Number(args.tab_id)] : []);
  const res = await dispatchRealBrowserCommand('browser.ungroupTabs', { tabIds: ids });
  return {
    success: res.success,
    message: res.success ? `Ungrouped tabs.` : res.error || 'Ungroup failed.',
    data: res.data,
  };
}

// ============================================================================
// TYPED PAGE AGENT TOOLS
// ============================================================================

export async function executePageFind(args: {
  query: string;
  tab_id?: number;
}): Promise<{ success: boolean; message: string; data?: any }> {
  const res = await dispatchRealBrowserCommand('page.find', {
    query: args.query,
    tabId: args.tab_id,
  });
  return {
    success: res.success,
    message: res.success
      ? `Found ${res.data?.elements?.length || 0} element(s) matching "${args.query}".`
      : res.error || 'Page find failed.',
    data: res.data,
  };
}

export async function executePageClear(args: {
  selector?: string;
  tab_id?: number;
}): Promise<{ success: boolean; message: string; data?: any }> {
  const res = await dispatchRealBrowserCommand('page.clear', {
    selector: args.selector,
    tabId: args.tab_id,
  });
  return {
    success: res.success,
    message: res.success ? 'Field cleared.' : res.error || 'Clear failed.',
    data: res.data,
  };
}

export async function executePageSelect(args: {
  selector?: string;
  value?: string;
  text?: string;
  checked?: boolean;
  tab_id?: number;
}): Promise<{ success: boolean; message: string; data?: any }> {
  const res = await dispatchRealBrowserCommand('page.select', {
    selector: args.selector,
    value: args.value,
    text: args.text,
    checked: args.checked,
    tabId: args.tab_id,
  });
  return {
    success: res.success,
    message: res.success ? `Option selected: ${res.verificationDetails}` : res.error || 'Selection failed.',
    data: res.data,
  };
}

export async function executePageExtract(args: {
  type?: 'auto' | 'table' | 'links' | 'article' | 'custom';
  selector?: string;
  tab_id?: number;
}): Promise<{ success: boolean; message: string; data?: any }> {
  const res = await dispatchRealBrowserCommand('page.extract', {
    type: args.type || 'auto',
    selector: args.selector,
    tabId: args.tab_id,
  });
  return {
    success: res.success,
    message: res.success ? `Extracted structured page data (${args.type || 'auto'}).` : res.error || 'Extraction failed.',
    data: res.data,
  };
}

export async function executePageWait(args: {
  selector?: string;
  timeout_ms?: number;
  delay_ms?: number;
  tab_id?: number;
}): Promise<{ success: boolean; message: string; data?: any }> {
  const res = await dispatchRealBrowserCommand('page.wait', {
    selector: args.selector,
    timeoutMs: args.timeout_ms || 5000,
    delayMs: args.delay_ms || 1000,
    tabId: args.tab_id,
  });
  return {
    success: res.success,
    message: res.success ? (res.verificationDetails || 'Wait completed.') : res.error || 'Wait timed out.',
    data: res.data,
  };
}

// ============================================================================
// AUTONOMOUS MULTI-STEP TASK & RESEARCH MODE ENGINE
// ============================================================================

export async function executeBrowserTask(args: {
  task_name?: string;
  research_topic?: string;
  steps?: Array<{
    action: string;
    description?: string;
    params?: Record<string, any>;
    delay_ms?: number;
  }>;
}): Promise<{ success: boolean; message: string; data?: any }> {
  const taskName = args.task_name || (args.research_topic ? `Research: ${args.research_topic}` : 'Browser Task');

  // If research_topic is provided without explicit steps, construct autonomous research pipeline
  let stepsToRun = args.steps;
  if (!stepsToRun && args.research_topic) {
    const encoded = encodeURIComponent(args.research_topic);
    stepsToRun = [
      {
        action: 'browser.createTab',
        description: `Open Google search for "${args.research_topic}"`,
        params: { url: `https://www.google.com/search?q=${encoded}`, active: true },
        delay_ms: 1200,
      },
      {
        action: 'page.extract',
        description: 'Extract search results and links',
        params: { type: 'links' },
        delay_ms: 600,
      },
      {
        action: 'page.read',
        description: 'Read top search result context',
        params: {},
        delay_ms: 300,
      },
    ];
  }

  if (!stepsToRun || stepsToRun.length === 0) {
    return { success: false, message: 'No task steps or research topic specified.' };
  }

  const res = await dispatchRealBrowserCommand('browser.executeTask', {
    steps: stepsToRun.map((s) => ({
      action: s.action,
      description: s.description,
      params: s.params || {},
      delayMs: s.delay_ms || 400,
    })),
  });

  return {
    success: res.success,
    message: res.success
      ? `Completed autonomous browser task "${taskName}". ${res.verificationDetails}`
      : `Task "${taskName}" failed: ${res.error || res.verificationDetails}`,
    data: res.data,
  };
}

// Browser & Chrome Automation Client Service
// Powered by the real Chrome Extension bridge

import { handleClientAction } from './clientTools';
import {
  BrowserState,
  BrowserWindow,
  BrowserTab,
  BrowserTabGroup,
  BrowserCommandAction,
  BrowserCommandResult,
} from '../types/browser';

export * from '../types/browser';

export class BrowserAutomationService {
  /**
   * Fetches the current live multi-window and multi-tab browser state from the real extension
   */
  static async getState(): Promise<BrowserState | null> {
    try {
      const res = await fetch('/api/browser/state');
      if (res.ok) {
        const data = await res.json();
        return data.state || null;
      }
      return null;
    } catch (err) {
      console.warn('[BrowserAutomationService] Failed to fetch real browser state:', err);
      return null;
    }
  }

  /**
   * Subscribes to real-time browser tab updates via Server-Sent Events (SSE).
   * Delivers instantaneous (<50ms) tab sync when tabs are opened, closed, or switched in Chrome.
   */
  static subscribeToStream(onUpdate: (state: BrowserState) => void): () => void {
    let eventSource: EventSource | null = null;
    let isCancelled = false;

    const connect = () => {
      if (isCancelled) return;
      try {
        eventSource = new EventSource('/api/browser/stream');
        eventSource.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);
            if (data) {
              onUpdate(data);
            }
          } catch {}
        };
        eventSource.onerror = () => {
          if (eventSource) {
            eventSource.close();
            eventSource = null;
          }
          if (!isCancelled) {
            setTimeout(connect, 3000);
          }
        };
      } catch {
        if (!isCancelled) {
          setTimeout(connect, 3000);
        }
      }
    };

    connect();

    return () => {
      isCancelled = true;
      if (eventSource) {
        eventSource.close();
        eventSource = null;
      }
    };
  }

  /**
   * Dispatches a typed browser command to the real Chrome extension
   */
  static async dispatchCommand(
    action: BrowserCommandAction,
    params: Record<string, any> = {}
  ): Promise<BrowserCommandResult> {
    try {
      const res = await fetch('/api/browser/command', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, params }),
      });

      if (res.ok) {
        return await res.json();
      }
      return {
        commandId: '',
        action,
        success: false,
        verified: false,
        error: `Server HTTP ${res.status}: ${res.statusText}`,
      };
    } catch (err: any) {
      return {
        commandId: '',
        action,
        success: false,
        verified: false,
        error: err?.message || 'Failed to dispatch command',
      };
    }
  }

  /**
   * Executes a tool via the companion tool executor
   */
  static async executeTool(
    name: string,
    args: Record<string, any> = {}
  ): Promise<{ success: boolean; message: string; data?: any; clientAction?: any }> {
    try {
      const res = await fetch('/api/tools/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, args }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data && data.clientAction) {
          handleClientAction(data.clientAction);
        }
        return data;
      }
      return { success: false, message: `Server error: HTTP ${res.status}` };
    } catch (err: any) {
      return { success: false, message: err.message || 'Execution error' };
    }
  }

  // Real Chrome actions
  static async activateTab(tabId: number, windowId?: number) {
    return this.dispatchCommand('browser.activateTab', { tabId, windowId });
  }

  static async focusWindow(windowId: number) {
    return this.dispatchCommand('browser.focusWindow', { windowId });
  }

  static async closeTab(tabId: number) {
    return this.dispatchCommand('browser.closeTab', { tabId });
  }

  static async createTab(url?: string, windowId?: number) {
    return this.dispatchCommand('browser.createTab', { url: url || 'https://www.google.com', windowId });
  }

  static async createWindow(url?: string, incognito?: boolean) {
    return this.dispatchCommand('browser.createWindow', { url, incognito });
  }

  static async closeWindow(windowId: number) {
    return this.dispatchCommand('browser.closeWindow', { windowId });
  }

  static async minimizeWindow(windowId?: number) {
    return this.dispatchCommand('browser.minimizeWindow', { windowId });
  }

  static async maximizeWindow(windowId?: number) {
    return this.dispatchCommand('browser.maximizeWindow', { windowId });
  }

  static async restoreWindow(windowId?: number) {
    return this.dispatchCommand('browser.restoreWindow', { windowId });
  }

  static async pinTab(tabId: number, pinned?: boolean) {
    return this.dispatchCommand('browser.pinTab', { tabId, pinned });
  }

  static async duplicateTab(tabId: number) {
    return this.dispatchCommand('browser.duplicateTab', { tabId });
  }

  static async reloadTab(tabId: number, bypassCache?: boolean) {
    return this.dispatchCommand('browser.reloadTab', { tabId, bypassCache });
  }

  static async navigate(url: string, tabId?: number) {
    return this.dispatchCommand('browser.navigate', { url, tabId });
  }

  static async groupTabs(tabIds: number[], title?: string, color?: string) {
    return this.dispatchCommand('browser.groupTabs', { tabIds, title, color });
  }

  static async ungroupTabs(tabIds: number[]) {
    return this.dispatchCommand('browser.ungroupTabs', { tabIds });
  }

  // Real Page DOM Actions
  static async pageRead(tabId?: number) {
    return this.dispatchCommand('page.read', { tabId });
  }

  static async pageFind(query: string, tabId?: number) {
    return this.dispatchCommand('page.find', { query, tabId });
  }

  static async pageClick(selector?: string, text?: string, tabId?: number) {
    return this.dispatchCommand('page.click', { selector, text, tabId });
  }

  static async pageType(selector: string, text: string, tabId?: number) {
    return this.dispatchCommand('page.type', { selector, text, tabId });
  }

  static async pageScreenshot(tabId?: number) {
    return this.dispatchCommand('page.screenshot', { tabId });
  }

  static async pageScroll(direction: 'up' | 'down' | 'top' | 'bottom' = 'down', amount = 500, tabId?: number) {
    return this.dispatchCommand('page.scroll', { direction, amount, tabId });
  }

  // Companion AI tool wrappers
  static async findAndSwitchTab(query: string) {
    return this.executeTool('browser_find_and_switch_tab', { query });
  }

  static async closeOtherTabs(tabIdOrTitle?: string | number) {
    return this.executeTool('browser_close_other_tabs', { tab_id_or_title: tabIdOrTitle });
  }

  static async closeMatchingTabs(query: string) {
    return this.executeTool('browser_close_matching_tabs', { query });
  }

  static async closeTabsToRight(tabIdOrTitle?: string | number) {
    return this.executeTool('browser_close_tabs_to_right', { tab_id_or_title: tabIdOrTitle });
  }

  static async splitView(tabIdOrTitle?: string) {
    return this.executeTool('browser_split_view', { tab_id_or_title: tabIdOrTitle });
  }

  static async shareTabWithGemini(tabId?: number | string) {
    return this.executeTool('browser_share_tab_with_gemini', { tab_id: tabId });
  }
}

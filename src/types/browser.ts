// Real Chrome Browser Control Types & Interfaces

export interface BrowserTab {
  id: number;
  windowId: number;
  title: string;
  url: string;
  domain: string;
  favIconUrl?: string;
  active: boolean;
  pinned: boolean;
  audible?: boolean;
  muted?: boolean;
  index: number;
  groupId?: number;
  status?: 'loading' | 'complete';
  incognito?: boolean;
  lastAccessed?: number;
}

export interface BrowserTabGroup {
  id: number;
  windowId: number;
  title?: string;
  color: string;
  collapsed: boolean;
}

export interface BrowserWindow {
  id: number;
  focused: boolean;
  state: 'normal' | 'minimized' | 'maximized' | 'fullscreen';
  incognito: boolean;
  type: 'normal' | 'popup' | 'app' | 'devtools';
  tabs: BrowserTab[];
  semanticDescription?: string;
  tabCount: number;
  activeTabId?: number;
  width?: number;
  height?: number;
  left?: number;
  top?: number;
}

export interface BrowserDomainFrequency {
  domain: string;
  count: number;
}

export interface RecentlyClosedTab {
  title: string;
  url: string;
  domain: string;
  closedAt: number;
}

export interface BrowserState {
  connected: boolean;
  extensionVersion?: string;
  lastSyncedAt: number;
  windows: BrowserWindow[];
  activeWindowId?: number;
  activeTabId?: number;
  activeTab?: BrowserTab;
  totalWindows: number;
  totalTabs: number;
  pinnedTabsCount: number;
  groupedTabsCount: number;
  groups: BrowserTabGroup[];
  recentlyActiveTabs: BrowserTab[];
  recentlyClosedTabs: RecentlyClosedTab[];
  frequentlyUsedDomains: BrowserDomainFrequency[];
}

export type BrowserCommandAction =
  | 'browser.getState'
  | 'browser.searchTabs'
  | 'browser.searchWindows'
  | 'browser.getActiveTab'
  | 'browser.activateTab'
  | 'browser.focusWindow'
  | 'browser.createTab'
  | 'browser.closeTab'
  | 'browser.reloadTab'
  | 'browser.navigate'
  | 'browser.back'
  | 'browser.forward'
  | 'browser.duplicateTab'
  | 'browser.moveTab'
  | 'browser.createWindow'
  | 'browser.closeWindow'
  | 'browser.minimizeWindow'
  | 'browser.maximizeWindow'
  | 'browser.restoreWindow'
  | 'browser.pinTab'
  | 'browser.muteTab'
  | 'browser.sortTabs'
  | 'browser.closeDuplicates'
  | 'browser.closeOtherTabs'
  | 'browser.navigateTab'
  | 'browser.groupTabs'
  | 'browser.ungroupTabs'
  | 'browser.reopenClosedTab'
  | 'page.read'
  | 'page.find'
  | 'page.click'
  | 'page.type'
  | 'page.clear'
  | 'page.select'
  | 'page.scroll'
  | 'page.extract'
  | 'page.screenshot'
  | 'page.wait'
  | 'browser.executeTask';

export interface BrowserCommand {
  id: string;
  action: BrowserCommandAction;
  params: Record<string, any>;
  timestamp: number;
}

export interface BrowserCommandResult {
  commandId: string;
  action: BrowserCommandAction;
  success: boolean;
  data?: any;
  error?: string;
  verified: boolean;
  verificationDetails?: string;
  executionTimeMs?: number;
}

export interface PageElement {
  id?: string;
  tagName: string;
  type?: string;
  text?: string;
  placeholder?: string;
  selector: string;
  ariaLabel?: string;
  role?: string;
  href?: string;
  visible: boolean;
  disabled?: boolean;
}

export type BrowserEventType =
  | 'tab_created'
  | 'tab_removed'
  | 'tab_updated'
  | 'tab_activated'
  | 'tab_moved'
  | 'window_created'
  | 'window_removed'
  | 'window_focused'
  | 'group_updated'
  | 'state_sync';

export interface BrowserEvent {
  type: BrowserEventType;
  payload: any;
  timestamp: number;
}

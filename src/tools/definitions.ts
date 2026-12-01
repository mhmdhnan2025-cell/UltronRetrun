import { FunctionDeclaration, Type } from "@google/genai";

export const companionToolDeclarations: FunctionDeclaration[] = [
  // ==========================================
  // BROWSER & CHROME NATIVE WINDOWS/TABS AUTOMATION
  // ==========================================
  {
    name: "browser_get_state",
    description: "Returns authoritative real browser state from the connected Chrome extension. Supports filtering by query or limiting tab count to stay token-efficient.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: {
          type: Type.STRING,
          description: "Optional search query to filter tabs by name or domain.",
        },
        max_tabs: {
          type: Type.INTEGER,
          description: "Maximum number of tabs to return in summary (default 15).",
        },
        full: {
          type: Type.BOOLEAN,
          description: "Whether to return the entire uncompressed browser state (default false).",
        },
      },
    },
  },
  {
    name: "browser_search_tabs",
    description: "Performs an ultra-fast indexed search across all open Chrome tabs by title, domain, URL, or ID.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: {
          type: Type.STRING,
          description: "Keywords, domain, or title snippet to search for.",
        },
        limit: {
          type: Type.INTEGER,
          description: "Maximum results to return (default 20).",
        },
      },
      required: ["query"],
    },
  },
  {
    name: "browser_search_windows",
    description: "Searches open Chrome windows by window ID, description, or containing tabs.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: {
          type: Type.STRING,
          description: "Window ID or search keyword.",
        },
      },
      required: ["query"],
    },
  },
  {
    name: "browser_get_active_tab",
    description: "Gets detailed information about the currently focused active tab in the user's real browser.",
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
  {
    name: "browser_activate_tab",
    description: "Activates and focuses a specific Chrome tab by its tab ID, title, domain, or natural language name.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        tab_id_or_title: {
          type: Type.STRING,
          description: "Tab ID, domain, or title to activate.",
        },
      },
      required: ["tab_id_or_title"],
    },
  },
  {
    name: "browser_focus_window",
    description: "Brings a specific Chrome window to the foreground by its window ID.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        window_id: {
          type: Type.STRING,
          description: "Chrome window ID to focus.",
        },
      },
      required: ["window_id"],
    },
  },
  {
    name: "browser_create_tab",
    description: "Opens a new tab in the user's real Chrome browser with the specified URL.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        url: {
          type: Type.STRING,
          description: "URL to open (defaults to Google).",
        },
        window_id: {
          type: Type.INTEGER,
          description: "Optional window ID to create the tab in.",
        },
        active: {
          type: Type.BOOLEAN,
          description: "Whether the new tab should immediately be active (default true).",
        },
      },
    },
  },
  {
    name: "browser_navigate",
    description: "Navigates the active or specified Chrome tab to a new URL.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        url: {
          type: Type.STRING,
          description: "Target URL to navigate to.",
        },
        tab_id: {
          type: Type.INTEGER,
          description: "Optional tab ID (defaults to active tab).",
        },
      },
      required: ["url"],
    },
  },
  {
    name: "browser_back",
    description: "Navigates back in history for the active or specified Chrome tab.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        tab_id: {
          type: Type.INTEGER,
          description: "Optional tab ID (defaults to active tab).",
        },
      },
    },
  },
  {
    name: "browser_forward",
    description: "Navigates forward in history for the active or specified Chrome tab.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        tab_id: {
          type: Type.INTEGER,
          description: "Optional tab ID (defaults to active tab).",
        },
      },
    },
  },
  {
    name: "browser_move_tab",
    description: "Moves a Chrome tab to a different index or window.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        tab_id: {
          type: Type.INTEGER,
          description: "Tab ID to move.",
        },
        window_id: {
          type: Type.INTEGER,
          description: "Destination window ID.",
        },
        index: {
          type: Type.INTEGER,
          description: "Target index position in the window.",
        },
      },
      required: ["tab_id"],
    },
  },
  {
    name: "browser_create_window",
    description: "Creates a brand new real Chrome window, optionally incognito.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        url: {
          type: Type.STRING,
          description: "Optional initial URL.",
        },
        incognito: {
          type: Type.BOOLEAN,
          description: "Whether to create an incognito window.",
        },
      },
    },
  },
  {
    name: "browser_close_window",
    description: "Closes an entire Chrome window by its window ID.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        window_id: {
          type: Type.INTEGER,
          description: "Window ID to close.",
        },
      },
      required: ["window_id"],
    },
  },
  {
    name: "browser_minimize_window",
    description: "Minimizes the specified or active Chrome window.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        window_id: {
          type: Type.INTEGER,
          description: "Optional window ID.",
        },
      },
    },
  },
  {
    name: "browser_maximize_window",
    description: "Maximizes the specified or active Chrome window.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        window_id: {
          type: Type.INTEGER,
          description: "Optional window ID.",
        },
      },
    },
  },
  {
    name: "browser_restore_window",
    description: "Restores the specified or active Chrome window from minimized or maximized state.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        window_id: {
          type: Type.INTEGER,
          description: "Optional window ID.",
        },
      },
    },
  },
  {
    name: "browser_group_tabs",
    description: "Groups multiple Chrome tabs into a named tab group with a color.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        tab_ids: {
          type: Type.ARRAY,
          items: { type: Type.INTEGER },
          description: "List of tab IDs to group.",
        },
        title: {
          type: Type.STRING,
          description: "Name for the tab group.",
        },
        color: {
          type: Type.STRING,
          description: "Color for group badge ('blue', 'red', 'yellow', 'green', 'pink', 'purple', 'cyan', 'orange').",
        },
      },
    },
  },
  {
    name: "browser_ungroup_tabs",
    description: "Removes specified tabs from their current tab group.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        tab_ids: {
          type: Type.ARRAY,
          items: { type: Type.INTEGER },
          description: "List of tab IDs to ungroup.",
        },
      },
    },
  },
  {
    name: "page_read",
    description: "Extracts real page content, main text, heading hierarchy, and interactive elements from the active or specified Chrome tab.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        tab_id: {
          type: Type.INTEGER,
          description: "Optional tab ID (defaults to active tab).",
        },
      },
    },
  },
  {
    name: "page_find",
    description: "Searches the active Chrome page DOM for elements or text matching a query.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: {
          type: Type.STRING,
          description: "Text or keyword to find on page.",
        },
        tab_id: {
          type: Type.INTEGER,
          description: "Optional tab ID.",
        },
      },
      required: ["query"],
    },
  },
  {
    name: "page_click",
    description: "Clicks a real element on the active Chrome webpage by CSS selector or visible text.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        selector: {
          type: Type.STRING,
          description: "CSS selector of element (e.g. 'button#submit', 'a.nav-item').",
        },
        text: {
          type: Type.STRING,
          description: "Visible text inside element to click (e.g. 'Sign in', 'Search').",
        },
        tab_id: {
          type: Type.INTEGER,
          description: "Optional tab ID.",
        },
      },
    },
  },
  {
    name: "page_type",
    description: "Types text into an input or textarea on the active webpage.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        text: {
          type: Type.STRING,
          description: "The text to type.",
        },
        selector: {
          type: Type.STRING,
          description: "CSS selector of input field.",
        },
        clear_first: {
          type: Type.BOOLEAN,
          description: "Whether to clear existing text before typing (default true).",
        },
        tab_id: {
          type: Type.INTEGER,
          description: "Optional tab ID.",
        },
      },
      required: ["text"],
    },
  },
  {
    name: "page_clear",
    description: "Clears text from an input or textarea on the active webpage.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        selector: {
          type: Type.STRING,
          description: "CSS selector of input field to clear.",
        },
        tab_id: {
          type: Type.INTEGER,
          description: "Optional tab ID.",
        },
      },
    },
  },
  {
    name: "page_select",
    description: "Selects an option in a <select> dropdown, or toggles a checkbox / radio button.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        selector: {
          type: Type.STRING,
          description: "CSS selector of dropdown or checkbox/radio.",
        },
        value: {
          type: Type.STRING,
          description: "Option value to select.",
        },
        text: {
          type: Type.STRING,
          description: "Option text to select.",
        },
        checked: {
          type: Type.BOOLEAN,
          description: "Boolean checked state for checkbox/radio.",
        },
        tab_id: {
          type: Type.INTEGER,
          description: "Optional tab ID.",
        },
      },
    },
  },
  {
    name: "page_scroll",
    description: "Scrolls the active webpage in the specified direction.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        direction: {
          type: Type.STRING,
          description: "'down', 'up', 'top', or 'bottom'.",
        },
        amount: {
          type: Type.INTEGER,
          description: "Pixels to scroll (default 500).",
        },
        tab_id: {
          type: Type.INTEGER,
          description: "Optional tab ID.",
        },
      },
    },
  },
  {
    name: "page_extract",
    description: "Extracts structured data from the active webpage (table data, links, article text, or specific selector).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        type: {
          type: Type.STRING,
          description: "'auto', 'table', 'links', 'article', or 'custom'.",
        },
        selector: {
          type: Type.STRING,
          description: "Optional CSS selector to extract from.",
        },
        tab_id: {
          type: Type.INTEGER,
          description: "Optional tab ID.",
        },
      },
    },
  },
  {
    name: "page_screenshot",
    description: "Captures a screenshot of the visible area of the active Chrome tab.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        tab_id: {
          type: Type.INTEGER,
          description: "Optional tab ID.",
        },
      },
    },
  },
  {
    name: "page_wait",
    description: "Waits for an element matching a CSS selector to appear on page, or waits for a duration in milliseconds.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        selector: {
          type: Type.STRING,
          description: "CSS selector to wait for.",
        },
        timeout_ms: {
          type: Type.INTEGER,
          description: "Max wait timeout in ms (default 5000).",
        },
        delay_ms: {
          type: Type.INTEGER,
          description: "Fixed delay in ms (default 1000).",
        },
        tab_id: {
          type: Type.INTEGER,
          description: "Optional tab ID.",
        },
      },
    },
  },
  {
    name: "browser_execute_task",
    description: "Executes an autonomous multi-step browser task pipeline or Research Mode in the real browser.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        task_name: {
          type: Type.STRING,
          description: "Descriptive name for the autonomous task.",
        },
        research_topic: {
          type: Type.STRING,
          description: "Topic for autonomous research (triggers search, link extraction, and page reading pipeline).",
        },
        steps: {
          type: Type.ARRAY,
          items: { type: Type.OBJECT },
          description: "Explicit array of pipeline step objects with action, params, delay_ms.",
        },
      },
    },
  },
  {
    name: "browser_get_windows_and_tabs",
    description: "Returns all currently open Chrome / Edge browser windows and all their tabs with full title, domain, URL, active state, pinned status, audio muted status, tab groups, and split view information.",
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
  {
    name: "browser_find_and_switch_tab",
    description: "Intelligently searches across ALL open browser windows to find a tab matching the user's query (e.g., 'Spotify', 'ChatGPT', 'WhatsApp', 'YouTube'). If found, focuses the window and switches to that tab, reporting which window and tab position it was located in. If NOT found, honestly states it was not found.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: {
          type: Type.STRING,
          description: "Name, title, or domain of the tab to find and activate (e.g., 'spotify', 'chatgpt', 'whatsapp').",
        },
      },
      required: ["query"],
    },
  },
  {
    name: "browser_switch_tab",
    description: "Switches directly to a browser tab by title, domain, or tab ID.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        tab_id_or_title: {
          type: Type.STRING,
          description: "The name, title, or ID of the tab to switch to.",
        },
      },
      required: ["tab_id_or_title"],
    },
  },
  {
    name: "browser_close_tab",
    description: "Closes a specific browser tab by title or ID, or closes the currently active tab (sends native Ctrl+W on Windows).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        tab_id_or_title: {
          type: Type.STRING,
          description: "The title, domain, or ID of the tab to close. If omitted, closes the active tab.",
        },
      },
    },
  },
  {
    name: "browser_close_other_tabs",
    description: "Closes all other tabs in the active window except the specified tab (e.g., 'Spotify tab ko chor kr sab band krdo').",
    parameters: {
      type: Type.OBJECT,
      properties: {
        keep_tab_id_or_title: {
          type: Type.STRING,
          description: "The tab that should remain open while all other tabs in the window are closed. Defaults to active tab.",
        },
      },
    },
  },
  {
    name: "browser_close_matching_tabs",
    description: "Closes all open tabs across windows matching a query (e.g., 'Spotify ki sab tabs band kar do', 'YouTube wali saari tabs close kar do').",
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: {
          type: Type.STRING,
          description: "Search term to match tabs to close (e.g., 'spotify', 'youtube', 'github').",
        },
      },
      required: ["query"],
    },
  },
  {
    name: "browser_close_tabs_to_right",
    description: "Closes all tabs located to the right of the active or specified tab in the current window (native Chrome menu action).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        tab_id_or_title: {
          type: Type.STRING,
          description: "Target tab. Tabs to the right of this tab will be closed.",
        },
      },
    },
  },
  {
    name: "browser_duplicate_tab",
    description: "Duplicates a browser tab (e.g., 'ChatGPT ki duplicate tab open karo'). Creates an exact clone in the active window.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        tab_id_or_title: {
          type: Type.STRING,
          description: "The title or ID of the tab to duplicate. If omitted, duplicates the active tab.",
        },
      },
    },
  },
  {
    name: "browser_reload_tab",
    description: "Reloads the active browser tab (sends Ctrl+R on Windows).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        tab_id_or_title: {
          type: Type.STRING,
          description: "Optional title or ID of the tab to reload.",
        },
      },
    },
  },
  {
    name: "browser_pin_tab",
    description: "Pins or unpins a browser tab (native Chrome menu action).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        tab_id_or_title: {
          type: Type.STRING,
          description: "Target tab to pin/unpin.",
        },
        pinned: {
          type: Type.BOOLEAN,
          description: "Optional explicit pinned state. If omitted, toggles current state.",
        },
      },
    },
  },
  {
    name: "browser_mute_tab",
    description: "Mutes or unmutes audio playing in the browser tab (native Chrome menu action: 'Mute site').",
    parameters: {
      type: Type.OBJECT,
      properties: {
        tab_id_or_title: {
          type: Type.STRING,
          description: "Target tab to mute/unmute.",
        },
        muted: {
          type: Type.BOOLEAN,
          description: "Optional explicit muted state. If omitted, toggles current state.",
        },
      },
    },
  },
  {
    name: "browser_split_view",
    description: "Creates or toggles a split view with the current tab in the browser (native Chrome / Edge split view action).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        tab_id_or_title: {
          type: Type.STRING,
          description: "Target tab to split view.",
        },
      },
    },
  },
  {
    name: "browser_new_tab_to_right",
    description: "Opens a new tab immediately to the right of the current tab (native Chrome menu action: 'New tab to the right').",
    parameters: {
      type: Type.OBJECT,
      properties: {
        url: {
          type: Type.STRING,
          description: "Optional URL to open in the new tab.",
        },
      },
    },
  },
  {
    name: "browser_add_tab_to_group",
    description: "Adds the tab to a named tab group with a color tag (native Chrome menu action: 'Add tab to new group').",
    parameters: {
      type: Type.OBJECT,
      properties: {
        tab_id_or_title: {
          type: Type.STRING,
          description: "Target tab.",
        },
        group_name: {
          type: Type.STRING,
          description: "Name for the tab group (e.g., 'Work', 'Research', 'Social', 'Media').",
        },
        color: {
          type: Type.STRING,
          description: "Hex or name color for the group badge (e.g., '#3B82F6', '#10A37F', '#EF4444').",
        },
      },
      required: ["group_name"],
    },
  },
  {
    name: "browser_move_tab_to_window",
    description: "Moves a tab from its current window into another browser window (native Chrome menu action: 'Move tab to another window').",
    parameters: {
      type: Type.OBJECT,
      properties: {
        tab_id_or_title: {
          type: Type.STRING,
          description: "The tab to move.",
        },
        target_window_id_or_name: {
          type: Type.STRING,
          description: "Name or ID of the destination window (e.g., 'Work', 'Personal', 'Research', 'Window 2').",
        },
      },
      required: ["target_window_id_or_name"],
    },
  },
  {
    name: "browser_share_tab_with_gemini",
    description: "Extracts the current tab's title, URL, and page information and shares it directly with Gemini for deep analysis, summarization, or Q&A (native Chrome menu action: 'Share tab with Gemini').",
    parameters: {
      type: Type.OBJECT,
      properties: {
        tab_id_or_title: {
          type: Type.STRING,
          description: "Target tab to share.",
        },
        user_prompt: {
          type: Type.STRING,
          description: "What the user wants Gemini to analyze or answer about this page.",
        },
      },
    },
  },
  {
    name: "browser_add_to_reading_list",
    description: "Saves the current or specified tab to the browser's Reading List for later offline reference (native Chrome menu action: 'Add tab to reading list').",
    parameters: {
      type: Type.OBJECT,
      properties: {
        tab_id_or_title: {
          type: Type.STRING,
          description: "Target tab to save.",
        },
      },
    },
  },
  {
    name: "browser_send_to_device",
    description: "Sends the current tab link to another connected device like phone or tablet (native Chrome menu action: 'Send to your device').",
    parameters: {
      type: Type.OBJECT,
      properties: {
        tab_id_or_title: {
          type: Type.STRING,
          description: "Target tab.",
        },
        device_name: {
          type: Type.STRING,
          description: "Target device name (e.g., 'Galaxy Phone', 'iPad', 'Pixel').",
        },
      },
    },
  },
  {
    name: "browser_toggle_vertical_tabs",
    description: "Toggles between vertical tab layout and traditional horizontal tabs in the browser (native Chrome / Edge menu action: 'Show tabs vertically').",
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
  // ==========================================
  // BROWSER NAVIGATION & WEB TOOLS
  // ==========================================
  {
    name: "open_website",
    description: "Opens a specific website or URL in the default web browser (e.g., 'youtube.com', 'github.com', 'openai.com', 'chatgpt.com', 'reddit.com').",
    parameters: {
      type: Type.OBJECT,
      properties: {
        url: {
          type: Type.STRING,
          description: "The website URL or domain to open (e.g., 'https://github.com', 'reddit.com', 'chatgpt.com').",
        },
      },
      required: ["url"],
    },
  },
  {
    name: "search_web",
    description: "Performs a real web search and opens the browser with the top results.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: {
          type: Type.STRING,
          description: "The search query to look up on the web.",
        },
      },
      required: ["query"],
    },
  },
  {
    name: "search_google",
    description: "Opens the browser and performs a real Google search for the specified query.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: {
          type: Type.STRING,
          description: "The search query to look up on Google.",
        },
      },
      required: ["query"],
    },
  },
  {
    name: "search_youtube",
    description: "Opens YouTube in the browser and performs a real search for videos or tracks.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: {
          type: Type.STRING,
          description: "The video or topic search query on YouTube.",
        },
      },
      required: ["query"],
    },
  },
  {
    name: "open_search_result",
    description: "Navigates directly to a numbered search result or opens the result page.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: {
          type: Type.STRING,
          description: "The search query.",
        },
        resultIndex: {
          type: Type.INTEGER,
          description: "The 1-based result position to navigate to (default 1).",
        },
      },
      required: ["query"],
    },
  },
  {
    name: "get_current_browser_page",
    description: "Retrieves the current active browser page URL and title from the active session.",
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
  {
    name: "get_recent_browser_history",
    description: "Retrieves recently opened browser sites and navigation history in this session.",
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
  {
    name: "new_browser_tab",
    description: "Opens a new tab in the web browser with an optional initial URL.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        url: {
          type: Type.STRING,
          description: "Optional URL to load in the new tab.",
        },
      },
    },
  },
  {
    name: "close_browser_tab",
    description: "Closes the current active browser tab.",
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
  {
    name: "switch_browser_tab",
    description: "Switches to a specific browser tab by 1-based index.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        tabIndex: {
          type: Type.INTEGER,
          description: "The 1-based index of the tab to switch to.",
        },
      },
      required: ["tabIndex"],
    },
  },
  {
    name: "focus_browser",
    description: "Brings the web browser window to the foreground.",
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
  {
    name: "close_browser",
    description: "Closes the running web browser window.",
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
  // ==========================================
  // DESKTOP APPLICATION & WINDOWS TOOLS
  // ==========================================
  {
    name: "open_application",
    description: "Opens a Windows app by its installed display name or recognized alias. If multiple apps match, ask the user which one. If Windows accepted the launch but windowVerified is false, say it was requested rather than claiming it is visible.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        appName: {
          type: Type.STRING,
          description: "The name of the application to launch (e.g., 'chrome', 'notepad', 'calculator', 'vscode', 'spotify', 'edge', 'word', 'excel', 'cmd').",
        },
      },
      required: ["appName"],
    },
  },
  {
    name: "windows_list_installed_apps",
    description: "Find launchable Windows apps in the Start menu, Store registrations, desktop shortcuts and registered executables. Use the returned display name to open an app.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: { type: Type.STRING, description: "Optional app name or partial name." },
        refresh: { type: Type.BOOLEAN, description: "Rescan Windows if an app was recently installed." },
      },
    },
  },
  {
    name: "close_application",
    description: "Requests a normal close of one window. If there are multiple matches, ask the user to choose. If a save prompt remains open, ask Save, Discard, or Cancel. Never force close.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        appName: {
          type: Type.STRING,
          description: "The name of the application to close (e.g., 'chrome', 'notepad', 'calc', 'code').",
        },
      },
      required: ["appName"],
    },
  },
  {
    name: "focus_application",
    description: "Brings a running desktop application window to the foreground.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        appName: {
          type: Type.STRING,
          description: "Application name or window title to focus.",
        },
      },
      required: ["appName"],
    },
  },
  {
    name: "minimize_application",
    description: "Minimizes a desktop application window to the taskbar.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        appName: {
          type: Type.STRING,
          description: "Application name or window title to minimize.",
        },
      },
      required: ["appName"],
    },
  },
  {
    name: "maximize_application",
    description: "Maximizes a desktop application window to full screen.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        appName: {
          type: Type.STRING,
          description: "Application name or window title to maximize.",
        },
      },
      required: ["appName"],
    },
  },
  {
    name: "type_text",
    description: "Types text characters directly into the currently focused application or input field.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        text: {
          type: Type.STRING,
          description: "The text to type.",
        },
      },
      required: ["text"],
    },
  },
  {
    name: "press_key",
    description: "Simulates pressing a keyboard key (e.g., 'enter', 'escape', 'tab', 'backspace', 'up', 'down').",
    parameters: {
      type: Type.OBJECT,
      properties: {
        key: {
          type: Type.STRING,
          description: "The key name to press.",
        },
      },
      required: ["key"],
    },
  },
  {
    name: "hotkey",
    description: "Presses a keyboard shortcut combination (e.g., 'ctrl+c', 'ctrl+v', 'ctrl+s', 'alt+f4', 'win+d').",
    parameters: {
      type: Type.OBJECT,
      properties: {
        keys: {
          type: Type.STRING,
          description: "The shortcut keys separated by '+' (e.g., 'ctrl+s', 'alt+f4').",
        },
      },
      required: ["keys"],
    },
  },
  {
    name: "mouse_click",
    description: "Performs a mouse click at specific screen coordinates or current cursor position.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        x: { type: Type.INTEGER, description: "Optional X coordinate." },
        y: { type: Type.INTEGER, description: "Optional Y coordinate." },
        button: { type: Type.STRING, description: "'left', 'right', or 'middle' (default 'left')." },
      },
    },
  },
  {
    name: "scroll",
    description: "Scrolls the mouse wheel up or down.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        amount: {
          type: Type.INTEGER,
          description: "Positive number to scroll down, negative to scroll up.",
        },
      },
      required: ["amount"],
    },
  },
  {
    name: "get_volume",
    description: "Retrieves the current master volume percentage and mute status.",
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
  {
    name: "get_brightness",
    description: "Retrieves the current display brightness level.",
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
  {
    name: "volume_up",
    description: "Increases the computer system volume by a given step (default 10%).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        step: {
          type: Type.INTEGER,
          description: "Volume percentage points to increase by (default 10).",
        },
      },
    },
  },
  {
    name: "volume_down",
    description: "Decreases the computer system volume by a given step (default 10%).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        step: {
          type: Type.INTEGER,
          description: "Volume percentage points to decrease by (default 10).",
        },
      },
    },
  },
  {
    name: "set_volume",
    description: "Sets the computer master volume to an exact percentage (0 to 100).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        percent: {
          type: Type.INTEGER,
          description: "Volume level from 0 (silent) to 100 (maximum).",
        },
      },
      required: ["percent"],
    },
  },
  {
    name: "mute_audio",
    description: "Mutes the computer master audio output.",
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
  {
    name: "unmute_audio",
    description: "Unmutes the computer master audio output.",
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
  {
    name: "brightness_up",
    description: "Increases the display monitor brightness by a given step.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        step: {
          type: Type.INTEGER,
          description: "Brightness percentage points to increase (e.g. 10).",
        },
      },
    },
  },
  {
    name: "brightness_down",
    description: "Decreases the display monitor brightness by a given step.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        step: {
          type: Type.INTEGER,
          description: "Brightness percentage points to decrease (e.g. 10).",
        },
      },
    },
  },
  {
    name: "set_brightness",
    description: "Sets the display screen brightness to an exact percentage (0 to 100).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        percent: {
          type: Type.INTEGER,
          description: "Brightness percentage from 0 to 100.",
        },
      },
      required: ["percent"],
    },
  },
  {
    name: "get_system_status",
    description: "Gets the current computer status including volume, brightness, OS, and active applications.",
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
  {
    name: "inspect_screen",
    description: "Inspects what is currently visible on the user's computer screen to troubleshoot bugs, read code, or explain UI elements.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        reason: {
          type: Type.STRING,
          description: "What the companion should specifically look for or analyze on the screen.",
        },
      },
    },
  },
  {
    name: "create_image",
    description: "Generates or creates a new digital image or artwork from a detailed text prompt using Gemini Image models (gemini-3.1-flash-image-preview).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        prompt: {
          type: Type.STRING,
          description: "Detailed, descriptive text prompt describing the image to generate.",
        },
        aspectRatio: {
          type: Type.STRING,
          description: "The aspect ratio of the image: '1:1', '16:9', '4:3', '9:16', '3:4' (default '1:1').",
        },
        style: {
          type: Type.STRING,
          description: "Visual style: 'photorealistic', 'cyberpunk', 'anime', '3d-render', 'watercolor', 'digital-art', 'minimalist', 'oil-painting', 'fantasy'.",
        },
      },
      required: ["prompt"],
    },
  },
  {
    name: "edit_image",
    description: "Edits or modifies an existing image using text instructions (e.g. add elements, change background, apply artistic filters, modify lighting/style) with Gemini Image models.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        prompt: {
          type: Type.STRING,
          description: "Instruction on how to edit the image (e.g. 'Add futuristic neon sunglasses', 'Change the background to a sunset beach', 'Make it a watercolor painting').",
        },
        aspectRatio: {
          type: Type.STRING,
          description: "Desired aspect ratio: '1:1', '16:9', '4:3', '9:16', '3:4'.",
        },
      },
      required: ["prompt"],
    },
  },
  // ==========================================
  // PYTHON WINDOWS AUTOMATION TOOLS (NATIVE OS)
  // ==========================================
  {
    name: "windows_open_app",
    description: "Opens a Windows desktop application by name (e.g., 'notepad', 'calc', 'chrome', 'vscode', 'paint', 'spotify', 'explorer') or file path via Python Windows service.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        app: {
          type: Type.STRING,
          description: "Application name or executable path (e.g., 'notepad', 'calc', 'code', 'chrome', 'mspaint').",
        },
      },
      required: ["app"],
    },
  },
  {
    name: "windows_close_app",
    description: "Requests a normal close of one Windows window. If multiple windows match, ask which one. If still open, ask the user about the native save dialog. Never force close.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        app: {
          type: Type.STRING,
          description: "Application name or executable to close (e.g., 'notepad', 'calc', 'chrome').",
        },
      },
      required: ["app"],
    },
  },
  {
    name: "windows_get_windows",
    description: "Lists all currently active and visible Windows application windows, including window titles, HWND handles, process names, and bounds.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        include_minimized: {
          type: Type.BOOLEAN,
          description: "Whether to include minimized windows (default true).",
        },
      },
    },
  },
  {
    name: "windows_focus_window",
    description: "Brings a specific Windows application window to the foreground by window title substring or HWND handle.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        target: {
          type: Type.STRING,
          description: "Window title substring or process name to focus (e.g., 'Notepad', 'Visual Studio Code', 'Chrome').",
        },
      },
      required: ["target"],
    },
  },
  {
    name: "windows_arrange_window",
    description: "Move one window to a monitor or tile it on the left or right of the monitor work area. For side-by-side, arrange each window separately.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        target: { type: Type.STRING, description: "Unique title, HWND as a string, or active." },
        side: { type: Type.STRING, enum: ["left", "right"] },
        monitor: { type: Type.INTEGER, description: "Optional 1-based display number; defaults to the current display." },
      },
      required: ["target"],
    },
  },
  {
    name: "windows_minimize_window",
    description: "Minimizes a Windows application window to the taskbar.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        target: {
          type: Type.STRING,
          description: "Window title substring or handle to minimize.",
        },
      },
      required: ["target"],
    },
  },
  {
    name: "windows_maximize_window",
    description: "Maximizes a Windows application window to full screen.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        target: {
          type: Type.STRING,
          description: "Window title substring or handle to maximize.",
        },
      },
      required: ["target"],
    },
  },
  {
    name: "windows_find_ui_element",
    description: "Searches the Windows UI Automation tree (pywinauto UIA) for controls (Buttons, Textboxes, Checkboxes, Menus) by name, control type, or automation ID without needing screen coordinates.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        name: {
          type: Type.STRING,
          description: "Visible label, name, or text of the UI element (e.g. 'Save', 'File', 'Submit', 'Search').",
        },
        control_type: {
          type: Type.STRING,
          description: "UI Control type: 'Button', 'Edit', 'CheckBox', 'MenuItem', 'TabItem', 'Hyperlink', 'Text', 'Window'.",
        },
        window_title: {
          type: Type.STRING,
          description: "Optional parent window title to search inside.",
        },
      },
    },
  },
  {
    name: "windows_click_ui_element",
    description: "Clicks a semantic Windows UI control (Button, Tab, Menu) by its accessible name or automation ID.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        element_name: {
          type: Type.STRING,
          description: "Name, title, or label of the UI control to click.",
        },
        control_type: {
          type: Type.STRING,
          description: "Optional control type (e.g., 'Button', 'MenuItem').",
        },
        window_title: {
          type: Type.STRING,
          description: "Optional window title containing the element.",
        },
      },
      required: ["element_name"],
    },
  },
  {
    name: "windows_type_into_ui_element",
    description: "Focuses and types text directly into a Windows UI input field / edit box.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        element_name: {
          type: Type.STRING,
          description: "Name or label of the text input field.",
        },
        text: {
          type: Type.STRING,
          description: "Text string to type into the field.",
        },
        clear_first: {
          type: Type.BOOLEAN,
          description: "Whether to clear existing text before typing (default false).",
        },
        window_title: {
          type: Type.STRING,
          description: "Optional window title containing the field.",
        },
      },
      required: ["element_name", "text"],
    },
  },
  {
    name: "windows_click",
    description: "Clicks the mouse at specific screen coordinates (X, Y) or at the current cursor position.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        x: { type: Type.INTEGER, description: "Screen X pixel coordinate." },
        y: { type: Type.INTEGER, description: "Screen Y pixel coordinate." },
        button: { type: Type.STRING, description: "'left', 'right', or 'middle' (default 'left')." },
        clicks: { type: Type.INTEGER, description: "Number of clicks (1 for single, 2 for double)." },
      },
    },
  },
  {
    name: "windows_type_text",
    description: "Types keyboard characters into the currently focused Windows application or control.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        text: {
          type: Type.STRING,
          description: "Text characters to type.",
        },
      },
      required: ["text"],
    },
  },
  {
    name: "windows_press_key",
    description: "Presses a keyboard key or hotkey shortcut (e.g., 'enter', 'escape', 'ctrl+c', 'ctrl+v', 'alt+tab', 'win+d').",
    parameters: {
      type: Type.OBJECT,
      properties: {
        key: {
          type: Type.STRING,
          description: "Key name or hotkey combination (e.g., 'enter', 'ctrl+s', 'alt+f4', 'ctrl+c', 'win+r').",
        },
      },
      required: ["key"],
    },
  },
  {
    name: "windows_screenshot",
    description: "Captures a high-resolution desktop or window screenshot via the Python Windows service.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        window_title: {
          type: Type.STRING,
          description: "Optional window title to capture only that window.",
        },
      },
    },
  },
  {
    name: "windows_get_processes",
    description: "Lists active Windows processes with CPU %, Memory (MB), PID, and status.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        limit: { type: Type.INTEGER, description: "Maximum number of processes to return (default 30)." },
        sort_by: { type: Type.STRING, description: "'memory' or 'cpu' (default 'memory')." },
      },
    },
  },
  {
    name: "windows_kill_process",
    description: "Terminates a process by PID or name. Protected system processes are blocked.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        target: { type: Type.STRING, description: "Process ID (e.g., 4120) or process name (e.g., 'notepad.exe')." },
        confirm: { type: Type.BOOLEAN, description: "Explicit confirmation flag for safety." },
      },
      required: ["target"],
    },
  },
  {
    name: "windows_open_file",
    description: "Opens a file with its default Windows application or specified program.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        path: { type: Type.STRING, description: "Path to the file to open (e.g. 'C:\\Users\\User\\Documents\\file.txt')." },
        program: { type: Type.STRING, description: "Optional executable to open the file with." },
      },
      required: ["path"],
    },
  },
  {
    name: "windows_open_folder",
    description: "Opens a folder in Windows File Explorer.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        path: { type: Type.STRING, description: "Folder path to open in Explorer." },
      },
    },
  },
  {
    name: "windows_create_folder",
    description: "Creates a new folder directory on the Windows filesystem.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        path: { type: Type.STRING, description: "Full directory path to create." },
      },
      required: ["path"],
    },
  },
  {
    name: "windows_delete_file",
    description: "Deletes a file or directory. Requires explicit confirmation (confirm=true).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        path: { type: Type.STRING, description: "Path to the file or directory to delete." },
        confirm: { type: Type.BOOLEAN, description: "Confirmation flag (must be true to execute)." },
      },
      required: ["path"],
    },
  },
  {
    name: "windows_system_info",
    description: "Retrieves complete Windows system hardware telemetry (CPU, RAM, Disks, Battery, Network, Uptime).",
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
  {
    name: "windows_lock_windows",
    description: "Instantly locks the Windows computer workstation.",
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
  {
    name: "windows_run_command",
    description: "Executes a safe PowerShell command on the Windows host and returns the terminal output.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        command: { type: Type.STRING, description: "PowerShell command string to execute." },
        confirm: { type: Type.BOOLEAN, description: "Confirmation flag for modifying commands." },
      },
      required: ["command"],
    },
  },
  // ==========================================
  // AI EMAIL & CALENDAR AUTOMATION TOOLS
  // ==========================================
  {
    name: "email_check_unread",
    description: "Checks unread emails from the user's Gmail accounts (Personal and/or University) WITHOUT opening or marking them as read. Returns executive summaries, sender info, urgency ratings, and classifications.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        account: {
          type: Type.STRING,
          description: "Which account to check: 'all', 'personal', or 'university' (default: 'all').",
          enum: ["all", "personal", "university"],
        },
        maxResults: {
          type: Type.INTEGER,
          description: "Maximum number of unread emails to inspect (default: 5).",
        },
      },
    },
  },
  {
    name: "email_search",
    description: "Searches through user's emails using natural language keywords (e.g. 'assignment from Dr. Tariq', 'Ahmed resume', 'invoices').",
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: {
          type: Type.STRING,
          description: "Search keywords or Gmail query format (e.g. 'from:ahmed', 'subject:report').",
        },
        account: {
          type: Type.STRING,
          description: "Which account to search: 'personal' or 'university' (default: 'personal').",
          enum: ["personal", "university"],
        },
      },
      required: ["query"],
    },
  },
  {
    name: "email_get_details",
    description: "Fetches full email message body, headers, and attachments metadata for a specific email ID.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        messageId: {
          type: Type.STRING,
          description: "The unique Gmail message ID.",
        },
      },
      required: ["messageId"],
    },
  },
  {
    name: "email_search_pc_files",
    description: "Intelligently searches across the user's entire PC (Documents, Desktop, Downloads, Projects) for files to attach to an email (e.g., resumes, CVs, reports, assignments). Identifies the latest version by timestamp (e.g. 'Hannan_CV_2026.pdf') and asks for verification if needed.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: {
          type: Type.STRING,
          description: "File keywords to search for, e.g. 'resume', 'cv', 'final report', 'thesis'.",
        },
        preferredExtensions: {
          type: Type.ARRAY,
          description: "Optional list of file extensions like ['.pdf', '.docx'].",
          items: { type: Type.STRING },
        },
      },
      required: ["query"],
    },
  },
  {
    name: "email_draft",
    description: "Creates and saves an email draft in Gmail with recipient, subject, body, and optional attached PC files.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        to: { type: Type.STRING, description: "Recipient email address or contact." },
        subject: { type: Type.STRING, description: "Subject of the email." },
        body: { type: Type.STRING, description: "Body text or message content." },
        account: { type: Type.STRING, description: "Which account: 'personal' or 'university'." },
        attachmentFilePaths: {
          type: Type.ARRAY,
          description: "Full file paths on the PC to attach (e.g. found via email_search_pc_files).",
          items: { type: Type.STRING },
        },
      },
      required: ["to", "subject", "body"],
    },
  },
  {
    name: "email_send",
    description: "Sends an email through Gmail. In accordance with safety rules, requires explicit confirmation unless 'auto_authorized' is true.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        to: { type: Type.STRING, description: "Recipient email address." },
        subject: { type: Type.STRING, description: "Email subject line." },
        body: { type: Type.STRING, description: "Email body text." },
        account: { type: Type.STRING, description: "Account: 'personal' or 'university'." },
        attachmentFilePaths: {
          type: Type.ARRAY,
          description: "File paths on PC to attach.",
          items: { type: Type.STRING },
        },
        confirm: {
          type: Type.BOOLEAN,
          description: "Explicit confirmation flag by the user. Must be true to dispatch.",
        },
        auto_authorized: {
          type: Type.BOOLEAN,
          description: "Set to true if user authorized automatic sending without confirmation.",
        },
      },
      required: ["to", "subject", "body"],
    },
  },
  {
    name: "email_schedule",
    description: "Schedules an email to be sent at a specific date and time in the future. Persists across PC reboots in the task database, and handles overdue alerts if the PC was off at scheduled time.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        to: { type: Type.STRING, description: "Recipient email address." },
        recipientName: { type: Type.STRING, description: "Recipient name, e.g. 'Ahmed'." },
        subject: { type: Type.STRING, description: "Email subject line." },
        body: { type: Type.STRING, description: "Email body content." },
        scheduledTime: {
          type: Type.STRING,
          description: "Target ISO 8601 date and time, e.g. '2026-09-29T10:00:00'.",
        },
        account: { type: Type.STRING, description: "Account: 'personal' or 'university'." },
        attachmentFilePaths: {
          type: Type.ARRAY,
          description: "File paths to attach from PC.",
          items: { type: Type.STRING },
        },
        autoSendAuthorized: {
          type: Type.BOOLEAN,
          description: "Whether the user authorized sending automatically without prompt when due.",
        },
      },
      required: ["to", "subject", "body", "scheduledTime"],
    },
  },
  {
    name: "tasks_check_overdue",
    description: "Checks the scheduled task database for overdue, missed, or pending scheduled email tasks (e.g. after PC restart or startup). Prompts the user: 'You asked me to send Ahmed the report at 10 AM. It's now overdue. Should I send it?'",
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
  {
    name: "calendar_create_event",
    description: "Creates an event or meeting on Google Calendar (email-to-calendar automation).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        summary: { type: Type.STRING, description: "Title of the calendar event." },
        description: { type: Type.STRING, description: "Description or notes from the email." },
        startDateTime: { type: Type.STRING, description: "Start ISO 8601 string (e.g. '2026-09-29T10:00:00Z')." },
        endDateTime: { type: Type.STRING, description: "End ISO 8601 string." },
        location: { type: Type.STRING, description: "Location or Google Meet link." },
        attendees: {
          type: Type.ARRAY,
          description: "Email addresses of invitees.",
          items: { type: Type.STRING },
        },
      },
      required: ["summary", "startDateTime", "endDateTime"],
    },
  },
  {
    name: "calendar_list_events",
    description: "Lists upcoming events and appointments from Google Calendar.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        maxResults: { type: Type.INTEGER, description: "Maximum events to list (default 10)." },
      },
    },
  },
  // ==========================================
  // REAL PLUGINS: SPOTIFY & LINKEDIN TOOLS
  // ==========================================
  {
    name: "spotify_search_play",
    description: "Searches Spotify for songs, artists, or playlists, provides audio preview, launch links, and allows controlling desktop playback.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: {
          type: Type.STRING,
          description: "Song title, artist, or music genre to search on Spotify (e.g. 'Pasoori', 'Lofi beats', 'Coldplay').",
        },
        autoPlay: {
          type: Type.BOOLEAN,
          description: "Whether to automatically open or play the top track (default: true).",
        },
      },
      required: ["query"],
    },
  },
  {
    name: "linkedin_draft_post",
    description: "Generates a viral, engaging LinkedIn post with high-converting hooks, formatted paragraphs, hashtags, and 1-click share intent link.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        topic: {
          type: Type.STRING,
          description: "The topic, milestone, project update, or story for the LinkedIn post.",
        },
        tone: {
          type: Type.STRING,
          description: "Tone of the post: 'thought_leadership', 'project_launch', 'hiring', 'milestone', 'career_advice'.",
          enum: ["thought_leadership", "project_launch", "hiring", "milestone", "career_advice"],
        },
        keyPoints: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: "Optional list of bullet points or takeaways to highlight.",
        },
      },
      required: ["topic"],
    },
  },
  {
    name: "spotify_pause_playback",
    description: "Pauses music playback on the user's connected Spotify player.",
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
  {
    name: "spotify_next_track",
    description: "Skips to the next track on the user's connected Spotify player.",
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
  {
    name: "spotify_previous_track",
    description: "Plays the previous track on the user's connected Spotify player.",
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
];

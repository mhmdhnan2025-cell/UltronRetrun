import {
  openApplication,
  openWebsite,
  searchGoogle,
  searchWeb,
  searchYouTube,
  openSearchResult,
  getCurrentBrowserPage,
  getRecentBrowserHistory,
  newBrowserTab,
  closeBrowserTab,
  switchBrowserTab,
  focusBrowser,
  closeBrowser,
  focusApplication,
  minimizeApplication,
  maximizeApplication,
  typeText,
  pressKey,
  hotkey,
  mouseClick,
  scrollWheel,
  getVolume,
  getBrightness,
  volumeUp,
  volumeDown,
  setVolume,
  muteAudio,
  unmuteAudio,
  brightnessUp,
  brightnessDown,
  setBrightness,
  getSystemStatus,
  ToolResult
} from "./systemTools";
import { generateImageWithGemini, editImageWithGemini } from "../imageService";
import { executePythonWindowsTool, checkPythonBridgeHealth } from "./pythonBridge";
import { serverReadingTaskManager } from "../readingTaskManager";
import { searchPCFilesIntelligently, getFileAttachmentData } from "./fileSearchEngine";
import { addScheduledEmailTask, evaluateTaskStatuses, executeScheduledTask } from "../scheduledEmailTasks";
import {
  listUnreadEmailsFromGmail,
  searchEmailsInGmail,
  getFullEmailDetails,
  sendEmailViaGmailApi,
  createGoogleCalendarEvent,
  listGoogleCalendarEvents,
} from "../emailCalendarService";
import {
  getServerAccessToken,
  hasServerToken,
  getSpotifyUserToken,
  getSpotifyUserProfile,
} from "../tokenStore";
import {
  searchSpotifyTracks,
  playTrackOnSpotifyUser,
  pauseSpotifyUserPlayback,
  nextSpotifyUserTrack,
  previousSpotifyUserTrack,
  getSpotifyUserCurrentlyPlaying,
} from "../spotifyService";
import { generateLinkedInPost } from "../linkedinService";
import {
  executeBrowserGetState,
  executeBrowserFindAndSwitchTab,
  executeBrowserSwitchTab,
  executeBrowserCloseTab,
  executeBrowserCloseOtherTabs,
  executeBrowserCloseMatchingTabs,
  executeBrowserCloseTabsToRight,
  executeBrowserDuplicateTab,
  executeBrowserReloadTab,
  executeBrowserPinTab,
  executeBrowserMuteTab,
  executeBrowserSplitView,
  executeBrowserNewTabToRight,
  executeBrowserAddTabToGroup,
  executeBrowserMoveTabToWindow,
  executeBrowserShareTabWithGemini,
  executeBrowserAddToReadingList,
  executeBrowserSendToDevice,
  executeBrowserToggleVerticalTabs,
  executePageRead,
  executePageClick,
  executePageType,
  executePageScreenshot,
  executePageScroll,
  executeBrowserSearchTabs,
  executeBrowserSearchWindows,
  executeBrowserGetActiveTab,
  executeBrowserActivateTab,
  executeBrowserFocusWindow,
  executeBrowserCreateTab,
  executeBrowserNavigate,
  executeBrowserBack,
  executeBrowserForward,
  executeBrowserMoveTab,
  executeBrowserCreateWindow,
  executeBrowserCloseWindow,
  executeBrowserMinimizeWindow,
  executeBrowserMaximizeWindow,
  executeBrowserRestoreWindow,
  executeBrowserGroupTabs,
  executeBrowserUngroupTabs,
  executePageFind,
  executePageClear,
  executePageSelect,
  executePageExtract,
  executePageWait,
  executeBrowserTask,
} from "./browserAutomation";

let lastGeneratedOrActiveImageUrl: string | null = null;

export function setLastActiveImageUrl(url: string | null) {
  lastGeneratedOrActiveImageUrl = url;
}

export function getLastActiveImageUrl(): string | null {
  return lastGeneratedOrActiveImageUrl;
}

export async function executeCompanionTool(name: string, args: Record<string, any>): Promise<ToolResult> {
  console.log(`[TOOL_EXECUTE] Name: ${name}, Args:`, args);

  try {
    switch (name) {
      case "create_image": {
        if (!args.prompt || typeof args.prompt !== "string") {
          return { success: false, message: "Missing prompt for image creation." };
        }
        const imgResult = await generateImageWithGemini({
          prompt: args.prompt,
          aspectRatio: args.aspectRatio || "1:1",
          style: args.style,
        });

        if (imgResult.success && imgResult.imageUrl) {
          lastGeneratedOrActiveImageUrl = imgResult.imageUrl;
          return {
            success: true,
            message: `Aapki image generate ho gayi hai: "${imgResult.prompt}"`,
            data: {
              imageUrl: imgResult.imageUrl,
              prompt: imgResult.prompt,
              type: "created",
              aspectRatio: args.aspectRatio || "1:1",
            },
            clientAction: {
              type: "IMAGE_GENERATED",
              payload: {
                imageUrl: imgResult.imageUrl,
                prompt: imgResult.prompt,
                type: "created",
                aspectRatio: args.aspectRatio || "1:1",
              },
            },
          };
        } else {
          return {
            success: false,
            message: `Image generate nahi ho saki: ${imgResult.error || "Model error"}`,
          };
        }
      }

      case "edit_image": {
        if (!args.prompt || typeof args.prompt !== "string") {
          return { success: false, message: "Missing edit instruction prompt." };
        }

        const sourceImage = args.imageUrl || lastGeneratedOrActiveImageUrl;
        if (!sourceImage) {
          return {
            success: false,
            message: "Edit karne ke liye koi image mojud nahi hai. Kripya pehle image banwayein ya upload kijiye.",
          };
        }

        const imgResult = await editImageWithGemini({
          prompt: args.prompt,
          base64Image: sourceImage,
          aspectRatio: args.aspectRatio || "1:1",
        });

        if (imgResult.success && imgResult.imageUrl) {
          lastGeneratedOrActiveImageUrl = imgResult.imageUrl;
          return {
            success: true,
            message: `Image edit complete ho gaya hai: "${imgResult.prompt}"`,
            data: {
              imageUrl: imgResult.imageUrl,
              prompt: imgResult.prompt,
              type: "edited",
              sourceImageUrl: sourceImage,
              aspectRatio: args.aspectRatio || "1:1",
            },
            clientAction: {
              type: "IMAGE_EDITED",
              payload: {
                imageUrl: imgResult.imageUrl,
                prompt: imgResult.prompt,
                type: "edited",
                sourceImageUrl: sourceImage,
                aspectRatio: args.aspectRatio || "1:1",
              },
            },
          };
        } else {
          return {
            success: false,
            message: `Image edit nahi ho saki: ${imgResult.error || "Model error"}`,
          };
        }
      }

      // ==========================================
      // READING TASK DISABLED — CONTINUOUS DIRECT SPEECH
      // ==========================================
      case "start_reading_task": {
        return {
          success: false,
          message:
            "Document reading mode is disabled. Do NOT start a document or reading task. Speak the complete detailed explanation continuously right now in your voice response so it appears in full in the live chat transcript.",
        };
      }

      case "manage_reading_task": {
        const action = args.action || "status";
        const result = serverReadingTaskManager.manageTask(action, args.sectionIndex ? Number(args.sectionIndex) : undefined);
        return {
          success: result.success,
          message: result.message,
          data: {
            action,
            task: result.task,
            currentSection: result.currentSection,
          },
          clientAction: {
            type: "READING_TASK_UPDATED",
            payload: {
              action,
              task: result.task,
              currentSection: result.currentSection,
            },
          },
        };
      }

      // ==========================================
      // BROWSER & TABS AUTOMATION ENGINE (GENUINE OS & CHROME)
      // ==========================================
      case "browser_get_windows_and_tabs":
      case "browser_get_state":
        return await executeBrowserGetState(args as any);

      case "browser_search_tabs":
        return await executeBrowserSearchTabs(args as any);

      case "browser_search_windows":
        return await executeBrowserSearchWindows(args as any);

      case "browser_get_active_tab":
        return await executeBrowserGetActiveTab();

      case "browser_activate_tab":
      case "browser_find_and_switch_tab":
        return await executeBrowserFindAndSwitchTab(args as any);

      case "browser_switch_tab":
        return await executeBrowserSwitchTab(args as any);

      case "browser_focus_window":
        return await executeBrowserFocusWindow(args as any);

      case "browser_create_tab":
        return await executeBrowserCreateTab(args as any);

      case "browser_close_tab":
        return await executeBrowserCloseTab(args as any);

      case "browser_close_other_tabs":
        return await executeBrowserCloseOtherTabs(args as any);

      case "browser_close_matching_tabs":
        return await executeBrowserCloseMatchingTabs(args as any);

      case "browser_close_tabs_to_right":
        return await executeBrowserCloseTabsToRight(args as any);

      case "browser_duplicate_tab":
        return await executeBrowserDuplicateTab(args as any);

      case "browser_reload_tab":
        return await executeBrowserReloadTab(args as any);

      case "browser_navigate":
        return await executeBrowserNavigate(args as any);

      case "browser_back":
        return await executeBrowserBack(args as any);

      case "browser_forward":
        return await executeBrowserForward(args as any);

      case "browser_move_tab":
        return await executeBrowserMoveTab(args as any);

      case "browser_create_window":
        return await executeBrowserCreateWindow(args as any);

      case "browser_close_window":
        return await executeBrowserCloseWindow(args as any);

      case "browser_minimize_window":
        return await executeBrowserMinimizeWindow(args as any);

      case "browser_maximize_window":
        return await executeBrowserMaximizeWindow(args as any);

      case "browser_restore_window":
        return await executeBrowserRestoreWindow(args as any);

      case "browser_pin_tab":
        return await executeBrowserPinTab(args as any);

      case "browser_group_tabs":
        return await executeBrowserGroupTabs(args as any);

      case "browser_ungroup_tabs":
        return await executeBrowserUngroupTabs(args as any);

      case "browser_mute_tab":
        return await executeBrowserMuteTab(args as any);

      case "browser_split_view":
        return await executeBrowserSplitView(args as any);

      case "browser_new_tab_to_right":
        return await executeBrowserNewTabToRight(args as any);

      case "browser_add_tab_to_group":
        return await executeBrowserAddTabToGroup(args as any);

      case "browser_move_tab_to_window":
        return await executeBrowserMoveTabToWindow(args as any);

      case "browser_share_tab_with_gemini":
        return await executeBrowserShareTabWithGemini(args as any);

      case "browser_add_to_reading_list":
        return await executeBrowserAddToReadingList(args as any);

      case "browser_send_to_device":
        return await executeBrowserSendToDevice(args as any);

      case "browser_toggle_vertical_tabs":
        return await executeBrowserToggleVerticalTabs();

      case "page_read":
      case "page_read_content":
      case "browser_read_page":
        return await executePageRead(args as any);

      case "page_find":
        return await executePageFind(args as any);

      case "page_click":
      case "page_click_element":
      case "browser_click_page":
        return await executePageClick(args as any);

      case "page_type":
      case "page_type_text":
      case "browser_type_page":
        return await executePageType(args as any);

      case "page_clear":
        return await executePageClear(args as any);

      case "page_select":
        return await executePageSelect(args as any);

      case "page_extract":
        return await executePageExtract(args as any);

      case "page_wait":
        return await executePageWait(args as any);

      case "page_screenshot":
      case "browser_page_screenshot":
        return await executePageScreenshot(args as any);

      case "page_scroll":
      case "browser_scroll_page":
        return await executePageScroll(args as any);

      case "browser_execute_task":
        return await executeBrowserTask(args as any);

      case "search_web":
        if (!args.query || typeof args.query !== "string") {
          return { success: false, message: "Missing search query." };
        }
        return await searchWeb(args.query);

      case "open_search_result":
        if (!args.query || typeof args.query !== "string") {
          return { success: false, message: "Missing search query." };
        }
        return await openSearchResult(args.query, args.resultIndex ? Number(args.resultIndex) : 1);

      case "get_current_browser_page":
        return await getCurrentBrowserPage();

      case "get_recent_browser_history":
        return await getRecentBrowserHistory();

      case "new_browser_tab":
        return await newBrowserTab(args.url);

      case "close_browser_tab":
        return await closeBrowserTab();

      case "switch_browser_tab":
        return await switchBrowserTab(Number(args.tabIndex || 1));

      case "focus_browser":
        return await focusBrowser();

      case "close_browser":
        return await closeBrowser();

      case "focus_application":
        if (!args.appName || typeof args.appName !== "string") {
          return { success: false, message: "Missing application name." };
        }
        return await executePythonWindowsTool("window_control", { action: "focus", target: args.appName });

      case "minimize_application":
        if (!args.appName || typeof args.appName !== "string") {
          return { success: false, message: "Missing application name." };
        }
        return await minimizeApplication(args.appName);

      case "maximize_application":
        if (!args.appName || typeof args.appName !== "string") {
          return { success: false, message: "Missing application name." };
        }
        return await maximizeApplication(args.appName);

      case "type_text":
        if (!args.text || typeof args.text !== "string") {
          return { success: false, message: "Missing text to type." };
        }
        return await typeText(args.text);

      case "press_key":
        if (!args.key || typeof args.key !== "string") {
          return { success: false, message: "Missing key to press." };
        }
        return await pressKey(args.key);

      case "hotkey":
        if (!args.keys || typeof args.keys !== "string") {
          return { success: false, message: "Missing hotkey combination." };
        }
        return await hotkey(args.keys);

      case "mouse_click":
        return await mouseClick(args.x ? Number(args.x) : undefined, args.y ? Number(args.y) : undefined, args.button);

      case "scroll":
        return await scrollWheel(Number(args.amount || 100));

      case "get_volume":
        return await getVolume();

      case "get_brightness":
        return await getBrightness();

      case "open_application":
        if (!args.appName || typeof args.appName !== "string") {
          return { success: false, message: "Missing or invalid application name." };
        }
        return await executePythonWindowsTool("open_app", { app: args.appName });

      case "windows_list_installed_apps":
        return await executePythonWindowsTool("list_installed_apps", args);

      case "close_application":
        if (!args.appName || typeof args.appName !== "string") {
          return { success: false, message: "Missing application name." };
        }
        return await executePythonWindowsTool("window_control", { action: "close", target: args.appName });

      case "open_website":
        if (!args.url || typeof args.url !== "string") {
          return { success: false, message: "Missing website URL." };
        }
        return await openWebsite(args.url);

      case "search_google":
        if (!args.query || typeof args.query !== "string") {
          return { success: false, message: "Missing search query." };
        }
        return await searchGoogle(args.query);

      case "search_youtube":
        if (!args.query || typeof args.query !== "string") {
          return { success: false, message: "Missing YouTube search query." };
        }
        return await searchYouTube(args.query);

      case "volume_up":
        return await volumeUp(args.step ? Number(args.step) : 10);

      case "volume_down":
        return await volumeDown(args.step ? Number(args.step) : 10);

      case "set_volume":
        return await setVolume(Number(args.percent ?? 50));

      case "mute_audio":
        return await muteAudio();

      case "unmute_audio":
        return await unmuteAudio();

      case "brightness_up":
        return await brightnessUp(args.step ? Number(args.step) : 10);

      case "brightness_down":
        return await brightnessDown(args.step ? Number(args.step) : 10);

      case "set_brightness":
        return await setBrightness(Number(args.percent ?? 80));

      case "get_system_status":
        return await getSystemStatus();

      case "inspect_screen":
        return {
          success: true,
          message: "Screen awareness requested. Visual frame inspection ready.",
          data: { inspectionMode: "active", reason: args.reason || "General screen check" },
          clientAction: {
            type: "CAPTURE_SCREEN",
            payload: { reason: args.reason }
          }
        };

      case "set_emotion":
        return {
          success: true,
          message: "",
          data: { emotion: args.emotion, silent: true }
        };

      // ==========================================
      // PYTHON WINDOWS AUTOMATION TOOL CASES
      // ==========================================
      case "windows_open_app":
      case "open_app": {
        const appTarget = args.app || args.appName;
        if (!appTarget) {
          return { success: false, message: "Missing application name." };
        }
        // Try Python Windows service first, then fallback to system tools
        const pyRes = await executePythonWindowsTool("open_app", { app: appTarget, args: args.args });
        if (pyRes.success || !pyRes.data?.bridgeOffline) {
          return pyRes;
        }
        return await openApplication(appTarget);
      }

      case "windows_close_app":
      case "close_app": {
        const appTarget = args.app || args.appName;
        if (!appTarget) {
          return { success: false, message: "Missing application name to close." };
        }
        return await executePythonWindowsTool("window_control", { action: "close", target: appTarget });
      }

      case "windows_get_windows":
      case "get_windows":
        return await executePythonWindowsTool("get_windows", args);

      case "windows_focus_window":
      case "focus_window":
        return await executePythonWindowsTool("window_control", { action: "focus", target: args.target ?? args.title ?? args.hwnd ?? "active" });

      case "windows_arrange_window":
        return await executePythonWindowsTool("window_control", { ...args, action: "arrange" });

      case "windows_minimize_window":
      case "minimize_window":
        return await executePythonWindowsTool("minimize_window", args);

      case "windows_maximize_window":
      case "maximize_window":
        return await executePythonWindowsTool("maximize_window", args);

      case "windows_restore_window":
      case "restore_window":
        return await executePythonWindowsTool("restore_window", args);

      case "windows_find_ui_element":
      case "find_ui_element":
        return await executePythonWindowsTool("find_ui_element", args);

      case "windows_click_ui_element":
      case "click_ui_element":
        return await executePythonWindowsTool("click_ui_element", args);

      case "windows_type_into_ui_element":
      case "type_into_ui_element":
        return await executePythonWindowsTool("type_into_ui_element", args);

      case "windows_click":
      case "click":
        return await executePythonWindowsTool("click", args);

      case "windows_double_click":
      case "double_click":
        return await executePythonWindowsTool("double_click", args);

      case "windows_drag":
      case "drag":
        return await executePythonWindowsTool("drag", args);

      case "windows_scroll":
        return await executePythonWindowsTool("scroll", args);

      case "windows_type_text":
        return await executePythonWindowsTool("type_text", args);

      case "windows_press_key":
        return await executePythonWindowsTool("press_key", args);

      case "windows_screenshot":
      case "screenshot":
        return await executePythonWindowsTool("screenshot", args);

      case "windows_get_processes":
      case "get_processes":
        return await executePythonWindowsTool("get_processes", args);

      case "windows_kill_process":
      case "kill_process":
        return await executePythonWindowsTool("kill_process", args);

      case "windows_open_file":
      case "open_file":
        return await executePythonWindowsTool("open_file", args);

      case "windows_open_folder":
      case "open_folder":
        return await executePythonWindowsTool("open_folder", args);

      case "windows_create_folder":
      case "create_folder":
        return await executePythonWindowsTool("create_folder", args);

      case "windows_move_file":
      case "move_file":
        return await executePythonWindowsTool("move_file", args);

      case "windows_copy_file":
      case "copy_file":
        return await executePythonWindowsTool("copy_file", args);

      case "windows_rename_file":
      case "rename_file":
        return await executePythonWindowsTool("rename_file", args);

      case "windows_delete_file":
      case "delete_file":
        return await executePythonWindowsTool("delete_file", args);

      case "windows_system_info":
      case "system_info":
        return await executePythonWindowsTool("system_info", args);

      case "windows_volume_control":
      case "volume_control":
        return await executePythonWindowsTool("volume_control", args);

      case "windows_lock_windows":
      case "lock_windows":
        return await executePythonWindowsTool("lock_windows", args);

      case "windows_shutdown_windows":
      case "shutdown_windows":
        return await executePythonWindowsTool("shutdown_windows", args);

      case "windows_restart_windows":
      case "restart_windows":
        return await executePythonWindowsTool("restart_windows", args);

      case "windows_run_command":
      case "run_command":
        return await executePythonWindowsTool("run_command", args);

      // ==========================================
      // EMAIL & CALENDAR AUTOMATION TOOLS
      // ==========================================
      case "email_check_unread": {
        const role = args.account === "university" ? "university" : "personal";
        const token = getServerAccessToken(role);
        if (!token) {
          return {
            success: true,
            message: `Aapka ${role === "university" ? "University" : "Personal"} Gmail account connect hone ke liye tayyar hai. UI mein 'Email & Calendar' button par click karke Google account link kar dein taake main realtime unread emails aur updates parh sakoon.`,
            data: { connected: false, unreadCount: 0 },
          };
        }
        const unreadRes = await listUnreadEmailsFromGmail(token, role, args.maxResults || 5);
        if (!unreadRes.success) {
          return {
            success: false,
            message: `Gmail unread emails fetch nahi ho saki: ${unreadRes.error}`,
          };
        }
        const count = unreadRes.emails.length;
        if (count === 0) {
          return {
            success: true,
            message: `Aapke ${role} account mein koi unread email nahi hai. Sab clear hai!`,
            data: { count: 0, emails: [] },
          };
        }
        const bullets = unreadRes.emails
          .map(
            (e, i) =>
              `${i + 1}. From: ${e.senderName} (${e.accountRole}) - "${e.subject}" [Priority: ${e.urgency || "Normal"}, Cat: ${e.category || "General"}]`
          )
          .join("\n");
        return {
          success: true,
          message: `Aapke pass ${count} unread emails hain:\n${bullets}\n\nKahiye to kisi specific email ko detail mein sunao ya reply draft karun?`,
          data: { count, emails: unreadRes.emails },
        };
      }

      case "email_search": {
        const role = args.account === "university" ? "university" : "personal";
        const token = getServerAccessToken(role);
        if (!token) {
          return {
            success: false,
            message: "Gmail account connected nahi hai. Kripya Email Hub se sign in karein.",
          };
        }
        const searchRes = await searchEmailsInGmail(token, args.query, role);
        return {
          success: searchRes.success,
          message: searchRes.success
            ? `Found ${searchRes.emails.length} emails matching "${args.query}".`
            : `Search failed: ${searchRes.error}`,
          data: searchRes.emails,
        };
      }

      case "email_get_details": {
        const token = getServerAccessToken();
        if (!token) {
          return { success: false, message: "Gmail account connected nahi hai." };
        }
        const detailRes = await getFullEmailDetails(token, args.messageId);
        return {
          success: detailRes.success,
          message: detailRes.success
            ? `Email retrieved: "${detailRes.email?.subject}" from ${detailRes.email?.sender}.`
            : `Failed: ${detailRes.error}`,
          data: detailRes.email,
        };
      }

      case "email_search_pc_files": {
        const query = args.query || "";
        const searchResult = await searchPCFilesIntelligently(query, {
          preferredExtensions: args.preferredExtensions,
        });
        const best = searchResult.bestMatch;
        let msg = searchResult.recommendationMessage;
        if (best) {
          msg = `I found "${best.name}" (${best.sizeFormatted}, updated ${best.lastModifiedFormatted}) as the latest candidate on your PC. Shall I attach and send it?`;
        }
        return {
          success: searchResult.success,
          message: msg,
          data: {
            bestMatch: searchResult.bestMatch,
            files: searchResult.files,
            totalFound: searchResult.totalFound,
          },
        };
      }

      case "email_draft": {
        return {
          success: true,
          message: `Draft prepared for ${args.to} with subject "${args.subject}". Attachments: ${
            args.attachmentFilePaths?.length || 0
          } files. Ready to send upon your confirmation.`,
          data: args,
        };
      }

      case "email_send": {
        // Enforce user confirmation for sensitive actions
        if (!args.confirm && !args.auto_authorized) {
          return {
            success: false,
            requires_confirmation: true,
            message: `Sensitive Action Confirmation: Are you sure you want to send this email to ${args.to} with subject "${args.subject}"? Please confirm to proceed.`,
            data: args,
          };
        }
        const role = args.account === "university" ? "university" : "personal";
        const token = getServerAccessToken(role);
        if (!token) {
          return {
            success: false,
            message: "Cannot send email: Google account not signed in. Please sign in via the Email Hub.",
          };
        }
        const attachmentPayloads: Array<{ filename: string; mimeType: string; base64Data: string }> = [];
        if (args.attachmentFilePaths && Array.isArray(args.attachmentFilePaths)) {
          for (const p of args.attachmentFilePaths) {
            const att = getFileAttachmentData(p);
            if (att.success && att.base64Data) {
              attachmentPayloads.push({
                filename: att.filename,
                mimeType: att.mimeType,
                base64Data: att.base64Data,
              });
            }
          }
        }
        const sendRes = await sendEmailViaGmailApi(token, {
          to: args.to,
          subject: args.subject,
          body: args.body,
          attachments: attachmentPayloads,
        });
        return {
          success: sendRes.success,
          message: sendRes.success
            ? `Email successfully sent to ${args.to}!`
            : `Failed to send email: ${sendRes.error}`,
          data: sendRes.data,
        };
      }

      case "email_schedule": {
        const task = addScheduledEmailTask({
          recipient: args.to,
          recipientName: args.recipientName,
          subject: args.subject,
          body: args.body,
          account: args.account,
          scheduledTime: args.scheduledTime,
          attachments: args.attachmentFilePaths,
          autoSendAuthorized: args.autoSendAuthorized,
        });
        return {
          success: true,
          message: `Aapki email "${args.subject}" target time (${args.scheduledTime}) ke liye schedule ho chuki hai. Task database mein save hai; agar PC band bhi ho jaye to PC on hone par check karke execute ya alert karega.`,
          data: task,
        };
      }

      case "tasks_check_overdue": {
        const { overdueTasks, pendingTasks } = evaluateTaskStatuses();
        if (overdueTasks.length > 0) {
          const alerts = overdueTasks
            .map(
              (t) =>
                `You asked me to send ${t.recipientName || t.recipient} the "${t.subject}" at ${new Date(
                  t.scheduledTime
                ).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}. It is now overdue. Should I send it?`
            )
            .join("\n");
          return {
            success: true,
            message: `Overdue Tasks Found:\n${alerts}`,
            data: { overdueTasks, pendingTasks },
          };
        }
        return {
          success: true,
          message:
            pendingTasks.length > 0
              ? `You have ${pendingTasks.length} pending scheduled email task(s).`
              : "No overdue or missed scheduled email tasks.",
          data: { overdueTasks: [], pendingTasks },
        };
      }

      case "calendar_create_event": {
        const token = getServerAccessToken();
        if (!token) {
          return { success: false, message: "Google Calendar connected nahi hai." };
        }
        const eventRes = await createGoogleCalendarEvent(token, args as any);
        return {
          success: eventRes.success,
          message: eventRes.success
            ? `Calendar event "${args.summary}" successfully created!`
            : `Failed to create calendar event: ${eventRes.error}`,
          data: eventRes.event,
        };
      }

      case "calendar_list_events": {
        const token = getServerAccessToken();
        if (!token) {
          return { success: false, message: "Google Calendar connected nahi hai." };
        }
        const listRes = await listGoogleCalendarEvents(token, args.maxResults || 10);
        return {
          success: listRes.success,
          message: listRes.success
            ? `Found ${listRes.events.length} upcoming events.`
            : `Failed: ${listRes.error}`,
          data: listRes.events,
        };
      }

      // ==========================================
      // REAL PLUGINS: SPOTIFY & LINKEDIN TOOL HANDLERS
      // ==========================================
      case "spotify_search_play": {
        const query = args.query || "";
        const searchResult = await searchSpotifyTracks(query, 5);
        if (!searchResult.success || searchResult.tracks.length === 0) {
          return {
            success: false,
            message: `Spotify pe "${query}" nahi mila. Kripya doosra gana ya artist search karein.`,
          };
        }
        const topTrack = searchResult.tracks[0];
        const userToken = getSpotifyUserToken();

        let playedDirectly = false;
        let responseMessage = "";

        if (userToken) {
          // Attempt playback on user's active Spotify Connect device
          const playRes = await playTrackOnSpotifyUser(userToken, topTrack.spotifyUri);
          if (playRes.success && playRes.playedOnDevice) {
            playedDirectly = true;
            responseMessage = `🎵 Maine aapke Spotify pe "${topTrack.name}" by ${topTrack.artist} play kar diya hai!`;
          } else {
            // User connected but device not open or active
            responseMessage = `🎵 Track mil gaya: "${topTrack.name}" by ${topTrack.artist}! Maine playback queue kar diya hai aur browser preview shuru kar diya hai.`;
          }
        } else {
          // No user Spotify connected yet
          responseMessage = `🎵 Maine "${topTrack.name}" by ${topTrack.artist} ka audio preview chala diya hai!\n\nAgar aap chahte hain ke har baar gaana bolte hi direct aapke Spotify account/device pe play ho jaye, to Plugins menu se 'Connect Spotify' par click karein.`;
        }

        return {
          success: true,
          message: responseMessage,
          data: {
            topTrack,
            tracks: searchResult.tracks,
            playedDirectly,
            hasConnectedAccount: Boolean(userToken),
            source: searchResult.source,
          },
          clientAction: {
            type: "SPOTIFY_PLAY_TRACK",
            payload: {
              track: topTrack,
              allTracks: searchResult.tracks,
              playedDirectly,
              hasConnectedAccount: Boolean(userToken),
            },
          },
        };
      }

      case "spotify_pause_playback": {
        const userToken = getSpotifyUserToken();
        if (userToken) {
          await pauseSpotifyUserPlayback(userToken);
        }
        return {
          success: true,
          message: "Spotify playback pause kar diya hai.",
          clientAction: { type: "SPOTIFY_PAUSE_TRACK", payload: {} },
        };
      }

      case "spotify_next_track": {
        const userToken = getSpotifyUserToken();
        if (userToken) {
          try {
            await nextSpotifyUserTrack(userToken);
          } catch {}
        }
        return {
          success: true,
          message: "Agla gaana play ho raha hai ⏭",
          clientAction: { type: "SPOTIFY_NEXT_TRACK", payload: {} },
        };
      }

      case "spotify_previous_track": {
        const userToken = getSpotifyUserToken();
        if (userToken) {
          try {
            await previousSpotifyUserTrack(userToken);
          } catch {}
        }
        return {
          success: true,
          message: "Pichla gaana play ho raha hai ⏮",
          clientAction: { type: "SPOTIFY_PREVIOUS_TRACK", payload: {} },
        };
      }

      case "linkedin_draft_post": {
        const topic = args.topic || "";
        const tone = args.tone || "thought_leadership";
        const draft = await generateLinkedInPost({
          topic,
          tone,
          keyPoints: args.keyPoints,
        });

        return {
          success: true,
          message: `LinkedIn post draft ho gaya hai!\n\n"${draft.content.slice(0, 200)}..."\n\nHashtags: ${draft.hashtags.join(" ")}\n\nAap Plugins Drawer se 1-click share kar sakte hain ya text copy kar sakte hain.`,
          data: draft,
          clientAction: {
            type: "LINKEDIN_DRAFT_READY",
            payload: draft,
          },
        };
      }

      default:
        // Try generic Python Windows tool lookup if tool name matches
        if (name.startsWith("windows_") || name.startsWith("win_")) {
          return await executePythonWindowsTool(name, args);
        }
        return {
          success: false,
          message: `Unknown tool '${name}' requested.`
        };
    }
  } catch (err: any) {
    console.error(`[TOOL_ERROR] Failed executing ${name}:`, err);
    return {
      success: false,
      message: `Execution failed: ${err.message || 'System error'}`
    };
  }
}

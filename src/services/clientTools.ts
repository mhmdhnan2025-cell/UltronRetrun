// Real client-side browser and system automation dispatcher
import { audioPlaybackManager } from './audioPlaybackManager';
import { clientReadingTaskManager } from './readingTaskManager';
import { globalTaskManager } from './taskManager';
import { toastManager } from './toastService';
import { spotifyPlayerManager } from './spotifyPlayerState';

export function handleClientAction(action: { type: string; payload: any }): void {
  console.log('[CLIENT_ACTION_DISPATCH]', action);

  switch (action.type) {
    case 'READING_TASK_STARTED': {
      if (action.payload?.task) {
        clientReadingTaskManager.loadTask(action.payload.task);
      }
      break;
    }

    case 'READING_TASK_UPDATED': {
      if (action.payload?.action === 'pause') {
        clientReadingTaskManager.pause();
      } else if (action.payload?.action === 'resume') {
        clientReadingTaskManager.resume();
      } else if (action.payload?.action === 'skip') {
        clientReadingTaskManager.skip();
      } else if (action.payload?.action === 'cancel') {
        clientReadingTaskManager.cancel();
      } else if (action.payload?.task) {
        clientReadingTaskManager.updateTaskState(action.payload.task);
      }
      break;
    }

    case 'OPEN_URL': {
      const url = action.payload?.url || (action.payload?.appName ? getAppDefaultUrl(action.payload.appName) : null);
      if (url) {
        try {
          const win = window.open(url, '_blank', 'noopener,noreferrer');
          if (!win) {
            console.warn('[CLIENT_ACTION] Popup blocked by browser for:', url);
          }
        } catch (e) {
          console.warn('[CLIENT_ACTION] Failed to open URL:', e);
        }

        globalTaskManager.setTask(
          {
            id: `url_${Date.now()}`,
            type: 'browser',
            title: `Opened ${url}`,
            status: 'running',
            updatedAt: Date.now(),
          },
          4000
        );
      }
      break;
    }

    case 'NEW_TAB': {
      const url = action.payload?.url || 'https://www.google.com';
      try {
        window.open(url, '_blank', 'noopener,noreferrer');
      } catch {}
      globalTaskManager.setTask(
        {
          id: `tab_${Date.now()}`,
          type: 'browser',
          title: `New tab: ${url}`,
          status: 'running',
          updatedAt: Date.now(),
        },
        3000
      );
      break;
    }

    case 'SWITCH_TAB': {
      const { url, title, domain, tabIndex } = action.payload || {};
      playHapticTone(587, 0.08); // high chime

      if (url) {
        try {
          // Open or focus the tab in user's browser
          const targetWin = window.open(url, '_blank', 'noopener,noreferrer');
          if (targetWin) {
            try {
              targetWin.focus();
            } catch {}
          }
        } catch (e) {
          console.warn('[CLIENT_ACTION] Tab switch navigation blocked:', e);
        }
      }

      const displayTitle = title ? `Switched to: ${title}` : `Switched to Tab #${tabIndex || ''}`;
      globalTaskManager.setTask(
        {
          id: `switch_${Date.now()}`,
          type: 'browser',
          title: displayTitle,
          status: 'completed',
          updatedAt: Date.now(),
        },
        5000
      );

      // Dispatch event to synchronize any active UI panels
      try {
        window.dispatchEvent(
          new CustomEvent('browser_tab_switched', { detail: action.payload })
        );
      } catch {}
      break;
    }

    case 'DUPLICATE_TAB': {
      const { url, title } = action.payload || {};
      playHapticTone(520, 0.08);

      if (url) {
        try {
          window.open(url, '_blank', 'noopener,noreferrer');
        } catch {}
      }

      globalTaskManager.setTask(
        {
          id: `dup_${Date.now()}`,
          type: 'browser',
          title: `Duplicated: ${title || 'Active Tab'}`,
          status: 'completed',
          updatedAt: Date.now(),
        },
        4000
      );

      try {
        window.dispatchEvent(
          new CustomEvent('browser_tab_duplicated', { detail: action.payload })
        );
      } catch {}
      break;
    }

    case 'CLOSE_TAB': {
      const { title } = action.payload || {};
      playHapticTone(370, 0.08);

      globalTaskManager.setTask(
        {
          id: `close_${Date.now()}`,
          type: 'browser',
          title: `Closed Tab: ${title || 'Selected Tab'}`,
          status: 'completed',
          updatedAt: Date.now(),
        },
        3500
      );

      try {
        window.dispatchEvent(
          new CustomEvent('browser_tab_closed', { detail: action.payload })
        );
      } catch {}
      break;
    }

    case 'CLOSE_OTHER_TABS': {
      const { keptTitle } = action.payload || {};
      playHapticTone(440, 0.1);

      globalTaskManager.setTask(
        {
          id: `close_others_${Date.now()}`,
          type: 'browser',
          title: `Closed other tabs (Kept: ${keptTitle || 'Active'})`,
          status: 'completed',
          updatedAt: Date.now(),
        },
        4000
      );

      try {
        window.dispatchEvent(
          new CustomEvent('browser_tab_closed', { detail: action.payload })
        );
      } catch {}
      break;
    }

    case 'CLOSE_MATCHING_TABS': {
      const { query, closedCount } = action.payload || {};
      playHapticTone(392, 0.1);

      globalTaskManager.setTask(
        {
          id: `close_match_${Date.now()}`,
          type: 'browser',
          title: `Closed ${closedCount || 'all'} tabs matching "${query}"`,
          status: 'completed',
          updatedAt: Date.now(),
        },
        4000
      );

      try {
        window.dispatchEvent(
          new CustomEvent('browser_tab_closed', { detail: action.payload })
        );
      } catch {}
      break;
    }

    case 'NEW_TAB_TO_RIGHT': {
      const url = action.payload?.url || 'https://www.google.com';
      try {
        window.open(url, '_blank', 'noopener,noreferrer');
      } catch {}
      globalTaskManager.setTask(
        {
          id: `new_right_${Date.now()}`,
          type: 'browser',
          title: `New tab opened to the right`,
          status: 'completed',
          updatedAt: Date.now(),
        },
        3000
      );
      break;
    }

    case 'SPLIT_VIEW': {
      globalTaskManager.setTask(
        {
          id: `split_${Date.now()}`,
          type: 'browser',
          title: `Split view layout toggled`,
          status: 'completed',
          updatedAt: Date.now(),
        },
        3000
      );
      break;
    }

    case 'RELOAD_TAB': {
      globalTaskManager.setTask(
        {
          id: `reload_${Date.now()}`,
          type: 'browser',
          title: `Tab reloaded (Ctrl+R)`,
          status: 'completed',
          updatedAt: Date.now(),
        },
        2500
      );
      break;
    }

    case 'PIN_TAB': {
      const pinned = action.payload?.pinned;
      globalTaskManager.setTask(
        {
          id: `pin_${Date.now()}`,
          type: 'browser',
          title: pinned ? 'Tab pinned' : 'Tab unpinned',
          status: 'completed',
          updatedAt: Date.now(),
        },
        2500
      );
      break;
    }

    case 'MUTE_TAB': {
      const muted = action.payload?.muted;
      globalTaskManager.setTask(
        {
          id: `mute_${Date.now()}`,
          type: 'browser',
          title: muted ? 'Tab audio muted' : 'Tab audio unmuted',
          status: 'completed',
          updatedAt: Date.now(),
        },
        2500
      );
      break;
    }

    case 'SHARE_TAB_WITH_GEMINI': {
      const { title } = action.payload || {};
      globalTaskManager.setTask(
        {
          id: `gemini_share_${Date.now()}`,
          type: 'browser',
          title: `Shared "${title || 'Tab'}" with Gemini Live`,
          status: 'completed',
          updatedAt: Date.now(),
        },
        4000
      );
      break;
    }

    case 'ADD_TO_READING_LIST': {
      const { title } = action.payload || {};
      globalTaskManager.setTask(
        {
          id: `read_list_${Date.now()}`,
          type: 'browser',
          title: `Added "${title || 'Page'}" to Reading List`,
          status: 'completed',
          updatedAt: Date.now(),
        },
        3500
      );
      break;
    }

    case 'SEND_TO_DEVICE': {
      const { deviceName, title } = action.payload || {};
      globalTaskManager.setTask(
        {
          id: `device_${Date.now()}`,
          type: 'browser',
          title: `Sent "${title || 'Tab'}" to ${deviceName || 'Galaxy Phone'}`,
          status: 'completed',
          updatedAt: Date.now(),
        },
        4000
      );
      break;
    }

    case 'SEARCH_GOOGLE': {
      const query = action.payload?.query;
      if (query) {
        const searchUrl = `https://www.google.com/search?q=${encodeURIComponent(query)}`;
        try {
          window.open(searchUrl, '_blank', 'noopener,noreferrer');
        } catch {}
        globalTaskManager.setTask(
          {
            id: `google_${Date.now()}`,
            type: 'browser',
            title: `Searching Google: "${query}"`,
            status: 'running',
            updatedAt: Date.now(),
          },
          4000
        );
      }
      break;
    }

    case 'SEARCH_YOUTUBE': {
      const query = action.payload?.query;
      if (query) {
        const ytUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
        try {
          window.open(ytUrl, '_blank', 'noopener,noreferrer');
        } catch {}
        globalTaskManager.setTask(
          {
            id: `youtube_${Date.now()}`,
            type: 'browser',
            title: `Searching YouTube: "${query}"`,
            status: 'running',
            updatedAt: Date.now(),
          },
          4000
        );
      }
      break;
    }

    case 'SET_VOLUME': {
      playHapticTone(440, 0.05);
      const vol = action.payload?.volume ?? 50;
      const muted = action.payload?.isMuted ?? false;
      globalTaskManager.setTask(
        {
          id: 'volume_status',
          type: 'windows',
          title: muted ? 'Volume muted' : `Volume: ${vol}%`,
          status: 'running',
          updatedAt: Date.now(),
        },
        2500
      );
      break;
    }

    case 'FOCUS_BROWSER': {
      window.focus?.();
      break;
    }

    case 'SPOTIFY_PLAY_TRACK': {
      const track = action.payload?.track;
      if (track) {
        spotifyPlayerManager.playTrack(
          track,
          action.payload?.allTracks || [],
          Boolean(action.payload?.playedDirectly)
        );
      }
      break;
    }

    case 'SPOTIFY_PAUSE_TRACK': {
      spotifyPlayerManager.pause();
      break;
    }

    case 'SPOTIFY_RESUME_TRACK': {
      spotifyPlayerManager.resume();
      break;
    }

    case 'SPOTIFY_NEXT_TRACK': {
      spotifyPlayerManager.next();
      break;
    }

    case 'SPOTIFY_PREVIOUS_TRACK': {
      spotifyPlayerManager.previous();
      break;
    }

    default:
      console.warn('Unhandled client action type:', action.type);
  }
}

function getAppDefaultUrl(appName: string): string | null {
  const norm = appName.toLowerCase();
  if (norm.includes('chrome') || norm.includes('google')) return 'https://www.google.com';
  if (norm.includes('youtube')) return 'https://www.youtube.com';
  if (norm.includes('spotify')) return 'https://open.spotify.com';
  if (norm.includes('github')) return 'https://github.com';
  if (norm.includes('discord')) return 'https://discord.com/app';
  if (norm.includes('chatgpt') || norm.includes('openai')) return 'https://chatgpt.com';
  if (norm.includes('reddit')) return 'https://reddit.com';
  return null;
}

export function playHapticTone(freq: number = 520, duration: number = 0.08): void {
  try {
    const ctx = audioPlaybackManager.getAudioContext();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.5, ctx.currentTime + duration);

    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start();
    osc.stop(ctx.currentTime + duration);
  } catch (e) {
    // Audio tone suppressed
  }
}

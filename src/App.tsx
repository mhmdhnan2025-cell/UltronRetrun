import React, { useState, useEffect, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { voiceSessionManager } from './services/voiceSessionManager';
import { audioPlaybackManager } from './services/audioPlaybackManager';
import { audioOutputManager } from './services/audioOutputManager';
import { StorageService } from './services/storageService';
import { AuraVisualizer } from './components/AuraVisualizer';
import { CompanionHeader } from './components/CompanionHeader';
import { ControlBar } from './components/ControlBar';
import { LiveChatStream } from './components/LiveChatStream';
import { ConversationDrawer } from './components/ConversationDrawer';
import { WindowsControlPanel } from './components/WindowsControlPanel';
import { SettingsModal } from './components/SettingsModal';
import { ImageStudioModal } from './components/ImageStudioModal';
import { DesktopSourcePickerModal } from './components/DesktopSourcePickerModal';
import { EmailAutomationHubModal } from './components/EmailAutomationHubModal';
import { PluginsDrawer } from './components/PluginsDrawer';
import { SpotifyPlayerWidget } from './components/SpotifyPlayerWidget';
import { scheduledEmailManager } from './services/scheduledEmailManager';
import { isElectron } from './services/screenCapture';
import {
  AssistantEmotion,
  AssistantState,
  ChatMessage,
  Conversation,
  DesktopMediaSource,
  GeneratedImageItem,
  LiveVoiceConfig,
  QueuedSpeechPayload,
  ToolExecutionEvent,
  VisualizerStyle,
  VisualizerTheme,
} from './types';
import { playHapticTone } from './services/clientTools';
import { systemHealthManager } from './services/systemHealthManager';
import { toastManager } from './services/toastService';
import { ToastNotificationContainer } from './components/ToastNotification';
import { TaskStatusBar } from './components/TaskStatusBar';
import { clientReadingTaskManager } from './services/readingTaskManager';
import { devanagariToRomanUrdu } from './utils/transliterate';
import {
  Languages,
  Volume2,
  Sparkles,
  MessageSquare,
  ChevronRight,
  Bot,
  Blocks,
} from 'lucide-react';

export default function App() {
  const [state, setState] = useState<AssistantState>('READY');
  const [emotion, setEmotion] = useState<AssistantEmotion>('NEUTRAL');
  const [isConnected, setIsConnected] = useState<boolean>(false);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [screenActive, setScreenActive] = useState<boolean>(false);

  // Live Chat Panel Visibility (Opens on Start Session / Transcript card click / input, Closes with X animation)
  const [isChatPanelOpen, setIsChatPanelOpen] = useState<boolean>(false);

  // Conversations & Persistent Transcript Storage
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string>('');

  // Panels & Drawers
  const [isDrawerOpen, setIsDrawerOpen] = useState<boolean>(false);
  const [isControlsOpen, setIsControlsOpen] = useState<boolean>(false);
  const [controlsInitialTab, setControlsInitialTab] = useState<
    'deck' | 'browser' | 'windows' | 'processes' | 'system' | 'tools'
  >('deck');
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [isImageStudioOpen, setIsImageStudioOpen] = useState<boolean>(false);
  const [isEmailHubOpen, setIsEmailHubOpen] = useState<boolean>(false);
  const [isPluginsOpen, setIsPluginsOpen] = useState<boolean>(false);
  const [selectedStudioImage, setSelectedStudioImage] = useState<GeneratedImageItem | null>(null);

  const handleOpenBrowserTabs = () => {
    setControlsInitialTab('browser');
    setIsControlsOpen(true);
  };

  const handleOpenControlsHub = (tab: 'deck' | 'browser' | 'windows' | 'processes' | 'system' | 'tools' = 'deck') => {
    setControlsInitialTab(tab);
    setIsControlsOpen(true);
  };

  // Desktop Source Picker State (for Electron desktop version)
  const [isDesktopPickerOpen, setIsDesktopPickerOpen] = useState<boolean>(false);
  const [desktopSources, setDesktopSources] = useState<DesktopMediaSource[]>([]);
  const [isLoadingDesktopSources, setIsLoadingDesktopSources] = useState<boolean>(false);
  const [desktopPickerError, setDesktopPickerError] = useState<string | null>(null);

  // Synchronized Conversation State for the Active Conversation
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [interimTranscript, setInterimTranscript] = useState<string>('');
  const [isStreamingResponse, setIsStreamingResponse] = useState<boolean>(false);
  const [activeToolEvents, setActiveToolEvents] = useState<ToolExecutionEvent[]>([]);
  const [playingMessageId, setPlayingMessageId] = useState<string | null>(null);

  // Voice Configuration with LocalStorage persistence
  const [config, setConfig] = useState<LiveVoiceConfig>(() => {
    const savedVoice =
      typeof window !== 'undefined' ? localStorage.getItem('gemini_assistant_voice') : null;
    const savedInterruption =
      typeof window !== 'undefined' ? localStorage.getItem('myra_interruption_mode') : null;
    const validInterruption =
      savedInterruption && ['normal', 'strict', 'wake_word_only', 'presentation'].includes(savedInterruption)
        ? savedInterruption
        : 'normal';
    return {
      voiceName: savedVoice || 'Kore',
      personality: 'warm_companion',
      languageMode: 'bilingual',
      interruptionMode: validInterruption as any,
    };
  });

  // App Global Theme with LocalStorage persistence
  const [appTheme, setAppTheme] = useState<'default' | 'dark_aura'>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('myra_app_theme');
      if (saved === 'default' || saved === 'dark_aura') {
        return saved;
      }
    }
    return 'default';
  });

  // Apply theme class to document body
  useEffect(() => {
    if (typeof document !== 'undefined') {
      if (appTheme === 'dark_aura') {
        document.body.classList.add('theme-dark-aura');
      } else {
        document.body.classList.remove('theme-dark-aura');
      }
    }
  }, [appTheme]);

  // Monitor scheduled & overdue email tasks across sessions / PC restarts
  useEffect(() => {
    const unsubscribe = scheduledEmailManager.subscribeOverdue((tasks) => {
      if (tasks.length > 0) {
        const first = tasks[0];
        toastManager.show({
          title: 'Overdue Scheduled Email Task',
          message: `You asked me to send ${first.recipientName || first.recipient} the "${first.subject}". It is now overdue. Open Email Suite to review.`,
          type: 'warning',
          durationMs: 8000,
        });
      }
    });

    // Initial check on load
    scheduledEmailManager.fetchTasks();
    return () => {
      unsubscribe();
    };
  }, []);

  const handleToggleAppTheme = () => {
    const nextTheme = appTheme === 'default' ? 'dark_aura' : 'default';
    setAppTheme(nextTheme);
    if (typeof window !== 'undefined') {
      localStorage.setItem('myra_app_theme', nextTheme);
    }
    if (nextTheme === 'dark_aura') {
      setVisualizerStyle('cosmic_galaxy');
      setVisualizerTheme('obsidian_noir');
      toastManager.success('Switched to Full Obsidian Black Dark Theme');
    } else {
      setVisualizerStyle('cosmic_galaxy');
      setVisualizerTheme('aurora');
      toastManager.info('Switched to Colourful Vibrant Theme');
    }
  };

  const handleAppThemeChange = (theme: 'default' | 'dark_aura') => {
    setAppTheme(theme);
    if (typeof window !== 'undefined') {
      localStorage.setItem('myra_app_theme', theme);
    }
  };

  // Visualizer Style & Theme with LocalStorage persistence
  const [visualizerStyle, setVisualizerStyle] = useState<VisualizerStyle>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('myra_visualizer_style');
      if (saved === 'pulsing' || saved === 'wave' || saved === 'particle' || saved === 'cosmic_galaxy') {
        return saved;
      }
    }
    return 'cosmic_galaxy';
  });

  const [visualizerTheme, setVisualizerTheme] = useState<VisualizerTheme>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('myra_visualizer_theme');
      if (
        saved === 'aurora' ||
        saved === 'cyberpunk' ||
        saved === 'emerald' ||
        saved === 'solar' ||
        saved === 'amethyst' ||
        saved === 'dark_aura' ||
        saved === 'obsidian_noir' ||
        saved === 'cosmic_sapphire'
      ) {
        return saved;
      }
    }
    return 'aurora';
  });

  const handleVisualizerStyleChange = (style: VisualizerStyle) => {
    setVisualizerStyle(style);
    if (typeof window !== 'undefined') {
      localStorage.setItem('myra_visualizer_style', style);
    }
  };

  const handleVisualizerThemeChange = (theme: VisualizerTheme) => {
    setVisualizerTheme(theme);
    if (typeof window !== 'undefined') {
      localStorage.setItem('myra_visualizer_theme', theme);
    }
  };

  // Non-blocking toast message formatter for background tool executions
  const formatToolToastMessage = (name: string, args: any, result: any): string => {
    if (name === 'set_volume') {
      return `Volume set to ${args?.percent ?? 50}%`;
    }
    if (name === 'volume_up') {
      return `Volume increased by ${args?.step ?? 10}%`;
    }
    if (name === 'volume_down') {
      return `Volume decreased by ${args?.step ?? 10}%`;
    }
    if (name === 'mute_audio') {
      return 'System audio muted';
    }
    if (name === 'unmute_audio') {
      return 'System audio unmuted';
    }
    if (name === 'set_brightness') {
      return `Brightness set to ${args?.percent ?? 80}%`;
    }
    if (name === 'brightness_up') {
      return `Brightness increased by ${args?.step ?? 10}%`;
    }
    if (name === 'brightness_down') {
      return `Brightness decreased by ${args?.step ?? 10}%`;
    }
    if (name === 'open_application') {
      return `Launched ${result?.app || args?.app_name || 'application'}`;
    }
    if (name === 'close_application') {
      return `Closed ${args?.app_name || 'application'}`;
    }
    if (name === 'open_website') {
      return `Opened ${args?.url || 'website'}`;
    }
    if (name === 'search_google') {
      return `Searched Google for "${args?.query || ''}"`;
    }
    if (name === 'search_youtube') {
      return `Searched YouTube for "${args?.query || ''}"`;
    }
    if (name === 'create_image') {
      const promptSnippet = args?.prompt ? `"${args.prompt.slice(0, 30)}..."` : 'image';
      return `Generated ${promptSnippet}`;
    }
    if (name === 'edit_image') {
      const promptSnippet = args?.prompt ? `"${args.prompt.slice(0, 30)}..."` : 'image';
      return `Edited ${promptSnippet}`;
    }
    if (name === 'start_reading_task') {
      return `Started reading: "${args?.title || 'Document'}"`;
    }
    if (name === 'manage_reading_task') {
      return `Reading task ${args?.action || 'updated'}`;
    }
    if (name === 'search_web') {
      return `Searched web for "${args?.query || ''}"`;
    }
    if (name === 'open_search_result') {
      return `Opened search result #${args?.resultIndex || 1}`;
    }
    if (name === 'focus_application') {
      return `Focused ${args?.appName || 'application'}`;
    }
    if (name === 'minimize_application') {
      return `Minimized ${args?.appName || 'application'}`;
    }
    if (name === 'maximize_application') {
      return `Maximized ${args?.appName || 'application'}`;
    }
    if (name === 'hotkey') {
      return `Sent hotkey combination: ${args?.keys || ''}`;
    }
    if (name === 'type_text') {
      return 'Typed text';
    }
    if (name === 'create_quick_note') {
      return `Saved note: "${args?.title || 'Quick Note'}"`;
    }
    if (name === 'set_timer_alarm') {
      return `Timer set for ${args?.duration || args?.time || 'scheduled time'}`;
    }
    return result?.message || `Executed ${name.replace(/_/g, ' ')}`;
  };

  const liveClientRef = useRef(voiceSessionManager.liveClient);
  const isConnectedRef = useRef<boolean>(false);
  isConnectedRef.current = isConnected;

  const activeConvIdRef = useRef<string>('');
  activeConvIdRef.current = activeConversationId;

  // Dedicated refs for active streaming message accumulation (rAF-throttled so rapid long transcripts never lag animations or audio)
  const streamingModelMsgIdRef = useRef<string | null>(null);
  const streamingModelTextRef = useRef<string>('');
  const streamingUserMsgIdRef = useRef<string | null>(null);
  const streamingUserTextRef = useRef<string>('');
  const transcriptFlushRafRef = useRef<number | null>(null);

  // Controller and generation tracker for HTTP streaming to prevent overlapping requests or speaker calls
  const streamAbortControllerRef = useRef<AbortController | null>(null);
  const currentStreamIdRef = useRef<number>(0);

  // Dedicated tracking refs for Voice Turn processing and diagnostics
  const isVoiceTurnProcessingRef = useRef<boolean>(false);
  const lastDispatchedVoiceTextRef = useRef<string>('');
  const lastCommittedVoiceUserTextRef = useRef<string>('');
  const isLiveTurnActiveRef = useRef<boolean>(false);
  const hasLoggedLiveResponseReceivedRef = useRef<boolean>(false);

  // Initialize Persistent Conversations, Audio Output Routing, and System Health Diagnostics on Startup
  useEffect(() => {
    // Initialize audio output routing and verify hardware devices
    audioOutputManager.init().catch((err) => {
      console.warn('Audio output manager startup init note:', err);
    });

    // Run proactive health diagnostics across microphone, audio output, and network latency
    systemHealthManager.verifyAll().catch((err) => {
      console.warn('System health diagnostic note:', err);
    });

    const stored = StorageService.getConversations();
    let currentActiveId = StorageService.getActiveConversationId();

    if (stored.length === 0) {
      const initialConv = StorageService.createConversation('New Voice Session');
      setConversations([initialConv]);
      setActiveConversationId(initialConv.id);
      setMessages([]);
    } else {
      setConversations(stored);
      if (!currentActiveId || !stored.some((c) => c.id === currentActiveId)) {
        currentActiveId = stored[0].id;
        StorageService.setActiveConversationId(currentActiveId);
      }
      setActiveConversationId(currentActiveId);
      const loadedMessages = StorageService.getMessages(currentActiveId);
      setMessages(loadedMessages);
    }
  }, []);

  // Current Active Conversation Object
  const activeConversation = useMemo(() => {
    return conversations.find((c) => c.id === activeConversationId) || null;
  }, [conversations, activeConversationId]);

  // Create a New Chat / Voice Session (Creates a distinct card in Transcript Hub)
  const handleNewChat = () => {
    voiceSessionManager.interrupt('new chat created');
    if (streamAbortControllerRef.current) {
      streamAbortControllerRef.current.abort();
      streamAbortControllerRef.current = null;
    }
    currentStreamIdRef.current++;

    streamingModelMsgIdRef.current = null;
    streamingModelTextRef.current = '';
    streamingUserMsgIdRef.current = null;
    streamingUserTextRef.current = '';

    const newConv = StorageService.createConversation('New Voice Session');
    setConversations(StorageService.getConversations());
    setActiveConversationId(newConv.id);
    setMessages([]);
    setInterimTranscript('');
    setIsStreamingResponse(false);
    setIsChatPanelOpen(true);
    playHapticTone(520, 0.06);
  };

  const handleOpenImageStudio = (imageToEdit?: GeneratedImageItem | null) => {
    setSelectedStudioImage(imageToEdit || null);
    setIsImageStudioOpen(true);
    playHapticTone(520, 0.05);
  };

  const handleSendImageToChat = (image: GeneratedImageItem) => {
    const currentConvId = activeConvIdRef.current;
    if (!currentConvId) return;

    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      conversationId: currentConvId,
      role: 'user',
      text: `Shared image: "${image.prompt}"`,
      images: [image],
      timestamp: Date.now(),
    };
    StorageService.saveMessage(userMsg);
    setMessages((prev) => [...prev, userMsg]);
    setIsChatPanelOpen(true);
  };

  // Switch to a previous conversation from Transcript Session Cards
  const handleSelectConversation = (convId: string) => {
    voiceSessionManager.interrupt('conversation switched');
    if (streamAbortControllerRef.current) {
      streamAbortControllerRef.current.abort();
      streamAbortControllerRef.current = null;
    }
    currentStreamIdRef.current++;

    streamingModelMsgIdRef.current = null;
    streamingModelTextRef.current = '';
    streamingUserMsgIdRef.current = null;
    streamingUserTextRef.current = '';

    StorageService.setActiveConversationId(convId);
    setActiveConversationId(convId);
    const loadedMessages = StorageService.getMessages(convId);
    setMessages(loadedMessages);
    setInterimTranscript('');
    setIsStreamingResponse(false);
    setIsChatPanelOpen(true); // Open live dialogue panel with smooth animation
    playHapticTone(480, 0.05);
  };

  // Delete a specific conversation
  const handleDeleteConversation = (convId: string) => {
    StorageService.deleteConversation(convId);
    const updated = StorageService.getConversations();
    setConversations(updated);

    if (activeConversationId === convId) {
      if (updated.length > 0) {
        const nextConv = updated[0];
        setActiveConversationId(nextConv.id);
        StorageService.setActiveConversationId(nextConv.id);
        setMessages(StorageService.getMessages(nextConv.id));
      } else {
        const fresh = StorageService.createConversation('New Voice Session');
        setConversations([fresh]);
        setActiveConversationId(fresh.id);
        setMessages([]);
      }
    }
  };

  // Bulk delete multiple conversations
  const handleDeleteMultipleConversations = (convIds: string[]) => {
    if (!convIds || convIds.length === 0) return;
    const convIdSet = new Set(convIds);
    const updated = StorageService.deleteMultipleConversations(convIds);
    setConversations(updated);

    if (convIdSet.has(activeConversationId)) {
      if (updated.length > 0) {
        const nextConv = updated[0];
        setActiveConversationId(nextConv.id);
        StorageService.setActiveConversationId(nextConv.id);
        setMessages(StorageService.getMessages(nextConv.id));
      } else {
        const fresh = StorageService.createConversation('New Voice Session');
        setConversations([fresh]);
        setActiveConversationId(fresh.id);
        setMessages([]);
      }
    }
    playHapticTone(360, 0.08);
  };

  // Helper to commit and store a User Message
  const commitUserMessage = (userText: string) => {
    const trimmed = devanagariToRomanUrdu(userText.trim());
    if (!trimmed) return;

    let targetConvId = activeConvIdRef.current;
    if (!targetConvId) {
      const created = StorageService.createConversation();
      targetConvId = created.id;
      activeConvIdRef.current = created.id;
      setActiveConversationId(created.id);
      setConversations(StorageService.getConversations());
    }

    lastCommittedVoiceUserTextRef.current = trimmed;

    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      conversationId: targetConvId,
      role: 'user',
      text: trimmed,
      timestamp: Date.now(),
    };

    // Save to Persistent Storage
    StorageService.saveMessage(userMsg);

    // Update active UI messages state
    setMessages((prev) => [...prev, userMsg]);

    // Ensure chat panel is open
    setIsChatPanelOpen(true);

    // Check if conversation title needs auto-generation from first user message
    const currentConv = StorageService.getConversation(targetConvId);
    if (
      currentConv &&
      (currentConv.title === 'New Conversation' ||
        currentConv.title === 'New Voice Session' ||
        !currentConv.title.trim())
    ) {
      const generatedTitle = StorageService.generateTitle(trimmed);
      StorageService.updateConversation(targetConvId, { title: generatedTitle });
    }
    // Update conversations list so new topic tags and timestamps are reflected
    setConversations(StorageService.getConversations());
  };

  // Register unified voice session callbacks with VoiceSessionManager
  useEffect(() => {
    voiceSessionManager.registerCallbacks({
      onStateChange: (newState) => {
        setState(newState);
      },
      onEmotionChange: (newEmotion) => {
        setEmotion(newEmotion);
      },
      onTranscriptChunk: (text, role) => {
        const currentConvId = activeConvIdRef.current;
        if (!currentConvId) return;

        const cleanChunk = devanagariToRomanUrdu(text);
        if (!cleanChunk) return;

        setIsChatPanelOpen(true);

        const scheduleTranscriptFlush = () => {
          if (transcriptFlushRafRef.current !== null) return;
          transcriptFlushRafRef.current = requestAnimationFrame(() => {
            transcriptFlushRafRef.current = null;
            const modelId = streamingModelMsgIdRef.current;
            const modelText = streamingModelTextRef.current;
            const userId = streamingUserMsgIdRef.current;
            const userText = streamingUserTextRef.current;
            const convId = activeConvIdRef.current;
            if (!convId) return;

            setMessages((prev) => {
              let next = prev;
              let mutated = false;

              if (userId && userText) {
                let userExists = false;
                next = next.map((m) => {
                  if (m.id === userId) {
                    userExists = true;
                    if (m.text !== userText) {
                      mutated = true;
                      return { ...m, text: userText };
                    }
                  }
                  return m;
                });
                if (!userExists) {
                  mutated = true;
                  next = [
                    ...next,
                    {
                      id: userId,
                      conversationId: convId,
                      role: 'user',
                      text: userText,
                      timestamp: Date.now(),
                    },
                  ];
                }
              }

              if (modelId && modelText) {
                let modelExists = false;
                next = next.map((m) => {
                  if (m.id === modelId) {
                    modelExists = true;
                    if (m.text !== modelText || !m.isStreaming) {
                      mutated = true;
                      return { ...m, text: modelText, isStreaming: true };
                    }
                  }
                  return m;
                });
                if (!modelExists) {
                  mutated = true;
                  next = [
                    ...next,
                    {
                      id: modelId,
                      conversationId: convId,
                      role: 'model',
                      text: modelText,
                      isStreaming: true,
                      audioAvailable: true,
                      hasAudioOutput: true,
                      timestamp: Date.now(),
                    },
                  ];
                }
              }

              return mutated ? next : prev;
            });
          });
        };

        if (role === 'model') {
          isLiveTurnActiveRef.current = true;
          if (!hasLoggedLiveResponseReceivedRef.current) {
            hasLoggedLiveResponseReceivedRef.current = true;
            console.log('[VOICE] response received');
          }

          // Finalize any open spoken user bubble when Ultron starts replying
          if (streamingUserMsgIdRef.current && streamingUserTextRef.current) {
            const doneUserId = streamingUserMsgIdRef.current;
            const doneUserText = streamingUserTextRef.current;
            streamingUserMsgIdRef.current = null;
            streamingUserTextRef.current = '';
            StorageService.saveMessage({
              id: doneUserId,
              conversationId: currentConvId,
              role: 'user',
              text: doneUserText,
              timestamp: Date.now(),
            });
          }

          setIsStreamingResponse(true);

          if (!streamingModelMsgIdRef.current) {
            const newId = 'live_model_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7);
            streamingModelMsgIdRef.current = newId;
            streamingModelTextRef.current = cleanChunk;
          } else {
            streamingModelTextRef.current += cleanChunk;
          }
          scheduleTranscriptFlush();
        } else {
          // role === 'user'
          if (
            lastCommittedVoiceUserTextRef.current &&
            (lastCommittedVoiceUserTextRef.current.toLowerCase() === cleanChunk.trim().toLowerCase() ||
              cleanChunk.toLowerCase().includes(lastCommittedVoiceUserTextRef.current.toLowerCase()))
          ) {
            lastCommittedVoiceUserTextRef.current = '';
            return;
          }

          if (!streamingUserMsgIdRef.current) {
            const newId = 'live_user_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7);
            streamingUserMsgIdRef.current = newId;
            streamingUserTextRef.current = cleanChunk;
          } else {
            streamingUserTextRef.current += cleanChunk;
          }
          scheduleTranscriptFlush();
        }
      },
      onTurnComplete: () => {
        console.log('[VOICE] turn completed');
        if (transcriptFlushRafRef.current !== null) {
          cancelAnimationFrame(transcriptFlushRafRef.current);
          transcriptFlushRafRef.current = null;
        }
        isLiveTurnActiveRef.current = false;
        hasLoggedLiveResponseReceivedRef.current = false;
        isVoiceTurnProcessingRef.current = false;

        const currentConvId = activeConvIdRef.current;
        const targetModelId = streamingModelMsgIdRef.current;
        const targetModelText = streamingModelTextRef.current;
        const targetUserId = streamingUserMsgIdRef.current;
        const targetUserText = streamingUserTextRef.current;

        // Reset the active streaming refs for the next turn
        streamingModelMsgIdRef.current = null;
        streamingModelTextRef.current = '';
        streamingUserMsgIdRef.current = null;
        streamingUserTextRef.current = '';

        setMessages((prev) => {
          let next = prev;
          let foundModel = false;
          let foundUser = false;

          next = next.map((m) => {
            if (m.id === targetModelId || (m.role === 'model' && m.isStreaming)) {
              foundModel = true;
              let finalText = devanagariToRomanUrdu(targetModelText || m.text);
              const validTools = (m.toolResults || []).filter(
                (t) => t.name !== 'set_emotion' && !t.result?.silent
              );
              if (!finalText.trim() && validTools.length > 0) {
                finalText = validTools
                  .map((t) => t.result?.message || `Executed ${t.name}`)
                  .join('. ');
              }
              const finalized: ChatMessage = {
                ...m,
                text: devanagariToRomanUrdu(finalText) || 'Understood.',
                toolResults: validTools,
                isStreaming: false,
                audioAvailable: true,
                hasAudioOutput: true,
              };
              if (currentConvId) {
                StorageService.saveMessage(finalized);
              }
              return finalized;
            }
            if (m.id === targetUserId && targetUserText) {
              foundUser = true;
              const finalizedUser: ChatMessage = {
                ...m,
                text: devanagariToRomanUrdu(targetUserText || m.text),
              };
              if (currentConvId) {
                StorageService.saveMessage(finalizedUser);
              }
              return finalizedUser;
            }
            return m;
          });

          if (!foundUser && targetUserId && targetUserText && currentConvId) {
            const finalizedUser: ChatMessage = {
              id: targetUserId,
              conversationId: currentConvId,
              role: 'user',
              text: devanagariToRomanUrdu(targetUserText),
              timestamp: Date.now(),
            };
            StorageService.saveMessage(finalizedUser);
            next = [...next, finalizedUser];
          }

          if (!foundModel && targetModelId && targetModelText && currentConvId) {
            const finalizedModel: ChatMessage = {
              id: targetModelId,
              conversationId: currentConvId,
              role: 'model',
              text: devanagariToRomanUrdu(targetModelText),
              isStreaming: false,
              audioAvailable: true,
              hasAudioOutput: true,
              timestamp: Date.now(),
            };
            StorageService.saveMessage(finalizedModel);
            next = [...next, finalizedModel];
          }

          return next;
        });

        setIsStreamingResponse(false);
        setConversations(StorageService.getConversations());
      },
      onInterrupted: () => {
        isLiveTurnActiveRef.current = false;
        hasLoggedLiveResponseReceivedRef.current = false;
        isVoiceTurnProcessingRef.current = false;

        const currentConvId = activeConvIdRef.current;
        const targetModelId = streamingModelMsgIdRef.current;
        const targetModelText = streamingModelTextRef.current;

        streamingModelMsgIdRef.current = null;
        streamingModelTextRef.current = '';
        streamingUserMsgIdRef.current = null;
        streamingUserTextRef.current = '';

        if (targetModelId) {
          setMessages((prev) =>
            prev.map((m) => {
              if (m.id === targetModelId) {
                const interruptedMsg: ChatMessage = {
                  ...m,
                  text: m.text || targetModelText || '...',
                  isStreaming: false,
                  audioAvailable: true,
                  hasAudioOutput: true,
                };
                if (currentConvId) {
                  StorageService.saveMessage(interruptedMsg);
                }
                return interruptedMsg;
              }
              return m;
            })
          );
        }
        setIsStreamingResponse(false);
      },
      onToolEvent: (event) => {
        if (event.name === 'set_emotion') return;

        setActiveToolEvents((prev) => {
          const filtered = prev.filter((e) => e.id !== event.id && e.name !== 'set_emotion');
          return [...filtered, event];
        });

        const currentConvId = activeConvIdRef.current;
        if (!currentConvId) return;

        if (event.status === 'running') {
          // Attach running tool event to existing active model turn or create one
          if (!streamingModelMsgIdRef.current) {
            const newId = 'live_model_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7);
            streamingModelMsgIdRef.current = newId;
            streamingModelTextRef.current = '';

            const modelMsg: ChatMessage = {
              id: newId,
              conversationId: currentConvId,
              role: 'model',
              text: '',
              isStreaming: true,
              timestamp: Date.now(),
            };
            setMessages((prev) => [...prev, modelMsg]);
          }
        } else if (event.status === 'success' || event.status === 'error') {
          // Trigger non-blocking toast notification for tool execution status
          if (event.status === 'success') {
            const toastMsg = formatToolToastMessage(event.name, event.args, event.result);
            toastManager.success(toastMsg, 'Tool Executed');
          } else {
            const errorMsg =
              event.error || event.result?.message || `Failed to execute ${event.name.replace(/_/g, ' ')}`;
            toastManager.error(errorMsg, 'Tool Failed');
          }

          const toolSummary =
            event.result?.message ||
            (event.name === 'open_application'
              ? `Launched ${event.result?.app || 'application'}`
              : `Executed ${event.name}`);

          const isImageTool =
            (event.name === 'create_image' || event.name === 'edit_image') &&
            event.result?.data?.imageUrl;

          let extractedImage: GeneratedImageItem | undefined;
          if (isImageTool) {
            extractedImage = {
              id: 'img_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
              url: event.result.data.imageUrl,
              prompt: event.result.data.prompt || '',
              aspectRatio: event.result.data.aspectRatio || '1:1',
              type: event.result.data.type || 'created',
              sourceImageUrl: event.result.data.sourceImageUrl,
              timestamp: Date.now(),
            };
            StorageService.saveGeneratedImage(extractedImage);
          }

          const targetModelId = streamingModelMsgIdRef.current;

          setMessages((prev) => {
            let found = false;
            const next = prev.map((m) => {
              if (targetModelId ? m.id === targetModelId : (m.role === 'model' && m.conversationId === currentConvId)) {
                found = true;
                const existingResults = (m.toolResults || []).filter(
                  (r) => r.name !== event.name && r.name !== 'set_emotion'
                );
                const existingImages = m.images || [];
                const updatedImages = extractedImage
                  ? [...existingImages.filter((i) => i.url !== extractedImage!.url), extractedImage]
                  : existingImages;

                const updated: ChatMessage = {
                  ...m,
                  // Keep whatever text was accumulated so far without overwriting
                  text: m.text,
                  images: updatedImages.length > 0 ? updatedImages : undefined,
                  toolResults: [
                    ...existingResults,
                    { name: event.name, result: event.result },
                  ],
                };
                return updated;
              }
              return m;
            });

            if (!found) {
              const newModelMsg: ChatMessage = {
                id: Date.now().toString(),
                conversationId: currentConvId,
                role: 'model',
                text: toolSummary,
                images: extractedImage ? [extractedImage] : undefined,
                toolResults: [{ name: event.name, result: event.result }],
                timestamp: Date.now(),
              };
              StorageService.saveMessage(newModelMsg);
              return [...prev, newModelMsg];
            }

            return next;
          });
        }
      },
      onError: (err) => {
        console.warn('[APP_LIVE_NOTICE]', err);
        setState('ERROR');
      },
      onConnected: () => {
        setIsConnected(true);
        setIsChatPanelOpen(true);
        playHapticTone(600, 0.1);
        audioOutputManager.setLiveSessionActive(true);
      },
      onDisconnected: () => {
        setIsConnected(false);
        setScreenActive(false);
        setState('READY');
        audioOutputManager.setLiveSessionActive(false);
      },
      onScreenShareChange: (active: boolean) => {
        setScreenActive(active);
      },
    });

    liveClientRef.current = voiceSessionManager.liveClient;

    return () => {
      audioOutputManager.setLiveSessionActive(false);
      voiceSessionManager.disconnectSession();
    };
  }, []);

  // Handle Master Live Voice Toggle (Single start/stop session controller in dock)
  const handleToggleLive = async () => {
    if (isConnected) {
      voiceSessionManager.disconnectSession();
    } else {
      // If current active session already has messages, create a fresh separate session card for this new live run
      if (messages.length > 0) {
        const newConv = StorageService.createConversation('New Voice Session');
        setConversations(StorageService.getConversations());
        setActiveConversationId(newConv.id);
        setMessages([]);
      }

      // Automatically open the live dialogue stream panel with smooth animation
      setIsChatPanelOpen(true);
      await voiceSessionManager.connectSession(config.voiceName);
    }
  };

  // Reconnect if voice config changes while active
  const handleConfigChange = (newConfig: Partial<LiveVoiceConfig>) => {
    setConfig((prev) => {
      const updated = { ...prev, ...newConfig };
      if (newConfig.voiceName && isConnected) {
        voiceSessionManager.setVoiceName(newConfig.voiceName);
        voiceSessionManager.connectSession(newConfig.voiceName);
      }
      if (newConfig.interruptionMode) {
        voiceSessionManager.setInterruptionMode(newConfig.interruptionMode);
      }
      return updated;
    });
  };

  // Handle Screen Awareness Toggle (Browser & Electron)
  const handleToggleScreen = async () => {
    const client = liveClientRef.current;
    if (!client) return;

    // If screen awareness is currently active, turn it off
    if (screenActive) {
      const nextActive = await client.toggleScreenAwareness();
      setScreenActive(nextActive);
      return;
    }

    // When running in Electron, prompt user with the native desktop source picker
    if (isElectron()) {
      setIsDesktopPickerOpen(true);
      fetchDesktopSources();
      return;
    }

    // In standard web browser, use existing browser getDisplayMedia flow directly
    const nextActive = await client.toggleScreenAwareness();
    setScreenActive(nextActive);
    if (nextActive) {
      playHapticTone(750, 0.08);
      if (isConnected) {
        client.sendTextMessage('[User started real-time Screen Awareness video stream]');
      }
    }
  };

  const fetchDesktopSources = async () => {
    const client = liveClientRef.current;
    if (!client) return;

    setIsLoadingDesktopSources(true);
    setDesktopPickerError(null);
    try {
      const sources = await client.screenCapture.getElectronSources();
      setDesktopSources(sources);
      if (sources.length === 0) {
        setDesktopPickerError('No available monitors or application windows were detected.');
      }
    } catch (err: any) {
      setDesktopPickerError(err?.message || 'Failed to detect desktop sources.');
    } finally {
      setIsLoadingDesktopSources(false);
    }
  };

  const handleSelectDesktopSource = async (source: DesktopMediaSource) => {
    const client = liveClientRef.current;
    if (!client) return;

    setIsDesktopPickerOpen(false);
    const nextActive = await client.toggleScreenAwareness({
      sourceId: source.id,
      sourceName: source.name,
    });
    setScreenActive(nextActive);
    if (nextActive) {
      playHapticTone(750, 0.08);
      if (isConnected) {
        client.sendTextMessage(`[User started real-time Screen Awareness video stream sharing: ${source.name}]`);
      }
    }
  };

  // Handle Mic Mute / Voice Listening Toggle
  const handleToggleMute = (source: 'manual' | 'shortcut' = 'manual') => {
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);

    voiceSessionManager.setMute(nextMuted);
    voiceSessionManager.setMicrophoneActive(!nextMuted);

    if (nextMuted) {
      setState('READY');
      playHapticTone(360, 0.08);
      if (source === 'shortcut') {
        toastManager.info('Microphone muted (Ctrl+Space)', 'Hands-Free Control');
      }
    } else {
      setState('LISTENING');
      playHapticTone(640, 0.08);
      if (source === 'shortcut') {
        toastManager.success('Listening active (Ctrl+Space)', 'Hands-Free Control');
      }
    }
  };

  // Global Emergency Stop Handler
  const handleEmergencyStop = () => {
    console.log('[EMERGENCY_STOP] Halting all active speech, tool processes, and screen capture streams without context destruction');

    voiceSessionManager.emergencyStop();
    clientReadingTaskManager.cancel();

    if (streamAbortControllerRef.current) {
      streamAbortControllerRef.current.abort();
      streamAbortControllerRef.current = null;
    }
    currentStreamIdRef.current++;

    setActiveToolEvents([]);
    isVoiceTurnProcessingRef.current = false;
    isLiveTurnActiveRef.current = false;
    hasLoggedLiveResponseReceivedRef.current = false;
    streamingModelMsgIdRef.current = null;
    streamingModelTextRef.current = '';
    streamingUserMsgIdRef.current = null;
    streamingUserTextRef.current = '';

    setPlayingMessageId(null);
    setIsStreamingResponse(false);
    setInterimTranscript('');
    setScreenActive(false);
    setState('READY');

    playHapticTone(240, 0.15);
    toastManager.info(
      'Halted all active speech, tool processes, and screen capture streams.',
      'Emergency Stop'
    );
  };

  // Keyboard shortcut listener (Ctrl+Space to toggle listening, Escape for Emergency Stop)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Hands-free listening toggle via Ctrl+Space or Cmd+Space
      if ((e.ctrlKey || e.metaKey) && (e.code === 'Space' || e.key === ' ')) {
        e.preventDefault();

        // If assistant is currently vocalizing, interrupt speech immediately and switch to listening
        if (voiceSessionManager.isSpeaking() || state === 'SPEAKING') {
          voiceSessionManager.interrupt('keyboard shortcut');
          setIsMuted(false);
          voiceSessionManager.setMute(false);
          voiceSessionManager.setMicrophoneActive(true);
          setState('LISTENING');
          playHapticTone(640, 0.08);
          toastManager.info('Speech interrupted. Listening...', 'Microphone Active (Ctrl+Space)');
          return;
        }

        // If connected, toggle listening state
        if (isConnected) {
          handleToggleMute('shortcut');
        } else {
          // If not connected, start live companion session hands-free
          handleToggleLive();
          toastManager.success('Starting hands-free session (Ctrl+Space)', 'Ultron Live');
        }
        return;
      }

      // Escape key for Emergency Stop when active
      if (e.key === 'Escape') {
        const activeTag = document.activeElement?.tagName?.toLowerCase();
        const isInput = activeTag === 'input' || activeTag === 'textarea';
        if (!isInput && (isStreamingResponse || voiceSessionManager.isSpeaking() || screenActive || state === 'SPEAKING')) {
          handleEmergencyStop();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isMuted, isConnected, state, isStreamingResponse, screenActive]);

  // Direct Text Prompt Dispatch - Unified through VoiceSessionManager
  const handleStreamResponse = async (userText: string) => {
    await voiceSessionManager.sendTextMessage(userText);
  };

  // Direct Text Prompt Dispatch - Unified through VoiceSessionManager
  const handleSendTextMessage = async (text: string) => {
    if (!text.trim()) return;
    const cleanText = text.trim();

    if (streamAbortControllerRef.current) {
      streamAbortControllerRef.current.abort();
      streamAbortControllerRef.current = null;
    }
    currentStreamIdRef.current++;

    voiceSessionManager.interrupt('new user text input');
    setIsChatPanelOpen(true);
    commitUserMessage(cleanText);

    await voiceSessionManager.sendTextMessage(cleanText);
  };

  // Direct Tool Execution from Windows Deck
  const handleExecuteTool = async (name: string, args: any) => {
    try {
      const res = await fetch('/api/tools/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, args }),
      });
      const data = await res.json();
      if (data.success !== false) {
        const msg = formatToolToastMessage(name, args, data);
        toastManager.success(msg, 'Tool Executed');
      } else {
        toastManager.error(data.message || `Failed to execute ${name}`, 'Tool Error');
      }
      return data;
    } catch (e: any) {
      console.error('Tool execution error:', e);
      toastManager.error(e?.message || 'Execution request failed', 'Tool Error');
      return { success: false, message: 'Execution request failed' };
    }
  };

  // Read Aloud Handler (uses single audioPlaybackManager pipeline)
  const handlePlayVoice = (text: string, messageId?: string) => {
    if (!text.trim()) return;

    voiceSessionManager.interrupt('read aloud request');
    if (messageId) {
      setPlayingMessageId(messageId);
    }

    fetch('/api/voice/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text,
        voiceName: config.voiceName,
        language: config.languageMode === 'urdu_preferred' ? 'ur' : 'en',
      }),
    })
      .then((r) => r.json())
      .then((data) => {
        if (data.audio) {
          setState('SPEAKING');
          if (messageId) {
            setPlayingMessageId(messageId);
            setMessages((prev) =>
              prev.map((m) =>
                m.id === messageId
                  ? { ...m, audioAvailable: true, hasAudioOutput: true }
                  : m
              )
            );
            const targetMsg = messages.find((m) => m.id === messageId);
            if (targetMsg) {
              StorageService.saveMessage({
                ...targetMsg,
                audioAvailable: true,
                hasAudioOutput: true,
              });
            }
          }
          audioPlaybackManager.enqueueChunk(data.audio);
          audioPlaybackManager.notifyTurnComplete();
          audioPlaybackManager.oncePlaybackEnd(() => {
            setState(isConnectedRef.current ? 'LISTENING' : 'READY');
            setPlayingMessageId(null);
          });
        } else {
          toastManager.warning('Voice output temporarily unavailable', 'Voice Playback');
          setState('READY');
          setPlayingMessageId(null);
        }
      })
      .catch(() => {
        toastManager.warning('Voice output temporarily unavailable', 'Voice Playback');
        setState('READY');
        setPlayingMessageId(null);
      });
  };

  // Clear messages for active conversation only
  const handleClearActiveConversation = () => {
    if (activeConversationId) {
      StorageService.deleteMessagesForConversation(activeConversationId);
      setMessages([]);
      setInterimTranscript('');
    }
  };

  return (
    <main className="relative w-screen h-screen bg-[#050505] text-[#F5F5F7] flex flex-col justify-between overflow-hidden selection:bg-white/20 font-sans">
      {/* Non-blocking Toast Notification Stack */}
      <ToastNotificationContainer />

      {/* Atmospheric Ambient Lighting Glow */}
      <div className="absolute inset-0 pointer-events-none z-0">
        {appTheme === 'dark_aura' || visualizerTheme === 'obsidian_noir' ? (
          <>
            {/* Pure Deep Space Obsidian Vignette */}
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[750px] h-[750px] bg-gradient-to-br from-white/[0.02] via-zinc-800/[0.03] to-transparent rounded-full blur-[160px]" />
          </>
        ) : visualizerTheme === 'dark_aura' ? (
          <>
            <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[650px] h-[650px] bg-red-600/[0.08] rounded-full blur-[150px]" />
          </>
        ) : visualizerTheme === 'cosmic_sapphire' ? (
          <>
            <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[650px] h-[650px] bg-cyan-500/[0.09] rounded-full blur-[150px]" />
            <div className="absolute top-10 right-10 w-[450px] h-[450px] bg-blue-600/[0.08] rounded-full blur-[140px]" />
          </>
        ) : (
          <>
            {/* Colourful Vibrant Nebula Aurora */}
            <div className="absolute top-1/3 left-1/4 -translate-x-1/2 -translate-y-1/2 w-[650px] h-[650px] bg-gradient-to-br from-[#FF4E00]/14 via-[#8E2DE2]/12 to-transparent rounded-full blur-[140px]" />
            <div className="absolute top-10 right-10 w-[450px] h-[450px] bg-[#8E2DE2]/12 rounded-full blur-[130px]" />
            <div className="absolute bottom-10 left-10 w-[450px] h-[450px] bg-[#FF4E00]/10 rounded-full blur-[130px]" />
          </>
        )}
      </div>

      {/* Top Atmospheric Header */}
      <CompanionHeader
        state={state}
        emotion={emotion}
        screenActive={screenActive}
        isConnected={isConnected}
        voiceName={config.voiceName}
        activeConversationTitle={activeConversation?.title}
        unreadCount={messages.length}
        appTheme={appTheme}
        onToggleAppTheme={handleToggleAppTheme}
        visualizerTheme={visualizerTheme}
        onSelectVisualizerTheme={handleVisualizerThemeChange}
        onToggleChat={() => setIsDrawerOpen((p) => !p)}
        onToggleControls={() => handleOpenControlsHub('deck')}
        onOpenBrowserAgent={handleOpenBrowserTabs}
        onOpenEmailHub={() => setIsEmailHubOpen(true)}
        onOpenPlugins={() => setIsPluginsOpen(true)}
        onOpenSettings={() => setIsSettingsOpen(true)}
        onOpenImageStudio={() => handleOpenImageStudio()}
        onNewChat={handleNewChat}
        onEmergencyStop={handleEmergencyStop}
      />

      {/* Stateful Active Task & Reading Status Pill Bar */}
      <TaskStatusBar voiceName={config.voiceName} />

      {/* Center Main Stage: Dynamic Layout (Full Spotlight Visualizer when closed, Split View when Open) */}
      <div className="relative z-10 flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-col min-h-0 overflow-hidden">
        <AnimatePresence mode="wait">
          {isChatPanelOpen ? (
            /* Split Stage View: Visualizer on Left, Live Chat Panel on Right */
            <motion.div
              key="split-chat-view"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
              transition={{ duration: 0.28, ease: 'easeOut' }}
              className="w-full h-full flex flex-col lg:grid lg:grid-cols-12 gap-5 lg:gap-6 min-h-0 overflow-hidden"
            >
              {/* Left Column: Compact Orbital Ultron Visualizer & Status */}
              <div className="lg:col-span-4 xl:col-span-4 flex flex-col items-center justify-center p-4 sm:p-5 rounded-3xl bg-black/40 backdrop-blur-2xl border border-white/[0.08] shadow-2xl relative overflow-hidden flex-shrink-0 lg:flex-shrink max-h-[260px] lg:max-h-full">
                <div className="absolute inset-0 bg-gradient-to-b from-white/[0.02] to-transparent pointer-events-none" />

                {/* Visualizer */}
                <div className="relative w-32 h-32 sm:w-40 sm:h-40 md:w-48 md:h-48 flex items-center justify-center my-auto">
                  <div className="absolute inset-0 rounded-full border border-white/5 animate-pulse" />
                  <div className="absolute inset-2.5 rounded-full border border-white/10" />
                  <div
                    className={`absolute inset-0 rounded-full blur-2xl transition-all duration-500 ${
                      appTheme === 'dark_aura' || visualizerTheme === 'obsidian_noir'
                        ? 'bg-white/[0.04] opacity-50'
                        : visualizerTheme === 'dark_aura'
                        ? 'bg-red-600/30 opacity-60'
                        : visualizerTheme === 'cosmic_sapphire'
                        ? 'bg-cyan-500/30 opacity-60'
                        : visualizerTheme === 'emerald'
                        ? 'bg-emerald-500/30 opacity-60'
                        : 'bg-gradient-to-tr from-[#FF4E00]/25 via-transparent to-[#8E2DE2]/25 opacity-60'
                    }`}
                  />

                  <AuraVisualizer
                    state={state}
                    emotion={emotion}
                    audioManager={liveClientRef.current?.audioManager || null}
                    isActive={isConnected || state === 'SPEAKING' || state === 'LISTENING'}
                    visualizerStyle={visualizerStyle}
                    visualizerTheme={visualizerTheme}
                  />
                </div>

                {/* Status Indicator */}
                <div className="mt-3 flex flex-col items-center gap-2 w-full">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/[0.04] border border-white/[0.08] text-[10px] sm:text-[11px] uppercase tracking-[0.2em] font-mono text-white/70">
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        state === 'SPEAKING'
                          ? 'bg-[#FF4E00] shadow-[0_0_8px_#FF4E00] animate-pulse'
                          : state === 'LISTENING'
                          ? 'bg-[#34C759] shadow-[0_0_8px_#34C759]'
                          : state === 'EXECUTING'
                          ? 'bg-[#8E2DE2] shadow-[0_0_8px_#8E2DE2]'
                          : state === 'UNDERSTANDING'
                          ? 'bg-purple-400 shadow-[0_0_8px_#A855F7]'
                          : isConnected
                          ? 'bg-[#34C759]'
                          : 'bg-white/40'
                      }`}
                    />
                    <span>
                      {state === 'SPEAKING'
                        ? 'Vocalizing'
                        : state === 'LISTENING'
                        ? 'Listening'
                        : state === 'EXECUTING'
                        ? 'Executing Tool'
                        : state === 'UNDERSTANDING'
                        ? 'Thinking'
                        : isConnected
                        ? 'Live Synchronized'
                        : 'Dialogue Open'}
                    </span>
                  </div>

                  {/* Languages Tag */}
                  <div className="hidden sm:flex items-center gap-3 text-[10px] font-mono text-white/40">
                    <span className="flex items-center gap-1">
                      <Languages className="w-3 h-3 text-cyan-400" />
                      <span>Urdu & English</span>
                    </span>
                    <span>•</span>
                    <span className="flex items-center gap-1">
                      <Volume2 className="w-3 h-3 text-orange-400" />
                      <span>{config.voiceName}</span>
                    </span>
                  </div>
                </div>
              </div>

              {/* Right Column: Full-height Synchronized Written Live Chat Stream with Close (X) */}
              <motion.div
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                transition={{ duration: 0.25 }}
                className="lg:col-span-8 xl:col-span-8 flex-1 flex flex-col min-h-0 h-full overflow-hidden"
              >
                <LiveChatStream
                  messages={messages}
                  state={state}
                  emotion={emotion}
                  interimTranscript={interimTranscript}
                  isStreamingResponse={isStreamingResponse}
                  activeConversationTitle={activeConversation?.title}
                  activePlayingMessageId={
                    playingMessageId ||
                    (state === 'SPEAKING' ? streamingModelMsgIdRef.current : null)
                  }
                  onClearHistory={handleClearActiveConversation}
                  onNewChat={handleNewChat}
                  onClose={() => {
                    setIsChatPanelOpen(false);
                    playHapticTone(400, 0.05);
                  }}
                  onPlayVoice={handlePlayVoice}
                  onStopAudio={handleEmergencyStop}
                  onOpenImageInStudio={(img) => handleOpenImageStudio(img)}
                  onOpenLightbox={(img) => handleOpenImageStudio(img)}
                />
              </motion.div>
            </motion.div>
          ) : (
            /* Standalone Centerstage View: Spotlight Ultron Visualizer & Quick Transcript Cards Hub Access */
            <motion.div
              key="centerstage-aura-view"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.28, ease: 'easeOut' }}
              className="w-full h-full flex flex-col items-center justify-center relative my-auto p-4 sm:p-8"
            >
              {/* Grand Atmospheric Glowing Halo */}
              <div className="relative w-56 h-56 sm:w-72 sm:h-72 md:w-80 md:h-80 flex items-center justify-center my-4">
                <div className="absolute inset-0 rounded-full border border-white/5 animate-pulse" />
                <div className="absolute inset-4 rounded-full border border-white/10" />
                <div
                  className={`absolute inset-0 rounded-full blur-3xl transition-all duration-500 ${
                    appTheme === 'dark_aura' || visualizerTheme === 'obsidian_noir'
                      ? 'bg-white/[0.05] opacity-50'
                      : visualizerTheme === 'dark_aura'
                      ? 'bg-red-600/35 opacity-70'
                      : visualizerTheme === 'cosmic_sapphire'
                      ? 'bg-cyan-500/35 opacity-70'
                      : visualizerTheme === 'emerald'
                      ? 'bg-emerald-500/35 opacity-70'
                      : visualizerTheme === 'solar'
                      ? 'bg-amber-500/35 opacity-70'
                      : visualizerTheme === 'amethyst'
                      ? 'bg-purple-600/35 opacity-70'
                      : 'bg-gradient-to-tr from-[#FF4E00]/30 via-transparent to-[#8E2DE2]/30 opacity-70'
                  }`}
                />

                <AuraVisualizer
                  state={state}
                  emotion={emotion}
                  audioManager={liveClientRef.current?.audioManager || null}
                  isActive={isConnected || state === 'SPEAKING' || state === 'LISTENING'}
                  visualizerStyle={visualizerStyle}
                  visualizerTheme={visualizerTheme}
                />
              </div>

              {/* Centerstage Title & Status */}
              <div className="flex flex-col items-center text-center max-w-md mt-2 z-10">
                <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/[0.05] border border-white/10 text-xs font-mono uppercase tracking-[0.2em] text-white/80 mb-3 shadow-lg">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      isConnected
                        ? 'bg-[#34C759] shadow-[0_0_10px_#34C759]'
                        : 'bg-white/40'
                    }`}
                  />
                  <span>
                    {isConnected
                      ? 'Live Audio Synchronized'
                      : 'Voice Assistant Standby'}
                  </span>
                </div>

                <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white/95 mb-2">
                  Ultron Companion
                </h2>
                <p className="text-xs sm:text-sm text-white/50 leading-relaxed mb-6">
                  Real-time conversational voice assistant with seamless English & Urdu understanding, live transcription, and Windows system intelligence.
                </p>

                {/* Direct Action Access (No duplicate start session button) */}
                <div className="flex flex-wrap items-center justify-center gap-3 w-full">
                  {/* Open Image Studio Button */}
                  <motion.button
                    id="btn-center-open-image-studio"
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.95 }}
                    transition={{ type: 'spring', stiffness: 400, damping: 25 }}
                    onClick={() => handleOpenImageStudio()}
                    title="Visual Image Studio"
                    className="group relative flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/30 text-xs font-medium text-cyan-300 transition-all duration-150 shadow-md active:scale-95 cursor-pointer select-none"
                  >
                    {/* Subtle Hover Tooltip Label */}
                    <div
                      role="tooltip"
                      className="pointer-events-none absolute -top-9 left-1/2 -translate-x-1/2 px-2.5 py-1 rounded-lg bg-[#09090b]/95 border border-cyan-500/30 text-[11px] font-medium text-cyan-200 whitespace-nowrap shadow-xl opacity-0 group-hover:opacity-100 transition-all duration-200 z-30 flex items-center gap-1.5 backdrop-blur-md"
                    >
                      <Sparkles className="w-3 h-3 text-cyan-400" />
                      <span>Visual Image Studio</span>
                      <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-2 h-2 rotate-45 bg-[#09090b] border-r border-b border-cyan-500/30" />
                    </div>

                    <Sparkles className="w-4 h-4 text-cyan-400" />
                    <span>Visual Image Studio</span>

                    {/* Glowing Dot Indicator (Pulses when Image Studio Modal is open) */}
                    {isImageStudioOpen && (
                      <span className="relative flex h-2 w-2 ml-1" title="Visual Image Studio is open">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75" />
                        <span className="relative inline-flex rounded-full h-2 w-2 bg-cyan-400 shadow-[0_0_8px_#22d3ee] animate-pulse" />
                      </span>
                    )}
                  </motion.button>

                  {/* Open Transcript Cards Drawer */}
                  <button
                    id="btn-center-open-transcripts"
                    onClick={() => setIsDrawerOpen(true)}
                    className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-gradient-to-r from-white/[0.08] to-white/[0.04] hover:from-white/[0.12] hover:to-white/[0.08] border border-white/15 text-xs font-medium text-white transition-all shadow-md active:scale-95"
                  >
                    <MessageSquare className="w-4 h-4 text-cyan-300" />
                    <span>Saved Transcript Cards ({conversations.length})</span>
                    <ChevronRight className="w-3.5 h-3.5 text-white/40" />
                  </button>

                  {/* Open Dialogue Panel */}
                  <button
                    id="btn-center-resume-chat"
                    onClick={() => setIsChatPanelOpen(true)}
                    className="flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-xs font-medium text-white/80 hover:text-white transition-all active:scale-95"
                  >
                    <Bot className="w-4 h-4 text-[#FF4E00]" />
                    <span>Open Written Chat Panel</span>
                  </button>

                  {/* AI Email & Calendar Suite Launcher */}
                  <button
                    id="btn-center-open-email-suite"
                    onClick={() => setIsEmailHubOpen(true)}
                    className="flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-red-500/15 hover:bg-red-500/25 border border-red-500/35 text-xs font-medium text-red-200 hover:text-white transition-all active:scale-95 shadow-md shadow-red-500/10 group cursor-pointer"
                  >
                    <span className="w-2 h-2 rounded-full bg-red-400 group-hover:scale-125 transition-transform" />
                    <span>AI Email & Calendar</span>
                  </button>

                  {/* Plugins Hub Side Panel Launcher (Spotify, LinkedIn & 20+ Plugins) */}
                  <button
                    id="btn-center-open-plugins"
                    onClick={() => setIsPluginsOpen(true)}
                    className="flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-xs font-medium text-emerald-200 hover:text-white transition-all active:scale-95 shadow-md shadow-emerald-500/10 group cursor-pointer"
                  >
                    <Blocks className="w-3.5 h-3.5 text-emerald-400 group-hover:scale-125 transition-transform" />
                    <span>Plugins Hub (Spotify, LinkedIn)</span>
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Single Master Media Control Dock */}
      <ControlBar
        state={state}
        isConnected={isConnected}
        isMuted={isMuted}
        screenActive={screenActive}
        onToggleLive={handleToggleLive}
        onToggleMute={handleToggleMute}
        onToggleScreen={handleToggleScreen}
        onOpenWindowsDeck={() => handleOpenControlsHub('deck')}
        onOpenBrowserTabs={handleOpenBrowserTabs}
        onOpenImageStudio={() => handleOpenImageStudio()}
        onSendTextMessage={handleSendTextMessage}
      />

      {/* Transcript Sessions Hub Drawer with Interactive Cards */}
      <ConversationDrawer
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        conversations={conversations}
        activeConversationId={activeConversationId}
        onSelectSession={handleSelectConversation}
        onNewSession={handleNewChat}
        onDeleteSession={handleDeleteConversation}
        onDeleteMultipleSessions={handleDeleteMultipleConversations}
        onUpdateConversations={setConversations}
        messages={messages}
        interimTranscript={interimTranscript}
        activeToolEvents={activeToolEvents}
        onClearHistory={handleClearActiveConversation}
        onPlayVoice={handlePlayVoice}
      />

      {/* Windows Tools Hub */}
      <WindowsControlPanel
        isOpen={isControlsOpen}
        initialTab={controlsInitialTab}
        onClose={() => setIsControlsOpen(false)}
        onExecuteTool={handleExecuteTool}
      />

      {/* Settings Modal */}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        config={config}
        onChangeConfig={handleConfigChange}
        visualizerStyle={visualizerStyle}
        onChangeVisualizerStyle={handleVisualizerStyleChange}
        visualizerTheme={visualizerTheme}
        onChangeVisualizerTheme={handleVisualizerThemeChange}
        appTheme={appTheme}
        onChangeAppTheme={handleAppThemeChange}
      />

      {/* Image Studio Modal (Create & Edit Visuals) */}
      <ImageStudioModal
        isOpen={isImageStudioOpen}
        onClose={() => {
          setIsImageStudioOpen(false);
          setSelectedStudioImage(null);
        }}
        initialEditImage={selectedStudioImage}
        onSendImageToChat={handleSendImageToChat}
      />

      {/* Electron Desktop Source Picker Modal */}
      <DesktopSourcePickerModal
        isOpen={isDesktopPickerOpen}
        sources={desktopSources}
        isLoading={isLoadingDesktopSources}
        errorMessage={desktopPickerError}
        onSelectSource={handleSelectDesktopSource}
        onClose={() => setIsDesktopPickerOpen(false)}
        onRefresh={fetchDesktopSources}
      />

      {/* AI Email & Calendar Automation Suite Modal */}
      <EmailAutomationHubModal
        isOpen={isEmailHubOpen}
        onClose={() => setIsEmailHubOpen(false)}
      />

      {/* ChatGPT Style Plugins Side Panel Drawer */}
      <PluginsDrawer
        isOpen={isPluginsOpen}
        onClose={() => setIsPluginsOpen(false)}
        onOpenEmailHub={() => {
          setIsPluginsOpen(false);
          setIsEmailHubOpen(true);
        }}
        onOpenBrowserTabs={handleOpenBrowserTabs}
        onOpenWindowsHub={() => handleOpenControlsHub('deck')}
      />

      {/* Floating Interactive Spotify Player Widget (Live Music, Audio Preview & Embed Player) */}
      <SpotifyPlayerWidget onOpenPlugins={() => setIsPluginsOpen(true)} />
    </main>
  );
}

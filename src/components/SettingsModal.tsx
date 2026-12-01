import React, { useState, useEffect } from 'react';
import {
  X,
  Mic,
  Volume2,
  ShieldCheck,
  Check,
  Play,
  Square,
  Loader2,
  Sparkles,
  Sliders,
  Sun,
  Headphones,
  Speaker,
  Bluetooth,
  Monitor,
  RotateCw,
  ChevronDown,
  Disc,
  Waves,
  Palette,
  Activity,
  Key,
  Eye,
  EyeOff,
  ExternalLink,
  AlertCircle,
  Trash2,
  Zap,
  Clock,
  MessageCircle,
  Copy,
  CheckCheck,
} from 'lucide-react';
import { LiveVoiceConfig, VisualizerStyle, VisualizerTheme } from '../types';
import { audioPlaybackManager } from '../services/audioPlaybackManager';
import { audioOutputManager, AudioOutputDevice } from '../services/audioOutputManager';
import { toastManager } from '../services/toastService';

interface VoiceItem {
  id: string;
  name: string;
  gender: string;
  tone: string;
  category: 'female' | 'male' | 'neutral';
  recommended?: boolean;
}

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  config: LiveVoiceConfig;
  onChangeConfig: (newConfig: Partial<LiveVoiceConfig>) => void;
  visualizerStyle: VisualizerStyle;
  onChangeVisualizerStyle: (style: VisualizerStyle) => void;
  visualizerTheme: VisualizerTheme;
  onChangeVisualizerTheme: (theme: VisualizerTheme) => void;
  appTheme?: 'default' | 'dark_aura';
  onChangeAppTheme?: (theme: 'default' | 'dark_aura') => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  config,
  onChangeConfig,
  visualizerStyle,
  onChangeVisualizerStyle,
  visualizerTheme,
  onChangeVisualizerTheme,
  appTheme = 'default',
  onChangeAppTheme,
}) => {
  const [voices, setVoices] = useState<VoiceItem[]>([]);
  const [loadingVoices, setLoadingVoices] = useState(false);
  const [previewingVoice, setPreviewingVoice] = useState<string | null>(null);
  const [previewLanguage, setPreviewLanguage] = useState<'en' | 'ur'>('en');
  const [audioError, setAudioError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'voice' | 'visualizer' | 'audio' | 'api' | 'system' | 'whatsapp'>('voice');
  const [systemVolume, setSystemVolume] = useState<number>(70);
  const [systemBrightness, setSystemBrightness] = useState<number>(80);

  // WhatsApp Meta Cloud API Webhook State
  const [whatsappVerifyToken, setWhatsappVerifyToken] = useState('myra_secret_token_123');
  const [whatsappAccessToken, setWhatsappAccessToken] = useState('');
  const [whatsappPhoneId, setWhatsappPhoneId] = useState('');
  const [whatsappHasToken, setWhatsappHasToken] = useState(false);
  const [whatsappAllowedNumbers, setWhatsappAllowedNumbers] = useState('');
  const [isSavingWhatsapp, setIsSavingWhatsapp] = useState(false);
  const [whatsappSaveSuccess, setWhatsappSaveSuccess] = useState(false);
  const [copiedWebhookUrl, setCopiedWebhookUrl] = useState(false);
  const [copiedVerifyToken, setCopiedVerifyToken] = useState(false);
  const [testSendPhone, setTestSendPhone] = useState('');
  const [isSendingTestWhatsapp, setIsSendingTestWhatsapp] = useState(false);
  const [testWhatsappResult, setTestWhatsappResult] = useState<string | null>(null);

  // Gemini API Key State
  const [apiKeyStatus, setApiKeyStatus] = useState<{
    hasKey: boolean;
    configured?: boolean;
    maskedKey?: string;
    source: 'env' | 'user' | 'custom' | 'none';
    status: 'connected' | 'not_configured' | 'invalid_key' | 'quota_exhausted' | 'error' | 'untested';
    lastValidation?: {
      testedAt?: string;
      status: 'connected' | 'not_configured' | 'invalid_key' | 'quota_exhausted' | 'error' | 'untested';
      latencyMs?: number;
      message?: string;
      testedModel?: string;
    };
  }>({ hasKey: false, source: 'none', status: 'untested' });
  const [customKeyInput, setCustomKeyInput] = useState('');
  const [showKeyInput, setShowKeyInput] = useState(false);
  const [isTestingKey, setIsTestingKey] = useState(false);
  const [isSavingKey, setIsSavingKey] = useState(false);
  const [testResult, setTestResult] = useState<{
    success: boolean;
    message: string;
    latencyMs?: number;
    testedModel?: string;
    timestamp?: string;
    status?: string;
  } | null>(null);

  // Audio Output Devices state
  const [outputDevices, setOutputDevices] = useState<AudioOutputDevice[]>([]);
  const [selectedOutputDeviceId, setSelectedOutputDeviceId] = useState<string>('');
  const [isRefreshingDevices, setIsRefreshingDevices] = useState(false);
  const [isTestingAudio, setIsTestingAudio] = useState(false);
  const [deviceSuccessFeedback, setDeviceSuccessFeedback] = useState<string | null>(null);
  const [allowBrowserFallback, setAllowBrowserFallback] = useState<boolean>(() =>
    audioOutputManager.getAllowBrowserSpeechFallback()
  );

  useEffect(() => {
    let unsubscribe: (() => void) | undefined;

    if (isOpen) {
      fetchVoices();
      fetchSystemStatus();
      fetchApiKeyStatus();
      fetchWhatsAppConfig();

      // Initialize and subscribe to audio output devices
      audioOutputManager.init();
      setOutputDevices(audioOutputManager.getDevices());
      setSelectedOutputDeviceId(audioOutputManager.getSelectedDeviceId());

      unsubscribe = audioOutputManager.subscribe((devs, currentId) => {
        setOutputDevices(devs);
        setSelectedOutputDeviceId(currentId);
      });
    }

    return () => {
      if (unsubscribe) {
        unsubscribe();
      }
      if (previewingVoice) {
        audioPlaybackManager.stop();
        setPreviewingVoice(null);
      }
      if (isTestingAudio) {
        audioPlaybackManager.stop();
        setIsTestingAudio(false);
      }
    };
  }, [isOpen, previewingVoice, isTestingAudio]);

  const handleSelectOutputDevice = async (deviceId: string) => {
    setSelectedOutputDeviceId(deviceId);
    await audioOutputManager.setOutputDevice(deviceId);

    const dev = outputDevices.find((d) => d.deviceId === deviceId);
    const label = dev?.label || 'Default Windows Device';
    setDeviceSuccessFeedback(`Switched audio output to ${label}`);
    setTimeout(() => {
      setDeviceSuccessFeedback(null);
    }, 3000);
  };

  const handleRefreshOutputDevices = async () => {
    setIsRefreshingDevices(true);
    try {
      const refreshed = await audioOutputManager.refreshDevices(true);
      setOutputDevices(refreshed);
      setSelectedOutputDeviceId(audioOutputManager.getSelectedDeviceId());
      setDeviceSuccessFeedback('Refreshed audio output devices');
      setTimeout(() => {
        setDeviceSuccessFeedback(null);
      }, 2500);
    } finally {
      setTimeout(() => {
        setIsRefreshingDevices(false);
      }, 400);
    }
  };

  const handleTestAudioOutput = () => {
    if (isTestingAudio) {
      audioPlaybackManager.stop();
      setIsTestingAudio(false);
      return;
    }

    setIsTestingAudio(true);
    const activeDevice = outputDevices.find(
      (d) => d.deviceId === selectedOutputDeviceId || (d.isDefault && selectedOutputDeviceId === '')
    );
    const deviceName = activeDevice?.label || 'Default Windows Device';

    fetch('/api/voice/preview', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        voiceName: config.voiceName,
        text: `Audio output test. Assistant playback is active on ${deviceName}.`,
        language: previewLanguage,
      }),
    })
      .then((r) => r.json())
      .then((data) => {
        if (data.audio) {
          audioPlaybackManager.enqueueChunk(data.audio);
          audioPlaybackManager.onPlaybackEnd(() => setIsTestingAudio(false));
        } else {
          toastManager.warning('Voice output temporarily unavailable', 'Audio Test');
          setIsTestingAudio(false);
        }
      })
      .catch(() => {
        toastManager.warning('Voice output temporarily unavailable', 'Audio Test');
        setIsTestingAudio(false);
      });
  };

  const fetchVoices = async () => {
    try {
      setLoadingVoices(true);
      const res = await fetch('/api/voices');
      if (res.ok) {
        const data = await res.json();
        if (data.voices) {
          setVoices(data.voices);
          return;
        }
      }
    } catch (e) {
      console.warn('Failed to fetch voices API, falling back to static list:', e);
    } finally {
      setLoadingVoices(false);
    }

    // Static fallback list if network is slow
    setVoices([
      {
        id: 'Kore',
        name: 'Kore',
        gender: 'Female',
        tone: 'Warm, expressive, natural conversational tone. Recommended for Pakistani Urdu & English.',
        category: 'female',
        recommended: true,
      },
      {
        id: 'Aoede',
        name: 'Aoede',
        gender: 'Female',
        tone: 'Dynamic, bright, confident, and melodious female voice.',
        category: 'female',
      },
      {
        id: 'Zephyr',
        name: 'Zephyr',
        gender: 'Female',
        tone: 'Calm, gentle, smooth, and soothing female tone.',
        category: 'female',
      },
      {
        id: 'Leda',
        name: 'Leda',
        gender: 'Female',
        tone: 'Youthful, articulate, poised, and engaging voice.',
        category: 'female',
      },
      {
        id: 'Vega',
        name: 'Vega',
        gender: 'Female',
        tone: 'Smooth, articulate, refined, and conversational.',
        category: 'female',
      },
      {
        id: 'Lyra',
        name: 'Lyra',
        gender: 'Female',
        tone: 'Vibrant, radiant, lively, and expressive.',
        category: 'female',
      },
      {
        id: 'Fenrir',
        name: 'Fenrir',
        gender: 'Male',
        tone: 'Energetic, confident, deep, and assertive voice.',
        category: 'male',
      },
      {
        id: 'Charon',
        name: 'Charon',
        gender: 'Male',
        tone: 'Deep, calm, resonant, and authoritative tone.',
        category: 'male',
      },
      {
        id: 'Orus',
        name: 'Orus',
        gender: 'Male',
        tone: 'Direct, steady, clear, and confident.',
        category: 'male',
      },
      {
        id: 'Puck',
        name: 'Puck',
        gender: 'Gender Neutral',
        tone: 'Playful, upbeat, cheerful, and energetic companion.',
        category: 'neutral',
      },
    ]);
  };

  const fetchWhatsAppConfig = async () => {
    try {
      const res = await fetch('/api/whatsapp/config');
      if (res.ok) {
        const data = await res.json();
        if (data.success) {
          if (data.verifyToken) setWhatsappVerifyToken(data.verifyToken);
          if (data.phoneNumberId) setWhatsappPhoneId(data.phoneNumberId);
          setWhatsappHasToken(!!data.hasAccessToken);
          if (data.allowedNumbers) setWhatsappAllowedNumbers(data.allowedNumbers.join(', '));
        }
      }
    } catch (err) {
      console.warn('Failed to load WhatsApp config:', err);
    }
  };

  const handleSaveWhatsAppConfig = async () => {
    try {
      setIsSavingWhatsapp(true);
      setWhatsappSaveSuccess(false);

      const parsedNumbers = whatsappAllowedNumbers
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const res = await fetch('/api/whatsapp/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          verifyToken: whatsappVerifyToken,
          accessToken: whatsappAccessToken ? whatsappAccessToken : undefined,
          phoneNumberId: whatsappPhoneId,
          allowedNumbers: parsedNumbers,
        }),
      });

      const data = await res.json();
      if (data.success) {
        setWhatsappSaveSuccess(true);
        setWhatsappHasToken(data.hasAccessToken);
        toastManager.success('WhatsApp Webhook configuration saved!');
        setTimeout(() => setWhatsappSaveSuccess(false), 4000);
      } else {
        toastManager.error(data.error || 'Failed to save configuration');
      }
    } catch (err: any) {
      toastManager.error(err?.message || 'Network error saving WhatsApp config');
    } finally {
      setIsSavingWhatsapp(false);
    }
  };

  const handleSendTestWhatsApp = async () => {
    if (!testSendPhone.trim()) {
      toastManager.warning('Please enter recipient phone number with country code');
      return;
    }

    try {
      setIsSendingTestWhatsapp(true);
      setTestWhatsappResult(null);

      const res = await fetch('/api/whatsapp/test-send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: testSendPhone.trim(),
          message: 'Salam! Yeh Ultron Assistant ki janib se WhatsApp test message hai. Webhook successfully configured!',
        }),
      });

      const data = await res.json();
      if (data.success) {
        setTestWhatsappResult('Message successfully delivered to WhatsApp!');
        toastManager.success('Test message sent successfully!');
      } else {
        setTestWhatsappResult(`Failed: ${JSON.stringify(data.error || data.reason || 'Check credentials')}`);
        toastManager.error('Failed to send WhatsApp message. Verify token and phone number ID.');
      }
    } catch (err: any) {
      setTestWhatsappResult(`Error: ${err?.message}`);
      toastManager.error('Error sending test message');
    } finally {
      setIsSendingTestWhatsapp(false);
    }
  };

  const fetchSystemStatus = async () => {
    try {
      const res = await fetch('/api/system/status');
      if (res.ok) {
        const data = await res.json();
        if (data.data) {
          if (data.data.volume !== undefined) setSystemVolume(data.data.volume);
          if (data.data.brightness !== undefined) setSystemBrightness(data.data.brightness);
        }
      }
    } catch {}
  };

  const fetchApiKeyStatus = async () => {
    try {
      const res = await fetch('/api/gemini/status');
      if (res.ok) {
        const data = await res.json();
        setApiKeyStatus(data);
      }
    } catch {}
  };

  const handleSaveApiKey = async () => {
    const trimmed = customKeyInput.trim();
    if (!trimmed) {
      toastManager.error('Please enter a valid Gemini API Key', 'API Key');
      return;
    }

    setIsSavingKey(true);
    try {
      const res = await fetch('/api/gemini/key', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey: trimmed }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setApiKeyStatus(data);
        setCustomKeyInput('');
        toastManager.success('Gemini API Key saved. Validating connection...', 'Configuration');
        // Automatically validate the new key in real-time
        await handleTestApiKey(trimmed);
      } else {
        toastManager.error(data.error || 'Failed to save API key', 'Configuration');
      }
    } catch (err: any) {
      toastManager.error(err.message || 'Error saving API key', 'Configuration');
    } finally {
      setIsSavingKey(false);
    }
  };

  const handleClearApiKey = async () => {
    try {
      const res = await fetch('/api/gemini/key', { method: 'DELETE' });
      const data = await res.json();
      if (res.ok) {
        setApiKeyStatus(data);
        setCustomKeyInput('');
        setTestResult(null);
        toastManager.success('Custom API Key cleared. Reverted to environment default.', 'Configuration');
        // Validate the fallback environment status
        await handleTestApiKey();
      }
    } catch (err: any) {
      toastManager.error('Failed to clear custom key', 'Configuration');
    }
  };

  const handleTestApiKey = async (overrideKey?: string) => {
    const keyToTest = overrideKey !== undefined ? overrideKey.trim() : customKeyInput.trim();
    setIsTestingKey(true);
    setTestResult(null);

    try {
      const res = await fetch('/api/gemini/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey: keyToTest || undefined }),
      });
      const data = await res.json();
      const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

      if (res.ok && data.success) {
        if (data.apiKeyStatus) {
          setApiKeyStatus(data.apiKeyStatus);
        } else {
          setApiKeyStatus((prev) => ({ ...prev, hasKey: true, status: 'connected' }));
        }
        setTestResult({
          success: true,
          message: data.message || 'Gemini API connected successfully! Live voice and perception active.',
          latencyMs: data.latencyMs,
          testedModel: data.testedModel,
          timestamp,
          status: 'connected',
        });
        toastManager.success(
          `Gemini API connected (${data.latencyMs ? `${data.latencyMs}ms` : 'Verified'})`,
          'Connection Test'
        );
      } else {
        if (data.apiKeyStatus) {
          setApiKeyStatus(data.apiKeyStatus);
        } else {
          setApiKeyStatus((prev) => ({ ...prev, status: data.status || 'invalid_key' }));
        }
        setTestResult({
          success: false,
          message: data.error || 'Failed to connect to Gemini API.',
          latencyMs: data.latencyMs,
          timestamp,
          status: data.status || 'invalid_key',
        });
        toastManager.error(data.error || 'Gemini API test failed', 'Connection Test');
      }
    } catch (err: any) {
      const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      setApiKeyStatus((prev) => ({ ...prev, status: 'error' }));
      setTestResult({
        success: false,
        message: err.message || 'Network error reaching API endpoint.',
        timestamp,
        status: 'error',
      });
      toastManager.error('Connection test failed: server unreachable', 'Connection Test');
    } finally {
      setIsTestingKey(false);
    }
  };

  const stopCurrentAudio = () => {
    audioPlaybackManager.stop();
    setPreviewingVoice(null);
  };

  const handlePlayPreview = async (voiceId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (previewingVoice === voiceId) {
      stopCurrentAudio();
      return;
    }

    setPreviewingVoice(voiceId);
    setAudioError(null);

    const testSentence = previewLanguage === 'ur'
      ? 'Haan bilkul, main yahin hoon. Batao kya karna hai?'
      : "Hey, I'm here. What would you like to do?";

    try {
      const resp = await fetch('/api/voice/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          voiceName: voiceId,
          text: testSentence,
          language: previewLanguage,
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.audio) {
        toastManager.warning(data.error || 'Voice output temporarily unavailable', 'Voice Preview');
        setPreviewingVoice(null);
        return;
      }
      audioPlaybackManager.enqueueChunk(data.audio);
      audioPlaybackManager.onPlaybackEnd(() => {
        setPreviewingVoice(null);
      });
    } catch (err: any) {
      console.warn('[SettingsModal] Voice preview invocation failed:', err);
      toastManager.warning('Voice output temporarily unavailable', 'Voice Preview');
      setPreviewingVoice(null);
    }
  };

  const handleSelectVoice = (voiceId: string) => {
    onChangeConfig({ voiceName: voiceId });
    try {
      localStorage.setItem('gemini_assistant_voice', voiceId);
    } catch {}
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-2xl">
      <div className="w-full max-w-2xl bg-[#09090B] rounded-[32px] p-6 sm:p-8 shadow-2xl border border-white/10 flex flex-col gap-6 max-h-[90vh] overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
          <div className="flex items-center gap-3">
            <div className="w-3 h-3 rounded-full bg-[#FF4E00] shadow-[0_0_10px_#FF4E00]" />
            <div>
              <h2 className="text-sm sm:text-base font-semibold uppercase tracking-wider text-white">
                Companion Settings
              </h2>
              <p className="text-[11px] text-white/40">Gemini Live Voices, Dialect & System Controls</p>
            </div>
          </div>
          <button
            id="btn-close-settings"
            onClick={onClose}
            className="p-2 rounded-full text-white/40 hover:text-white hover:bg-white/5 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center gap-2 border-b border-white/[0.06] pb-2 overflow-x-auto">
          <button
            id="tab-voice-persona"
            onClick={() => setActiveTab('voice')}
            className={`px-4 py-2 rounded-full text-xs font-semibold uppercase tracking-wider transition-all whitespace-nowrap ${
              activeTab === 'voice'
                ? 'bg-white/10 text-white border border-white/20'
                : 'text-white/40 hover:text-white/80'
            }`}
          >
            Voice & Persona
          </button>
          <button
            id="tab-visualizer-theme"
            onClick={() => setActiveTab('visualizer')}
            className={`px-4 py-2 rounded-full text-xs font-semibold uppercase tracking-wider transition-all whitespace-nowrap ${
              activeTab === 'visualizer'
                ? 'bg-white/10 text-white border border-white/20'
                : 'text-white/40 hover:text-white/80'
            }`}
          >
            Visualizer & Theme
          </button>
          <button
            id="tab-language-speech"
            onClick={() => setActiveTab('audio')}
            className={`px-4 py-2 rounded-full text-xs font-semibold uppercase tracking-wider transition-all whitespace-nowrap ${
              activeTab === 'audio'
                ? 'bg-white/10 text-white border border-white/20'
                : 'text-white/40 hover:text-white/80'
            }`}
          >
            Language & Speech
          </button>
          <button
            id="tab-windows-audio"
            onClick={() => setActiveTab('system')}
            className={`px-4 py-2 rounded-full text-xs font-semibold uppercase tracking-wider transition-all whitespace-nowrap ${
              activeTab === 'system'
                ? 'bg-white/10 text-white border border-white/20'
                : 'text-white/40 hover:text-white/80'
            }`}
          >
            Windows & Audio
          </button>
          <button
            id="tab-gemini-api"
            onClick={() => setActiveTab('api')}
            className={`px-4 py-2 rounded-full text-xs font-semibold uppercase tracking-wider transition-all whitespace-nowrap flex items-center gap-2 ${
              activeTab === 'api'
                ? 'bg-white/10 text-white border border-white/20'
                : 'text-white/40 hover:text-white/80'
            }`}
          >
            <span>Gemini API</span>
            <span
              className={`w-2 h-2 rounded-full transition-all ${
                isTestingKey
                  ? 'bg-amber-400 animate-pulse shadow-[0_0_8px_#FBBF24]'
                  : apiKeyStatus.hasKey && (apiKeyStatus.status === 'connected' || testResult?.success)
                  ? 'bg-[#34C759] shadow-[0_0_8px_#34C759]'
                  : apiKeyStatus.status === 'invalid_key' || (testResult && !testResult.success)
                  ? 'bg-rose-500 shadow-[0_0_8px_#F43F5E]'
                  : 'bg-white/20'
              }`}
            />
          </button>
          <button
            id="tab-whatsapp-bot"
            onClick={() => setActiveTab('whatsapp')}
            className={`px-4 py-2 rounded-full text-xs font-semibold uppercase tracking-wider transition-all whitespace-nowrap flex items-center gap-2 ${
              activeTab === 'whatsapp'
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-bold'
                : 'text-white/40 hover:text-white/80'
            }`}
          >
            <MessageCircle className="w-3.5 h-3.5 text-emerald-400" />
            <span>WhatsApp Bot</span>
            <span
              className={`w-2 h-2 rounded-full transition-all ${
                whatsappHasToken
                  ? 'bg-[#34C759] shadow-[0_0_8px_#34C759]'
                  : 'bg-amber-400/80 shadow-[0_0_8px_#FBBF24]'
              }`}
            />
          </button>
        </div>

        {/* Tab Content */}
        <div className="flex-1 overflow-y-auto space-y-6 pr-1">
          {activeTab === 'voice' && (
            <div className="space-y-4">
              {/* Voice Preview Language Bar */}
              <div className="flex items-center justify-between bg-white/[0.03] p-3 rounded-2xl border border-white/[0.06]">
                <div className="flex items-center gap-2">
                  <Volume2 className="w-4 h-4 text-[#FF4E00]" />
                  <span className="text-xs font-semibold text-white/90">Test Voice Sample:</span>
                </div>
                <div className="flex items-center gap-1.5 bg-black/40 p-1 rounded-full border border-white/10">
                  <button
                    onClick={() => setPreviewLanguage('en')}
                    className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase transition-all ${
                      previewLanguage === 'en'
                        ? 'bg-[#FF4E00] text-white shadow-[0_0_8px_#FF4E00]'
                        : 'text-white/50 hover:text-white'
                    }`}
                  >
                    English
                  </button>
                  <button
                    onClick={() => setPreviewLanguage('ur')}
                    className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase transition-all ${
                      previewLanguage === 'ur'
                        ? 'bg-[#8E2DE2] text-white shadow-[0_0_8px_#8E2DE2]'
                        : 'text-white/50 hover:text-white'
                    }`}
                  >
                    Urdu
                  </button>
                </div>
              </div>

              {audioError && (
                <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-xs text-red-300">
                  {audioError}
                </div>
              )}

              {/* Female Voices Section */}
              <div className="space-y-2.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-white/50 px-1">
                  Female AI Voices (Recommended for Companion)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {voices
                    .filter((v) => v.category === 'female')
                    .map((v) => {
                      const isSelected = config.voiceName === v.id;
                      const isPlaying = previewingVoice === v.id;
                      return (
                        <div
                          key={v.id}
                          id={`voice-option-${v.id}`}
                          onClick={() => handleSelectVoice(v.id)}
                          className={`p-4 rounded-[22px] border text-left flex flex-col justify-between transition-all cursor-pointer group ${
                            isSelected
                              ? 'bg-white/[0.08] border-[#FF4E00]/60 shadow-[0_0_24px_rgba(255,78,0,0.18)] ring-1 ring-[#FF4E00]/40'
                              : 'bg-white/[0.02] border-white/[0.06] hover:bg-white/[0.05] hover:border-white/15'
                          }`}
                        >
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                <span className="text-sm font-semibold text-white group-hover:text-white">
                                  {v.name}
                                </span>
                                {v.recommended && (
                                  <span className="text-[9px] font-bold tracking-wider px-2 py-0.5 rounded-full bg-[#FF4E00]/20 text-[#FF4E00] border border-[#FF4E00]/30 uppercase">
                                    Top Choice
                                  </span>
                                )}
                              </div>
                              {isSelected ? (
                                <div className="w-5 h-5 rounded-full bg-[#FF4E00] flex items-center justify-center shadow-[0_0_8px_#FF4E00]">
                                  <Check className="w-3 h-3 text-white" />
                                </div>
                              ) : (
                                <span className="text-[10px] text-white/30 uppercase font-mono">{v.gender}</span>
                              )}
                            </div>
                            <p className="text-[11px] text-white/50 leading-relaxed">{v.tone}</p>
                          </div>

                          <div className="mt-3 pt-2.5 border-t border-white/[0.05] flex items-center justify-between">
                            <span className="text-[10px] text-white/40 font-mono">24kHz Audio</span>
                            <button
                              type="button"
                              onClick={(e) => handlePlayPreview(v.id, e)}
                              className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold uppercase transition-all ${
                                isPlaying
                                  ? 'bg-[#FF4E00] text-white shadow-[0_0_12px_#FF4E00]'
                                  : 'bg-white/10 hover:bg-white/20 text-white/80'
                              }`}
                            >
                              {isPlaying ? (
                                <>
                                  <Square className="w-3 h-3" />
                                  <span>Playing</span>
                                </>
                              ) : (
                                <>
                                  <Play className="w-3 h-3" />
                                  <span>Preview</span>
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>

              {/* Male & Neutral Voices Section */}
              <div className="space-y-2.5 pt-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-white/50 px-1">
                  Male & Neutral AI Voices
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {voices
                    .filter((v) => v.category !== 'female')
                    .map((v) => {
                      const isSelected = config.voiceName === v.id;
                      const isPlaying = previewingVoice === v.id;
                      return (
                        <div
                          key={v.id}
                          id={`voice-option-${v.id}`}
                          onClick={() => handleSelectVoice(v.id)}
                          className={`p-4 rounded-[22px] border text-left flex flex-col justify-between transition-all cursor-pointer group ${
                            isSelected
                              ? 'bg-white/[0.08] border-[#8E2DE2]/60 shadow-[0_0_24px_rgba(142,45,226,0.18)] ring-1 ring-[#8E2DE2]/40'
                              : 'bg-white/[0.02] border-white/[0.06] hover:bg-white/[0.05] hover:border-white/15'
                          }`}
                        >
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between">
                              <span className="text-sm font-semibold text-white">{v.name}</span>
                              {isSelected ? (
                                <div className="w-5 h-5 rounded-full bg-[#8E2DE2] flex items-center justify-center shadow-[0_0_8px_#8E2DE2]">
                                  <Check className="w-3 h-3 text-white" />
                                </div>
                              ) : (
                                <span className="text-[10px] text-white/30 uppercase font-mono">{v.gender}</span>
                              )}
                            </div>
                            <p className="text-[11px] text-white/50 leading-relaxed">{v.tone}</p>
                          </div>

                          <div className="mt-3 pt-2.5 border-t border-white/[0.05] flex items-center justify-between">
                            <span className="text-[10px] text-white/40 font-mono">24kHz Audio</span>
                            <button
                              type="button"
                              onClick={(e) => handlePlayPreview(v.id, e)}
                              className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold uppercase transition-all ${
                                isPlaying
                                  ? 'bg-[#8E2DE2] text-white shadow-[0_0_12px_#8E2DE2]'
                                  : 'bg-white/10 hover:bg-white/20 text-white/80'
                              }`}
                            >
                              {isPlaying ? (
                                <>
                                  <Square className="w-3 h-3" />
                                  <span>Playing</span>
                                </>
                              ) : (
                                <>
                                  <Play className="w-3 h-3" />
                                  <span>Preview</span>
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'visualizer' && (
            <div className="space-y-6">
              {/* Style Selector */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold uppercase tracking-wider text-white/80 flex items-center gap-2">
                    <Activity className="w-4 h-4 text-[#FF4E00]" />
                    <span>Visualizer Style</span>
                  </label>
                  <span className="text-[10px] font-mono uppercase text-white/40">Real-time Web Audio Reactive</span>
                </div>

                {/* Global Theme Switcher Banner */}
                {onChangeAppTheme && (
                  <div className="p-4 rounded-2xl bg-white/[0.04] border border-white/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-white uppercase tracking-wider">Interface Theme</span>
                        <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full font-bold ${appTheme === 'dark_aura' ? 'bg-white/20 text-white border border-white/30' : 'bg-[#FF4E00]/20 text-[#FF7832] border border-[#FF4E00]/40'}`}>
                          {appTheme === 'dark_aura' ? 'Full Obsidian Black Dark' : 'Colourful Vibrant Nebula'}
                        </span>
                      </div>
                      <p className="text-[11px] text-white/50 mt-0.5">
                        Switch between full pitch-black premium dark panels/dock and dynamic colorful ambient style.
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          onChangeAppTheme('default');
                          onChangeVisualizerStyle('cosmic_galaxy');
                          onChangeVisualizerTheme('aurora');
                          toastManager.info('Colourful Vibrant Theme Activated');
                        }}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 ${
                          appTheme === 'default'
                            ? 'bg-gradient-to-r from-[#FF4E00]/30 to-[#8E2DE2]/30 text-white border border-[#FF4E00]/50 shadow-[0_0_12px_rgba(255,78,0,0.3)]'
                            : 'bg-white/5 text-white/50 hover:text-white border border-white/10'
                        }`}
                      >
                        <span className="w-2 h-2 rounded-full bg-[#FF4E00]"></span>
                        <span>Colourful</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onChangeAppTheme('dark_aura');
                          onChangeVisualizerStyle('cosmic_galaxy');
                          onChangeVisualizerTheme('obsidian_noir');
                          toastManager.success('Full Obsidian Black Theme Activated');
                        }}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 ${
                          appTheme === 'dark_aura'
                            ? 'bg-black text-white border border-white/30 shadow-[0_0_15px_rgba(255,255,255,0.15)] ring-1 ring-white/20'
                            : 'bg-white/5 text-white/50 hover:text-white border border-white/10'
                        }`}
                      >
                        <span className="w-2 h-2 rounded-full bg-white animate-pulse"></span>
                        <span>Full Dark Black</span>
                      </button>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {[
                    {
                      id: 'cosmic_galaxy',
                      name: 'Cosmic Galaxy Rings',
                      desc: 'Deep black celestial galaxy core with orbiting vertical, horizontal, and diagonal ovals with energy beads',
                      icon: Disc,
                    },
                    {
                      id: 'pulsing',
                      name: 'Pulsing Orb',
                      desc: 'Organic fluid aura with glowing energy core and reactive breathing rings',
                      icon: Monitor,
                    },
                    {
                      id: 'wave',
                      name: 'Harmonic Wave',
                      desc: 'Multi-layer oscillating sine wave ribbons and radial frequency EQ spikes',
                      icon: Waves,
                    },
                    {
                      id: 'particle',
                      name: 'Particle Swarm',
                      desc: 'Cosmic galaxy vortex with stardust constellation lines and reactive bursts',
                      icon: Sparkles,
                    },
                  ].map((s) => {
                    const isSelected = visualizerStyle === s.id;
                    const Icon = s.icon;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        id={`btn-visualizer-style-${s.id}`}
                        onClick={() => {
                          onChangeVisualizerStyle(s.id as VisualizerStyle);
                          toastManager.success(`Visualizer style set to ${s.name}`, 'Style Updated');
                        }}
                        className={`p-4 rounded-2xl border text-left flex flex-col justify-between transition-all relative overflow-hidden ${
                          isSelected
                            ? 'bg-white/[0.09] border-[#FF4E00]/60 text-white shadow-[0_0_20px_rgba(255,78,0,0.2)] ring-1 ring-[#FF4E00]/40'
                            : 'bg-white/[0.02] border-white/[0.06] text-white/60 hover:bg-white/[0.05] hover:text-white'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between mb-2">
                            <div
                              className={`w-8 h-8 rounded-xl flex items-center justify-center ${
                                isSelected ? 'bg-[#FF4E00]/20 text-[#FF4E00]' : 'bg-white/[0.05] text-white/50'
                              }`}
                            >
                              <Icon className="w-4 h-4" />
                            </div>
                            {isSelected && (
                              <div className="w-4 h-4 rounded-full bg-[#FF4E00] flex items-center justify-center shadow-[0_0_8px_#FF4E00]">
                                <Check className="w-2.5 h-2.5 text-white stroke-[3]" />
                              </div>
                            )}
                          </div>
                          <h4 className="text-xs font-semibold text-white/90">{s.name}</h4>
                          <p className="text-[11px] text-white/45 mt-1 leading-relaxed">{s.desc}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Color Palette Selector */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold uppercase tracking-wider text-white/80 flex items-center gap-2">
                    <Palette className="w-4 h-4 text-purple-400" />
                    <span>Theme Colors</span>
                  </label>
                  <span className="text-[10px] font-mono uppercase text-white/40">8 Galaxy Spectra & Shades</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {[
                    {
                      id: 'obsidian_noir',
                      name: 'Full Obsidian Noir (Pure Black)',
                      sub: 'Full pitch-black monochrome galaxy, platinum & dark chrome rings',
                      colors: ['#FFFFFF', '#71717A', '#050505'],
                      badge: 'Pure Black · Monochrome',
                    },
                    {
                      id: 'dark_aura',
                      name: 'Dark Ultron (Obsidian Crimson)',
                      sub: 'Deep Space Pure Black & Cyber Crimson Glow',
                      colors: ['#FF1E27', '#990000', '#0A0A0C'],
                      badge: '#FF1E27 · #0A0A0C',
                    },
                    {
                      id: 'cosmic_sapphire',
                      name: 'Cosmic Sapphire (Deep Blue)',
                      sub: 'Deep Midnight Indigo & Electric Sapphire Galaxy Core',
                      colors: ['#00B4D8', '#4361EE', '#3A0CA3'],
                      badge: 'Midnight Blue · Sapphire',
                    },
                    {
                      id: 'aurora',
                      name: 'Sunset Aurora (Colourful)',
                      sub: 'Sunset Orange & Electric Neon Violet (Classic Ultron)',
                      colors: ['#FF4E00', '#FF7832', '#8E2DE2'],
                      badge: '#FF4E00 · #8E2DE2',
                    },
                    {
                      id: 'cyberpunk',
                      name: 'Cyberpunk Neon',
                      sub: 'Electric Cyan & Acid Neon Magenta',
                      colors: ['#00F0FF', '#7B2CBF', '#FF007F'],
                      badge: '#00F0FF · #FF007F',
                    },
                    {
                      id: 'emerald',
                      name: 'Emerald Matrix',
                      sub: 'Matrix Mint Green & Deep Cyber Cyan',
                      colors: ['#10B981', '#059669', '#06B6D4'],
                      badge: '#10B981 · #06B6D4',
                    },
                    {
                      id: 'solar',
                      name: 'Solar Flare',
                      sub: 'Warm Golden Amber & Solar Crimson Flame',
                      colors: ['#F59E0B', '#EA580C', '#EF4444'],
                      badge: '#F59E0B · #EF4444',
                    },
                    {
                      id: 'amethyst',
                      name: 'Amethyst Void',
                      sub: 'Royal Deep Amethyst & Electric Cobalt Blue',
                      colors: ['#A855F7', '#7C3AED', '#3B82F6'],
                      badge: '#A855F7 · #3B82F6',
                    },
                  ].map((t) => {
                    const isSelected = visualizerTheme === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        id={`btn-visualizer-theme-${t.id}`}
                        onClick={() => {
                          onChangeVisualizerTheme(t.id as VisualizerTheme);
                          toastManager.success(`Theme color set to ${t.name}`, 'Theme Applied');
                        }}
                        className={`p-3 rounded-2xl border text-left flex items-center justify-between gap-3 transition-all ${
                          isSelected
                            ? 'bg-white/[0.08] border-purple-400/50 text-white shadow-[0_0_16px_rgba(168,85,247,0.2)] ring-1 ring-purple-400/30'
                            : 'bg-white/[0.02] border-white/[0.06] text-white/60 hover:bg-white/[0.04] hover:text-white'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          {/* Visual gradient swatch */}
                          <div
                            className="w-10 h-10 rounded-xl shrink-0 border border-white/20 shadow-inner flex items-center justify-center overflow-hidden"
                            style={{
                              background: `linear-gradient(135deg, ${t.colors[0]}, ${t.colors[1]}, ${t.colors[2]})`,
                            }}
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-white/95 flex items-center gap-1.5">
                              <span>{t.name}</span>
                              <span className="text-[9px] font-mono px-1.5 py-0.2 rounded bg-white/10 text-white/60">
                                {t.badge}
                              </span>
                            </div>
                            <div className="text-[11px] text-white/45 mt-0.5 truncate">{t.sub}</div>
                          </div>
                        </div>

                        {isSelected ? (
                          <div className="w-4 h-4 rounded-full bg-purple-400 flex items-center justify-center shrink-0 shadow-[0_0_8px_#a855f7]">
                            <Check className="w-2.5 h-2.5 text-black stroke-[3]" />
                          </div>
                        ) : (
                          <div className="w-3.5 h-3.5 rounded-full border border-white/20 shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Status & Confirmation Banner */}
              <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/[0.08] flex items-center justify-between gap-4">
                <div className="space-y-0.5">
                  <h4 className="text-xs font-semibold text-white/90">Real-time Visualizer Active</h4>
                  <p className="text-[11px] text-white/50">
                    Currently rendering <strong className="text-white capitalize">{visualizerStyle}</strong> style with{' '}
                    <strong className="text-white capitalize">{visualizerTheme}</strong> palette.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-mono uppercase px-2 py-1 rounded-md bg-[#34C759]/20 text-[#34C759] border border-[#34C759]/30">
                    Live Reactive
                  </span>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'audio' && (
            <div className="space-y-5">
              {/* Dialect and Language Mode */}
              <div className="space-y-3">
                <label className="text-[11px] font-bold uppercase tracking-wider text-white/70 flex items-center gap-1.5">
                  <Mic className="w-4 h-4 text-sky-400" />
                  <span>Language Dialect Mode</span>
                </label>
                <div className="grid grid-cols-3 gap-3">
                  {[
                    { id: 'bilingual', label: 'Pakistani Minglish', sub: 'Urdu + English code-mixing' },
                    { id: 'urdu_preferred', label: 'Urdu First', sub: 'Roman & Spoken Urdu' },
                    { id: 'english_preferred', label: 'English First', sub: 'Natural global English' },
                  ].map((m) => (
                    <button
                      key={m.id}
                      onClick={() => onChangeConfig({ languageMode: m.id as any })}
                      className={`p-4 rounded-[20px] border text-left transition-all ${
                        config.languageMode === m.id
                          ? 'bg-white/[0.08] border-sky-400/50 text-white shadow-[0_0_15px_rgba(56,189,248,0.2)]'
                          : 'bg-white/[0.02] border-white/[0.06] text-white/60 hover:text-white'
                      }`}
                    >
                      <div className="text-xs font-semibold">{m.label}</div>
                      <div className="text-[11px] text-white/40 mt-1">{m.sub}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Interruption & Barge-in Policy */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold uppercase tracking-wider text-white/80 flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-[#FF4E00]" />
                    <span>Interruption & Barge-in Mode</span>
                  </label>
                  <span className="text-[10px] font-mono uppercase text-[#FF4E00]">Single Voice Engine</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {[
                    {
                      id: 'normal',
                      label: 'Native Gemini Live (Instant)',
                      badge: 'Recommended',
                      desc: 'Direct continuous 16kHz audio stream to Gemini 3.8 Live for instant responses and natural human-like conversation.',
                    },
                    {
                      id: 'strict',
                      label: 'Strict Anti-Noise Barge-in',
                      badge: 'Anti-Noise',
                      desc: 'Suppresses fan, keyboard, TV, and speaker echo. Only loud, direct user speech interrupts.',
                    },
                    {
                      id: 'wake_word_only',
                      label: 'Wake-Word Only',
                      badge: 'Hands-free',
                      desc: 'Ignores speech interruptions unless you click Emergency Stop.',
                    },
                    {
                      id: 'presentation',
                      label: 'Presentation Mode',
                      badge: 'Uninterrupted',
                      desc: 'Completes full responses without voice interruptions.',
                    },
                  ].map((mode) => {
                    const isSelected = (config.interruptionMode || 'normal') === mode.id;
                    return (
                      <button
                        key={mode.id}
                        type="button"
                        id={`btn-interruption-mode-${mode.id}`}
                        onClick={() => {
                          onChangeConfig({ interruptionMode: mode.id as any });
                          toastManager.success(`Interruption mode set to ${mode.label}`, 'Policy Updated');
                        }}
                        className={`p-4 rounded-[20px] border text-left transition-all ${
                          isSelected
                            ? 'bg-white/[0.08] border-[#FF4E00]/60 text-white shadow-[0_0_15px_rgba(255,78,0,0.2)] ring-1 ring-[#FF4E00]/40'
                            : 'bg-white/[0.02] border-white/[0.06] text-white/60 hover:text-white'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1.5">
                          <div className="text-xs font-semibold text-white/90">{mode.label}</div>
                          <span
                            className={`text-[9px] font-mono px-2 py-0.5 rounded-full border ${
                              isSelected
                                ? 'bg-[#FF4E00]/20 text-[#FF4E00] border-[#FF4E00]/40'
                                : 'bg-white/5 text-white/40 border-white/10'
                            }`}
                          >
                            {mode.badge}
                          </span>
                        </div>
                        <div className="text-[11px] text-white/45 leading-relaxed">{mode.desc}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Real-time Streaming Spec Card */}
              <div className="p-4 rounded-[22px] bg-white/[0.02] border border-white/[0.08] space-y-2">
                <div className="flex items-center justify-between text-xs text-white/60 font-mono">
                  <span>Input Sampling Rate:</span>
                  <span className="text-white/90">16,000 Hz Linear PCM</span>
                </div>
                <div className="flex items-center justify-between text-xs text-white/60 font-mono">
                  <span>Output Sampling Rate:</span>
                  <span className="text-white/90">24,000 Hz Live Audio</span>
                </div>
                <div className="flex items-center justify-between text-xs text-white/60 font-mono">
                  <span>Barge-in / Interruption:</span>
                  <span className="text-[#34C759]">Instant Hardware Level</span>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'system' && (
            <div className="space-y-5">
              {/* Audio Output Device Selection */}
              <div className="p-4 rounded-[22px] bg-white/[0.02] border border-white/[0.08] space-y-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <label className="text-xs font-semibold uppercase tracking-wider text-white/90 flex items-center gap-2">
                      <Headphones className="w-4 h-4 text-sky-400" />
                      <span>Audio Output Device</span>
                    </label>
                    <p className="text-[11px] text-white/40 mt-0.5">
                      Route assistant voice, Gemini Live, and TTS speech to specific Windows speakers or headphones.
                    </p>
                  </div>
                  <button
                    type="button"
                    id="btn-refresh-audio-devices"
                    onClick={handleRefreshOutputDevices}
                    disabled={isRefreshingDevices}
                    title="Refresh detected Windows audio devices"
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/[0.06] hover:bg-white/[0.12] active:scale-95 text-white/80 hover:text-white text-[11px] font-medium transition-all shrink-0 border border-white/[0.08]"
                  >
                    <RotateCw className={`w-3 h-3 text-sky-400 ${isRefreshingDevices ? 'animate-spin' : ''}`} />
                    <span>{isRefreshingDevices ? 'Scanning...' : 'Refresh Devices'}</span>
                  </button>
                </div>

                {/* Dropdown Menu */}
                <div className="space-y-2">
                  <div className="relative">
                    <select
                      id="select-audio-output-device"
                      value={selectedOutputDeviceId}
                      onChange={(e) => handleSelectOutputDevice(e.target.value)}
                      className="w-full appearance-none bg-black/40 border border-white/10 hover:border-white/20 focus:border-sky-400/60 rounded-xl px-3.5 py-2.5 text-xs text-white font-medium outline-none transition-all cursor-pointer pr-9"
                    >
                      <option value="" className="bg-[#121214] text-white py-1">
                        Default Windows Device (System Default)
                      </option>
                      {outputDevices
                        .filter((d) => !d.isDefault && d.deviceId !== '')
                        .map((d) => (
                          <option key={d.deviceId} value={d.deviceId} className="bg-[#121214] text-white py-1">
                            {d.label} {d.type === 'headphones' ? '— Headphones/AirPods' : d.type === 'bluetooth' ? '— Bluetooth' : d.type === 'hdmi' ? '— HDMI/Monitor' : '— Speakers'}
                          </option>
                        ))}
                    </select>
                    <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-white/40">
                      <ChevronDown className="w-4 h-4" />
                    </div>
                  </div>

                  {/* Device Option Cards Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    {outputDevices.map((dev) => {
                      const isSelected =
                        selectedOutputDeviceId === dev.deviceId || (dev.isDefault && selectedOutputDeviceId === '');
                      const IconComponent =
                        dev.type === 'headphones'
                          ? Headphones
                          : dev.type === 'bluetooth'
                          ? Bluetooth
                          : dev.type === 'hdmi'
                          ? Monitor
                          : dev.type === 'speaker'
                          ? Speaker
                          : Volume2;

                      return (
                        <button
                          key={dev.deviceId || 'default'}
                          type="button"
                          id={`audio-device-${dev.deviceId || 'default'}`}
                          onClick={() => handleSelectOutputDevice(dev.deviceId)}
                          className={`p-2.5 rounded-xl border text-left flex items-center justify-between transition-all ${
                            isSelected
                              ? 'bg-sky-500/10 border-sky-400/50 text-white shadow-[0_0_12px_rgba(56,189,248,0.15)] ring-1 ring-sky-400/30'
                              : 'bg-white/[0.02] border-white/[0.06] text-white/60 hover:bg-white/[0.05] hover:text-white'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0 pr-2">
                            <div
                              className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                                isSelected ? 'bg-sky-400/20 text-sky-300' : 'bg-white/[0.05] text-white/40'
                              }`}
                            >
                              <IconComponent className="w-3.5 h-3.5" />
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs font-semibold truncate leading-tight">{dev.label}</div>
                              <div className="text-[10px] text-white/40 font-mono mt-0.5">
                                {dev.isDefault
                                  ? 'Default Windows Device'
                                  : dev.type === 'headphones'
                                  ? 'AirPods / Headphones'
                                  : dev.type === 'bluetooth'
                                  ? 'Bluetooth Audio'
                                  : dev.type === 'hdmi'
                                  ? 'HDMI / Monitor Audio'
                                  : 'Windows Speaker'}
                              </div>
                            </div>
                          </div>
                          {isSelected ? (
                            <div className="w-4 h-4 rounded-full bg-sky-400 flex items-center justify-center shrink-0 shadow-[0_0_8px_#38bdf8]">
                              <Check className="w-2.5 h-2.5 text-black stroke-[3]" />
                            </div>
                          ) : (
                            <div className="w-3.5 h-3.5 rounded-full border border-white/20 shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* System Speech Fallback & Purity Guard */}
                <div className="pt-2 border-t border-white/[0.06] flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-white/80">Windows System Speech (SAPI) Fallback</div>
                    <div className="text-[10px] text-white/40 leading-tight">
                      {allowBrowserFallback
                        ? 'Allowed only when offline and output is set to Default Windows Device.'
                        : 'Blocked. All assistant speech is routed strictly via neural voice to the selected device.'}
                    </div>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer shrink-0">
                    <input
                      type="checkbox"
                      id="toggle-system-speech-fallback"
                      checked={allowBrowserFallback}
                      onChange={(e) => {
                        const val = e.target.checked;
                        setAllowBrowserFallback(val);
                        audioOutputManager.setAllowBrowserSpeechFallback(val);
                      }}
                      className="sr-only peer"
                    />
                    <div className="w-9 h-5 bg-white/10 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-sky-500" />
                  </label>
                </div>

                {/* Actions and Status Bar */}
                <div className="pt-2 border-t border-white/[0.05] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-[11px] text-white/50">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    <span>
                      Active:{' '}
                      <strong className="text-white/80 font-medium">
                        {outputDevices.find(
                          (d) =>
                            d.deviceId === selectedOutputDeviceId || (d.isDefault && selectedOutputDeviceId === '')
                        )?.label || 'Default Windows Device'}
                      </strong>
                    </span>
                  </div>

                  <button
                    type="button"
                    id="btn-test-audio-output"
                    onClick={handleTestAudioOutput}
                    className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold transition-all ${
                      isTestingAudio
                        ? 'bg-sky-400 text-black shadow-[0_0_12px_#38bdf8]'
                        : 'bg-white/10 hover:bg-white/20 text-white/80 active:scale-95'
                    }`}
                  >
                    {isTestingAudio ? (
                      <>
                        <Square className="w-3 h-3 fill-current" />
                        <span>Stop Test</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3 h-3 fill-current" />
                        <span>Test Sound</span>
                      </>
                    )}
                  </button>
                </div>

                {deviceSuccessFeedback && (
                  <div className="p-2 rounded-lg bg-sky-500/10 border border-sky-400/20 text-[11px] text-sky-300 font-medium animate-fadeIn">
                    {deviceSuccessFeedback}
                  </div>
                )}

                <div className="text-[10px] text-white/35 space-y-0.5 font-mono pt-1">
                  <p>• Output switches immediately for Gemini Live, TTS speech, and voice previews.</p>
                  <p>• Disconnected devices automatically fall back to Default Windows Device.</p>
                  <p>• Windows OS system default audio device remains unchanged.</p>
                  <p>• Windows Narrator / SAPI speech is suppressed to guarantee device routing purity.</p>
                </div>
              </div>

              {/* Windows Volume Slider */}
              <div className="p-4 rounded-[22px] bg-white/[0.02] border border-white/[0.08] space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold uppercase tracking-wider text-white/80 flex items-center gap-2">
                    <Volume2 className="w-4 h-4 text-[#FF4E00]" />
                    <span>Master Audio Volume</span>
                  </label>
                  <span className="font-mono text-xs text-white/90">{systemVolume}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={systemVolume}
                  onChange={async (e) => {
                    const val = Number(e.target.value);
                    setSystemVolume(val);
                    try {
                      await fetch('/api/tools/execute', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ name: 'set_volume', args: { percent: val } }),
                      });
                      toastManager.success(`Volume set to ${val}%`, 'Audio Control');
                    } catch {
                      toastManager.error(`Failed to set volume to ${val}%`, 'Audio Control');
                    }
                  }}
                  className="w-full accent-[#FF4E00] bg-white/10 h-1.5 rounded-lg appearance-none cursor-pointer"
                />
              </div>

              {/* Windows Brightness Slider */}
              <div className="p-4 rounded-[22px] bg-white/[0.02] border border-white/[0.08] space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold uppercase tracking-wider text-white/80 flex items-center gap-2">
                    <Sun className="w-4 h-4 text-amber-400" />
                    <span>Display Brightness</span>
                  </label>
                  <span className="font-mono text-xs text-white/90">{systemBrightness}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={systemBrightness}
                  onChange={async (e) => {
                    const val = Number(e.target.value);
                    setSystemBrightness(val);
                    try {
                      await fetch('/api/tools/execute', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ name: 'set_brightness', args: { percent: val } }),
                      });
                      toastManager.success(`Brightness set to ${val}%`, 'Display Control');
                    } catch {
                      toastManager.error(`Failed to set brightness to ${val}%`, 'Display Control');
                    }
                  }}
                  className="w-full accent-amber-400 bg-white/10 h-1.5 rounded-lg appearance-none cursor-pointer"
                />
              </div>
            </div>
          )}

          {activeTab === 'api' && (
            <div className="space-y-5">
              {/* Current Real-time Status Card */}
              <div className="p-4 rounded-[22px] bg-white/[0.03] border border-white/[0.08] space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="relative flex items-center justify-center shrink-0">
                      <div
                        className={`w-3.5 h-3.5 rounded-full transition-all duration-300 ${
                          isTestingKey
                            ? 'bg-amber-400 shadow-[0_0_12px_#FBBF24] animate-pulse'
                            : apiKeyStatus.hasKey && (apiKeyStatus.status === 'connected' || testResult?.success)
                            ? 'bg-[#34C759] shadow-[0_0_12px_#34C759]'
                            : apiKeyStatus.status === 'invalid_key' || (testResult && !testResult.success)
                            ? 'bg-rose-500 shadow-[0_0_12px_#F43F5E] animate-pulse'
                            : apiKeyStatus.status === 'quota_exhausted'
                            ? 'bg-amber-500 shadow-[0_0_12px_#F59E0B]'
                            : 'bg-white/20'
                        }`}
                      />
                      {isTestingKey && (
                        <span className="absolute w-5 h-5 rounded-full bg-amber-400/30 animate-ping" />
                      )}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="text-xs font-semibold uppercase tracking-wider text-white">
                          {isTestingKey
                            ? 'Testing Connection...'
                            : apiKeyStatus.hasKey && (apiKeyStatus.status === 'connected' || testResult?.success)
                            ? 'Gemini API Connected'
                            : apiKeyStatus.status === 'invalid_key' || (testResult && !testResult.success)
                            ? 'Connection Failed'
                            : apiKeyStatus.status === 'quota_exhausted'
                            ? 'Rate Limit (429)'
                            : apiKeyStatus.hasKey
                            ? 'Key Configured'
                            : 'No Gemini API Key'}
                        </h4>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-mono uppercase tracking-wider flex items-center gap-1 border ${
                            isTestingKey
                              ? 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                              : apiKeyStatus.hasKey && (apiKeyStatus.status === 'connected' || testResult?.success)
                              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                              : apiKeyStatus.status === 'invalid_key' || (testResult && !testResult.success)
                              ? 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                              : apiKeyStatus.status === 'quota_exhausted'
                              ? 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                              : 'bg-white/5 border-white/10 text-white/40'
                          }`}
                        >
                          {isTestingKey ? (
                            <>
                              <Loader2 className="w-2.5 h-2.5 animate-spin" />
                              <span>Pinging</span>
                            </>
                          ) : apiKeyStatus.hasKey && (apiKeyStatus.status === 'connected' || testResult?.success) ? (
                            <>
                              <Check className="w-2.5 h-2.5 text-emerald-400" />
                              <span>Verified</span>
                            </>
                          ) : apiKeyStatus.status === 'invalid_key' || (testResult && !testResult.success) ? (
                            <>
                              <AlertCircle className="w-2.5 h-2.5 text-rose-400" />
                              <span>Invalid</span>
                            </>
                          ) : (
                            <span>Unconfigured</span>
                          )}
                        </span>
                      </div>

                      <p className="text-[11px] text-white/50 flex flex-wrap items-center gap-1.5 mt-0.5">
                        <span>
                          {apiKeyStatus.hasKey
                            ? apiKeyStatus.source === 'env'
                              ? 'Server Environment (Cloud Run)'
                              : 'Custom Session Key'
                            : 'Enter key below to enable voice, perception & tool pipelines'}
                        </span>
                        {(testResult?.latencyMs !== undefined || apiKeyStatus.lastValidation?.latencyMs !== undefined) && (
                          <span className="inline-flex items-center gap-0.5 text-amber-400/90 font-mono text-[10px]">
                            • <Zap className="w-2.5 h-2.5 inline" /> {testResult?.latencyMs ?? apiKeyStatus.lastValidation?.latencyMs}ms
                          </span>
                        )}
                        {(testResult?.testedModel || apiKeyStatus.lastValidation?.testedModel) && (
                          <span className="text-white/40 font-mono text-[10px]">
                            • {testResult?.testedModel || apiKeyStatus.lastValidation?.testedModel}
                          </span>
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {apiKeyStatus.maskedKey && (
                      <span className="px-2.5 py-1 rounded-full bg-white/5 border border-white/10 font-mono text-[11px] text-white/80 shrink-0">
                        {apiKeyStatus.maskedKey}
                      </span>
                    )}
                    <button
                      id="btn-quick-test-gemini-status"
                      onClick={() => handleTestApiKey()}
                      disabled={isTestingKey}
                      className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/[0.08] hover:bg-white/[0.15] border border-white/15 text-white/90 hover:text-white text-[11px] font-medium transition-all active:scale-95 disabled:opacity-40"
                      title="Run quick connection ping to Gemini API"
                    >
                      {isTestingKey ? (
                        <>
                          <Loader2 className="w-3 h-3 animate-spin text-amber-400" />
                          <span>Testing...</span>
                        </>
                      ) : (
                        <>
                          <RotateCw className="w-3 h-3 text-[#FF4E00]" />
                          <span>Test Connection</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {apiKeyStatus.source === 'custom' && (
                  <div className="pt-2 flex items-center justify-between border-t border-white/[0.06]">
                    <span className="text-[11px] text-white/40">Using custom session key override</span>
                    <button
                      id="btn-clear-custom-gemini-key"
                      onClick={handleClearApiKey}
                      className="px-3 py-1 rounded-full bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 text-[10px] font-semibold uppercase tracking-wider flex items-center gap-1.5 transition-colors"
                    >
                      <Trash2 className="w-3 h-3" />
                      Clear Custom Key
                    </button>
                  </div>
                )}
              </div>

              {/* Set Custom Key Section */}
              <div className="p-4 rounded-[22px] bg-white/[0.02] border border-white/[0.08] space-y-3">
                <label className="text-xs font-semibold uppercase tracking-wider text-white/80 flex items-center gap-2">
                  <Key className="w-4 h-4 text-[#FF4E00]" />
                  <span>Configure Gemini API Key</span>
                </label>
                <p className="text-[11px] text-white/50">
                  Enter your Google AI Studio Gemini API key to override environment credentials or run Ultron locally.
                </p>

                <div className="relative">
                  <input
                    id="input-gemini-api-key"
                    type={showKeyInput ? 'text' : 'password'}
                    value={customKeyInput}
                    onChange={(e) => setCustomKeyInput(e.target.value)}
                    placeholder={apiKeyStatus.maskedKey || 'AIzaSy...'}
                    className="w-full bg-black/40 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-white/20 font-mono focus:outline-none focus:border-[#FF4E00]/60 pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowKeyInput(!showKeyInput)}
                    className="absolute right-3 top-2.5 text-white/40 hover:text-white transition-colors"
                    title={showKeyInput ? 'Hide key' : 'Show key'}
                  >
                    {showKeyInput ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    id="btn-save-gemini-key"
                    onClick={handleSaveApiKey}
                    disabled={isSavingKey || !customKeyInput.trim()}
                    className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#FF4E00] to-[#FF8700] hover:opacity-90 disabled:opacity-40 text-white text-xs font-semibold uppercase tracking-wider flex items-center gap-2 transition-all shadow-[0_0_15px_rgba(255,78,0,0.3)]"
                  >
                    {isSavingKey ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                    Save & Validate
                  </button>

                  <button
                    id="btn-test-gemini-connection"
                    onClick={() => handleTestApiKey()}
                    disabled={isTestingKey}
                    className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white text-xs font-semibold uppercase tracking-wider flex items-center gap-2 transition-all disabled:opacity-40"
                    title="Validate current or inputted Gemini API key with a lightweight ping"
                  >
                    {isTestingKey ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-400" />
                        <span>Testing Connection...</span>
                      </>
                    ) : (
                      <>
                        <Activity className="w-3.5 h-3.5 text-[#FF4E00]" />
                        <span>Test Connection</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Test Result Feedback */}
              {testResult && (
                <div
                  className={`p-4 rounded-2xl border flex flex-col gap-2 text-xs transition-all ${
                    testResult.success
                      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
                      : 'bg-rose-500/10 border-rose-500/30 text-rose-200'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 font-semibold">
                      {testResult.success ? (
                        <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                      ) : (
                        <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                      )}
                      <span>
                        {testResult.success ? 'Gemini API Connection Validated' : 'Gemini API Validation Failed'}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 text-[10px] opacity-80 font-mono">
                      {testResult.latencyMs !== undefined && (
                        <span className="flex items-center gap-1 bg-black/30 px-2 py-0.5 rounded-full border border-white/10">
                          <Zap className="w-3 h-3 text-amber-400" />
                          <span>{testResult.latencyMs}ms</span>
                        </span>
                      )}
                      {testResult.timestamp && (
                        <span className="flex items-center gap-1 bg-black/30 px-2 py-0.5 rounded-full border border-white/10">
                          <Clock className="w-3 h-3 text-white/60" />
                          <span>{testResult.timestamp}</span>
                        </span>
                      )}
                    </div>
                  </div>

                  <p className="text-[11px] leading-relaxed opacity-90 pl-6">
                    {testResult.message}
                  </p>

                  {testResult.testedModel && (
                    <div className="pl-6 pt-1 text-[10px] opacity-75 font-mono">
                      Verified model endpoint: <span className="text-white/90 font-bold">{testResult.testedModel}</span>
                    </div>
                  )}
                </div>
              )}

              {/* API Info & Help Card */}
              <div className="p-4 rounded-[22px] bg-white/[0.02] border border-white/[0.06] space-y-2">
                <h5 className="text-[11px] font-semibold uppercase tracking-wider text-white/70">
                  About Gemini Live Model
                </h5>
                <p className="text-[11px] text-white/40 leading-relaxed">
                  Ultron operates with bidirectional streaming audio using <code className="text-[#FF4E00]/80">gemini-3.8-live</code> for instant real-time voice and <code className="text-[#FF4E00]/80">gemini-4-hydrogen</code> for ultra-fast Gemini 4 reasoning, chat, screen vision, and summaries.
                </p>
                <div className="pt-1">
                  <a
                    href="https://aistudio.google.com/app/apikey"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-[11px] text-[#FF4E00] hover:underline"
                  >
                    <span>Get a Gemini API Key on Google AI Studio</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
            </div>
          )}

          {/* WhatsApp Bot & Webhook Settings Tab */}
          {activeTab === 'whatsapp' && (
            <div className="space-y-6">
              {/* Status Header */}
              <div className="p-4 rounded-[22px] bg-gradient-to-r from-emerald-950/40 via-emerald-900/20 to-black/40 border border-emerald-500/20 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center shrink-0">
                    <MessageCircle className="w-5 h-5 text-emerald-400" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-white">WhatsApp Bot & Webhook Tasks</h4>
                    <p className="text-xs text-white/50">
                      Send messages or tasks on WhatsApp to run PC commands (Chrome, volume, tasks, Gemini queries)
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono font-medium ${
                      whatsappHasToken
                        ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                        : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                    }`}
                  >
                    <span
                      className={`w-2 h-2 rounded-full ${
                        whatsappHasToken ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
                      }`}
                    />
                    {whatsappHasToken ? 'Meta Token Connected' : 'Webhook Ready (Token Pending)'}
                  </span>
                </div>
              </div>

              {/* Step 1: Callback URL & Verify Token for Meta Developer Portal */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-white/90 flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-300 text-[11px] font-bold flex items-center justify-center">
                      1
                    </span>
                    <span>Callback URL & Verify Token (Enter these in Meta Developers):</span>
                  </label>
                </div>

                {/* Callback URL Box */}
                <div className="space-y-1.5">
                  <span className="text-[11px] text-white/50">Callback URL (Webhook Endpoint):</span>
                  <div className="flex items-center gap-2 bg-black/50 p-2.5 rounded-2xl border border-white/10 font-mono text-xs">
                    <input
                      type="text"
                      readOnly
                      value={
                        typeof window !== 'undefined'
                          ? `${window.location.origin}/api/whatsapp/webhook`
                          : '/api/whatsapp/webhook'
                      }
                      className="flex-1 bg-transparent text-emerald-300 outline-none select-all truncate"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const url = `${window.location.origin}/api/whatsapp/webhook`;
                        navigator.clipboard.writeText(url);
                        setCopiedWebhookUrl(true);
                        toastManager.info('Callback URL copied to clipboard!');
                        setTimeout(() => setCopiedWebhookUrl(false), 2500);
                      }}
                      className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-medium flex items-center gap-1.5 transition-all active:scale-95"
                    >
                      {copiedWebhookUrl ? (
                        <>
                          <CheckCheck className="w-3.5 h-3.5 text-emerald-400" />
                          <span className="text-emerald-300">Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy URL</span>
                        </>
                      )}
                    </button>
                  </div>
                  <p className="text-[10px] text-white/40">
                    Agar aap ngrok use kar rahe hain: <code className="text-emerald-400">https://xxxx.ngrok-free.app/api/whatsapp/webhook</code>
                  </p>
                </div>

                {/* Verify Token Box */}
                <div className="space-y-1.5 pt-2">
                  <span className="text-[11px] text-white/50">Verify Token (Meta verification handshake password):</span>
                  <div className="flex items-center gap-2 bg-black/50 p-2.5 rounded-2xl border border-white/10 font-mono text-xs">
                    <input
                      type="text"
                      value={whatsappVerifyToken}
                      onChange={(e) => setWhatsappVerifyToken(e.target.value)}
                      placeholder="e.g. myra_secret_token_123"
                      className="flex-1 bg-transparent text-white outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(whatsappVerifyToken);
                        setCopiedVerifyToken(true);
                        toastManager.info('Verify Token copied!');
                        setTimeout(() => setCopiedVerifyToken(false), 2500);
                      }}
                      className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-medium flex items-center gap-1.5 transition-all active:scale-95"
                    >
                      {copiedVerifyToken ? (
                        <>
                          <CheckCheck className="w-3.5 h-3.5 text-emerald-400" />
                          <span className="text-emerald-300">Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy Token</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>

              {/* Step 2: Meta Cloud API Credentials (Token & Phone ID) */}
              <div className="space-y-3 pt-2">
                <label className="text-xs font-semibold text-white/90 flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-300 text-[11px] font-bold flex items-center justify-center">
                    2
                  </span>
                  <span>WhatsApp Cloud API Credentials (To send replies & confirmations):</span>
                </label>

                {/* Phone Number ID */}
                <div className="space-y-1">
                  <span className="text-[11px] text-white/50">Phone Number ID:</span>
                  <input
                    type="text"
                    value={whatsappPhoneId}
                    onChange={(e) => setWhatsappPhoneId(e.target.value)}
                    placeholder="e.g. 109384729182374"
                    className="w-full bg-black/40 border border-white/10 rounded-2xl px-4 py-2.5 text-xs text-white placeholder-white/20 focus:border-emerald-500/50 outline-none font-mono"
                  />
                </div>

                {/* Meta Access Token */}
                <div className="space-y-1">
                  <span className="text-[11px] text-white/50">Permanent / Temporary Access Token:</span>
                  <input
                    type="password"
                    value={whatsappAccessToken}
                    onChange={(e) => setWhatsappAccessToken(e.target.value)}
                    placeholder={
                      whatsappHasToken
                        ? '•••••••••••••••••••••••••••• (Configured. Leave blank to keep existing)'
                        : 'Paste EAAG... Meta Access Token here'
                    }
                    className="w-full bg-black/40 border border-white/10 rounded-2xl px-4 py-2.5 text-xs text-white placeholder-white/20 focus:border-emerald-500/50 outline-none font-mono"
                  />
                </div>

                {/* Allowed Phone Numbers (Security) */}
                <div className="space-y-1">
                  <span className="text-[11px] text-white/50">
                    Authorized Phone Numbers (Optional, comma-separated e.g. 923001234567, 923123456789):
                  </span>
                  <input
                    type="text"
                    value={whatsappAllowedNumbers}
                    onChange={(e) => setWhatsappAllowedNumbers(e.target.value)}
                    placeholder="Empty allows all numbers, or enter specific numbers"
                    className="w-full bg-black/40 border border-white/10 rounded-2xl px-4 py-2.5 text-xs text-white placeholder-white/20 focus:border-emerald-500/50 outline-none font-mono"
                  />
                </div>

                {/* Save Button */}
                <div className="pt-2 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={handleSaveWhatsAppConfig}
                    disabled={isSavingWhatsapp}
                    className="px-5 py-2.5 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-semibold flex items-center gap-2 shadow-lg transition-all active:scale-95 disabled:opacity-50"
                  >
                    {isSavingWhatsapp ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Saving Configuration...</span>
                      </>
                    ) : (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Save WhatsApp Settings</span>
                      </>
                    )}
                  </button>

                  {whatsappSaveSuccess && (
                    <span className="text-xs text-emerald-400 flex items-center gap-1">
                      <Check className="w-3.5 h-3.5" />
                      Settings saved successfully!
                    </span>
                  )}
                </div>
              </div>

              {/* Step 3: Quick Test WhatsApp Message */}
              <div className="p-4 rounded-[22px] bg-white/[0.02] border border-white/[0.06] space-y-3">
                <label className="text-xs font-semibold text-white/90 flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-300 text-[11px] font-bold flex items-center justify-center">
                    3
                  </span>
                  <span>Test WhatsApp Message Delivery:</span>
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={testSendPhone}
                    onChange={(e) => setTestSendPhone(e.target.value)}
                    placeholder="Enter phone with country code e.g. 923001234567"
                    className="flex-1 bg-black/40 border border-white/10 rounded-2xl px-4 py-2 text-xs text-white placeholder-white/20 focus:border-emerald-500/50 outline-none font-mono"
                  />
                  <button
                    type="button"
                    onClick={handleSendTestWhatsApp}
                    disabled={isSendingTestWhatsapp || !whatsappHasToken}
                    className="px-4 py-2 rounded-2xl bg-white/10 hover:bg-white/20 text-white text-xs font-medium flex items-center gap-1.5 transition-all active:scale-95 disabled:opacity-40"
                  >
                    {isSendingTestWhatsapp ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Zap className="w-3.5 h-3.5 text-emerald-400" />
                    )}
                    <span>Send Test</span>
                  </button>
                </div>
                {testWhatsappResult && (
                  <p className="text-[11px] text-white/70 font-mono bg-black/30 p-2.5 rounded-xl border border-white/10">
                    {testWhatsappResult}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 rounded-[20px] bg-white/[0.02] border border-white/[0.06] flex items-center justify-between text-xs text-white/40 font-mono">
          <span className="flex items-center gap-2">
            {isTestingKey ? (
              <>
                <Loader2 className="w-4 h-4 text-amber-400 animate-spin" />
                <span className="text-amber-300">Testing Gemini API Handshake...</span>
              </>
            ) : apiKeyStatus.hasKey && (apiKeyStatus.status === 'connected' || testResult?.success) ? (
              <>
                <ShieldCheck className="w-4 h-4 text-[#34C759]" />
                <span className="text-white/80">Gemini Live Connection Active</span>
              </>
            ) : apiKeyStatus.status === 'invalid_key' || (testResult && !testResult.success) ? (
              <>
                <AlertCircle className="w-4 h-4 text-rose-400" />
                <span className="text-rose-300">Gemini Connection Failed</span>
              </>
            ) : (
              <>
                <ShieldCheck className="w-4 h-4 text-white/40" />
                <span>Gemini API Key Required</span>
              </>
            )}
          </span>
          <span className="text-white/80 font-bold uppercase">Voice: {config.voiceName}</span>
        </div>
      </div>
    </div>
  );
};


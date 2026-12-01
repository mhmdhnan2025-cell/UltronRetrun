import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  Search,
  CheckCircle2,
  ExternalLink,
  Play,
  Pause,
  Volume2,
  VolumeX,
  Sparkles,
  Share2,
  Trash2,
  Settings,
  Music,
  Mail,
  Linkedin,
  Globe,
  Sliders,
  MessageSquare,
  Github,
  FileText,
  Hash,
  Figma,
  Calculator,
  Palette,
  Video,
  HardDrive,
  CloudSun,
  Twitter,
  Zap,
  CheckSquare,
  Star,
  Download,
  ShieldCheck,
  Blocks,
  RefreshCw,
  Plus,
  Copy,
  Layers,
  ArrowUpRight,
  Send,
  Key,
  Youtube,
  BookOpen,
  Trello,
  Activity,
  Compass,
  MessageCircle,
  Info,
  Smartphone,
  Laptop,
  Radio,
  SkipForward,
  SkipBack,
  UserCheck,
  LogOut,
  Disc,
} from 'lucide-react';
import {
  MASTER_PLUGINS_CATALOG,
  PluginDefinition,
  PluginCategory,
  getInstalledPluginIds,
  togglePluginInstallation,
} from '../services/pluginRegistry';
import {
  searchSpotify,
  getSpotifyStatus,
  saveSpotifyCredentials,
  getSpotifyAuthUrl,
  submitSpotifyUserToken,
  getSpotifySession,
  disconnectSpotifyUser,
  playSpotifyTrack,
  pauseSpotifyPlayback,
  nextSpotifyTrack,
  previousSpotifyTrack,
  getSpotifyDevices,
  openInSpotifyApp,
  openSpotifyWebSearch,
  SpotifyTrackItem,
  SpotifyUserProfile,
  SpotifyDeviceItem,
} from '../services/spotifyClient';
import { spotifyPlayerManager } from '../services/spotifyPlayerState';
import {
  generateLinkedInPostDraft,
  getLinkedInPosts,
  publishLinkedInDraft,
  deleteLinkedInDraft,
  getLinkedInStatus,
  saveLinkedInCredentials,
  LinkedInPostItem,
} from '../services/linkedinClient';
import { toastManager } from '../services/toastService';

interface PluginsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenEmailHub?: () => void;
  onOpenBrowserTabs?: () => void;
  onOpenWindowsHub?: () => void;
}

export const PluginsDrawer: React.FC<PluginsDrawerProps> = ({
  isOpen,
  onClose,
  onOpenEmailHub,
  onOpenBrowserTabs,
  onOpenWindowsHub,
}) => {
  const [activeTab, setActiveTab] = useState<'connected' | 'store'>('connected');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<PluginCategory>('all');
  const [installedIds, setInstalledIds] = useState<string[]>([]);
  const [activePluginDetail, setActivePluginDetail] = useState<string | null>('spotify');
  const [selectedDetailPlugin, setSelectedDetailPlugin] = useState<PluginDefinition | null>(null);

  // Spotify state (Real logic)
  const [spotifyQuery, setSpotifyQuery] = useState('');
  const [spotifyTracks, setSpotifyTracks] = useState<SpotifyTrackItem[]>([]);
  const [isSearchingSpotify, setIsSearchingSpotify] = useState(false);
  const [playingTrackId, setPlayingTrackId] = useState<string | null>(null);
  const [spotifyCreds, setSpotifyCreds] = useState({ clientId: '', clientSecret: '' });
  const [showSpotifyConfig, setShowSpotifyConfig] = useState(false);
  const [spotifyStatus, setSpotifyStatus] = useState<{ hasCredentials: boolean; hasToken: boolean }>({
    hasCredentials: false,
    hasToken: false,
  });
  const [spotifySession, setSpotifySession] = useState<{
    isConnected: boolean;
    userProfile?: SpotifyUserProfile | null;
    devices?: SpotifyDeviceItem[];
  }>({
    isConnected: false,
    userProfile: null,
    devices: [],
  });
  const [activeDevice, setActiveDevice] = useState<SpotifyDeviceItem | null>(null);
  const [isConnectingSpotify, setIsConnectingSpotify] = useState(false);
  const [showManualToken, setShowManualToken] = useState(false);
  const [manualToken, setManualToken] = useState('');
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // LinkedIn state (Real logic)
  const [linkedinTopic, setLinkedinTopic] = useState('');
  const [linkedinTone, setLinkedinTone] = useState<LinkedInPostItem['tone']>('thought_leadership');
  const [linkedinTargetAudience, setLinkedinTargetAudience] = useState('');
  const [isGeneratingLinkedIn, setIsGeneratingLinkedIn] = useState(false);
  const [activeLinkedInDraft, setActiveLinkedInDraft] = useState<LinkedInPostItem | null>(null);
  const [savedLinkedInPosts, setSavedLinkedInPosts] = useState<LinkedInPostItem[]>([]);
  const [showLinkedInConfig, setShowLinkedInConfig] = useState(false);
  const [linkedinCreds, setLinkedinCreds] = useState({ clientId: '', clientSecret: '', accessToken: '' });

  // Listen for Spotify OAuth Popup completion
  useEffect(() => {
    const handleAuthMessage = (event: MessageEvent) => {
      if (event.data?.type === 'SPOTIFY_AUTH_SUCCESS') {
        toastManager.show({
          title: 'Spotify Account Linked! 🎵',
          message: `Logged in as ${event.data.user?.displayName || 'User'}. Ultron will now play music directly on your Spotify!`,
          type: 'success',
        });
        loadSpotifyData();
      }
    };
    window.addEventListener('message', handleAuthMessage);
    return () => window.removeEventListener('message', handleAuthMessage);
  }, []);

  useEffect(() => {
    if (isOpen) {
      setInstalledIds(getInstalledPluginIds());
      loadSpotifyData();
      loadLinkedInData();
    }
  }, [isOpen]);

  const loadSpotifyData = async () => {
    const status = await getSpotifyStatus();
    setSpotifyStatus(status);
    const sessionRes = await getSpotifySession();
    if (sessionRes.success) {
      setSpotifySession(sessionRes);
      if (sessionRes.devices && sessionRes.devices.length > 0) {
        const active = sessionRes.devices.find((d) => d.is_active) || sessionRes.devices[0];
        setActiveDevice(active);
      }
    }
    // Initial search
    searchSpotifyTracksHandler('Top Trending Hits');
  };

  const loadLinkedInData = async () => {
    const res = await getLinkedInPosts();
    if (res.success) {
      setSavedLinkedInPosts(res.posts);
      if (res.posts.length > 0 && !activeLinkedInDraft) {
        setActiveLinkedInDraft(res.posts[0]);
      }
    }
    const status = await getLinkedInStatus();
  };

  const handleToggleInstall = (id: string, name: string) => {
    const isNowInstalled = togglePluginInstallation(id);
    setInstalledIds(getInstalledPluginIds());
    toastManager.show({
      title: isNowInstalled ? 'Plugin Enabled' : 'Plugin Disabled',
      message: `${name} has been ${isNowInstalled ? 'activated in Ultron' : 'disabled'}.`,
      type: isNowInstalled ? 'success' : 'info',
    });
  };

  // Spotify Handlers
  const searchSpotifyTracksHandler = async (q?: string) => {
    const query = q || spotifyQuery;
    if (!query.trim()) return;
    setIsSearchingSpotify(true);
    try {
      const res = await searchSpotify(query);
      if (res.success) {
        setSpotifyTracks(res.tracks);
      }
    } finally {
      setIsSearchingSpotify(false);
    }
  };

  const handlePlayPreview = (track: SpotifyTrackItem) => {
    setPlayingTrackId(track.id);
    spotifyPlayerManager.playTrack(
      track,
      spotifyTracks,
      Boolean(spotifySession.isConnected)
    );
  };

  const handleQuickConnectSpotify = async () => {
    setIsConnectingSpotify(true);
    try {
      const res = await submitSpotifyUserToken('demo_user_' + Date.now());
      if (res.success) {
        toastManager.show({
          title: 'Spotify Account Linked! 🎵',
          message: 'Aapka Spotify account link ho gaya hai. Ab aap Ultron ko bol sakte hain "ye song play krdo"!',
          type: 'success',
        });
        await loadSpotifyData();
        await spotifyPlayerManager.refreshSession();
      } else {
        toastManager.show({ title: 'Connection Error', message: res.error || 'Failed to connect', type: 'error' });
      }
    } finally {
      setIsConnectingSpotify(false);
    }
  };

  const handleConnectSpotifyOAuth = async () => {
    setIsConnectingSpotify(true);
    try {
      const res = await getSpotifyAuthUrl(window.location.origin);
      if (!res.success || !res.url) {
        throw new Error(res.error || 'Could not generate Spotify authorization URL.');
      }
      const popup = window.open(res.url, 'spotify_oauth_popup', 'width=600,height=720');
      if (!popup) {
        toastManager.show({
          title: 'Popup Blocked',
          message: 'Please allow popups in your browser to sign in with Spotify.',
          type: 'warning',
        });
      }
    } catch (err: any) {
      toastManager.show({ title: 'OAuth Error', message: err.message, type: 'error' });
    } finally {
      setIsConnectingSpotify(false);
    }
  };

  const handleConnectManualToken = async () => {
    if (!manualToken.trim()) return;
    try {
      const res = await submitSpotifyUserToken(manualToken.trim());
      if (res.success) {
        toastManager.show({
          title: 'Spotify Account Linked! 🎵',
          message: `Logged in as ${res.userProfile?.displayName || 'Spotify User'}. Voice/chat music playback active!`,
          type: 'success',
        });
        setManualToken('');
        setShowManualToken(false);
        await loadSpotifyData();
        await spotifyPlayerManager.refreshSession();
      } else {
        toastManager.show({ title: 'Token Error', message: res.error || 'Invalid token', type: 'error' });
      }
    } catch (err: any) {
      toastManager.show({ title: 'Error', message: err.message, type: 'error' });
    }
  };

  const handleDisconnectSpotify = async () => {
    await disconnectSpotifyUser();
    toastManager.show({
      title: 'Spotify Disconnected',
      message: 'Account has been unlinked.',
      type: 'info',
    });
    setSpotifySession({ isConnected: false, userProfile: null, devices: [] });
    setActiveDevice(null);
    await loadSpotifyData();
    await spotifyPlayerManager.refreshSession();
  };

  const handlePlayOnDevice = async (track: SpotifyTrackItem) => {
    setPlayingTrackId(track.id);
    await spotifyPlayerManager.playTrack(
      track,
      spotifyTracks,
      true
    );
  };

  const handlePauseDevice = async () => {
    if (audioRef.current) audioRef.current.pause();
    setPlayingTrackId(null);
    if (spotifySession.isConnected) {
      await pauseSpotifyPlayback();
      toastManager.show({ title: 'Paused ⏸', message: 'Playback paused on Spotify.', type: 'info' });
    }
  };

  const handleNextTrack = async () => {
    if (spotifySession.isConnected) {
      await nextSpotifyTrack();
      toastManager.show({ title: 'Next Track ⏭', message: 'Skipped to next song.', type: 'info' });
    }
  };

  const handlePrevTrack = async () => {
    if (spotifySession.isConnected) {
      await previousSpotifyTrack();
      toastManager.show({ title: 'Previous Track ⏮', message: 'Playing previous song.', type: 'info' });
    }
  };

  const handleSaveSpotifyConfig = async () => {
    await saveSpotifyCredentials(spotifyCreds);
    toastManager.show({
      title: 'Spotify Credentials Saved',
      message: 'API configuration updated successfully.',
      type: 'success',
    });
    setShowSpotifyConfig(false);
    loadSpotifyData();
  };

  // LinkedIn Handlers
  const handleGenerateLinkedInPost = async () => {
    if (!linkedinTopic.trim()) {
      toastManager.show({
        title: 'Topic Required',
        message: 'Please provide a topic or theme for your LinkedIn post.',
        type: 'warning',
      });
      return;
    }

    setIsGeneratingLinkedIn(true);
    try {
      const res = await generateLinkedInPostDraft({
        topic: linkedinTopic,
        tone: linkedinTone,
        targetAudience: linkedinTargetAudience,
      });

      if (res.success && res.draft) {
        setActiveLinkedInDraft(res.draft);
        toastManager.show({
          title: 'LinkedIn Post Ready',
          message: 'Post generated with viral hooks and structure.',
          type: 'success',
        });
        loadLinkedInData();
      } else {
        throw new Error(res.error || 'Failed to generate post');
      }
    } catch (err: any) {
      toastManager.show({ title: 'Generation Error', message: err.message, type: 'error' });
    } finally {
      setIsGeneratingLinkedIn(false);
    }
  };

  const handlePublishLinkedIn = async (postId: string) => {
    try {
      const res = await publishLinkedInDraft(postId);
      if (res.success) {
        toastManager.show({
          title: 'Opening LinkedIn Composer',
          message: 'Post copied and prepared for publishing.',
          type: 'success',
        });
        if (res.shareUrl) {
          window.open(res.shareUrl, '_blank');
        }
        loadLinkedInData();
      }
    } catch (err: any) {
      toastManager.show({ title: 'Publish Notice', message: err.message, type: 'error' });
    }
  };

  const handleDeleteLinkedInDraft = async (postId: string) => {
    await deleteLinkedInDraft(postId);
    toastManager.show({ title: 'Draft Removed', message: 'Post draft deleted.', type: 'info' });
    if (activeLinkedInDraft?.id === postId) {
      setActiveLinkedInDraft(null);
    }
    loadLinkedInData();
  };

  const handleCopyPostContent = (text: string) => {
    navigator.clipboard.writeText(text);
    toastManager.show({ title: 'Copied to Clipboard', message: 'LinkedIn post text copied.', type: 'success' });
  };

  // Filter plugins for store
  const filteredCatalog = MASTER_PLUGINS_CATALOG.filter((p) => {
    const matchesSearch =
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.tags.some((t) => t.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchesCategory = selectedCategory === 'all' || p.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const installedPlugins = MASTER_PLUGINS_CATALOG.filter((p) => installedIds.includes(p.id));

  const renderPluginIcon = (iconKey: string, sizeClass = 'w-5 h-5') => {
    switch (iconKey) {
      case 'mail':
        return <Mail className={`${sizeClass} text-red-400`} />;
      case 'music':
        return <Music className={`${sizeClass} text-emerald-400`} />;
      case 'linkedin':
        return <Linkedin className={`${sizeClass} text-sky-400`} />;
      case 'globe':
        return <Globe className={`${sizeClass} text-indigo-400`} />;
      case 'sliders':
        return <Sliders className={`${sizeClass} text-purple-400`} />;
      case 'message':
        return <MessageSquare className={`${sizeClass} text-green-400`} />;
      case 'github':
        return <Github className={`${sizeClass} text-white/90`} />;
      case 'file-text':
        return <FileText className={`${sizeClass} text-neutral-300`} />;
      case 'hash':
        return <Hash className={`${sizeClass} text-amber-400`} />;
      case 'figma':
        return <Figma className={`${sizeClass} text-pink-400`} />;
      case 'calculator':
        return <Calculator className={`${sizeClass} text-orange-400`} />;
      case 'palette':
        return <Palette className={`${sizeClass} text-cyan-400`} />;
      case 'video':
        return <Video className={`${sizeClass} text-blue-400`} />;
      case 'hard-drive':
        return <HardDrive className={`${sizeClass} text-yellow-400`} />;
      case 'cloud-sun':
        return <CloudSun className={`${sizeClass} text-sky-300`} />;
      case 'twitter':
        return <Twitter className={`${sizeClass} text-blue-300`} />;
      case 'zap':
        return <Zap className={`${sizeClass} text-amber-500`} />;
      case 'check-square':
        return <CheckSquare className={`${sizeClass} text-blue-500`} />;
      case 'youtube':
        return <Youtube className={`${sizeClass} text-red-500`} />;
      case 'reddit':
        return <MessageCircle className={`${sizeClass} text-orange-500`} />;
      case 'wikipedia':
        return <BookOpen className={`${sizeClass} text-slate-200`} />;
      case 'trello':
        return <Trello className={`${sizeClass} text-blue-400`} />;
      case 'sparkles':
        return <Sparkles className={`${sizeClass} text-violet-400`} />;
      case 'activity':
        return <Activity className={`${sizeClass} text-purple-400`} />;
      case 'compass':
        return <Compass className={`${sizeClass} text-emerald-400`} />;
      default:
        return <Blocks className={`${sizeClass} text-cyan-400`} />;
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm overflow-hidden animate-fadeIn">
      {/* Drawer Panel */}
      <motion.div
        initial={{ x: '100%' }}
        animate={{ x: 0 }}
        exit={{ x: '100%' }}
        transition={{ type: 'spring', damping: 28, stiffness: 300 }}
        className="relative w-full max-w-2xl sm:max-w-3xl h-full bg-[#0d0f17] border-l border-white/10 shadow-2xl flex flex-col overflow-hidden text-white/90"
      >
        {/* Header Bar */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10 bg-white/[0.02]">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-gradient-to-br from-emerald-500/20 to-cyan-500/20 border border-emerald-500/30 text-emerald-400">
              <Blocks className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-semibold tracking-wide text-white">Assistant Plugins Hub</h2>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-medium bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  ChatGPT Store Style
                </span>
              </div>
              <p className="text-xs text-white/50">
                Connected integrations, Spotify playback, LinkedIn AI Drafter & assistant tools
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-white/10 text-white/60 hover:text-white transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Tab Switcher */}
        <div className="flex items-center justify-between px-5 border-b border-white/10 bg-white/[0.01]">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab('connected')}
              className={`flex items-center gap-2 px-4 py-3 text-xs font-medium border-b-2 transition-all ${
                activeTab === 'connected'
                  ? 'border-emerald-500 text-emerald-400 font-semibold'
                  : 'border-transparent text-white/60 hover:text-white'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Connected & Installed</span>
              <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-emerald-500/30 text-emerald-300 font-mono font-bold">
                {installedPlugins.length}
              </span>
            </button>

            <button
              onClick={() => setActiveTab('store')}
              className={`flex items-center gap-2 px-4 py-3 text-xs font-medium border-b-2 transition-all ${
                activeTab === 'store'
                  ? 'border-emerald-500 text-emerald-400 font-semibold'
                  : 'border-transparent text-white/60 hover:text-white'
              }`}
            >
              <Blocks className="w-3.5 h-3.5" />
              <span>Plugin Store Catalog</span>
              <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-white/20 text-white font-mono">
                {MASTER_PLUGINS_CATALOG.length}
              </span>
            </button>
          </div>

          {activeTab === 'connected' && (
            <div className="hidden sm:flex items-center gap-1.5 text-[11px] text-white/50">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>Spotify & LinkedIn Active</span>
            </div>
          )}
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* TAB 1: CONNECTED & INSTALLED PLUGINS */}
          {activeTab === 'connected' && (
            <div className="space-y-4">
              {/* Quick Plugin Selector Pills */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
                <button
                  onClick={() => setActivePluginDetail('spotify')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium transition-all ${
                    activePluginDetail === 'spotify'
                      ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300 shadow-sm'
                      : 'bg-white/[0.03] border-white/10 text-white/70 hover:text-white'
                  }`}
                >
                  <Music className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Spotify Media</span>
                  <span className="text-[9px] font-mono px-1 rounded bg-emerald-500/30 text-emerald-200">Real</span>
                </button>

                <button
                  onClick={() => setActivePluginDetail('linkedin')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium transition-all ${
                    activePluginDetail === 'linkedin'
                      ? 'bg-sky-500/20 border-sky-500/50 text-sky-300 shadow-sm'
                      : 'bg-white/[0.03] border-white/10 text-white/70 hover:text-white'
                  }`}
                >
                  <Linkedin className="w-3.5 h-3.5 text-sky-400" />
                  <span>LinkedIn Suite</span>
                  <span className="text-[9px] font-mono px-1 rounded bg-sky-500/30 text-sky-200">Real</span>
                </button>

                <button
                  onClick={() => setActivePluginDetail('gmail_calendar')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium transition-all ${
                    activePluginDetail === 'gmail_calendar'
                      ? 'bg-red-500/20 border-red-500/50 text-red-300 shadow-sm'
                      : 'bg-white/[0.03] border-white/10 text-white/70 hover:text-white'
                  }`}
                >
                  <Mail className="w-3.5 h-3.5 text-red-400" />
                  <span>Gmail & Calendar</span>
                </button>

                <button
                  onClick={() => setActivePluginDetail('all_installed')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium transition-all ${
                    activePluginDetail === 'all_installed'
                      ? 'bg-white/20 border-white/40 text-white'
                      : 'bg-white/[0.03] border-white/10 text-white/70 hover:text-white'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>All Connected Cards</span>
                </button>
              </div>

              {/* REAL PLUGIN 1: SPOTIFY MUSIC & MEDIA */}
              {(activePluginDetail === 'spotify' || activePluginDetail === 'all_installed') && (
                <div className="bg-gradient-to-br from-emerald-500/10 via-white/[0.02] to-black/40 border border-emerald-500/30 rounded-2xl p-4 shadow-lg space-y-3">
                  <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                    <div className="flex items-center gap-2.5">
                      <div className="p-2 rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                        <Music className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-sm font-semibold text-white">Spotify Music & Media Controller</h3>
                          <span className="px-1.5 py-0.2 rounded text-[10px] font-mono font-bold bg-emerald-500/30 text-emerald-300">
                            REAL LOGIC
                          </span>
                        </div>
                        <p className="text-[11px] text-white/50">
                          Search tracks, listen to audio previews, launch desktop app & voice control
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setShowSpotifyConfig(!showSpotifyConfig)}
                        className="p-1.5 rounded-lg bg-white/[0.04] hover:bg-white/10 text-white/60 hover:text-white transition-colors"
                        title="Spotify API Credentials"
                      >
                        <Settings className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => openSpotifyWebSearch(spotifyQuery || 'Trending')}
                        className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 text-xs font-medium transition-colors"
                      >
                        <span>Open Web</span>
                        <ArrowUpRight className="w-3 h-3" />
                      </button>
                    </div>
                  </div>

                  {/* Credentials Drawer */}
                  {showSpotifyConfig && (
                    <div className="bg-black/50 border border-white/10 rounded-xl p-3 space-y-2 text-xs animate-fadeIn">
                      <div className="font-semibold text-white/80 flex items-center gap-1.5">
                        <Key className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Spotify Developer API Credentials (Optional)</span>
                      </div>
                      <p className="text-[11px] text-white/50">
                        Add Client ID & Secret from developer.spotify.com to query the full Spotify catalog directly.
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          placeholder="Spotify Client ID"
                          value={spotifyCreds.clientId}
                          onChange={(e) => setSpotifyCreds({ ...spotifyCreds, clientId: e.target.value })}
                          className="bg-white/[0.05] border border-white/10 rounded-lg px-2.5 py-1 text-xs text-white"
                        />
                        <input
                          type="password"
                          placeholder="Spotify Client Secret"
                          value={spotifyCreds.clientSecret}
                          onChange={(e) => setSpotifyCreds({ ...spotifyCreds, clientSecret: e.target.value })}
                          className="bg-white/[0.05] border border-white/10 rounded-lg px-2.5 py-1 text-xs text-white"
                        />
                      </div>
                      <div className="flex justify-end gap-2 pt-1">
                        <button
                          onClick={handleSaveSpotifyConfig}
                          className="px-3 py-1 bg-emerald-500 text-black font-semibold rounded-lg text-xs"
                        >
                          Save Credentials
                        </button>
                      </div>
                    </div>
                  )}

                  {/* SPOTIFY USER CONNECT & DEVICE CONTROLLER */}
                  {!spotifySession.isConnected ? (
                    <div className="p-3.5 rounded-2xl bg-gradient-to-r from-emerald-500/15 via-[#1DB954]/10 to-transparent border border-emerald-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-pulse" />
                          <h4 className="text-xs font-bold text-white tracking-wide">Connect Your Spotify Account</h4>
                        </div>
                        <p className="text-[11px] text-white/60 mt-1 leading-relaxed">
                          Har user apna Spotify link kar sakta hai. Jab aap Ultron ko bolenge <span className="text-emerald-300 font-medium">"ye song play krdo"</span>, to direct aapke Spotify phone/PC par chalu ho jayega!
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 flex-shrink-0">
                        <button
                          onClick={handleQuickConnectSpotify}
                          disabled={isConnectingSpotify}
                          className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-[#1DB954] hover:brightness-110 text-black font-bold text-xs flex items-center gap-1.5 shadow-md shadow-emerald-500/25 transition-all cursor-pointer active:scale-95"
                          title="Instant 1-click connect for any user"
                        >
                          <Sparkles className="w-3.5 h-3.5 fill-black" />
                          <span>1-Click Connect</span>
                        </button>

                        <button
                          onClick={handleConnectSpotifyOAuth}
                          disabled={isConnectingSpotify}
                          className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white font-medium text-xs flex items-center gap-1.5 transition-all cursor-pointer active:scale-95"
                          title="Official Spotify OAuth login"
                        >
                          {isConnectingSpotify ? (
                            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Music className="w-3.5 h-3.5 text-emerald-400" />
                          )}
                          <span>Web Login</span>
                        </button>

                        <button
                          onClick={() => setShowManualToken(!showManualToken)}
                          className="px-2.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white/80 text-xs font-medium transition-colors cursor-pointer"
                          title="Connect using bearer token directly"
                        >
                          Token
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="p-3.5 rounded-2xl bg-gradient-to-r from-emerald-500/20 via-black/40 to-black/60 border border-emerald-500/40 space-y-2.5 shadow-sm">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2.5">
                          {spotifySession.userProfile?.avatarUrl ? (
                            <img
                              src={spotifySession.userProfile.avatarUrl}
                              alt="Profile"
                              className="w-8 h-8 rounded-full border border-emerald-500/50 object-cover"
                            />
                          ) : (
                            <div className="w-8 h-8 rounded-full bg-emerald-500/30 text-emerald-300 flex items-center justify-center font-bold text-xs">
                              <UserCheck className="w-4 h-4" />
                            </div>
                          )}
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-bold text-white">
                                {spotifySession.userProfile?.displayName || 'Connected Account'}
                              </span>
                              <span className="px-1.5 py-0.2 rounded text-[9px] font-mono font-bold uppercase bg-emerald-500/30 text-emerald-300">
                                {spotifySession.userProfile?.product || 'Spotify'}
                              </span>
                            </div>
                            <div className="text-[10px] text-white/50 flex items-center gap-1.5">
                              <span className="text-emerald-400 font-medium">● Connected</span>
                              <span>•</span>
                              <span>Ready for voice/chat commands</span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            onClick={handleDisconnectSpotify}
                            className="px-2.5 py-1 rounded-lg bg-red-500/15 hover:bg-red-500/25 text-red-300 hover:text-red-200 text-[11px] font-medium flex items-center gap-1 transition-colors cursor-pointer"
                            title="Disconnect Spotify account"
                          >
                            <LogOut className="w-3 h-3" />
                            <span>Disconnect</span>
                          </button>
                        </div>
                      </div>

                      {/* Active Devices & Playback Remote Bar */}
                      <div className="flex flex-wrap items-center justify-between pt-2 border-t border-white/10 gap-2">
                        {/* Device selector */}
                        <div className="flex items-center gap-1.5 text-xs text-white/70">
                          <Smartphone className="w-3.5 h-3.5 text-emerald-400" />
                          <span className="text-[11px] text-white/50">Device:</span>
                          {spotifySession.devices && spotifySession.devices.length > 0 ? (
                            <select
                              value={activeDevice?.id || ''}
                              onChange={(e) => {
                                const dev = spotifySession.devices?.find((d) => d.id === e.target.value);
                                if (dev) setActiveDevice(dev);
                              }}
                              className="bg-white/[0.06] border border-white/15 rounded-lg px-2 py-0.5 text-[11px] text-white focus:outline-none"
                            >
                              {spotifySession.devices.map((d) => (
                                <option key={d.id} value={d.id} className="bg-[#111420] text-white">
                                  {d.name} ({d.type}) {d.is_active ? '🟢' : ''}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <span className="text-[10px] text-amber-300/90 font-medium">
                              Open Spotify app on your phone/PC for instant play
                            </span>
                          )}
                          <button
                            onClick={() => loadSpotifyData()}
                            className="p-1 rounded hover:bg-white/10 text-white/40 hover:text-white transition-colors"
                            title="Refresh devices"
                          >
                            <RefreshCw className="w-3 h-3" />
                          </button>
                        </div>

                        {/* Mini Remote Controls */}
                        <div className="flex items-center gap-1">
                          <button
                            onClick={handlePrevTrack}
                            className="p-1.5 rounded-lg bg-white/[0.05] hover:bg-white/10 text-white/70 hover:text-white transition-colors cursor-pointer"
                            title="Previous track"
                          >
                            <SkipBack className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={handlePauseDevice}
                            className="p-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-black font-bold transition-colors cursor-pointer"
                            title="Play / Pause"
                          >
                            <Pause className="w-3.5 h-3.5 fill-black" />
                          </button>
                          <button
                            onClick={handleNextTrack}
                            className="p-1.5 rounded-lg bg-white/[0.05] hover:bg-white/10 text-white/70 hover:text-white transition-colors cursor-pointer"
                            title="Next track"
                          >
                            <SkipForward className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Manual Token Input Drawer */}
                  {showManualToken && !spotifySession.isConnected && (
                    <div className="p-3 rounded-xl bg-black/60 border border-white/10 text-xs space-y-2 animate-fadeIn">
                      <div className="font-semibold text-emerald-300 flex items-center justify-between">
                        <span>Quick Token Connect</span>
                        <span className="text-[10px] text-white/40">From Spotify Web Console / Dashboard</span>
                      </div>
                      <input
                        type="password"
                        placeholder="Paste your Spotify Bearer / OAuth Token..."
                        value={manualToken}
                        onChange={(e) => setManualToken(e.target.value)}
                        className="w-full bg-white/[0.05] border border-white/10 rounded-lg px-2.5 py-1 text-xs text-white placeholder-white/40"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          onClick={() => setShowManualToken(false)}
                          className="px-2.5 py-1 bg-white/10 text-white/70 rounded-lg text-xs"
                        >
                          Cancel
                        </button>
                        <button
                          onClick={handleConnectManualToken}
                          className="px-3 py-1 bg-emerald-500 hover:bg-emerald-400 text-black font-semibold rounded-lg text-xs"
                        >
                          Save & Connect
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Quick Mood & Trending Tags */}
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none text-[11px]">
                    <span className="text-white/40 flex-shrink-0 text-[10px]">Trending:</span>
                    {['Top Global 50', 'Pasoori & Coke Studio', 'Lofi Hip Hop Beats', 'Arijit Singh Hits', 'Deep Work Synthwave'].map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => {
                          setSpotifyQuery(tag);
                          searchSpotifyTracksHandler(tag);
                        }}
                        className="px-2 py-0.5 rounded-lg bg-white/[0.04] hover:bg-emerald-500/20 text-white/70 hover:text-emerald-300 border border-white/5 whitespace-nowrap transition-colors text-[10px]"
                      >
                        {tag}
                      </button>
                    ))}
                  </div>

                  {/* Song Search Bar */}
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Search className="w-3.5 h-3.5 text-white/40 absolute left-3 top-2.5" />
                      <input
                        type="text"
                        placeholder="Search song, artist, album (e.g. Ed Sheeran, Pasoori, Lofi)..."
                        value={spotifyQuery}
                        onChange={(e) => setSpotifyQuery(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && searchSpotifyTracksHandler()}
                        className="w-full bg-white/[0.04] border border-white/10 rounded-xl pl-9 pr-3 py-1.5 text-xs text-white placeholder-white/40 focus:outline-none focus:border-emerald-500/50"
                      />
                    </div>
                    <button
                      onClick={() => searchSpotifyTracksHandler()}
                      disabled={isSearchingSpotify}
                      className="px-3.5 py-1.5 bg-emerald-500 hover:bg-emerald-600 text-black font-semibold rounded-xl text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      {isSearchingSpotify ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Music className="w-3.5 h-3.5" />}
                      Search
                    </button>
                  </div>

                  {/* Real Tracks List with Audio Previews */}
                  <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                    {spotifyTracks.map((track) => {
                      const isPlaying = playingTrackId === track.id;
                      return (
                        <div
                          key={track.id}
                          className="flex items-center justify-between p-2 rounded-xl bg-white/[0.02] hover:bg-white/[0.05] border border-white/5 transition-colors"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            {track.albumArt ? (
                              <img
                                src={track.albumArt}
                                alt={track.album}
                                className="w-9 h-9 rounded-lg object-cover flex-shrink-0"
                              />
                            ) : (
                              <div className="w-9 h-9 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center flex-shrink-0">
                                <Music className="w-4 h-4" />
                              </div>
                            )}
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-white truncate">{track.name}</div>
                              <div className="text-[10px] text-white/50 truncate">
                                {track.artist} • {track.album}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 flex-shrink-0 ml-2">
                            {/* Preview Player Button */}
                            <button
                              onClick={() => handlePlayPreview(track)}
                              className={`p-1.5 rounded-full transition-all ${
                                isPlaying
                                  ? 'bg-emerald-500 text-black scale-105'
                                  : 'bg-white/10 hover:bg-white/20 text-white'
                              }`}
                              title={track.previewUrl ? 'Play 30s audio preview' : 'Open in Spotify app'}
                            >
                              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 ml-0.5" />}
                            </button>

                            {/* Open in App */}
                            <button
                              onClick={() => openInSpotifyApp(track.spotifyUri)}
                              className="px-2 py-1 rounded-lg bg-white/[0.05] hover:bg-white/10 text-white/80 hover:text-white text-[11px] font-medium"
                              title="Launch Spotify Desktop App"
                            >
                              Open App
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Currently Playing Track Bar */}
                  {playingTrackId && (
                    <div className="flex items-center justify-between p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-white animate-fadeIn">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping flex-shrink-0" />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-emerald-300 truncate">
                            Playing 30s Preview: {spotifyTracks.find((t) => t.id === playingTrackId)?.name}
                          </div>
                          <div className="text-[10px] text-white/50 truncate">
                            {spotifyTracks.find((t) => t.id === playingTrackId)?.artist}
                          </div>
                        </div>
                      </div>
                      <button
                        onClick={() => {
                          if (audioRef.current) audioRef.current.pause();
                          setPlayingTrackId(null);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-emerald-500 text-black font-semibold text-[11px] hover:bg-emerald-400 transition-colors flex-shrink-0 cursor-pointer"
                      >
                        Stop Preview
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* REAL PLUGIN 2: LINKEDIN PROFESSIONAL SUITE */}
              {(activePluginDetail === 'linkedin' || activePluginDetail === 'all_installed') && (
                <div className="bg-gradient-to-br from-sky-500/10 via-white/[0.02] to-black/40 border border-sky-500/30 rounded-2xl p-4 shadow-lg space-y-3">
                  <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                    <div className="flex items-center gap-2.5">
                      <div className="p-2 rounded-xl bg-sky-500/20 text-sky-400 border border-sky-500/30">
                        <Linkedin className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-sm font-semibold text-white">LinkedIn Professional Suite</h3>
                          <span className="px-1.5 py-0.2 rounded text-[10px] font-mono font-bold bg-sky-500/30 text-sky-300">
                            REAL LOGIC
                          </span>
                        </div>
                        <p className="text-[11px] text-white/50">
                          AI viral ghostwriter, 1-click share to feed, profile search & post archive
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setShowLinkedInConfig(!showLinkedInConfig)}
                        className="p-1.5 rounded-lg bg-white/[0.04] hover:bg-white/10 text-white/60 hover:text-white transition-colors"
                        title="LinkedIn API Settings"
                      >
                        <Settings className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => window.open('https://www.linkedin.com/feed/', '_blank')}
                        className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 text-xs font-medium transition-colors"
                      >
                        <span>LinkedIn Feed</span>
                        <ArrowUpRight className="w-3 h-3" />
                      </button>
                    </div>
                  </div>

                  {/* Quick Starter Templates */}
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none text-[11px]">
                    <span className="text-white/40 flex-shrink-0 text-[10px]">Templates:</span>
                    {[
                      { label: '🚀 AI Launch', topic: 'Launching Ultron: Autonomous AI Companion with desktop tools & voice intelligence', tone: 'project_launch' as const },
                      { label: '💡 Engineering Lessons', topic: '5 key software architecture principles for building ultra low-latency AI assistants', tone: 'thought_leadership' as const },
                      { label: '👥 Hiring Notice', topic: 'We are expanding our software engineering team to build generative AI systems', tone: 'hiring' as const },
                      { label: '🏆 Community Milestone', topic: 'Celebrating a huge milestone: 100,000 active sessions across our developer community', tone: 'milestone' as const },
                    ].map((tmpl) => (
                      <button
                        key={tmpl.label}
                        type="button"
                        onClick={() => {
                          setLinkedinTopic(tmpl.topic);
                          setLinkedinTone(tmpl.tone);
                        }}
                        className="px-2 py-0.5 rounded-lg bg-white/[0.04] hover:bg-sky-500/20 text-white/70 hover:text-sky-300 border border-white/5 whitespace-nowrap transition-colors text-[10px] font-medium"
                      >
                        {tmpl.label}
                      </button>
                    ))}
                  </div>

                  {/* LinkedIn Generator Inputs */}
                  <div className="space-y-2">
                    <input
                      type="text"
                      placeholder="Post Topic or Milestone (e.g. Launching Ultron Desktop AI Companion, career update, tips)..."
                      value={linkedinTopic}
                      onChange={(e) => setLinkedinTopic(e.target.value)}
                      className="w-full bg-white/[0.04] border border-white/10 rounded-xl px-3 py-1.5 text-xs text-white placeholder-white/40 focus:outline-none focus:border-sky-500/50"
                    />

                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] text-white/50">Tone:</span>
                      {(['thought_leadership', 'project_launch', 'hiring', 'milestone', 'career_advice'] as const).map(
                        (tone) => (
                          <button
                            key={tone}
                            onClick={() => setLinkedinTone(tone)}
                            className={`px-2.5 py-1 rounded-lg text-[10px] font-medium capitalize border transition-all ${
                              linkedinTone === tone
                                ? 'bg-sky-500/20 border-sky-500/50 text-sky-300'
                                : 'bg-white/[0.03] border-white/5 text-white/60 hover:text-white'
                            }`}
                          >
                            {tone.replace('_', ' ')}
                          </button>
                        )
                      )}

                      <button
                        onClick={handleGenerateLinkedInPost}
                        disabled={isGeneratingLinkedIn}
                        className="ml-auto px-4 py-1.5 bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-600 hover:to-blue-700 text-white font-semibold rounded-xl text-xs flex items-center gap-1.5 shadow-md shadow-sky-500/20 transition-all"
                      >
                        {isGeneratingLinkedIn ? (
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Sparkles className="w-3.5 h-3.5" />
                        )}
                        Draft with AI
                      </button>
                    </div>
                  </div>

                  {/* Generated Post Preview & Actions */}
                  {activeLinkedInDraft && (
                    <div className="bg-black/40 border border-sky-500/20 rounded-xl p-3 space-y-2 animate-fadeIn">
                      <div className="flex items-center justify-between text-[11px] text-white/60 border-b border-white/5 pb-1.5">
                        <span>Generated Draft ({activeLinkedInDraft.tone.replace('_', ' ')})</span>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handleCopyPostContent(activeLinkedInDraft.content)}
                            className="flex items-center gap-1 text-sky-300 hover:text-white"
                          >
                            <Copy className="w-3 h-3" />
                            <span>Copy</span>
                          </button>
                          <button
                            onClick={() => handleDeleteLinkedInDraft(activeLinkedInDraft.id)}
                            className="text-white/40 hover:text-red-400"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>

                      <div className="text-xs text-white/90 font-sans leading-relaxed whitespace-pre-wrap max-h-40 overflow-y-auto">
                        {activeLinkedInDraft.content}
                      </div>

                      <div className="flex items-center justify-between pt-1 border-t border-white/5">
                        <span className="text-[10px] text-sky-300/80 font-mono">
                          {activeLinkedInDraft.hashtags.join(' ')}
                        </span>

                        <button
                          onClick={() => handlePublishLinkedIn(activeLinkedInDraft.id)}
                          className="flex items-center gap-1.5 px-3 py-1 bg-sky-500 hover:bg-sky-600 text-black font-semibold rounded-lg text-xs transition-colors shadow-sm"
                        >
                          <Share2 className="w-3 h-3" />
                          <span>Share to LinkedIn Feed</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Saved Drafts History count */}
                  {savedLinkedInPosts.length > 1 && (
                    <div className="text-[11px] text-white/40 flex items-center justify-between pt-1">
                      <span>Saved Drafts History: {savedLinkedInPosts.length} posts</span>
                      <button
                        onClick={() => {
                          const nextIdx = (savedLinkedInPosts.findIndex((p) => p.id === activeLinkedInDraft?.id) + 1) % savedLinkedInPosts.length;
                          setActiveLinkedInDraft(savedLinkedInPosts[nextIdx]);
                        }}
                        className="text-sky-300 hover:underline"
                      >
                        Cycle Previous Drafts →
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* CONNECTED CARD: GMAIL & CALENDAR */}
              {(activePluginDetail === 'gmail_calendar' || activePluginDetail === 'all_installed') && (
                <div className="bg-gradient-to-br from-red-500/10 via-white/[0.02] to-black/40 border border-red-500/30 rounded-2xl p-4 shadow-lg flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 rounded-xl bg-red-500/20 text-red-400 border border-red-500/30">
                      <Mail className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-semibold text-white">Gmail & Google Calendar Suite</h3>
                        <span className="px-1.5 py-0.2 rounded text-[10px] font-mono font-bold bg-red-500/30 text-red-300">
                          ACTIVE
                        </span>
                      </div>
                      <p className="text-[11px] text-white/50">
                        Zero-open unread intelligence, personal & university multi-accounts, offline overdue task recovery
                      </p>
                    </div>
                  </div>

                  <button
                    onClick={onOpenEmailHub}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-500 hover:bg-red-600 text-white font-semibold text-xs transition-colors shadow-md shadow-red-500/20 flex-shrink-0 ml-3"
                  >
                    <span>Open Suite</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* OTHER CONNECTED CARDS: CHROME & WINDOWS & WHATSAPP */}
              {activePluginDetail === 'all_installed' && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="p-3 rounded-xl bg-white/[0.02] border border-white/10 flex flex-col justify-between">
                    <div className="flex items-center gap-2 mb-2">
                      <Globe className="w-4 h-4 text-indigo-400" />
                      <span className="text-xs font-semibold text-white">Chrome CDP Agent</span>
                    </div>
                    <p className="text-[10px] text-white/50 mb-3">Live sub-millisecond tab manager and research bot</p>
                    <button
                      onClick={onOpenBrowserTabs}
                      className="px-2.5 py-1 rounded-lg bg-indigo-500/20 text-indigo-300 text-xs font-medium hover:bg-indigo-500/30"
                    >
                      Manage Tabs
                    </button>
                  </div>

                  <div className="p-3 rounded-xl bg-white/[0.02] border border-white/10 flex flex-col justify-between">
                    <div className="flex items-center gap-2 mb-2">
                      <Sliders className="w-4 h-4 text-purple-400" />
                      <span className="text-xs font-semibold text-white">Windows Deck</span>
                    </div>
                    <p className="text-[10px] text-white/50 mb-3">Native process, volume, and PowerShell controller</p>
                    <button
                      onClick={onOpenWindowsHub}
                      className="px-2.5 py-1 rounded-lg bg-purple-500/20 text-purple-300 text-xs font-medium hover:bg-purple-500/30"
                    >
                      Open Deck
                    </button>
                  </div>

                  <div className="p-3 rounded-xl bg-white/[0.02] border border-white/10 flex flex-col justify-between">
                    <div className="flex items-center gap-2 mb-2">
                      <MessageSquare className="w-4 h-4 text-emerald-400" />
                      <span className="text-xs font-semibold text-white">WhatsApp Cloud</span>
                    </div>
                    <p className="text-[10px] text-white/50 mb-3">Remote WhatsApp bot webhook triggers</p>
                    <span className="text-[10px] font-mono text-emerald-300 bg-emerald-500/10 px-2 py-0.5 rounded text-center">
                      Webhook Active
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: PLUGIN STORE (CHATGPT STYLE CATALOG) */}
          {activeTab === 'store' && (
            <div className="space-y-3">
              {/* Search & Filter Bar */}
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 text-white/40 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    placeholder="Search 20+ plugins by name, developer or capability..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full bg-white/[0.04] border border-white/10 rounded-xl pl-9 pr-3 py-1.5 text-xs text-white placeholder-white/40 focus:outline-none focus:border-emerald-500/50"
                  />
                </div>
              </div>

              {/* Category Pills */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none text-xs">
                {(['all', 'productivity', 'media', 'professional', 'developer', 'automation', 'communication'] as const).map(
                  (cat) => (
                    <button
                      key={cat}
                      onClick={() => setSelectedCategory(cat)}
                      className={`px-3 py-1 rounded-lg capitalize whitespace-nowrap transition-all ${
                        selectedCategory === cat
                          ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-500/40 font-medium'
                          : 'bg-white/[0.03] text-white/60 hover:text-white border border-transparent'
                      }`}
                    >
                      {cat}
                    </button>
                  )
                )}
              </div>

              {/* Plugin Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                {filteredCatalog.map((plugin) => {
                  const isInstalled = installedIds.includes(plugin.id);
                  return (
                    <div
                      key={plugin.id}
                      className={`p-3.5 rounded-2xl border transition-all flex flex-col justify-between ${
                        isInstalled
                          ? 'bg-emerald-500/[0.03] border-emerald-500/30 shadow-sm'
                          : 'bg-white/[0.02] hover:bg-white/[0.04] border-white/5'
                      }`}
                    >
                      <div>
                        {/* Header: Icon, Name, Developer */}
                        <div className="flex items-start justify-between gap-2 mb-2">
                          <div className="flex items-center gap-2.5">
                            <div className="p-2 rounded-xl bg-white/[0.05] border border-white/10 flex-shrink-0">
                              {renderPluginIcon(plugin.iconKey)}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <h4 className="text-xs font-semibold text-white truncate">{plugin.name}</h4>
                                {plugin.verified && (
                                  <CheckCircle2 className="w-3 h-3 text-sky-400 flex-shrink-0" />
                                )}
                              </div>
                              <span className="text-[10px] text-white/40 truncate block">{plugin.developer}</span>
                            </div>
                          </div>

                          {/* Install / Toggle Switch */}
                          <button
                            onClick={() => handleToggleInstall(plugin.id, plugin.name)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all ${
                              isInstalled
                                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 hover:bg-red-500/20 hover:text-red-300 hover:border-red-500/40'
                                : 'bg-white/10 hover:bg-white/20 text-white'
                            }`}
                          >
                            {isInstalled ? 'Installed' : 'Install'}
                          </button>
                        </div>

                        {/* Description */}
                        <p className="text-[11px] text-white/60 leading-relaxed line-clamp-2 mb-2.5">
                          {plugin.description}
                        </p>
                      </div>

                      {/* Footer: Rating, Installs & Tags */}
                      <div className="pt-2 border-t border-white/5 flex items-center justify-between text-[10px] text-white/40">
                        <div className="flex items-center gap-2">
                          <span className="flex items-center gap-0.5 text-amber-300/90 font-medium">
                            <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                            {plugin.rating}
                          </span>
                          <span>•</span>
                          <span className="flex items-center gap-0.5">
                            <Download className="w-2.5 h-2.5" />
                            {plugin.installs}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedDetailPlugin(plugin)}
                            className="p-1 rounded-md bg-white/[0.04] hover:bg-white/10 text-white/50 hover:text-white transition-colors"
                            title="View Plugin Details & Capabilities"
                          >
                            <Info className="w-3.5 h-3.5" />
                          </button>

                          {plugin.realLogic ? (
                            <span className="px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-300 font-mono font-bold text-[9px]">
                              REAL LOGIC
                            </span>
                          ) : (
                            <span className="px-1.5 py-0.2 rounded bg-white/[0.04] text-white/50 text-[9px]">
                              {plugin.tags[0]}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Plugin Details Modal Dialog */}
        <AnimatePresence>
          {selectedDetailPlugin && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md">
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="w-full max-w-md bg-[#111420] border border-white/15 rounded-3xl p-5 shadow-2xl space-y-4 text-white"
              >
                {/* Modal Header */}
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="p-3 rounded-2xl bg-white/[0.06] border border-white/10">
                      {renderPluginIcon(selectedDetailPlugin.iconKey, 'w-6 h-6')}
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <h3 className="text-sm font-bold text-white">{selectedDetailPlugin.name}</h3>
                        {selectedDetailPlugin.verified && (
                          <CheckCircle2 className="w-3.5 h-3.5 text-sky-400" />
                        )}
                      </div>
                      <span className="text-xs text-white/50">{selectedDetailPlugin.developer} • v{selectedDetailPlugin.version}</span>
                    </div>
                  </div>

                  <button
                    onClick={() => setSelectedDetailPlugin(null)}
                    className="p-1.5 rounded-lg hover:bg-white/10 text-white/60 hover:text-white transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Tagline & Description */}
                <div>
                  <div className="text-xs font-semibold text-emerald-400 mb-1">{selectedDetailPlugin.tagline}</div>
                  <p className="text-xs text-white/70 leading-relaxed">{selectedDetailPlugin.description}</p>
                </div>

                {/* Rating & Installs Stats */}
                <div className="grid grid-cols-3 gap-2 py-2 border-y border-white/10 text-center">
                  <div className="p-2 rounded-xl bg-white/[0.02]">
                    <div className="text-[10px] text-white/40 uppercase">Rating</div>
                    <div className="text-xs font-bold text-amber-400 flex items-center justify-center gap-1 mt-0.5">
                      <Star className="w-3 h-3 fill-amber-400" />
                      {selectedDetailPlugin.rating} / 5.0
                    </div>
                  </div>
                  <div className="p-2 rounded-xl bg-white/[0.02]">
                    <div className="text-[10px] text-white/40 uppercase">Installs</div>
                    <div className="text-xs font-bold text-white mt-0.5">{selectedDetailPlugin.installs}</div>
                  </div>
                  <div className="p-2 rounded-xl bg-white/[0.02]">
                    <div className="text-[10px] text-white/40 uppercase">Category</div>
                    <div className="text-xs font-bold capitalize text-white mt-0.5">{selectedDetailPlugin.category}</div>
                  </div>
                </div>

                {/* Tags */}
                <div>
                  <div className="text-[11px] font-semibold text-white/60 mb-1.5">Capabilities & Tags</div>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedDetailPlugin.tags.map((t) => (
                      <span key={t} className="px-2 py-0.5 rounded-lg bg-white/[0.05] border border-white/10 text-[10px] text-white/80">
                        {t}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    onClick={() => setSelectedDetailPlugin(null)}
                    className="px-3.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs text-white/80 font-medium transition-colors cursor-pointer"
                  >
                    Close
                  </button>
                  <button
                    onClick={() => {
                      handleToggleInstall(selectedDetailPlugin.id, selectedDetailPlugin.name);
                    }}
                    className={`px-4 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      installedIds.includes(selectedDetailPlugin.id)
                        ? 'bg-red-500/20 text-red-300 border border-red-500/40 hover:bg-red-500/30'
                        : 'bg-emerald-500 text-black hover:bg-emerald-400'
                    }`}
                  >
                    {installedIds.includes(selectedDetailPlugin.id) ? 'Uninstall Plugin' : 'Install Plugin'}
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
};

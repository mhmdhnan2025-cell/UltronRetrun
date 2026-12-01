import React, { useState, useRef, useEffect } from 'react';
import {
  X,
  Sparkles,
  Wand2,
  Image as ImageIcon,
  Upload,
  Download,
  Copy,
  Check,
  RefreshCw,
  Sliders,
  Trash2,
  ExternalLink,
  MessageSquarePlus,
  Maximize2,
  ChevronRight,
  Info,
  Layers,
  Palette,
  Eye,
  FileImage,
} from 'lucide-react';
import { GeneratedImageItem } from '../types';
import { StorageService } from '../services/storageService';
import { playHapticTone } from '../services/clientTools';

interface ImageStudioModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSendImageToChat?: (image: GeneratedImageItem) => void;
  initialEditImage?: GeneratedImageItem | null;
}

const ASPECT_RATIOS = [
  { id: '1:1', label: '1:1 Square', icon: '■', desc: 'Avatar / Profile' },
  { id: '16:9', label: '16:9 Landscape', icon: '▬', desc: 'Hero / Wallpaper' },
  { id: '4:3', label: '4:3 Standard', icon: '▭', desc: 'Photo / Card' },
  { id: '9:16', label: '9:16 Portrait', icon: '▮', desc: 'Mobile / Story' },
  { id: '3:4', label: '3:4 Vertical', icon: '▯', desc: 'Portrait / Art' },
];

const STYLE_PRESETS = [
  { id: 'None', label: 'Natural / Default', icon: '✨' },
  { id: 'Photorealistic', label: 'Photorealistic', icon: '📷' },
  { id: 'Cyberpunk', label: 'Cyberpunk Neon', icon: '🌃' },
  { id: '3D Render', label: '3D Octane Render', icon: '🧊' },
  { id: 'Anime', label: 'Anime & Manga', icon: '🎨' },
  { id: 'Watercolor', label: 'Soft Watercolor', icon: '🖌️' },
  { id: 'Digital Art', label: 'Digital Concept Art', icon: '💻' },
  { id: 'Minimalist', label: 'Minimalist Clean', icon: '⚪' },
  { id: 'Sci-Fi', label: 'Sci-Fi Futuristic', icon: '🚀' },
  { id: 'Oil Painting', label: 'Classic Oil Canvas', icon: '🖼️' },
];

const INSPIRATION_PROMPTS = [
  'A futuristic AI companion with glowing biometric interfaces in a cozy rain-lit neon apartment',
  'A majestic snow leopard perched atop high Himalayan icy peaks during golden hour sunrise',
  'Cyberpunk Islamabad skyline with holographic advertisements and flying autonomous vehicles',
  'An ethereal glowing enchanted library with floating ancient books and gentle stardust',
  'A sleek titanium hypercar parked in an underground high-tech garage with ambient cyan lights',
  'A serene Japanese zen garden with pink cherry blossoms reflecting in a clear koi pond',
];

const QUICK_EDIT_PRESETS = [
  'Add futuristic glowing neon sunglasses and reflections',
  'Change the background to a dramatic sunset beach with orange and purple sky',
  'Transform into a classic soft watercolor painting style',
  'Add atmospheric cyberpunk rain, neon signs, and wet pavement reflections',
  'Add subtle holographic HUD elements and cyan sci-fi data rings',
  'Change the lighting to warm studio golden hour cinematic illumination',
];

export const ImageStudioModal: React.FC<ImageStudioModalProps> = ({
  isOpen,
  onClose,
  onSendImageToChat,
  initialEditImage,
}) => {
  const [activeTab, setActiveTab] = useState<'create' | 'edit' | 'gallery'>(
    initialEditImage ? 'edit' : 'create'
  );

  // Creation State
  const [createPrompt, setCreatePrompt] = useState('');
  const [aspectRatio, setAspectRatio] = useState('1:1');
  const [selectedStyle, setSelectedStyle] = useState('None');
  const [isGenerating, setIsGenerating] = useState(false);
  const [createdResult, setCreatedResult] = useState<GeneratedImageItem | null>(null);

  // Edit State
  const [editPrompt, setEditPrompt] = useState('');
  const [sourceImageBase64, setSourceImageBase64] = useState<string | null>(
    initialEditImage?.url || null
  );
  const [isEditing, setIsEditing] = useState(false);
  const [editResult, setEditResult] = useState<GeneratedImageItem | null>(null);
  const [editAspectRatio, setEditAspectRatio] = useState('1:1');

  // Gallery & Lightbox
  const [gallery, setGallery] = useState<GeneratedImageItem[]>([]);
  const [selectedLightbox, setSelectedLightbox] = useState<GeneratedImageItem | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      loadGallery();
      if (initialEditImage) {
        setSourceImageBase64(initialEditImage.url);
        setActiveTab('edit');
      }
    }
  }, [isOpen, initialEditImage]);

  const loadGallery = () => {
    const images = StorageService.getGeneratedImages();
    setGallery(images);
  };

  const handleGenerate = async () => {
    if (!createPrompt.trim() || isGenerating) return;

    setIsGenerating(true);
    setStatusMessage('Generating image with gemini-3.1-flash-image-preview...');
    playHapticTone(600, 0.1);

    try {
      const res = await fetch('/api/images/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: createPrompt.trim(),
          aspectRatio,
          style: selectedStyle !== 'None' ? selectedStyle : undefined,
        }),
      });

      const data = await res.json();

      if (!res.ok || !data.success || !data.imageUrl) {
        throw new Error(data.error || 'Failed to generate image');
      }

      const newImage: GeneratedImageItem = {
        id: 'img_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
        url: data.imageUrl,
        prompt: data.prompt || createPrompt.trim(),
        aspectRatio,
        style: selectedStyle,
        type: 'created',
        timestamp: Date.now(),
      };

      StorageService.saveGeneratedImage(newImage);
      setCreatedResult(newImage);
      loadGallery();
      setStatusMessage(
        data.quotaExceeded
          ? 'Rendered visual concept (Gemini Free-Tier quota notice)'
          : 'Image generated successfully!'
      );
      playHapticTone(800, 0.15);
    } catch (err: any) {
      console.error('[IMAGE_GEN_CLIENT_ERROR]', err);
      setStatusMessage(`Generation error: ${err?.message || 'Failed to generate'}`);
      playHapticTone(300, 0.2);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleEdit = async () => {
    if (!editPrompt.trim() || !sourceImageBase64 || isEditing) return;

    setIsEditing(true);
    setStatusMessage('Editing image with gemini-3.1-flash-image-preview...');
    playHapticTone(600, 0.1);

    try {
      const res = await fetch('/api/images/edit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: editPrompt.trim(),
          image: sourceImageBase64,
          aspectRatio: editAspectRatio,
        }),
      });

      const data = await res.json();

      if (!res.ok || !data.success || !data.imageUrl) {
        throw new Error(data.error || 'Failed to edit image');
      }

      const newImage: GeneratedImageItem = {
        id: 'img_edit_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
        url: data.imageUrl,
        prompt: data.prompt || editPrompt.trim(),
        aspectRatio: editAspectRatio,
        type: 'edited',
        sourceImageUrl: sourceImageBase64,
        timestamp: Date.now(),
      };

      StorageService.saveGeneratedImage(newImage);
      setEditResult(newImage);
      loadGallery();
      setStatusMessage(
        data.quotaExceeded
          ? 'Rendered visual edit (Gemini Free-Tier quota notice)'
          : 'Image edited successfully!'
      );
      playHapticTone(800, 0.15);
    } catch (err: any) {
      console.error('[IMAGE_EDIT_CLIENT_ERROR]', err);
      setStatusMessage(`Edit error: ${err?.message || 'Failed to edit'}`);
      playHapticTone(300, 0.2);
    } finally {
      setIsEditing(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setStatusMessage('Please select a valid image file (PNG, JPEG, WebP).');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setSourceImageBase64(reader.result as string);
      setStatusMessage('Source image uploaded. Enter editing instructions below.');
    };
    reader.readAsDataURL(file);
  };

  const handleDownload = (imageUrl: string, filename = 'ultron-artwork.png') => {
    const a = document.createElement('a');
    a.href = imageUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    playHapticTone(500, 0.08);
  };

  const handleCopy = async (imageUrl: string, id: string) => {
    try {
      await navigator.clipboard.writeText(imageUrl);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
      playHapticTone(600, 0.05);
    } catch {
      setStatusMessage('Could not copy to clipboard.');
    }
  };

  const handleSelectForEdit = (img: GeneratedImageItem) => {
    setSourceImageBase64(img.url);
    setEditAspectRatio(img.aspectRatio || '1:1');
    setActiveTab('edit');
    setStatusMessage(`Selected "${img.prompt.slice(0, 30)}..." for editing.`);
  };

  const handleDeleteImage = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    StorageService.deleteGeneratedImage(id);
    loadGallery();
    if (selectedLightbox?.id === id) {
      setSelectedLightbox(null);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      id="image-studio-backdrop"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-xl animate-in fade-in duration-200"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        id="image-studio-modal"
        className="relative w-full max-w-5xl h-[90vh] max-h-[850px] bg-[#0c131a]/95 border border-cyan-500/20 rounded-3xl shadow-[0_0_60px_rgba(6,182,212,0.15)] flex flex-col overflow-hidden text-white font-sans"
      >
        {/* Top Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 bg-white/[0.02]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-2xl bg-gradient-to-tr from-cyan-500 to-blue-600 flex items-center justify-center shadow-[0_0_15px_rgba(6,182,212,0.5)]">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-semibold tracking-wide text-white">
                  ULTRON Image Studio
                </h2>
                <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-300">
                  gemini-3.1-flash-image-preview
                </span>
              </div>
              <p className="text-xs text-white/50">
                Create new digital artwork or edit images using natural language prompts
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              id="btn-close-image-studio"
              onClick={onClose}
              className="p-2 rounded-full bg-white/5 hover:bg-white/15 text-white/70 hover:text-white transition-all"
              title="Close Image Studio"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-2 px-6 py-2.5 border-b border-white/10 bg-black/40">
          <button
            id="tab-image-create"
            onClick={() => setActiveTab('create')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-medium transition-all ${
              activeTab === 'create'
                ? 'bg-cyan-500 text-black font-semibold shadow-[0_0_15px_rgba(6,182,212,0.4)]'
                : 'text-white/60 hover:text-white hover:bg-white/5'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span>Create New</span>
          </button>

          <button
            id="tab-image-edit"
            onClick={() => setActiveTab('edit')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-medium transition-all ${
              activeTab === 'edit'
                ? 'bg-cyan-500 text-black font-semibold shadow-[0_0_15px_rgba(6,182,212,0.4)]'
                : 'text-white/60 hover:text-white hover:bg-white/5'
            }`}
          >
            <Wand2 className="w-4 h-4" />
            <span>Edit Image</span>
          </button>

          <button
            id="tab-image-gallery"
            onClick={() => {
              setActiveTab('gallery');
              loadGallery();
            }}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-medium transition-all ${
              activeTab === 'gallery'
                ? 'bg-cyan-500 text-black font-semibold shadow-[0_0_15px_rgba(6,182,212,0.4)]'
                : 'text-white/60 hover:text-white hover:bg-white/5'
            }`}
          >
            <ImageIcon className="w-4 h-4" />
            <span>Gallery</span>
            {gallery.length > 0 && (
              <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-white/20 text-white font-mono">
                {gallery.length}
              </span>
            )}
          </button>

          {statusMessage && (
            <div className="ml-auto text-xs font-mono text-cyan-300 truncate max-w-xs hidden md:block">
              {statusMessage}
            </div>
          )}
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          {/* TAB 1: CREATE NEW IMAGE */}
          {activeTab === 'create' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left Column: Controls */}
              <div className="lg:col-span-7 space-y-5">
                {/* Prompt Input */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold uppercase tracking-wider text-cyan-400 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" />
                      Text Prompt
                    </label>
                    <button
                      onClick={() => {
                        const random =
                          INSPIRATION_PROMPTS[
                            Math.floor(Math.random() * INSPIRATION_PROMPTS.length)
                          ];
                        setCreatePrompt(random);
                      }}
                      className="text-[11px] text-white/50 hover:text-cyan-300 transition-colors flex items-center gap-1"
                    >
                      <RefreshCw className="w-3 h-3" />
                      Surprise Me
                    </button>
                  </div>
                  <textarea
                    id="create-image-prompt-input"
                    rows={3}
                    value={createPrompt}
                    onChange={(e) => setCreatePrompt(e.target.value)}
                    placeholder="Describe what you want to create in rich, vibrant detail..."
                    className="w-full bg-white/[0.04] border border-white/10 focus:border-cyan-400/60 rounded-2xl p-3.5 text-sm text-white placeholder-white/30 outline-none transition-all resize-none shadow-inner"
                  />
                </div>

                {/* Quick Inspiration Chips */}
                <div className="space-y-1.5">
                  <span className="text-[11px] text-white/40 uppercase font-mono tracking-wider">
                    Inspiration Ideas
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {INSPIRATION_PROMPTS.slice(0, 3).map((prompt, idx) => (
                      <button
                        key={idx}
                        onClick={() => setCreatePrompt(prompt)}
                        className="text-left text-[11px] px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-white/70 hover:text-white border border-white/5 transition-all truncate max-w-full"
                      >
                        {prompt.slice(0, 50)}...
                      </button>
                    ))}
                  </div>
                </div>

                {/* Aspect Ratio Selector */}
                <div className="space-y-2">
                  <label className="text-xs font-semibold uppercase tracking-wider text-white/70 flex items-center gap-1.5">
                    <Sliders className="w-3.5 h-3.5" />
                    Aspect Ratio
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    {ASPECT_RATIOS.map((ratio) => (
                      <button
                        key={ratio.id}
                        type="button"
                        onClick={() => setAspectRatio(ratio.id)}
                        className={`p-2 rounded-xl text-xs font-medium border flex flex-col items-center gap-1 transition-all ${
                          aspectRatio === ratio.id
                            ? 'bg-cyan-500/20 border-cyan-400 text-cyan-300 shadow-[0_0_12px_rgba(6,182,212,0.2)]'
                            : 'bg-white/[0.03] border-white/10 text-white/60 hover:text-white hover:bg-white/5'
                        }`}
                      >
                        <span className="text-base leading-none">{ratio.icon}</span>
                        <span className="font-mono text-[11px]">{ratio.id}</span>
                        <span className="text-[9px] text-white/40 text-center truncate w-full">
                          {ratio.desc.split('/')[0]}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Style Selector */}
                <div className="space-y-2">
                  <label className="text-xs font-semibold uppercase tracking-wider text-white/70 flex items-center gap-1.5">
                    <Palette className="w-3.5 h-3.5" />
                    Artistic Style
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {STYLE_PRESETS.map((style) => (
                      <button
                        key={style.id}
                        type="button"
                        onClick={() => setSelectedStyle(style.id)}
                        className={`px-3 py-2 rounded-xl text-xs font-medium border flex items-center gap-2 transition-all ${
                          selectedStyle === style.id
                            ? 'bg-cyan-500/20 border-cyan-400 text-cyan-300 shadow-[0_0_12px_rgba(6,182,212,0.2)]'
                            : 'bg-white/[0.03] border-white/10 text-white/60 hover:text-white hover:bg-white/5'
                        }`}
                      >
                        <span>{style.icon}</span>
                        <span className="truncate">{style.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Generate Action Button */}
                <button
                  id="btn-execute-image-create"
                  disabled={!createPrompt.trim() || isGenerating}
                  onClick={handleGenerate}
                  className={`w-full py-3.5 px-6 rounded-2xl text-sm font-semibold tracking-wide uppercase transition-all flex items-center justify-center gap-2 ${
                    isGenerating || !createPrompt.trim()
                      ? 'bg-white/10 text-white/40 cursor-not-allowed border border-white/10'
                      : 'bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-black font-bold shadow-[0_0_25px_rgba(6,182,212,0.4)]'
                  }`}
                >
                  {isGenerating ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin text-cyan-300" />
                      <span>Synthesizing Image...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>Generate Image</span>
                    </>
                  )}
                </button>
              </div>

              {/* Right Column: Preview Stage */}
              <div className="lg:col-span-5 flex flex-col items-center">
                <div className="w-full aspect-square max-w-sm rounded-3xl bg-black/60 border border-white/10 flex flex-col items-center justify-center p-3 relative overflow-hidden group shadow-2xl">
                  {createdResult ? (
                    <>
                      <img
                        src={createdResult.url}
                        alt={createdResult.prompt}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-contain rounded-2xl transition-transform duration-300 group-hover:scale-[1.02]"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity p-4 flex flex-col justify-end">
                        <p className="text-xs text-white/90 line-clamp-2 mb-3">
                          {createdResult.prompt}
                        </p>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handleDownload(createdResult.url)}
                            className="p-2 rounded-xl bg-white/20 hover:bg-white/40 text-white transition-all backdrop-blur-md"
                            title="Download Image"
                          >
                            <Download className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleCopy(createdResult.url, createdResult.id)}
                            className="p-2 rounded-xl bg-white/20 hover:bg-white/40 text-white transition-all backdrop-blur-md"
                            title="Copy Image URL"
                          >
                            {copiedId === createdResult.id ? (
                              <Check className="w-4 h-4 text-emerald-400" />
                            ) : (
                              <Copy className="w-4 h-4" />
                            )}
                          </button>
                          <button
                            onClick={() => handleSelectForEdit(createdResult)}
                            className="px-3 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-black font-semibold text-xs flex items-center gap-1.5 transition-all"
                            title="Edit this image"
                          >
                            <Wand2 className="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </button>
                          {onSendImageToChat && (
                            <button
                              onClick={() => {
                                onSendImageToChat(createdResult);
                                onClose();
                              }}
                              className="p-2 rounded-xl bg-white/20 hover:bg-white/40 text-white transition-all backdrop-blur-md ml-auto"
                              title="Send to Active Chat"
                            >
                              <MessageSquarePlus className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    </>
                  ) : isGenerating ? (
                    <div className="flex flex-col items-center gap-3 p-6 text-center">
                      <div className="relative w-16 h-16">
                        <div className="absolute inset-0 rounded-full border-2 border-cyan-500/20 animate-ping" />
                        <div className="w-16 h-16 rounded-full border-2 border-cyan-400 border-t-transparent animate-spin flex items-center justify-center">
                          <Sparkles className="w-6 h-6 text-cyan-400 animate-pulse" />
                        </div>
                      </div>
                      <p className="text-sm font-medium text-cyan-200">
                        Generating visual artwork...
                      </p>
                      <span className="text-[11px] text-white/40 font-mono">
                        ULTRON Gemini Vision Studio
                      </span>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-2 p-6 text-center text-white/30">
                      <FileImage className="w-12 h-12 stroke-[1.2]" />
                      <p className="text-xs">Generated artwork will appear here</p>
                      <span className="text-[10px] font-mono text-white/20">
                        Ready for synthesis
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: EDIT EXISTING IMAGE */}
          {activeTab === 'edit' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left Column: Upload & Instructions */}
              <div className="lg:col-span-6 space-y-5">
                {/* Source Image Selector */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold uppercase tracking-wider text-cyan-400 flex items-center gap-1.5">
                      <Upload className="w-3.5 h-3.5" />
                      Source Image
                    </label>
                    {gallery.length > 0 && (
                      <button
                        onClick={() => {
                          if (gallery.length > 0) {
                            setSourceImageBase64(gallery[0].url);
                          }
                        }}
                        className="text-[11px] text-white/50 hover:text-cyan-300 transition-colors"
                      >
                        Use Last Generated
                      </button>
                    )}
                  </div>

                  <input
                    type="file"
                    ref={fileInputRef}
                    accept="image/*"
                    onChange={handleFileUpload}
                    className="hidden"
                  />

                  {sourceImageBase64 ? (
                    <div className="relative w-full h-44 rounded-2xl bg-black/60 border border-cyan-500/30 overflow-hidden flex items-center justify-center group">
                      <img
                        src={sourceImageBase64}
                        alt="Source to edit"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-contain"
                      />
                      <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                        <button
                          onClick={() => fileInputRef.current?.click()}
                          className="px-3 py-1.5 rounded-xl bg-white/20 hover:bg-white/30 text-white text-xs font-medium backdrop-blur-md"
                        >
                          Replace Image
                        </button>
                        <button
                          onClick={() => setSourceImageBase64(null)}
                          className="p-1.5 rounded-xl bg-red-500/20 hover:bg-red-500/40 text-red-300 text-xs backdrop-blur-md"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full h-44 rounded-2xl border-2 border-dashed border-white/20 hover:border-cyan-400/60 bg-white/[0.02] hover:bg-white/[0.04] transition-all cursor-pointer flex flex-col items-center justify-center p-4 text-center gap-2 group"
                    >
                      <div className="w-10 h-10 rounded-full bg-white/5 group-hover:bg-cyan-500/20 flex items-center justify-center transition-colors">
                        <Upload className="w-5 h-5 text-white/60 group-hover:text-cyan-400" />
                      </div>
                      <p className="text-xs font-medium text-white/80">
                        Click to upload an image or drag & drop here
                      </p>
                      <span className="text-[10px] text-white/40 font-mono">
                        PNG, JPG, WebP supported
                      </span>
                    </div>
                  )}
                </div>

                {/* Edit Instructions */}
                <div className="space-y-2">
                  <label className="text-xs font-semibold uppercase tracking-wider text-cyan-400 flex items-center gap-1.5">
                    <Wand2 className="w-3.5 h-3.5" />
                    Modification Prompt
                  </label>
                  <textarea
                    id="edit-image-prompt-input"
                    rows={3}
                    value={editPrompt}
                    onChange={(e) => setEditPrompt(e.target.value)}
                    placeholder="E.g., 'Add glowing neon glasses', 'Change the background to a sunset beach', 'Turn into an anime sketch'..."
                    className="w-full bg-white/[0.04] border border-white/10 focus:border-cyan-400/60 rounded-2xl p-3.5 text-sm text-white placeholder-white/30 outline-none transition-all resize-none shadow-inner"
                  />
                </div>

                {/* Quick Edit Presets */}
                <div className="space-y-1.5">
                  <span className="text-[11px] text-white/40 uppercase font-mono tracking-wider">
                    Quick Modifications
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_EDIT_PRESETS.map((preset, idx) => (
                      <button
                        key={idx}
                        onClick={() => setEditPrompt(preset)}
                        className="text-left text-[11px] px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-white/70 hover:text-white border border-white/5 transition-all truncate max-w-full"
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Edit Button */}
                <button
                  id="btn-execute-image-edit"
                  disabled={!editPrompt.trim() || !sourceImageBase64 || isEditing}
                  onClick={handleEdit}
                  className={`w-full py-3.5 px-6 rounded-2xl text-sm font-semibold tracking-wide uppercase transition-all flex items-center justify-center gap-2 ${
                    isEditing || !editPrompt.trim() || !sourceImageBase64
                      ? 'bg-white/10 text-white/40 cursor-not-allowed border border-white/10'
                      : 'bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-black font-bold shadow-[0_0_25px_rgba(6,182,212,0.4)]'
                  }`}
                >
                  {isEditing ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin text-cyan-300" />
                      <span>Editing with Gemini Vision...</span>
                    </>
                  ) : (
                    <>
                      <Wand2 className="w-4 h-4" />
                      <span>Apply Edit Instruction</span>
                    </>
                  )}
                </button>
              </div>

              {/* Right Column: Comparison / Result Preview */}
              <div className="lg:col-span-6 flex flex-col items-center">
                <div className="w-full aspect-square max-w-md rounded-3xl bg-black/60 border border-white/10 flex flex-col items-center justify-center p-3 relative overflow-hidden group shadow-2xl">
                  {editResult ? (
                    <>
                      <img
                        src={editResult.url}
                        alt={editResult.prompt}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-contain rounded-2xl"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity p-4 flex flex-col justify-end">
                        <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-300 w-max mb-1">
                          Edited Result
                        </span>
                        <p className="text-xs text-white/90 line-clamp-2 mb-3">
                          {editResult.prompt}
                        </p>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handleDownload(editResult.url, 'ultron-edited-artwork.png')}
                            className="p-2 rounded-xl bg-white/20 hover:bg-white/40 text-white transition-all backdrop-blur-md"
                            title="Download Image"
                          >
                            <Download className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleCopy(editResult.url, editResult.id)}
                            className="p-2 rounded-xl bg-white/20 hover:bg-white/40 text-white transition-all backdrop-blur-md"
                            title="Copy Image URL"
                          >
                            {copiedId === editResult.id ? (
                              <Check className="w-4 h-4 text-emerald-400" />
                            ) : (
                              <Copy className="w-4 h-4" />
                            )}
                          </button>
                          {onSendImageToChat && (
                            <button
                              onClick={() => {
                                onSendImageToChat(editResult);
                                onClose();
                              }}
                              className="px-3 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-black font-semibold text-xs flex items-center gap-1.5 transition-all ml-auto"
                            >
                              <MessageSquarePlus className="w-3.5 h-3.5" />
                              <span>Send to Chat</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </>
                  ) : isEditing ? (
                    <div className="flex flex-col items-center gap-3 p-6 text-center">
                      <div className="relative w-16 h-16">
                        <div className="absolute inset-0 rounded-full border-2 border-cyan-500/20 animate-ping" />
                        <div className="w-16 h-16 rounded-full border-2 border-cyan-400 border-t-transparent animate-spin flex items-center justify-center">
                          <Wand2 className="w-6 h-6 text-cyan-400 animate-pulse" />
                        </div>
                      </div>
                      <p className="text-sm font-medium text-cyan-200">
                        Transforming image...
                      </p>
                      <span className="text-[11px] text-white/40 font-mono">
                        gemini-3.1-flash-image-preview
                      </span>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-2 p-6 text-center text-white/30">
                      <Wand2 className="w-12 h-12 stroke-[1.2]" />
                      <p className="text-xs">Edited output preview will appear here</p>
                      <span className="text-[10px] font-mono text-white/20">
                        Upload image & apply prompt
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: GALLERY */}
          {activeTab === 'gallery' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-white/60 font-mono">
                  Saved Creations & Edits ({gallery.length})
                </span>
                {gallery.length > 0 && (
                  <button
                    onClick={() => {
                      if (window.confirm('Clear all saved images from local gallery?')) {
                        StorageService.clearGeneratedImages();
                        loadGallery();
                      }
                    }}
                    className="text-[11px] text-red-400/80 hover:text-red-300 transition-colors flex items-center gap-1"
                  >
                    <Trash2 className="w-3 h-3" />
                    Clear Gallery
                  </button>
                )}
              </div>

              {gallery.length === 0 ? (
                <div className="w-full py-16 flex flex-col items-center justify-center gap-3 text-center text-white/40">
                  <ImageIcon className="w-12 h-12 stroke-[1.2]" />
                  <p className="text-sm">No generated images yet</p>
                  <button
                    onClick={() => setActiveTab('create')}
                    className="px-4 py-2 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 text-xs font-medium border border-cyan-500/30 transition-all"
                  >
                    Create Your First Image
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                  {gallery.map((img) => (
                    <div
                      key={img.id}
                      onClick={() => setSelectedLightbox(img)}
                      className="group relative aspect-square rounded-2xl bg-black/60 border border-white/10 hover:border-cyan-400/60 overflow-hidden cursor-pointer transition-all shadow-lg hover:shadow-[0_0_20px_rgba(6,182,212,0.2)]"
                    >
                      <img
                        src={img.url}
                        alt={img.prompt}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />

                      {/* Top Badge */}
                      <div className="absolute top-2 left-2 flex items-center gap-1">
                        <span
                          className={`text-[9px] font-mono uppercase px-1.5 py-0.5 rounded-full backdrop-blur-md ${
                            img.type === 'edited'
                              ? 'bg-purple-500/30 text-purple-200 border border-purple-400/40'
                              : 'bg-cyan-500/30 text-cyan-200 border border-cyan-400/40'
                          }`}
                        >
                          {img.type === 'edited' ? 'Edited' : 'Created'}
                        </span>
                      </div>

                      {/* Hover Overlay */}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent opacity-0 group-hover:opacity-100 transition-opacity p-3 flex flex-col justify-end">
                        <p className="text-[11px] text-white font-medium line-clamp-2 mb-2">
                          {img.prompt}
                        </p>
                        <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                          <button
                            onClick={() => handleDownload(img.url)}
                            className="p-1.5 rounded-lg bg-white/20 hover:bg-white/40 text-white"
                            title="Download"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleSelectForEdit(img)}
                            className="p-1.5 rounded-lg bg-cyan-500/40 hover:bg-cyan-500 text-white"
                            title="Edit this in studio"
                          >
                            <Wand2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={(e) => handleDeleteImage(img.id, e)}
                            className="p-1.5 rounded-lg bg-red-500/20 hover:bg-red-500/40 text-red-300 ml-auto"
                            title="Delete"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Fullscreen Lightbox Modal */}
        {selectedLightbox && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/90 backdrop-blur-2xl animate-in fade-in"
            onClick={() => setSelectedLightbox(null)}
          >
            <div
              className="relative max-w-4xl max-h-[90vh] bg-[#0c131a] border border-cyan-500/30 rounded-3xl p-4 sm:p-6 flex flex-col items-center gap-4 text-white overflow-hidden shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="w-full flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono uppercase px-2.5 py-1 rounded-full bg-cyan-500/20 border border-cyan-500/40 text-cyan-300">
                    {selectedLightbox.type === 'edited' ? 'Edited Artwork' : 'Created Artwork'}
                  </span>
                  <span className="text-xs text-white/50 font-mono">
                    {new Date(selectedLightbox.timestamp).toLocaleTimeString()}
                  </span>
                </div>
                <button
                  onClick={() => setSelectedLightbox(null)}
                  className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white/70 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="max-h-[65vh] overflow-hidden rounded-2xl flex items-center justify-center bg-black/40">
                <img
                  src={selectedLightbox.url}
                  alt={selectedLightbox.prompt}
                  referrerPolicy="no-referrer"
                  className="max-h-[65vh] w-auto object-contain rounded-xl"
                />
              </div>

              <div className="w-full flex flex-col sm:flex-row items-center justify-between gap-3 pt-2 border-t border-white/10">
                <p className="text-xs text-white/80 line-clamp-2 flex-1">
                  "{selectedLightbox.prompt}"
                </p>

                <div className="flex items-center gap-2 flex-shrink-0">
                  <button
                    onClick={() => handleDownload(selectedLightbox.url)}
                    className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-medium flex items-center gap-1.5 transition-all"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download</span>
                  </button>
                  <button
                    onClick={() => handleSelectForEdit(selectedLightbox)}
                    className="px-3 py-1.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-black text-xs font-semibold flex items-center gap-1.5 transition-all"
                  >
                    <Wand2 className="w-3.5 h-3.5" />
                    <span>Edit in Studio</span>
                  </button>
                  {onSendImageToChat && (
                    <button
                      onClick={() => {
                        onSendImageToChat(selectedLightbox);
                        setSelectedLightbox(null);
                        onClose();
                      }}
                      className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-all"
                      title="Send to Active Chat"
                    >
                      <MessageSquarePlus className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

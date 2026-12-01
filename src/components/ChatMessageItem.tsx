import React, { useState } from 'react';
import Markdown from 'react-markdown';
import {
  Copy,
  Check,
  User,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Terminal,
  Volume2,
  Download,
  Wand2,
  Maximize2,
  ImageIcon,
} from 'lucide-react';
import { ChatMessage, GeneratedImageItem } from '../types';
import { devanagariToRomanUrdu } from '../utils/transliterate';
import { MessageWaveform } from './MessageWaveform';

interface ChatMessageItemProps {
  message: ChatMessage;
  isPlayingAudio?: boolean;
  onPlayVoice?: (text: string, messageId?: string) => void;
  onStopAudio?: () => void;
  onOpenImageInStudio?: (image: GeneratedImageItem) => void;
  onOpenLightbox?: (image: GeneratedImageItem) => void;
}

const ChatMessageItemComponent: React.FC<ChatMessageItemProps> = ({
  message,
  isPlayingAudio = false,
  onPlayVoice,
  onStopAudio,
  onOpenImageInStudio,
  onOpenLightbox,
}) => {
  const [copied, setCopied] = useState(false);
  const [copiedCodeSnippet, setCopiedCodeSnippet] = useState<string | null>(null);
  const [copiedImgId, setCopiedImgId] = useState<string | null>(null);

  const isUser = message.role === 'user';
  const isSystem = message.role === 'system';
  const displayContent = devanagariToRomanUrdu(message.text || '');

  // Check if this message had audio output (e.g. spoken by Ultron, played via TTS, or currently vocalizing)
  const hasAudioOutput = Boolean(
    message.hasAudioOutput ||
    message.audioAvailable ||
    (message.role === 'model' && message.text?.trim() && message.hasAudioOutput !== false) ||
    isPlayingAudio
  );

  const handleCopyMessage = async () => {
    try {
      await navigator.clipboard.writeText(displayContent);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.warn('Failed to copy text:', err);
    }
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCodeSnippet(code);
      setTimeout(() => setCopiedCodeSnippet(null), 2000);
    } catch (err) {
      console.warn('Failed to copy code snippet:', err);
    }
  };

  const handleDownloadImage = (url: string, filename = 'ultron-artwork.png') => {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleCopyImageUrl = async (url: string, id: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedImgId(id);
      setTimeout(() => setCopiedImgId(null), 2000);
    } catch (err) {
      console.warn('Failed to copy image url:', err);
    }
  };

  const formattedTime = new Date(message.timestamp).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  if (isSystem) {
    return (
      <div className="w-full flex justify-center my-2">
        <div className="px-3 py-1 rounded-full bg-white/[0.04] border border-white/[0.08] text-[11px] font-mono text-white/50 flex items-center gap-2">
          <Terminal className="w-3 h-3 text-purple-400" />
          <span>{message.text}</span>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`group w-full flex flex-col my-3.5 transition-all animate-in fade-in duration-200 ${
        isUser ? 'items-end' : 'items-start'
      }`}
    >
      {/* Header Info: Role, Name, Emotion, Timestamp */}
      <div
        className={`flex items-center gap-2 mb-1.5 px-2 text-[11px] font-mono text-white/40 ${
          isUser ? 'flex-row-reverse' : 'flex-row'
        }`}
      >
        <div className="flex items-center gap-1.5 font-medium">
          {isUser ? (
            <>
              <span className="text-cyan-300 font-semibold tracking-wider">YOU</span>
              <div className="w-4 h-4 rounded-full bg-cyan-500/20 border border-cyan-500/40 flex items-center justify-center">
                <User className="w-2.5 h-2.5 text-cyan-300" />
              </div>
            </>
          ) : (
            <>
              <div className="w-4 h-4 rounded-full bg-gradient-to-tr from-[#FF4E00] to-[#8E2DE2] flex items-center justify-center shadow-[0_0_8px_rgba(255,78,0,0.4)]">
                <Sparkles className="w-2.5 h-2.5 text-white" />
              </div>
              <span className="text-white/90 font-semibold tracking-wider">ULTRON</span>
              {message.emotion && message.emotion !== 'NEUTRAL' && (
                <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-purple-500/20 border border-purple-500/30 text-purple-300 uppercase tracking-wider font-mono">
                  {message.emotion}
                </span>
              )}
            </>
          )}
        </div>

        <span className="text-[10px] text-white/30">{formattedTime}</span>

        {/* Quick Copy Button in Header for Instant Access */}
        <button
          onClick={handleCopyMessage}
          className={`flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] transition-all opacity-70 group-hover:opacity-100 ${
            copied
              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
              : 'text-white/40 hover:text-white hover:bg-white/10'
          }`}
          title="Copy full message text"
        >
          {copied ? (
            <>
              <Check className="w-3 h-3 text-emerald-400" />
              <span className="text-emerald-300 font-medium">Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3 h-3" />
              <span className="hidden sm:inline">Copy</span>
            </>
          )}
        </button>

        {/* Listen Again / Speak Out Audio Button if available */}
        {!isUser && onPlayVoice && (
          <button
            onClick={() => onPlayVoice(message.text, message.id)}
            className="p-1 rounded text-white/40 hover:text-white hover:bg-white/10 transition-colors opacity-70 group-hover:opacity-100"
            title="Read aloud"
          >
            <Volume2 className="w-3 h-3" />
          </button>
        )}
      </div>

      {/* Main Message Card Bubble */}
      <div
        className={`relative max-w-[92%] sm:max-w-[85%] md:max-w-[80%] rounded-2xl px-4 py-3.5 select-text shadow-lg transition-all ${
          isUser
            ? 'bg-gradient-to-br from-[#0e273c] to-[#091a27] border border-cyan-500/30 text-cyan-50 rounded-tr-sm shadow-[0_4px_20px_rgba(6,182,212,0.12)]'
            : 'bg-[#111114]/90 backdrop-blur-xl border border-white/[0.12] text-white/95 rounded-tl-sm shadow-[0_4px_24px_rgba(0,0,0,0.4)]'
        }`}
      >
        {/* User Raw Text / Spoken Voice */}
        {isUser ? (
          <p className="text-sm leading-relaxed whitespace-pre-wrap font-normal tracking-wide text-cyan-50/95">
            {message.text}
          </p>
        ) : (
          /* Assistant Markdown Content */
          <div className="text-sm leading-relaxed text-white/90 space-y-2.5">
            <Markdown
              components={{
                p: ({ children }) => (
                  <div className="leading-relaxed mb-2 last:mb-0 text-[13.5px] sm:text-[14px] text-white/90">
                    {children}
                  </div>
                ),
                pre: ({ children }) => <>{children}</>,
                h1: ({ children }) => (
                  <h1 className="text-base sm:text-lg font-bold text-white tracking-tight mt-3 mb-1.5 pb-1 border-b border-white/10">
                    {children}
                  </h1>
                ),
                h2: ({ children }) => (
                  <h2 className="text-sm sm:text-base font-semibold text-white tracking-tight mt-2.5 mb-1 text-purple-200">
                    {children}
                  </h2>
                ),
                h3: ({ children }) => (
                  <h3 className="text-xs sm:text-sm font-semibold text-white/90 mt-2 mb-0.5 text-cyan-200">
                    {children}
                  </h3>
                ),
                ul: ({ children }) => (
                  <ul className="list-disc list-outside ml-4 space-y-1 my-2 text-white/85 text-[13.5px]">
                    {children}
                  </ul>
                ),
                ol: ({ children }) => (
                  <ol className="list-decimal list-outside ml-4 space-y-1 my-2 text-white/85 text-[13.5px]">
                    {children}
                  </ol>
                ),
                li: ({ children }) => <li className="pl-1 leading-normal">{children}</li>,
                blockquote: ({ children }) => (
                  <blockquote className="border-l-2 border-[#FF4E00]/60 pl-3 py-1 my-2 text-white/70 italic bg-white/[0.02] rounded-r-lg text-xs sm:text-sm">
                    {children}
                  </blockquote>
                ),
                strong: ({ children }) => (
                  <strong className="font-semibold text-white">{children}</strong>
                ),
                code({ node, inline, className, children, ...props }: any) {
                  const match = /language-(\w+)/.exec(className || '');
                  const codeString = String(children).replace(/\n$/, '');

                  if (inline) {
                    return (
                      <code
                        className="px-1.5 py-0.5 rounded bg-white/10 border border-white/15 text-[12px] font-mono text-cyan-200 font-normal"
                        {...props}
                      >
                        {children}
                      </code>
                    );
                  }

                  const isSnippetCopied = copiedCodeSnippet === codeString;

                  return (
                    <div className="relative my-2.5 rounded-xl overflow-hidden border border-white/15 bg-[#09090b] shadow-inner group/code">
                      <div className="flex items-center justify-between px-3 py-1.5 bg-white/[0.04] border-b border-white/10 text-[11px] font-mono text-white/50">
                        <span className="uppercase tracking-wider">
                          {match ? match[1] : 'code'}
                        </span>
                        <button
                          onClick={() => handleCopyCode(codeString)}
                          className={`flex items-center gap-1 px-2 py-0.5 rounded transition-all ${
                            isSnippetCopied
                              ? 'bg-emerald-500/20 text-emerald-300 font-medium'
                              : 'text-white/40 hover:text-white hover:bg-white/10'
                          }`}
                          title="Copy Code"
                        >
                          {isSnippetCopied ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-400" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              <span>Copy Code</span>
                            </>
                          )}
                        </button>
                      </div>
                      <pre className="p-3 overflow-x-auto text-[12px] font-mono text-cyan-100/90 leading-relaxed scrollbar-thin">
                        <code>{children}</code>
                      </pre>
                    </div>
                  );
                },
              }}
            >
              {displayContent}
            </Markdown>

            {/* Live Streaming Indicator Cursor */}
            {message.isStreaming && (
              <span className="inline-block w-2 h-4 ml-1 bg-[#FF4E00] animate-pulse align-middle rounded-sm" />
            )}
          </div>
        )}

        {/* Attached & Generated Images */}
        {message.images && message.images.length > 0 && (
          <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3 w-full max-w-lg">
            {message.images.map((img) => {
              const isImgCopied = copiedImgId === img.id;
              return (
                <div
                  key={img.id}
                  className="group/img relative rounded-2xl bg-black/60 border border-cyan-500/20 hover:border-cyan-400/50 overflow-hidden shadow-lg transition-all"
                >
                  <img
                    src={img.url}
                    alt={img.prompt || 'Generated visual'}
                    referrerPolicy="no-referrer"
                    className="w-full h-auto aspect-square object-cover transition-transform duration-300 group-hover/img:scale-105"
                  />

                  {/* Badge */}
                  <div className="absolute top-2 left-2 flex items-center gap-1">
                    <span
                      className={`text-[9px] font-mono uppercase px-2 py-0.5 rounded-full backdrop-blur-md ${
                        img.type === 'edited'
                          ? 'bg-purple-500/40 text-purple-200 border border-purple-400/40'
                          : 'bg-cyan-500/40 text-cyan-200 border border-cyan-400/40'
                      }`}
                    >
                      {img.type === 'edited' ? 'Edited' : 'Created'}
                    </span>
                  </div>

                  {/* Action Overlay */}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent opacity-0 group-hover/img:opacity-100 transition-opacity p-3 flex flex-col justify-end">
                    {img.prompt && (
                      <p className="text-[11px] text-white/90 line-clamp-2 mb-2 font-medium">
                        {img.prompt}
                      </p>
                    )}
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => handleDownloadImage(img.url)}
                        className="p-1.5 rounded-lg bg-white/20 hover:bg-white/40 text-white transition-colors backdrop-blur-md"
                        title="Download image"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleCopyImageUrl(img.url, img.id)}
                        className="p-1.5 rounded-lg bg-white/20 hover:bg-white/40 text-white transition-colors backdrop-blur-md"
                        title="Copy image link"
                      >
                        {isImgCopied ? (
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                      {onOpenImageInStudio && (
                        <button
                          onClick={() => onOpenImageInStudio(img)}
                          className="px-2.5 py-1 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-black text-xs font-semibold flex items-center gap-1 transition-all"
                          title="Edit this image in Studio"
                        >
                          <Wand2 className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                      )}
                      {onOpenLightbox && (
                        <button
                          onClick={() => onOpenLightbox(img)}
                          className="p-1.5 rounded-lg bg-white/20 hover:bg-white/40 text-white transition-colors backdrop-blur-md ml-auto"
                          title="Fullscreen view"
                        >
                          <Maximize2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Tool Execution Results attached to this response */}
        {(() => {
          const validToolResults = (message.toolResults || []).filter(
            (tr) => tr.name !== 'set_emotion' && !tr.result?.silent
          );
          if (validToolResults.length === 0) return null;

          return (
            <div className="mt-3 pt-2 border-t border-white/10 flex flex-col gap-1.5">
              {validToolResults.map((tr, idx) => {
                const isImageTool =
                  (tr.name === 'create_image' || tr.name === 'edit_image') &&
                  tr.result?.data?.imageUrl;

                return (
                  <div
                    key={idx}
                    className="p-2 rounded-xl bg-black/40 border border-emerald-500/20 text-[11px] font-mono text-emerald-300 flex flex-col gap-2"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5 truncate">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />
                        <span className="font-semibold text-white/90 truncate">{tr.name}</span>
                      </div>
                      <span className="text-white/40 text-[10px] truncate max-w-[50%]">
                        {typeof tr.result === 'string'
                          ? tr.result
                          : tr.result?.message || 'Executed'}
                      </span>
                    </div>

                    {/* If tool generated an image and not already in message.images */}
                    {isImageTool && !message.images?.some((i) => i.url === tr.result.data.imageUrl) && (
                      <div className="relative rounded-xl overflow-hidden border border-cyan-500/30 max-w-xs group/toolimg mt-1">
                        <img
                          src={tr.result.data.imageUrl}
                          alt={tr.result.data.prompt || 'Generated art'}
                          referrerPolicy="no-referrer"
                          className="w-full h-auto aspect-square object-cover"
                        />
                        <div className="absolute inset-0 bg-black/70 opacity-0 group-hover/toolimg:opacity-100 transition-opacity p-2 flex items-center justify-center gap-2">
                          <button
                            onClick={() => handleDownloadImage(tr.result.data.imageUrl)}
                            className="p-1.5 rounded-lg bg-white/20 hover:bg-white/40 text-white"
                            title="Download"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                          {onOpenImageInStudio && (
                            <button
                              onClick={() =>
                                onOpenImageInStudio({
                                  id: 'img_' + Date.now(),
                                  url: tr.result.data.imageUrl,
                                  prompt: tr.result.data.prompt || '',
                                  type: tr.result.data.type || 'created',
                                  timestamp: Date.now(),
                                })
                              }
                              className="px-2 py-1 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-black text-xs font-semibold flex items-center gap-1"
                            >
                              <Wand2 className="w-3 h-3" />
                              <span>Edit</span>
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          );
        })()}

        {/* Small, non-intrusive waveform visualization indicating audio output */}
        {hasAudioOutput && (
          <MessageWaveform
            messageId={message.id}
            text={displayContent || message.text}
            isUser={isUser}
            isPlaying={Boolean(isPlayingAudio)}
            onPlay={() => onPlayVoice?.(message.text, message.id)}
            onStop={onStopAudio}
          />
        )}
      </div>
    </div>
  );
};

export const ChatMessageItem = React.memo(ChatMessageItemComponent);

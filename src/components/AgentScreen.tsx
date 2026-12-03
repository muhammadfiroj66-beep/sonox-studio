import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  Bot,
  ChevronDown,
  Clapperboard,
  FileText,
  Film,
  GraduationCap,
  History,
  ImagePlus,
  Loader2,
  Megaphone,
  MessageSquarePlus,
  Mic,
  MicOff,
  Music,
  Sliders,
  Smartphone,
  X,
  Zap,
} from 'lucide-react';
import {
  ActorCard,
  AgentDirectorPlan,
  AgentMessage,
  AgentModelChoice,
  MobileScreen,
  ProductionFormat,
  RemixStyle,
  TrackMode,
} from '../types';

interface AgentScreenProps {
  messages: AgentMessage[];
  onAddMessages: (userMsg: AgentMessage, assistantMsg: AgentMessage) => void;
  onResetChat: () => void;
  onClose: () => void;
  onOpenTool: (opts: {
    screen: MobileScreen;
    format?: ProductionFormat;
    remixStyle?: RemixStyle;
    trackMode?: TrackMode;
  }) => void;
  onApplyPlanToStudio: (plan: AgentDirectorPlan | undefined, trackMode: TrackMode) => void;
  onApplyPlanToVideo: (plan: AgentDirectorPlan | undefined, rawReplyText: string) => void;
  onTriggerPhotoUpload: () => void;
  onTriggerAudioUpload: () => void;
  actors: ActorCard[];
  hasUploadedAudio: boolean;
  uploadedAudioName: string;
  selectedModel: AgentModelChoice;
  onSelectModel: (model: AgentModelChoice) => void;
  studioContext: string;
  initialPromptToSend?: string | null;
  onClearInitialPrompt?: () => void;
}

const MODEL_OPTIONS: { id: AgentModelChoice; label: string }[] = [
  { id: 'kling-v3', label: 'Kling v3 Pro Video' },
  { id: 'minimax-v01', label: 'MiniMax Video-01' },
  { id: 'ltx-video', label: 'LTX Video' },
  { id: 'ace-step', label: 'ACE-Step Music' },
  { id: 'stable-audio', label: 'Stable Audio 2.5' },
];

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export const AgentScreen: React.FC<AgentScreenProps> = ({
  messages,
  onAddMessages,
  onResetChat,
  onClose,
  onOpenTool,
  onApplyPlanToStudio,
  onApplyPlanToVideo,
  onTriggerPhotoUpload,
  onTriggerAudioUpload,
  actors,
  hasUploadedAudio,
  uploadedAudioName,
  selectedModel,
  onSelectModel,
  studioContext,
  initialPromptToSend,
  onClearInitialPrompt,
}) => {
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [modelMenuOpen, setModelMenuOpen] = useState(false);

  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const scrollBottomRef = useRef<HTMLDivElement | null>(null);
  const initialSentRef = useRef<string | null>(null);

  const uploadedPhotos = actors.filter((a) => Boolean(a.photoUrl));

  const agentCards = [
    {
      label: 'Create Song',
      icon: Music,
      onClick: () => onOpenTool({ screen: 'studio', trackMode: '4-Track', remixStyle: 'Bollywood DJ Remix' }),
    },
    {
      label: 'Music Video',
      icon: Clapperboard,
      onClick: () => onOpenTool({ screen: 'film', format: 'Music Video' }),
    },
    {
      label: 'Vocal Mix',
      icon: Mic,
      onClick: () => onOpenTool({ screen: 'studio', trackMode: '6-Track', remixStyle: 'Original Studio Master' }),
    },
    {
      label: '4-Track Studio',
      icon: Sliders,
      onClick: () => onOpenTool({ screen: 'studio', trackMode: '4-Track' }),
    },
    {
      label: 'Movie',
      icon: Film,
      onClick: () => onOpenTool({ screen: 'film', format: 'Movie' }),
    },
    {
      label: 'Ad Video',
      icon: Megaphone,
      onClick: () => onOpenTool({ screen: 'film', format: 'Ad Video' }),
    },
    {
      label: 'Social Reel',
      icon: Smartphone,
      onClick: () => onOpenTool({ screen: 'film', format: 'Social Reel' }),
    },
    {
      label: 'Kids Lesson',
      icon: GraduationCap,
      onClick: () => onOpenTool({ screen: 'film', format: 'Kids Lesson' }),
    },
  ];

  const handleSend = async (overrideText?: string) => {
    const content = (overrideText ?? input).trim();
    if (!content || isSending) return;

    const attachmentParts: string[] = [];
    if (hasUploadedAudio) attachmentParts.push(`Audio: ${uploadedAudioName}`);
    if (uploadedPhotos.length > 0) {
      attachmentParts.push(`${uploadedPhotos.length} Photo${uploadedPhotos.length > 1 ? 's' : ''}`);
    }

    const userMsg: AgentMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: content,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      attachmentsLabel: attachmentParts.length > 0 ? attachmentParts.join(' · ') : undefined,
    };

    setInput('');
    setIsSending(true);
    setErrorMsg(null);

    try {
      const res = await fetch('/api/agent-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: [...messages, userMsg].map((m) => ({ role: m.role, text: m.text })),
          context: `${studioContext}. Attached Photos: ${uploadedPhotos.length}. Attached Audio: ${hasUploadedAudio ? uploadedAudioName : 'None'}.`,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to reach SONOX AI Director.');
      }

      const assistantMsg: AgentMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: data.reply,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        plan: data.plan as AgentDirectorPlan | undefined,
      };
      onAddMessages(userMsg, assistantMsg);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to send message.');
    } finally {
      setIsSending(false);
    }
  };

  useEffect(() => {
    if (initialPromptToSend && initialSentRef.current !== initialPromptToSend) {
      initialSentRef.current = initialPromptToSend;
      const toSend = initialPromptToSend;
      onClearInitialPrompt?.();
      void handleSend(toSend);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPromptToSend]);

  useEffect(() => {
    scrollBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, isSending]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  const toggleVoiceDictation = () => {
    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => BrowserSpeechRecognition;
      webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRec) {
      setErrorMsg('Voice dictation is unavailable here. Type your Hindi, Hinglish, or English prompt below.');
      return;
    }

    setErrorMsg(null);
    const recognition = new SpeechRec();
    recognition.lang = 'en-IN';
    recognition.interimResults = true;
    recognition.continuous = false;

    const baseText = input.trim();
    recognition.onresult = (ev) => {
      let spoken = '';
      for (let i = 0; i < ev.results.length; i++) {
        spoken += ev.results[i][0].transcript;
      }
      setInput(baseText ? `${baseText} ${spoken.trim()}` : spoken.trim());
    };
    recognition.onerror = () => {
      setIsListening(false);
    };
    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;
    setIsListening(true);
    recognition.start();
  };

  return (
    <div className="min-h-screen bg-[#0D0B14] flex flex-col justify-between">
      {/* Top Bar */}
      <header className="px-4 pt-4 pb-3 flex items-center justify-between border-b border-white/[0.06]">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Agent"
          className="w-9 h-9 rounded-full flex items-center justify-center text-gray-300 hover:text-white hover:bg-white/10 transition"
        >
          <X size={20} />
        </button>

        <h1 className="font-display text-base font-bold text-white">Agent</h1>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onOpenTool({ screen: 'film' })}
            aria-label="Open Film & Dialogue Script"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-gray-300 hover:text-white hover:bg-white/10 transition"
          >
            <FileText size={17} />
          </button>
          <button
            type="button"
            onClick={() => setShowHistory((prev) => !prev)}
            aria-label="Toggle quick grid"
            className={`w-9 h-9 rounded-lg flex items-center justify-center transition ${
              showHistory ? 'bg-purple-500/20 text-purple-300' : 'text-gray-300 hover:text-white hover:bg-white/10'
            }`}
          >
            <History size={17} />
          </button>
          <button
            type="button"
            onClick={onResetChat}
            aria-label="New Agent chat"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-gray-300 hover:text-white hover:bg-white/10 transition"
          >
            <MessageSquarePlus size={17} />
          </button>
        </div>
      </header>

      {/* Scrollable Center Content */}
      <div className="flex-1 overflow-y-auto px-4 py-5 space-y-6">
        {/* Glowing Bot Avatar & Title */}
        <div className="flex flex-col items-center text-center space-y-2.5 pt-1">
          <div className="p-[2px] rounded-full bg-gradient-to-tr from-[#A855F7] via-[#F59E0B] to-[#EC4899] shadow-[0_0_28px_rgba(168,85,247,0.45)]">
            <div className="w-14 h-14 rounded-full bg-[#151124] flex items-center justify-center">
              <Bot size={26} className="text-amber-300" />
            </div>
          </div>
          <h2 className="font-display text-[22px] font-bold text-white">
            What are we making today?
          </h2>
          <p className="text-xs text-gray-400 max-w-xs leading-relaxed">
            Chat in Hindi, Hinglish, or English. SONOX AI Director guides your mix and multi-actor film.
          </p>
        </div>

        {/* 2x4 Interactive Grid */}
        {messages.length === 0 || showHistory ? (
          <div className="grid grid-cols-2 gap-3">
            {agentCards.map((card) => {
              const Icon = card.icon;
              return (
                <button
                  key={card.label}
                  type="button"
                  onClick={card.onClick}
                  className="rounded-2xl bg-[#161224] hover:bg-[#1E1930] border border-purple-500/25 hover:border-purple-400/55 py-4 px-3 flex flex-col items-center justify-center gap-2 transition active:scale-[0.98]"
                >
                  <Icon size={22} className="text-amber-300" />
                  <span className="text-sm font-semibold text-gray-100">{card.label}</span>
                </button>
              );
            })}
          </div>
        ) : null}

        {/* Chat Thread */}
        {messages.length > 0 && (
          <div className="space-y-4 pt-1">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col gap-2 ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${
                    msg.role === 'user'
                      ? 'bg-gradient-to-r from-[#8B5CF6] to-[#C026D3] text-white'
                      : 'bg-[#161224] border border-purple-500/30 text-gray-100 shadow-[0_0_20px_rgba(168,85,247,0.12)]'
                  }`}
                >
                  {msg.attachmentsLabel && (
                    <div className="text-[11px] font-medium text-purple-100/85 mb-1 border-b border-white/15 pb-1">
                      {msg.attachmentsLabel}
                    </div>
                  )}
                  {msg.text}
                </div>

                {msg.role === 'assistant' && (
                  <div className="w-full max-w-[94%] flex flex-col gap-1.5">
                    <button
                      type="button"
                      onClick={() => onApplyPlanToStudio(msg.plan, '4-Track')}
                      className="w-full text-left px-3.5 py-2 rounded-xl bg-[#1A142D] hover:bg-[#231B3D] border border-purple-400/35 text-xs font-semibold text-purple-100 transition"
                    >
                      🎵 Open 4-Track Studio with This Plan
                    </button>
                    <button
                      type="button"
                      onClick={() => onApplyPlanToStudio(msg.plan, '6-Track')}
                      className="w-full text-left px-3.5 py-2 rounded-xl bg-[#1A142D] hover:bg-[#231B3D] border border-cyan-400/35 text-xs font-semibold text-cyan-100 transition"
                    >
                      🎚️ Open 6-Track Studio with This Plan
                    </button>
                    <button
                      type="button"
                      onClick={() => onApplyPlanToVideo(msg.plan, msg.text)}
                      className="w-full text-left px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#7C3AED]/30 to-[#EC4899]/30 hover:from-[#7C3AED]/45 hover:to-[#EC4899]/45 border border-fuchsia-400/45 text-xs font-semibold text-white transition"
                    >
                      🎬 Open Multi-Actor Video Studio
                    </button>
                  </div>
                )}
              </div>
            ))}
            {isSending && (
              <div className="flex items-center gap-2 text-xs text-purple-300">
                <Loader2 size={14} className="animate-spin" />
                <span>SONOX AI Director is preparing your plan...</span>
              </div>
            )}
            <div ref={scrollBottomRef} />
          </div>
        )}

        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-500/40 text-xs text-rose-200">
            {errorMsg}
          </div>
        )}
      </div>

      {/* Bottom Chat Bar */}
      <div className="px-4 pt-3 pb-4 bg-[#120F1D] border-t border-white/[0.08] space-y-2.5 relative">
        {(uploadedPhotos.length > 0 || hasUploadedAudio) && (
          <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-[#1A152B] border border-purple-500/35">
            <div className="flex items-center gap-2 min-w-0">
              {uploadedPhotos.length > 0 && (
                <div className="flex -space-x-2 shrink-0">
                  {uploadedPhotos.slice(0, 4).map((actor) => (
                    <img
                      key={actor.id}
                      src={actor.photoUrl!}
                      alt={actor.label}
                      className="w-6 h-6 rounded-full object-cover ring-2 ring-[#1A152B]"
                    />
                  ))}
                </div>
              )}
              <span className="text-xs text-purple-200 truncate">
                {[
                  uploadedPhotos.length > 0
                    ? `${uploadedPhotos.length} Actor Photo${uploadedPhotos.length > 1 ? 's' : ''}`
                    : null,
                  hasUploadedAudio ? uploadedAudioName : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
            </div>
            <button
              type="button"
              onClick={() => onOpenTool({ screen: uploadedPhotos.length > 0 ? 'film' : 'studio' })}
              className="text-xs font-semibold text-fuchsia-300 shrink-0"
            >
              {uploadedPhotos.length > 0 ? 'Open Film' : 'Open Studio'}
            </button>
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleSend();
          }}
          className="space-y-2.5"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Describe your song, vocal, or film in Hindi/Hinglish/English..."
            className="w-full h-11 px-4 rounded-xl bg-[#1B162B] border border-purple-500/25 focus:border-purple-400 text-sm text-white placeholder-gray-400 focus:outline-none"
          />

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 relative">
              <button
                type="button"
                onClick={toggleVoiceDictation}
                aria-label={isListening ? 'Stop voice input' : 'Speak Hindi, Hinglish, or English'}
                className={`w-9 h-9 rounded-lg flex items-center justify-center transition ${
                  isListening
                    ? 'bg-rose-500 text-white animate-pulse'
                    : 'hover:bg-white/10 text-gray-300 hover:text-white'
                }`}
              >
                {isListening ? <MicOff size={18} /> : <Mic size={18} />}
              </button>

              <button
                type="button"
                onClick={onTriggerPhotoUpload}
                aria-label="Upload actor photos from gallery"
                title="Select 1 or more Actor Photos"
                className="w-9 h-9 rounded-lg hover:bg-white/10 flex items-center justify-center text-gray-300 hover:text-white transition"
              >
                <ImagePlus size={19} />
              </button>

              <button
                type="button"
                onClick={onTriggerAudioUpload}
                aria-label="Upload music or vocal audio"
                title="Upload Audio"
                className="w-9 h-9 rounded-lg hover:bg-white/10 flex items-center justify-center text-gray-300 hover:text-white transition"
              >
                <Music size={18} />
              </button>

              <button
                type="button"
                onClick={() => onOpenTool({ screen: 'film' })}
                aria-label="Open Multi-Actor Video Studio"
                title="Multi-Actor Video Studio"
                className="w-9 h-9 rounded-lg hover:bg-white/10 flex items-center justify-center text-gray-300 hover:text-white transition"
              >
                <Clapperboard size={18} />
              </button>

              {/* Model selector dropdown pill */}
              <button
                type="button"
                onClick={() => setModelMenuOpen((prev) => !prev)}
                aria-label="Select AI generation model"
                className="h-8 px-2.5 rounded-full bg-[#1E1930] border border-white/10 flex items-center gap-1 text-xs font-medium text-amber-300"
              >
                <Zap size={13} className="fill-amber-300" />
                <ChevronDown size={13} className="text-gray-400" />
              </button>

              {modelMenuOpen && (
                <div className="absolute bottom-11 left-0 z-30 w-52 rounded-xl bg-[#191529] border border-purple-500/40 shadow-2xl overflow-hidden">
                  {MODEL_OPTIONS.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        onSelectModel(m.id);
                        setModelMenuOpen(false);
                      }}
                      className={`w-full px-3.5 py-2.5 text-left text-xs font-medium flex items-center justify-between transition ${
                        selectedModel === m.id
                          ? 'bg-purple-600/30 text-white'
                          : 'text-gray-300 hover:bg-white/5'
                      }`}
                    >
                      <span>{m.label}</span>
                      {selectedModel === m.id && <span className="text-amber-300">Active</span>}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={isSending || !input.trim()}
              aria-label="Send message"
              className="w-10 h-10 rounded-full bg-gradient-to-tr from-[#7C3AED] via-[#A855F7] to-[#EC4899] disabled:opacity-45 flex items-center justify-center text-white shadow-[0_0_16px_rgba(168,85,247,0.5)] transition"
            >
              <ArrowUp size={18} strokeWidth={2.5} />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

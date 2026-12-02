import React, { useState } from 'react';
import { ArrowRight, Bot, Loader2, Send } from 'lucide-react';
import { AgentMessage } from '../types';

interface AgentWorkspaceProps {
  messages: AgentMessage[];
  onAddMessages: (userMsg: AgentMessage, assistantMsg: AgentMessage) => void;
  studioContext: string;
  onSendToFilm: (text: string) => void;
  onSendToStudio: (text: string) => void;
}

const STARTER_PROMPTS = [
  'Write an intense Hindi-English rap hook about rising from zero in Mumbai.',
  'Expand "Yeh ghar hum sab ka hai" into a 4-line emotional family drama exchange.',
  'Write a 30-second cinematic trailer voiceover with tension pauses.',
  'Recommend EQ and fader balance for a raw smartphone vocal recording over a tabla beat.',
];

export const AgentWorkspace: React.FC<AgentWorkspaceProps> = ({
  messages,
  onAddMessages,
  studioContext,
  onSendToFilm,
  onSendToStudio,
}) => {
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const sendMessage = async (textToSend?: string) => {
    const content = (textToSend ?? input).trim();
    if (!content || isSending) return;

    const userMsg: AgentMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: content,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setInput('');
    setIsSending(true);
    setErrorMsg(null);

    try {
      const payloadMessages = [...messages, userMsg].map((m) => ({
        role: m.role,
        text: m.text,
      }));

      const res = await fetch('/api/agent-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: payloadMessages,
          context: studioContext,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to reach AI Director.');
      }

      const assistantMsg: AgentMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: data.reply,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      onAddMessages(userMsg, assistantMsg);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to send message.');
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Header */}
      <div className="border-b border-white/[0.08] pb-4">
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F4F4F6]">
          AI Creative Director
        </h1>
        <p className="text-xs sm:text-sm text-[#9E9EA8]">
          Co-write song lyrics, bilingual film dialogue, trailer voiceovers, and mixing notes, then route them straight to your scene or console.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Starter Prompts Column */}
        <div className="lg:col-span-4 bg-[#141418] border border-white/[0.08] rounded-2xl p-5 space-y-4">
          <h2 className="font-display text-base font-semibold text-[#F4F4F6]">
            Director Prompts
          </h2>
          <div className="space-y-2.5">
            {STARTER_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => sendMessage(prompt)}
                disabled={isSending}
                className="w-full min-h-[44px] text-left p-3.5 rounded-xl bg-[#0D0D10] hover:bg-[#1C1C22] border border-white/[0.07] hover:border-[#E5A93C]/50 text-xs text-[#D4D4DC] leading-relaxed transition-colors"
              >
                {prompt}
              </button>
            ))}
          </div>
        </div>

        {/* Conversation Thread */}
        <div className="lg:col-span-8 bg-[#141418] border border-white/[0.08] rounded-2xl flex flex-col min-h-[520px] max-h-[680px]">
          <div className="flex-1 overflow-y-auto p-5 space-y-5">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col gap-1.5 ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div className="flex items-center gap-2 text-[11px] text-[#8E8E98]">
                  <span>{msg.role === 'user' ? 'You' : 'Director'}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{msg.timestamp}</span>
                </div>
                <div
                  className={`max-w-[90%] rounded-xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                    msg.role === 'user'
                      ? 'bg-[#E5A93C] text-[#0B0B0E] font-medium'
                      : 'bg-[#0D0D10] border border-white/[0.08] text-[#E4E4EA]'
                  }`}
                >
                  {msg.text}
                </div>

                {msg.role === 'assistant' && (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => onSendToFilm(msg.text)}
                      className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#1C1C22] hover:bg-[#25252D] border border-white/[0.08] text-[11px] font-medium text-[#D4D4DC] transition-colors whitespace-nowrap shrink-0"
                    >
                      <span>Use in Film Scene</span>
                      <ArrowRight size={12} />
                    </button>
                    <button
                      type="button"
                      onClick={() => onSendToStudio(msg.text)}
                      className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#1C1C22] hover:bg-[#25252D] border border-white/[0.08] text-[11px] font-medium text-[#D4D4DC] transition-colors whitespace-nowrap shrink-0"
                    >
                      <span>Open Audio Studio</span>
                      <ArrowRight size={12} />
                    </button>
                  </div>
                )}
              </div>
            ))}

            {isSending && (
              <div className="flex items-center gap-2 text-xs text-[#9E9EA8]">
                <Loader2 size={15} className="animate-spin text-[#E5A93C]" />
                <span>Writing response...</span>
              </div>
            )}
          </div>

          {errorMsg && (
            <div className="mx-5 mb-3 p-3 rounded-lg bg-rose-950/50 border border-rose-500/30 text-xs text-rose-200">
              {errorMsg}
            </div>
          )}

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage();
            }}
            className="p-4 border-t border-white/[0.08] flex items-center gap-3"
          >
            <div className="hidden sm:flex w-10 h-10 rounded-lg bg-[#0D0D10] border border-white/[0.08] items-center justify-center text-[#E5A93C] shrink-0">
              <Bot size={18} />
            </div>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask for lyrics, scene dialogue, trailer copy, or mix feedback..."
              className="flex-1 min-h-[44px] px-4 py-2 rounded-xl bg-[#0D0D10] border border-white/[0.1] text-sm text-[#F4F4F6] placeholder-[#6B6B76] focus:outline-none focus:border-[#E5A93C]"
            />
            <button
              type="submit"
              disabled={isSending || !input.trim()}
              aria-label="Send message to AI Director"
              className="min-h-[44px] min-w-[44px] px-4 rounded-xl bg-[#E5A93C] hover:bg-[#EEB64D] disabled:opacity-40 text-[#0B0B0E] font-semibold text-xs inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0"
            >
              <Send size={15} />
              <span className="hidden sm:inline">Send</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

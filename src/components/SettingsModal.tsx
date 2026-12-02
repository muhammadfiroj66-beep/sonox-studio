import React, { useEffect, useState } from 'react';
import { CheckCircle2, Eye, EyeOff, KeyRound, Trash2, X } from 'lucide-react';

interface SettingsModalProps {
  isOpen: boolean;
  savedKey: string;
  onClose: () => void;
  onSaveKey: (key: string) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  savedKey,
  onClose,
  onSaveKey,
}) => {
  const [draftKey, setDraftKey] = useState(savedKey);
  const [showKey, setShowKey] = useState(false);
  const [justSaved, setJustSaved] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setDraftKey(savedKey);
      setJustSaved(false);
    }
  }, [isOpen, savedKey]);

  if (!isOpen) return null;

  const isConnected = savedKey.trim().length > 0;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveKey(draftKey.trim());
    setJustSaved(true);
    setTimeout(() => setJustSaved(false), 2000);
  };

  const handleClear = () => {
    setDraftKey('');
    onSaveKey('');
    setJustSaved(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center px-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
    >
      <div
        className="w-full max-w-md rounded-2xl bg-[#141418] border border-white/[0.12] p-6 space-y-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 id="settings-modal-title" className="font-display text-lg font-bold text-[#F4F4F6]">
                Studio Settings
              </h2>
              {isConnected ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-xs font-semibold text-emerald-300">
                  <CheckCircle2 size={13} className="text-emerald-400" />
                  <span>AI Studio Connected</span>
                </span>
              ) : (
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-white/[0.06] border border-white/[0.1] text-xs font-medium text-[#9E9EA8]">
                  Not Connected
                </span>
              )}
            </div>
            <p className="text-xs text-[#9E9EA8]">
              Paste your fal.ai API key once to power Studio Songs, vocal beat production, and Film/Music Video rendering.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings modal"
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#8E8E98] hover:text-[#F4F4F6] hover:bg-white/[0.06] transition-colors shrink-0"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div className="space-y-2">
            <label htmlFor="fal-api-key-input" className="text-xs font-medium text-[#D4D4DC] flex items-center gap-1.5">
              <KeyRound size={13} className="text-[#E5A93C]" />
              <span>fal.ai API Key</span>
            </label>
            <div className="relative flex items-center">
              <input
                id="fal-api-key-input"
                type={showKey ? 'text' : 'password'}
                value={draftKey}
                onChange={(e) => setDraftKey(e.target.value)}
                placeholder="Paste your fal.ai API key..."
                autoComplete="off"
                spellCheck={false}
                className="w-full min-h-[44px] pl-3.5 pr-11 py-2 rounded-xl bg-[#0D0D10] border border-white/[0.12] focus:border-[#E5A93C] text-sm font-mono text-[#F4F4F6] placeholder-[#6B6B76] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowKey((prev) => !prev)}
                aria-label={showKey ? 'Hide API key' : 'Show API key'}
                className="absolute right-1.5 min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#8E8E98] hover:text-[#F4F4F6]"
              >
                {showKey ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
            <p className="text-[11px] text-[#8E8E98] leading-relaxed">
              Stored locally in your browser (<span className="font-mono text-[#B5B5C0]">localStorage</span>) and sent only when running generation jobs.
            </p>
          </div>

          {justSaved && (
            <div className="p-3 rounded-xl bg-emerald-950/50 border border-emerald-500/35 text-xs text-emerald-200 flex items-center gap-2">
              <CheckCircle2 size={15} className="text-emerald-400 shrink-0" />
              <span>AI Studio Connected — fal.ai API key saved.</span>
            </div>
          )}

          <div className="flex items-center gap-2.5 pt-1">
            <button
              type="submit"
              disabled={!draftKey.trim()}
              className="flex-1 min-h-[44px] px-4 py-2 rounded-xl bg-[#E5A93C] hover:bg-[#EEB64D] disabled:opacity-40 text-[#0B0B0E] text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap"
            >
              Save API Key
            </button>
            {isConnected && (
              <button
                type="button"
                onClick={handleClear}
                aria-label="Remove saved fal.ai API key"
                className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#1C1C22] hover:bg-rose-950/60 border border-white/[0.08] text-xs font-medium text-[#D4D4DC] hover:text-rose-200 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
              >
                <Trash2 size={14} />
                <span>Disconnect</span>
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};

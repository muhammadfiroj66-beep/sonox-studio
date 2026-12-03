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
    setTimeout(() => setJustSaved(false), 2200);
  };

  const handleClear = () => {
    setDraftKey('');
    onSaveKey('');
    setJustSaved(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center px-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="sonox-settings-title"
    >
      <div
        className="w-full max-w-md rounded-2xl bg-[#151124] border border-purple-500/40 p-5 space-y-5 shadow-[0_0_40px_rgba(168,85,247,0.25)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 id="sonox-settings-title" className="font-display text-lg font-bold text-white">
                SONOX Studio Settings
              </h2>
              {isConnected ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/40 text-xs font-semibold text-emerald-300">
                  <CheckCircle2 size={13} className="text-emerald-400" />
                  <span>Connected</span>
                </span>
              ) : (
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-white/5 border border-white/10 text-xs font-medium text-gray-400">
                  Not Connected
                </span>
              )}
            </div>
            <p className="text-xs text-gray-400 leading-relaxed">
              Paste your fal.ai API key once to power real Studio Songs, Vocal Mixes, and Talking/Dancing Photo-to-Video.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="w-9 h-9 rounded-full bg-[#1E1930] border border-white/10 flex items-center justify-center text-gray-300 hover:text-white shrink-0"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div className="space-y-2">
            <label htmlFor="fal-key-field" className="text-xs font-medium text-purple-200 flex items-center gap-1.5">
              <KeyRound size={13} className="text-purple-400" />
              <span>fal.ai API Key</span>
            </label>
            <div className="relative flex items-center">
              <input
                id="fal-key-field"
                type={showKey ? 'text' : 'password'}
                value={draftKey}
                onChange={(e) => setDraftKey(e.target.value)}
                placeholder="Paste your fal.ai API key..."
                autoComplete="off"
                spellCheck={false}
                className="w-full h-11 pl-3.5 pr-11 rounded-xl bg-[#0D0B14] border border-purple-500/35 focus:border-fuchsia-400 text-sm font-mono text-white placeholder-gray-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowKey((prev) => !prev)}
                aria-label={showKey ? 'Hide key' : 'Show key'}
                className="absolute right-1.5 w-8 h-8 flex items-center justify-center rounded-lg text-gray-400 hover:text-white"
              >
                {showKey ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
            <p className="text-[11px] text-gray-400">
              Saved locally in <span className="font-mono text-purple-300">localStorage</span> on this device.
            </p>
          </div>

          {justSaved && (
            <div className="p-3 rounded-xl bg-emerald-950/60 border border-emerald-500/40 text-xs text-emerald-200 flex items-center gap-2">
              <CheckCircle2 size={15} className="text-emerald-400 shrink-0" />
              <span>Connected! Your fal.ai API key is saved.</span>
            </div>
          )}

          <div className="flex items-center gap-2.5">
            <button
              type="submit"
              disabled={!draftKey.trim()}
              className="flex-1 h-11 rounded-xl bg-gradient-to-r from-[#8B5CF6] via-[#A855F7] to-[#EC4899] hover:opacity-95 disabled:opacity-40 text-white text-sm font-semibold shadow-[0_0_20px_rgba(168,85,247,0.4)] transition"
            >
              Save API Key
            </button>
            {isConnected && (
              <button
                type="button"
                onClick={handleClear}
                className="h-11 px-3.5 rounded-xl bg-[#1E1930] hover:bg-rose-950/60 border border-white/10 text-xs font-medium text-gray-300 hover:text-rose-200 inline-flex items-center gap-1.5"
              >
                <Trash2 size={14} />
                <span>Clear</span>
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};

import { Check, Copy, Download, KeyRound, ShieldAlert } from 'lucide-react';
import { useState } from 'react';

interface RecoveryCodesModalProps {
  codes: string[];
  onClose: () => void;
  title?: string;
}

export function RecoveryCodesModal({
  codes,
  onClose,
  title = 'Save Your Recovery Codes',
}: RecoveryCodesModalProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(codes.join('\n'));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    const content = [
      'InstaTrace Account Recovery Codes',
      'Keep these codes in a safe place. Each code can only be used once.',
      '',
      ...codes,
    ].join('\n');
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'instatrace-recovery-codes.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="glass-card w-full max-w-md rounded-3xl p-6 border border-white/10">
        <div className="flex items-center gap-3 mb-3">
          <div className="h-10 w-10 rounded-xl bg-[#8B5CF6]/20 border border-[#8B5CF6]/30 flex items-center justify-center text-[#A78BFA]">
            <KeyRound className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white">{title}</h2>
            <p className="text-xs text-slate-400">Shown only once — no email recovery is stored</p>
          </div>
        </div>

        <div className="rounded-2xl border border-amber-500/25 bg-amber-500/10 p-3 text-xs text-amber-200 flex gap-2.5 mb-4">
          <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5 text-amber-400" />
          <span>
            Each code works once to reset your password if you forget it. Store them offline or in
            a password manager.
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2 mb-5">
          {codes.map((code) => (
            <div
              key={code}
              className="rounded-xl bg-[#0B0B0F] border border-white/[0.07] px-3 py-2 text-center font-mono text-xs text-slate-100 select-all"
            >
              {code}
            </div>
          ))}
        </div>

        <div className="flex flex-wrap gap-2 mb-4">
          <button
            type="button"
            onClick={handleCopy}
            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.05] px-3 py-2 text-xs font-semibold text-white hover:bg-white/[0.09] transition"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? 'Copied' : 'Copy All'}</span>
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.05] px-3 py-2 text-xs font-semibold text-white hover:bg-white/[0.09] transition"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Download .txt</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full rounded-xl accent-gradient py-2.5 text-sm font-semibold text-white shadow-glow hover:opacity-95 transition"
        >
          I&apos;ve Saved My Codes
        </button>
      </div>
    </div>
  );
}

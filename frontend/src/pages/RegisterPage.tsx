import { ArrowRight, Check, Copy, Lock, ShieldCheck, UserPlus } from 'lucide-react';
import { FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BrandLogo } from '../components/BrandLogo';
import { RecoveryCodesModal } from '../components/RecoveryCodesModal';
import { useAuth } from '../context/AuthContext';
import { ApiError } from '../lib/api';
import type { TrackingLink } from '../types/api';

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [createdLink, setCreatedLink] = useState<TrackingLink | null>(null);
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [showCodesModal, setShowCodesModal] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    setSubmitting(true);
    try {
      const res = await register(username, password, confirmPassword);
      setCreatedLink(res.trackingLink);
      setRecoveryCodes(res.recoveryCodes);
      setShowCodesModal(true);
    } catch (err) {
      if (err instanceof ApiError) {
        const firstDetail = err.details
          ? Object.values(err.details).flat()[0]
          : undefined;
        setError(firstDetail || err.message);
      } else {
        setError('Unable to create account right now.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopy = async () => {
    if (!createdLink) return;
    const url = `${window.location.origin}/u/${createdLink.slug}`;
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (createdLink) {
    const publicUrl = `${window.location.origin}/u/${createdLink.slug}`;
    return (
      <div className="min-h-screen bg-[#0B0B0F] flex items-center justify-center p-4">
        {showCodesModal && recoveryCodes && (
          <RecoveryCodesModal
            codes={recoveryCodes}
            onClose={() => setShowCodesModal(false)}
          />
        )}

        <div className="glass-card w-full max-w-lg rounded-3xl p-7 border border-white/10">
          <div className="flex items-center gap-3 mb-4">
            <div className="h-11 w-11 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-white">Your Bio Link Is Ready</h1>
              <p className="text-xs text-slate-400">
                Paste this link into your Instagram bio to start tracking clicks.
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-[#0B0B0F] border border-white/10 p-4 mb-5">
            <span className="text-[11px] uppercase tracking-wider text-slate-400 block mb-1.5">
              Personal Tracking URL
            </span>
            <div className="flex items-center gap-2">
              <code className="flex-1 truncate text-sm font-mono text-[#C4B5FD]">
                {publicUrl}
              </code>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 rounded-xl accent-gradient px-3.5 py-2 text-xs font-semibold text-white shadow-glow"
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            {recoveryCodes && (
              <button
                type="button"
                onClick={() => setShowCodesModal(true)}
                className="flex-1 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2.5 text-sm font-medium text-slate-200 hover:bg-white/[0.08] transition"
              >
                View Recovery Codes
              </button>
            )}
            <button
              type="button"
              onClick={() => navigate('/dashboard')}
              className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl accent-gradient px-4 py-2.5 text-sm font-semibold text-white shadow-glow hover:opacity-95 transition"
            >
              <span>Open Dashboard</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0B0B0F] flex flex-col items-center justify-center p-4">
      <Link to="/" className="mb-8">
        <BrandLogo size="lg" />
      </Link>

      <div className="glass-card w-full max-w-md rounded-3xl p-7 border border-white/10">
        <div className="flex items-center gap-3 mb-6">
          <div className="h-10 w-10 rounded-xl bg-[#8B5CF6]/15 border border-[#8B5CF6]/30 flex items-center justify-center text-[#A78BFA]">
            <UserPlus className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-white">Create Account</h1>
            <p className="text-xs text-slate-400">No email address required</p>
          </div>
        </div>

        {error && (
          <div className="mb-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5" htmlFor="reg-user">
              Username
            </label>
            <input
              id="reg-user"
              type="text"
              required
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="e.g. creator_studio"
              className="w-full rounded-xl border border-white/10 bg-[#0B0B0F] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-[#8B5CF6] focus:outline-none"
            />
            <p className="mt-1 text-[11px] text-slate-500">
              3–24 characters: letters, numbers, underscores.
            </p>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5" htmlFor="reg-pass">
              Password
            </label>
            <input
              id="reg-pass"
              type="password"
              required
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters (letters + numbers)"
              className="w-full rounded-xl border border-white/10 bg-[#0B0B0F] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-[#8B5CF6] focus:outline-none"
            />
          </div>

          <div>
            <label
              className="block text-xs font-medium text-slate-300 mb-1.5"
              htmlFor="reg-confirm"
            >
              Confirm Password
            </label>
            <input
              id="reg-confirm"
              type="password"
              required
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter password"
              className="w-full rounded-xl border border-white/10 bg-[#0B0B0F] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-[#8B5CF6] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl accent-gradient py-3 text-sm font-semibold text-white shadow-glow hover:opacity-95 disabled:opacity-60 transition"
          >
            <Lock className="h-4 w-4" />
            <span>{submitting ? 'Creating Account...' : 'Create Account & Generate Link'}</span>
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-white/[0.07] text-center text-xs text-slate-400">
          Already have an account?{' '}
          <Link to="/login" className="text-[#A78BFA] hover:text-white font-semibold">
            Log in
          </Link>
        </div>
      </div>
    </div>
  );
}

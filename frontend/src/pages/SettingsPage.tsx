import { KeyRound, Lock, Shield, Trash2 } from 'lucide-react';
import { FormEvent, useState } from 'react';
import { RecoveryCodesModal } from '../components/RecoveryCodesModal';
import { useAuth } from '../context/AuthContext';
import { ApiError, apiFetch } from '../lib/api';
import type { User } from '../types/api';

export function SettingsPage() {
  const { user, unusedRecoveryCodes, setUser, refreshUser } = useAuth();

  // Password Change State
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [pwMessage, setPwMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Recovery Codes State
  const [regenPassword, setRegenPassword] = useState('');
  const [newCodes, setNewCodes] = useState<string[] | null>(null);
  const [regenError, setRegenError] = useState<string | null>(null);

  // Privacy & Retention State
  const [retentionDays, setRetentionDays] = useState<number>(user?.retentionDays ?? 90);
  const [instagramFilterOnly, setInstagramFilterOnly] = useState<boolean>(
    user?.instagramFilterOnly ?? false
  );
  const [privacyMsg, setPrivacyMsg] = useState<string | null>(null);

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    setPwMessage(null);
    if (newPassword !== confirmNewPassword) {
      setPwMessage({ type: 'err', text: 'New passwords do not match' });
      return;
    }
    try {
      await apiFetch('/api/auth/password', {
        method: 'POST',
        body: { currentPassword, newPassword, confirmNewPassword },
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setPwMessage({ type: 'ok', text: 'Password updated and other sessions signed out.' });
    } catch (err) {
      setPwMessage({
        type: 'err',
        text: err instanceof ApiError ? err.message : 'Failed to change password',
      });
    }
  };

  const handleRegenerateCodes = async (e: FormEvent) => {
    e.preventDefault();
    setRegenError(null);
    try {
      const res = await apiFetch<{ recoveryCodes: string[] }>(
        '/api/auth/recovery-codes/regenerate',
        {
          method: 'POST',
          body: { currentPassword: regenPassword },
        }
      );
      setRegenPassword('');
      setNewCodes(res.recoveryCodes);
      await refreshUser();
    } catch (err) {
      setRegenError(err instanceof ApiError ? err.message : 'Could not regenerate codes');
    }
  };

  const handleSavePrivacy = async (purgeExpiredNow = false) => {
    setPrivacyMsg(null);
    try {
      const res = await apiFetch<{ user: User; purgedEvents: number }>('/api/settings', {
        method: 'PATCH',
        body: { retentionDays, instagramFilterOnly, purgeExpiredNow },
      });
      setUser(res.user);
      setPrivacyMsg(
        purgeExpiredNow
          ? `Settings saved. Purged ${res.purgedEvents} expired event(s).`
          : 'Privacy and retention settings saved.'
      );
    } catch (err) {
      setPrivacyMsg(err instanceof ApiError ? err.message : 'Failed to update settings');
    }
  };

  const handleDeleteAllAnalytics = async () => {
    if (
      !window.confirm(
        'Permanently delete all recorded visit events and submitted visitor handles for your account? This cannot be undone.'
      )
    ) {
      return;
    }
    const res = await apiFetch<{ deletedEvents: number; deletedIdentities: number }>(
      '/api/analytics/data',
      { method: 'DELETE' }
    );
    setPrivacyMsg(
      `Deleted ${res.deletedEvents} visit event(s) and ${res.deletedIdentities} visitor identity record(s).`
    );
  };

  return (
    <div className="space-y-6 max-w-3xl">
      {newCodes && (
        <RecoveryCodesModal
          codes={newCodes}
          title="New Recovery Codes Generated"
          onClose={() => setNewCodes(null)}
        />
      )}

      <div>
        <h1 className="text-2xl font-bold text-white tracking-tight">Settings</h1>
        <p className="text-sm text-slate-400">
          Security, recovery codes, and data retention controls
        </p>
      </div>

      {/* Password Change */}
      <form onSubmit={handleChangePassword} className="glass-card rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <Lock className="h-4 w-4 text-[#A78BFA]" />
          <h2 className="text-base font-bold text-white">Change Password</h2>
        </div>

        {pwMessage && (
          <div
            className={`rounded-xl px-4 py-2.5 text-xs border ${
              pwMessage.type === 'ok'
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
                : 'border-rose-500/30 bg-rose-500/10 text-rose-200'
            }`}
          >
            {pwMessage.text}
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-3">
          <input
            type="password"
            required
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            placeholder="Current password"
            className="rounded-xl border border-white/10 bg-[#0B0B0F] px-3.5 py-2.5 text-sm text-white focus:border-[#8B5CF6] focus:outline-none"
          />
          <input
            type="password"
            required
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="New password"
            className="rounded-xl border border-white/10 bg-[#0B0B0F] px-3.5 py-2.5 text-sm text-white focus:border-[#8B5CF6] focus:outline-none"
          />
          <input
            type="password"
            required
            value={confirmNewPassword}
            onChange={(e) => setConfirmNewPassword(e.target.value)}
            placeholder="Confirm new password"
            className="rounded-xl border border-white/10 bg-[#0B0B0F] px-3.5 py-2.5 text-sm text-white focus:border-[#8B5CF6] focus:outline-none"
          />
        </div>

        <button
          type="submit"
          className="rounded-xl accent-gradient px-4 py-2 text-xs font-semibold text-white shadow-glow"
        >
          Update Password
        </button>
      </form>

      {/* Recovery Codes */}
      <form onSubmit={handleRegenerateCodes} className="glass-card rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <KeyRound className="h-4 w-4 text-amber-400" />
            <h2 className="text-base font-bold text-white">Account Recovery Codes</h2>
          </div>
          <span className="text-xs font-mono text-slate-400">
            {unusedRecoveryCodes} unused code(s)
          </span>
        </div>

        <p className="text-xs text-slate-400">
          Regenerating replaces all previous unused recovery codes. Confirm your current password
          to generate 8 fresh one-time codes.
        </p>

        {regenError && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200">
            {regenError}
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="password"
            required
            value={regenPassword}
            onChange={(e) => setRegenPassword(e.target.value)}
            placeholder="Confirm current password"
            className="flex-1 rounded-xl border border-white/10 bg-[#0B0B0F] px-3.5 py-2.5 text-sm text-white focus:border-[#8B5CF6] focus:outline-none"
          />
          <button
            type="submit"
            className="rounded-xl border border-white/10 bg-white/[0.06] px-4 py-2.5 text-xs font-semibold text-white hover:bg-white/[0.1] transition"
          >
            Regenerate Codes
          </button>
        </div>
      </form>

      {/* Privacy & Data Retention */}
      <div className="glass-card rounded-2xl p-6 space-y-5">
        <div className="flex items-center gap-2.5">
          <Shield className="h-4 w-4 text-emerald-400" />
          <h2 className="text-base font-bold text-white">Privacy &amp; Data Retention</h2>
        </div>

        {privacyMsg && (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-200">
            {privacyMsg}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Analytics Retention Window (days)
            </label>
            <input
              type="number"
              min={7}
              max={365}
              value={retentionDays}
              onChange={(e) => setRetentionDays(Number(e.target.value))}
              className="w-full rounded-xl border border-white/10 bg-[#0B0B0F] px-3.5 py-2 text-sm text-white focus:border-[#8B5CF6] focus:outline-none"
            />
          </div>

          <div className="flex items-end">
            <label className="flex items-center gap-2.5 cursor-pointer rounded-xl border border-white/10 bg-[#0B0B0F] px-3.5 py-2.5 w-full">
              <input
                type="checkbox"
                checked={instagramFilterOnly}
                onChange={(e) => setInstagramFilterOnly(e.target.checked)}
                className="rounded border-white/20 bg-transparent text-[#8B5CF6] focus:ring-[#8B5CF6]"
              />
              <span className="text-xs text-slate-200">
                Default dashboard to Estimated Instagram Traffic
              </span>
            </label>
          </div>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => handleSavePrivacy(false)}
            className="rounded-xl accent-gradient px-4 py-2 text-xs font-semibold text-white shadow-glow"
          >
            Save Preferences
          </button>
          <button
            type="button"
            onClick={() => handleSavePrivacy(true)}
            className="rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-white/[0.08]"
          >
            Save &amp; Purge Older Events
          </button>
        </div>

        <div className="pt-4 border-t border-white/[0.07] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-rose-300">Delete All Analytics Data</h3>
            <p className="text-xs text-slate-400">
              Erase all recorded clicks and voluntarily submitted visitor handles.
            </p>
          </div>
          <button
            type="button"
            onClick={handleDeleteAllAnalytics}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/20 transition"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Delete Data</span>
          </button>
        </div>
      </div>
    </div>
  );
}

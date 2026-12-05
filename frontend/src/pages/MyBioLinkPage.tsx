import {
  Check,
  Copy,
  ExternalLink,
  Info,
  Link2,
  Plus,
  Power,
  RefreshCw,
} from 'lucide-react';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { ApiError, apiFetch } from '../lib/api';
import type { TrackingLink } from '../types/api';

export function MyBioLinkPage() {
  const [links, setLinks] = useState<TrackingLink[]>([]);
  const [loading, setLoading] = useState(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [newLabel, setNewLabel] = useState('');
  const [error, setError] = useState<string | null>(null);

  const loadLinks = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ links: TrackingLink[] }>('/api/links/me');
      setLinks(res.links);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadLinks();
  }, [loadLinks]);

  const getPublicUrl = (slug: string) => `${window.location.origin}/u/${slug}`;

  const handleCopy = async (link: TrackingLink) => {
    await navigator.clipboard.writeText(getPublicUrl(link.slug));
    setCopiedId(link.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleToggle = async (link: TrackingLink) => {
    setBusyId(link.id);
    setError(null);
    try {
      const res = await apiFetch<{ link: TrackingLink }>(`/api/links/${link.id}`, {
        method: 'PATCH',
        body: { enabled: !link.enabled },
      });
      setLinks((prev) => prev.map((l) => (l.id === link.id ? res.link : l)));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to update link');
    } finally {
      setBusyId(null);
    }
  };

  const handleRotate = async (link: TrackingLink) => {
    if (
      !window.confirm(
        'Regenerating this link will invalidate the previous URL. Update your Instagram bio after rotating. Continue?'
      )
    ) {
      return;
    }
    setBusyId(link.id);
    setError(null);
    try {
      const res = await apiFetch<{ link: TrackingLink }>(`/api/links/${link.id}/rotate`, {
        method: 'POST',
      });
      setLinks((prev) => prev.map((l) => (l.id === link.id ? res.link : l)));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to rotate link');
    } finally {
      setBusyId(null);
    }
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const res = await apiFetch<{ link: TrackingLink }>('/api/links', {
        method: 'POST',
        body: { label: newLabel.trim() || 'Instagram Bio' },
      });
      setLinks((prev) => [...prev, res.link]);
      setNewLabel('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not create link');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white tracking-tight">My Bio Link</h1>
        <p className="text-sm text-slate-400">
          Copy, pause, re-enable, or rotate your personal tracking link
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
          {error}
        </div>
      )}

      {loading ? (
        <div className="glass-card rounded-2xl p-8 text-center text-sm text-slate-400">
          Loading tracking links...
        </div>
      ) : (
        <div className="space-y-4">
          {links.map((link) => {
            const url = getPublicUrl(link.slug);
            const busy = busyId === link.id;
            return (
              <div key={link.id} className="glass-card rounded-2xl p-5 sm:p-6">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex items-center gap-2.5">
                      <Link2 className="h-4 w-4 text-[#A78BFA]" />
                      <h2 className="text-base font-bold text-white">{link.label}</h2>
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold border ${
                          link.enabled
                            ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                            : 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                        }`}
                      >
                        {link.enabled ? 'Enabled' : 'Disabled'}
                      </span>
                    </div>

                    <div className="rounded-xl bg-[#0B0B0F] border border-white/[0.07] px-3.5 py-2.5 flex items-center justify-between gap-2">
                      <code className="truncate font-mono text-xs sm:text-sm text-[#C4B5FD]">
                        {url}
                      </code>
                      <a
                        href={`/u/${link.slug}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-slate-400 hover:text-white shrink-0"
                        title="Open visitor page in new tab"
                      >
                        <ExternalLink className="h-4 w-4" />
                      </a>
                    </div>

                    <p className="text-xs text-slate-500">
                      Recorded clicks: <span className="text-slate-300 font-mono">{link.totalEvents ?? 0}</span>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleCopy(link)}
                      className="inline-flex items-center gap-1.5 rounded-xl accent-gradient px-4 py-2 text-xs font-semibold text-white shadow-glow"
                    >
                      {copiedId === link.id ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      <span>{copiedId === link.id ? 'Copied' : 'Copy Link'}</span>
                    </button>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleToggle(link)}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                        link.enabled
                          ? 'border-rose-500/30 bg-rose-500/10 text-rose-200 hover:bg-rose-500/20'
                          : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/20'
                      }`}
                    >
                      <Power className="h-3.5 w-3.5" />
                      <span>{link.enabled ? 'Disable' : 'Enable'}</span>
                    </button>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleRotate(link)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-white/[0.08] transition"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>Regenerate</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Optional Additional Link */}
      {links.length < 5 && (
        <form
          onSubmit={handleCreate}
          className="glass-card rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center gap-3"
        >
          <input
            type="text"
            value={newLabel}
            onChange={(e) => setNewLabel(e.target.value)}
            placeholder="New link label (e.g. Story Highlight)"
            className="flex-1 rounded-xl border border-white/10 bg-[#0B0B0F] px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:border-[#8B5CF6] focus:outline-none"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#8B5CF6]/40 bg-[#8B5CF6]/15 px-4 py-2 text-xs font-semibold text-[#C4B5FD] hover:bg-[#8B5CF6]/25 transition"
          >
            <Plus className="h-4 w-4" />
            <span>Create Additional Link</span>
          </button>
        </form>
      )}

      {/* Honest Limitations Guide */}
      <div className="rounded-2xl border border-indigo-500/20 bg-indigo-500/[0.07] p-5 text-xs text-slate-300 space-y-2">
        <div className="flex items-center gap-2 font-semibold text-indigo-300">
          <Info className="h-4 w-4" />
          <span>How Instagram Bio Traffic Detection Works (and Its Limits)</span>
        </div>
        <p className="leading-relaxed text-slate-400">
          When someone taps your link inside the Instagram app, Instagram usually opens its in-app
          browser or passes an <code className="text-slate-200">l.instagram.com</code> referrer.
          However, if a visitor copies your URL into Chrome/Safari, uses privacy blockers, or
          strips referrer headers, InstaTrace classifies the click honestly as{' '}
          <strong className="text-slate-200">Direct</strong> or{' '}
          <strong className="text-slate-200">Unknown</strong> rather than guessing.
        </p>
      </div>
    </div>
  );
}

import { motion } from 'framer-motion';
import {
  AtSign,
  Check,
  Copy,
  EyeOff,
  Filter,
  Info,
  Instagram,
  MousePointerClick,
  Repeat,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { SourceBreakdownCard } from '../components/Charts/SourceBreakdownCard';
import { TimelineChart } from '../components/Charts/TimelineChart';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import type { OverviewResponse, TimelineResponse, TrackingLink } from '../types/api';

export function DashboardOverviewPage() {
  const { user } = useAuth();
  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [timeline, setTimeline] = useState<TimelineResponse | null>(null);
  const [links, setLinks] = useState<TrackingLink[]>([]);
  const [instagramOnly, setInstagramOnly] = useState(user?.instagramFilterOnly ?? false);
  const [loading, setLoading] = useState(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [ov, tl, ln] = await Promise.all([
        apiFetch<OverviewResponse>(
          `/api/analytics/overview?days=30&instagramOnly=${instagramOnly}`
        ),
        apiFetch<TimelineResponse>(
          `/api/analytics/timeline?days=14&granularity=daily&instagramOnly=${instagramOnly}`
        ),
        apiFetch<{ links: TrackingLink[] }>('/api/links/me'),
      ]);
      setOverview(ov);
      setTimeline(tl);
      setLinks(ln.links);
    } finally {
      setLoading(false);
    }
  }, [instagramOnly]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const primaryLink = links[0];
  const primaryPublicUrl = primaryLink
    ? `${window.location.origin}/u/${primaryLink.slug}`
    : null;

  const copyLink = async (link: TrackingLink) => {
    const url = `${window.location.origin}/u/${link.slug}`;
    await navigator.clipboard.writeText(url);
    setCopiedId(link.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const m = overview?.metrics;

  const statCards = [
    {
      label: 'Total Link Clicks',
      value: m?.totalClicks ?? 0,
      sub: 'Bot-filtered clicks (30d)',
      icon: MousePointerClick,
      accent: 'text-[#A78BFA]',
    },
    {
      label: 'Approx. Unique Visitors',
      value: m?.approximateUniqueVisitors ?? 0,
      sub: 'Distinct browser IDs',
      icon: Users,
      accent: 'text-indigo-300',
    },
    {
      label: 'Returning Browser Visitors',
      value: m?.returningVisitors ?? 0,
      sub: '2+ visits from same browser',
      icon: Repeat,
      accent: 'text-sky-300',
    },
    {
      label: 'Est. Instagram Visits',
      value: m?.estimatedInstagramVisits ?? 0,
      sub: 'In-app browser or IG referral',
      icon: Instagram,
      accent: 'text-pink-300',
    },
    {
      label: 'Anonymous Visits',
      value: m?.anonymousVisits ?? 0,
      sub: 'No handle submitted',
      icon: EyeOff,
      accent: 'text-slate-300',
    },
    {
      label: 'Submitted IG Handles',
      value: m?.submittedHandlesCount ?? 0,
      sub: 'Voluntary user-provided',
      icon: AtSign,
      accent: 'text-emerald-300',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header + Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Overview</h1>
          <p className="text-sm text-slate-400">
            Last 30 days of privacy-conscious bio-link traffic
          </p>
        </div>

        <button
          type="button"
          onClick={() => setInstagramOnly((v) => !v)}
          className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
            instagramOnly
              ? 'border-[#8B5CF6]/50 bg-[#8B5CF6]/20 text-white'
              : 'border-white/10 bg-[#15151D] text-slate-300 hover:bg-[#1B1B26]'
          }`}
        >
          <Filter className="h-3.5 w-3.5" />
          <span>
            {instagramOnly ? 'Showing Estimated IG Traffic' : 'Filter: Estimated IG Only'}
          </span>
        </button>
      </div>

      {/* Quick Bio Link Banner */}
      {primaryLink && primaryPublicUrl && (
        <div className="glass-card rounded-2xl p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Your Bio Tracking Link
              </span>
              <span
                className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold border ${
                  primaryLink.enabled
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                    : 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                }`}
              >
                {primaryLink.enabled ? 'Active' : 'Disabled'}
              </span>
            </div>
            <p className="truncate font-mono text-sm text-[#C4B5FD]">{primaryPublicUrl}</p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => copyLink(primaryLink)}
              className="inline-flex items-center gap-1.5 rounded-xl accent-gradient px-4 py-2 text-xs font-semibold text-white shadow-glow"
            >
              {copiedId === primaryLink.id ? (
                <Check className="h-3.5 w-3.5" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span>{copiedId === primaryLink.id ? 'Copied!' : 'Copy Link'}</span>
            </button>
            <Link
              to="/dashboard/link"
              className="rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-white/[0.08] transition"
            >
              Manage
            </Link>
          </div>
        </div>
      )}

      {/* Instagram Estimation Disclaimer */}
      {instagramOnly && (
        <div className="rounded-2xl border border-indigo-500/25 bg-indigo-500/10 px-4 py-3 text-xs text-indigo-200 flex items-start gap-2.5">
          <Info className="h-4 w-4 shrink-0 mt-0.5 text-indigo-400" />
          <span>
            Showing <strong>estimated Instagram-origin traffic</strong> based on best-effort
            referrer and in-app browser signals. Users who copy and paste links into external
            browsers or strip referrers appear under Direct or Unknown.
          </span>
        </div>
      )}

      {/* Metric Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {statCards.map((card, i) => {
          const Icon = card.icon;
          return (
            <motion.div
              key={card.label}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, delay: i * 0.04 }}
              className="glass-card rounded-2xl p-5"
            >
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-medium text-slate-400">{card.label}</span>
                <Icon className={`h-4 w-4 ${card.accent}`} />
              </div>
              <div className="text-3xl font-extrabold font-mono text-white">
                {loading ? '—' : card.value.toLocaleString()}
              </div>
              <p className="mt-1 text-xs text-slate-500">{card.sub}</p>
            </motion.div>
          );
        })}
      </div>

      {/* Charts Row */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="glass-card rounded-2xl p-5 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-white">Recent Activity (14 Days)</h2>
              <p className="text-xs text-slate-400">Daily link clicks over time</p>
            </div>
            <Link
              to="/dashboard/analytics"
              className="text-xs font-semibold text-[#A78BFA] hover:text-white"
            >
              Deep Analytics →
            </Link>
          </div>
          <TimelineChart series={timeline?.series ?? []} metric="totalClicks" />
        </div>

        <div className="glass-card rounded-2xl p-5">
          <h2 className="text-base font-bold text-white mb-1">Traffic Sources</h2>
          <p className="text-xs text-slate-400 mb-5">Best-effort origin classification</p>
          <SourceBreakdownCard breakdown={overview?.sourceBreakdown ?? []} />
        </div>
      </div>
    </div>
  );
}

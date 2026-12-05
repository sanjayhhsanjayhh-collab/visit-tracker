import { Filter, Gamepad2, Percent, Trophy } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { SourceBreakdownCard } from '../components/Charts/SourceBreakdownCard';
import { TimelineChart } from '../components/Charts/TimelineChart';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import type { TimelineResponse, TrackingLink } from '../types/api';

export function AnalyticsPage() {
  const { user } = useAuth();
  const [granularity, setGranularity] = useState<'daily' | 'weekly'>('daily');
  const [days, setDays] = useState<number>(14);
  const [instagramOnly, setInstagramOnly] = useState(user?.instagramFilterOnly ?? false);
  const [metric, setMetric] = useState<
    'totalClicks' | 'uniqueVisitors' | 'returningVisitors' | 'estimatedInstagramVisits'
  >('totalClicks');
  const [selectedLinkId, setSelectedLinkId] = useState<string>('');
  const [links, setLinks] = useState<TrackingLink[]>([]);
  const [data, setData] = useState<TimelineResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void apiFetch<{ links: TrackingLink[] }>('/api/links/me').then((res) => setLinks(res.links));
  }, []);

  const loadTimeline = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        days: String(days),
        granularity,
        instagramOnly: String(instagramOnly),
      });
      if (selectedLinkId) params.set('linkId', selectedLinkId);

      const res = await apiFetch<TimelineResponse>(`/api/analytics/timeline?${params.toString()}`);
      setData(res);
    } finally {
      setLoading(false);
    }
  }, [days, granularity, instagramOnly, selectedLinkId]);

  useEffect(() => {
    void loadTimeline();
  }, [loadTimeline]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Analytics</h1>
          <p className="text-sm text-slate-400">
            Daily &amp; weekly trends, returning visitors, and game engagement
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {links.length > 1 && (
            <select
              value={selectedLinkId}
              onChange={(e) => setSelectedLinkId(e.target.value)}
              className="rounded-xl border border-white/10 bg-[#15151D] px-3 py-2 text-xs text-white focus:border-[#8B5CF6] focus:outline-none"
            >
              <option value="">All Bio Links</option>
              {links.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.label} (/u/{l.slug})
                </option>
              ))}
            </select>
          )}

          <div className="inline-flex rounded-xl border border-white/10 bg-[#15151D] p-1">
            {(['daily', 'weekly'] as const).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGranularity(g)}
                className={`rounded-lg px-3 py-1 text-xs font-semibold capitalize transition ${
                  granularity === g ? 'bg-[#8B5CF6] text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                {g}
              </button>
            ))}
          </div>

          <select
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
            className="rounded-xl border border-white/10 bg-[#15151D] px-3 py-2 text-xs text-white focus:border-[#8B5CF6] focus:outline-none"
          >
            <option value={7}>Last 7 days</option>
            <option value={14}>Last 14 days</option>
            <option value={30}>Last 30 days</option>
            <option value={90}>Last 90 days</option>
          </select>

          <button
            type="button"
            onClick={() => setInstagramOnly((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
              instagramOnly
                ? 'border-[#8B5CF6]/50 bg-[#8B5CF6]/20 text-white'
                : 'border-white/10 bg-[#15151D] text-slate-300'
            }`}
          >
            <Filter className="h-3.5 w-3.5" />
            <span>Est. IG Only</span>
          </button>
        </div>
      </div>

      {/* Main Chart */}
      <div className="glass-card rounded-2xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div>
            <h2 className="text-base font-bold text-white">Visits Over Time</h2>
            <p className="text-xs text-slate-400">
              {loading ? 'Refreshing...' : `Showing ${data?.series.length ?? 0} ${granularity} intervals`}
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {[
              { key: 'totalClicks', label: 'Clicks' },
              { key: 'uniqueVisitors', label: 'Unique' },
              { key: 'returningVisitors', label: 'Returning' },
              { key: 'estimatedInstagramVisits', label: 'Est. IG' },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setMetric(tab.key as typeof metric)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium border transition ${
                  metric === tab.key
                    ? 'border-[#8B5CF6]/50 bg-[#8B5CF6]/20 text-[#C4B5FD]'
                    : 'border-white/10 bg-white/[0.03] text-slate-400 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <TimelineChart series={data?.series ?? []} metric={metric} />
      </div>

      {/* Bottom Row: Breakdown + Game Interactions */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="glass-card rounded-2xl p-6">
          <h2 className="text-base font-bold text-white mb-1">Traffic Source Breakdown</h2>
          <p className="text-xs text-slate-400 mb-5">
            Referrer &amp; user-agent classification for the selected period
          </p>
          <SourceBreakdownCard breakdown={data?.sourceBreakdown ?? []} />
        </div>

        <div className="glass-card rounded-2xl p-6">
          <h2 className="text-base font-bold text-white mb-1">Snake &amp; Ball Engagement</h2>
          <p className="text-xs text-slate-400 mb-5">
            How visitors interact with the mini-game on your bio link
          </p>

          <div className="grid grid-cols-2 gap-4">
            <div className="rounded-2xl bg-[#0B0B0F] border border-white/[0.07] p-4">
              <div className="flex items-center gap-2 text-xs text-slate-400 mb-1.5">
                <Gamepad2 className="h-4 w-4 text-[#A78BFA]" />
                <span>Games Started</span>
              </div>
              <p className="text-2xl font-extrabold font-mono text-white">
                {data?.gameMetrics.totalGamesStarted ?? 0}
              </p>
            </div>

            <div className="rounded-2xl bg-[#0B0B0F] border border-white/[0.07] p-4">
              <div className="flex items-center gap-2 text-xs text-slate-400 mb-1.5">
                <Percent className="h-4 w-4 text-sky-400" />
                <span>Engagement Rate</span>
              </div>
              <p className="text-2xl font-extrabold font-mono text-white">
                {data?.gameMetrics.engagementRate ?? 0}%
              </p>
            </div>

            <div className="rounded-2xl bg-[#0B0B0F] border border-white/[0.07] p-4">
              <div className="flex items-center gap-2 text-xs text-slate-400 mb-1.5">
                <Trophy className="h-4 w-4 text-amber-400" />
                <span>Top Visitor Score</span>
              </div>
              <p className="text-2xl font-extrabold font-mono text-amber-300">
                {data?.gameMetrics.highScore ?? 0}
              </p>
            </div>

            <div className="rounded-2xl bg-[#0B0B0F] border border-white/[0.07] p-4">
              <div className="flex items-center gap-2 text-xs text-slate-400 mb-1.5">
                <Gamepad2 className="h-4 w-4 text-emerald-400" />
                <span>Average Score</span>
              </div>
              <p className="text-2xl font-extrabold font-mono text-emerald-300">
                {data?.gameMetrics.averageScore ?? 0}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

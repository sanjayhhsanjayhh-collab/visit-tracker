import { BadgeCheck, Filter, Search, UserCheck } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { getTrafficSourceMeta } from '../components/Charts/SourceBreakdownCard';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import type { VisitorRow } from '../types/api';

function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function VisitorsPage() {
  const { user } = useAuth();
  const [visitors, setVisitors] = useState<VisitorRow[]>([]);
  const [search, setSearch] = useState('');
  const [instagramOnly, setInstagramOnly] = useState(user?.instagramFilterOnly ?? false);
  const [loading, setLoading] = useState(true);

  const loadVisitors = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        instagramOnly: String(instagramOnly),
      });
      if (search.trim()) {
        params.set('search', search.trim());
      }
      const res = await apiFetch<{ visitors: VisitorRow[] }>(
        `/api/analytics/visitors?${params.toString()}`
      );
      setVisitors(res.visitors);
    } finally {
      setLoading(false);
    }
  }, [instagramOnly, search]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadVisitors();
    }, 200);
    return () => window.clearTimeout(timer);
  }, [loadVisitors]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Visitors</h1>
          <p className="text-sm text-slate-400">
            Browser-level visitor records and voluntarily submitted Instagram handles
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search handle or ID..."
              className="rounded-xl border border-white/10 bg-[#15151D] pl-9 pr-3.5 py-2 text-xs text-white placeholder-slate-500 focus:border-[#8B5CF6] focus:outline-none"
            />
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
            <span>{instagramOnly ? 'Estimated IG Only' : 'All Traffic'}</span>
          </button>
        </div>
      </div>

      <div className="glass-card rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="border-b border-white/[0.08] bg-white/[0.02] text-xs uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-4 py-3.5 font-semibold">Visitor Identifier</th>
                <th className="px-4 py-3.5 font-semibold">Instagram Username</th>
                <th className="px-4 py-3.5 font-semibold">Verification Status</th>
                <th className="px-4 py-3.5 font-semibold">Total Visits</th>
                <th className="px-4 py-3.5 font-semibold">First Visit</th>
                <th className="px-4 py-3.5 font-semibold">Last Visit</th>
                <th className="px-4 py-3.5 font-semibold">Traffic Source</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                    Loading visitor records...
                  </td>
                </tr>
              ) : visitors.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                    No visitor activity recorded yet.
                  </td>
                </tr>
              ) : (
                visitors.map((row) => {
                  const sourceMeta = getTrafficSourceMeta(row.trafficSource);
                  return (
                    <tr key={`${row.trackingLinkId}:${row.visitorId}`} className="hover:bg-white/[0.02]">
                      <td className="px-4 py-3.5 font-mono text-xs text-slate-200">
                        {row.visitorIdentifier}
                      </td>
                      <td className="px-4 py-3.5">
                        {row.instagramUsername ? (
                          <span className="font-semibold text-[#C4B5FD]">
                            @{row.instagramUsername}
                          </span>
                        ) : (
                          <span className="text-slate-500 italic">Anonymous</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        {row.verificationStatus === 'VERIFIED' ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300">
                            <BadgeCheck className="h-3 w-3" />
                            Verified
                          </span>
                        ) : row.verificationStatus === 'USER_PROVIDED' ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-medium text-amber-200">
                            <UserCheck className="h-3 w-3" />
                            User-provided
                          </span>
                        ) : (
                          <span className="text-slate-500 text-xs">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 font-mono font-semibold text-white">
                        {row.totalVisits}
                      </td>
                      <td className="px-4 py-3.5 text-slate-400 whitespace-nowrap text-xs">
                        {formatDateTime(row.firstVisit)}
                      </td>
                      <td className="px-4 py-3.5 text-slate-300 whitespace-nowrap text-xs">
                        {formatDateTime(row.lastVisit)}
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${sourceMeta.badgeClass}`}
                        >
                          {sourceMeta.label}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

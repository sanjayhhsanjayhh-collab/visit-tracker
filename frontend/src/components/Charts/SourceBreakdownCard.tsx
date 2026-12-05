import type { TrafficSource } from '../../types/api';

const SOURCE_META: Record<
  TrafficSource,
  { label: string; colorClass: string; badgeClass: string }
> = {
  INSTAGRAM_IN_APP: {
    label: 'Instagram In-App Browser (Est.)',
    colorClass: 'bg-gradient-to-r from-[#8B5CF6] to-pink-500',
    badgeClass: 'text-purple-300 bg-purple-500/15 border-purple-500/30',
  },
  INSTAGRAM_REFERRAL: {
    label: 'Instagram Referral (Est.)',
    colorClass: 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6]',
    badgeClass: 'text-indigo-300 bg-indigo-500/15 border-indigo-500/30',
  },
  DIRECT: {
    label: 'Direct / Copied Link',
    colorClass: 'bg-sky-500',
    badgeClass: 'text-sky-300 bg-sky-500/15 border-sky-500/30',
  },
  OTHER_REFERRAL: {
    label: 'Other Referral',
    colorClass: 'bg-emerald-500',
    badgeClass: 'text-emerald-300 bg-emerald-500/15 border-emerald-500/30',
  },
  UNKNOWN: {
    label: 'Unknown Source',
    colorClass: 'bg-slate-500',
    badgeClass: 'text-slate-300 bg-slate-500/15 border-slate-500/30',
  },
};

export function getTrafficSourceMeta(source: TrafficSource) {
  return SOURCE_META[source] ?? SOURCE_META.UNKNOWN;
}

export function SourceBreakdownCard({
  breakdown,
}: {
  breakdown: Array<{ source: TrafficSource; count: number }>;
}) {
  const total = breakdown.reduce((sum, item) => sum + item.count, 0);

  return (
    <div className="space-y-3.5">
      {breakdown.length === 0 ? (
        <p className="text-sm text-slate-400 py-8 text-center">
          No visits recorded yet. Share your tracking link to see source breakdowns.
        </p>
      ) : (
        breakdown
          .slice()
          .sort((a, b) => b.count - a.count)
          .map((row) => {
            const meta = getTrafficSourceMeta(row.source);
            const pct = total > 0 ? Math.round((row.count / total) * 100) : 0;
            return (
              <div key={row.source}>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="text-slate-200 font-medium">{meta.label}</span>
                  <span className="font-mono text-slate-400">
                    {row.count} ({pct}%)
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-white/[0.06] overflow-hidden">
                  <div
                    className={`h-full rounded-full ${meta.colorClass} transition-all duration-500`}
                    style={{ width: `${Math.max(pct, 3)}%` }}
                  />
                </div>
              </div>
            );
          })
      )}
    </div>
  );
}

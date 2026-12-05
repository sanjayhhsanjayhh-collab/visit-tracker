import { Link2Off } from 'lucide-react';
import { Link } from 'react-router-dom';
import { BrandLogo } from '../components/BrandLogo';

export function DisabledLinkPage({ notFound = false }: { notFound?: boolean }) {
  return (
    <div className="min-h-screen bg-[#0B0B0F] text-slate-100 flex flex-col items-center justify-center p-4">
      <Link to="/" className="mb-8">
        <BrandLogo />
      </Link>

      <div className="glass-card w-full max-w-md rounded-3xl p-8 text-center border border-white/10">
        <div className="mx-auto h-14 w-14 rounded-2xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-400 mb-4">
          <Link2Off className="h-7 w-7" />
        </div>
        <h1 className="text-xl font-bold text-white">
          {notFound ? 'Bio Link Not Found' : 'Bio Link Temporarily Disabled'}
        </h1>
        <p className="mt-2.5 text-sm text-slate-400 leading-relaxed">
          {notFound
            ? 'This InstaTrace URL does not exist or may have been rotated by its owner.'
            : 'The owner of this link has paused it. Please check back later.'}
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-xl border border-white/10 bg-white/[0.05] px-5 py-2.5 text-xs font-semibold text-white hover:bg-white/[0.1] transition"
          >
            Learn about InstaTrace
          </Link>
        </div>
      </div>
    </div>
  );
}

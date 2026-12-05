import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { BrandLogo } from '../components/BrandLogo';

export function PrivacyTermsPage() {
  return (
    <div className="min-h-screen bg-[#0B0B0F] text-slate-200 py-10 px-4">
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex items-center justify-between">
          <Link to="/">
            <BrandLogo />
          </Link>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back Home</span>
          </Link>
        </div>

        <div className="glass-card rounded-3xl p-6 sm:p-8 space-y-6">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-white">Privacy Policy &amp; Terms</h1>
              <p className="text-xs text-slate-400">
                Transparency for link owners and bio-link visitors
              </p>
            </div>
          </div>

          <section className="space-y-2 text-sm text-slate-300 leading-relaxed">
            <h2 className="text-base font-bold text-white">1. What InstaTrace Collects</h2>
            <p>
              InstaTrace records basic first-party visit events when someone opens a tracking link:
              visit timestamp, best-effort traffic source classification (from standard HTTP
              referrer and browser user-agent strings), Snake &amp; Ball game interactions, and a
              random first-party browser identifier stored in <code className="text-[#C4B5FD]">localStorage</code>.
            </p>
          </section>

          <section className="space-y-2 text-sm text-slate-300 leading-relaxed">
            <h2 className="text-base font-bold text-white">
              2. No Invasive Fingerprinting or Automatic Identity Claims
            </h2>
            <p>
              InstaTrace never uses canvas/audio/hardware fingerprinting and never claims to
              automatically identify who viewed an Instagram profile. Unique visitor counts are
              approximate browser counts: clearing browser storage or switching browsers creates a
              new identifier.
            </p>
          </section>

          <section className="space-y-2 text-sm text-slate-300 leading-relaxed">
            <h2 className="text-base font-bold text-white">
              3. Voluntary Instagram Username Sharing
            </h2>
            <p>
              Visitors playing the Snake &amp; Ball game may optionally enter their Instagram handle
              after checking an explicit consent box. Submitted handles are clearly labeled as{' '}
              <strong className="text-white">User-provided</strong> (self-reported, unverified) and
              can be withdrawn by the visitor or deleted by the link owner at any time.
            </p>
          </section>

          <section className="space-y-2 text-sm text-slate-300 leading-relaxed">
            <h2 className="text-base font-bold text-white">4. Account Security &amp; Retention</h2>
            <p>
              Owner accounts require only a username and password (no email required), hashed with
              Argon2id and protected with HTTP-only session cookies, CSRF tokens, and one-time
              recovery codes. Owners can configure retention windows and delete all analytics data
              from Settings.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}

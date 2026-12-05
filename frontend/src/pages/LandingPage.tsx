import { motion } from 'framer-motion';
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Gamepad2,
  Instagram,
  Link2,
  Lock,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { BrandLogo } from '../components/BrandLogo';
import { useAuth } from '../context/AuthContext';

export function LandingPage() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-[#0B0B0F] text-slate-100 relative overflow-hidden">
      {/* Ambient gradient glow */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-40 left-1/2 -translate-x-1/2 h-[420px] w-[760px] rounded-full bg-[#8B5CF6]/15 blur-[130px]" />
        <div className="absolute bottom-0 right-0 h-[340px] w-[500px] rounded-full bg-[#6366F1]/10 blur-[120px]" />
      </div>

      {/* Header */}
      <header className="relative z-10 border-b border-white/[0.06] bg-[#0B0B0F]/80 backdrop-blur-md">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link to="/">
            <BrandLogo />
          </Link>
          <nav className="flex items-center gap-3">
            <Link
              to="/privacy"
              className="hidden sm:inline-block text-sm text-slate-400 hover:text-white transition px-3 py-1.5"
            >
              Privacy &amp; Terms
            </Link>
            {user ? (
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-2 rounded-xl accent-gradient px-4 py-2 text-sm font-semibold text-white shadow-glow hover:opacity-95 transition"
              >
                <span>Open Dashboard</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2 text-sm font-medium text-slate-200 hover:bg-white/[0.08] transition"
                >
                  Log in
                </Link>
                <Link
                  to="/register"
                  className="rounded-xl accent-gradient px-4 py-2 text-sm font-semibold text-white shadow-glow hover:opacity-95 transition"
                >
                  Create Account
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>

      {/* Hero */}
      <main className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 pt-16 pb-24">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="text-center max-w-3xl mx-auto"
        >
          <div className="inline-flex items-center gap-2 rounded-full border border-[#8B5CF6]/30 bg-[#8B5CF6]/10 px-3.5 py-1.5 text-xs font-medium text-[#C4B5FD] mb-6">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Privacy-Conscious Bio Link Analytics</span>
          </div>

          <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight text-white leading-[1.08]">
            Understand Your{' '}
            <span className="accent-text">Bio Link Traffic.</span>
          </h1>

          <p className="mt-5 text-base sm:text-lg text-slate-300 leading-relaxed">
            Create a private tracking link for your Instagram bio, give visitors an instant
            Snake &amp; Ball mini-game experience, and view clean click analytics without
            invasive tracking or false identity claims.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
            <Link
              to={user ? '/dashboard' : '/register'}
              className="inline-flex items-center gap-2 rounded-2xl accent-gradient px-6 py-3.5 text-sm sm:text-base font-semibold text-white shadow-glow hover:opacity-95 transition"
            >
              <span>{user ? 'Go to Dashboard' : 'Get Your Bio Link'}</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/login"
              className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-[#15151D] px-6 py-3.5 text-sm sm:text-base font-medium text-slate-200 hover:bg-[#1B1B26] transition"
            >
              <span>Existing Account</span>
            </Link>
          </div>

          <p className="mt-4 text-xs text-slate-500">
            No email required · Argon2id security · One-click link disable &amp; rotation
          </p>
        </motion.div>

        {/* Feature Cards */}
        <div className="mt-20 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[
            {
              icon: Link2,
              title: 'Instant Personal Bio Link',
              desc: 'Sign up with just a username and password to receive a persistent tracking URL you can copy, pause, or rotate anytime.',
            },
            {
              icon: Instagram,
              title: 'Best-Effort Instagram Signals',
              desc: 'Estimates Instagram in-app browser and referral traffic using transparent browser signals—never making impossible viewer claims.',
            },
            {
              icon: Gamepad2,
              title: 'Playable Snake & Ball Page',
              desc: 'Visitors land on a sleek, mobile-ready Snake & Ball game with keyboard and touch controls plus local high scores.',
            },
            {
              icon: BarChart3,
              title: 'Private Owner Dashboard',
              desc: 'Track total clicks, approximate unique browser visitors, returning visitors, daily/weekly trends, and game engagement.',
            },
            {
              icon: ShieldCheck,
              title: 'Voluntary Handle Sharing',
              desc: 'Visitors may optionally enter their Instagram username with explicit consent, clearly labeled as user-provided.',
            },
            {
              icon: Lock,
              title: 'Privacy & Data Controls',
              desc: 'No invasive device fingerprinting, automatic bot filtering, configurable data retention, and instant data deletion.',
            },
          ].map((feat, idx) => {
            const Icon = feat.icon;
            return (
              <motion.div
                key={feat.title}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, delay: 0.08 * idx }}
                className="glass-card rounded-2xl p-6"
              >
                <div className="h-10 w-10 rounded-xl bg-[#8B5CF6]/15 border border-[#8B5CF6]/30 flex items-center justify-center text-[#A78BFA] mb-4">
                  <Icon className="h-5 w-5" />
                </div>
                <h2 className="text-base font-bold text-white">{feat.title}</h2>
                <p className="mt-2 text-sm text-slate-400 leading-relaxed">{feat.desc}</p>
              </motion.div>
            );
          })}
        </div>

        {/* Honest Transparency Banner */}
        <div className="mt-14 glass-card rounded-3xl p-6 sm:p-8 border border-[#6366F1]/25">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-400">
                <CheckCircle2 className="h-4 w-4" />
                <span>Honest Analytics Commitment</span>
              </div>
              <h3 className="text-xl font-bold text-white">
                Built for Legitimate Bio-Link Insights
              </h3>
              <p className="text-sm text-slate-300 leading-relaxed">
                Instagram does not expose who viewed your profile. InstaTrace strictly measures
                clicks on your shared bio link using standard referrer and user-agent headers, and
                only records Instagram usernames that visitors voluntarily submit with consent.
              </p>
            </div>
            <Link
              to="/privacy"
              className="shrink-0 rounded-xl border border-white/10 bg-white/[0.05] px-5 py-3 text-sm font-semibold text-white hover:bg-white/[0.1] transition text-center"
            >
              Read Privacy Policy
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}

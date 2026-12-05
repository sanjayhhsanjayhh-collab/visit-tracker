import { AtSign, CheckCircle2, Info, ShieldCheck, Trash2 } from 'lucide-react';
import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { BrandLogo } from '../components/BrandLogo';
import { SnakeGame } from '../components/Game/SnakeGame';
import { ApiError, apiFetch } from '../lib/api';
import { getAnonymousVisitorId, getVisitorSessionKey } from '../lib/visitorId';
import type { VerificationStatus } from '../types/api';
import { DisabledLinkPage } from './DisabledLinkPage';

interface SavedIdentity {
  submittedInstagramHandle: string;
  verificationStatus: VerificationStatus;
  consentTimestamp: string;
}

export function VisitorGamePage() {
  const { slug } = useParams<{ slug: string }>();

  const [linkState, setLinkState] = useState<'loading' | 'active' | 'disabled' | 'not_found'>(
    'loading'
  );
  const [visitId, setVisitId] = useState<string | null>(null);
  const [visitorId] = useState<string>(() => getAnonymousVisitorId());
  const [sessionKey] = useState<string>(() => getVisitorSessionKey());

  // Optional Instagram Handle Form
  const [handleInput, setHandleInput] = useState('');
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [savedIdentity, setSavedIdentity] = useState<SavedIdentity | null>(null);
  const [declinedIdentity, setDeclinedIdentity] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [savingHandle, setSavingHandle] = useState(false);

  const gameStartedSentRef = useRef(false);
  const lastReportedScoreRef = useRef(0);

  useEffect(() => {
    if (!slug) {
      setLinkState('not_found');
      return;
    }

    let cancelled = false;

    async function initVisit() {
      try {
        const status = await apiFetch<{ exists: boolean; enabled: boolean }>(
          `/api/u/${encodeURIComponent(slug!)}`,
          { requireCsrf: false }
        );

        if (cancelled) return;
        if (!status.exists) {
          setLinkState('not_found');
          return;
        }
        if (!status.enabled) {
          setLinkState('disabled');
          return;
        }

        setLinkState('active');

        const trackRes = await apiFetch<{
          visitId: string;
          existingIdentity: SavedIdentity | null;
        }>(`/api/track/${encodeURIComponent(slug!)}`, {
          method: 'POST',
          requireCsrf: false,
          body: {
            anonymousVisitorId: visitorId,
            sessionKey,
            clientReferrer: document.referrer || null,
          },
        });

        if (cancelled) return;
        setVisitId(trackRes.visitId);
        if (trackRes.existingIdentity) {
          setSavedIdentity(trackRes.existingIdentity);
        }
      } catch (err) {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 404) {
          setLinkState('not_found');
        } else if (err instanceof ApiError && err.status === 403) {
          setLinkState('disabled');
        } else {
          setLinkState('not_found');
        }
      }
    }

    void initVisit();
    return () => {
      cancelled = true;
    };
  }, [slug, visitorId, sessionKey]);

  const handleGameStart = useCallback(() => {
    if (!slug || gameStartedSentRef.current) return;
    gameStartedSentRef.current = true;
    void apiFetch('/api/game/score', {
      method: 'POST',
      requireCsrf: false,
      body: {
        slug,
        visitId: visitId ?? undefined,
        anonymousVisitorId: visitorId,
        gameStarted: true,
        gameScore: lastReportedScoreRef.current,
      },
    }).catch(() => {});
  }, [slug, visitId, visitorId]);

  const handleScoreChange = useCallback(
    (score: number, isGameOver: boolean) => {
      if (!slug) return;
      if (score > lastReportedScoreRef.current || isGameOver) {
        lastReportedScoreRef.current = Math.max(lastReportedScoreRef.current, score);
        void apiFetch('/api/game/score', {
          method: 'POST',
          requireCsrf: false,
          body: {
            slug,
            visitId: visitId ?? undefined,
            anonymousVisitorId: visitorId,
            gameStarted: true,
            gameScore: lastReportedScoreRef.current,
          },
        }).catch(() => {});
      }
    },
    [slug, visitId, visitorId]
  );

  const handleSubmitHandle = async (e: FormEvent) => {
    e.preventDefault();
    if (!slug) return;
    setFormError(null);
    setSavingHandle(true);
    try {
      const res = await apiFetch<{ identity: SavedIdentity }>('/api/visitor/identity', {
        method: 'POST',
        requireCsrf: false,
        body: {
          slug,
          anonymousVisitorId: visitorId,
          instagramHandle: handleInput,
          consentAccepted,
        },
      });
      setSavedIdentity(res.identity);
      setHandleInput('');
    } catch (err) {
      if (err instanceof ApiError) {
        const firstDetail = err.details ? Object.values(err.details).flat()[0] : undefined;
        setFormError(firstDetail || err.message);
      } else {
        setFormError('Unable to save username.');
      }
    } finally {
      setSavingHandle(false);
    }
  };

  const handleRemoveIdentity = async () => {
    if (!slug) return;
    await apiFetch('/api/visitor/identity', {
      method: 'DELETE',
      requireCsrf: false,
      body: { slug, anonymousVisitorId: visitorId },
    });
    setSavedIdentity(null);
  };

  if (linkState === 'loading') {
    return (
      <div className="min-h-screen bg-[#0B0B0F] flex items-center justify-center text-sm text-slate-400">
        Loading game...
      </div>
    );
  }

  if (linkState === 'not_found') {
    return <DisabledLinkPage notFound />;
  }

  if (linkState === 'disabled') {
    return <DisabledLinkPage />;
  }

  return (
    <div className="min-h-screen bg-[#0B0B0F] text-slate-100 py-6 px-4">
      <div className="mx-auto max-w-xl space-y-5">
        {/* Compact Visitor Header */}
        <div className="flex items-center justify-between">
          <BrandLogo size="sm" />
          <Link
            to="/privacy"
            className="text-xs text-slate-400 hover:text-slate-200 transition"
          >
            Privacy Notice
          </Link>
        </div>

        {/* Playable Snake & Ball Game */}
        <SnakeGame onGameStart={handleGameStart} onScoreChange={handleScoreChange} />

        {/* Optional Instagram Username Card */}
        <div className="glass-card rounded-3xl p-5 sm:p-6">
          {savedIdentity ? (
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0" />
                  <div>
                    <p className="text-sm font-bold text-white">
                      Shared @{savedIdentity.submittedInstagramHandle}
                    </p>
                    <p className="text-xs text-slate-400">
                      Status:{' '}
                      <span className="text-amber-300 font-medium">
                        {savedIdentity.verificationStatus === 'VERIFIED'
                          ? 'Verified username'
                          : 'User-provided username (unverified)'}
                      </span>
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleRemoveIdentity}
                  className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs text-slate-300 hover:text-rose-300 transition"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Withdraw</span>
                </button>
              </div>
              <p className="text-[11px] text-slate-400">
                You opted in to associate this self-reported Instagram handle with your link visit.
                You can withdraw it anytime above.
              </p>
            </div>
          ) : declinedIdentity ? (
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" />
                <span>Playing anonymously. No Instagram handle was shared.</span>
              </div>
              <button
                type="button"
                onClick={() => setDeclinedIdentity(false)}
                className="text-xs font-semibold text-[#A78BFA] hover:text-white shrink-0"
              >
                Share handle
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmitHandle} className="space-y-3.5">
              <div className="flex items-start gap-2.5">
                <div className="h-9 w-9 rounded-xl bg-[#8B5CF6]/15 border border-[#8B5CF6]/30 flex items-center justify-center text-[#A78BFA] shrink-0">
                  <AtSign className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-white">
                    Want to show your Instagram username?
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                    Optional: Enter your handle below so the link owner knows you visited. It will
                    be displayed as a <strong className="text-slate-300">user-provided</strong>{' '}
                    (unverified) handle in their visit analytics.
                  </p>
                </div>
              </div>

              {formError && (
                <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs text-rose-200">
                  {formError}
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="text"
                  value={handleInput}
                  onChange={(e) => setHandleInput(e.target.value)}
                  placeholder="@your_instagram"
                  className="flex-1 rounded-xl border border-white/10 bg-[#0B0B0F] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-[#8B5CF6] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={savingHandle || !consentAccepted}
                  className="rounded-xl accent-gradient px-4 py-2.5 text-xs font-semibold text-white shadow-glow disabled:opacity-50 transition"
                >
                  {savingHandle ? 'Saving...' : 'Share Handle'}
                </button>
              </div>

              <label className="flex items-start gap-2 cursor-pointer text-[11px] text-slate-400">
                <input
                  type="checkbox"
                  checked={consentAccepted}
                  onChange={(e) => setConsentAccepted(e.target.checked)}
                  className="mt-0.5 rounded border-white/20 bg-transparent text-[#8B5CF6] focus:ring-[#8B5CF6]"
                />
                <span>
                  I consent to associating my voluntarily entered Instagram username with this bio
                  link visit.
                </span>
              </label>

              <div className="flex items-center justify-between pt-2 border-t border-white/[0.06]">
                <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                  <Info className="h-3 w-3" />
                  <span>Totally optional</span>
                </span>
                <button
                  type="button"
                  onClick={() => setDeclinedIdentity(true)}
                  className="text-xs font-medium text-slate-400 hover:text-white transition"
                >
                  No thanks, play anonymously
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

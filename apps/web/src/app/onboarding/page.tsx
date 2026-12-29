'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CheckCircle2, SkipForward } from 'lucide-react';
import { Role, ROLE_DISPLAY_NAMES } from '@campusone/shared-types';
import { GlobalImageCropper } from '../../components/media/GlobalImageCropper';
import { apiFetch } from '../../lib/api';
import { ROLE_HOME_ROUTES } from '../../registry/screens';

const STEPS = [
  '1. Confirm Information',
  '2. Verify Email & Mobile',
  '3. Password & Status',
  '4. Account Security',
  '5. Notifications',
  '6. Profile Image',
  '7. Open Workspace',
];

interface OnboardingResponse {
  user: { id: string; fullName: string; email: string; role: Role; secondaryRoles: Role[]; mfaEnabled: boolean };
  progress: { currentStep: number; completedSteps: string[]; completedAt?: string | null };
  contact: { countryCode?: string; mobileNumber?: string | null; preferredChannel?: string } | null;
}

export default function OnboardingPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<OnboardingResponse | null>(null);
  const [step, setStep] = useState(1);
  const [completed, setCompleted] = useState<string[]>([]);
  const [mobile, setMobile] = useState('');
  const [preferredChannel, setPreferredChannel] = useState('IN_APP');
  const [googleLinks, setGoogleLinks] = useState<Array<{ id: string; verifiedEmail: string }>>([]);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<OnboardingResponse>('/identity/onboarding')
      .then((res) => {
        setData(res);
        setStep(res.progress?.currentStep || 1);
        setCompleted(res.progress?.completedSteps || []);
        setMobile(res.contact?.mobileNumber || '');
        setPreferredChannel(res.contact?.preferredChannel || 'IN_APP');
        return apiFetch<Array<{ id: string; verifiedEmail: string }>>('/identity/google/links').then(setGoogleLinks).catch(() => {});
      })
      .catch(() => {
        router.replace('/login');
      })
      .finally(() => setLoading(false));
  }, [router]);

  async function saveAndAdvance(nextStep: number, markDone = false, skip = false) {
    const key = `step${step}`;
    const nextCompleted = completed.includes(key) ? completed : [...completed, key];
    setCompleted(nextCompleted);
    setStep(nextStep);
    setMsg(null);
    try {
      await apiFetch('/identity/onboarding', {
        method: 'PATCH',
        body: JSON.stringify({
          currentStep: nextStep,
          completedSteps: nextCompleted,
          complete: markDone,
          skip,
        }),
      });
      if (step === 2 && mobile.trim()) {
        await apiFetch('/communications/contacts', {
          method: 'PATCH',
          body: JSON.stringify({ mobileNumber: mobile.trim(), sameAsMobile: true }),
        });
      }
      if (step === 5) {
        await apiFetch('/communications/contacts', {
          method: 'PATCH',
          body: JSON.stringify({ preferredChannel }),
        });
      }
      setMsg('Progress saved automatically.');
      if (markDone || skip) {
        const home = data?.user.role ? ROLE_HOME_ROUTES[data.user.role] : '/student';
        router.push(data?.user.secondaryRoles?.length ? '/workspaces' : home);
      }
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Unable to save step');
    }
  }

  if (loading || !data) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-bg p-6 text-sm text-muted">
        Preparing your CampusOne onboarding checklist...
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-bg px-4 py-8 text-text">
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-border bg-surface p-5">
          <div>
            <h1 className="font-display text-2xl font-bold text-text">First-Time Workspace Setup</h1>
            <p className="text-xs text-muted">
              Welcome, <strong>{data.user.fullName}</strong> &bull; {ROLE_DISPLAY_NAMES[data.user.role]}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void saveAndAdvance(7, false, true)}
            className="inline-flex items-center gap-1.5 rounded-[10px] border border-border bg-bg px-3.5 py-2 text-xs font-semibold text-text hover:border-primary"
          >
            <SkipForward className="h-3.5 w-3.5" aria-hidden="true" />
            Skip Setup &amp; Open Portal
          </button>
        </div>

        {/* 7-Step Progress Bar */}
        <nav aria-label="Onboarding steps" className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
          {STEPS.map((label, idx) => {
            const num = idx + 1;
            const active = step === num;
            const done = completed.includes(`step${num}`);
            return (
              <button
                key={label}
                type="button"
                onClick={() => setStep(num)}
                className={`rounded-[10px] border p-2 text-left text-[11px] font-semibold transition ${
                  active
                    ? 'border-primary bg-selected text-primary'
                    : done
                      ? 'border-success/40 bg-green-50 text-success'
                      : 'border-border bg-surface text-muted'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span>Step {num}</span>
                  {done && <CheckCircle2 className="h-3 w-3" aria-hidden="true" />}
                </div>
                <div className="mt-0.5 truncate">{label.replace(/^\d+\.\s*/, '')}</div>
              </button>
            );
          })}
        </nav>

        <section className="rounded-[10px] border border-border bg-surface p-6 shadow-sm">
          {step === 1 && (
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-text">Confirm Your Institutional Details</h2>
              <p className="text-xs text-muted">Pre-loaded directly from campus registry records — no retyping required.</p>
              <dl className="grid gap-3 rounded-[10px] border border-border bg-bg p-4 text-sm sm:grid-cols-2">
                <div><dt className="text-xs text-muted">Full Name</dt><dd className="font-semibold text-text">{data.user.fullName}</dd></div>
                <div><dt className="text-xs text-muted">Institutional Email</dt><dd className="font-semibold text-text">{data.user.email}</dd></div>
                <div><dt className="text-xs text-muted">Primary Role</dt><dd className="font-semibold text-primary">{ROLE_DISPLAY_NAMES[data.user.role]}</dd></div>
                <div><dt className="text-xs text-muted">MFA Security</dt><dd className="font-semibold text-text">{data.user.mfaEnabled ? 'Enabled' : 'Recommended for Staff/Admin'}</dd></div>
              </dl>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-text">Verify Email &amp; Mobile Number</h2>
              <div>
                <label htmlFor="ob-mob" className="block text-xs font-medium text-text">Mobile Number (+91)</label>
                <input id="ob-mob" value={mobile} onChange={(e) => setMobile(e.target.value)} placeholder="+91 98400 00000" className="mt-1 w-full rounded-[10px] border border-border bg-bg px-3 py-2 text-sm" />
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-3">
              <h2 className="text-lg font-bold text-text">Password Status Confirmed</h2>
              <p className="text-xs text-muted">Your account password uses Argon2id protection. You can update it anytime inside Profile &amp; Security.</p>
              <Link href="/profile" className="inline-block rounded-[10px] border border-border bg-bg px-4 py-2 text-xs font-semibold text-primary hover:underline">
                Open Change Password Settings
              </Link>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-3">
              <h2 className="text-lg font-bold text-text">Account Security &amp; Connected Sign-In</h2>
              <p className="text-xs text-muted">
                Connected Google accounts: <strong>{googleLinks.length}</strong> ({googleLinks.map((g) => g.verifiedEmail).join(', ') || 'None linked yet'}).
              </p>
              <p className="text-xs text-muted">You can link Google Sign-In or set up TOTP Authenticator inside Profile &amp; Security after opening your portal.</p>
            </div>
          )}

          {step === 5 && (
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-text">Notification &amp; Communication Preferences</h2>
              <label htmlFor="ob-ch" className="block text-xs font-medium text-text">Default Preferred Channel</label>
              <select id="ob-ch" value={preferredChannel} onChange={(e) => setPreferredChannel(e.target.value)} className="w-full rounded-[10px] border border-border bg-bg px-3 py-2 text-sm">
                <option value="IN_APP">In-App Inbox (Fastest, Free)</option>
                <option value="PUSH">Mobile Push Notification</option>
                <option value="EMAIL">Verified Email</option>
                <option value="WHATSAPP">WhatsApp Business Alerts</option>
              </select>
            </div>
          )}

          {step === 6 && (
            <div className="space-y-3">
              <h2 className="text-lg font-bold text-text">Profile Photo (Optional WebP Crop)</h2>
              <GlobalImageCropper entityType="PROFILE_PICTURE" entityId={data.user.id} defaultAspect="1:1" />
            </div>
          )}

          {step === 7 && (
            <div className="space-y-3 text-center">
              <h2 className="text-lg font-bold text-text">Ready to Open Your Workspace</h2>
              <p className="text-xs text-muted">Click below to finish setup and enter your CampusOne workspace.</p>
            </div>
          )}

          {msg && <div role="status" className="mt-4 rounded-[10px] border border-success/30 bg-green-50 px-3 py-2 text-xs text-success">{msg}</div>}

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
            <button
              type="button"
              disabled={step <= 1}
              onClick={() => setStep((s) => Math.max(1, s - 1))}
              className="rounded-[10px] border border-border bg-bg px-4 py-2 text-xs font-semibold text-text disabled:opacity-40"
            >
              Previous
            </button>
            <div className="flex items-center gap-2">
              {step < 7 && (
                <>
                  <button
                    type="button"
                    onClick={() => void saveAndAdvance(step + 1)}
                    className="rounded-[10px] border border-border bg-surface px-4 py-2 text-xs font-semibold text-muted hover:text-text"
                  >
                    Skip Optional Step
                  </button>
                  <button
                    type="button"
                    onClick={() => void saveAndAdvance(step + 1)}
                    className="rounded-[10px] bg-primary px-5 py-2 text-xs font-semibold text-white"
                  >
                    Save &amp; Continue
                  </button>
                </>
              )}
              {step === 7 && (
                <button
                  type="button"
                  onClick={() => void saveAndAdvance(7, true, false)}
                  className="rounded-[10px] bg-primary px-6 py-2.5 text-sm font-semibold text-white"
                >
                  Open My Workspace
                </button>
              )}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}

'use client';

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Accessibility, Volume2, X } from 'lucide-react';
import { apiFetch } from '../../lib/api';

export interface AccessibilityState {
  largerText: boolean;
  highContrast: boolean;
  reducedMotion: boolean;
  relaxedSpacing: boolean;
  strongFocus: boolean;
  simpleLayout: boolean;
  readAloud: boolean;
  language: string;
}

const DEFAULT_A11Y: AccessibilityState = {
  largerText: false,
  highContrast: false,
  reducedMotion: false,
  relaxedSpacing: false,
  strongFocus: false,
  simpleLayout: false,
  readAloud: false,
  language: 'en',
};

interface A11yContextValue {
  prefs: AccessibilityState;
  openPanel: () => void;
  updatePrefs: (patch: Partial<AccessibilityState>) => Promise<void>;
  speakPageSummary: () => void;
}

export const AccessibilityContext = createContext<A11yContextValue>({
  prefs: DEFAULT_A11Y,
  openPanel: () => {},
  updatePrefs: async () => {},
  speakPageSummary: () => {},
});

export function useAccessibility() {
  return useContext(AccessibilityContext);
}

export function AccessibilityProvider({ children }: { children: React.ReactNode }) {
  const [prefs, setPrefs] = useState<AccessibilityState>(DEFAULT_A11Y);
  const [panelOpen, setPanelOpen] = useState(false);
  const lastFocusedRef = useRef<HTMLElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('campusone_a11y_prefs');
      if (saved) setPrefs((prev) => ({ ...prev, ...JSON.parse(saved) }));
    } catch {
      // Ignore storage access restriction
    }
    apiFetch<Partial<AccessibilityState>>('/identity/accessibility')
      .then((server) => {
        if (server && typeof server.largerText === 'boolean') {
          setPrefs((prev) => ({ ...prev, ...server }));
        }
      })
      .catch(() => {
        // Public unauthenticated view keeps local preferences
      });
  }, []);

  useEffect(() => {
    const html = document.documentElement;
    html.classList.toggle('a11y-large-text', prefs.largerText);
    html.classList.toggle('a11y-high-contrast', prefs.highContrast);
    html.classList.toggle('a11y-reduced-motion', prefs.reducedMotion);
    html.classList.toggle('a11y-relaxed-leading', prefs.relaxedSpacing);
    html.classList.toggle('a11y-strong-focus', prefs.strongFocus);
    html.classList.toggle('a11y-simple-layout', prefs.simpleLayout);
    html.lang = prefs.language || 'en';
    try {
      localStorage.setItem('campusone_a11y_prefs', JSON.stringify(prefs));
    } catch {
      // Ignore storage limit
    }
  }, [prefs]);

  const updatePrefs = useCallback(async (patch: Partial<AccessibilityState>) => {
    setPrefs((prev) => ({ ...prev, ...patch }));
    try {
      await apiFetch('/identity/accessibility', { method: 'PATCH', body: JSON.stringify(patch) });
    } catch {
      // Keep local update active for guest screens
    }
  }, []);

  const openPanel = useCallback(() => {
    lastFocusedRef.current = document.activeElement as HTMLElement | null;
    setPanelOpen(true);
  }, []);

  const closePanel = useCallback(() => {
    setPanelOpen(false);
    setTimeout(() => lastFocusedRef.current?.focus(), 0);
  }, []);

  useEffect(() => {
    if (!panelOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closePanel();
    };
    window.addEventListener('keydown', onKey);
    panelRef.current?.focus();
    return () => window.removeEventListener('keydown', onKey);
  }, [panelOpen, closePanel]);

  const speakPageSummary = useCallback(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const h1 = document.querySelector('h1')?.textContent || document.title;
    const firstP = document.querySelector('main p')?.textContent || '';
    const u = new SpeechSynthesisUtterance(`${h1}. ${firstP.slice(0, 220)}`);
    u.lang = prefs.language === 'ta' ? 'ta-IN' : 'en-IN';
    window.speechSynthesis.speak(u);
  }, [prefs.language]);

  return (
    <AccessibilityContext.Provider value={{ prefs, openPanel, updatePrefs, speakPageSummary }}>
      {children}

      {/* Accessible Modal Drawer for WCAG 2.2 AA Preferences */}
      {panelOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-end bg-black/40 p-4"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) closePanel();
          }}
        >
          <div
            ref={panelRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby="a11y-modal-title"
            className="campus-drawer-enter max-h-[92vh] w-full max-w-md overflow-y-auto rounded-[10px] border border-border bg-surface p-6 text-text shadow-xl focus:outline-none"
          >
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div className="flex items-center gap-2">
                <Accessibility className="h-5 w-5 text-primary" aria-hidden="true" />
                <h2 id="a11y-modal-title" className="text-base font-bold text-text">
                  Accessibility &amp; Display Settings
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close accessibility settings"
                onClick={closePanel}
                className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] border border-border text-muted hover:bg-hover hover:text-text"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-3 text-xs text-muted">
              CampusOne works natively with NVDA, VoiceOver, TalkBack, and full keyboard navigation. Toggle visual helpers anytime below.
            </p>

            <div className="mt-4 space-y-2.5">
              {(
                [
                  ['largerText', 'Larger text size (19px base)', 'Scales typography smoothly without clipping layouts.'],
                  ['highContrast', 'High contrast surfaces & borders', 'Enforces sharp black-on-white contrast & bold borders.'],
                  ['reducedMotion', 'Reduced motion & transitions', 'Disables slide animations cleanly.'],
                  ['relaxedSpacing', 'Increased line height & letter spacing', 'Improves reading clarity for long tables & forms.'],
                  ['strongFocus', 'Enhanced keyboard focus outline', 'Thick maroon ring around the active control.'],
                  ['simpleLayout', 'Simplified view (hide helper tips)', 'Collapses non-essential descriptive hints.'],
                ] as const
              ).map(([key, label, hint]) => (
                <label
                  key={key}
                  className="flex cursor-pointer items-start justify-between gap-3 rounded-[10px] border border-border bg-bg p-3"
                >
                  <div>
                    <div className="text-xs font-semibold text-text">{label}</div>
                    <div className="text-[11px] text-muted">{hint}</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={Boolean(prefs[key])}
                    onChange={(e) => void updatePrefs({ [key]: e.target.checked })}
                    className="mt-1 h-4 w-4 accent-primary"
                  />
                </label>
              ))}

              <div className="rounded-[10px] border border-border bg-bg p-3">
                <label htmlFor="a11y-lang" className="block text-xs font-semibold text-text">
                  Interface Language
                </label>
                <select
                  id="a11y-lang"
                  value={prefs.language}
                  onChange={(e) => void updatePrefs({ language: e.target.value })}
                  className="mt-1.5 w-full rounded-[10px] border border-border bg-surface px-3 py-2 text-sm text-text"
                >
                  <option value="en">English (India)</option>
                  <option value="ta">Tamil / Regional Metadata Support</option>
                </select>
              </div>

              <div className="flex items-center justify-between gap-2 rounded-[10px] border border-border bg-bg p-3">
                <div>
                  <div className="text-xs font-semibold text-text">Read Page Summary Aloud</div>
                  <div className="text-[11px] text-muted">Uses local browser speech synthesis without cloud calls.</div>
                </div>
                <button
                  type="button"
                  onClick={speakPageSummary}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-[10px] bg-primary px-3 py-1.5 text-xs font-semibold text-white"
                >
                  <Volume2 className="h-4 w-4" aria-hidden="true" />
                  Read Aloud
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </AccessibilityContext.Provider>
  );
}

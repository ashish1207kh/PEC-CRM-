'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { BookCheck, CalendarCheck2, GraduationCap } from 'lucide-react';

const ROLES = ['Student', 'Faculty', 'Admissions'] as const;

const TASKS = [
  'Find the outstanding fee balance for this semester.',
  'Save a draft score of 84 out of 100 for Nila.',
  'Schedule a campus visit for Arjun on Friday.',
];

const SUBTITLES = [
  'Check your semester balance',
  'Enter an assessment mark',
  'Plan an applicant visit',
];

const MENUS = [
  ['Attendance', 'Marks', 'Fees'],
  ['My classes', 'Assessments', 'Timetable'],
  ['Campaigns', 'Enquiries', 'Reports'],
];

const TARGET_IDX = [2, 1, 1];

const STATIC_ITEMS: Record<number, Record<number, string>> = {
  0: { 0: 'Attendance · 86%', 1: 'Mathematics · 77 / 100' },
  1: { 0: 'Computer Science · Section A', 2: 'Next class · 10 am, room 201' },
  2: { 0: 'Open day · 18 enquiries', 2: '4 visits scheduled this week' },
};

const DONE_BANNERS = [
  'Balance found · ₹12,500',
  'Draft saved · Nila, 84/100',
  'Visit scheduled · Arjun, Friday',
];

export default function TryWorkspacePage() {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const summaryRef = useRef<HTMLTextAreaElement>(null);

  const [view, setView] = useState<'home' | 'desk' | 'feedback'>('home');
  const [roleIdx, setRoleIdx] = useState<number>(0);
  const [selectedItem, setSelectedItem] = useState<number | null>(null);
  const [inputVal, setInputVal] = useState<string>('');
  const [taskError, setTaskError] = useState<string>('');
  const [startedAt, setStartedAt] = useState<number>(0);
  const [elapsedSec, setElapsedSec] = useState<number>(0);
  const [tries, setTries] = useState<number>(0);
  const [done, setDone] = useState<boolean>(false);

  const [device, setDevice] = useState<string>('Laptop');
  const [rating, setRating] = useState<string>('');
  const [note, setNote] = useState<string>('');
  const [summaryText, setSummaryText] = useState<string>('');
  const [copyStatus, setCopyStatus] = useState<string>('');
  const [canShare, setCanShare] = useState<boolean>(false);

  useEffect(() => {
    setDevice(typeof window !== 'undefined' && window.innerWidth < 640 ? 'Phone' : 'Laptop');
    setCanShare(typeof navigator !== 'undefined' && typeof navigator.share === 'function');
  }, []);

  function focusTop() {
    window.scrollTo(0, 0);
    setTimeout(() => headingRef.current?.focus(), 0);
  }

  function goHome() {
    setView('home');
    setSelectedItem(null);
    setInputVal('');
    setTaskError('');
    setSummaryText('');
    setCopyStatus('');
    focusTop();
  }

  function beginRole(idx: number) {
    setRoleIdx(idx);
    setStartedAt(Date.now());
    setDone(false);
    setTries(0);
    setSelectedItem(null);
    setInputVal('');
    setTaskError('');
    setRating('');
    setNote('');
    setSummaryText('');
    setCopyStatus('');
    setView('desk');
    focusTop();
  }

  function openMenuItem(idx: number) {
    setTries((t) => t + 1);
    setSelectedItem(idx);
    setTaskError('');
  }

  function openFeedback(completed: boolean) {
    setDone(completed);
    setElapsedSec(Math.max(1, Math.round((Date.now() - startedAt) / 1000)));
    setSummaryText('');
    setCopyStatus('');
    setView('feedback');
    focusTop();
  }

  function finishTask() {
    if (roleIdx === 1 && inputVal.trim() !== '84') {
      setTaskError('Check the task and try again.');
      return;
    }
    if (roleIdx === 2 && inputVal !== 'Friday') {
      setTaskError('Check the task and try again.');
      return;
    }
    openFeedback(true);
  }

  function handlePrepareFeedback(e: React.FormEvent) {
    e.preventDefault();
    const details = `${ROLES[roleIdx]} · ${done ? 'Completed' : 'Stuck'} · ${elapsedSec}s · ${tries} menu selections`;
    const msg = ['Campusone trial', details, device, rating, note].join('\n');
    setSummaryText(msg);
    setCopyStatus('');
    setTimeout(() => summaryRef.current?.focus(), 20);
  }

  async function handleCopy() {
    if (!summaryText) return;
    try {
      await navigator.clipboard.writeText(summaryText);
      setCopyStatus('Copied. Paste it into your reply.');
    } catch {
      summaryRef.current?.select();
      setCopyStatus('Copy the selected text.');
    }
  }

  const detailsLine = `${ROLES[roleIdx]} · ${done ? 'Completed' : 'Stuck'} · ${elapsedSec}s · ${tries} menu selections`;

  return (
    <div className="min-h-screen bg-[#f5f6fa] text-[#1b1832]">
      <header className="border-b border-[#ddd] bg-white">
        <nav className="mx-auto flex max-w-[1020px] flex-wrap items-center justify-between gap-3 px-[5%] py-4">
          <div className="flex items-center gap-4">
            <Link href="/" className="text-[21px] font-bold tracking-tight text-[#981a1e]">
              Campusone
            </Link>
            <span className="hidden text-xs text-[#55576b] sm:inline">Interactive Usability Trial</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={goHome}
              className="min-h-[44px] rounded-[10px] border border-[#d3d3dc] bg-white px-4 py-2 text-sm font-semibold transition hover:border-[#981a1e]"
            >
              Workspaces
            </button>
            <Link
              href="/book-demo"
              className="inline-flex min-h-[44px] items-center rounded-[10px] bg-[#981a1e] px-4 py-2 text-sm font-semibold text-white"
            >
              Book Demo
            </Link>
          </div>
        </nav>
      </header>

      <main className="mx-auto max-w-[1020px] px-[5%] py-5">
        {view === 'home' && (
          <div className="space-y-5">
            <section className="relative overflow-hidden rounded-[16px] bg-[#281a38] p-6 text-white sm:p-9">
              <small className="mb-4 block text-xs font-bold tracking-[0.09em] text-[#ffbb91]">
                USABILITY TRIAL · 3 MINUTES
              </small>
              <h1 ref={headingRef} tabIndex={-1} className="mb-3 text-3xl font-bold tracking-tight outline-none sm:text-5xl">
                Try Campusone
              </h1>
              <p className="max-w-[460px] text-sm text-[#ebe3f1] sm:text-base">
                Choose a role and try one task without help. Then tell us what felt easy or confusing.
              </p>
              <svg
                viewBox="0 0 240 154"
                fill="none"
                stroke="#ffbc93"
                strokeWidth="3"
                aria-hidden="true"
                className="pointer-events-none absolute bottom-0 right-[3%] hidden w-[31%] md:block"
              >
                <path d="M8 151h224M26 140h188M34 130h172M39 120V67h162v53M30 58l90-43 90 43zM120 15V1h27v9h-27M52 67v54m12-54v54m22-54v54m12-54v54m44-54v54m12-54v54m22-54v54m12-54v54M110 130V94a10 10 0 0120 0v36" />
                <circle cx="120" cy="42" r="7" />
              </svg>
            </section>

            <section className="rounded-[16px] border border-[#e0e0e9] bg-white p-6">
              <h2 className="mb-4 text-xl font-bold">Choose a workspace</h2>
              <div className="grid gap-3.5 md:grid-cols-3">
                {[GraduationCap, BookCheck, CalendarCheck2].map((Icon, idx) => (
                  <button
                    key={ROLES[idx]}
                    type="button"
                    onClick={() => beginRole(idx)}
                    className="grid gap-3 rounded-[14px] border border-[#d3d3dc] bg-white p-5 text-left text-lg font-semibold transition hover:border-[#981a1e] focus-visible:outline-2 focus-visible:outline-[#981a1e]"
                  >
                    <span
                      className={`inline-flex h-11 w-11 items-center justify-center rounded-[12px] ${
                        idx === 0
                          ? 'bg-[#faeaea] text-[#981a1e]'
                          : idx === 1
                            ? 'bg-[#dff4ef] text-[#185e55]'
                            : 'bg-[#fff0d9] text-[#864106]'
                      }`}
                    >
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span>{ROLES[idx]}</span>
                    <small className="text-sm font-normal text-[#55576b]">{SUBTITLES[idx]}</small>
                  </button>
                ))}
              </div>
              <p className="mt-4 text-xs text-[#55576b]">
                Fictional data only. No login required. Changes reset when you restart a task. Avoid entering personal information.
              </p>
            </section>
          </div>
        )}

        {view === 'desk' && (
          <div className="space-y-4">
            <article className="rounded-[16px] border border-[#eedac7] bg-[#fff4e8] p-5 text-sm">
              <strong>Your task</strong>
              <p className="mt-1 text-[#1b1832]">{TASKS[roleIdx]}</p>
            </article>

            <section className="rounded-[16px] border border-[#e0e0e9] bg-white p-6">
              <h1 ref={headingRef} tabIndex={-1} className="text-3xl font-bold tracking-tight outline-none">
                {ROLES[roleIdx]}
              </h1>
              <p className="mt-1 text-sm text-[#55576b]">Lakeview College · Demo</p>

              <div className="my-5 grid gap-3 md:grid-cols-3">
                {MENUS[roleIdx].map((label, idx) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => openMenuItem(idx)}
                    className={`min-h-[46px] rounded-[10px] border px-4 py-2.5 text-sm font-semibold transition ${
                      selectedItem === idx
                        ? 'border-[#981a1e] bg-[#faeaea] text-[#981a1e]'
                        : 'border-[#d3d3dc] bg-white hover:border-[#981a1e]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div aria-live="polite" className="min-h-[40px] space-y-3 pt-2">
                {selectedItem !== null && selectedItem !== TARGET_IDX[roleIdx] && (
                  <p className="text-sm font-medium text-[#1b1832]">
                    {STATIC_ITEMS[roleIdx]?.[selectedItem] || ''}
                  </p>
                )}

                {selectedItem === TARGET_IDX[roleIdx] && roleIdx === 0 && (
                  <div className="space-y-3 rounded-[10px] border border-slate-200 bg-[#F8FAFC] p-4">
                    <p className="text-sm text-[#55576b]">Semester fee ₹45,000 · Paid ₹32,500</p>
                    <h2 className="text-xl font-bold text-[#0F172A]">Outstanding ₹12,500</h2>
                    <button
                      type="button"
                      onClick={finishTask}
                      className="min-h-[46px] rounded-[10px] bg-[#981a1e] px-5 py-2.5 text-sm font-semibold text-white"
                    >
                      I found the balance
                    </button>
                  </div>
                )}

                {selectedItem === TARGET_IDX[roleIdx] && roleIdx === 1 && (
                  <div className="max-w-sm space-y-3 rounded-[10px] border border-slate-200 bg-[#F8FAFC] p-4">
                    <h2 className="text-lg font-bold">Nila · Mathematics</h2>
                    <label className="block text-sm font-semibold">
                      Score out of 100
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={inputVal}
                        onChange={(e) => setInputVal(e.target.value)}
                        className="mt-1.5 block min-h-[46px] w-full rounded-[10px] border border-[#d3d3dc] bg-white px-3.5 py-2 text-base font-normal"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={finishTask}
                      className="min-h-[46px] rounded-[10px] bg-[#981a1e] px-5 py-2.5 text-sm font-semibold text-white"
                    >
                      Save draft
                    </button>
                  </div>
                )}

                {selectedItem === TARGET_IDX[roleIdx] && roleIdx === 2 && (
                  <div className="max-w-sm space-y-3 rounded-[10px] border border-slate-200 bg-[#F8FAFC] p-4">
                    <h2 className="text-lg font-bold">Arjun · Computer Science</h2>
                    <label className="block text-sm font-semibold">
                      Campus visit
                      <select
                        value={inputVal}
                        onChange={(e) => setInputVal(e.target.value)}
                        className="mt-1.5 block min-h-[46px] w-full rounded-[10px] border border-[#d3d3dc] bg-white px-3.5 py-2 text-base font-normal"
                      >
                        <option value="">Choose day</option>
                        <option value="Thursday">Thursday</option>
                        <option value="Friday">Friday</option>
                        <option value="Saturday">Saturday</option>
                      </select>
                    </label>
                    <button
                      type="button"
                      onClick={finishTask}
                      className="min-h-[46px] rounded-[10px] bg-[#981a1e] px-5 py-2.5 text-sm font-semibold text-white"
                    >
                      Schedule visit
                    </button>
                  </div>
                )}

                {taskError && (
                  <p role="alert" className="text-sm font-semibold text-[#981a1e]">
                    {taskError}
                  </p>
                )}
              </div>
            </section>

            <button
              type="button"
              onClick={() => openFeedback(false)}
              className="min-h-[46px] rounded-[10px] border border-[#d3d3dc] bg-white px-4 py-2 text-sm font-semibold hover:border-[#981a1e]"
            >
              I’m stuck · Give feedback
            </button>
          </div>
        )}

        {view === 'feedback' && (
          <section className="space-y-4 rounded-[16px] border border-[#e0e0e9] bg-white p-6">
            <p className="text-sm font-bold text-[#126656]">
              {done ? DONE_BANNERS[roleIdx] : 'Thanks for flagging where you got stuck.'}
            </p>
            <h1 ref={headingRef} tabIndex={-1} className="text-3xl font-bold outline-none">
              How did it feel?
            </h1>
            <p className="text-sm text-[#55576b]">{detailsLine}</p>

            <form onSubmit={handlePrepareFeedback} className="space-y-4">
              <label className="block text-sm font-semibold">
                Device
                <select
                  value={device}
                  onChange={(e) => setDevice(e.target.value)}
                  className="mt-1.5 block min-h-[46px] w-full rounded-[10px] border border-[#d3d3dc] bg-white px-3.5 py-2 font-normal"
                >
                  <option>Phone</option>
                  <option>Laptop</option>
                  <option>Tablet</option>
                  <option>Other</option>
                </select>
              </label>

              <label className="block text-sm font-semibold">
                How easy was this task?
                <select
                  required
                  value={rating}
                  onChange={(e) => setRating(e.target.value)}
                  className="mt-1.5 block min-h-[46px] w-full rounded-[10px] border border-[#d3d3dc] bg-white px-3.5 py-2 font-normal"
                >
                  <option value="">Choose a score</option>
                  <option>1 · Very difficult</option>
                  <option>2 · Difficult</option>
                  <option>3 · Okay</option>
                  <option>4 · Easy</option>
                  <option>5 · Very easy</option>
                </select>
              </label>

              <label className="block text-sm font-semibold">
                What would you change?
                <textarea
                  rows={3}
                  maxLength={500}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Optional. Leave out personal details."
                  className="mt-1.5 block w-full rounded-[10px] border border-[#d3d3dc] bg-white px-3.5 py-2 font-normal"
                />
              </label>

              <p className="text-xs text-[#55576b]">
                Feedback stays here until you share it. Send it to the person who invited you.
              </p>

              <div className="flex flex-wrap gap-3">
                <button
                  type="submit"
                  className="min-h-[46px] rounded-[10px] bg-[#981a1e] px-5 py-2 text-sm font-semibold text-white"
                >
                  Prepare feedback
                </button>
                <button
                  type="button"
                  onClick={goHome}
                  className="min-h-[46px] rounded-[10px] border border-[#d3d3dc] bg-white px-5 py-2 text-sm font-semibold"
                >
                  Try another role
                </button>
              </div>
            </form>

            {summaryText && (
              <div className="space-y-3 border-t pt-4">
                <label className="block text-sm font-semibold">
                  Your message
                  <textarea
                    ref={summaryRef}
                    readOnly
                    rows={5}
                    value={summaryText}
                    className="mt-1.5 block w-full rounded-[10px] border border-[#d3d3dc] bg-[#F8FAFC] px-3.5 py-2 font-mono text-xs font-normal"
                  />
                </label>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="min-h-[44px] rounded-[10px] border border-[#d3d3dc] bg-white px-4 py-2 text-sm font-semibold hover:border-[#981a1e]"
                  >
                    Copy feedback
                  </button>
                  {canShare && (
                    <button
                      type="button"
                      onClick={() => void navigator.share({ text: summaryText }).catch(() => {})}
                      className="min-h-[44px] rounded-[10px] border border-[#d3d3dc] bg-white px-4 py-2 text-sm font-semibold"
                    >
                      Share
                    </button>
                  )}
                </div>
                {copyStatus && (
                  <p role="status" className="text-xs font-medium text-[#126656]">
                    {copyStatus}
                  </p>
                )}
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}

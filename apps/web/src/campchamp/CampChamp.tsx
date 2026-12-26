'use client';
import { matchModule } from './match';
import { CATALOG_MODULES, evaluateBaselineCatalogDecision, Role } from '@campusone/shared-types';
import { useState, useRef, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { MessageCircle, ArrowRight, Send, X, Sparkles } from 'lucide-react';
import {
  interpret,
  intent,
  labels,
  readLive,
  topicsFor,
  type PickChild,
  type Topic,
  type Viewer,
} from './live';
import { reply, type Page } from './answer';

const publicPages = [
  ['/login', 'Sign in'],
  ['/activate', 'Activate account'],
  ['/forgot-password', 'Reset password'],
  ['/admissions', 'Apply for admission'],
  ['/contact', 'Contact college'],
  ['/academic-calendar', 'Academic calendar'],
  ['/library', 'Library'],
  ['/hostel', 'Hostel'],
  ['/transport', 'Transport'],
].map(([route, title]) => ({ route, title, friendlyHint: 'Open ' + title + ' to learn more.' }));
const publicPaths = [
  '/',
  '/workspaces',
  '/about',
  '/facilities',
  '/placements',
  '/regulations',
  '/academics',
  '/downloads',
  '/announcements',
  '/departments',
  '/events',
  '/offline',
  '/maintenance',
  ...publicPages.map((p) => p.route),
];
export function PublicChamp() {
  const path = usePathname();
  return publicPaths.includes(path) ? (
    <CampChamp key={path} pages={publicPages} inside={false} />
  ) : null;
}
type Turn = {
  question: string;
  text: string;
  page?: Page;
  choices?: PickChild[];
  moduleCode?: string;
  topic?: Topic;
  time?: string;
};
export function CampChamp({
  pages,
  inside = true,
  bottom = false,
  viewer,
}: {
  viewer?: Viewer;
  pages: Page[];
  inside?: boolean;
  bottom?: boolean;
}) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState('');
  const [all, setAll] = useState(false);
  const box = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const feed = useRef<HTMLDivElement>(null);
  const path = usePathname();
  const first = inside ? pages.filter((p) => p.route !== path) : pages.slice(1);
  const shortcuts = all ? pages : first.slice(0, 4);
  const pending = useRef<AbortController | null>(null);
  const [busy, setBusy] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [assist, setAssist] = useState(false);
  const last = [...turns].reverse().find((t) => t.topic && !t.choices)?.topic;
  const candidates = viewer ? topicsFor(viewer.role) : [];
  const recent =
    viewer?.role === 'STUDENT'
      ? (['attendance', 'marks', 'fees'] as Topic[])
      : candidates.slice(0, 3);
  useEffect(() => {
    if (!turns.length) return;
    const timer = setTimeout(() => box.current?.close(), 120000);
    return () => clearTimeout(timer);
  }, [turns]);
  function clear() {
    pending.current?.abort();
    pending.current = null;
    setBusy(false);
    setExpanded(false);
    setAssist(false);
    setTurns([]);
    setAll(false);
    setDraft('');
  }
  useEffect(() => {
    const hide = () => {
      if (document.hidden) {
        box.current?.close();
        clear();
      }
    };
    document.addEventListener('visibilitychange', hide);
    return () => {
      pending.current?.abort();
      document.removeEventListener('visibilitychange', hide);
    };
  }, []);
  async function ask(value: string, selected?: Topic, child?: string) {
    const question = value.trim();
    if (!question || pending.current) return;
    setDraft('');
    setAll(false);
    const append = (turn: Turn) => setTurns((prev) => [...prev.slice(-7), turn]);
    if (/@|\d{5}|(?:password|code|otp|token)\s*(?:is|=|:)\s*\S+/i.test(question)) {
      append({
        question: 'Private details hidden',
        text: 'Please ask without personal details, passwords or codes.',
      });
      return;
    }
    const entry = !selected && viewer ? matchModule(question) : undefined;
    const guide = !!entry && /^(access |permissions? )/i.test(question);
    const displayQuestion = entry ? (guide ? 'My access · ' : 'Live · ') + entry.name : question;
    let topics = entry ? ['permissions' as Topic] : selected ? [selected] : intent(question);
    if (
      !selected &&
      viewer &&
      /^(refresh|again|check again|update|repeat|and now)\??$/i.test(question) &&
      last
    )
      topics = [last];
    if (
      !selected &&
      viewer &&
      /^(my day|daily brief|my summary|summary|overview)\??$/i.test(question)
    )
      topics = recent;
    if (
      viewer &&
      !selected &&
      /\b(yesterday|tomorrow|last month|last week|last year|last semester)\b/i.test(question)
    ) {
      append({
        question,
        text: 'I can check current summaries only. Try “My summary” or choose a page under All shortcuts.',
      });
      return;
    }
    if (!topics.length && viewer && assist && !/\b(how|where|help)\b/i.test(question)) {
      const local = new AbortController();
      pending.current = local;
      setBusy(true);
      try {
        topics = await interpret(question, local.signal);
      } catch {
        /* Use the offline guide. */
      }
      if (local.signal.aborted) return;
      pending.current = null;
      setBusy(false);
    }
    if (topics.length > 5) {
      append({ question, text: 'Ask about up to five things at a time.' });
      return;
    }
    if (
      viewer &&
      !selected &&
      /^(what about |and )?(my )?(balance|outstanding|dues)\??$/i.test(question)
    )
      topics = ['fees'];
    if (
      viewer &&
      !selected &&
      /^(tell me more|more details|explain that|details)\??$/i.test(question) &&
      last
    ) {
      const guide = reply(labels[last], pages, inside);
      const previous = [...turns].reverse().find((t) => t.topic === last);
      append({ question, text: guide.text, page: previous?.page || guide.page });
      return;
    }
    setExpanded(false);
    if (!viewer || !topics.length) {
      append({ question, ...reply(question, pages, inside) });
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => {
      if (pending.current === controller) {
        controller.abort();
        pending.current = null;
        setBusy(false);
        append({ question, text: 'The college server took too long. Please try again.' });
      }
    }, 18000);
    pending.current = controller;
    setBusy(true);
    try {
      for (const topic of topics) {
        if (controller.signal.aborted) return;
        const allowed = topicsFor(viewer.role).includes(topic);
        const label = topics.length === 1 ? displayQuestion : labels[topic];
        if (!allowed) {
          append({ question: label, text: 'This role can’t view that summary in CampChamp.' });
          continue;
        }
        try {
          const answer = await readLive(
            topic,
            viewer,
            controller.signal,
            child,
            entry ? (guide ? 'access-' : 'module-') + entry.code : undefined,
          );
          if (controller.signal.aborted) return;
          const page = pages.find((p) =>
            p.route.endsWith(
              '/' +
                (topic === 'marks'
                  ? 'results'
                  : topic === 'alerts'
                    ? 'notifications'
                    : topic === 'requests'
                      ? 'tickets'
                      : topic),
            ),
          );
          append({
            question: label,
            text: answer.text,
            choices: answer.choices,
            topic: entry ? undefined : topic,
            moduleCode: entry?.code,
            page: answer.choices || entry ? undefined : page,
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          });
        } catch (e) {
          if (controller.signal.aborted) return;
          const message = e instanceof Error ? e.message : '';
          append({
            question: label,
            text: /403|workspace|forbidden/i.test(message)
              ? 'Your current role does not have access.'
              : 'I couldn’t check that now. Try again or open the page.',
            page: reply(labels[topic], pages, true).page,
          });
        }
      }
    } finally {
      clearTimeout(timer);
      if (pending.current === controller) {
        pending.current = null;
        setBusy(false);
      }
    }
  }
  useEffect(() => {
    if (feed.current) feed.current.scrollTop = feed.current.scrollHeight;
  }, [turns]);
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label="Open CampChamp"
        onClick={() => box.current?.showModal()}
        className={'no-print champ-launch ' + (bottom ? 'champ-raised' : '')}
      >
        <MessageCircle size={21} aria-hidden="true" /> CampChamp
      </button>
      <dialog
        ref={box}
        aria-labelledby="champ-name"
        className="no-print champ-box"
        onClose={clear}
        onClick={(e) => {
          if (e.target === box.current) box.current.close();
        }}
      >
        <div className="champ-inner">
          <header className="flex items-center gap-3 bg-accent px-4 py-3 text-white">
            <Sparkles aria-hidden="true" size={22} />
            <div className="flex-1">
              <h2 id="champ-name" className="font-semibold text-base">
                CampChamp
              </h2>
              <div className="text-xs text-white/80">
                {viewer ? 'CampusOne · Read only' : 'CampusOne guide · On this device'}
              </div>
            </div>
            <button
              className="grid h-11 w-11 place-items-center rounded-full hover:bg-white/10"
              aria-label="Close CampChamp"
              onClick={() => box.current?.close()}
            >
              <X size={20} />
            </button>
          </header>
          <div className="overflow-y-auto p-4 space-y-4" ref={feed}>
            <div>
              <h3 className="text-base font-semibold">What do you need?</h3>
              <p className="text-sm text-muted">
                {viewer
                  ? 'Ask a question or type “My summary”.'
                  : 'Sign in to check your own records.'}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {viewer &&
                !all &&
                (expanded ? candidates : recent).map((k) => (
                  <button
                    className="champ-chip"
                    key={k}
                    disabled={busy}
                    onClick={() => void ask(labels[k], k)}
                  >
                    {labels[k]}
                  </button>
                ))}
              {viewer && !all && (
                <button
                  type="button"
                  className="champ-chip"
                  aria-expanded={expanded}
                  onClick={() => setExpanded(!expanded)}
                >
                  {expanded ? 'Fewer topics' : 'More topics'}
                </button>
              )}
              {viewer && expanded && !all && (
                <>
                  <label className="block w-full min-w-0 text-sm">
                    Live module summary
                    <select
                      className="mt-1 w-full rounded-lg border border-border bg-surface p-2"
                      value=""
                      onChange={(e) => void ask(e.target.value)}
                      disabled={busy}
                    >
                      <option value="">Choose a module…</option>
                      {CATALOG_MODULES.filter(
                        (m) =>
                          evaluateBaselineCatalogDecision(viewer.role as Role, m.code, 'View')
                            .allowed,
                      ).map((m) => (
                        <option key={m.code} value={m.code}>
                          {m.code} · {m.name}
                        </option>
                      ))}
                    </select>
                  </label>{' '}
                  <label className="block w-full min-w-0 text-sm">
                    Check access by module
                    <select
                      className="mt-1 w-full rounded-lg border border-border bg-surface p-2"
                      value=""
                      onChange={(e) => void ask('access ' + e.target.value)}
                      disabled={busy}
                    >
                      <option value="">Choose a module…</option>
                      {CATALOG_MODULES.map((m) => (
                        <option key={m.code} value={m.code}>
                          {m.code} · {m.name}
                        </option>
                      ))}
                    </select>
                  </label>
                </>
              )}
              {viewer && !all && last && (
                <button
                  type="button"
                  className="champ-chip"
                  disabled={busy}
                  onClick={() => void ask(labels[last], last)}
                >
                  Refresh answer
                </button>
              )}
              {(!viewer || all) &&
                shortcuts.map((p) => (
                  <Link
                    key={p.route}
                    href={p.route}
                    prefetch={false}
                    onClick={() => box.current?.close()}
                    className="champ-chip"
                  >
                    {p.title}
                    <ArrowRight size={14} />
                  </Link>
                ))}
              <button
                type="button"
                className="champ-chip"
                aria-expanded={all}
                onClick={() => setAll(!all)}
              >
                {all ? 'Show less' : 'All shortcuts'}
              </button>
            </div>
            <div
              role="log"
              aria-label="Questions and answers"
              aria-live="polite"
              className="space-y-4"
            >
              {turns.map((t, i) => (
                <div className="space-y-2" key={i}>
                  <div className="ml-auto w-fit max-w-[90%] break-words rounded-xl bg-primary px-3 py-2 text-white">
                    {t.question}
                  </div>
                  <div className="rounded-xl border border-border bg-surface p-3 whitespace-pre-line">
                    {t.text}
                    {t.time && <div className="mt-1 text-xs text-muted">Checked at {t.time}</div>}
                    {t.choices?.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        disabled={busy}
                        className="champ-chip mt-2 w-full"
                        onClick={() =>
                          void ask(
                            t.moduleCode || (t.topic ? labels[t.topic] : 'Student'),
                            t.topic,
                            c.id,
                          )
                        }
                      >
                        {c.name}
                      </button>
                    ))}
                    {t.page && (
                      <Link
                        href={t.page.route}
                        prefetch={false}
                        className="mt-2 flex min-h-11 items-center gap-2 font-semibold text-primary"
                        onClick={() => box.current?.close()}
                      >
                        Open {t.page.title} <ArrowRight size={16} />
                      </Link>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
          <form
            className="border-t border-border bg-white p-3"
            onSubmit={(e) => {
              e.preventDefault();
              ask(draft);
            }}
          >
            {busy && (
              <div role="status" className="mb-2 flex items-center gap-2 text-sm text-muted">
                <span
                  className="h-4 w-4 rounded-full border-2 border-border border-t-primary motion-safe:animate-spin"
                  aria-hidden="true"
                />
                Checking your account…
              </div>
            )}
            <div className="flex items-center gap-2">
              <input
                ref={input}
                type="text"
                autoComplete="off"
                maxLength={220}
                aria-label="Ask CampChamp"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={inside ? 'Ask about your account…' : 'How do I reset my password?'}
                className="h-12 min-w-0 flex-1 rounded-lg border border-border px-3 text-base"
              />
              <button
                disabled={busy || !draft.trim()}
                type="submit"
                className="grid h-12 w-12 place-items-center rounded-lg bg-primary text-white disabled:opacity-50"
                aria-label="Send question"
              >
                <Send size={18} />
              </button>
            </div>
            {viewer &&
              viewer.role !== 'INTERNAL_AUDITOR' &&
              process.env.NEXT_PUBLIC_CAMPCHAMP_LOCAL === 'true' && (
                <label className="mt-2 block text-xs">
                  <input
                    type="checkbox"
                    checked={assist}
                    onChange={(e) => setAssist(e.target.checked)}
                  />{' '}
                  Send unmatched questions to campus AI
                </label>
              )}
            <p className="mt-2 text-center text-xs text-muted">
              Keep passwords and personal details out of chat.
            </p>
          </form>
        </div>
      </dialog>
    </>
  );
}

export function TaskFinder({ pages }: { pages: Page[] }) {
  const [query, setQuery] = useState('');
  const needle = query.trim().toLowerCase();
  const matches = needle
    ? pages.filter((p) => (p.title + ' ' + p.friendlyHint).toLowerCase().includes(needle))
    : [];
  const suggested = needle.length > 3 ? reply(needle, pages, true).page : undefined;
  if (suggested && !matches.includes(suggested) && !['/tickets', '/help'].includes(suggested.route))
    matches.unshift(suggested);
  return (
    <div className="no-print space-y-2">
      <input
        type="search"
        maxLength={80}
        autoComplete="off"
        aria-label="Find a task"
        placeholder="Find a task in this workspace…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        className="w-full rounded-xl border border-border bg-surface px-4 py-3 text-base"
      />
      {needle && (
        <div className="flex flex-wrap gap-2" aria-live="polite">
          {matches.length ? (
            matches.map((p) => (
              <Link key={p.route} href={p.route} className="champ-chip">
                {p.title}
                <ArrowRight size={16} />
              </Link>
            ))
          ) : (
            <p className="text-sm text-muted">No match. Try another word or ask CampChamp.</p>
          )}
        </div>
      )}
    </div>
  );
}

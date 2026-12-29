import Link from 'next/link';
import { GraduationCap, MessagesSquare, ChartNoAxesCombined, ArrowUpRight } from 'lucide-react';

export default function HomePage() {
  return (
    <main className="min-h-screen bg-[#faf8f4] text-[#211c2e]">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-6">
        <strong className="text-2xl tracking-tight text-[#981A1E]">Campusone</strong>
        <Link href="/login" className="rounded-[10px] bg-[#981A1E] px-5 py-3 text-sm font-semibold text-white">
          Sign in →
        </Link>
      </header>
      <div className="mx-auto max-w-6xl px-5 pb-12">
        <section className="grid items-center gap-10 py-12 lg:grid-cols-[1.3fr_1fr] lg:py-24">
          <div>
            <p className="text-xs font-bold uppercase tracking-[.18em] text-[#981A1E]">
              College ERP &amp; admissions CRM
            </p>
            <h1 className="mt-5 font-serif text-5xl leading-[1.06] tracking-tight sm:text-7xl">
              From first enquiry
              <br />
              to <em className="text-[#981A1E]">graduation.</em>
            </h1>
            <p className="mt-5 max-w-md text-lg text-[#555]">
              Campusone brings admissions, teaching and campus services together. Each college has its own sign-in, branding and records.
            </p>
            <a href="#colleges" className="mt-7 inline-block rounded-[10px] bg-[#211c2e] px-5 py-3 font-medium text-white">
              Find your college ↓
            </a>
          </div>
          <div className="rounded-3xl bg-[#77161e] p-5 text-white sm:p-9">
            <h2 className="mb-5 font-serif text-3xl">One campus, connected</h2>
            {[
              [MessagesSquare, 'Admissions', 'Track enquiries and follow-ups'],
              [GraduationCap, 'Academics', 'Manage classes, attendance and marks'],
              [ChartNoAxesCombined, 'Operations', 'Review fees, approvals and reports'],
            ].map(([Icon, title, copy]) =>
              typeof Icon === 'string' ? null : (
                <article key={String(title)} className="flex items-center gap-4 border-t border-white/25 py-5">
                  <Icon aria-hidden className="shrink-0 text-orange-200" />
                  <div>
                    <strong>{String(title)}</strong>
                    <p className="text-sm text-white/85">{String(copy)}</p>
                  </div>
                </article>
              ),
            )}
          </div>
        </section>
        <section id="colleges" className="grid gap-6 rounded-2xl border bg-white p-6 md:grid-cols-2">
          <div>
            <h2 className="text-xl font-bold">Enter your college code</h2>
            <form action="/login" className="mt-4 flex gap-2">
              <input
                name="college"
                required
                pattern="[A-Za-z0-9][A-Za-z0-9\-]{1,19}"
                aria-label="College code"
                placeholder="Code (e.g. PEC01)"
                className="min-w-0 flex-1 rounded-[10px] border p-3 uppercase"
              />
              <button type="submit" className="rounded-[10px] bg-[#981A1E] px-4 text-white">
                Continue
              </button>
            </form>
          </div>
          <div>
            <p className="mb-3 text-sm text-[#555]">Featured client</p>
            <Link href="/college/PEC01/login" className="flex items-center gap-3 font-bold">
              <img src="/pec-logo.png" alt="" className="h-12 w-12 object-contain" />
              Prathyusha Engineering College
              <ArrowUpRight className="shrink-0" />
            </Link>
            <Link className="text-sm underline" href="/admissions">
              Prathyusha admissions
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}

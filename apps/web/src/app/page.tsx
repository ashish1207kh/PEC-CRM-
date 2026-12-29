import Link from 'next/link';
import {
  ArrowUpRight,
  Bot,
  Building2,
  CheckCircle2,
  GraduationCap,
  Lock,
  Megaphone,
  Smartphone,
} from 'lucide-react';
import { CompanyShell } from '../components/company/CompanyShell';
import {
  DemoLeadForm,
  LiveClientsSection,
  LivePlansSection,
} from '../components/company/CompanyInteractive';

const FAQS = [
  {
    q: 'How does multi-tenant data isolation work across colleges?',
    a: 'Every college has a distinct institution_id enforced inside backend guards and PostgreSQL Row-Level Security (FORCE RLS) using a non-owner application database role. One college never reads or modifies another college’s records.',
  },
  {
    q: 'Does Prathyusha Engineering College (PEC01) keep its existing portals?',
    a: 'Yes. Prathyusha Engineering College retains its PEC01 public pages, R2024 rules, admissions pipeline, 80 modules, and dedicated sign-in at /college/PEC01/login.',
  },
  {
    q: 'Can AI marksheet recognition publish student grades automatically?',
    a: 'Never. OpenCV/PaddleOCR extractions enter faculty review beside the scanned sheet and require explicit Faculty verification, HOD approval, Exam Cell validation, and COE publishing.',
  },
  {
    q: 'Can a college migrate to its own dedicated database later?',
    a: 'Yes. Campusone separates company control-plane tables from tenant business records and supports contractual dedicated database deployments.',
  },
];

export default function CompanyHomePage() {
  return (
    <CompanyShell>
      {/* Hero */}
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-[1.2fr_1fr] lg:py-20">
          <div>
            <span className="inline-flex items-center rounded-[10px] bg-red-50 px-3 py-1 text-xs font-semibold text-[#981A1E]">
              Campusone Multi-College SaaS
            </span>
            <h1 className="mt-4 text-4xl font-bold tracking-tight text-[#0F172A] sm:text-5xl">
              One platform for every campus.
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-[#555555]">
              Manage admissions, academics, examinations, finance, and campus operations through one connected platform with strict institution isolation.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href="/try"
                className="rounded-[10px] bg-[#981A1E] px-5 py-3 text-sm font-semibold text-white transition hover:opacity-95"
              >
                Try 3-Min Workspace
              </Link>
              <Link
                href="/book-demo"
                className="rounded-[10px] border border-[#981A1E] bg-white px-5 py-3 text-sm font-semibold text-[#981A1E] transition hover:bg-red-50"
              >
                Book Institutional Demo
              </Link>
              <Link
                href="/pricing"
                className="rounded-[10px] border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-[#0F172A] transition hover:border-[#981A1E]"
              >
                View Subscription Plans
              </Link>
            </div>
          </div>

          <div className="rounded-[10px] border border-slate-200 bg-[#F8FAFC] p-6 space-y-4">
            <h2 className="text-base font-bold text-[#0F172A]">Find Your College Workspace</h2>
            <p className="text-xs text-[#555555]">
              Enter your institution code to open your branded login page immediately.
            </p>
            <form action="/login" className="flex gap-2">
              <input
                name="college"
                required
                pattern="[A-Za-z0-9][A-Za-z0-9\-]{1,19}"
                aria-label="College code"
                placeholder="College code (e.g. PEC01)"
                className="min-w-0 flex-1 rounded-[10px] border border-slate-300 bg-white px-3.5 py-2.5 text-sm uppercase text-[#0F172A]"
              />
              <button
                type="submit"
                className="rounded-[10px] bg-[#0F172A] px-4 py-2.5 text-sm font-semibold text-white"
              >
                Continue
              </button>
            </form>
            <div className="border-t border-slate-200 pt-3 text-xs">
              <Link href="/college/PEC01/login" className="inline-flex items-center gap-1 font-semibold text-[#981A1E] hover:underline">
                Go to Prathyusha Engineering College (PEC01) Sign-In <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Product Pillars */}
      <section className="mx-auto max-w-6xl space-y-6 px-4 py-14 sm:px-6">
        <div>
          <h2 className="text-2xl font-bold text-[#0F172A]">80 Integrated Modules Across Admissions, ERP, AI &amp; Governance</h2>
          <p className="mt-1 text-sm text-[#555555]">
            Built around 30 real higher-education roles and 14,400 permission boundaries.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[
            { icon: GraduationCap, title: 'Academic & Campus ERP', desc: 'Departments, R2024 regulations, timetables, manual/QR/RFID/biometric attendance, examinations, fees, library, hostel & transport.', href: '/solutions/erp' },
            { icon: Building2, title: 'Admissions CRM', desc: 'Enquiry capture, counselling queues, pipeline tracking (NEW to ADMITTED), follow-ups, and 1-click conversion into Student records.', href: '/solutions/admissions-crm' },
            { icon: Megaphone, title: 'Digital Marketing & k=5 Privacy', desc: 'Promotional campaign & spend ledger completely isolated from student fee tables with privacy-suppressed funnel reporting.', href: '/solutions/digital-marketing' },
            { icon: Bot, title: 'CampChamp AI Assistant', desc: 'Deterministic role-aware answers grounded in institution data plus tenant-scoped OCR marksheet extraction with mandatory human approval.', href: '/solutions/campchamp' },
            { icon: Smartphone, title: 'Native Mobile App (Android/iOS Web)', desc: 'React Native + Expo companion for roll call, QR scanning, approvals, marksheet upload, and instant push updates.', href: '/features' },
            { icon: Lock, title: 'RBAC, ABAC & PostgreSQL FORCE RLS', desc: 'Argon2id authentication, TOTP MFA, session revocation, append-only audit logs, and GRC compliance register.', href: '/security' },
          ].map((card) => (
            <Link
              key={card.title}
              href={card.href}
              className="rounded-[10px] border border-slate-200 bg-white p-6 transition hover:border-[#981A1E]"
            >
              <card.icon className="h-5 w-5 text-[#981A1E]" aria-hidden="true" />
              <h3 className="mt-3 text-base font-bold text-[#0F172A]">{card.title}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#555555]">{card.desc}</p>
            </Link>
          ))}
        </div>
      </section>

      {/* Architecture Preview */}
      <section className="border-y border-slate-200 bg-white py-12">
        <div className="mx-auto max-w-6xl space-y-4 px-4 sm:px-6">
          <h2 className="text-xl font-bold text-[#0F172A]">Three Isolated Experiences in One Platform</h2>
          <div className="grid gap-4 md:grid-cols-3 text-xs">
            <div className="rounded-[10px] border border-slate-200 bg-[#F8FAFC] p-5">
              <strong className="text-sm text-[#981A1E]">1. Campusone Company Website</strong>
              <p className="mt-2 text-[#555555]">Product showcase, configurable subscription tiers, system health, and sales demo CRM.</p>
            </div>
            <div className="rounded-[10px] border border-slate-200 bg-[#F8FAFC] p-5">
              <strong className="text-sm text-[#981A1E]">2. Platform Admin Console (/platform)</strong>
              <p className="mt-2 text-[#555555]">Guided 7-step college onboarding, billing, GST invoices, custom domains, module entitlements &amp; profitability.</p>
            </div>
            <div className="rounded-[10px] border border-slate-200 bg-[#F8FAFC] p-5">
              <strong className="text-sm text-[#981A1E]">3. Institution Workspaces (/college/CODE)</strong>
              <p className="mt-2 text-[#555555]">Branded workspaces for Principals, HODs, Faculty, Exam Cell, Admissions, Accounts, Students &amp; Parents.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Live Plans */}
      <section className="mx-auto max-w-6xl space-y-5 px-4 py-14 sm:px-6">
        <h2 className="text-2xl font-bold text-[#0F172A]">Configurable Institutional Subscription Tiers</h2>
        <LivePlansSection />
      </section>

      {/* Approved Client Showcase */}
      <section className="border-t border-slate-200 bg-white py-14">
        <div className="mx-auto max-w-6xl space-y-5 px-4 sm:px-6">
          <div>
            <h2 className="text-2xl font-bold text-[#0F172A]">Approved Institutional Showcase</h2>
            <p className="mt-1 text-xs text-[#555555]">Published strictly with institutional approval.</p>
          </div>
          <LiveClientsSection />
        </div>
      </section>

      {/* FAQs */}
      <section className="mx-auto max-w-6xl space-y-4 px-4 py-12 sm:px-6">
        <h2 className="text-2xl font-bold text-[#0F172A]">Frequently Asked Questions</h2>
        <div className="grid gap-4 md:grid-cols-2">
          {FAQS.map((f) => (
            <div key={f.q} className="rounded-[10px] border border-slate-200 bg-white p-5">
              <div className="flex items-start gap-2 font-semibold text-sm text-[#0F172A]">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#981A1E]" aria-hidden="true" />
                <span>{f.q}</span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[#555555]">{f.a}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Book Demo CTA */}
      <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
        <DemoLeadForm />
      </section>
    </CompanyShell>
  );
}

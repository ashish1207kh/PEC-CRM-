import Link from 'next/link';
import {
  ArrowRight,
  Bot,
  Building2,
  CheckCircle2,
  GraduationCap,
  Layers,
  Lock,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { CompanyShell } from '../components/company/CompanyShell';
import { CorporateProductShowcase } from '../components/company/CorporateProductShowcase';
import {
  DemoLeadForm,
  LiveClientsSection,
  LivePlansSection,
} from '../components/company/CompanyInteractive';

const FAQS = [
  {
    q: 'How does Campusone isolate data between independent colleges?',
    a: 'Every tenant table carries an institution_id verified in API guards and enforced in PostgreSQL via Row-Level Security (FORCE RLS) using a non-owner database role. Cross-college mixing is prevented at both the API and database layers.',
  },
  {
    q: 'Do each college’s CRM, ERP, and login stay visually separate?',
    a: 'Yes. Each college gets a branded login page, dynamic CSS variables, custom domain or subdomain support, dedicated ERP workspace, and isolated Admissions CRM without displaying other colleges or Campusone pricing.',
  },
  {
    q: 'Does CampChamp or OCR write marks straight to student grade sheets?',
    a: 'Never. OpenCV/PaddleOCR mark sheet readings always enter a human review screen beside the original scan and pass through faculty verification, HOD approval, and Exam Cell publishing.',
  },
  {
    q: 'Can our institution start with shared cloud hosting and move to a dedicated DB?',
    a: 'Yes. Company control-plane tables are cleanly separated from tenant operational data, allowing dedicated database deployments where contractually required.',
  },
];

export default function CompanyHomePage() {
  return (
    <CompanyShell>
      {/* 01. Hero (No college login form inside hero) */}
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-[1.05fr_1.15fr] lg:py-20">
          <div>
            <span className="inline-flex items-center rounded-[10px] bg-red-50 px-3 py-1 text-xs font-semibold text-[#981A1E]">
              Higher-Education SaaS Platform
            </span>
            <h1 className="mt-4 font-display text-4xl font-bold tracking-tight text-[#0F172A] sm:text-5xl">
              One platform for every campus.
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-[#555555]">
              From first enquiry to graduation, Campusone brings admissions, academics, finance and campus operations together.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                href="/book-demo"
                className="inline-flex items-center gap-2 rounded-[10px] bg-[#981A1E] px-5 py-3 text-sm font-semibold text-white transition hover:opacity-95"
              >
                Book a Demo <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/products"
                className="inline-flex items-center gap-2 rounded-[10px] border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-[#0F172A] transition hover:border-[#981A1E]"
              >
                Explore Products
              </Link>
            </div>
            <div className="mt-6 flex flex-wrap items-center gap-4 text-xs text-[#555555]">
              <span>Looking for your campus portal?</span>
              <Link href="/login" className="font-semibold text-[#981A1E] hover:underline">
                Find your institution →
              </Link>
              <Link href="/beta" className="font-semibold text-[#0F172A] hover:underline">
                Open Beta Gateway →
              </Link>
            </div>
          </div>

          <CorporateProductShowcase />
        </div>
      </section>

      {/* 02. Authorized Customer Logos */}
      <section className="mx-auto max-w-6xl space-y-5 px-4 py-12 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-[#0F172A]">Authorized Campus Deployments</h2>
            <p className="mt-1 text-xs text-[#555555]">Displayed strictly with institutional publication approval.</p>
          </div>
          <Link href="/customers" className="text-xs font-semibold text-[#981A1E] hover:underline">
            Explore Customers →
          </Link>
        </div>
        <LiveClientsSection />
      </section>

      {/* 03. Product Overview */}
      <section className="border-y border-slate-200 bg-white py-14">
        <div className="mx-auto max-w-6xl space-y-8 px-4 sm:px-6">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#0F172A] sm:text-3xl">Four Connected Experiences. Zero Identity Mixing.</h2>
            <p className="mt-2 max-w-2xl text-sm text-[#555555]">
              Every college receives its own branded login, ERP modules, Admissions CRM pipeline, and tenant-scoped AI workflows on a unified backend.
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4 text-xs">
            {[
              { icon: GraduationCap, title: '04 · Campusone ERP', href: '/products/erp', desc: 'Academics, attendance, autonomous regulations, exams, fees, library, hostel & transport.' },
              { icon: Building2, title: '05 · Campusone CRM', href: '/products/crm', desc: 'Admissions pipeline, counsellor queues, campus visits, campaigns & zero-retype student enrolment.' },
              { icon: Bot, title: '06 · CampChamp AI', href: '/products/campchamp', desc: 'Scoped answers grounded in real college records plus OCR marksheet scanning with human sign-off.' },
              { icon: Smartphone, title: '07 · Mobile Experience', href: '/products/mobile', desc: 'Android app & mobile-first responsive web built for 60-student roll call under one minute.' },
            ].map((p) => (
              <Link key={p.title} href={p.href} className="rounded-[10px] border border-slate-200 bg-[#F8FAFC] p-5 transition hover:border-[#981A1E]">
                <p.icon className="h-5 w-5 text-[#981A1E]" aria-hidden="true" />
                <h3 className="mt-3 text-sm font-bold text-[#0F172A]">{p.title}</h3>
                <p className="mt-1.5 leading-relaxed text-[#555555]">{p.desc}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 08. Security & Privacy + 09. Integrations */}
      <section className="mx-auto grid max-w-6xl gap-6 px-4 py-14 sm:px-6 lg:grid-cols-2">
        <div className="rounded-[10px] border border-slate-200 bg-white p-6 space-y-3">
          <Lock className="h-5 w-5 text-[#981A1E]" aria-hidden="true" />
          <h2 className="text-lg font-bold text-[#0F172A]">Security, RBAC &amp; PostgreSQL FORCE RLS</h2>
          <p className="text-xs leading-relaxed text-[#555555]">
            30 institutional roles, 80 permissioned module areas, Argon2id credentials, TOTP MFA for privileged offices, append-only audit trails, and strict read-only separation for Internal Auditors.
          </p>
          <Link href="/security" className="inline-block text-xs font-semibold text-[#981A1E] hover:underline">
            Review Security Architecture →
          </Link>
        </div>

        <div className="rounded-[10px] border border-slate-200 bg-white p-6 space-y-3">
          <Layers className="h-5 w-5 text-[#EB8240]" aria-hidden="true" />
          <h2 className="text-lg font-bold text-[#0F172A]">Integrations &amp; Custom Institutional Domains</h2>
          <p className="text-xs leading-relaxed text-[#555555]">
            Self-hosted OpenCV &amp; PaddleOCR sheet extraction, MinIO private document vault, Redis queue workers, hardware RFID/biometric device adapters, and DNS TXT verified college domains.
          </p>
          <Link href="/integrations" className="inline-block text-xs font-semibold text-[#981A1E] hover:underline">
            Explore Integrations →
          </Link>
        </div>
      </section>

      {/* 10. Subscription Overview */}
      <section className="border-y border-slate-200 bg-white py-14">
        <div className="mx-auto max-w-6xl space-y-5 px-4 sm:px-6">
          <div>
            <h2 className="text-2xl font-bold text-[#0F172A]">Configurable Institutional Subscription Plans</h2>
            <p className="mt-1 text-xs text-[#555555]">Modular entitlements, student &amp; storage quotas, and transparent INR billing.</p>
          </div>
          <LivePlansSection />
        </div>
      </section>

      {/* 11. Deployment Principles */}
      <section className="mx-auto max-w-6xl space-y-4 px-4 py-12 sm:px-6">
        <div className="rounded-[10px] border border-slate-200 bg-white p-6">
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#981A1E]" aria-hidden="true" />
            <div>
              <h2 className="text-base font-bold text-[#0F172A]">Institutional Governance First</h2>
              <p className="mt-1 text-xs leading-relaxed text-[#555555]">
                Campusone publishes case studies and customer metrics strictly after formal institutional authorization—never fabricated statistics or third-party claims.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 12. Frequently Asked Questions */}
      <section className="mx-auto max-w-6xl space-y-4 px-4 pb-12 sm:px-6">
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

      {/* 13. Book a Demo */}
      <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
        <DemoLeadForm />
      </section>
    </CompanyShell>
  );
}

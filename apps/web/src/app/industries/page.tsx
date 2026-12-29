import Link from 'next/link';
import { Building2, GraduationCap, Landmark, ShieldCheck } from 'lucide-react';
import { CompanyShell } from '../../components/company/CompanyShell';

const SEGMENTS = [
  { icon: GraduationCap, title: 'Autonomous Engineering Colleges', desc: 'R2021 / R2024 internal-external split, Box-Cox moderation, credit tracking, and NBA/NAAC outcome governance.' },
  { icon: Building2, title: 'Multi-Programme Technical Campuses', desc: 'Department-level workload, batch/section rollovers, lab batches, and placement eligibility engines.' },
  { icon: Landmark, title: 'Educational Trusts & College Groups', desc: 'Operate multiple independent campuses with custom domains and isolated data under unified SaaS licensing.' },
  { icon: ShieldCheck, title: 'High-Compliance Institutions', desc: 'Strict separation between admissions marketing, academic records, fee counters, and internal audit controls.' },
];

export default function IndustriesPage() {
  return (
    <CompanyShell>
      <section className="mx-auto max-w-6xl space-y-8 px-4 py-14 sm:px-6">
        <div className="space-y-3">
          <h1 className="font-display text-3xl font-bold text-[#0F172A] sm:text-4xl">Built for Higher-Education Institutions</h1>
          <p className="max-w-2xl text-sm text-[#555555]">
            Designed around autonomous regulations, multi-stage exam approvals, counselling-based admissions, and strict campus privacy.
          </p>
        </div>
        <div className="grid gap-5 md:grid-cols-2">
          {SEGMENTS.map((s) => (
            <div key={s.title} className="rounded-[10px] border border-slate-200 bg-white p-6 space-y-2">
              <s.icon className="h-5 w-5 text-[#981A1E]" aria-hidden="true" />
              <h2 className="text-lg font-bold text-[#0F172A]">{s.title}</h2>
              <p className="text-xs leading-relaxed text-[#555555]">{s.desc}</p>
            </div>
          ))}
        </div>
        <div>
          <Link href="/book-demo" className="inline-flex rounded-[10px] bg-[#981A1E] px-5 py-2.5 text-xs font-semibold text-white">
            Schedule an Institutional Walkthrough
          </Link>
        </div>
      </section>
    </CompanyShell>
  );
}

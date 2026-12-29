import Link from 'next/link';
import { BookOpen, FileCheck2, Shield, TerminalSquare } from 'lucide-react';
import { CompanyShell } from '../../components/company/CompanyShell';

const GUIDES = [
  { icon: Shield, title: 'Multi-Tenant Isolation & PostgreSQL FORCE RLS', desc: 'How transaction-local tenant context prevents pooled database leaks across colleges.', href: '/security' },
  { icon: FileCheck2, title: 'CRM-to-ERP Enrolment Lifecycle', desc: 'How leads, follow-ups, documents, and fees flow into ERP student accounts without retyping.', href: '/products/crm' },
  { icon: TerminalSquare, title: 'Interactive Beta Testing Gateway', desc: 'Test Campusone ERP and Admissions CRM across three isolated fictional college brands.', href: '/beta' },
  { icon: BookOpen, title: 'Accessibility & WCAG 2.2 AA Controls', desc: 'Keyboard shortcuts, contrast checking, screen-reader landmarks, and focus indicators.', href: '/accessibility' },
];

export default function ResourcesPage() {
  return (
    <CompanyShell>
      <section className="mx-auto max-w-6xl space-y-8 px-4 py-14 sm:px-6">
        <div className="space-y-3">
          <h1 className="font-display text-3xl font-bold text-[#0F172A] sm:text-4xl">Architecture &amp; Product Resources</h1>
          <p className="max-w-2xl text-sm text-[#555555]">Documentation for institutional IT leads, Registrars, Principals, and Admissions teams.</p>
        </div>
        <div className="grid gap-5 md:grid-cols-2">
          {GUIDES.map((g) => (
            <Link key={g.title} href={g.href} className="rounded-[10px] border border-slate-200 bg-white p-6 space-y-2 transition hover:border-[#981A1E]">
              <g.icon className="h-5 w-5 text-[#981A1E]" aria-hidden="true" />
              <h2 className="text-base font-bold text-[#0F172A]">{g.title}</h2>
              <p className="text-xs leading-relaxed text-[#555555]">{g.desc}</p>
            </Link>
          ))}
        </div>
      </section>
    </CompanyShell>
  );
}

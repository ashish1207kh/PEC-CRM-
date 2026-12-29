import Link from 'next/link';
import { CompanyShell } from '../../components/company/CompanyShell';

export default function FeaturesPage() {
  return (
    <CompanyShell>
      <div className="mx-auto max-w-6xl space-y-8 px-4 py-12 sm:px-6">
        <div>
          <h1 className="text-3xl font-bold text-[#0F172A]">Campusone Platform Features</h1>
          <p className="mt-2 text-sm text-[#555555]">80 institutional modules across 30 granular roles with fail-closed security.</p>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {[
            ['Dynamic RBAC & ABAC Policy Engine', '30 built-in institutional roles, custom draft/approve role builder, department/programme/section/subject scopes, and anti-self-approval gates.'],
            ['PostgreSQL 16 FORCE RLS', 'Non-owner runtime role (campusone_app) with transaction-local set_config tenant context isolation across every institution table.'],
            ['4-Step Examination Workflow', 'AI OCR marksheet extraction enters Faculty verification, HOD approval, Exam Cell validation, and COE publishing with immutable versioning.'],
            ['Admissions CRM & Digital Marketing', 'Enquiry capture, counsellor routing, 1-click admission conversion, and k=5 anonymized marketing funnel reporting.'],
            ['Multi-College Commercial Governance', 'Guided 7-step onboarding wizard, configurable subscription tiers, GST PDF invoices, custom domains, and usage metering alerts.'],
            ['WCAG 2.2 AA & Self-Hosted Web Stack', 'High-contrast accessible palettes, keyboard navigation, WebP image processing, private PDF vault, and React Native mobile app.'],
          ].map(([t, d]) => (
            <div key={t} className="rounded-[10px] border border-slate-200 bg-white p-6">
              <h2 className="text-base font-bold text-[#0F172A]">{t}</h2>
              <p className="mt-2 text-xs leading-relaxed text-[#555555]">{d}</p>
            </div>
          ))}
        </div>
        <Link href="/book-demo" className="inline-block rounded-[10px] bg-[#981A1E] px-5 py-2.5 text-sm font-semibold text-white">Book a Live Walkthrough</Link>
      </div>
    </CompanyShell>
  );
}

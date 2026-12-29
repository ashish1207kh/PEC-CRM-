import Link from 'next/link';
import { CompanyShell } from '../../components/company/CompanyShell';

export default function SolutionsIndexPage() {
  const items = [
    { href: '/solutions/erp', title: 'Academic & Campus ERP', desc: 'Complete student lifecycle: timetable, attendance, marks, results, fees, library, hostel, transport, mess & placements.' },
    { href: '/solutions/admissions-crm', title: 'Admissions CRM', desc: 'Enquiry pipeline, follow-up reminders, campus visits, counsellor assignment, and seamless student conversion.' },
    { href: '/solutions/digital-marketing', title: 'Digital Marketing Suite', desc: 'Campaign budgets, spend reconciliation, CSV lead imports, and k=5 privacy-suppressed ROI reports.' },
    { href: '/solutions/campchamp', title: 'CampChamp AI', desc: 'Role-scoped deterministic answers from live college records plus tenant-configured FAQ knowledge bases.' },
  ];
  return (
    <CompanyShell>
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-12 sm:px-6">
        <h1 className="text-3xl font-bold text-[#0F172A]">Solutions Built for Engineering &amp; Autonomous Colleges</h1>
        <div className="grid gap-4 md:grid-cols-2">
          {items.map((it) => (
            <Link key={it.href} href={it.href} className="rounded-[10px] border border-slate-200 bg-white p-6 hover:border-[#981A1E]">
              <h2 className="text-lg font-bold text-[#981A1E]">{it.title}</h2>
              <p className="mt-2 text-xs leading-relaxed text-[#555555]">{it.desc}</p>
            </Link>
          ))}
        </div>
      </div>
    </CompanyShell>
  );
}

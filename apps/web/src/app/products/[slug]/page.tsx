import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CheckCircle2 } from 'lucide-react';
import { CompanyShell } from '../../../components/company/CompanyShell';

const CATALOG: Record<string, { title: string; subtitle: string; summary: string; capabilities: string[] }> = {
  erp: {
    title: 'Campusone ERP',
    subtitle: 'Academic, Examination, Finance & Campus Governance Application',
    summary: 'Gives Principals, HODs, Faculty, Exam Cell, Accounts, Students and Parents distinct role-filtered navigation branded entirely around their institution.',
    capabilities: [
      'Departments, regulations, academic years, batches, sections and timetable clash checks',
      'Attendance capture via manual fast-grid, expiring QR, and verified RFID/biometric device adapters',
      'Draft internal marks -> HOD approval -> Exam Cell review -> COE publishing with immutable versioning',
      'Fee structures, counter receipts, hostel, transport, library, placement & grievances',
    ],
  },
  crm: {
    title: 'Campusone Admissions CRM',
    subtitle: 'Pipeline, Counsellor Queues, Campus Visits & Zero-Retype Conversion',
    summary: 'Operates cleanly as an independent CRM application while sharing institutional academic catalogs for seamless student onboarding.',
    capabilities: [
      'Kanban pipeline and list views from New Enquiry to Contacted, Visit, Applied and Admitted',
      'Counsellor assignment, today/overdue call queues, follow-up scheduling & activity timelines',
      'Promotional campaign ledger isolated cleanly from fee ledgers with k=5 funnel suppression',
      'Verified 1-click conversion into ERP student enrolment with lead, campaign & document traceability',
    ],
  },
  campchamp: {
    title: 'CampChamp AI & OCR Marksheet Engine',
    subtitle: 'Deterministic Role-Aware Assistant + Local OpenCV/PaddleOCR Scanning',
    summary: 'Respects strict institution isolation and application context, answering only verified operational queries permitted for the active user role.',
    capabilities: [
      'Grounded institutional responses scoped to active tenant & role permissions',
      'Configurable FAQ & institution knowledge base managed inside Tenant Settings',
      'Local FastAPI OpenCV/PaddleOCR handwritten & printed marksheet reading with confidence scores',
      'Mandatory human review side-by-side with the original uploaded sheet before saving draft marks',
    ],
  },
  mobile: {
    title: 'Campusone Mobile Experience',
    subtitle: 'Android Companion App & Responsive Mobile Web (320px+)',
    summary: 'Designed for on-the-move faculty roll call, CRM follow-up logging, parent attendance checks, and instant institutional alerts using college branding.',
    capabilities: [
      'Present-first roster so 60-student roll call completes in under a minute on mobile',
      'One-tap counsellor CRM follow-ups, call logs and scheduled visit reminders',
      'Mobile bottom navigation tailored for Students, Parents, Faculty and Mess Managers',
      'Secure token refresh and institution-branded mobile headers',
    ],
  },
};

export function generateStaticParams() {
  return Object.keys(CATALOG).map((slug) => ({ slug }));
}

export default async function ProductDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const spec = CATALOG[slug];
  if (!spec) notFound();

  return (
    <CompanyShell>
      <section className="mx-auto max-w-4xl space-y-8 px-4 py-14 sm:px-6">
        <div className="space-y-3">
          <Link href="/products" className="text-xs font-semibold text-[#981A1E] hover:underline">
            ← All Campusone Products
          </Link>
          <h1 className="font-display text-3xl font-bold text-[#0F172A] sm:text-4xl">{spec.title}</h1>
          <p className="text-sm font-medium text-[#555555]">{spec.subtitle}</p>
          <p className="text-sm leading-relaxed text-[#555555]">{spec.summary}</p>
        </div>

        <div className="rounded-[10px] border border-slate-200 bg-white p-6 space-y-3">
          <h2 className="text-base font-bold text-[#0F172A]">Included Capabilities</h2>
          <div className="grid gap-3">
            {spec.capabilities.map((cap) => (
              <div key={cap} className="flex items-start gap-2.5 text-xs text-[#0F172A]">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#981A1E]" aria-hidden="true" />
                <span>{cap}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          <Link href="/book-demo" className="rounded-[10px] bg-[#981A1E] px-5 py-2.5 text-xs font-semibold text-white">
            Book a Demo
          </Link>
          <Link href="/beta" className="rounded-[10px] border border-slate-300 bg-white px-5 py-2.5 text-xs font-semibold text-[#0F172A]">
            Try Interactive Beta Sandbox
          </Link>
        </div>
      </section>
    </CompanyShell>
  );
}

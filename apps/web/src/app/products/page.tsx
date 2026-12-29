import Link from 'next/link';
import { Bot, Building2, GraduationCap, Smartphone } from 'lucide-react';
import { CompanyShell } from '../../components/company/CompanyShell';
import { CorporateProductShowcase } from '../../components/company/CorporateProductShowcase';

const PRODUCTS = [
  { slug: 'erp', icon: GraduationCap, title: 'Campusone ERP', subtitle: 'Academics, Attendance, Exams, Finance & Campus Services', bullets: ['Manual, Expiring QR, RFID & Biometric Events', 'Mandatory Human Exam Approval Hierarchy', 'Department & Regulation Policy Controls'] },
  { slug: 'crm', icon: Building2, title: 'Campusone Admissions CRM', subtitle: 'Pipeline, Counsellor Allocation & Zero-Retype Conversion', bullets: ['Enquiry Capture to Student Enrolment', 'Campaign Attribution & k=5 Funnel Privacy', 'Scheduled Campus Visits & Document Check'] },
  { slug: 'campchamp', icon: Bot, title: 'CampChamp AI & OCR Review', subtitle: 'Tenant-Scoped Answers & Scan-Guided Marksheet Reading', bullets: ['OpenCV + PaddleOCR Local Processing', 'Mandatory Faculty Verification Before Save', 'Institution-Isolated FAQ & Knowledge Base'] },
  { slug: 'mobile', icon: Smartphone, title: 'Mobile Experience (Android & Web)', subtitle: 'Built for Fast Classroom Roll Call & Guardian Transparency', bullets: ['Present-First 60-Student Attendance Under 1 Minute', 'Branded College Colours & Logo in App', 'Role-Filtered Notifications & Approvals'] },
];

export default function ProductsOverviewPage() {
  return (
    <CompanyShell>
      <section className="mx-auto max-w-6xl space-y-10 px-4 py-12 sm:px-6">
        <div className="space-y-3">
          <span className="inline-flex rounded-[10px] bg-red-50 px-3 py-1 text-xs font-semibold text-[#981A1E]">Product Suite</span>
          <h1 className="font-display text-3xl font-bold text-[#0F172A] sm:text-4xl">Campusone Products</h1>
          <p className="max-w-2xl text-sm text-[#555555]">
            Independent applications with clear visual separation, unified through a shared multi-tenant PostgreSQL Row-Level Security architecture.
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          {PRODUCTS.map((p) => (
            <div key={p.slug} className="flex flex-col justify-between rounded-[10px] border border-slate-200 bg-white p-6">
              <div>
                <p.icon className="h-6 w-6 text-[#981A1E]" aria-hidden="true" />
                <h2 className="mt-3 text-xl font-bold text-[#0F172A]">{p.title}</h2>
                <p className="mt-1 text-xs font-medium text-[#981A1E]">{p.subtitle}</p>
                <ul className="mt-4 space-y-1.5 text-xs text-[#555555]">
                  {p.bullets.map((b) => (
                    <li key={b}>• {b}</li>
                  ))}
                </ul>
              </div>
              <div className="mt-5 flex gap-3 text-xs">
                <Link href={`/products/${p.slug}`} className="rounded-[10px] bg-[#981A1E] px-4 py-2 font-semibold text-white">
                  Explore {p.title}
                </Link>
                <Link href="/book-demo" className="rounded-[10px] border border-slate-300 px-4 py-2 font-semibold text-[#0F172A]">
                  Book Demo
                </Link>
              </div>
            </div>
          ))}
        </div>

        <CorporateProductShowcase />
      </section>
    </CompanyShell>
  );
}

import Link from 'next/link';
import { CompanyShell } from '../../../components/company/CompanyShell';

export default function SolutionCrmPage() {
  return (
    <CompanyShell>
      <div className="mx-auto max-w-4xl space-y-5 px-4 py-12 sm:px-6">
        <h1 className="text-3xl font-bold text-[#0F172A]">Admissions CRM Solution</h1>
        <p className="text-sm text-[#555555]">Structured enquiry intake (NEW → CONTACTED → VISIT → APPLIED → ADMITTED / LOST), counsellor ownership isolation, TNEA / Management quota metadata, and instant conversion into active Student profiles without retyping.</p>
        <Link href="/book-demo" className="inline-block rounded-[10px] bg-[#981A1E] px-5 py-2.5 text-sm font-semibold text-white">Request Admissions CRM Demo</Link>
      </div>
    </CompanyShell>
  );
}

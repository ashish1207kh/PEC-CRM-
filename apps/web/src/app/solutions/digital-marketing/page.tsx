import Link from 'next/link';
import { CompanyShell } from '../../../components/company/CompanyShell';

export default function SolutionMarketingPage() {
  return (
    <CompanyShell>
      <div className="mx-auto max-w-4xl space-y-5 px-4 py-12 sm:px-6">
        <h1 className="text-3xl font-bold text-[#0F172A]">Digital Marketing &amp; Privacy-Safe Analytics</h1>
        <p className="text-sm text-[#555555]">Manage outreach campaigns, promotional spend ledgers (kept separate from student fee tables), and funnel attribution while preventing Marketing accounts from accessing raw applicant personal contact PII.</p>
        <Link href="/book-demo" className="inline-block rounded-[10px] bg-[#981A1E] px-5 py-2.5 text-sm font-semibold text-white">Explore Marketing Controls</Link>
      </div>
    </CompanyShell>
  );
}

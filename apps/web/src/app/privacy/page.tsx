import Link from 'next/link';
import { CompanyShell } from '../../components/company/CompanyShell';

export default function PrivacyNoticePage() {
  return (
    <CompanyShell>
      <div className="mx-auto max-w-4xl space-y-5 px-4 py-12 sm:px-6">
        <h1 className="text-3xl font-bold text-[#0F172A]">Privacy &amp; Data Protection (DPDP Alignment)</h1>
        <div className="rounded-[10px] border border-slate-200 bg-white p-6 space-y-3 text-xs leading-relaxed text-[#555555]">
          <p>
            <strong className="text-[#0F172A]">Multi-Tenant Isolation:</strong> Campusone processes educational and administrative records strictly within each institution&apos;s isolated database tenant context enforced by PostgreSQL FORCE Row-Level Security.
          </p>
          <p>
            <strong className="text-[#0F172A]">Zero Cross-College Data Sharing:</strong> Student marks, attendance, fees, and documents belong solely to their respective institution and are never disclosed across colleges or sold to advertisers.
          </p>
          <p>
            <strong className="text-[#0F172A]">Guardian Consent &amp; Corrections:</strong> Students under 18 require verified parent/guardian consent during account activation. Signed-in users can inspect their data scope under Profile or submit correction tickets inside their college portal.
          </p>
          <Link href="/login" className="inline-block font-semibold text-[#981A1E] underline">Sign in to manage institutional consent &amp; profile</Link>
        </div>
      </div>
    </CompanyShell>
  );
}

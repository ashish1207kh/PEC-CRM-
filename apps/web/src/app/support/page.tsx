import Link from 'next/link';
import { CompanyShell } from '../../components/company/CompanyShell';
import { DemoLeadForm } from '../../components/company/CompanyInteractive';

export default function SupportPage() {
  return (
    <CompanyShell>
      <div className="mx-auto max-w-4xl space-y-6 px-4 py-12 sm:px-6">
        <h1 className="text-3xl font-bold text-[#0F172A]">Campusone Support Center</h1>
        <p className="text-sm text-[#555555]">Existing college administrators can sign in to open SLA-tracked technical support tickets directly under Admin Settings → Subscription. Company support staff never access student records without explicit time-bound authorization.</p>
        <div className="flex flex-wrap gap-3 text-xs">
          <Link href="/login" className="rounded-[10px] bg-[#981A1E] px-4 py-2.5 font-semibold text-white">College Admin Sign-In</Link>
          <Link href="/system-status" className="rounded-[10px] border border-slate-300 bg-white px-4 py-2.5 font-semibold text-[#0F172A]">View System Status</Link>
        </div>
        <DemoLeadForm sourceType="WEBSITE_SUPPORT" heading="Contact Onboarding & Implementation Support" />
      </div>
    </CompanyShell>
  );
}

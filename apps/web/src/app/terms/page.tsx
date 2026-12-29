import { CompanyShell } from '../../components/company/CompanyShell';

export default function TermsPage() {
  return (
    <CompanyShell>
      <div className="mx-auto max-w-4xl space-y-4 px-4 py-12 sm:px-6">
        <h1 className="text-3xl font-bold text-[#0F172A]">Terms of Service</h1>
        <div className="rounded-[10px] border border-slate-200 bg-white p-6 space-y-3 text-xs leading-relaxed text-[#555555]">
          <p>Campusone grants subscribing higher-education institutions a non-exclusive workspace licence governed by each college&apos;s written Institutional Subscription Agreement.</p>
          <p>Each institution remains the Data Fiduciary for its student, faculty, parent, and financial records. Campusone never sells institutional data or automatically modifies signed subscription contracts.</p>
          <p>Suspension of overdue or expired subscriptions restricts operational access according to configured lifecycle policies while preserving institutional data retention obligations.</p>
        </div>
      </div>
    </CompanyShell>
  );
}

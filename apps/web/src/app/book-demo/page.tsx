import { CompanyShell } from '../../components/company/CompanyShell';
import { DemoLeadForm } from '../../components/company/CompanyInteractive';

export default function BookDemoPage() {
  return (
    <CompanyShell>
      <div className="mx-auto max-w-3xl space-y-6 px-4 py-12 sm:px-6">
        <div>
          <h1 className="text-3xl font-bold text-[#0F172A]">Book a Campusone Demo</h1>
          <p className="mt-2 text-sm text-[#555555]">Submissions go directly into Campusone Company Sales CRM for institutional walkthrough scheduling.</p>
        </div>
        <DemoLeadForm />
      </div>
    </CompanyShell>
  );
}

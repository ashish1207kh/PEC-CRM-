import { CompanyShell } from '../../components/company/CompanyShell';
import { LiveSystemStatusWidget } from '../../components/company/CompanyInteractive';

export default function SystemStatusPage() {
  return (
    <CompanyShell>
      <div className="mx-auto max-w-4xl space-y-6 px-4 py-12 sm:px-6">
        <h1 className="text-3xl font-bold text-[#0F172A]">Campusone System Status</h1>
        <LiveSystemStatusWidget />
      </div>
    </CompanyShell>
  );
}

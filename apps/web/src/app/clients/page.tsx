import { CompanyShell } from '../../components/company/CompanyShell';
import { LiveClientsSection } from '../../components/company/CompanyInteractive';

export default function ClientsPage() {
  return (
    <CompanyShell>
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-12 sm:px-6">
        <div>
          <h1 className="text-3xl font-bold text-[#0F172A]">Institutional Clients</h1>
          <p className="mt-2 text-sm text-[#555555]">Only verified colleges that have approved public listing appear below.</p>
        </div>
        <LiveClientsSection />
      </div>
    </CompanyShell>
  );
}

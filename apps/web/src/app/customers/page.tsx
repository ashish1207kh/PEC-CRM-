import Link from 'next/link';
import { CompanyShell } from '../../components/company/CompanyShell';
import { LiveClientsSection } from '../../components/company/CompanyInteractive';

export default function CustomersPage() {
  return (
    <CompanyShell>
      <section className="mx-auto max-w-6xl space-y-8 px-4 py-14 sm:px-6">
        <div className="space-y-3">
          <h1 className="font-display text-3xl font-bold text-[#0F172A] sm:text-4xl">Authorized Campusone Customers</h1>
          <p className="max-w-2xl text-sm text-[#555555]">
            Institutional showcases appear strictly with formal customer permission. Sandbox beta colleges are kept isolated in our testing gateway.
          </p>
        </div>
        <LiveClientsSection />
        <div className="rounded-[10px] border border-slate-200 bg-white p-6 flex flex-wrap items-center justify-between gap-4">
          <div className="text-xs text-[#555555]">
            Looking to sign in to an unlisted institutional workspace? Use Central Institution Discovery with your college code or custom domain.
          </div>
          <Link href="/login" className="rounded-[10px] bg-[#0F172A] px-4 py-2 text-xs font-semibold text-white">
            Find Your Institution
          </Link>
        </div>
      </section>
    </CompanyShell>
  );
}

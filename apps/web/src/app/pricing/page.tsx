import { CompanyShell } from '../../components/company/CompanyShell';
import { LivePlansSection } from '../../components/company/CompanyInteractive';

export default function PricingPage() {
  return (
    <CompanyShell>
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-12 sm:px-6">
        <div>
          <h1 className="text-3xl font-bold text-[#0F172A]">Subscription Plans</h1>
          <p className="mt-2 text-sm text-[#555555]">Flexible institutional plans configurable by student strength, storage allocation, and enabled modules.</p>
        </div>
        <LivePlansSection />
      </div>
    </CompanyShell>
  );
}

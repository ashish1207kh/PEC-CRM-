import { CompanyShell } from '../../components/company/CompanyShell';

export default function RefundPolicyPage() {
  return (
    <CompanyShell>
      <div className="mx-auto max-w-4xl space-y-4 px-4 py-12 sm:px-6">
        <h1 className="text-3xl font-bold text-[#0F172A]">Subscription Cancellation &amp; Refund Policy</h1>
        <div className="rounded-[10px] border border-slate-200 bg-white p-6 space-y-3 text-xs leading-relaxed text-[#555555]">
          <p>Subscription upgrades, scheduled downgrades, credit notes, and contractual refunds are processed cleanly against issued tax invoices and recorded ledger credit notes.</p>
          <p>Historical issued invoices remain immutable for financial audit compliance; approved adjustments are recorded via separate credit notes and payment reconciliation entries.</p>
        </div>
      </div>
    </CompanyShell>
  );
}

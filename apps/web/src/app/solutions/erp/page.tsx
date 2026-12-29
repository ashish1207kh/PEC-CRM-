import Link from 'next/link';
import { CompanyShell } from '../../../components/company/CompanyShell';

export default function SolutionErpPage() {
  return (
    <CompanyShell>
      <div className="mx-auto max-w-4xl space-y-5 px-4 py-12 sm:px-6">
        <h1 className="text-3xl font-bold text-[#0F172A]">Academic &amp; Campus ERP Solution</h1>
        <p className="text-sm text-[#555555]">Configurable regulation rules (such as Anna University R2024), attendance tracking (Manual, rotating QR, RFID/biometric interfaces), 4-step approved examinations, counter fee receipts, hostel, transport, library, placement, and certificates.</p>
        <Link href="/book-demo" className="inline-block rounded-[10px] bg-[#981A1E] px-5 py-2.5 text-sm font-semibold text-white">Request ERP Demo</Link>
      </div>
    </CompanyShell>
  );
}

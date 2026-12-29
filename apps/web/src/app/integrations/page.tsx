import { CompanyShell } from '../../components/company/CompanyShell';

export default function IntegrationsPage() {
  return (
    <CompanyShell>
      <div className="mx-auto max-w-4xl space-y-6 px-4 py-12 sm:px-6">
        <h1 className="text-3xl font-bold text-[#0F172A]">Integrations &amp; Architecture</h1>
        <div className="grid gap-4 sm:grid-cols-2 text-xs text-[#555555]">
          {[
            ['Vercel + Next.js Proxy', 'Edge web delivery proxying authenticated API requests with private, no-store headers.'],
            ['Railway PostgreSQL & Redis', 'Managed PostgreSQL 16 FORCE RLS database and tenant-namespaced Redis session/health cache.'],
            ['Python FastAPI + OpenCV + PaddleOCR', 'Dedicated OCR extraction service secured by constant-time internal authentication tokens.'],
            ['Modular Payment & Comms Adapters', 'Sandbox Razorpay webhook verification, SMTP/SES email, DLT SMS, and WhatsApp Business adapter interfaces.'],
          ].map(([t, d]) => (
            <div key={t} className="rounded-[10px] border border-slate-200 bg-white p-5">
              <strong className="text-sm text-[#0F172A]">{t}</strong>
              <p className="mt-1.5 leading-relaxed">{d}</p>
            </div>
          ))}
        </div>
      </div>
    </CompanyShell>
  );
}

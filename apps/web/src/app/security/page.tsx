import { CompanyShell } from '../../components/company/CompanyShell';

export default function SecurityPage() {
  return (
    <CompanyShell>
      <div className="mx-auto max-w-4xl space-y-6 px-4 py-12 sm:px-6">
        <h1 className="text-3xl font-bold text-[#0F172A]">Security &amp; Multi-Tenant Data Isolation</h1>
        <div className="space-y-4 text-sm leading-relaxed text-[#555555]">
          <div className="rounded-[10px] border border-slate-200 bg-white p-6">
            <h2 className="text-base font-bold text-[#0F172A]">PostgreSQL FORCE Row-Level Security</h2>
            <p className="mt-1.5 text-xs">Every institution-owned table enforces transaction-scoped PostgreSQL FORCE RLS under the non-owner runtime role (campusone_app) with zero BYPASSRLS privilege.</p>
          </div>
          <div className="rounded-[10px] border border-slate-200 bg-white p-6">
            <h2 className="text-base font-bold text-[#0F172A]">Authentication, Argon2id &amp; RBAC/ABAC</h2>
            <p className="mt-1.5 text-xs">Argon2id password hashing, httpOnly JWT + rotating refresh tokens, double-submit CSRF tokens, TOTP MFA for privileged roles, and fail-closed deny-by-default authorization across 30 roles.</p>
          </div>
          <div className="rounded-[10px] border border-slate-200 bg-white p-6">
            <h2 className="text-base font-bold text-[#0F172A]">Private Storage Vault &amp; Audit Immutability</h2>
            <p className="mt-1.5 text-xs">Financial PDFs, marksheets, and certificates remain inside private vault storage (never public Cloudinary folders). Audit logs enforce append-only database permissions.</p>
          </div>
        </div>
      </div>
    </CompanyShell>
  );
}

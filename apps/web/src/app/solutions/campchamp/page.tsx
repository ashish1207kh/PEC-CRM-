import Link from 'next/link';
import { CompanyShell } from '../../../components/company/CompanyShell';

export default function SolutionCampChampPage() {
  return (
    <CompanyShell>
      <div className="mx-auto max-w-4xl space-y-5 px-4 py-12 sm:px-6">
        <h1 className="text-3xl font-bold text-[#0F172A]">CampChamp AI Assistant &amp; Marksheet OCR</h1>
        <p className="text-sm text-[#555555]">Deterministic database-first answers for attendance, published marks, fee invoices, and workflows—strictly scoped to the signed-in role and institution, paired with local OpenCV/PaddleOCR marksheet scanning requiring human sign-off.</p>
        <Link href="/book-demo" className="inline-block rounded-[10px] bg-[#981A1E] px-5 py-2.5 text-sm font-semibold text-white">See CampChamp Live</Link>
      </div>
    </CompanyShell>
  );
}

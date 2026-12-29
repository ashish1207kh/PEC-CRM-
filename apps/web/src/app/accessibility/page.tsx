import Link from 'next/link';
import { CompanyShell } from '../../components/company/CompanyShell';

export default function AccessibilityPage() {
  return (
    <CompanyShell>
      <div className="mx-auto max-w-4xl space-y-4 px-4 py-12 sm:px-6">
        <h1 className="text-3xl font-bold text-[#0F172A]">Accessibility Statement (WCAG 2.2 AA)</h1>
        <div className="rounded-[10px] border border-slate-200 bg-white p-6 space-y-3 text-xs leading-relaxed text-[#555555]">
          <p>Campusone designs every marketing page, administrator console, and college workspace for keyboard navigation, screen-reader landmarks (NVDA, VoiceOver, TalkBack), accessible colour contrast pairs, and reduced-motion preferences.</p>
          <p>Authenticated users can customize typography size, high contrast, focus indicators, and read-aloud preferences directly in the Accessibility panel inside the portal header.</p>
          <Link href="/support" className="inline-block font-semibold text-[#981A1E] underline">Report an accessibility barrier</Link>
        </div>
      </div>
    </CompanyShell>
  );
}

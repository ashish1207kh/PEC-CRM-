import { PublicChamp } from '../campchamp/CampChamp';
import { AccessibilityProvider } from '../components/a11y/AccessibilityProvider';
import type { Metadata } from 'next';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import './globals.css';

export const metadata: Metadata = {
  title: 'CampusOne — Prathyusha Engineering College',
  description: 'Prathyusha Engineering College ERP & Admissions CRM',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="light">
      <body className="min-h-screen bg-bg text-text antialiased">
        <AccessibilityProvider>
          {children}
          <PublicChamp />
        </AccessibilityProvider>
      </body>
    </html>
  );
}

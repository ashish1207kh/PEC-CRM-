import React from 'react';
import Link from 'next/link';
import { BookOpen, Bus, Home, Utensils } from 'lucide-react';

const CARDS = [
  { href: '/library', icon: BookOpen, title: 'Central Library', desc: 'Print books, journals, IEEE/digital access & reading halls.' },
  { href: '/hostel', icon: Home, title: 'Boys & Girls Hostels', desc: 'On-campus residential blocks, study halls & warden oversight.' },
  { href: '/transport', icon: Bus, title: 'College Bus Transport', desc: 'Bus network connecting Chennai & Tiruvallur corridors.' },
  { href: '/academics', icon: Utensils, title: 'Dining Mess & Amenities', desc: 'Campus dining halls, sports grounds, and medical support.' },
];

export default function FacilitiesPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6">
      <div>
        <h1 className="text-2xl font-bold text-text">Campus Infrastructure &amp; Facilities</h1>
        <p className="mt-1 text-sm text-muted">Essential facilities supporting students and faculty at Prathyusha Engineering College.</p>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {CARDS.map((c) => {
          const Icon = c.icon;
          return (
            <Link key={c.title} href={c.href} className="rounded-xl border border-border bg-surface p-6 transition hover:border-primary">
              <Icon className="h-5 w-5 text-primary" aria-hidden="true" />
              <h2 className="mt-3 text-base font-bold text-text">{c.title}</h2>
              <p className="mt-1 text-xs text-muted">{c.desc}</p>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

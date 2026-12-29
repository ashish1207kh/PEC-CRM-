'use client';
import { useState, useEffect } from 'react';
import { apiFetch } from '../lib/api';

export type Brand = { code: string; name: string; color: string; logo: string };

export function CollegeBrand({ code, name }: { code: string; name: string }) {
  const [data, set] = useState<Brand>();
  useEffect(() => {
    let active = true;
    if (!/^[A-Z0-9-]{2,20}$/.test(code)) return;
    const t = setTimeout(
      () =>
        void apiFetch<Brand>('/colleges/brand/' + code)
          .then((b) => {
            if (active) set(b);
          })
          .catch(() => {}),
      200,
    );
    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [code]);
  const b = data?.code === code ? data : null;
  return (
    <span
      className="flex items-center gap-2 border-l-4 pl-2 text-sm font-semibold text-text"
      style={{ borderColor: b?.color || '#981A1E' }}
    >
      {b?.logo && <img alt="" src={b.logo} className="h-10 w-10 object-contain" />}
      {b?.name || name}
    </span>
  );
}

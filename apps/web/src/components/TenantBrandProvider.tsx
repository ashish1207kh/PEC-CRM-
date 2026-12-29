'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { generateBrandCssVariables, TenantBrandConfig } from '@campusone/branding';
import { apiFetch } from '../lib/api';

export interface PublicBrandResponse extends TenantBrandConfig {
  cssVariables: Record<string, string>;
  isDemo: boolean;
}

const brandCache = new Map<string, PublicBrandResponse>();

export function useTenantBrand(rawCode?: string) {
  const code = (rawCode || '').trim().toUpperCase();
  const [brand, setBrand] = useState<PublicBrandResponse | null>(() => (code ? brandCache.get(code) ?? null : null));
  const [loading, setLoading] = useState(Boolean(code && !brandCache.has(code)));

  useEffect(() => {
    let active = true;
    if (!code || !/^[A-Z0-9][A-Z0-9-]{1,19}$/.test(code)) {
      setLoading(false);
      return;
    }
    setLoading(!brandCache.has(code));
    apiFetch<PublicBrandResponse>(`/public/branding/${encodeURIComponent(code)}`)
      .then((res) => {
        if (!active || !res?.code) return;
        brandCache.set(code, res);
        setBrand(res);
      })
      .catch(() => {
        // Retain prior cached brand if available
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [code]);

  useEffect(() => {
    if (!brand?.faviconUrl) return;
    let link = document.querySelector<HTMLLinkElement>("link[rel='icon']");
    if (!link) {
      link = document.createElement('link');
      link.rel = 'icon';
      document.head.appendChild(link);
    }
    link.href = brand.faviconUrl;
  }, [brand?.faviconUrl]);

  const cssVars = useMemo(() => {
    if (!brand) return {};
    return brand.cssVariables || generateBrandCssVariables(brand);
  }, [brand]);

  return { brand, loading, cssVars };
}

export function BrandCssScope({
  code,
  children,
  className = '',
}: {
  code?: string;
  children: React.ReactNode;
  className?: string;
}) {
  const { cssVars } = useTenantBrand(code);
  return (
    <div style={cssVars as React.CSSProperties} className={className}>
      {children}
    </div>
  );
}

import type { NextConfig } from 'next';

const isProd = process.env.NODE_ENV === 'production' || process.env.VERCEL === '1';

const cspValue = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isProd ? '' : " 'unsafe-eval'"}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join('; ');

const nextConfig: NextConfig = {
  compress: true,
  poweredByHeader: false,
  async headers() {
    const commonHeaders = [
      { key: 'X-Frame-Options', value: 'DENY' },
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      { key: 'Permissions-Policy', value: 'camera=(self), microphone=(), geolocation=()' },
      { key: 'X-XSS-Protection', value: '0' },
      { key: 'Content-Security-Policy', value: cspValue },
      ...(isProd ? [{ key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' }] : []),
    ];
    return [{ source: '/(.*)', headers: commonHeaders }];
  },
  async rewrites() {
    if (process.env.API_BACKEND_URL) {
      return [
        {
          source: '/api/v1/:path*',
          destination: `${process.env.API_BACKEND_URL.replace(/\/$/, '')}/api/v1/:path*`,
        },
      ];
    }
    if (!process.env.VERCEL && process.env.DISABLE_LOCAL_NEST_PROXY !== '1') {
      return [
        {
          source: '/api/v1/:path*',
          destination: 'http://127.0.0.1:3001/api/v1/:path*',
        },
      ];
    }
    return [];
  },
};

export default nextConfig;

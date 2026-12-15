import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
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

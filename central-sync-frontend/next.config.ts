import type { NextConfig } from 'next';

const target = (process.env.CENTRAL_API_URL ?? 'http://localhost:3000').replace(/\/+$/, '');

const nextConfig: NextConfig = {
  async rewrites() {
    return [{ source: '/api/central/:path*', destination: `${target}/:path*` }];
  },
};

export default nextConfig;

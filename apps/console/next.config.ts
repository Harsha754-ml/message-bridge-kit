import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@messagebridge/contracts'],
};

export default nextConfig;

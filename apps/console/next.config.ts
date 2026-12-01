import type { NextConfig } from 'next';
import { loadEnvFile } from 'node:process';
import path from 'node:path';

try {
  loadEnvFile(path.resolve(__dirname, '../../.env'));
} catch (error) {
  if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
}

const nextConfig: NextConfig = {
  transpilePackages: ['@messagebridge/contracts'],
};

export default nextConfig;

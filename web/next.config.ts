import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Valores por defecto de create-next-app 16.4.
  cacheComponents: true,
  partialPrefetching: true,
  // No anunciar el framework en las respuestas.
  poweredByHeader: false,
};

export default nextConfig;

/** @type {import('next').NextConfig} */
// Same-origin API proxy: the browser never talks to the backend host directly.
// /api/v1/* → BACKEND_URL (default http://127.0.0.1:4000). This keeps the app
// portable: any host serving Next can reach the API, no CORS/env gymnastics.
const BACKEND_URL = process.env.BACKEND_URL ?? 'http://127.0.0.1:4000';

const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  images: { remotePatterns: [{ protocol: 'https', hostname: '**' }] },
  async rewrites() {
    return [
      { source: '/api/v1/:path*', destination: `${BACKEND_URL}/api/v1/:path*` },
    ];
  },
};
export default nextConfig;

import type { NextConfig } from 'next';

const isDev = process.env.NODE_ENV === 'development';

/**
 * Pages can only connect to this site and to the language model a person may
 * turn on. The browser blocks everything else, so financial data has nowhere
 * to go even if a dependency were to misbehave.
 */
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  `connect-src 'self' https://api.anthropic.com${isDev ? ' ws:' : ''}`,
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  headers: async () => [
    {
      source: '/:path*',
      headers: [
        { key: 'Content-Security-Policy', value: contentSecurityPolicy },
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'no-referrer' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
      ],
    },
  ],
  // Addresses from before version 1.0
  redirects: async () => [
    { source: '/pricing', destination: '/', permanent: false },
    { source: '/security', destination: '/privacy', permanent: false },
    { source: '/login', destination: '/dashboard', permanent: false },
    { source: '/signup', destination: '/start', permanent: false },
    { source: '/onboarding', destination: '/start', permanent: false },
    { source: '/chat', destination: '/ask', permanent: false },
    { source: '/settings/:path+', destination: '/settings', permanent: false },
  ],
};

export default nextConfig;

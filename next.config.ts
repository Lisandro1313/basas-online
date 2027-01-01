import type { NextConfig } from 'next';

const isDev = process.env.NODE_ENV === 'development';

/** Solo lo que la página usa: Firebase, Cloudinary y la música del release. */
const contentSecurityPolicy = [
  "default-src 'self'",
  // Next arranca la página con scripts en línea; en desarrollo además usa eval.
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://res.cloudinary.com",
  "media-src 'self' blob: https://res.cloudinary.com https://github.com https://*.githubusercontent.com",
  "connect-src 'self' https://*.googleapis.com https://api.cloudinary.com",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

const nextConfig: NextConfig = {
  poweredByHeader: false,
  headers: async () => [
    {
      source: '/:path*',
      headers: [
        { key: 'Content-Security-Policy', value: contentSecurityPolicy },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'Permissions-Policy', value: 'camera=(), geolocation=(), microphone=(self)' },
      ],
    },
  ],
};

export default nextConfig;

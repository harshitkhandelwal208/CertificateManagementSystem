/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  images: {
    unoptimized: true,
  },
  output: 'standalone',
  outputFileTracingIncludes: {
    '/api/templates/coastal-care': ['./lib/server/assets/coastal-care-5.pdf'],
  },
  async headers() {
    const policy = [
      "base-uri 'self'",
      "frame-ancestors 'none'",
      "object-src 'none'",
      "form-action 'self'",
      "worker-src 'self' blob:",
    ]
    if (process.env.NODE_ENV === 'production') policy.push("script-src 'self' 'unsafe-inline'")
    return [{
      source: '/:path*',
      headers: [
        { key: 'Content-Security-Policy', value: policy.join('; ') },
        { key: 'Referrer-Policy', value: 'no-referrer' },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'X-Frame-Options', value: 'DENY' },
        ...(process.env.NODE_ENV === 'production' ? [{ key: 'Strict-Transport-Security', value: 'max-age=31536000' }] : []),
      ],
    }]
  },
  allowedDevOrigins: ['192.168.56.1'],
}

export default nextConfig

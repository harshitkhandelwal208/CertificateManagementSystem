/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    unoptimized: true,
  },
  output: 'standalone',
  outputFileTracingIncludes: {
    '/api/templates/coastal-care': ['./lib/server/assets/coastal-care-5.pdf'],
  },
  allowedDevOrigins: ['192.168.56.1'],
}

export default nextConfig

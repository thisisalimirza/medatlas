/** @type {import('next').NextConfig} */
const nextConfig = {
  // Always render blocking metadata (title, description, canonical, robots)
  // inside <head> for every client, including Googlebot, instead of streaming
  // it into <body>.
  htmlLimitedBots: /.*/,

  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'example.com',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'placehold.co',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'upload.wikimedia.org',
        pathname: '/**',
      },
    ],
  },

  // Consolidate duplicate hosts onto the apex domain with permanent (308) redirects.
  async redirects() {
    return [
      {
        source: '/:path*',
        has: [{ type: 'host', value: 'medatlas-omega.vercel.app' }],
        destination: 'https://mymedstack.com/:path*',
        permanent: true,
      },
      {
        source: '/:path*',
        has: [{ type: 'host', value: 'www.mymedstack.com' }],
        destination: 'https://mymedstack.com/:path*',
        permanent: true,
      },
    ]
  },

  // Belt and braces: if the old Vercel host is ever served directly, keep it out of the index.
  async headers() {
    return [
      {
        source: '/:path*',
        has: [{ type: 'host', value: 'medatlas-omega.vercel.app' }],
        headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }],
      },
    ]
  },
}

module.exports = nextConfig

const apiOrigin = (process.env.API_ORIGIN || 'http://127.0.0.1:8042').replace(/\/+$/, '')
const standalone = Boolean(
  process.env.VERCEL &&
  ['localhost', '127.0.0.1', '[::1]'].includes(new URL(apiOrigin).hostname) &&
  process.env.DEMO_MODE !== 'false',
)
module.exports = {
  env: { CUP_PREVIEW: standalone ? 'yes' : 'no' },
  devIndicators: false,
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'Referrer-Policy', value: 'no-referrer' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
        ],
      },
    ]
  },
  async rewrites() {
    return standalone ? [] : { beforeFiles: [{ source: '/api/:path*', destination: apiOrigin + '/api/:path*' }] }
  },
}

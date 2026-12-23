module.exports = {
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
    return [{ source: '/api/:path*', destination: (process.env.API_ORIGIN || 'http://127.0.0.1:8042') + '/api/:path*' }]
  },
}

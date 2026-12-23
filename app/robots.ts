import { origin } from './server'
export default function robots() {
  return {
    rules: { userAgent: '*', disallow: ['/admin', '/account', '/checkout', '/api/'] },
    sitemap: origin + '/sitemap.xml',
  }
}

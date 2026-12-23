import { load, origin } from './server'
export const dynamic = 'force-dynamic'
export default async function sitemap() {
  const d = await load()
  return [
    '',
    'cups',
    'story',
    'how-it-works',
    'sustainability',
    'wholesale',
    'contact',
    ...(d?.products || []).map((p) => 'cups/' + p.slug),
  ].map((path) => ({ url: origin + '/' + path }))
}

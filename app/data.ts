export type Variant = { id: number; price: number; stock: number; name: string; units: number }
export type Product = {
  id: number
  slug: string
  name: string
  flavour: string
  capacity: number
  description: string
  images: string[]
  variants: Variant[]
  details: Record<string, string>
}
export type Row = Record<string, any>
export type Data = {
  products: Product[]
  settings: Record<string, string>
  demo: boolean
  cod: boolean
  gateway: boolean
  reviews: Row[]
  media_gallery: Row[]
  banners: Row[]
  faqs: Row[]
  blog_posts: Row[]
}
export type Line = { id: number; qty: number }
export const routes: Record<string, string> = {
  '': 'Home',
  cups: 'Our Cups',
  'how-it-works': 'How It Works',
  story: 'Our Story',
  sustainability: 'Sustainability',
  wholesale: 'Wholesale',
  contact: 'Contact',
  account: 'My account',
  checkout: 'Checkout',
  admin: 'Admin',
  privacy: 'Privacy Policy',
  terms: 'Terms and Conditions',
  delivery: 'Shipping Policy',
  refund: 'Refund Policy',
  faqs: 'FAQs',
  track: 'Track Order',
  blog: 'Journal',
}
export const money = (v: number) => '₹' + (v / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 })
export async function api(url: string, data?: unknown) {
  if (process.env.CUP_PREVIEW === 'yes') return (await import('./preview')).simulate(url, data as Row) as any
  const r = await fetch(
    '/api/' + url,
    data === undefined
      ? { cache: 'no-store' }
      : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) },
  )
  const d = await r.json().catch(() => ({}))
  if (!r.ok)
    throw Error(typeof d.detail === 'string' ? d.detail : 'Unable to complete request. Check your details and retry.')
  return d
}

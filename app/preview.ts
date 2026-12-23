import type { Data, Line, Row } from './data'

// Public, fictional catalogue for standalone frontend previews only.
const packs = [3, 6, 12, 24, 50, 100]
const descriptions = [
  'Rich cocoa goodness with a satisfying crunch.',
  'Light, sweet and beautifully balanced.',
  'A familiar Indian flavour made for chai lovers.',
  'Discover all three flavours.',
]
export const preview: Data = {
  demo: true,
  cod: false,
  gateway: false,
  reviews: [],
  media_gallery: [],
  banners: [],
  faqs: [],
  blog_posts: [],
  settings: {
    heroImage: '/cup.webp',
    hero: 'WHY JUST|DRINK IT,|WHEN YOU CAN|EAT IT?',
    intro:
      'Meet the delicious edible cup that makes every sip a little more exciting. Enjoy your favourite drink, then enjoy the cup too.',
    cream: '#FFF8E7',
    brown: '#492719',
    green: '#789A55',
    announcement: 'Sip It. Enjoy It. Eat It. · Demo store',
  },
  products: ['Chocolate', 'Vanilla', 'Elaichi', 'Assorted'].map((flavour, i) => {
    const slug = flavour.toLowerCase()
    return {
      slug,
      id: i + 1,
      name: flavour + (i === 3 ? ' Flavour Box' : ' Edible Cup'),
      flavour,
      description: descriptions[i],
      images: ['/' + slug + '.webp', '/cup.webp'],
      capacity: 100,
      details: {},
      variants: packs.map((units, j) => ({
        units,
        id: i * 6 + j + 1,
        name: j === 0 ? 'Trial Pack' : j === 5 ? 'Wholesale Carton' : 'Pack of ' + units,
        price: (100 + i * 10) * units,
        stock: 30,
      })),
    }
  }),
}
export function simulate(url: string, payload: Row = {}): Row {
  if (url === 'me') return {}
  if (url.startsWith('pin/')) {
    if (!/^pin\/[1-9]\d{5}$/.test(url)) throw Error('Enter a six-digit Indian PIN.')
    return { message: 'Simulated availability', shipping: 0 }
  }
  if (url.startsWith('track/')) {
    const saved = sessionStorage.getItem('cup-preview:' + url.slice(6))
    if (!saved) throw Error('Demo orders are available only in the original tab.')
    return JSON.parse(saved)
  }
  if (url !== 'orders' && url !== 'quote') throw Error('This feature requires the store server.')
  const items = payload.cart.map(({ id, qty }: Line) => {
    const p = preview.products.find((p) => p.variants.some((v) => v.id === id))
    const v = p?.variants.find((v) => v.id === id)
    if (!p || !v || !Number.isInteger(qty) || qty < 1 || qty > v.stock)
      throw Error('Check the quantity or remove unavailable cups.')
    return { id, variant_id: id, name: p.name + ' · ' + v.name, qty, price: v.price }
  })
  const code = payload.code?.trim().toUpperCase()
  if (code && code !== 'DEMO10') throw Error('Invalid coupon')
  const subtotal = items.reduce((s: number, i: Row) => s + i.price * i.qty, 0)
  const discount = code ? Math.round(subtotal * 0.1) : 0
  const summary = { subtotal, discount, shipping: 0, tax: 0, total: subtotal - discount }
  if (url === 'quote') return summary
  if (!items.length || payload.method !== 'Demo' || payload.total !== summary.total)
    throw Error('Refresh your demo checkout.')
  const token = crypto.randomUUID()
  const order = {
    token,
    id: token.slice(0, 8),
    items,
    created: new Date().toISOString(),
    payment: 'Simulated',
    status: 'Demo only',
    ...summary,
  }
  sessionStorage.setItem('cup-preview:' + token, JSON.stringify(order))
  return order
}

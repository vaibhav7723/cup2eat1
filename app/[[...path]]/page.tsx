import { notFound } from 'next/navigation'
import { load, origin } from '../server'
import { routes } from '../data'
import Store from '../Store'
type Params = { params: Promise<{ path?: string[] }> }
export async function generateMetadata({ params }: Params) {
  const path = (await params).path?.join('/') || '',
    d = await load(),
    p = d?.products.find((x) => 'cups/' + x.slug === path)
  const title = (p?.name || routes[path] || 'Shop') + ' | CUP2EAT • Edible Cups India'
  const description =
    p?.description ||
    (path === 'wholesale'
      ? 'Edible cups wholesale for cafes, weddings and events in India. Request a biscuit cups bulk order.'
      : 'Explore CUP2EAT edible tea cups, edible coffee cups and biscuit cups. Sip It. Enjoy It. Eat It.')
  return {
    title,
    description,
    robots: { index: !!d && !d.demo && !['admin', 'account', 'checkout', 'track'].includes(path) },
    openGraph: { title, description, images: [new URL(p?.images[0] || '/cup.webp', origin).href] },
  }
}
export default async function Page({ params }: Params) {
  const path = (await params).path?.join('/') || '',
    d = await load(),
    p = d?.products.find((x) => 'cups/' + x.slug === path)
  if (!d)
    return (
      <main className='section stack'>
        <h1>CUP2EAT</h1>
        <p>Our store is temporarily unavailable. Please try again shortly.</p>
        <a className='btn' href={'/' + path.split('/').map(encodeURIComponent).join('/')}>
          Try again
        </a>
      </main>
    )
  if (!Object.hasOwn(routes, path) && !p) notFound()
  const json = {
    '@context': 'https://schema.org',
    ...(p
      ? {
          '@type': 'Product',
          name: p.name,
          image: p.images.map((x) => new URL(x, origin).href),
          description: p.description,
          brand: { '@type': 'Brand', name: 'CUP2EAT' },
          offers: d.demo
            ? undefined
            : p.variants.map((v) => ({
                '@type': 'Offer',
                price: v.price / 100,
                priceCurrency: 'INR',
                availability: 'https://schema.org/' + (v.stock ? 'InStock' : 'OutOfStock'),
              })),
        }
      : { '@type': 'Organization', name: 'CUP2EAT', url: origin }),
  }
  return (
    <>
      <script
        type='application/ld+json'
        dangerouslySetInnerHTML={{ __html: JSON.stringify(json).replace(/</g, '\\u003c') }}
      />
      <Store data={d} path={path} />
    </>
  )
}

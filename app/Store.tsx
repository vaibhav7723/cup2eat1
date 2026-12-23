'use client'
import { useState, useEffect, createContext, useContext, useRef } from 'react'
import {
  Search,
  UserRound,
  ShoppingBag,
  Menu,
  X,
  ArrowUpRight,
  MessageCircle,
  Home,
  Heart,
  Coffee,
  ArrowRight,
  Sparkle,
} from 'lucide-react'
import { Data, Product, Line, Row, routes, api } from './data'
import { Hero, Experience, Steps, Features } from './Home'
import { Catalogue, ProductView, Basket, Checkout, Account, Auth, Reviews } from './Shop'
import { Info, Message, Social, Footer } from './Info'
import dynamic from 'next/dynamic'
import Lenis from 'lenis'
const Admin = dynamic(() => import('./Admin'))
type StoreState = {
  data: Data
  me: Row
  cart: Line[]
  saved: number[]
  setPanel: (p: string) => void
  put: (id: number, qty: number) => void
  save: (id: number) => void
  update: (l: Line[]) => void
  notify: (s: string) => void
  code: string
  setCode: (s: string) => void
}
export const Context = createContext<StoreState>(null!)
export const useStore = () => useContext(Context)
export function Logo() {
  return (
    <a className='logo' href='/' aria-label='CUP2EAT home'>
      CUP<span>2</span>EAT
    </a>
  )
}
export function Whatsapp({
  text = 'Hello CUP2EAT, I would like to know more about your edible cups.',
  float = false,
}: {
  text?: string
  float?: boolean
}) {
  const n = useStore().data.settings.whatsapp
  return n ? (
    <a
      href={'https://wa.me/' + n + '?text=' + encodeURIComponent(text)}
      target='_blank'
      rel='noopener'
      className={float ? 'wa' : 'btn alt'}
      aria-label='WhatsApp'
    >
      <MessageCircle />
      {!float && 'Connect on WhatsApp'}
    </a>
  ) : null
}
export default function Store({ data, path }: { data: Data; path: string }) {
  const [panel, setPanel] = useState(''),
    [me, setMe] = useState<Row>({}),
    [cart, setCart] = useState<Line[]>([]),
    [saved, setSaved] = useState<number[]>([]),
    [msg, notify] = useState(''),
    [ready, setReady] = useState(false),
    [code, setCode] = useState(''),
    [q, query] = useState(''),
    [banner, B] = useState(0)
  const pending = useRef(Promise.resolve<any>(undefined))
  const modal = useRef<HTMLDialogElement>(null)
  const products = data.products,
    s = data.settings,
    p = products.find((v) => 'cups/' + v.slug === path)
  const nav = Object.entries(routes).slice(0, 7)
  useEffect(() => {
    const get = (k: string) => JSON.parse(localStorage.getItem(k) || '[]')
    api('me')
      .then((u) => {
        setMe(u)
        setCart(get('cart').length ? get('cart') : u.cart || [])
        setSaved([...new Set<number>([...get('saved'), ...(u.saved || [])])])
        setReady(true)
      })
      .catch((e) => notify(e.message))
    setCode(sessionStorage.getItem('code') || '')
    const scroller =
      matchMedia('(prefers-reduced-motion: reduce)').matches || path === 'admin'
        ? null
        : new Lenis({ autoRaf: true, anchors: true })
    const timer = setInterval(() => B((v) => v + 1), 6000)
    return () => {
      scroller?.destroy()
      clearInterval(timer)
    }
  }, [path])
  function update(l: Line[], w = saved) {
    setCart(l)
    setSaved(w)
    localStorage.setItem('cart', JSON.stringify(l))
    localStorage.setItem('saved', JSON.stringify(w))
    if (me.id)
      pending.current = pending.current
        .then(() =>
          fetch('/api/cart', {
            method: 'POST',
            keepalive: true,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ cart: l, saved: w }),
          }),
        )
        .catch((e) => notify(e.message))
  }
  function put(id: number, qty: number) {
    const lines = cart.filter((l) => l.id !== id)
    update(qty > 0 ? [...lines, { id, qty: Math.min(qty, 100) }] : lines)
  }
  function save(id: number) {
    update(cart, saved.includes(id) ? saved.filter((n) => n !== id) : [...saved, id])
  }
  useEffect(() => {
    if (panel) modal.current?.showModal()
    else modal.current?.close()
  }, [panel])
  useEffect(() => {
    const t = setTimeout(() => notify(''), 4500)
    return () => clearTimeout(t)
  }, [msg])
  const links = nav.map(([href, n]) => (
    <a href={'/' + href} key={n} aria-current={path === href ? 'page' : undefined}>
      {n}
    </a>
  ))
  const ctx = {
    data,
    me,
    cart,
    saved,
    put,
    save,
    update,
    setPanel,
    notify,
    code,
    setCode: (v: string) => {
      sessionStorage.setItem('code', v)
      setCode(v)
    },
  }
  const search = (
    <>
      <h2>Find your cup</h2>
      <input
        type='search'
        aria-label='Search cups'
        value={q}
        onChange={(e) => query(e.target.value)}
        placeholder='Search by flavour'
      />
      <Catalogue
        products={products.filter((x) => (x.name + ' ' + x.description).toLowerCase().includes(q.toLowerCase()))}
      />
    </>
  )
  const bag = (
    <button aria-label='Shopping Cart' className='bag' onClick={() => setPanel('Cart')}>
      <ShoppingBag />
      <b>{cart.reduce((n, l) => n + l.qty, 0)}</b>
    </button>
  )
  return (
    <Context.Provider value={ctx}>
      <div
        className='site'
        style={{ '--brown': s.brown, '--green': s.green, '--cream': s.cream } as React.CSSProperties}
      >
        {path === 'admin' ? (
          ready && (me.id ? <Admin /> : <Auth />)
        ) : (
          <>
            <div className='announcement'>
              <Sparkle />
              {data.banners[banner % data.banners.length]?.title || s.announcement || 'Sip It. Enjoy It. Eat It.'}
              <Sparkle />
            </div>
            <header>
              <Logo />
              <nav>{links}</nav>
              <div className='tools'>
                <button aria-label='Search' onClick={() => setPanel('Search')}>
                  <Search />
                </button>
                <a href='/account' aria-label='User Account'>
                  <UserRound />
                </a>
                {bag}
                <a href='/cups' className='btn'>
                  Order Now <ArrowUpRight />
                </a>
                <button className='hamb' aria-label='Open navigation' onClick={() => setPanel('Menu')}>
                  <Menu />
                </button>
              </div>
            </header>
            <main>
              {!path ? (
                <>
                  <Hero data={data} />
                  <Experience />
                  <ProductView />
                  <Steps />
                  {(data.demo || s.claimsApproved === 'yes') && <Features data={data} />}
                  <Social />
                  <Reviews />
                </>
              ) : path === 'cups' ? (
                <>
                  <div className='section center'>
                    <small>Eat Your Drink!</small>
                    <h1>Our Cups</h1>
                    <Catalogue products={products} />
                  </div>
                  <ProductView />
                </>
              ) : p ? (
                <ProductView product={p} />
              ) : path === 'how-it-works' ? (
                <>
                  <Experience />
                  <Steps />
                </>
              ) : path === 'checkout' ? (
                ready && <Checkout />
              ) : path === 'account' || path === 'track' ? (
                ready && <Account track={path === 'track'} />
              ) : (
                <Info path={path} />
              )}
            </main>
            <Footer />
            <Whatsapp float />
            <div className='bottom'>
              <a href='/' aria-label='Home'>
                <Home />
              </a>
              <a href='/cups' aria-label='Cups'>
                <Coffee />
              </a>
              <button aria-label='Wishlist' onClick={() => setPanel('Wishlist')}>
                <Heart />
              </button>
              {bag}
              <a href='/account' aria-label='Account'>
                <UserRound />
              </a>
            </div>
            <dialog
              ref={modal}
              className='drawer'
              onCancel={() => setPanel('')}
              data-lenis-prevent
              onClick={(e) => {
                if (e.target === e.currentTarget && e.clientX < e.currentTarget.getBoundingClientRect().left)
                  setPanel('')
              }}
            >
              <button className='close' onClick={() => setPanel('')} aria-label='Close'>
                <X />
              </button>
              {panel === 'Menu' ? (
                <nav>{links}</nav>
              ) : panel === 'Search' ? (
                search
              ) : (
                panel && <Basket wish={panel === 'Wishlist'} />
              )}
            </dialog>
          </>
        )}
        {msg && (
          <div className='toast' role='status'>
            {msg}
          </div>
        )}
      </div>
    </Context.Provider>
  )
}

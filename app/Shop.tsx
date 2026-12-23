'use client'
import { useEffect, useState, useRef } from 'react'
import { Minus, Plus, Heart, ArrowRight, ShoppingBag, Trash2, Rotate3D, ZoomIn, X } from 'lucide-react'
import { api, money, Row, Product, Line } from './data'
import { useStore, Whatsapp, Logo } from './Store'
import { Message, FAQ } from './Info'
import dynamic from 'next/dynamic'
const Cup = dynamic(() => import('./Cup'), { ssr: false })
export function Catalogue({ products }: { products: Product[] }) {
  const { data } = useStore()
  return (
    <>
      {data.demo && (
        <p className='note'>Demo catalogue · Test amounts, sample packs and concept imagery. No real sales.</p>
      )}
      <div className='catalogue'>
        {products.map((p) => (
          <a key={p.id} href={'/cups/' + p.slug}>
            <img loading='lazy' alt={p.name} src={p.images[0] || '/cup.webp'} />
            <h3>{p.name}</h3>
            {p.variants.length > 0 && (
              <span>
                {p.capacity} ml · From {money(p.variants[0].price)}
              </span>
            )}
            <ArrowRight />
          </a>
        ))}
      </div>
      {!products.length && <p>No cups available here yet.</p>}
    </>
  )
}
function Qty({ n, max, change }: { n: number; max: number; change: (v: number) => void }) {
  return (
    <div className='qty'>
      <button type='button' aria-label='Decrease' disabled={n <= 1} onClick={() => change(n - 1)}>
        <Minus />
      </button>
      {n}
      <button type='button' aria-label='Increase' disabled={n >= Math.min(max, 100)} onClick={() => change(n + 1)}>
        <Plus />
      </button>
    </div>
  )
}
export function ProductView({ product }: { product?: Product }) {
  const { data, cart, put, setPanel, save, saved } = useStore()
  const [index, I] = useState(0),
    [pack, P] = useState(0),
    [qty, Q] = useState(1),
    [image, A] = useState(0),
    [pin, F] = useState(''),
    [result, R] = useState(''),
    [city, C] = useState('')
  const zoom = useRef<HTMLDialogElement>(null),
    touch = useRef(0)
  const products = data.products,
    p = product || products[index]
  if (!p)
    return (
      <div className='section'>
        <a href='/contact'>Ask about our upcoming cups →</a>
      </div>
    )
  const v = p.variants[pack],
    imgs = p.images.length ? p.images : ['/cup.webp'],
    existing = cart.find((l) => l.id === v?.id)?.qty || 0
  const available = v && v.stock - existing >= qty
  function buy(now = false) {
    if (available) {
      put(v.id, qty + existing)
      if (now) location.href = '/checkout'
      else setPanel('Cart')
    }
  }
  return (
    <>
      <section className={'product section ' + (product ? 'detail' : p.slug)}>
        {!product && <h2>What’s Your Flavour?</h2>}
        <div className='split'>
          <div>
            {!product || image < 0 ? (
              <Cup flavour={p.slug} model={p.details.model} />
            ) : (
              <button
                className='zoom'
                onClick={() => zoom.current?.showModal()}
                onTouchStart={(e) => (touch.current = e.touches[0].clientX)}
                onTouchEnd={(e) => {
                  const d = touch.current - e.changedTouches[0].clientX
                  if (Math.abs(d) > 45) A((image + imgs.length + Math.sign(d)) % imgs.length)
                }}
              >
                <img alt={p.name} src={imgs[image]} />
                <ZoomIn />
              </button>
            )}
            {product && (
              <div className='actions thumbs'>
                {imgs.map((src, i) => (
                  <button key={i} onClick={() => A(i)}>
                    <img src={src} alt={'View ' + (i + 1)} />
                  </button>
                ))}
                <button className='btn alt' onClick={() => A(-1)}>
                  <Rotate3D /> 360°
                </button>
              </div>
            )}
            <dialog ref={zoom} className='enlarge' data-lenis-prevent>
              <button className='close' onClick={() => zoom.current?.close()} aria-label='Close zoom'>
                <X />
              </button>
              <img src={imgs[image]} alt={p.name} />
            </dialog>
          </div>
          <div className='stack'>
            <small>
              {data.demo ? 'Demo • Sample product · ' : ''}
              {p.capacity} ml
            </small>
            <h2>{p.name}</h2>
            <p>{p.description}</p>
            <div className='actions'>
              {products.map((x, i) =>
                product ? (
                  <a className='chip' key={x.id} aria-current={p.id === x.id} href={'/cups/' + x.slug}>
                    {x.flavour}
                  </a>
                ) : (
                  <button
                    className='chip'
                    key={x.id}
                    aria-pressed={p.id === x.id}
                    onClick={() => {
                      I(i)
                      P(0)
                      Q(1)
                    }}
                  >
                    {x.flavour}
                  </button>
                ),
              )}
            </div>
            {v ? (
              <>
                <label>
                  Pack size
                  <select
                    value={pack}
                    onChange={(e) => {
                      P(+e.target.value)
                      Q(1)
                    }}
                  >
                    {p.variants.map((a, i) => (
                      <option key={a.id} value={i}>
                        {a.name} · {a.units} cups
                      </option>
                    ))}
                  </select>
                </label>
                <h3>
                  {money(v.price * qty)}{' '}
                  <span className='note'>
                    {data.demo ? 'Test amount · ' : ''}
                    {v.stock ? 'In stock (' + v.stock + ')' : 'Sold out'}
                  </span>
                </h3>
                <div className='actions buy'>
                  <Qty n={qty} max={v.stock - existing} change={Q} />
                  <button className='btn' disabled={!available} onClick={() => buy()}>
                    <ShoppingBag />
                    Add to Cart
                  </button>
                  <button
                    aria-label='Save to wishlist'
                    onClick={() => {
                      save(v.id)
                      setPanel('Wishlist')
                    }}
                  >
                    <Heart fill={saved.includes(v.id) ? 'currentColor' : 'none'} />
                  </button>
                </div>
                <button className='btn alt' disabled={!available} onClick={() => buy(true)}>
                  Buy Now
                </button>
              </>
            ) : (
              <a href='/contact'>Enquire about availability</a>
            )}
            {!product ? (
              <a href={'/cups/' + p.slug}>Product details →</a>
            ) : (
              <>
                <div className='actions'>
                  <input
                    placeholder='Delivery PIN code'
                    aria-label='Delivery PIN code'
                    value={pin}
                    onChange={(e) => F(e.target.value)}
                  />
                  <button
                    className='chip'
                    onClick={() =>
                      api('pin/' + encodeURIComponent(pin))
                        .then((d) => R(d.message + ' · ' + money(d.shipping)))
                        .catch((e) => R(e.message))
                    }
                  >
                    Check delivery
                  </button>
                </div>
                <p role='status'>{result}</p>
                {data.settings.whatsapp && (
                  <>
                    <input placeholder='Your city' value={city} onChange={(e) => C(e.target.value)} />
                    <Whatsapp
                      text={`Hello CUP2EAT,\n\nI am interested in ordering your edible cups.\n\nProduct: ${p.name}\nFlavour: ${p.flavour}\nPack Size: ${v?.name || 'Please advise'}\nQuantity: ${qty}\nCity: ${city}\n\nPlease share availability and pricing.\n\nThank you.`}
                    />
                  </>
                )}
                {Object.entries(p.details)
                  .filter(([k]) => k !== 'model')
                  .map(([k, x]) => (
                    <details key={k}>
                      <summary>{k}</summary>
                      {x}
                    </details>
                  ))}
                {!Object.keys(p.details).length && (
                  <p>
                    Verified ingredients, allergens, nutrition and storage information are pending. Please confirm
                    before ordering.
                  </p>
                )}
              </>
            )}
          </div>
        </div>
      </section>
      {product && (
        <>
          <Reviews product={p.id} />
          <FAQ />
          <section className='section'>
            <h2>Try another flavour</h2>
            <Catalogue products={products.filter((x) => x.id !== p.id)} />
          </section>
        </>
      )}
    </>
  )
}
export function Reviews({ product }: { product?: number }) {
  const { data } = useStore(),
    [n, N] = useState(0),
    reviews = data.reviews.filter((r) => !product || r.product_id === product),
    r = reviews[n]
  return r ? (
    <section className='section center'>
      <h2>From our customers</h2>
      {r.photo && <img className='avatar' src={r.photo} alt={r.name} />}
      {r.video && <video src={r.video} controls />}
      <h3>{'★'.repeat(r.rating)} · Verified purchase</h3>
      <p>{r.description}</p>
      <p>
        {r.name} · {data.products.find((x) => x.id === r.product_id)?.name} · {r.created.slice(0, 10)}
      </p>
      <button onClick={() => N((n + 1) % reviews.length)}>Next review →</button>
    </section>
  ) : product ? (
    <p className='center'>No verified reviews yet.</p>
  ) : null
}
function useQuote() {
  const { cart, code } = useStore(),
    [quote, S] = useState<Row>({})
  useEffect(() => {
    let ok = true
    S({})
    if (cart.length)
      api('quote', { cart, code })
        .then((d) => ok && S(d))
        .catch((e) => ok && S({ error: e.message }))
    return () => {
      ok = false
    }
  }, [cart, code])
  return quote
}
function Summary({ quote }: { quote: Row }) {
  const { code, setCode, data } = useStore(),
    [input, I] = useState(code)
  return (
    <div className='stack'>
      <div className='actions'>
        <input
          aria-label='Coupon'
          placeholder={data.demo ? 'Try DEMO10' : 'Coupon'}
          value={input}
          onChange={(e) => I(e.target.value)}
        />
        <button type='button' className='chip' onClick={() => setCode(input)}>
          Apply
        </button>
        {code && (
          <button
            type='button'
            onClick={() => {
              I('')
              setCode('')
            }}
          >
            Clear
          </button>
        )}
      </div>
      {quote.error ||
        Object.keys(quote).map((k) => (
          <div className='between capitalize' key={k}>
            {k}
            <b>
              {k === 'discount' ? '−' : ''}
              {money(quote[k])}
            </b>
          </div>
        ))}
      {data.demo && <small>Demo only · no real order</small>}
    </div>
  )
}
function Lines({ wish = false }: { wish?: boolean }) {
  const { data, saved, save, cart, put, update, setPanel } = useStore()
  return (
    <>
      {(wish ? saved.map((id) => ({ id, qty: 1 })) : cart).map((l) => {
        const p = data.products.find((p) => p.variants.some((v) => v.id === l.id)),
          v = p?.variants.find((v) => v.id === l.id)
        function replace(id: number) {
          if (id === l.id) return
          const qty = (cart.find((x) => x.id === id)?.qty || 0) + l.qty
          update([...cart.filter((x) => x.id !== id && x.id !== l.id), { id, qty }])
        }
        return (
          <article key={l.id} className='line'>
            {p && v ? (
              <>
                <img src={p.images[0] || '/cup.webp'} alt={p.name} />
                <div className='stack'>
                  <a href={'/cups/' + p.slug}>{p.name}</a>
                  <b>{money(v.price * l.qty)}</b>
                  {wish ? (
                    <>
                      <span>{v.name}</span>
                      <button
                        disabled={!v.stock}
                        onClick={() => {
                          put(l.id, (cart.find((x) => x.id === l.id)?.qty || 0) + 1)
                          setPanel('Cart')
                        }}
                      >
                        Add to Cart
                      </button>
                    </>
                  ) : (
                    <>
                      <select
                        aria-label='Change pack or flavour'
                        value={v.id}
                        onChange={(e) => replace(+e.target.value)}
                      >
                        {data.products.flatMap((x) =>
                          x.variants.map((a) => (
                            <option key={a.id} disabled={!a.stock} value={a.id}>
                              {x.flavour} · {a.name}
                            </option>
                          )),
                        )}
                      </select>
                      <Qty n={l.qty} max={v.stock} change={(n) => put(l.id, n)} />
                      <button type='button' onClick={() => save(l.id)}>
                        {saved.includes(l.id) ? 'Saved ✓' : 'Save for later'}
                      </button>
                    </>
                  )}
                </div>
              </>
            ) : (
              'Unavailable'
            )}
            <button aria-label='Remove' type='button' onClick={() => (wish ? save(l.id) : put(l.id, 0))}>
              <Trash2 />
            </button>
          </article>
        )
      })}
    </>
  )
}
export function Basket({ wish }: { wish: boolean }) {
  const { cart, saved, setPanel } = useStore(),
    quote = useQuote()
  return (
    <div className='stack'>
      <h2>{wish ? 'Wishlist' : 'Your cart'}</h2>
      <button className='chip' onClick={() => setPanel(wish ? 'Cart' : 'Wishlist')}>
        {wish ? 'Cart' : 'Wishlist'} ({wish ? cart.length : saved.length})
      </button>
      {(wish ? saved : cart).length ? (
        <Lines wish={wish} />
      ) : (
        <>
          <p>Nothing here yet.</p>
          <a href='/cups' className='btn'>
            Explore cups
          </a>
        </>
      )}
      {!wish && cart.length > 0 && (
        <>
          <Summary quote={quote} />
          {quote.total !== undefined && (
            <a className='btn' href='/checkout'>
              Checkout <ArrowRight />
            </a>
          )}
        </>
      )}
    </div>
  )
}
export function Fields({ names, prefix = '', values = {} }: { names: string[]; prefix?: string; values?: Row }) {
  return (
    <div className='fields'>
      {names.map((raw) => {
        const name = raw.replace('?', ''),
          n = name.toLowerCase(),
          type =
            n === 'email'
              ? 'email'
              : n.includes('password')
                ? 'password'
                : n.includes('quantity')
                  ? 'number'
                  : n.includes('mobile') || n.includes('whatsapp')
                    ? 'tel'
                    : 'text'
        return (
          <label key={name}>
            {name}
            {n.includes('message') || n === 'description' ? (
              <textarea name={prefix + name} required={!raw.includes('?')} />
            ) : (
              <input
                type={type}
                name={prefix + name}
                defaultValue={values[name]}
                min={1}
                autoComplete={type === 'password' ? 'current-password' : n === 'email' ? 'email' : undefined}
                minLength={type === 'password' ? 10 : undefined}
                required={!raw.includes('?')}
                pattern={n.includes('pin') ? '[1-9][0-9]{5}' : type === 'tel' ? '[6-9][0-9]{9}' : undefined}
              />
            )}
          </label>
        )
      })}
    </div>
  )
}
const address = ['name', 'mobile', 'street', 'city', 'state', 'pin']
function getAddr(f: FormData, prefix = '') {
  return Object.fromEntries(address.map((k) => [k, f.get(prefix + k)]))
}
export function Checkout() {
  const { me, data, cart, code, update, setCode } = useStore(),
    quote = useQuote()
  const [different, D] = useState(false),
    [selected, S] = useState(-1),
    [busy, B] = useState(false),
    [error, E] = useState('')
  async function order(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    B(true)
    E('')
    const f = new FormData(e.currentTarget),
      shipping = getAddr(f)
    try {
      const o = await api('orders', {
        cart,
        code,
        shipping,
        billing: different ? getAddr(f, 'bill') : shipping,
        email: f.get('Email'),
        method: f.get('method'),
        total: quote.total,
      })
      const go = () => (location.href = '/track?token=' + o.token)
      update([])
      setCode('')
      localStorage.setItem('last', o.token)
      if (o.gateway) {
        const script = document.createElement('script')
        script.src = 'https://checkout.razorpay.com/v1/checkout.js'
        script.onload = () =>
          new (window as any).Razorpay({
            key: o.key,
            order_id: o.gateway,
            name: 'CUP2EAT',
            amount: o.total,
            currency: 'INR',
            prefill: { email: o.email, contact: shipping.mobile },
            handler: async (d: Row) => {
              try {
                await api('verify', d)
              } finally {
                go()
              }
            },
            modal: { ondismiss: go },
          }).open()
        script.onerror = go
        document.body.append(script)
      } else go()
    } catch (err) {
      E((err as Error).message)
      B(false)
    }
  }
  return (
    <section className='section'>
      <h1>Checkout</h1>
      {!cart.length && !busy ? (
        <a href='/cups'>Shop cups →</a>
      ) : (
        <form className='split' onSubmit={order}>
          <div className='stack'>
            {process.env.CUP_PREVIEW === 'yes' ? (
              <>
                <h3>Try checkout</h3>
                <p>This demo runs in this tab. No personal details, payment or delivery are required.</p>
              </>
            ) : (
              <>
                <h3>Shipping address</h3>
                {!me.id ? (
                  <p>
                    Continue as guest or <a href='/account'>sign in</a>.
                  </p>
                ) : (
                  <select aria-label='Saved address' value={selected} onChange={(e) => S(+e.target.value)}>
                    <option value={-1}>New address</option>
                    {me.addresses.map((a: Row, i: number) => (
                      <option key={a.id} value={i}>
                        {a.data.street}
                      </option>
                    ))}
                  </select>
                )}
                <Fields names={['Email']} values={{ Email: me.email }} />
                <Fields key={selected} names={address} values={me.addresses?.[selected]?.data} />
                <label>
                  <input type='checkbox' checked={different} onChange={(e) => D(e.target.checked)} /> Different billing
                  address
                </label>
                {different && <Fields names={address} prefix='bill' />}
              </>
            )}
            <h3>Payment</h3>
            <select name='method' required aria-label='Payment method'>
              {data.demo && <option value='Demo'>Simulated payment</option>}
              {data.gateway && <option value='Razorpay'>Razorpay · UPI, debit / credit card, net banking</option>}
              {data.cod && <option value='COD'>Cash on delivery</option>}
            </select>
          </div>
          <div className='stack'>
            <h3>Order summary</h3>
            <Lines />
            <Summary quote={quote} />
            <p role='alert'>{error}</p>
            <button
              className='btn'
              disabled={busy || quote.total === undefined || !(data.demo || data.gateway || data.cod)}
            >
              {busy ? 'Processing…' : data.demo ? 'Place demo order' : 'Place order'}
            </button>
          </div>
        </form>
      )}
    </section>
  )
}
export function Auth() {
  if (process.env.CUP_PREVIEW === 'yes')
    return (
      <section className='section stack'>
        <Logo />
        <h2>Store preview</h2>
        <p>Account and administrator access require a connected store server. You can try guest checkout here.</p>
        <a className='btn' href='/cups'>
          Explore cups
        </a>
      </section>
    )
  const [mode, M] = useState('login'),
    [msg, S] = useState('')
  useEffect(() => {
    if (location.search.includes('reset=')) M('reset')
  }, [])
  return (
    <section className='section narrow stack'>
      <Logo />
      <h2>{{ login: 'Sign in', register: 'Create account', forgot: 'Reset password', reset: 'New password' }[mode]}</h2>
      <form
        className='stack'
        onSubmit={async (e) => {
          e.preventDefault()
          try {
            const a = await api('auth', {
              ...Object.fromEntries(new FormData(e.currentTarget)),
              action: mode,
              token: new URLSearchParams(location.search).get('reset') || '',
            })
            if (a.message) S(a.message)
            else location.href = location.pathname
          } catch (e) {
            S((e as Error).message)
          }
        }}
      >
        <Fields names={mode === 'forgot' ? ['email'] : ['email', 'password']} />
        <p>{msg}</p>
        <button className='btn'>Continue</button>
      </form>
      <div className='actions'>
        {['login', 'register', 'forgot']
          .filter((k) => k !== mode)
          .map((k) => (
            <button
              className='chip'
              key={k}
              onClick={() => {
                M(k)
                S('')
              }}
            >
              {k === 'forgot' ? 'Forgot password?' : k}
            </button>
          ))}
      </div>
    </section>
  )
}
export function logout() {
  api('logout', {}).then(() => {
    localStorage.removeItem('cart')
    localStorage.removeItem('saved')
    localStorage.removeItem('last')
    location.href = '/'
  })
}
function OrderCard({ o }: { o: Row }) {
  const { update, setPanel, me, notify } = useStore()
  return (
    <article className='stack card'>
      <h3>
        Order #{o.id} · {o.status}
      </h3>
      <p>
        {o.payment} · {money(o.total)} · {o.created.slice(0, 10)}
      </p>
      {o.items.map((i: Row) => (
        <div key={i.id}>
          {i.name} × {i.qty}
          {o.status === 'Delivered' && me.id && (
            <details>
              <summary>Review this cup</summary>
              <form
                className='stack'
                onSubmit={(e) => {
                  e.preventDefault()
                  api('review', { item: i.id, ...Object.fromEntries(new FormData(e.currentTarget)) })
                    .then(() => notify('Review sent for moderation'))
                    .catch((e) => notify(e.message))
                }}
              >
                <Fields names={['name', 'description', 'photo?', 'video?']} />
                <select name='rating' aria-label='Rating'>
                  {[5, 4, 3, 2, 1].map((x) => (
                    <option key={x} value={x}>
                      {x} stars
                    </option>
                  ))}
                </select>
                <button className='btn'>Submit review</button>
              </form>
            </details>
          )}
        </div>
      ))}
      {o.carrier && (
        <p>
          {o.carrier} · {o.tracking} {o.awb} {o.live?.[0]?.current_status}
        </p>
      )}
      <div className='actions'>
        {process.env.CUP_PREVIEW === 'yes' ? (
          <button className='chip' onClick={() => window.print()}>
            Print demo receipt
          </button>
        ) : (
          <a className='chip' href={'/api/invoice/' + o.token}>
            Download invoice
          </a>
        )}
        <a href={'/track?token=' + o.token}>Track</a>
        <button
          className='chip'
          onClick={() => {
            update(o.items.map((i: Row) => ({ id: i.variant_id, qty: i.qty })))
            setPanel('Cart')
          }}
        >
          Reorder
        </button>
      </div>
    </article>
  )
}
export function Account({ track }: { track: boolean }) {
  const { me, setPanel, notify } = useStore(),
    [order, S] = useState<Row>(),
    [error, E] = useState('')
  useEffect(() => {
    if (track) {
      const t = new URLSearchParams(location.search).get('token') || localStorage.getItem('last')
      if (!t) {
        E('Sign in or use your order confirmation link.')
        return
      }
      const load = () =>
        api('track/' + t)
          .then((o) => {
            S(o)
            localStorage.setItem('last', t)
          })
          .catch((e) => E(e.message))
      load()
      const timer = setInterval(load, 30000)
      return () => clearInterval(timer)
    }
  }, [track])
  if (track)
    return (
      <section className='section narrow stack'>
        <h2>{order ? 'Order received' : 'Track order'}</h2>
        {order ? <OrderCard o={order} /> : error || 'Loading…'}
        <a href='/account'>My account →</a>
      </section>
    )
  if (!me.id) return <Auth />
  return (
    <section className='section stack'>
      <div className='between'>
        <h2>My account</h2>
        <button onClick={logout}>Sign out</button>
      </div>
      <p>{me.email}</p>
      <div className='actions'>
        <button className='chip' onClick={() => setPanel('Wishlist')}>
          Wishlist
        </button>
        {me.role !== 'Customer' && <a href='/admin'>Admin dashboard</a>}
      </div>
      {['profile', 'address'].map((url) => (
        <details key={url}>
          <summary>{url === 'profile' ? 'Edit profile' : 'Saved addresses'}</summary>
          {url === 'address' && me.addresses.map((a: Row) => <p key={a.id}>{Object.values(a.data).join(', ')}</p>)}
          <form
            className='stack'
            onSubmit={(e) => {
              e.preventDefault()
              api(url, Object.fromEntries(new FormData(e.currentTarget)))
                .then(() => location.reload())
                .catch((e) => notify(e.message))
            }}
          >
            <Fields names={url === 'profile' ? ['name'] : address} values={me} />
            <button className='btn'>Save</button>
          </form>
        </details>
      ))}
      <h3>Order history</h3>
      {me.orders.length ? me.orders.map((o: Row) => <OrderCard key={o.id} o={o} />) : 'No orders yet.'}
      <details>
        <summary>Get support</summary>
        <Message type='support' />
      </details>
    </section>
  )
}

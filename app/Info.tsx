'use client'
import Analytics from './Analytics'
import { useState, useRef } from 'react'
import { ArrowRight, Play, Pause, Maximize } from 'lucide-react'
import { motion } from 'motion/react'
import { api, money, routes, Row } from './data'
import { Logo, useStore, Whatsapp } from './Store'
import { Fields, Catalogue } from './Shop'
const industries =
  'Cafés|Tea stalls|Restaurants|Hotels|Ice cream parlours|Catering companies|Wedding planners|Corporate events|College festivals|Food distributors|Retail stores'.split(
    '|',
  )
export function Message({ type }: { type: string }) {
  const [result, R] = useState(''),
    [topic, T] = useState('Bulk ordering'),
    bulk = type === 'wholesale',
    news = type === 'newsletter'
  if (process.env.CUP_PREVIEW === 'yes') return news ? null : <p>Enquiries are unavailable in this browser demo.</p>
  return (
    <form
      className='stack'
      onSubmit={async (e) => {
        e.preventDefault()
        const f = e.currentTarget,
          action = (e.nativeEvent as SubmitEvent).submitter?.textContent
        try {
          const d = await api('message', { type, action, ...Object.fromEntries(new FormData(f)) })
          R(news ? 'Subscription saved.' : 'Thank you. Reference #' + d.id)
          f.reset()
        } catch (e) {
          R((e as Error).message)
        }
      }}
    >
      {bulk && (
        <>
          <label>
            Enquiry
            <select name='Interest' value={topic} onChange={(e) => T(e.target.value)}>
              {[
                'Bulk ordering',
                'Samples',
                'Partnership',
                'Distribution',
                'Custom branding',
                'Event order',
                'Wholesale catalogue',
              ].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
          <label>
            Business Type
            <select name='Business Type'>
              {[...industries, 'Other'].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
        </>
      )}
      {!bulk && !news && (
        <label>
          Topic
          <select name='Topic'>
            <option>Customer support</option>
            <option>Wholesale</option>
            <option>Distribution</option>
            <option>Other</option>
          </select>
        </label>
      )}
      <Fields
        names={
          news
            ? ['Email']
            : bulk
              ? [
                  'Full Name',
                  'Business Name',
                  'Mobile Number',
                  'WhatsApp Number?',
                  'Email',
                  'City',
                  'State',
                  'PIN Code',
                  'Required Quantity',
                  'Interested Flavours?',
                  'Monthly Requirement?',
                  'Additional Message?',
                ]
              : ['Full Name', 'Email', 'Message']
        }
      />
      <div className='actions'>
        <button className='btn'>
          {news ? 'Subscribe' : bulk ? 'Request Wholesale Pricing' : 'Send message'}
          <ArrowRight />
        </button>
        {bulk && (
          <>
            <button className='btn alt'>Request Sample</button>
            <Whatsapp
              text={
                'Hello CUP2EAT, I have a wholesale enquiry about ' + topic + '. Please share your catalogue and terms.'
              }
            />
          </>
        )}
      </div>
      <span role='status'>{result}</span>
    </form>
  )
}
function Calculator({ profit = false }: { profit?: boolean }) {
  const names = profit
    ? [
        'Purchase cost per edible cup (₹)',
        'Beverage preparation cost (₹)',
        'Selling price (₹)',
        'Daily sales',
        'Operating days per month',
      ]
    : ['Daily disposable cups', 'Operating days per month']
  const [v, V] = useState(profit ? [0, 0, 0, 50, 26] : [50, 26])
  const [a, b, s, q, d] = v,
    c = a + b,
    g = s - c
  const rs = profit
    ? {
        'Cost per serving': money(c * 100),
        'Gross profit per serving': money(g * 100),
        'Daily gross profit': money(g * q * 100),
        'Monthly gross profit': money(g * q * d * 100),
        'Gross profit margin': s ? ((100 * g) / s).toFixed(1) + '%' : '—',
      }
    : { 'Monthly cups replaced': a * b, 'Annual cups replaced': a * b * 12 }
  return (
    <section className='section sage'>
      <h2>{profit ? 'Estimate your gross profit' : 'How many cups could you replace?'}</h2>
      <div className='split'>
        <div className='stack'>
          {names.map((n, i) => (
            <label key={n}>
              {n}
              <input
                type='number'
                min='0'
                step='any'
                value={v[i] || ''}
                placeholder='0'
                onChange={(e) =>
                  V(
                    v.map((x, j) =>
                      i === j ? Math.max(0, Math.min(n.includes('days') ? 31 : 10000000, +e.target.value)) : x,
                    ),
                  )
                }
              />
            </label>
          ))}
        </div>
        <div className='stack'>
          {Object.entries(rs).map(([k, x]) => (
            <div className='between' key={k}>
              {k}
              <motion.b initial={{ opacity: 0.4 }} animate={{ opacity: 1 }} key={x}>
                {x}
              </motion.b>
            </div>
          ))}
          {profit && (
            <div>
              {['Serving cost', 'Selling price'].map((n, i) => (
                <div key={n}>
                  {n}
                  <motion.div className='bar' animate={{ width: ((i ? s : c) / Math.max(1, s, c)) * 100 + '%' }} />
                </div>
              ))}
            </div>
          )}
          <p>
            {profit
              ? 'Illustrative estimates excluding rent, staffing, taxes and other expenses.'
              : 'Estimates assume one disposable cup replaced per serving and 12 similar months. Actual waste depends on consumption and packaging.'}
          </p>
        </div>
      </div>
    </section>
  )
}
function Comparison() {
  const [i, I] = useState(2)
  const options = ['Plastic Cups', 'Paper Cups', 'Edible Cups']
  return (
    <div className='stack'>
      <div className='actions'>
        {options.map((n, j) => (
          <button className='chip' key={n} aria-pressed={i === j} onClick={() => I(j)}>
            {n}
          </button>
        ))}
      </div>
      {['Edibility', 'Disposal', 'Experience', 'Flavour', 'Potential replacement'].map((k, j) => (
        <div key={k} className='between'>
          <b>{k}</b>
          {
            [
              ['No', 'No', 'Yes'],
              ['Local plastic collection rules', 'Check lining and local rules', 'Eat or dispose of leftovers'],
              ['Sip and discard', 'Sip and discard', 'Sip and bite'],
              ['None intended', 'None intended', 'Biscuit finish'],
              ['Single-use container', 'Single-use container', 'One disposable cup per switch'],
            ][j][i]
          }
        </div>
      ))}
    </div>
  )
}
export function FAQ() {
  const { data } = useStore()
  return (
    <section className='section'>
      <h2>FAQs</h2>
      {[
        ...data.faqs,
        {
          title: 'How can I enquire about bulk orders?',
          body: 'Use the wholesale page to request samples or pricing.',
        },
        {
          title: 'Where can I track an order?',
          body: 'Open your order confirmation link, or visit Order history in your account.',
        },
      ].map((f, i) => (
        <details key={i}>
          <summary>{f.title}</summary>
          {f.body}
        </details>
      ))}
    </section>
  )
}
function Clip({ item }: { item: Row }) {
  const ref = useRef<HTMLVideoElement>(null),
    [playing, P] = useState(false)
  return (
    <article>
      <video
        ref={ref}
        muted
        playsInline
        preload='metadata'
        src={item.url}
        onMouseEnter={(e) => e.currentTarget.play()}
        onMouseLeave={(e) => e.currentTarget.pause()}
        onPlay={() => P(true)}
        onPause={() => P(false)}
      />
      <div className='between'>
        <button aria-label='Play or pause' onClick={() => (playing ? ref.current?.pause() : ref.current?.play())}>
          {playing ? <Pause /> : <Play />}
        </button>
        {item.title}
        <button aria-label='Full screen' onClick={() => ref.current?.requestFullscreen()}>
          <Maximize />
        </button>
      </div>
    </article>
  )
}
export function Social() {
  const { data } = useStore()
  return data.media_gallery.length || data.settings.instagram ? (
    <section className='section center'>
      <h2>Good Enough To Go Viral.</h2>
      <div className='clips'>
        {data.media_gallery.map((item) => (
          <Clip item={item} key={item.id} />
        ))}
      </div>
      {data.settings.instagram && (
        <a className='btn' href={data.settings.instagram}>
          View on Instagram
        </a>
      )}
    </section>
  ) : null
}
export function Info({ path }: { path: string }) {
  const { data } = useStore(),
    s = data.settings
  if (path === 'wholesale')
    return (
      <>
        <section className='section split'>
          <div className='stack'>
            <small>Edible cups wholesale</small>
            <h1>Make Every Sip A Business Opportunity.</h1>
            <p>Bring something deliciously different to your customers.</p>
            <a className='btn' href='#enquire'>
              Request Wholesale Pricing
            </a>
          </div>
          <img src='/assorted.webp' className='round' alt='Assorted edible cups' />
        </section>
        <section className='section center'>
          <h2>From cafés to celebrations</h2>
          <p>{industries.join(' · ')}</p>
          <Catalogue products={data.products} />
        </section>
        <Calculator profit />
        <section className='section' id='enquire'>
          <h2>Let’s work together</h2>
          <Message type='wholesale' />
        </section>
      </>
    )
  if (path === 'sustainability')
    return (
      <>
        <section className='section stack'>
          <small>Sustainability</small>
          <h1>
            A Small Cup.
            <br />A Different Ending.
          </h1>
          <p>
            Single-use cups still need collecting after the last sip. When you eat the cup instead, there’s one less
            serving container to discard.
          </p>
          <Comparison />
        </section>
        <Calculator />
      </>
    )
  if (path === 'story')
    return (
      <section className='section split'>
        <div className='stack'>
          <small>Our story</small>
          <h1>Good Things Should Be Edible.</h1>
          <p>
            Chai and biscuits belong together. At CUP2EAT, we imagined a biscuit that could hold the chai itself. Our
            goal is simple — make the last bite as enjoyable as the first sip.
          </p>
          {s.founder && <h3>Meet {s.founder}, our founder</h3>}
          {['journey', 'mission', 'vision', 'goals', 'certificates'].map(
            (k) =>
              s[k] && (
                <div key={k}>
                  <small>{k}</small>
                  <p>{s[k]}</p>
                </div>
              ),
          )}
          {s.milestones?.split('\n').map((x) => (
            <details key={x}>
              <summary>{x.split('|')[0]}</summary>
              {x.split('|')[1]}
            </details>
          ))}
          <a href='/cups' className='btn'>
            Discover our cups
          </a>
        </div>
        <img
          className='round'
          alt={s.founderPhoto ? s.founder : 'Biscuit cups'}
          src={s.founderPhoto || '/assorted.webp'}
        />
      </section>
    )
  if (path === 'contact')
    return (
      <section className='section split'>
        <div className='stack'>
          <h1>Let’s talk.</h1>
          {s.phone && <a href={'tel:' + s.phone}>{s.phone}</a>}
          {s.email && <a href={'mailto:' + s.email}>{s.email}</a>}
          <p>{s.address}</p>
          {s.maps && <a href={s.maps}>Google Maps ↗</a>}
          {s.instagram && <a href={s.instagram}>Instagram ↗</a>}
          <Whatsapp />
          <a href='/wholesale'>Wholesale and distribution →</a>
        </div>
        <Message type='contact' />
      </section>
    )
  if (path === 'faqs') return <FAQ />
  return (
    <section className='section stack'>
      <h1>{routes[path]}</h1>
      {path === 'blog' ? (
        data.blog_posts.map((b) => (
          <article key={b.id}>
            <h3>{b.title}</h3>
            <p>{b.body}</p>
          </article>
        ))
      ) : (
        <p className='whitespace-pre-line'>{s[path] || 'This policy is awaiting owner approval.'}</p>
      )}
    </section>
  )
}
export function Footer() {
  const { data } = useStore(),
    s = data.settings
  return (
    <footer>
      <Analytics />
      <div className='footgrid'>
        <div>
          <Logo />
          <h3>Eat Your Drink!</h3>
          <Message type='newsletter' />
        </div>
        {Object.entries({
          Shop: ['cups', ...data.products.map((p) => 'cups/' + p.slug), 'Sample Packs'],
          Company: ['story', 'sustainability', 'wholesale', 'contact', 'blog'],
          Support: ['faqs', 'track', 'delivery', 'refund', 'privacy', 'terms'],
          Social: ['instagram', 'facebook', 'linkedin', 'youtube', 'whatsapp'],
        }).map(([k, links]) => (
          <div className='stack' hidden={k === 'Social' && !links.some((n) => s[n])} key={k}>
            <small>{k}</small>
            {links.map((n) => {
              const href =
                k === 'Social'
                  ? n === 'whatsapp' && s[n]
                    ? 'https://wa.me/' + s[n]
                    : s[n]
                  : n === 'Sample Packs'
                    ? data.products.length
                      ? '/cups/' + data.products[0].slug
                      : '/contact'
                    : '/' + n
              return href ? (
                <a key={n} href={href}>
                  {routes[n] || n.split('/').pop()}
                </a>
              ) : null
            })}
          </div>
        ))}
      </div>
      <motion.div className='word' initial={{ y: 35 }} whileInView={{ y: 0 }}>
        CUP2EAT
      </motion.div>
    </footer>
  )
}

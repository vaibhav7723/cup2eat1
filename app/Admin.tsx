'use client'
import { useState, useEffect } from 'react'
import { DetailFields, food, relation } from './Details'
import { Menu } from 'lucide-react'
import { Logo, useStore } from './Store'
import { api, Row, money } from './data'
import { logout } from './Shop'
const choices: Row = {
  role: ['Customer', 'Super Admin', 'Product Manager', 'Order Manager', 'Sales Executive', 'Content Manager'],
  stage: ['New', 'Contacted', 'Follow-up', 'Sample sent', 'Negotiation', 'Converted', 'Lost'],
}
function csv(lines: Row[]) {
  const out = lines.map(({ data, ...r }) => ({ ...r, ...data }))
  const keys = [...new Set(out.flatMap(Object.keys))]
  const text = [keys, ...out.map((r) => keys.map((k) => r[k]))]
    .map((row) =>
      row
        .map(
          (v) =>
            '"' +
            String(v ?? '')
              .replace(/^[\s]*[=+@-]/, "'$&")
              .replaceAll('"', '""') +
            '"',
        )
        .join(','),
    )
    .join('\r\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' }))
  a.download = 'cup2eat.csv'
  a.click()
  URL.revokeObjectURL(a.href)
}
function Analytics({ db }: { db: Row }) {
  const orders: Row[] = db.orders?.rows || [],
    paid = orders.filter((o) => o.payment === 'Paid'),
    today = new Date().toISOString().slice(0, 10)
  const sum = (orders: Row[]) => orders.reduce((n, o) => n + o.total, 0)
  const stats = {
    Revenue: money(sum(paid)),
    Orders: orders.length,
    Today: orders.filter((o) => o.created.startsWith(today)).length,
    Pending: orders.filter((o) => o.status === 'Pending').length,
    Completed: orders.filter((o) => o.status === 'Delivered').length,
    Customers: db.users?.rows.filter((r: Row) => r.role === 'Customer').length,
    Wholesale: db.wholesale_enquiries?.rows.length,
    'Low stock': db.inventory?.rows.filter((r: Row) => r.stock <= r.threshold).length,
    'Expired / due in 30 days': db.inventory_batches?.rows.filter(
      (r: Row) => Date.parse(r.expiry) - Date.now() < 2592000000,
    ).length,
  }
  const byItem: Record<string, number> = {}
  orders
    .filter((o) => o.status === 'Delivered')
    .forEach((o) => o.items.forEach((i: Row) => (byItem[i.name] = (byItem[i.name] || 0) + i.qty)))
  return (
    <>
      <div className='stats'>
        {Object.entries(stats).map(
          ([k, v]) =>
            v !== undefined && (
              <article key={k}>
                {k}
                <h3>{v}</h3>
              </article>
            ),
        )}
      </div>
      <h3>Monthly sales</h3>
      {Array.from({ length: 6 }, (_, i) => {
        const d = new Date()
        d.setDate(1)
        d.setMonth(d.getMonth() - i)
        const m = d.toISOString().slice(0, 7),
          total = sum(paid.filter((o) => o.created.startsWith(m)))
        return (
          <div key={m}>
            {m} · {money(total)}
            <div className='bar' style={{ width: 1 + (99 * total) / Math.max(1, sum(paid)) + '%' }} />
          </div>
        )
      })}
      <h3>Best sellers</h3>
      {Object.entries(byItem)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([k, v]) => (
          <div key={k}>
            {k} · {v}
          </div>
        ))}
      <h3>Recent transactions</h3>
      {orders.slice(0, 8).map((o) => (
        <div key={o.id}>
          #{o.id} · {o.payment} · {money(o.total)}
        </div>
      ))}
    </>
  )
}
export default function Admin() {
  const { me, notify } = useStore(),
    [db, D] = useState<Row>({}),
    [tab, T] = useState('Overview'),
    [edit, E] = useState<Row>(),
    [open, O] = useState(true),
    [q, Q] = useState(''),
    [url, U] = useState('')
  const load = () =>
    api('admin')
      .then(D)
      .catch((e) => notify(e.message))
  useEffect(() => {
    load()
  }, [])
  const resource = db[tab],
    items: Row[] = resource?.rows.filter((r: Row) => JSON.stringify(r).toLowerCase().includes(q.toLowerCase())) || []
  async function submit(id: number, data: Row) {
    try {
      await api('admin/' + tab + '/' + id, data)
      E(undefined)
      await load()
      notify('Saved')
    } catch (e) {
      notify((e as Error).message)
    }
  }
  if (me.role === 'Customer')
    return (
      <section className='section'>
        <h2>Administrator permission required</h2>
        <button onClick={logout}>Sign out</button>
      </section>
    )
  return (
    <div className='admin'>
      <aside>
        <button onClick={() => O(!open)} aria-label='Toggle sidebar'>
          <Menu />
        </button>
        {open &&
          ['Overview', ...Object.keys(db)].map((n) => (
            <button
              aria-pressed={tab === n}
              key={n}
              onClick={() => {
                T(n)
                E(undefined)
                Q('')
              }}
            >
              {n.replaceAll('_', ' ')}
            </button>
          ))}
      </aside>
      <div className='stack'>
        <div className='between'>
          <Logo />
          <button onClick={logout}>Sign out</button>
        </div>
        <small>{me.role}</small>
        <h2>{tab.replaceAll('_', ' ')}</h2>
        {!resource ? (
          <Analytics db={db} />
        ) : (
          <>
            <div className='actions'>
              <input placeholder='Filter records' value={q} onChange={(e) => Q(e.target.value)} />
              {resource.create && (
                <button className='btn' onClick={() => E({})}>
                  Add record
                </button>
              )}
              {tab === 'wholesale_enquiries' && <button onClick={() => csv(items)}>Export CSV</button>}
            </div>
            {['products', 'product_images', 'media_gallery', 'website_settings'].includes(tab) && (
              <label>
                Upload images, MP4 or GLB · Copy URL into record
                <input
                  type='file'
                  multiple
                  onChange={async (e) => {
                    const urls = []
                    for (const f of Array.from(e.target.files || [])) {
                      const body = new FormData()
                      body.append('file', f)
                      const d = await (await fetch('/api/upload', { method: 'POST', body })).json()
                      if (d.url) urls.push(d.url)
                      else notify(d.detail)
                    }
                    U(urls.join('\n'))
                  }}
                />
                {url && <textarea value={url} readOnly />}
              </label>
            )}
            {tab === 'products' && (
              <p>
                Clear Published to archive a product. Only mark Verified after the owner approves the product copy,
                images and food details.
              </p>
            )}
            {tab === 'inventory' && (
              <p>
                Stock is tracked in packs. The inventory ID matches the product variant ID. Update stock when adding
                damaged batches.
              </p>
            )}
            {tab === 'website_settings' && (
              <p>
                Set approval switches to “yes” only with explicit owner confirmation. Prices and shipping use paise. Tax
                uses percent.
              </p>
            )}
            {edit && (
              <form
                key={edit.id || 0}
                className='card stack'
                onSubmit={(e) => {
                  e.preventDefault()
                  const form = new FormData(e.currentTarget),
                    values: Row = {}
                  try {
                    resource.fields.forEach(({ name: n, type }: Row) => {
                      if (n === 'details') {
                        values.details = Object.fromEntries(
                          food.map((k) => [k, form.get('detail.' + k)]).filter((pair) => pair[1]),
                        )
                        return
                      }
                      const v = form.get(n)
                      values[n] =
                        type === 'jsonb'
                          ? JSON.parse(String(v))
                          : type === 'boolean'
                            ? v === 'on'
                            : v === '' && ['integer', 'date'].includes(type)
                              ? null
                              : v
                    })
                    submit(edit.id || 0, values)
                  } catch {
                    notify('Enter valid JSON')
                  }
                }}
              >
                <h3>{edit.key || edit.id || 'New record'}</h3>
                <div className='fields'>
                  {resource.fields.map(({ name: n, type }: Row) =>
                    n === 'details' ? (
                      <DetailFields key={n} item={edit} />
                    ) : (
                      <label key={n}>
                        {n === 'price' ? 'Price in paise' : n.replaceAll('_', ' ')}
                        {relation(tab, n, db).length ? (
                          <select name={n} defaultValue={edit[n] || ''}>
                            <option value=''>Choose…</option>
                            {relation(tab, n, db).map((item) => (
                              <option key={item.value} value={item.value}>
                                {item.label}
                              </option>
                            ))}
                          </select>
                        ) : choices[n] ? (
                          <select name={n} defaultValue={edit[n]}>
                            {choices[n].map((x: string) => (
                              <option key={x}>{x}</option>
                            ))}
                          </select>
                        ) : type === 'boolean' ? (
                          <input name={n} type='checkbox' defaultChecked={edit[n]} />
                        ) : type === 'text' || type === 'jsonb' ? (
                          <textarea
                            name={n}
                            defaultValue={type === 'jsonb' ? JSON.stringify(edit[n] || {}) : edit[n]}
                          />
                        ) : (
                          <input name={n} type={type === 'date' ? 'date' : 'number'} defaultValue={edit[n]} />
                        )}
                      </label>
                    ),
                  )}
                </div>
                <div className='actions'>
                  <button className='btn'>Save</button>
                  <button type='button' onClick={() => E(undefined)}>
                    Cancel
                  </button>
                </div>
              </form>
            )}
            <div className='table'>
              <table>
                <thead>
                  <tr>
                    <th>Actions</th>
                    {Object.keys(items[0] || {}).map((k) => (
                      <th key={k}>{k}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {items.map((r) => (
                    <tr key={r.id}>
                      <td>
                        {resource.fields.length > 0 && (
                          <button
                            className='chip'
                            onClick={() => {
                              E(r)
                              window.scrollTo(0, 0)
                            }}
                          >
                            Edit
                          </button>
                        )}
                        {tab === 'orders' && (
                          <div className='stack'>
                            <a href={'/api/invoice/' + r.token}>Invoice</a>
                            {[
                              (
                                {
                                  Pending: 'Confirmed',
                                  Confirmed: 'Processing',
                                  Processing: 'Shipped',
                                  Shipped: 'Delivered',
                                } as Row
                              )[r.status],
                              ['Pending', 'Confirmed', 'Processing'].includes(r.status) && 'Cancelled',
                              r.method === 'COD' &&
                                r.payment === 'Pending' &&
                                r.status === 'Delivered' &&
                                'Collect COD',
                              r.status === 'Processing' && 'Shiprocket',
                              ['Paid', 'Simulated'].includes(r.payment) && 'Refund',
                            ]
                              .filter(Boolean)
                              .map((a) => (
                                <button
                                  className='chip'
                                  key={a}
                                  onClick={() => confirm(a + ' order #' + r.id + '?') && submit(r.id, { action: a })}
                                >
                                  {a}
                                </button>
                              ))}
                          </div>
                        )}
                      </td>
                      {Object.entries(r).map(([k, v]) => (
                        <td key={k}>
                          {k === 'price' && typeof v === 'number' ? (
                            money(v)
                          ) : k === 'stock' && Number(v) <= r.threshold ? (
                            <mark>{String(v)} · Low</mark>
                          ) : k === 'expiry' && Date.parse(String(v)) - Date.now() < 2592000000 ? (
                            <mark>{String(v)}</mark>
                          ) : typeof v === 'string' ? (
                            v
                          ) : (
                            JSON.stringify(v)
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

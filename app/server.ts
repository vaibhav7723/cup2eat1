import { cache } from 'react'
import { Data } from './data'
export const origin = process.env.SITE_URL || 'http://localhost:3000'
export const load = cache(async (): Promise<Data> => {
  const r = await fetch((process.env.API_ORIGIN || 'http://127.0.0.1:8042') + '/api/catalog', {
    cache: 'no-store',
    signal: AbortSignal.timeout(5000),
  })
  if (!r.ok) throw Error('Store temporarily unavailable')
  return r.json()
})

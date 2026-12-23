import { cache } from 'react'
import type { Data } from './data'
import { preview } from './preview'
const host = process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL
export const origin =
  host && (!process.env.SITE_URL || process.env.SITE_URL.startsWith('http://localhost'))
    ? 'https://' + host
    : process.env.SITE_URL || 'http://localhost:3000'
export const load = cache(async (): Promise<Data | null> => {
  if (process.env.CUP_PREVIEW === 'yes') return preview
  try {
    const r = await fetch((process.env.API_ORIGIN || 'http://127.0.0.1:8042').replace(/\/+$/, '') + '/api/catalog', {
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    })
    if (!r.ok) throw Error('HTTP ' + r.status)
    const data = await r.json()
    if (!Array.isArray(data.products) || !data.settings) throw Error('Invalid catalogue')
    return data
  } catch (e) {
    console.error('CUP2EAT catalogue unavailable', e instanceof Error ? e.message : 'Request failed')
    return null
  }
})

import { load } from '../../server'
export const dynamic = 'force-dynamic'
export async function GET() {
  const data = await load()
  return data ? Response.json(data) : Response.json({ detail: 'Store temporarily unavailable' }, { status: 503 })
}

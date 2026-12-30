export const IRAQ = '683ddd2c24b5a2e114af15c3'
export type Obj = Record<string, any>
export type Settings = { apiKey: string; countryId: string; aiKey: string; editor?: string; issue?: string; alliance?: string; song?: string; imgKey?: string }
export type Ev = { id: string; type: string; at: string; d: Obj; ids: string[]; names: string[]; region: string }

async function trpc(path: string, input: Obj, s: Settings): Promise<any> {
  const r = await fetch(`/api/trpc/${path}?input=${encodeURIComponent(JSON.stringify(input))}`,
    { headers: s.apiKey ? { 'X-API-Key': s.apiKey } : {} })
  if (!r.ok) throw new Error(`${path}: ${r.status}`)
  return (await r.json()).result.data
}
const tz = { timeZone: 'Asia/Baghdad' }
export const time = (v: string) => new Date(v).toLocaleTimeString('en-GB', { ...tz, hour: '2-digit', minute: '2-digit' })
export const day = (v: string) => new Date(v).toLocaleDateString('en-CA', tz)

// رمز بريطانيا الصحيح للعلم هو GB
const iso = (x: Obj) => String(x.code).toUpperCase().replace(/^UK$/, 'GB')
const regionNames = new Intl.DisplayNames(['ar'], { type: 'region' })
function arabic(x: Obj): string {
  try { const n = regionNames.of(iso(x)); return n && n.length > 2 ? n : x.name } catch { return x.name }
}

export async function load(s: Settings) {
  const c: Obj = await trpc('country.getCountryById', { countryId: s.countryId }, s)
  const all: Obj[] = await trpc('country.getAllCountries', {}, s).catch(() => [])
  const regions: Obj = await trpc('region.getRegionsObject', {}, s).catch(() => ({}))
  const names = new Map<string, string>(all.map(x => [x._id, arabic(x)]))
  const flags = new Map<string, string>(all.map(x => [names.get(x._id)!,
    String.fromCodePoint(...[...iso(x)].map(ch => 127397 + ch.charCodeAt(0)))]))
  const raw: Obj[] = []
  let cursor: string | undefined, warning = ''
  try {
    for (let p = 0; p < 3; p++) {
      const r = await trpc('event.getEventsPaginated', { limit: 100, ...(cursor && { cursor }) }, s)
      raw.push(...(r.items ?? r))
      cursor = r.nextCursor
      if (!cursor) break
    }
  } catch (e) { warning = `تعذر جلب السجل كاملاً (${(e as Error).message})` }
  const events: Ev[] = raw.map(e => {
    const d: Obj = e.data ?? {}
    const found = JSON.stringify([e.countries, d]).match(/[a-f0-9]{24}/g) ?? []
    const ids = [...new Set(found.filter(i => names.has(i)))]
    const rid = d.defenderRegion ?? d.region ?? d.regions?.[0]
    return { id: e._id, type: d.type ?? e.type, at: e.createdAt, d, ids, names: ids.map(i => names.get(i)!), region: regions[rid]?.name ?? '' }
  })
  return { c, names, flags, events, raw, warning, more: !!cursor }
}
export type Data = Awaited<ReturnType<typeof load>>

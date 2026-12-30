export const IRAQ = '683ddd2c24b5a2e114af15c3'
export type Obj = Record<string, any>
export type Settings = { apiKey: string; countryId: string; aiKey: string }
export type Item = { id: string; cat: string[]; title: string; time?: string; facts: string[] }

async function trpc(path: string, input: Obj, s: Settings): Promise<any> {
  const r = await fetch(`/api/trpc/${path}?input=${encodeURIComponent(JSON.stringify(input))}`,
    { headers: s.apiKey ? { 'X-API-Key': s.apiKey } : {} })
  if (!r.ok) throw new Error(`${path}: ${r.status}`)
  return (await r.json()).result.data
}

const n = (v: any) => Number(v).toLocaleString('en-US', { maximumFractionDigits: 0 })
export const date = (v: string) => new Date(v).toLocaleString('ar-IQ-u-nu-latn', { dateStyle: 'medium', timeStyle: 'short' })
const TYPES: Obj = { warDeclared: 'إعلان حرب', peaceMade: 'اتفاق سلام', peace_agreement: 'اتفاق سلام',
  battleOpened: 'فتح معركة', battleEnded: 'انتهاء معركة', regionTransfer: 'انتقال إقليم',
  allianceFormed: 'تحالف جديد', allianceBroken: 'إنهاء تحالف', newPresident: 'رئيس جديد' }

export async function load(s: Settings) {
  const c: Obj = await trpc('country.getCountryById', { countryId: s.countryId }, s)
  let warning = ''
  const all: Obj[] = await trpc('country.getAllCountries', {}, s).catch(() => [])
  const names = new Map<string, string>(all.map(x => [x._id, x.name]))
  const me = s.countryId === IRAQ ? 'العراق' : c.name
  const list = (ids: string[] = []) => ids.map(i => names.get(i)).filter(Boolean).join('، ')
  const stats: Item[] = []
  const add = (id: string, cat: string, title: string, facts: (string | false)[]) => {
    const f = facts.filter(Boolean) as string[]
    if (f.length) stats.push({ id, cat: [cat], title, facts: f })
  }
  const rank = (key: string, label: string) => {
    const r = c.rankings?.[key]
    return r?.value != null && `${label}: ${n(r.value)}${r.rank ? `، بالمرتبة ${r.rank} عالمياً` : ''}`
  }
  add('economy', 'economy', `اقتصاد ${me}`, [c.money != null && `خزينة ${me}: ${n(c.money)}`,
    rank('countryWealth', 'ثروة الدولة'), rank('countryDevelopment', 'التنمية'),
    c.currentPopulation != null && `عدد السكان: ${n(c.currentPopulation)}`])
  add('fronts', 'fronts', `جبهات ${me}`, [rank('weeklyCountryDamages', 'الضرر الأسبوعي'),
    rank('countryDamages', 'إجمالي الضرر'), list(c.warsWith) && `في حرب مع: ${list(c.warsWith)}`])
  add('alliance', 'alliance', `حلفاء ${me}`, [list(c.allies) && `الحلفاء: ${list(c.allies)}`,
    c.allies?.length > 0 && `عدد الحلفاء: ${c.allies.length}`, c.currentPopulation != null && `عدد سكان ${me}: ${n(c.currentPopulation)}`])

  let events: Item[] = []
  try {
    const d = await trpc('event.getEventsPaginated', { countryId: s.countryId, limit: 20 }, s)
    events = (d.items ?? d).map((e: Obj): Item => {
      const type: string = e.data?.type ?? e.type ?? 'event'
      const ids = [...new Set(JSON.stringify(e).match(/[a-f0-9]{24}/g) ?? [])]
      const involved = ids.map(i => names.get(i)).filter(Boolean)
      const label = TYPES[type] ?? type
      const cat = ['iraq', /war|battle|region|peace/i.test(type) && 'fronts',
        /econom|money|tax|deposit|resource/i.test(type) && 'economy',
        (/allian/i.test(type) || ids.some(i => c.allies?.includes(i))) && 'alliance'].filter(Boolean) as string[]
      return { id: e._id, cat, title: label, time: e.createdAt, facts: [
        `نوع الحدث: ${label}`, `تاريخ التسجيل: ${date(e.createdAt)}`,
        ...(involved.length ? [`الدول الواردة في السجل: ${involved.join('، ')}`] : []),
        `الدولة المتابَعة: ${me}`] }
    })
  } catch (err) { warning = `تعذر جلب الأحداث (${(err as Error).message}). تظهر بطاقات الإحصاءات فقط.` }
  return { c, me, stats, events, warning }
}

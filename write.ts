import { Data, Ev, Settings, time } from './api'
export type Section = { id: string; title: string; lead?: string; items: string[] }
export type Article = { title: string; intro: string; sections: Section[] }

const LABEL: Record<string, string> = { warDeclared: 'إعلان حرب', peace_agreement: 'اتفاق سلام', peaceMade: 'اتفاق سلام',
  battleOpened: 'فتح معركة', battleEnded: 'انتهاء معركة', defensivePactFormed: 'اتفاق دفاع مشترك', defensivePactBroken: 'فسخ اتفاق دفاع',
  allianceFormed: 'تشكيل تحالف', allianceBroken: 'فك تحالف', countryMoneyTransfer: 'تحويل أموال', regionTransfer: 'انتقال إقليم',
  regionLiberated: 'تحرير إقليم', newPresident: 'رئيس جديد', depositDiscovered: 'اكتشاف مورد', depositDepleted: 'نفاد مورد',
  revolutionStarted: 'اندلاع ثورة', revolutionEnded: 'انتهاء ثورة', bankruptcy: 'إفلاس', systemRevolt: 'تمرد', financedRevolt: 'تمرد ممول' }
const fmt = (n: number) => Math.round(n).toLocaleString('en-US')
// لا نستنتج شيئاً: القيمة تؤخذ فقط من حقل اسمه صريح
const field = (d: Record<string, any>, re: RegExp) => Object.entries(d).find(([k]) => re.test(k))?.[1]

export function build(data: Data, events: Ev[], mine: string[]): Article {
  const name = (v: any) => data.names.get(v?._id ?? v?.country ?? v)
  const sides = (e: Ev) => {
    const at = name(e.d.attackerCountry), def = name(e.d.defenderCountry)
    const won = e.d.wonBy === 'attacker' ? at : e.d.wonBy === 'defender' ? def : undefined
    return { at, def, won, lost: won === at ? def : at }
  }
  const text = (e: Ev) => {
    const { at, def, won, lost } = sides(e), where = e.region ? ` في ${e.region}` : ''
    const country = name(e.d.country), pair = e.names.join(' و')
    if (e.type === 'allianceMemberJoined' && country) return `${country} تنضم إلى تحالف ${e.d.allianceName}`
    if (e.type === 'allianceMemberLeft' && country) return `${country} تغادر تحالف ${e.d.allianceName}`
    if (e.type === 'newPresident' && country) return `رئيس جديد في ${country}`
    if (e.type === 'regionTransfer') return `انتقال إقليم${e.region ? ` ${e.region}` : ''} بين ${pair}`
    if (won && lost) return `فوز ${won} على ${lost}${where}`
    if (e.type === 'battleOpened' && at && def) return `${at} تفتح معركة ضد ${def}${where}`
    if (e.type === 'warDeclared' && at && def) return `${at} تعلن الحرب على ${def}`
    return `${LABEL[e.type] ?? e.type}${e.names.length === 2 ? ` بين ${e.names.join(' و')}` : e.names.length ? `: ${e.names.join('، ')}` : ''}${where}`
  }
  const line = (e: Ev) => `${time(e.at)}: ${text(e)}`
  const pick = (re: RegExp) => events.filter(e => re.test(e.type))
  const ended = pick(/^battleEnded$/), opened = pick(/^battleOpened$/), money = pick(/^countryMoneyTransfer$/)
  const diplo = pick(/pact|alliance|peace|warDeclared|regionTransfer|newPresident/i)
  const wins: Record<string, Ev[]> = {}
  ended.forEach(e => { const w = sides(e).won; if (w && mine.some(i => data.names.get(i) === w)) (wins[w] ??= []).push(e) })
  const best = Object.entries(wins).sort((a, b) => b[1].length - a[1].length)[0]
  const own = events.filter(e => e.ids.includes(mine[0])), pool = own.length ? own : events
  const top = pool.find(e => e.type === 'warDeclared') ?? pool.find(e => e.type === 'battleEnded') ?? pool[0]
  const lead = best && best[1].length > 1 ? { t: `${best[0]} تحقق ${best[1].length === 2 ? 'انتصارين' : `${best[1].length} انتصارات`}`, items: best[1].map(line) }
    : { t: text(top), items: [line(top)] }

  const got: Record<string, number> = {}
  let total = 0
  const transfers = money.map(e => {
    const v = Number(field(e.d, /^(money|amount|quantity)$/i))
    const from = name(e.d.countries?.[0]), to = name(e.d.countries?.[1])
    if (v) total += v
    if (v && to) got[to] = (got[to] ?? 0) + v
    return `${time(e.at)}: ${from && to ? `من ${from} إلى ${to}` : `تحويل بين ${e.names.join(' و')}`}${v ? `، ${fmt(v)} عملة` : ''}`
  })
  const c = data.c
  const me = data.names.get(c._id) ?? c.name
  const indicators = [c.money != null && `الخزينة: ${fmt(c.money)}`, c.currentPopulation != null && `السكان: ${fmt(c.currentPopulation)}`,
    c.allies && `الحلفاء: ${c.allies.length}`, c.warsWith && `الحروب: ${c.warsWith.length}`].filter(Boolean) as string[]
  const sections: Section[] = [
    { id: 'top', title: 'خبر اليوم', lead: lead.t, items: lead.items },
    { id: 'world', title: 'نبض العالم', items: diplo.map(line) },
    { id: 'money', title: 'المشهد الاقتصادي', lead: money.length ? `عدد التحويلات: ${money.length}${total ? `، بمجموع ${fmt(total)} عملة` : ''}` : '',
      items: [...transfers, ...Object.entries(got).sort((a, b) => b[1] - a[1]).map(([k, v]) => `مجموع ما استقبلته ${k}: ${fmt(v)} عملة`)] },
    { id: 'radar', title: 'رادار المعارك', lead: ended.length ? `المعارك المنتهية: ${ended.length}` : '', items: ended.map(line) },
    { id: 'front', title: 'جبهة مفتوحة', lead: opened.length ? `المعارك الجديدة: ${opened.length}` : '', items: opened.map(line) },
    { id: 'ind', title: `مؤشرات ${me}`, items: indicators },
  ].filter(s => s.items.length)
  const intro = `يرصد هذا العدد أخبار ${me} وحلفائه: المعارك المنتهية ${ended.length}، والمعارك الجديدة ${opened.length}، والأحداث الدبلوماسية ${diplo.length}، وتحويلات الأموال ${money.length}. أبرز ما في السجل: ${lead.t}.`
  return { title: lead.t, intro, sections }
}

const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
export function html(a: Article, s: Settings, date: string, ids = false, pics: Record<string, string[]> = {}) {
  return `<h2>${esc(a.title)}</h2><p><strong>موجز العراق</strong> | العدد ${esc(s.issue || '1')} | ${date}<br>المشهد الدولي - WarEra</p><p>${esc(a.intro)}</p>`
    + `<h3>في هذا العدد</h3><ul>${a.sections.map(x => `<li>${esc(x.title)}</li>`).join('')}</ul>`
    + a.sections.map(x => `<h3${ids ? ` id="${x.id}"` : ''}>${esc(x.title)}</h3>${(pics[x.id] ?? []).map((src, i) => `<a href="${src}" download="mojaz-${x.id}-${i + 1}.png"><img src="${src}" alt="${esc(x.title)}"></a>`).join('')}${x.lead ? `<p><strong>${esc(x.lead)}</strong></p>` : ''}<ul>${x.items.map(i => `<li>${esc(i)}</li>`).join('')}</ul>`).join('')
    + `<h3>ختام تحريري</h3><p>إدارة التحرير: ${esc(s.editor || 'موجز العراق')}. الأرقام والتوقيتات (بغداد) من سجل WarEra.</p>`
}

const nums = (t: string) => t.replace(/,/g, '').match(/\d+/g) ?? []
export async function polish(a: Article, s: Settings): Promise<Article> {
  const facts = JSON.stringify(a)
  const r = await fetch('https://gen.pollinations.ai/v1/chat/completions', {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${s.aiKey}` },
    body: JSON.stringify({ model: 'openai', messages: [
      { role: 'system', content: 'أنت رئيس تحرير نشرة إقليمية بأسلوب «الحقائق أولاً». من البيانات المعطاة وحدها اكتب: السطر الأول عنوان خبري مباشر، ثم مقدمة من ثلاث إلى أربع جمل تلخص التحركات العسكرية والاقتصادية والدبلوماسية. لا تضف رقماً أو دولة أو حدثاً أو سبباً أو نتيجة غير مذكورة. لا تقل إن دولة انتصرت ما لم يرد ذلك صراحة. تجنب الحشو وعبارات مثل «في تطور مفاجئ». بلا Markdown وبلا عناوين أقسام.' },
      { role: 'user', content: facts }] }) })
  if (!r.ok) throw new Error(`خطأ ${r.status}`)
  const [title, ...rest] = String((await r.json()).choices[0].message.content).split('\n').map(x => x.trim()).filter(Boolean)
  const known = new Set(nums(facts))
  if (!rest.length || nums([title, ...rest].join(' ')).some(x => !known.has(x))) throw new Error('الرد ناقص أو فيه رقم غير موجود')
  return { ...a, title, intro: rest.join(' ') }
}

export const imageUrl = (s: Settings) => {
  const p = encodeURIComponent('newspaper editorial cover, symbolic world map centered on Iraq, war room lighting, red white black green, no text')
  return s.aiKey ? `https://gen.pollinations.ai/image/${p}?width=1024&height=576&key=${encodeURIComponent(s.aiKey)}` : `https://image.pollinations.ai/prompt/${p}?width=1024&height=576`
}
export function placeholder(title: string) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 576
  const x = c.getContext('2d')!
  x.fillStyle = '#f3f1ea'; x.fillRect(0, 0, 1024, 576)
  ;['#b3202a', '#111', '#2f7d4f'].forEach((col, k) => { x.fillStyle = col; x.fillRect(0, 500 + k * 26, 1024, 26) })
  x.fillStyle = '#111'; x.textAlign = 'center'; x.direction = 'rtl'
  x.font = '600 90px serif'; x.fillText('موجز العراق', 512, 180)
  x.font = '600 44px sans-serif'; x.fillText(title, 512, 330, 920)
  return c.toDataURL('image/png')
}

import { Data, Ev, Settings, time } from './api'
export type Row = { a: string; b?: string; verb: string; time: string }
export type Section = { id: string; title: string; lead?: string; items: string[]; rows?: Row[] }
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
  const toRow = (e: Ev): Row => {
    const { at, def, won, lost } = sides(e), country = name(e.d.country)
    const verb: Record<string, string> = { battleOpened: 'يهاجم', warDeclared: 'حرب على', defensivePactFormed: 'حلف دفاع',
      defensivePactBroken: 'فسخ الحلف', peaceMade: 'سلام', countryMoneyTransfer: `${fmt(Number(e.d.money) || 0)} ←`,
      allianceMemberJoined: 'انضمام', allianceMemberLeft: 'مغادرة', newPresident: 'رئيس جديد', regionTransfer: 'إقليم' }
    const [a, b] = won ? [won, lost] : at ? [at, def] : country ? [country, undefined] : [e.names[0], e.names[1]]
    return { a: a ?? '', b, verb: won ? 'ينتصر' : verb[e.type] ?? LABEL[e.type] ?? e.type, time: time(e.at) }
  }
  // القراءة التحليلية: عدّ من السجل نفسه
  const ours = (n?: string) => !!n && mine.some(i => data.names.get(i) === n)
  const w = ended.filter(e => ours(sides(e).won)).length, l = ended.filter(e => ours(sides(e).lost)).length
  const atk = opened.filter(e => ours(sides(e).at)).length, hit = opened.filter(e => ours(sides(e).def)).length
  const read = [
    ended.length ? (w > l ? `الكفة اليوم لنا: ${w} انتصار مقابل ${l} خسارة.` : w < l ? `يوم صعب على الحلف: ${l} خسارة مقابل ${w} انتصار، والرد مطلوب.` : `تعادل في الميدان: ${w} مقابل ${l}.`) : 'هدوء في نتائج المعارك.',
    opened.length ? (atk >= hit ? `المبادرة بيد الحلف، فقد فتح ${atk} من المعارك الجديدة وتعرّض لـ${hit}.` : `الضغط يتزايد: ${hit} معارك فُتحت على الحلف مقابل ${atk} فتحها.`) : '',
  ].filter(Boolean).join(' ')
  const sections: Section[] = [
    { id: 'top', title: 'خبر اليوم', lead: lead.t, items: lead.items, rows: (best && best[1].length > 1 ? best[1] : [top]).map(toRow) },
    { id: 'world', title: 'نبض العالم', items: diplo.map(line), rows: diplo.map(toRow) },
    { id: 'money', title: 'المشهد الاقتصادي', lead: money.length ? `عدد التحويلات: ${money.length}${total ? `، بمجموع ${fmt(total)} عملة` : ''}` : '',
      items: [...transfers, ...Object.entries(got).sort((a, b) => b[1] - a[1]).map(([k, v]) => `مجموع ما استقبلته ${k}: ${fmt(v)} عملة`)], rows: money.map(toRow) },
    { id: 'radar', title: 'رادار المعارك', lead: ended.length ? `المعارك المنتهية: ${ended.length}` : '', items: ended.map(line), rows: ended.map(toRow) },
    { id: 'front', title: 'جبهة مفتوحة', lead: opened.length ? `المعارك الجديدة: ${opened.length}` : '', items: opened.map(line), rows: opened.map(toRow) },
    { id: 'ind', title: `مؤشرات ${me}`, items: indicators },
    { id: 'read', title: 'قراءة تحليلية', items: [read] },
  ].filter(s => s.items.length)
  const intro = `يرصد هذا العدد أخبار ${me} وحلفائه: المعارك المنتهية ${ended.length}، والمعارك الجديدة ${opened.length}، والأحداث الدبلوماسية ${diplo.length}، وتحويلات الأموال ${money.length}. أبرز ما في السجل: ${lead.t}.`
  return { title: lead.t, intro, sections }
}

const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const SLOGANS = (n: string) => [`${n}: إذا اجتمعت الرايات تراجعت الأعداء.`, `في ${n} لا يُترك حليف وحده.`,
  `${n} تكتب يومها بالفعل قبل القول.`, `من صادق ${n} أمِن، ومن عاداها فليحسب خطوته.`, `راية واحدة، جبهة واحدة: ${n}.`]
const ICONS: Record<string, string> = { top: '🔥', world: '🌍', money: '💰', radar: '🏆', front: '⚔️', ind: '📊', read: '🧭' }

export function html(a: Article, s: Settings, date: string, pics: Record<string, string[]> = {}, seed = 0) {
  const r = ' style="text-align: right"', p = (t: string) => `<p${r}>${t}</p>`, ally = s.alliance || 'باستا'
  const quote = (i: number) => `<blockquote>${p(`<strong>« ${esc(SLOGANS(ally)[(seed + i) % 5])} »</strong>`)}</blockquote>`
  return `<h2${r}>${esc(a.title)}</h2>${p(`<strong>موجز العراق</strong> | العدد ${esc(s.issue || '1')} | ${date}`)}${quote(0)}${p(esc(a.intro))}`
    + a.sections.map(x => `<hr><h3${r}>${ICONS[x.id] ?? ''} ${esc(x.title)}</h3>`
      + (pics[x.id]?.length ? pics[x.id].map(src => `<img src="${src}">`).join('') + (x.lead ? p(`<strong>${esc(x.lead)}</strong>`) : '')
        : (x.lead ? p(`<strong>${esc(x.lead)}</strong>`) : '') + x.items.map(i => p(esc(i))).join(''))).join('')
    + `<hr>${quote(2)}${s.song ? p(`🎵 <a href="${esc(s.song)}">نشيد العدد</a>`) : ''}${p(`إدارة التحرير: ${esc(s.editor || 'موجز العراق')}`)}`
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


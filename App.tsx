import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { IRAQ, Data, Ev, Settings, load, day } from './api'
import { Article, build, polish, html, imageUrl, placeholder } from './write'
import { cards } from './card'
import './index.css'

const saved = (): Settings => { const d = { apiKey: '', countryId: IRAQ, aiKey: '' }
  try { return { ...d, ...JSON.parse(localStorage.getItem('settings') || '{}') } } catch { return d } }

// أطراف الحدث نفسه، لا كل أعضاء التحالف المذكورين في السجل
const parties = (e: Ev): string[] => {
  const p = [e.d.attackerCountry, e.d.defenderCountry, e.d.country, ...(e.d.countries ?? [])].filter(Boolean)
  return p.length ? p : e.ids
}

function App() {
  const [s, setS] = useState(saved)
  const [data, setData] = useState<Data>()
  const [error, setError] = useState(''), [date, setDate] = useState('')
  const [a, setA] = useState<Article>(), [img, setImg] = useState(''), [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false), [open, setOpen] = useState(false)
  const refresh = () => { setError(''); setData(undefined); setA(undefined); load(s).then(d => { setData(d); setDate(d.events[0] ? day(d.events[0].at) : '') }, e => setError(e.message)) }
  useEffect(refresh, [s])

  async function generate() {
    const mine = [s.countryId, ...(data!.c.allies ?? [])]
    const events = data!.events.filter(e => day(e.at) === date && parties(e).some(i => mine.includes(i)))
      .sort((x, y) => x.at.localeCompare(y.at))
    if (!events.length) { setA(undefined); setMsg('لا توجد أحداث في السجل عن العراق وحلفائه في هذا اليوم.'); return }
    let art = build(data!, events, mine), note = ''
    setA(art); setImg(imageUrl(s))
    if (s.aiKey) { setBusy(true); setMsg('يكتب العنوان والمقدمة…')
      try { art = await polish(art, s); setA(art) } catch (e) { note = `تعذرت صياغة الذكاء الاصطناعي: ${(e as Error).message}. بقيت المقدمة الآلية.` }
      setBusy(false) }
    if (data!.more && date === day(data!.events[data!.events.length - 1].at)) note += ' قد يكون سجل هذا اليوم ناقصاً.'
    setMsg(note)
  }
  async function copyText(h: string) {
    try { await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([h], { type: 'text/html' }),
      'text/plain': new Blob([h.replace(/<\/(h2|h3|p|li)>|<br>/g, '\n').replace(/<[^>]+>/g, '')], { type: 'text/plain' }) })]); setMsg('تم النسخ') }
    catch { setMsg('تعذر النسخ من المتصفح.') }
  }
  async function download() {
    try { const r = await fetch(img); if (!r.ok) throw 0
      const u = URL.createObjectURL(await r.blob())
      Object.assign(document.createElement('a'), { href: u, download: 'mojaz-cover.png' }).click()
      setTimeout(() => URL.revokeObjectURL(u), 1000) } catch { window.open(img) }
  }
  const pics = a && data ? Object.fromEntries(a.sections.map(x => [x.id, cards(x, date, data.flags)])) : {}
  const out = a ? html(a, s, date, true, pics) : ''

  return <div className="max-w-3xl mx-auto p-3">
    <header className="text-center border-y-4 border-double border-black py-3">
      <h1 className="text-5xl">موجز العراق</h1>
      <p>الحقائق أولاً، من سجل اللعبة</p>
      <p className="text-sm">المشهد الدولي - WarEra | العدد {s.issue || '1'} | {date}</p>
    </header>
    <div className="flex flex-wrap gap-2 my-3">
      <input type="date" className="!w-auto" value={date} onChange={e => setDate(e.target.value)} />
      <button className="btn main" disabled={!data || busy} onClick={generate}>توليد العدد</button>
      <button className="btn" onClick={refresh}>تحديث</button>
      <button className="btn" onClick={() => setOpen(true)}>الإعدادات</button>
    </div>
    {error && <p role="alert">تعذر التحميل: {error}</p>}
    {!data && !error && <p>جارٍ جلب السجل…</p>}
    {data?.warning && <p role="alert">{data.warning}</p>}
    <p role="status">{msg}</p>
    {a && <main className="paper">
      <nav className="flex flex-wrap gap-2 mb-3">{a.sections.map(x => <a key={x.id} className="underline" href={`#${x.id}`}>{x.title}</a>)}</nav>
      <img className="w-full aspect-video object-cover mb-3" src={img} alt={a.title} onError={() => setImg(placeholder(a.title))} />
      <p className="text-sm">اضغط أي صورة لتحميلها.</p>
      <article dangerouslySetInnerHTML={{ __html: out }} />
      <div className="flex gap-2 mt-4"><button className="btn main" onClick={() => copyText(html(a, s, date))}>⎘ نسخ HTML</button><button className="btn" onClick={download}>تحميل الصورة</button></div>
    </main>}
    {data && <button className="underline text-sm mt-4" onClick={() => navigator.clipboard.writeText(JSON.stringify([...new Map(data.raw.map(e => [e.data?.type, e])).values()])).then(() => setMsg('نُسخت عينة السجل'), () => setMsg('تعذر النسخ'))}>نسخ عينة من السجل الخام</button>}
    {open && <div className="fixed inset-0 bg-black/60 grid place-items-center p-4 overflow-auto">
      <form className="paper w-full max-w-md grid gap-2" onSubmit={e => { e.preventDefault()
        const f = Object.fromEntries(new FormData(e.currentTarget)) as unknown as Settings
        f.countryId ||= IRAQ; try { localStorage.setItem('settings', JSON.stringify(f)) } catch {} setS(f); setOpen(false) }}>
        {([['issue', 'رقم العدد'], ['editor', 'اسم المحرر / الدولة'], ['countryId', 'معرف الدولة'], ['apiKey', 'مفتاح WarEra (اختياري)'], ['aiKey', 'مفتاح Pollinations']] as const).map(([k, l]) =>
          <label key={k}>{l}<input name={k} type={/key/i.test(k) ? 'password' : 'text'} defaultValue={s[k]} /></label>)}
        <button className="btn main">حفظ</button>
      </form></div>}
  </div>
}
createRoot(document.getElementById('root')!).render(<App />)

import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { IRAQ, Data, Ev, Settings, load, day } from './api'
import { Article, build, polish, html } from './write'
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
  const [a, setA] = useState<Article>(), [pics, setPics] = useState<Record<string, string[]>>({}), [links, setLinks] = useState<Record<string, string[]>>({}), [seed, setSeed] = useState(0), [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false), [open, setOpen] = useState(false)
  const refresh = () => { setError(''); setData(undefined); setA(undefined); load(s).then(d => { setData(d); setDate(d.events[0] ? day(d.events[0].at) : '') }, e => setError(e.message)) }
  useEffect(refresh, [s])

  async function generate() {
    const mine = [s.countryId, ...(data!.c.allies ?? [])]
    const events = data!.events.filter(e => day(e.at) === date && parties(e).some(i => mine.includes(i)))
      .sort((x, y) => x.at.localeCompare(y.at))
    if (!events.length) { setA(undefined); setMsg('لا توجد أحداث في السجل عن العراق وحلفائه في هذا اليوم.'); return }
    let art = build(data!, events, mine), note = ''
    setA(art); setPics({}); setLinks({})
    const n = Math.floor(Math.random() * 100); setSeed(n)
    await document.fonts.load("600 40px 'Reem Kufi'", 'موجز')
    setBusy(true); setMsg('يرسم الصور…')
    const made: Record<string, string[]> = Object.fromEntries(await Promise.all(art.sections.map(async (x, i) => [x.id, await cards(x, date, data!.flags, n + i, s.aiKey)])))
    setBusy(false); setMsg('')
    setPics(made)
    { setBusy(true); setMsg('يرفع الصور…')
      try { setLinks(Object.fromEntries(await Promise.all(Object.entries(made).map(async ([k, v]) => [k, await Promise.all(v.map(upload))])))) }
      catch (e) { note = `تعذر رفع الصور: ${(e as Error).message}. ` }
      setBusy(false) }
    if (s.aiKey) { setBusy(true); setMsg('يكتب العنوان والمقدمة…')
      try { art = await polish(art, s); setA(art) } catch (e) { note += `تعذرت صياغة الذكاء الاصطناعي: ${(e as Error).message}. بقيت المقدمة الآلية.` }
      setBusy(false) }
    if (data!.more && date === day(data!.events[data!.events.length - 1].at)) note += ' قد يكون سجل هذا اليوم ناقصاً.'
    setMsg(note)
  }
  async function copyText(h: string) {
    try { await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([h], { type: 'text/html' }),
      'text/plain': new Blob([h.replace(/<\/(h2|h3|p|li)>|<br>/g, '\n').replace(/<[^>]+>/g, '')], { type: 'text/plain' }) })]); setMsg('تم النسخ') }
    catch { setMsg('تعذر النسخ من المتصفح.') }
  }
  async function upload(src: string) {
    const image = src.split(',')[1]
    const r = s.imgKey
      ? await fetch(`https://api.imgbb.com/1/upload?key=${encodeURIComponent(s.imgKey)}`, { method: 'POST', body: new URLSearchParams({ image }) })
      : await fetch('/api/upload', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ image }) })
    if (!r.ok) throw new Error(`خطأ ${r.status}`)
    return (await r.json()).data.url as string
  }
  async function downloadAll() {
    for (const [k, v] of Object.entries(pics)) for (const [i, src] of v.entries()) {
      Object.assign(document.createElement('a'), { href: src, download: `mojaz-${k}-${i + 1}.jpg` }).click()
      await new Promise(done => setTimeout(done, 700))
    }
  }
  const out = a ? html(a, s, date, pics, seed) : ''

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
      <article dangerouslySetInnerHTML={{ __html: out }} />
      {Object.values(links).flat().map((u, i) => <div key={u} className="flex items-center gap-2 mt-2">
        <img src={u} alt="" style={{ width: 90 }} />
        <button className="btn" onClick={() => navigator.clipboard.writeText(u).then(() => setMsg(`نُسخ رابط الصورة ${i + 1}`), () => setMsg('تعذر النسخ'))}>نسخ رابط الصورة {i + 1}</button>
      </div>)}
      <p role="status">{msg}</p>
      <div className="flex gap-2 mt-4"><button className="btn main" onClick={() => copyText(html(a, s, date, links, seed))}>⎘ نسخ HTML</button><button className="btn" onClick={downloadAll}>تحميل كل الصور</button></div>
    </main>}
    {data && <button className="underline text-sm mt-4" onClick={() => navigator.clipboard.writeText(JSON.stringify([...new Map(data.raw.map(e => [e.data?.type, e])).values()])).then(() => setMsg('نُسخت عينة السجل'), () => setMsg('تعذر النسخ'))}>نسخ عينة من السجل الخام</button>}
    {open && <div className="fixed inset-0 bg-black/60 grid place-items-center p-4 overflow-auto">
      <form className="paper w-full max-w-md grid gap-2" onSubmit={e => { e.preventDefault()
        const f = Object.fromEntries(new FormData(e.currentTarget)) as unknown as Settings
        f.countryId ||= IRAQ; try { localStorage.setItem('settings', JSON.stringify(f)) } catch {} setS(f); setOpen(false) }}>
        {([['issue', 'رقم العدد'], ['editor', 'اسم المحرر / الدولة'], ['alliance', 'اسم التحالف'], ['song', 'رابط أغنية (اختياري)'], ['imgKey', 'مفتاح imgbb (للصق الصور)'], ['countryId', 'معرف الدولة'], ['apiKey', 'مفتاح WarEra (اختياري)'], ['aiKey', 'مفتاح Pollinations']] as const).map(([k, l]) =>
          <label key={k}>{l}<input name={k} type={/key/i.test(k) ? 'password' : 'text'} defaultValue={s[k]} /></label>)}
        <button className="btn main">حفظ</button>
      </form></div>}
  </div>
}
createRoot(document.getElementById('root')!).render(<App />)

import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { IRAQ, Item, Settings, load, date } from './api'
import { Article, write, html, imageUrl, placeholder } from './write'
import './index.css'

const get = (k: string, d: any) => { try { return JSON.parse(localStorage.getItem(k)!) ?? d } catch { return d } }
const FILTERS = [['all', 'الكل'], ['iraq', 'العراق'], ['alliance', 'التحالف'], ['economy', 'الاقتصاد'], ['fronts', 'الجبهات']]
type Draft = { id: string; a: Article; note: string; img: string }

function App() {
  const [s, setS] = useState<Settings>(() => get('settings', { apiKey: '', countryId: IRAQ, aiKey: '' }))
  const [data, setData] = useState<Awaited<ReturnType<typeof load>>>()
  const [error, setError] = useState(''), [filter, setFilter] = useState('all')
  const [draft, setDraft] = useState<Draft | undefined>(() => get('draft', undefined))
  const [busy, setBusy] = useState(''), [msg, setMsg] = useState(''), [open, setOpen] = useState(false)

  const refresh = () => { setError(''); setData(undefined); load(s).then(setData, e => setError(e.message)) }
  useEffect(refresh, [s])

  async function generate(i: Item) {
    setBusy(i.id); setMsg('')
    const d = { id: i.id, ...(await write(i, s)), img: imageUrl(i, s) }
    setDraft(d); setBusy('')
    try { localStorage.setItem('draft', JSON.stringify({ ...d, img: d.img.split('&key=')[0] })) } catch {}
    setTimeout(() => document.getElementById('preview')?.scrollIntoView({ behavior: 'smooth' }))
  }
  async function copy() {
    const h = html(draft!.a)
    try {
      await navigator.clipboard.write([new ClipboardItem({
        'text/html': new Blob([h], { type: 'text/html' }), 'text/plain': new Blob([h.replace(/<\/(h2|p)>/g, '\n').replace(/<[^>]+>/g, '')], { type: 'text/plain' }) })])
      setMsg('تم النسخ')
    } catch { setMsg('تعذر النسخ. افتح الموقع عبر https ثم أعد المحاولة.') }
  }
  async function download() {
    try {
      const r = await fetch(draft!.img); if (!r.ok) throw 0
      const u = URL.createObjectURL(await r.blob())
      Object.assign(document.createElement('a'), { href: u, download: 'mojaz-cover.' + (draft!.img.startsWith('data:') ? 'png' : 'jpg') }).click()
      setTimeout(() => URL.revokeObjectURL(u), 1000)
    } catch { window.open(draft!.img) }
  }
  const items = [...(data?.events ?? []), ...(data?.stats ?? [])].filter(i => filter === 'all' || i.cat.includes(filter))

  return <div className="max-w-7xl mx-auto p-4">
    <header className="flex justify-between items-center border-b-4 border-[#b3202a] pb-3 mb-4">
      <h1 className="text-3xl">موجز العراق</h1>
      <div className="flex gap-2"><button className="btn" onClick={refresh}>تحديث</button><button className="btn" onClick={() => setOpen(true)}>الإعدادات</button></div>
    </header>
    {error && <p className="card">تعذر تحميل البيانات: {error}. تحقق من معرف الدولة والمفتاح ثم اضغط «تحديث».</p>}
    {!data && !error && <p>جارٍ تحميل البيانات…</p>}
    {data && <dl className="flex flex-wrap gap-6 mb-4">{[['الخزينة', data.c.money], ['السكان', data.c.currentPopulation], ['الحلفاء', data.c.allies?.length], ['الحروب', data.c.warsWith?.length]].map(([k, v]) =>
      <div key={k}><dt className="opacity-70">{k}</dt><dd className="text-2xl">{v == null ? 'غير متاح' : Math.round(v).toLocaleString('en-US')}</dd></div>)}</dl>}
    {data?.warning && <p className="card mb-3">{data.warning}</p>}
    <div className="grid gap-4 lg:grid-cols-[9rem_1fr_1.2fr] items-start">
      <nav className="flex lg:flex-col gap-2 overflow-x-auto">{FILTERS.map(([k, l]) => <button key={k} className={`btn ${filter === k ? 'main' : ''}`} onClick={() => setFilter(k)}>{l}</button>)}</nav>
      <main className="grid gap-3">{items.map(i => <div key={i.id} className="card">
        <h2 className="text-lg">{i.title}</h2><p className="opacity-70 text-sm">{i.time ? date(i.time) : 'إحصاءات حالية'}</p>
        <p className="my-2">{i.facts[i.time ? 2 : 0]}</p>
        <button className="btn" disabled={!!busy} onClick={() => generate(i)}>{busy === i.id ? 'جارٍ التوليد…' : 'توليد المقال'}</button>
      </div>)}{data && !items.length && <p>لا توجد عناصر في هذا القسم.</p>}</main>
      <aside id="preview" className="card">{!draft ? <p>اختر بطاقة واضغط «توليد المقال».</p> : <>
        <img key={draft.id} className="w-full aspect-video object-cover mb-3" src={draft.img} alt={draft.a.title} onError={() => setDraft({ ...draft, img: placeholder(draft.a.title) })} />
        <article dangerouslySetInnerHTML={{ __html: html(draft.a) }} />
        <p className="text-sm opacity-70 mb-2">{draft.note}</p>
        <div className="flex gap-2 flex-wrap"><button className="btn main" onClick={copy}>⎘ نسخ HTML</button><button className="btn" onClick={download}>تحميل الصورة</button></div>
        <p role="status">{msg}</p></>}</aside>
    </div>
    {open && <div className="fixed inset-0 bg-black/70 grid place-items-center p-4">
      <form className="card w-full max-w-md grid gap-3" onSubmit={e => { e.preventDefault()
        const f = Object.fromEntries(new FormData(e.currentTarget)) as unknown as Settings
        f.countryId ||= IRAQ; localStorage.setItem('settings', JSON.stringify(f)); setS(f); setOpen(false) }}>
        <label>مفتاح WarEra (اختياري)<input name="apiKey" type="password" defaultValue={s.apiKey} /></label>
        <label>معرف الدولة<input name="countryId" defaultValue={s.countryId} /></label>
        <label>مفتاح Pollinations (للنص والصورة)<input name="aiKey" type="password" defaultValue={s.aiKey} /></label>
        <button className="btn main">حفظ</button>
      </form></div>}
  </div>
}
createRoot(document.getElementById('root')!).render(<App />)

import { useEffect, useRef, useState } from 'react'

const COLORS = ['#000000', '#c0392b', '#1f5fbf', '#1f7a43', '#b7791f', '#6b2fa0']
const TOOLS: [string, string, string?][] = [['B', 'bold'], ['I', 'italic'], ['U', 'underline'],
  ['عنوان', 'formatBlock', 'h3'], ['نص', 'formatBlock', 'p'], ['يمين', 'justifyRight'], ['وسط', 'justifyCenter'], ['↶', 'undo'], ['↷', 'redo']]

export function Editor({ html, aiKey, busy, onCopy }: { html: string; aiKey: string; busy: boolean; onCopy: (h: string) => void }) {
  const box = useRef<HTMLDivElement>(null)
  const [note, setNote] = useState(''), [working, setWorking] = useState(false)
  useEffect(() => { if (box.current) box.current.innerHTML = html }, [html])

  const save = () => { try { localStorage.setItem('draft', box.current!.innerHTML); setNote('') } catch { setNote('المسودة كبيرة ولم تُحفظ.') } }
  const run = (cmd: string, value?: string) => {
    document.execCommand('styleWithCSS', false, 'true'); document.execCommand(cmd, false, value); save()
  }
  const restore = () => {
    const d = localStorage.getItem('draft')
    if (d) box.current!.innerHTML = d; else setNote('لا توجد مسودة محفوظة.')
  }
  async function complete() {
    if (!aiKey) return setNote('ضع مفتاح Pollinations في الإعدادات أولاً.')
    setWorking(true); setNote('يكتب…')
    try {
      const r = await fetch('https://gen.pollinations.ai/v1/chat/completions', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${aiKey}` },
        body: JSON.stringify({ model: 'openai', messages: [
          { role: 'system', content: 'أنت محرر صحفي. أكمل المقال بفقرة قصيرة واحدة من ثلاث جمل، بالعربية، من المعلومات الموجودة فيه فقط. لا تضف رقماً أو دولة أو حدثاً غير مذكور. بلا Markdown.' },
          { role: 'user', content: box.current!.innerText }] }) })
      if (!r.ok) throw new Error(`خطأ ${r.status}`)
      const p = document.createElement('p'); p.style.textAlign = 'right'
      p.textContent = (await r.json()).choices[0].message.content.trim()
      box.current!.append(p); save(); p.scrollIntoView({ block: 'center' })
      setNote('أضيفت الفقرة في آخر المقال، راجعها قبل النشر.')
    } catch (e) { setNote(`تعذر الإكمال: ${(e as Error).message}`) }
    setWorking(false)
  }
  // يمنع ضياع التحديد عند لمس أزرار التنسيق
  const keep = (e: { preventDefault: () => void }) => e.preventDefault()

  return <>
    <div className="sticky top-0 z-10 bg-white border-b py-2 flex flex-wrap gap-1">
      {TOOLS.map(([label, cmd, v]) => <button key={label} type="button" className="btn" onMouseDown={keep} onClick={() => run(cmd, v)}>{label}</button>)}
      {COLORS.map(c => <button key={c} type="button" aria-label={`لون ${c}`} onMouseDown={keep} onClick={() => run('foreColor', c)}
        style={{ background: c, width: 32, height: 32, borderRadius: 16 }} />)}
    </div>
    <article ref={box} contentEditable={!busy} suppressContentEditableWarning onInput={save} />
    <p role="status">{note}</p>
    <div className="flex flex-wrap gap-2 mt-3">
      <button className="btn main" disabled={busy} onClick={() => onCopy(box.current!.innerHTML)}>⎘ نسخ HTML</button>
      <button className="btn" disabled={busy || working} onClick={complete}>✨ أكمل بالذكاء</button>
      <button className="btn" disabled={busy} onClick={restore}>استرجاع آخر تعديل</button>
    </div>
  </>
}

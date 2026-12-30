import type { Section, Row } from './write'
const TITLE: Record<string, string> = { top: 'خبر اليوم', world: 'حرب ودبلوماسية', money: 'المشهد الاقتصادي', radar: 'رادار المعارك', front: 'جبهة مفتوحة' }
const ART: Record<string, string> = { top: 'victorious army with tanks on a hill at sunrise', world: 'diplomatic signing table with old map and fountain pen',
  money: 'stacks of gold coins, ledger book and world map', radar: 'tanks advancing across desert after battle', front: 'soldier with binoculars overlooking a front line at dusk' }
const ACCENTS = ['#8c1c24', '#173a5e', '#1f5c3a', '#7a4a12', '#4a2560']

// رسمة الخلفية اختيارية: إن فشل التحميل تُرسم البطاقة بدونها
const art = (id: string, key: string) => new Promise<HTMLImageElement | null>(done => {
  const img = new Image(); img.crossOrigin = 'anonymous'
  const p = encodeURIComponent(`${ART[id]}, vintage newspaper painted illustration, no text, no flags`)
  img.onload = () => done(img); img.onerror = () => done(null); setTimeout(() => done(null), 25000)
  img.src = key ? `https://gen.pollinations.ai/image/${p}?width=1024&height=512&key=${encodeURIComponent(key)}`
    : `https://image.pollinations.ai/prompt/${p}?width=1024&height=512`
})

export async function cards(s: Section, date: string, flags: Map<string, string>, theme: number, key: string): Promise<string[]> {
  const rows = s.rows ?? []
  if (!rows.length) return []
  const bg = await art(s.id, key), accent = ACCENTS[theme % ACCENTS.length], out: string[] = []
  for (let p = 0; p * 4 < rows.length; p++) {
    const part = rows.slice(p * 4, p * 4 + 4), top = bg ? 830 : 330
    const c = document.createElement('canvas'); c.width = 1080; c.height = top + Math.ceil(part.length / 2) * 330 + 70
    const x = c.getContext('2d')!
    const fill = (color: string, ...r: [number, number, number, number]) => { x.fillStyle = color; x.fillRect(...r) }
    const text = (t: string, size: number, at: number, y: number, color = '#1b1712', max = 1000, font = "'Reem Kufi'") => {
      x.fillStyle = color; x.font = `600 ${size}px ${font}, serif`; x.fillText(t, at, y, max) }
    fill('#f3ead6', 0, 0, c.width, c.height)
    x.direction = 'rtl'; x.textAlign = 'center'
    x.strokeStyle = '#1b1712'; x.lineWidth = 4; x.strokeRect(16, 16, 1048, c.height - 32)
    text('موجز العراق', 104, 540, 135)
    fill(accent, 40, 165, 1000, 5); text(`المشهد الدولي - WarEra  •  ${date}`, 30, 540, 208); fill(accent, 40, 225, 1000, 5)
    text(TITLE[s.id] ?? s.title, 62, 540, 300, accent)
    if (bg) { x.drawImage(bg, 40, 325, 1000, 480); x.strokeRect(40, 325, 1000, 480) }
    part.forEach((r: Row, i) => {
      const w = part.length === 1 ? 1000 : 490, left = part.length === 1 ? 40 : i % 2 ? 40 : 550
      const y = top + Math.floor(i / 2) * 330, mid = left + w / 2
      fill('#fffaf0', left, y, w, 310); x.strokeStyle = accent; x.strokeRect(left, y, w, 310)
      const side = (name: string, at: number) => {
        text(flags.get(name) ?? '', 118, at, y + 125, '#000', 180, 'sans-serif'); text(name, 34, at, y + 180, '#1b1712', w / 2 - 20) }
      if (r.b) { side(r.a, mid + w / 4); side(r.b, mid - w / 4) } else side(r.a, mid)
      fill(accent, left + 30, y + 200, w - 60, 62); text(r.verb, 40, mid, y + 245, '#fff', w - 80)
      text(r.time, 30, mid, y + 298)
    })
    out.push(c.toDataURL('image/jpeg', 0.9))
  }
  return out
}

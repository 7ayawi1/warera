import type { Section, Row } from './write'
const TITLE: Record<string, string> = { top: 'خبر اليوم', world: 'حرب ودبلوماسية', money: 'المشهد الاقتصادي', radar: 'رادار المعارك', front: 'جبهة مفتوحة' }
const ACCENTS = ['#8c1c24', '#173a5e', '#1f5c3a', '#7a4a12', '#4a2560']

// رسمة الخلفية اختيارية: إن فشل التحميل تُرسم البطاقة بدونها
const art = (id: string) => new Promise<HTMLImageElement | null>(done => {
  const img = new Image()
  img.onload = () => done(img); img.onerror = () => done(null); setTimeout(() => done(null), 55000)
  img.src = `/api/art?id=${id}&v=2`
})

// قص من المنتصف بدل المط
function drawCover(x: CanvasRenderingContext2D, img: HTMLImageElement, dx: number, dy: number, dw: number, dh: number) {
  const k = Math.max(dw / img.width, dh / img.height), sw = dw / k, sh = dh / k
  x.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, dx, dy, dw, dh)
}

export async function cards(s: Section, date: string, flags: Map<string, string>, theme: number, _key?: string): Promise<string[]> {
  const rows = s.rows ?? []
  if (!rows.length) return []
  const bg = await art(s.id), accent = ACCENTS[theme % ACCENTS.length], out: string[] = []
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
    if (bg) { drawCover(x, bg, 40, 325, 1000, 480); x.strokeRect(40, 325, 1000, 480) }
    part.forEach((r: Row, i) => {
      const w = part.length === 1 ? 1000 : 490, left = part.length === 1 ? 40 : i % 2 ? 40 : 550
      const y = top + Math.floor(i / 2) * 330, mid = left + w / 2
      fill('#fffaf0', left, y, w, 310); x.strokeStyle = accent; x.strokeRect(left, y, w, 310)
      const won = r.verb === 'ينتصر' && !!r.b
      const roles = won ? ['🏆 الفائز', 'الخاسر'] : r.verb === 'يهاجم' ? ['المهاجم', 'المدافع'] : ['', '']
      const side = (name: string, at: number, k: number) => {
        if (won && k === 0) fill('#f6dc8c', at - w / 4 + 8, y + 8, w / 2 - 16, 186)
        x.globalAlpha = won && k === 1 ? 0.35 : 1
        text(flags.get(name) ?? '', 100, at, y + 138, '#000', 180, 'sans-serif'); text(name, 34, at, y + 182, '#1b1712', w / 2 - 20)
        x.globalAlpha = 1
        if (r.b) text(roles[k], 28, at, y + 40, won && k === 1 ? '#777' : '#1b1712', w / 2 - 20) }
      if (r.b) { side(r.a, mid + w / 4, 0); side(r.b, mid - w / 4, 1) } else side(r.a, mid, 0)
      fill(accent, left + 30, y + 200, w - 60, 62); text(won ? `فوز ${r.a}` : r.verb, 40, mid, y + 245, '#fff', w - 80)
      text(r.time, 30, mid, y + 298)
    })
    out.push(c.toDataURL('image/jpeg', 0.9))
  }
  return out
}

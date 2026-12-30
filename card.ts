import type { Section, Row } from './write'
const TITLE: Record<string, string> = { top: 'خبر اليوم', world: 'حرب ودبلوماسية', money: 'خزائن', radar: 'انتصارات', front: 'جبهات' }
// [الخلفية، الشريط، الخانة، النص]
const THEMES = [['#f1e9d8', '#7a1f24', '#fffaf0', '#14120f'], ['#0f1b2d', '#c9a227', '#182a45', '#f5efd9'],
  ['#10261b', '#b3202a', '#1b3a29', '#ffffff'], ['#1a1a1a', '#d9480f', '#2b2b2b', '#ffffff'], ['#e8eef2', '#1d4e6b', '#ffffff', '#10212d']]

export function cards(s: Section, date: string, flags: Map<string, string>, theme: number, brand: string): string[] {
  const rows = s.rows ?? []
  const [bg, bar, box, ink] = THEMES[theme % THEMES.length]
  const out: string[] = [], pages = Math.ceil(rows.length / 4)
  for (let p = 0; p < pages; p++) {
    const part = rows.slice(p * 4, p * 4 + 4)
    const c = document.createElement('canvas'); c.width = 1080; c.height = 300 + part.length * 290
    const x = c.getContext('2d')!
    const text = (t: string, px: number, y: number, at = 540, color = ink, max = 960) => {
      x.fillStyle = color; x.font = `600 ${px}px 'Reem Kufi', sans-serif`; x.fillText(t, at, y, max) }
    x.fillStyle = bg; x.fillRect(0, 0, c.width, c.height)
    x.direction = 'rtl'; x.textAlign = 'center'
    x.fillStyle = bar; x.fillRect(0, 0, 1080, 190)
    text(TITLE[s.id] ?? s.title, 90, 110, 540, '#fff'); text(`${brand} | ${date}`, 34, 165, 540, '#fff')
    part.forEach((r: Row, i) => {
      const y = 220 + i * 290
      x.fillStyle = box; x.fillRect(30, y, 1020, 270)
      const side = (name: string, at: number) => { text(flags.get(name) ?? '', 150, y + 170, at); text(name, 40, y + 240, at, ink, 320) }
      if (r.b) { side(r.a, 860); side(r.b, 220) } else side(r.a, 540)
      if (r.b) { text(r.verb, 54, y + 130, 540, bar === '#7a1f24' || bar === '#1d4e6b' ? bar : ink, 300) } else text(r.verb, 40, y + 45)
      text(r.time, 34, y + 200)
    })
    out.push(c.toDataURL('image/png'))
  }
  return out
}

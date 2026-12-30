import type { Section } from './write'
const STAMP: Record<string, string> = { top: 'خبر اليوم', world: 'دبلوماسية وحروب', money: 'تحويلات', radar: 'معارك منتهية', front: 'معارك مفتوحة' }

// بطاقة لكل 8 أسطر، مرسومة من نص السجل نفسه
export function cards(s: Section, date: string, flags: Map<string, string>): string[] {
  if (!STAMP[s.id]) return []
  const out: string[] = [], pages = Math.ceil(s.items.length / 8)
  for (let p = 0; p < pages; p++) {
    const rows = s.items.slice(p * 8, p * 8 + 8)
    const c = document.createElement('canvas'); c.width = 1080; c.height = 330 + rows.length * 130
    const x = c.getContext('2d')!
    x.fillStyle = '#f1e9d8'; x.fillRect(0, 0, c.width, c.height)
    x.strokeStyle = '#7a1f24'; x.lineWidth = 6; x.strokeRect(20, 20, 1040, c.height - 40)
    x.direction = 'rtl'; x.textAlign = 'center'; x.fillStyle = '#14120f'
    x.font = "600 80px 'Reem Kufi', serif"; x.fillText('موجز العراق', 540, 125)
    x.font = '32px sans-serif'; x.fillText(`${date}${pages > 1 ? `  (${p + 1}/${pages})` : ''}`, 540, 180)
    x.fillStyle = '#7a1f24'; x.fillRect(40, 205, 1000, 80)
    x.fillStyle = '#fff'; x.font = "600 46px 'Reem Kufi', sans-serif"; x.fillText(STAMP[s.id], 540, 262)
    rows.forEach((row, i) => {
      const y = 300 + i * 130
      x.fillStyle = '#fffaf0'; x.fillRect(45, y, 990, 115)
      const found = [...flags].filter(([name]) => row.includes(name)).sort((a, b) => row.indexOf(a[0]) - row.indexOf(b[0]))
      x.fillStyle = '#14120f'; x.font = '48px sans-serif'
      x.fillText(found.slice(0, 2).map(f => f[1]).join('   '), 540, y + 52)
      x.font = '600 32px sans-serif'; x.fillText(row, 540, y + 98, 960)
    })
    out.push(c.toDataURL('image/png'))
  }
  return out
}

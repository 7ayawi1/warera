import type { Item, Settings } from './api'
export type Article = { title: string; paras: string[] }
const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
export const html = (a: Article) => `<h2>${esc(a.title)}</h2>` + a.paras.map(p => `<p>${esc(p)}</p>`).join('')

// قالب بلا ذكاء اصطناعي: لا يضيف شيئاً إلى الحقائق
const template = (i: Item): Article => ({ title: i.title, paras: [
  `${i.facts[0]}، وفق بيانات WarEra.`, i.facts.slice(1).join('. ') + '.'] })

const nums = (t: string) => t.replace(/,/g, '').match(/\d+/g) ?? []

export async function write(i: Item, s: Settings): Promise<{ a: Article; note: string }> {
  if (!s.aiKey) return { a: template(i), note: 'مسودة قالبية مختصرة. أضف مفتاح Pollinations في الإعدادات لكتابة المقال بالذكاء الاصطناعي.' }
  try {
    const r = await fetch('https://gen.pollinations.ai/v1/chat/completions', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${s.aiKey}` },
      body: JSON.stringify({ model: 'openai', messages: [
        { role: 'system', content: 'أنت محرر أخبار. اكتب بالفصحى المعاصرة مقالاً من 150 إلى 250 كلمة من الحقائق المعطاة وحدها، بلا أي حدث أو سبب أو رقم إضافي. السطر الأول عنوان، ثم جملة افتتاحية، ثم فقرة أو فقرتان، ثم اختيارياً جملة حذرة تبدأ بـ«قراءة تحليلية:». نوّع أطوال الجمل وتجنب «في تطور مفاجئ» و«تجدر الإشارة». لا تستخدم Markdown. إن قلّت الحقائق فاكتب أقصر.' },
        { role: 'user', content: i.facts.join('\n') }] }) })
    if (!r.ok) throw new Error(String(r.status))
    const [title, ...paras] = ((await r.json()).choices[0].message.content as string).split('\n').map(x => x.trim()).filter(Boolean)
    const known = new Set(nums(i.facts.join(' ')))
    if (!paras.length || nums([title, ...paras].join(' ')).some(x => !known.has(x))) throw new Error('رقم غير موجود في البيانات أو رد ناقص')
    return { a: { title, paras }, note: 'كتبه الذكاء الاصطناعي. راجعه قبل النشر.' }
  } catch (e) { return { a: template(i), note: `رُفض الرد أو فشل الطلب (${(e as Error).message})، وهذه مسودة قالبية.` } }
}

export const imageUrl = (i: Item, s: Settings) => {
  const p = encodeURIComponent(`symbolic map of Iraq, war room news infographic, dramatic lighting, red white black green accents, alliance badges, topic ${i.cat[0]}, no text`)
  return s.aiKey ? `https://gen.pollinations.ai/image/${p}?width=1024&height=576&key=${encodeURIComponent(s.aiKey)}`
    : `https://image.pollinations.ai/prompt/${p}?width=1024&height=576`
}
export function placeholder(title: string) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 576
  const x = c.getContext('2d')!
  ;['#b3202a', '#eef0e9', '#000', '#2f8f55'].forEach((col, k) => { x.fillStyle = col; x.fillRect(0, k * 144, 1024, 144) })
  x.fillStyle = 'rgba(10,20,14,.85)'; x.fillRect(60, 200, 904, 176)
  x.fillStyle = '#fff'; x.font = '600 52px sans-serif'; x.textAlign = 'center'; x.direction = 'rtl'
  x.fillText(title, 512, 306, 860)
  return c.toDataURL('image/png')
}

// يولّد خلفية البطاقة من السيرفر، والمفتاح يبقى مخفياً
export const config = { maxDuration: 60 }

const ART = {
  top: 'victorious army with tanks on a hill at sunrise',
  world: 'diplomatic signing table with old map and fountain pen',
  money: 'stacks of gold coins, ledger book and world map',
  radar: 'tanks advancing across desert after battle',
  front: 'soldier with binoculars overlooking a front line at dusk',
}

export default async function handler(req, res) {
  const key = process.env.POLLINATIONS_API_KEY
  const prompt = ART[req.query.id]
  if (!prompt) return res.status(400).json({ error: 'unknown id' })
  if (!key) return res.status(500).json({ error: 'POLLINATIONS_API_KEY missing' })
  const p = encodeURIComponent(`${prompt}, vintage painted illustration, no text, no letters, no typography, no flags`)
  const r = await fetch(`https://gen.pollinations.ai/image/${p}?width=1024&height=512`, {
    headers: { Authorization: `Bearer ${key}` },
  })
  const type = r.headers.get('content-type') || ''
  if (!r.ok || !type.startsWith('image/')) return res.status(502).json({ error: `pollinations ${r.status}` })
  res.setHeader('Content-Type', type)
  res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=86400')
  res.send(Buffer.from(await r.arrayBuffer()))
}

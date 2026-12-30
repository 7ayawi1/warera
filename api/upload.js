export default async function handler(req, res) {
  const key = process.env.IMGBB_KEY
  if (req.method !== 'POST') return res.status(405).end()
  if (!key) return res.status(500).json({ error: 'IMGBB_KEY missing' })
  const r = await fetch(`https://api.imgbb.com/1/upload?key=${key}`, {
    method: 'POST', body: new URLSearchParams({ image: req.body.image }) })
  res.status(r.status).json(await r.json())
}

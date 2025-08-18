// /api/searchiTunes.js — Sugerencias sin credenciales (Apple iTunes)
// Respuesta: { results: [ { id, name, artist } ] }

export default async function handler(req, res) {
  try {
    const q = (req.query.q || "").toString().trim();
    if (!q) return res.status(200).json({ results: [] });

    const url = `https://itunes.apple.com/search?term=${encodeURIComponent(q)}&entity=song&limit=8`;
    const r = await fetch(url);
    if (!r.ok) return res.status(200).json({ results: [] });

    const j = await r.json();
    const results = (j.results || []).map(it => ({
      id: String(it.trackId || it.collectionId || it.artistId || ""),
      name: it.trackName || "",
      artist: it.artistName || ""
    })).filter(x => x.name);

    res.setHeader("Access-Control-Allow-Origin", "*");
    return res.status(200).json({ results });
  } catch (e) {
    console.error("iTunes error:", e);
    return res.status(200).json({ results: [] });
  }
}

// /api/searchSpotify.js — Vercel Serverless Function
// Devuelve: { results: [ { id, name, artist } ] }

let cachedToken = null;
let tokenExpiresAt = 0;

async function getToken() {
  const now = Date.now();
  if (cachedToken && now < tokenExpiresAt - 5000) return cachedToken;

  const clientId = process.env.SPOTIFY_CLIENT_ID;
  const clientSecret = process.env.SPOTIFY_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    return null; // sin credenciales -> no se puede sugerir
  }

  const resp = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: {
      "Content-Type":"application/x-www-form-urlencoded",
      "Authorization":"Basic " + Buffer.from(clientId + ":" + clientSecret).toString("base64")
    },
    body: "grant_type=client_credentials"
  });
  if (!resp.ok) throw new Error("Spotify token error: " + resp.status);
  const data = await resp.json();
  cachedToken = data.access_token;
  tokenExpiresAt = Date.now() + (data.expires_in * 1000);
  return cachedToken;
}

export default async function handler(req, res) {
  try {
    const q = (req.query.q || "").toString().trim();
    if (!q) return res.status(200).json({ results: [] });

    const token = await getToken();
    if (!token) {
      // sin credenciales -> responde vacío para no romper UI
      return res.status(200).json({ results: [] });
    }

    const sp = await fetch(`https://api.spotify.com/v1/search?type=track&limit=8&q=${encodeURIComponent(q)}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!sp.ok) {
      const txt = await sp.text().catch(()=> "");
      return res.status(200).json({ results: [], error: "spotify_search_failed", details: txt });
    }
    const json = await sp.json();
    const items = (json.tracks && json.tracks.items) || [];

    const results = items.map(t => ({
      id: t.id,
      name: t.name,
      artist: (t.artists && t.artists.map(a=>a.name).join(", ")) || ""
    }));

    // CORS no es necesario si llamas desde el mismo dominio, pero no estorba:
    res.setHeader("Access-Control-Allow-Origin", "*");
    return res.status(200).json({ results });
  } catch (e) {
    console.error(e);
    return res.status(200).json({ results: [], error: e.message });
  }
}

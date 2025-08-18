// app.js — Sugerencias YA con iTunes directo + fallback de recientes
import { BRAND, UNIT_ID } from "./branding.js";
import { initializeApp } from "https://www.gstatic.com/firebasejs/9.22.0/firebase-app.js";
import {
  getFirestore, collection, addDoc, serverTimestamp,
  query, orderBy, limit, onSnapshot
} from "https://www.gstatic.com/firebasejs/9.22.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyAJGgPddVWwKytKv8GlPvZ27vkqZfod-4U",
  authDomain: "dj-cantina-20.firebaseapp.com",
  projectId: "dj-cantina-20",
  storageBucket: "dj-cantina-20.firebasestorage.app",
  messagingSenderId: "777157429108",
  appId: "1:777157429108:web:de2efae209dcca67228e21"
};
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

const input = document.getElementById("songSearch");
const suggestions = document.getElementById("suggestions");
const sendBtn = document.getElementById("sendSong");
const status = document.getElementById("status");

// cache de recientes por DJ (fallback)
let recent = [];
onSnapshot(query(collection(db,"requests"), orderBy("timestamp","desc"), limit(150)), (snap)=>{
  recent = [];
  snap.forEach(d=>{
    const x = d.data();
    if ((x.unitId||"").toLowerCase() === UNIT_ID){
      recent.push({
        id: x.spotifyId || "",
        name: (x.song||"").trim(),
        artist: (x.artist||"").trim()
      });
    }
  });
});

function debounce(fn, wait){ let t; return (...a)=>{ clearTimeout(t); t=setTimeout(()=>fn(...a), wait); } }
async function fetchJSON(url){ try{ const r = await fetch(url); if(!r.ok) return null; return await r.json(); }catch{ return null; } }

async function fetchSuggestions(q){
  // 1) iTunes directo (no requiere claves)
  const it = await fetchJSON(`https://itunes.apple.com/search?term=${encodeURIComponent(q)}&entity=song&limit=8`);
  if (it && Array.isArray(it.results) && it.results.length){
    const results = it.results.map(itm => ({
      id: String(itm.trackId || itm.collectionId || itm.artistId || ""),
      name: itm.trackName || "",
      artist: itm.artistName || ""
    })).filter(r => r.name);
    if (results.length) return results;
  }

  // 2) fallback recientes
  const ql = q.toLowerCase();
  const dedup = new Map();
  recent.forEach(r=>{
    const hit = (r.name||"").toLowerCase().includes(ql) || (r.artist||"").toLowerCase().includes(ql);
    if (hit){
      const key = `${r.name}|||${r.artist}`.toLowerCase();
      if (!dedup.has(key)) dedup.set(key, r);
    }
  });
  return Array.from(dedup.values()).slice(0,8);
}

input.addEventListener("input", debounce(async () => {
  const queryTxt = input.value.trim();
  suggestions.innerHTML = "";
  if (!queryTxt) return;

  const list = await fetchSuggestions(queryTxt);
  if (!list || !list.length) return;

  list.forEach(track => {
    const li = document.createElement("li");
    li.textContent = `${track.name} — ${track.artist || "Artista desconocido"}`;
    li.onclick = () => {
      input.value = track.name;
      input.dataset.spotifyId = track.id || "";
      input.dataset.artist = track.artist || "";
      suggestions.innerHTML = "";
    };
    suggestions.appendChild(li);
  });
}, 140));

sendBtn.addEventListener("click", async () => {
  const song = input.value.trim();
  const spotifyId = input.dataset.spotifyId || null;
  const artist = input.dataset.artist || "";
  if (!song) return;

  try {
    await addDoc(collection(db, "requests"), {
      song, artist, spotifyId,
      status: "pending",
      unitId: UNIT_ID,
      timestamp: serverTimestamp()
    });
    status.textContent = "✅ Enviado con éxito. ¡Dale like a nuestro Instagram!";
    if (window._toast) window._toast("✅ ¡Solicitud enviada!");
    input.value = ""; input.dataset.spotifyId = ""; input.dataset.artist = ""; suggestions.innerHTML = "";
  } catch (error) {
    status.textContent = "❌ Error al enviar, intenta de nuevo.";
    console.error(error);
  }
});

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

// DOM
const input = document.getElementById("songSearch");
let suggestions = document.getElementById("suggestions");
const sendBtn = document.getElementById("sendSong");
const status = document.getElementById("status");

// Si falta <ul>, lo creamos
if (!suggestions) {
  suggestions = document.createElement("ul");
  suggestions.id = "suggestions";
  input.parentElement.appendChild(suggestions);
}

// Recientes de Firebase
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
async function getJSON(url){ try{ const r = await fetch(url); if(!r.ok) return null; return await r.json(); }catch(e){ console.error(e); return null; } }

async function fetchSuggestions(q){
  console.log("[auto] buscando:", q);

  // 1) Spotify
  const sp = await getJSON(`/api/searchSpotify?q=${encodeURIComponent(q)}`);
  if (sp && Array.isArray(sp.results) && sp.results.length){
    console.log("[auto] spotify:", sp.results);
    return sp.results;
  }

  // 2) iTunes
  const it = await getJSON(`/api/searchiTunes?q=${encodeURIComponent(q)}`);
  if (it && Array.isArray(it.results) && it.results.length){
    console.log("[auto] itunes:", it.results);
    return it.results;
  }

  // 3) Recientes
  const ql = q.toLowerCase();
  const dedup = new Map();
  recent.forEach(r=>{
    const hit = (r.name||"").toLowerCase().includes(ql) || (r.artist||"").toLowerCase().includes(ql);
    if (hit){
      const key = `${r.name}|||${r.artist}`.toLowerCase();
      if (!dedup.has(key)) dedup.set(key, r);
    }
  });
  const res = Array.from(dedup.values()).slice(0,8);
  console.log("[auto] recientes:", res);
  return res;
}

function renderList(items){
  suggestions.innerHTML = "";
  items.forEach((track)=>{
    const li = document.createElement("li");
    li.textContent = `${track.name} — ${track.artist || "Artista desconocido"}`;
    li.addEventListener("click", ()=>{
      input.value = track.name;
      input.dataset.spotifyId = track.id || "";
      input.dataset.artist = track.artist || "";
      suggestions.innerHTML = "";
      suggestions.style.display = "none";
    });
    suggestions.appendChild(li);
  });
  suggestions.style.display = items.length ? "block" : "none";
}

input.addEventListener("input", debounce(async ()=>{
  const q = input.value.trim();
  input.dataset.spotifyId = "";
  input.dataset.artist = "";
  suggestions.innerHTML = "";
  suggestions.style.display = "none";
  if (!q) return;

  const list = await fetchSuggestions(q);
  renderList(list || []);
}, 150));

sendBtn.addEventListener("click", async ()=>{
  const song = input.value.trim();
  const spotifyId = input.dataset.spotifyId || null;
  const artist = input.dataset.artist || "";
  if (!song) return;

  try{
    await addDoc(collection(db, "requests"), {
      song, artist, spotifyId,
      status: "pending",
      unitId: UNIT_ID,
      timestamp: serverTimestamp()
    });
    status.textContent = "✅ Enviado con éxito. ¡Dale like a nuestro Instagram!";
    if (window._toast) window._toast("✅ ¡Solicitud enviada!");
    input.value = ""; input.dataset.spotifyId = ""; input.dataset.artist = "";
    suggestions.innerHTML = ""; suggestions.style.display = "none";
  }catch(e){
    console.error(e); status.textContent = "❌ Error al enviar, intenta de nuevo.";
  }
});

document.addEventListener("click",(e)=>{
  if (!suggestions.contains(e.target) && e.target!==input){
    suggestions.innerHTML=""; suggestions.style.display="none";
  }
});

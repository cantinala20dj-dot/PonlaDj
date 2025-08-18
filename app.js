// app.js — Autocompletado con diagnóstico visible en consola
import { BRAND, UNIT_ID } from "./branding.js";
import { initializeApp } from "https://www.gstatic.com/firebasejs/9.22.0/firebase-app.js";
import {
  getFirestore, collection, addDoc, serverTimestamp,
  query, orderBy, limit, onSnapshot
} from "https://www.gstatic.com/firebasejs/9.22.0/firebase-firestore.js";

// === Firebase (tu config actual) ===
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

// === DOM ===
const input = document.getElementById("songSearch");
let suggestions = document.getElementById("suggestions");
const sendBtn = document.getElementById("sendSong");
const status = document.getElementById("status");

// Si el UL no existe, créalo (por si el HTML no lo tenía)
if (!suggestions) {
  console.warn("[auto] No encontré #suggestions; lo creo debajo del input");
  suggestions = document.createElement("ul");
  suggestions.id = "suggestions";
  suggestions.style.position = "absolute";
  suggestions.style.left = "0";
  suggestions.style.right = "0";
  suggestions.style.top = "100%";
  suggestions.style.background = "#0f1015";
  suggestions.style.border = "1px solid #292a33";
  suggestions.style.borderTop = "none";
  suggestions.style.borderRadius = "0 0 10px 10px";
  suggestions.style.zIndex = "20";
  suggestions.style.listStyle = "none";
  suggestions.style.margin = "0";
  suggestions.style.padding = "0";
  suggestions.style.maxHeight = "260px";
  suggestions.style.overflow = "auto";
  suggestions.style.display = "none";
  input.parentElement.style.position = "relative";
  input.parentElement.appendChild(suggestions);
}

// === Cache de recientes (fallback)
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

async function getJSON(url){
  try { const r = await fetch(url); if (!r.ok) return null; return await r.json(); }
  catch(e){ console.error("[auto] fetch error:", e); return null; }
}

async function fetchSuggestions(q){
  console.log("[auto] buscando:", q);

  // 1) Spotify primero (tu API ya devuelve results)
  const sp = await getJSON(`/api/searchSpotify?q=${encodeURIComponent(q)}`);
  if (sp && Array.isArray(sp.results) && sp.results.length){
    console.log("[auto] spotify:", sp.results);
    return sp.results;
  } else {
    console.warn("[auto] spotify vacío o falló; probando iTunes…");
  }

  // 2) iTunes (sin claves)
  const it = await getJSON(`/api/searchiTunes?q=${encodeURIComponent(q)}`);
  if (it && Array.isArray(it.results) && it.results.length){
    console.log("[auto] itunes:", it.results);
    return it.results;
  } else {
    console.warn("[auto] iTunes vacío; usando recientes…");
  }

  // 3) recientes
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

let currentList = [];
function renderList(items){
  suggestions.innerHTML = "";
  items.forEach((track, idx)=>{
    const li = document.createElement("li");
    li.textContent = `${track.name} — ${track.artist || "Artista desconocido"}`;
    li.style.padding = "10px 12px";
    li.style.cursor = "pointer";
    li.style.borderTop = "1px solid #1f2028";
    li.addEventListener("mouseenter", ()=> li.style.background="#151621");
    li.addEventListener("mouseleave", ()=> li.style.background="transparent");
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
  currentList = list || [];
  renderList(currentList);
}, 150));

// Enviar solicitud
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
  } catch(err){
    console.error(err);
    status.textContent = "❌ Error al enviar, intenta de nuevo.";
  }
});

// Cerrar lista si haces click fuera
document.addEventListener("click",(e)=>{
  if (!suggestions.contains(e.target) && e.target!==input){
    suggestions.innerHTML=""; suggestions.style.display="none";
  }
});

// app.js — Autocompletado fluido: Spotify → iTunes → recientes (fallback)
// Muestra lista debajo del input, soporta mouse/teclado, y guarda song/artist/id.

import { BRAND, UNIT_ID } from "./branding.js";
import { initializeApp } from "https://www.gstatic.com/firebasejs/9.22.0/firebase-app.js";
import {
  getFirestore, collection, addDoc, serverTimestamp,
  query, orderBy, limit, onSnapshot
} from "https://www.gstatic.com/firebasejs/9.22.0/firebase-firestore.js";

// ==== Firebase (usa tu config actual) ====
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

// ==== DOM ====
const input = document.getElementById("songSearch");
const suggestions = document.getElementById("suggestions"); // <ul>
const sendBtn = document.getElementById("sendSong");
const status = document.getElementById("status");

// ==== Cache de recientes por DJ (fallback si APIs fallan) ====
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

// ==== Utils ====
function debounce(fn, wait){ let t; return (...a)=>{ clearTimeout(t); t=setTimeout(()=>fn(...a), wait); } }
async function getJSON(url){ try{ const r = await fetch(url); if(!r.ok) return null; return await r.json(); }catch{ return null; } }

// ==== Buscar sugerencias: Spotify → iTunes → recientes ====
async function fetchSuggestions(q){
  // 1) Spotify (tu endpoint ya devuelve {results:[{id,name,artist}]})
  const s = await getJSON(`/api/searchSpotify?q=${encodeURIComponent(q)}`);
  if (s && Array.isArray(s.results) && s.results.length) return s.results;

  // 2) iTunes (no requiere claves; puedes quitarlo si no lo quieres)
  const i = await getJSON(`/api/searchiTunes?q=${encodeURIComponent(q)}`);
  if (i && Array.isArray(i.results) && i.results.length) return i.results;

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
  return Array.from(dedup.values()).slice(0,8);
}

// ==== Render de lista + navegación con teclado ====
let activeIdx = -1;
function renderList(items){
  suggestions.innerHTML = "";
  activeIdx = -1;
  items.forEach((track, idx)=>{
    const li = document.createElement("li");
    li.textContent = `${track.name} — ${track.artist || "Artista desconocido"}`;
    li.setAttribute("role","option");
    li.addEventListener("mouseenter", ()=> setActive(idx));
    li.addEventListener("mouseleave", ()=> setActive(-1));
    li.addEventListener("click", ()=> pick(idx));
    suggestions.appendChild(li);
  });
  suggestions.style.display = items.length ? "block" : "none";
}
function setActive(idx){
  const children = Array.from(suggestions.children);
  children.forEach((li,i)=> li.classList.toggle("active", i===idx));
  activeIdx = idx;
}
function pick(idx){
  const children = Array.from(suggestions.children);
  if (idx<0 || idx>=children.length) return;
  const text = children[idx].textContent || "";
  // parse "name — artist"
  const [name, artistRaw] = text.split(" — ");
  input.value = name || text;
  input.dataset.artist = artistRaw || "";
  // guarda el id si lo teníamos en memoria?
  // mejor volvemos a buscar en la lista rendered:
  const item = currentList[idx];
  input.dataset.spotifyId = item?.id || "";
  suggestions.innerHTML = "";
  suggestions.style.display = "none";
}

let currentList = [];
input.addEventListener("input", debounce(async ()=>{
  const q = input.value.trim();
  suggestions.innerHTML = "";
  suggestions.style.display = "none";
  input.dataset.spotifyId = "";
  input.dataset.artist = "";
  if (!q) return;

  const list = await fetchSuggestions(q);
  currentList = list || [];
  if (!currentList.length) return;
  renderList(currentList);
}, 140));

input.addEventListener("keydown", (e)=>{
  if (suggestions.style.display!=="block") return;
  const max = suggestions.children.length - 1;
  if (e.key==="ArrowDown"){ e.preventDefault(); setActive(Math.min(max, activeIdx+1)); }
  else if (e.key==="ArrowUp"){ e.preventDefault(); setActive(Math.max(0, activeIdx-1)); }
  else if (e.key==="Enter"){ if (activeIdx>=0){ e.preventDefault(); pick(activeIdx); } }
  else if (e.key==="Escape"){ suggestions.innerHTML=""; suggestions.style.display="none"; }
});

// ==== Enviar solicitud ====
sendBtn.addEventListener("click", async () => {
  const song = input.value.trim();
  const spotifyId = input.dataset.spotifyId || null;
  const artist = input.dataset.artist || "";
  if (!song) return;

  try {
    await addDoc(collection(db, "requests"), {
      song, artist, spotifyId,
      status: "pending",
      unitId: UNIT_ID,              // DJ actual
      timestamp: serverTimestamp()
    });
    status.textContent = "✅ Enviado con éxito. ¡Dale like a nuestro Instagram!";
    if (window._toast) window._toast("✅ ¡Solicitud enviada!");
    input.value = ""; input.dataset.spotifyId = ""; input.dataset.artist = "";
    suggestions.innerHTML = ""; suggestions.style.display="none";
  } catch (error) {
    status.textContent = "❌ Error al enviar, intenta de nuevo.";
    console.error(error);
  }
});

// Cierra la lista si haces click fuera
document.addEventListener("click",(e)=>{
  if (!suggestions.contains(e.target) && e.target!==input){
    suggestions.innerHTML=""; suggestions.style.display="none";
  }
});

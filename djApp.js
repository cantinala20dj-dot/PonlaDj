// Panel DJ (PonlaDj). Filtra por ?dj= (unitId). Password por DJ desde Firestore (fallback: Dj20cantina). Bloqueo en tiempo real.

import { BRAND, UNIT_ID } from "./branding.js";
import { initializeApp } from "https://www.gstatic.com/firebasejs/9.22.0/firebase-app.js";
import {
  getFirestore, collection, query, where, onSnapshot, updateDoc, doc, onSnapshot as onDocSnapshot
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

const loginBtn = document.getElementById("loginBtn");
const djPass   = document.getElementById("djPass");
const requestsList = document.getElementById("requests");
const blockNotice = document.getElementById("blockNotice");

let isBlocked = false;
let djPassword = "Dj20cantina"; // fallback global

// Lee en tiempo real el doc del DJ: djs/{djId} para bloqueo y contraseña
onDocSnapshot(doc(db, "djs", UNIT_ID), (snap) => {
  const d = snap.exists() ? snap.data() : {};
  isBlocked  = !!d.blocked;
  djPassword = (d.password && String(d.password).trim()) || "Dj20cantina";
  if (blockNotice) blockNotice.style.display = isBlocked ? "block" : "none";
  loginBtn.disabled = isBlocked;
  djPass.disabled   = isBlocked;
}, (err)=>{ console.error("DJ block/password read error", err); });

function tsToMillis(ts){
  if(!ts) return 0;
  if(typeof ts==="number") return ts;
  if(ts instanceof Date) return ts.getTime();
  if(typeof ts.toMillis==="function") return ts.toMillis();
  return 0;
}

loginBtn.addEventListener("click", async () => {
  if (isBlocked) return alert(`Panel bloqueado para el DJ: ${UNIT_ID}.`);

  const val = (djPass.value || "").trim();
  if (val !== djPassword) return alert("Contraseña incorrecta");

  const q = query(
    collection(db, "requests"),
    where("unitId", "==", UNIT_ID),
    where("status", "==", "pending")
  );

  onSnapshot(q, (snapshot) => {
    const groups = new Map();
    snapshot.forEach((docSnap) => {
      const d = docSnap.data();
      const name   = (d.song   || "").trim();
      const artist = (d.artist || "").trim();
      const keyBase =
        (d.spotifyId && String(d.spotifyId).trim()) ||
        (name && artist ? `${name}|||${artist}` : name) || "";
      const key = keyBase.toLowerCase();
      if (!key) return;

      if (!groups.has(key)) {
        groups.set(key, {
          docs: [],
          song: name,
          artist: artist,
          spotifyId: d.spotifyId || null,
          lastTs: 0
        });
      }
      const g = groups.get(key);
      g.docs.push(docSnap);
      g.lastTs = Math.max(g.lastTs, tsToMillis(d.timestamp));
    });

    const sorted = Array.from(groups.values()).sort((a,b)=>{
      const c = b.docs.length - a.docs.length;
      if (c !== 0) return c;
      return (b.lastTs || 0) - (a.lastTs || 0);
    });

    requestsList.innerHTML = "";
    if (sorted.length === 0) {
      const empty = document.createElement("li");
      empty.textContent = "No hay solicitudes pendientes.";
      requestsList.appendChild(empty);
      return;
    }

    sorted.forEach(g => {
      const count = g.docs.length;
      const li = document.createElement("li");
      const title = document.createElement("span");
      title.textContent = `${g.song} — ${g.artist || "Artista desconocido"}${g.spotifyId ? ` (ID: ${g.spotifyId})` : ""}`;

      if (count > 1) {
        const badge = document.createElement("span");
        badge.className = "badge"; badge.textContent = `🔥 x${count}`;
        li.appendChild(title); li.appendChild(badge);
      } else {
        li.appendChild(title);
      }

      const btnPlayed = document.createElement("button");
      btnPlayed.textContent = "Reproducida";
      btnPlayed.className = "btn"; btnPlayed.style.marginLeft = "10px";
      btnPlayed.onclick = async () => {
        await Promise.all(g.docs.map((d)=> updateDoc(doc(db, "requests", d.id), { status: "played" })));
      };

      const btnRejected = document.createElement("button");
      btnRejected.textContent = "Rechazada";
      btnRejected.className = "btn secondary"; btnRejected.style.marginLeft = "8px";
      btnRejected.onclick = async () => {
        await Promise.all(g.docs.map((d)=> updateDoc(doc(db, "requests", d.id), { status: "rejected" })));
      };

      li.appendChild(btnPlayed);
      li.appendChild(btnRejected);
      requestsList.appendChild(li);
    });
  });
});

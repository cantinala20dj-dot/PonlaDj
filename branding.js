// branding.js — fija DJ/UNIT desde ?dj= y pone logo + Instagram (init seguro)
export let UNIT_ID = "general";
export let DJ_DISPLAY_NAME = "";
export const BRAND = {
  name: "PonlaDj",
  logo: "/assets/logo.png",              // sube tu logo aquí; hay fallback a /logo.png
  instagramUrl: "https://instagram.com/ponladj"
};

import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/9.22.0/firebase-app.js";
import { getFirestore, doc, getDoc } from "https://www.gstatic.com/firebasejs/9.22.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyAJGgPddVWwKytKv8GlPvZ27vkqZfod-4U",
  authDomain: "dj-cantina-20.firebaseapp.com",
  projectId: "dj-cantina-20",
  storageBucket: "dj-cantina-20.firebasestorage.app",
  messagingSenderId: "777157429108",
  appId: "1:777157429108:web:de2efae209dcca67228e21"
};

// ⬇️ init seguro (no crashea si ya existe)
const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
const db  = getFirestore(app);

(function initBrand(){
  const p = new URLSearchParams(location.search);
  UNIT_ID = (p.get("dj") || "general").toLowerCase();
  const igOverride = p.get("ig");

  document.addEventListener("DOMContentLoaded", async ()=>{
    // Logo + fallback
    const logo = document.getElementById("logo");
    if (logo){
      logo.src = BRAND.logo;
      logo.onerror = ()=>{ logo.src = "/logo.png"; };   // si no existe /assets/logo.png
    }
    // Nombre de marca
    document.querySelectorAll("[data-brand-name]").forEach(el => el.textContent = BRAND.name);

    // Nombre del DJ e IG desde Firestore (djs/{UNIT_ID})
    let display = UNIT_ID;
    let ig = igOverride || BRAND.instagramUrl;

    try{
      if (UNIT_ID !== "general"){
        const snap = await getDoc(doc(db, "djs", UNIT_ID));
        if (snap.exists()){
          const d = snap.data();
          if (d.name) display = d.name;
          if (!igOverride && d.instagramUrl) ig = d.instagramUrl;
        }
      }
    }catch(e){ console.warn("DJ meta", e); }

    const tag = document.getElementById("unitTag") || document.getElementById("djName");
    if (tag) tag.textContent = display;
    document.querySelectorAll("a[data-ig]").forEach(a => a.href = ig);

    DJ_DISPLAY_NAME = display;
  });
})();

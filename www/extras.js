const TK = "CLAVETAVILY";
const Z0 = 0;
let adjunto = null;

function cargarArchivo(inpFile) {
  const f = inpFile.files[Z0];
  if (!f) return;
  const r = new FileReader();
  const bar = document.getElementById("adj");
  const txt = document.getElementById("adj-txt");
  if (f.type.startsWith("image/")) {
    r.onload = () => { adjunto = { tipo: "img", data: r.result, nombre: f.name }; bar.style.display = "flex"; txt.textContent = "🖼️ " + f.name; };
    r.readAsDataURL(f);
  } else {
    r.onload = () => { adjunto = { tipo: "txt", data: r.result.slice(Z0, 12000), nombre: f.name }; bar.style.display = "flex"; txt.textContent = "📄 " + f.name; };
    r.readAsText(f);
  }
}

function quitarAdj() {
  adjunto = null;
  document.getElementById("f-gal").value = "";
  document.getElementById("f-cam").value = "";
  document.getElementById("adj").style.display = "none";
}

function ejecutarAccionLocal(texto) {
  const low = texto.toLowerCase();
  if (!window.ControlTelefono) return null;
  const apps = {
    "youtube": "com.google.android.youtube", "whatsapp": "com.whatsapp", "spotify": "com.spotify.music",
    "chrome": "com.android.chrome", "camara": "com.sec.android.app.camera", "cámara": "com.sec.android.app.camera",
    "galeria": "com.sec.android.gallery3d", "galería": "com.sec.android.gallery3d", "ajustes": "com.android.settings"
  };
  if (low.startsWith("abre ") || low.startsWith("abrir ")) {
    for (const [nombre, pkg] of Object.entries(apps)) {
      if (low.includes(nombre)) return window.ControlTelefono.abrirApp(pkg) ? `Abriendo ${nombre}...` : `No encontré ${nombre}.`;
    }
  }
  const mAlarma = low.match(/alarma.*?(\d{1,2})[:\s](\d{2})/);
  if (mAlarma) { window.ControlTelefono.alarma(parseInt(mAlarma[1]), parseInt(mAlarma[2]), "Alarma IA"); return `Alarma a las ${mAlarma[1]}:${mAlarma[2]}.`; }
  if (low.startsWith("whatsapp ") || low.includes("mensaje de whatsapp")) {
    const msg = texto.replace(/^(manda|envia|envía)?\s*(un)?\s*whatsapp\s*(diciendo)?/i, "").trim();
    window.ControlTelefono.whatsapp(msg || "Hola");
    return "Abriendo WhatsApp.";
  }
  return null;
}

async function buscarEnRed(consulta) {
  if (TK && TK !== "CLAVETAVILY") {
    try {
      const res = await fetch("https://" + ["api", "tavily", "com"].join(".") + "/search", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ api_key: TK, query: consulta, search_depth: "basic", max_results: 4 })
      });
      if (res.ok) { const d = await res.json(); if (d.results?.length) return d.results.map(r => `${r.title}: ${r.content}`).join("\n"); }
    } catch (e) {}
  }
  try {
    const wUrl = `https://${["es", "wikipedia", "org"].join(".")}/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(consulta)}&format=json&origin=*&srlimit=3`;
    const wRes = await fetch(wUrl).then(r => r.json());
    if (wRes.query?.search?.length) return wRes.query.search.map(i => `${i.title}: ${i.snippet.replace(/<[^>]*>/g, "")}`).join("\n");
  } catch (e) {}
  return "";
}

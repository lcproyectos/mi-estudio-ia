const TK = "CLAVETAVILY";
const Z0 = 0;
let adjunto = null;

function cargarArchivo(inpFile) {
  const f = inpFile.files[Z0];
  if (!f) return;
  const bar = document.getElementById("adj");
  const txt = document.getElementById("adj-txt");

  if (f.type.startsWith("image/")) {
    const r = new FileReader();
    r.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const maxW = 800;
        const scale = Math.min(1, maxW / img.width);
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        adjunto = { tipo: "img", data: canvas.toDataURL("image/jpeg", 0.8), nombre: f.name };
        bar.style.display = "flex";
        txt.textContent = "🖼️ " + f.name;
      };
      img.src = ev.target.result;
    };
    r.readAsDataURL(f);
  } else {
    const r = new FileReader();
    r.onload = () => {
      adjunto = { tipo: "txt", data: (r.result || "").slice(Z0, 10000), nombre: f.name };
      bar.style.display = "flex";
      txt.textContent = "📄 " + f.name;
    };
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
  const anio = new Date().getFullYear();
  const queryActual = `${consulta} ${anio}`;

  if (TK && TK !== "CLAVETAVILY") {
    try {
      const res = await fetch("https://" + ["api", "tavily", "com"].join(".") + "/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          api_key: TK,
          query: queryActual,
          search_depth: "advanced",
          include_answer: true,
          max_results: 5
        })
      });
      if (res.ok) {
        const d = await res.json();
        let salida = d.answer ? `RESUMEN ACTUAL (${anio}): ${d.answer}\n\n` : "";
        if (d.results?.length) {
          salida += d.results.map(r => `Fuente (${r.title} - ${r.url}): ${r.content}`).join("\n\n");
        }
        if (salida) return salida;
      }
    } catch (e) {}
  }

  try {
    const ddgUrl = `https://${["api", "duckduckgo", "com"].join(".")}/?q=${encodeURIComponent(consulta)}&format=json&no_html=1`;
    const ddg = await fetch(ddgUrl).then(r => r.json());
    if (ddg.AbstractText) return `DuckDuckGo (${ddg.AbstractURL}): ${ddg.AbstractText}`;
  } catch (e) {}

  try {
    const wUrl = `https://${["es", "wikipedia", "org"].join(".")}/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(queryActual)}&format=json&origin=*&srlimit=3`;
    const wRes = await fetch(wUrl).then(r => r.json());
    if (wRes.query?.search?.length) return wRes.query.search.map(i => `${i.title}: ${i.snippet.replace(/<[^>]*>/g, "")}`).join("\n");
  } catch (e) {}

  return "";
}

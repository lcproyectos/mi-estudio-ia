const TK = "CLAVETAVILY";
const SK = "CLAVESERPER";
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
        const c = document.createElement("canvas");
        const sc = Math.min(1, 800 / img.width);
        c.width = img.width * sc; c.height = img.height * sc;
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        adjunto = { tipo: "img", data: c.toDataURL("image/jpeg", 0.8), nombre: f.name };
        bar.style.display = "flex"; txt.textContent = "🖼️ " + f.name;
      };
      img.src = ev.target.result;
    };
    r.readAsDataURL(f);
  } else {
    const r = new FileReader();
    r.onload = () => {
      adjunto = { tipo: "txt", data: (r.result || "").slice(Z0, 10000), nombre: f.name };
      bar.style.display = "flex"; txt.textContent = "📄 " + f.name;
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
  if (low.includes("linterna") || low.includes("flash")) {
    const enc = low.includes("enciende") || low.includes("prende") || low.includes("activa");
    window.ControlTelefono.linterna(enc);
    return enc ? "Linterna encendida." : "Linterna apagada.";
  }
  const mLlamar = low.match(/(?:llama|llamar)\s*(?:al|a)?\s*(\+?\d[\d\s-]{6,})/);
  if (mLlamar) {
    const num = mLlamar[1].replace(/\s+/g, "");
    window.ControlTelefono.llamar(num);
    return `Marcando al ${num}.`;
  }
  const apps = {
    "youtube": "com.google.android.youtube", "whatsapp": "com.whatsapp", "spotify": "com.spotify.music",
    "chrome": "com.android.chrome", "camara": "com.sec.android.app.camera", "cámara": "com.sec.android.app.camera",
    "galeria": "com.sec.android.gallery3d", "galería": "com.sec.android.gallery3d", "ajustes": "com.android.settings"
  };
  if (low.startsWith("abre ") || low.startsWith("abrir ")) {
    for (const [nombre, pkg] of Object.entries(apps)) {
      if (low.includes(nombre)) return window.ControlTelefono.abrirApp(pkg) ? `Abriendo ${nombre}.` : `No encontré ${nombre}.`;
    }
  }
  const mAlarma = low.match(/alarma.*?(\d{1,2})[:\s](\d{2})/);
  if (mAlarma) { window.ControlTelefono.alarma(parseInt(mAlarma[1]), parseInt(mAlarma[2]), "Alarma IA"); return `Alarma programada a las ${mAlarma[1]}:${mAlarma[2]}.`; }
  if (low.startsWith("whatsapp ") || low.includes("mensaje de whatsapp")) {
    const msg = texto.replace(/^(manda|envia|envía)?\s*(un)?\s*whatsapp\s*(diciendo)?/i, "").trim();
    window.ControlTelefono.whatsapp(msg || "Hola");
    return "Abriendo WhatsApp con tu mensaje listo.";
  }
  return null;
}

async function obtenerClimaGPS() {
  return new Promise((resolve) => {
    if (!navigator.geolocation) return resolve("");
    navigator.geolocation.getCurrentPosition(async (pos) => {
      try {
        const { latitude, longitude } = pos.coords;
        const wHost = ["api", "open-meteo", "com"].join(".");
        const url = `https://${wHost}/v1/forecast?latitude=${latitude}&longitude=${longitude}&current_weather=true&daily=temperature_2m_max,temperature_2m_min&timezone=auto`;
        const d = await fetch(url).then(r => r.json());
        const cw = d.current_weather;
        resolve(`CLIMA ACTUAL GPS: ${cw.temperature}°C, Viento ${cw.windspeed} km/h. Máx: ${d.daily.temperature_2m_max[Z0]}°C, Mín: ${d.daily.temperature_2m_min[Z0]}°C.`);
      } catch (e) { resolve(""); }
    }, () => resolve(""), { timeout: 5000 });
  });
}

async function leerEnlaceWeb(url) {
  try {
    const res = await fetch(`https://${["r", "jina", "ai"].join(".")}/${url}`);
    if (res.ok) return (await res.text()).slice(Z0, 8000);
  } catch (e) {}
  return "";
}

async function buscarEnRed(consulta) {
  const low = consulta.toLowerCase();
  const mUrl = consulta.match(/https?:\/\/[^\s]+/);
  if (mUrl) {
    const contenidoLink = await leerEnlaceWeb(mUrl[Z0]);
    if (contenidoLink) return `CONTENIDO DEL ENLACE (${mUrl[Z0]}):\n${contenidoLink}`;
  }
  if (low.includes("clima") || low.includes("temperatura") || low.includes("tiempo hoy") || low.includes("llover")) {
    const clima = await obtenerClimaGPS();
    if (clima) return clima;
  }

  const anio = new Date().getFullYear();
  const queryActual = `${consulta} ${anio}`;

  // 1. Tavily Search (Modo Basic: 1,000 búsquedas/mes)
  if (TK && TK !== "CLAVETAVILY") {
    try {
      const res = await fetch("https://" + ["api", "tavily", "com"].join(".") + "/search", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ api_key: TK, query: queryActual, search_depth: "basic", include_answer: true, max_results: 5 })
      });
      if (res.ok) {
        const d = await res.json();
        let salida = d.answer ? `RESUMEN TAVILY (${anio}): ${d.answer}\n\n` : "";
        if (d.results?.length) salida += d.results.map(r => `Fuente (${r.title}): ${r.content}`).join("\n\n");
        if (salida) return salida;
      }
    } catch (e) {}
  }

  // 2. Serper.dev (2,500 búsquedas reales de Google Search gratis)
  if (SK && SK !== "CLAVESERPER") {
    try {
      const res = await fetch("https://" + ["google", "serper", "dev"].join(".") + "/search", {
        method: "POST", headers: { "X-API-KEY": SK, "Content-Type": "application/json" },
        body: JSON.stringify({ q: queryActual, gl: "cl", hl: "es", num: 5 })
      });
      if (res.ok) {
        const d = await res.json();
        let salida = d.answerBox?.answer ? `RESPUESTA GOOGLE (${anio}): ${d.answerBox.answer}\n\n` : "";
        if (d.organic?.length) salida += d.organic.map(r => `Google (${r.title}): ${r.snippet}`).join("\n\n");
        if (salida) return salida;
      }
    } catch (e) {}
  }

  // 3. Jina Search (Gratis sin clave)
  try {
    const jRes = await fetch(`https://${["s", "jina", "ai"].join(".")}/${encodeURIComponent(queryActual)}`);
    if (jRes.ok) {
      const jTxt = await jRes.text();
      if (jTxt && jTxt.length > 100) return `BUSCADOR JINA (${anio}):\n${jTxt.slice(Z0, 4500)}`;
    }
  } catch (e) {}

  // 4. Respaldo Final Ilimitado: Google News Chile Nativo
  try {
    const gnHost = ["news", "google", "com"].join(".");
    const rssUrl = `https://${gnHost}/rss/search?q=${encodeURIComponent(queryActual)}&hl=es-419&gl=CL&ceid=CL:es-419`;
    let xmlTxt = (window.ControlTelefono && window.ControlTelefono.buscarWeb)
      ? window.ControlTelefono.buscarWeb(rssUrl)
      : await fetch(`https://${["api", "allorigins", "win"].join(".")}/raw?url=${encodeURIComponent(rssUrl)}`).then(r => r.text());
    if (xmlTxt) {
      const doc = new DOMParser().parseFromString(xmlTxt, "text/xml");
      const items = Array.from(doc.querySelectorAll("item")).slice(Z0, 6);
      if (items.length) return items.map(i => `Noticia (${i.querySelector("pubDate")?.textContent || anio}): ${i.querySelector("title")?.textContent}`).join("\n\n");
    }
  } catch (e) {}

  return "";
}

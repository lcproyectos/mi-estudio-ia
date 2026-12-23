const GK = "CLAVEGROQ";
const OK = "CLAVEOR";
const Z = 0;

const chat = document.getElementById("chat");
const inp = document.getElementById("t");
const btn = document.getElementById("s");
const mic = document.getElementById("mic");
const cara = document.getElementById("cara");
const est = document.getElementById("est");
const selIA = document.getElementById("ia");

let caraOn = true;
let modeloGroqCache = "";
let audioVoz = null;
let h = JSON.parse(localStorage.getItem("h") || "[]");
selIA.value = localStorage.getItem("ia") || "auto";
selIA.onchange = () => localStorage.setItem("ia", selIA.value);

function setExp(clase, texto) {
  cara.className = clase;
  est.textContent = texto;
}

async function leerParrafo(texto) {
  if (audioVoz) { audioVoz.pause(); audioVoz = null; }
  const limpio = texto.replace(/[*#_`]/g, "").slice(0, 500);
  setExp("hablando", "Hablando...");

  try {
    const base = "https://" + ["api", "groq", "com"].join(".") + "/openai/v1";
    const res = await fetch(base + "/audio/speech", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": "Bearer " + GK },
      body: JSON.stringify({ model: "playai-tts", voice: "Celeste-PlayAI", input: limpio, response_format: "wav" })
    });
    if (res.ok) {
      const blob = await res.blob();
      audioVoz = new Audio(URL.createObjectURL(blob));
      audioVoz.onended = () => setExp("", "Listo");
      audioVoz.onerror = () => setExp("", "Listo");
      await audioVoz.play();
      return;
    }
  } catch (e) {}

  try {
    const host = ["translate", "google", "com"].join(".");
    const urlTts = "https://" + host + "/translate_tts?ie=UTF-8&tl=es&client=tw-ob&q=" + encodeURIComponent(limpio.slice(0, 180));
    const res = await fetch(urlTts);
    const blob = await res.blob();
    audioVoz = new Audio(URL.createObjectURL(blob));
    audioVoz.onended = () => setExp("", "Listo");
    await audioVoz.play();
  } catch (e) {
    setExp("", "Sin audio");
  }
}

function pintar() {
  chat.innerHTML = "";
  h.forEach(m => {
    const d = document.createElement("div");
    d.className = "msg " + m.r;

    const p = document.createElement("div");
    p.textContent = m.t;
    d.appendChild(p);

    if (m.r === "b") {
      const bVoz = document.createElement("button");
      bVoz.textContent = "🔊 Escuchar";
      bVoz.style.cssText = "margin-top:8px;background:#0f172a;color:#38bdf8;border:1px solid #334155;padding:4px 10px;border-radius:6px;font-size:0.78rem;font-weight:bold;";
      bVoz.onclick = () => leerParrafo(m.t);
      d.appendChild(bVoz);
    }

    chat.appendChild(d);
  });
  chat.scrollTop = chat.scrollHeight;
}

async function escuchar() {
  if (audioVoz) { audioVoz.pause(); audioVoz = null; }
  const SRN = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.SpeechRecognition;
  if (SRN) {
    try {
      await SRN.requestPermissions();
      setExp("escuchando", "Escuchando tu voz...");
      const res = await SRN.start({ language: "es-CL", maxResults: 1, partialResults: false, popup: false });
      setExp("", "Listo");
      if (res && res.matches && res.matches[Z]) {
        inp.value = res.matches[Z];
        enviar();
      }
    } catch (e) {
      setExp("", "Toca 🎙️ para hablar");
    }
  }
}

async function pedirGroq(mensajes) {
  const base = "https://" + ["api", "groq", "com"].join(".") + "/openai/v1";
  if (!modeloGroqCache) {
    const mRes = await fetch(base + "/models", { headers: { "Authorization": "Bearer " + GK } });
    const mData = await mRes.json();
    const activos = (mData.data || []).map(x => x.id).filter(id => !id.includes("whisper") && !id.includes("guard") && !id.includes("tts"));
    modeloGroqCache = activos.find(id => id.includes("70b") || id.includes("llama") || id.includes("qwen")) || activos[Z];
  }
  if (!modeloGroqCache) throw new Error("Sin modelos activos en Groq");

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 9000);
  const res = await fetch(base + "/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", "Authorization": "Bearer " + GK },
    body: JSON.stringify({ model: modeloGroqCache, messages: mensajes }),
    signal: ctrl.signal
  });
  clearTimeout(timer);
  const data = await res.json();
  if (!res.ok) { modeloGroqCache = ""; throw new Error(data.error?.message || "Error Groq"); }
  return data.choices[Z].message.content;
}

async function pedirOpenRouter(mensajes) {
  const base = "https://" + ["openrouter", "ai"].join(".") + "/api/v1";
  const res = await fetch(base + "/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", "Authorization": "Bearer " + OK },
    body: JSON.stringify({ model: "openrouter/free", messages: mensajes })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error?.message || "Error OpenRouter");
  return data.choices[Z].message.content;
}

async function enviar() {
  const txt = inp.value.trim();
  if (!txt) return;
  if (audioVoz) { audioVoz.pause(); audioVoz = null; }
  h.push({ r: "u", t: txt });
  inp.value = "";
  pintar();
  btn.disabled = true;
  setExp("pensando", "Pensando...");

  const historial = [{ role: "system", content: "Eres un asistente IA personal directo, amigable y útil. Responde siempre en español." }];
  h.slice(-8).forEach(x => historial.push({ role: x.r === "u" ? "user" : "assistant", content: x.t }));

  const modo = selIA.value;
  try {
    let resp = null;
    if (modo === "groq") {
      resp = await pedirGroq(historial);
    } else if (modo === "or") {
      resp = await pedirOpenRouter(historial);
    } else {
      try { resp = await pedirGroq(historial); } catch (e1) { resp = await pedirOpenRouter(historial); }
    }
    h.push({ r: "b", t: resp });
  } catch (e) {
    h.push({ r: "b", t: "⚠️ " + e.message });
  }

  setExp("", "Listo");
  btn.disabled = false;
  localStorage.setItem("h", JSON.stringify(h.slice(-20)));
  pintar();
}

document.getElementById("b-cara").onclick = function() {
  caraOn = !caraOn;
  this.classList.toggle("on", caraOn);
  cara.style.display = caraOn ? "flex" : "none";
};
document.getElementById("b-voz").onclick = function() {
  if (audioVoz) { audioVoz.pause(); audioVoz = null; }
  setExp("", "Silenciado");
};
document.getElementById("b-del").onclick = () => {
  if (audioVoz) audioVoz.pause();
  localStorage.clear();
  location.reload();
};

mic.onclick = escuchar;
btn.onclick = enviar;
inp.onkeypress = e => { if (e.key === "Enter") enviar(); };
pintar();

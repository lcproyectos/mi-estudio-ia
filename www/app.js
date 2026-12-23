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
let vozOn = true;
let h = JSON.parse(localStorage.getItem("h") || "[]");
selIA.value = localStorage.getItem("ia") || "auto";
selIA.onchange = () => localStorage.setItem("ia", selIA.value);

function setExp(clase, texto) {
  cara.className = clase;
  est.textContent = texto;
}

function pintar() {
  chat.innerHTML = "";
  h.forEach(m => {
    const d = document.createElement("div");
    d.className = "msg " + m.r;
    d.textContent = m.t;
    chat.appendChild(d);
  });
  chat.scrollTop = chat.scrollHeight;
}

function hablar(txt) {
  if (!vozOn || !window.speechSynthesis) {
    if (caraOn) setTimeout(escuchar, 500);
    return;
  }
  window.speechSynthesis.cancel();
  const limpio = txt.replace(/[*#_`]/g, "");
  const u = new SpeechSynthesisUtterance(limpio);
  const voces = window.speechSynthesis.getVoices();
  const vozEs = voces.find(v => v.lang.includes("es"));
  if (vozEs) u.voice = vozEs;
  u.lang = "es-ES";
  u.rate = 1.05;

  setExp("hablando", "Hablando...");
  u.onend = () => {
    setExp("", "Listo para escucharte");
    if (caraOn) setTimeout(escuchar, 500);
  };
  u.onerror = () => {
    setExp("", "Listo para escucharte");
    if (caraOn) setTimeout(escuchar, 500);
  };
  window.speechSynthesis.speak(u);
}

async function escuchar() {
  if (window.speechSynthesis) window.speechSynthesis.cancel();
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
      return;
    } catch (e) {
      setExp("", "Toca 🎙️ para hablar");
      return;
    }
  }
}

async function pedirGroq(mensajes) {
  const base = "https://" + ["api", "groq", "com"].join(".") + "/openai/v1";
  const mRes = await fetch(base + "/models", { headers: { "Authorization": "Bearer " + GK } });
  const mData = await mRes.json();
  const activos = (mData.data || []).map(x => x.id).filter(id => !id.includes("whisper") && !id.includes("guard") && !id.includes("tts"));
  const elegido = activos.find(id => id.includes("70b") || id.includes("llama") || id.includes("qwen")) || activos[Z];
  if (!elegido) throw new Error("Sin modelos activos en Groq");

  const res = await fetch(base + "/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", "Authorization": "Bearer " + GK },
    body: JSON.stringify({ model: elegido, messages: mensajes })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error?.message || "Error Groq");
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
  // Desbloquea el audio de Android en el primer toque
  if (window.speechSynthesis && window.speechSynthesis.getVoices().length === Z) {
    window.speechSynthesis.getVoices();
  }
  h.push({ r: "u", t: txt });
  inp.value = "";
  pintar();
  btn.disabled = true;
  setExp("pensando", "Pensando...");

  const historial = [{ role: "system", content: "Eres un asistente de voz tipo Alexa llamado Jarvis. Responde en español de forma breve, natural y directa." }];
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
    hablar(resp);
  } catch (e) {
    h.push({ r: "b", t: "⚠️ " + e.message });
    setExp("", "Error");
  }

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
  vozOn = !vozOn;
  this.classList.toggle("on", vozOn);
  if (!vozOn && window.speechSynthesis) window.speechSynthesis.cancel();
};
document.getElementById("b-del").onclick = () => {
  if (window.speechSynthesis) window.speechSynthesis.cancel();
  localStorage.clear();
  location.reload();
};

mic.onclick = escuchar;
btn.onclick = enviar;
inp.onkeypress = e => { if (e.key === "Enter") enviar(); };
pintar();


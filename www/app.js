const GK = "CLAVEGROQ";
const OK = "CLAVEOR";
const Z = 0;

const chat = document.getElementById("chat");
const inp = document.getElementById("t");
const btn = document.getElementById("s");
const mic = document.getElementById("mic");
const cara = document.getElementById("cara");
const est = document.getElementById("est");

let caraOn = true;
let vozOn = true;
let audioActual = null;
let h = JSON.parse(localStorage.getItem("h") || "[]");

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
  if (!vozOn) return;
  if (audioActual) { audioActual.pause(); audioActual = null; }
  const limpio = txt.replace(/[*#_`]/g, "").slice(0, 195);
  const host = ["translate", "google", "com"].join(".");
  const url = "https://" + host + "/translate_tts?ie=UTF-8&tl=es&client=tw-ob&q=" + encodeURIComponent(limpio);
  audioActual = new Audio(url);
  setExp("hablando", "Hablando...");
  audioActual.onended = () => {
    setExp("", "Listo para escucharte");
    if (caraOn) setTimeout(escuchar, 400);
  };
  audioActual.onerror = () => {
    setExp("", "Listo para escucharte");
    if (caraOn) setTimeout(escuchar, 400);
  };
  audioActual.play().catch(() => setExp("", "Listo"));
}

async function escuchar() {
  if (audioActual) { audioActual.pause(); audioActual = null; }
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
  alert("Micrófono activo al compilar en Android");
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
  if (audioActual) { audioActual.pause(); audioActual = null; }
  h.push({ r: "u", t: txt });
  inp.value = "";
  pintar();
  btn.disabled = true;
  setExp("pensando", "Pensando...");

  const historial = [{ role: "system", content: "Eres un asistente de voz tipo Alexa llamado Jarvis. Responde en español de forma breve, natural y directa." }];
  h.slice(-8).forEach(x => historial.push({ role: x.r === "u" ? "user" : "assistant", content: x.t }));

  try {
    let resp = null;
    try {
      resp = await pedirGroq(historial);
    } catch (e1) {
      resp = await pedirOpenRouter(historial);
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
  if (!vozOn && audioActual) { audioActual.pause(); audioActual = null; }
};
document.getElementById("b-del").onclick = () => {
  if (audioActual) audioActual.pause();
  localStorage.clear();
  location.reload();
};

mic.onclick = escuchar;
btn.onclick = enviar;
inp.onkeypress = e => { if (e.key === "Enter") enviar(); };
pintar();


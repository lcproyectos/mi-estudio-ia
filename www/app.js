const GK = "CLAVEGROQ";
const OK = "CLAVEOR";
const Z = 0;

const chat = document.getElementById("chat"), inp = document.getElementById("t"), btn = document.getElementById("s");
const cara = document.getElementById("cara"), est = document.getElementById("est"), selIA = document.getElementById("ia");
let caraOn = true, webOn = true, emocionActual = "", modGroq = "";
let h = JSON.parse(localStorage.getItem("h") || "[]");
selIA.value = localStorage.getItem("ia") || "auto";
selIA.onchange = () => localStorage.setItem("ia", selIA.value);

document.getElementById("b-web").classList.toggle("on", webOn);

function setExp(clase, texto) { cara.className = clase; est.textContent = texto; }
window.finDeVoz = () => setExp(emocionActual, "Listo");

function leerParrafo(texto) {
  const limpio = texto.replace(/\p{Extended_Pictographic}/gu, "").replace(/[\uFE0F\u200D*#_`~]/g, "").replace(/https?:\/\/\S+/g, "").trim();
  if (window.VozNativa) { setExp((emocionActual + " hablando").trim(), "Hablando..."); window.VozNativa.hablar(limpio); }
}

function pintar() {
  chat.innerHTML = "";
  h.forEach(m => {
    const d = document.createElement("div"); d.className = "msg " + m.r;
    if (m.img) { const im = document.createElement("img"); im.src = m.img; d.appendChild(im); }
    const p = document.createElement("div"); p.textContent = m.t; d.appendChild(p);
    if (m.r === "b") {
      const bVoz = document.createElement("button"); bVoz.textContent = "🔊 Escuchar";
      bVoz.style.cssText = "margin-top:8px;background:#0f172a;color:#38bdf8;border:1px solid #334155;padding:4px 10px;border-radius:6px;font-size:0.78rem;font-weight:bold;";
      bVoz.onclick = () => leerParrafo(m.t); d.appendChild(bVoz);
    }
    chat.appendChild(d);
  });
  chat.scrollTop = chat.scrollHeight;
}

async function escuchar() {
  if (window.VozNativa) window.VozNativa.callar();
  const SRN = window.Capacitor?.Plugins?.SpeechRecognition;
  if (!SRN) return;
  try {
    await SRN.requestPermissions(); setExp("escuchando", "Escuchando...");
    const res = await SRN.start({ language: "es-CL", maxResults: 1, partialResults: false, popup: false });
    setExp("", "Listo");
    if (res?.matches?.[Z]) { inp.value = res.matches[Z]; enviar(); }
  } catch (e) { setExp("", "Toca 🎙️"); }
}

async function pedirGroq(mensajes, esVision) {
  const base = "https://" + ["api", "groq", "com"].join(".") + "/openai/v1";
  const mData = await fetch(base + "/models", { headers: { "Authorization": "Bearer " + GK } }).then(r => r.json());
  const activos = (mData.data || []).map(x => x.id).filter(id => !id.includes("whisper") && !id.includes("guard") && !id.includes("tts"));
  
  let modelo = esVision
    ? activos.find(id => id.includes("vision") || id.includes("vl") || id.includes("scout") || id.includes("maverick"))
    : (modGroq || activos.find(id => id.includes("70b") || id.includes("llama") || id.includes("qwen")) || activos[Z]);

  if (!modelo) throw new Error("Groq sin modelo compatible");
  if (!esVision) modGroq = modelo;

  const res = await fetch(base + "/chat/completions", {
    method: "POST", headers: { "Content-Type": "application/json", "Authorization": "Bearer " + GK },
    body: JSON.stringify({ model: modelo, messages: mensajes })
  });
  const data = await res.json();
  if (!res.ok) { if (!esVision) modGroq = ""; throw new Error(data.error?.message || "Error Groq"); }
  return data.choices[Z].message.content;
}

async function pedirOpenRouter(mensajes) {
  const base = "https://" + ["openrouter", "ai"].join(".") + "/api/v1";
  const res = await fetch(base + "/chat/completions", {
    method: "POST", headers: { "Content-Type": "application/json", "Authorization": "Bearer " + OK },
    body: JSON.stringify({ model: "openrouter/free", messages: mensajes })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error?.message || "Error OpenRouter");
  return data.choices[Z].message.content;
}

async function enviar() {
  const txt = inp.value.trim(); if (!txt && !adjunto) return;
  if (window.VozNativa) window.VozNativa.callar();
  const adjActual = adjunto;
  h.push({ r: "u", t: (adjActual?.tipo === "txt" ? `[📄 ${adjActual.nombre}] ` : "") + txt, img: adjActual?.tipo === "img" ? adjActual.data : null });
  inp.value = ""; quitarAdj(); pintar();

  if (!adjActual && txt) {
    const accion = ejecutarAccionLocal(txt);
    if (accion) { emocionActual = "alegre"; h.push({ r: "b", t: accion }); localStorage.setItem("h", JSON.stringify(h.slice(-20))); pintar(); leerParrafo(accion); return; }
  }

  btn.disabled = true; setExp("pensando", "Buscando y pensando...");
  let contextoWeb = (webOn && txt) ? await buscarEnRed(txt) : "";
  const hoy = new Date().toLocaleDateString("es-CL");
  const regla = "Inicia tu respuesta con una etiqueta: [ALEGRE], [SORPRESA], [SERIO] o [PENSANDO]. No uses emojis.";
  const sys = contextoWeb
    ? `${regla} Fecha actual: ${hoy}. Responde en español usando PRIORITARIAMENTE los datos recientes encontrados en internet abajo y cita las fuentes:\n${contextoWeb}`
    : `${regla} Eres un asistente IA amigable. Fecha actual: ${hoy}. Responde en español.`;

  const historial = [{ role: "system", content: sys }];
  h.filter(x => !x.img).slice(-6, -1).forEach(x => historial.push({ role: x.r === "u" ? "user" : "assistant", content: x.t }));
  const esVision = adjActual?.tipo === "img";
  historial.push(esVision ? { role: "user", content: [{ type: "text", text: txt || "Describe esta imagen" }, { type: "image_url", image_url: { url: adjActual.data } }] } : { role: "user", content: adjActual ? `${txt}\n\n[${adjActual.nombre}]:\n${adjActual.data}` : txt });

  try {
    let resp = (selIA.value === "or")
      ? await pedirOpenRouter(historial)
      : await pedirGroq(historial, esVision).catch(() => pedirOpenRouter(historial));

    emocionActual = resp.includes("[ALEGRE]") ? "alegre" : resp.includes("[SORPRESA]") ? "sorpresa" : resp.includes("[SERIO]") ? "serio" : resp.includes("[PENSANDO]") ? "pensando" : "";
    const textoLimpio = resp.replace("[ALEGRE]", "").replace("[SORPRESA]", "").replace("[SERIO]", "").replace("[PENSANDO]", "").trim();
    h.push({ r: "b", t: textoLimpio }); setExp(emocionActual, "Listo");
  } catch (e) { emocionActual = "serio"; h.push({ r: "b", t: "⚠️ " + e.message }); setExp("serio", "Error"); }

  btn.disabled = false; localStorage.setItem("h", JSON.stringify(h.slice(-20))); pintar();
}

document.getElementById("b-web").onclick = function() { webOn = !webOn; this.classList.toggle("on", webOn); setExp("", webOn ? "Web Activa" : "Chat Normal"); };
document.getElementById("b-cara").onclick = function() { caraOn = !caraOn; this.classList.toggle("on", caraOn); cara.style.display = caraOn ? "flex" : "none"; };
document.getElementById("b-voz").onclick = () => { if (window.VozNativa) window.VozNativa.callar(); setExp(emocionActual, "Silenciado"); };
document.getElementById("b-del").onclick = () => { if (window.VozNativa) window.VozNativa.callar(); localStorage.clear(); location.reload(); };
document.getElementById("b-gal").onclick = () => document.getElementById("f-gal").click();
document.getElementById("b-cam").onclick = () => document.getElementById("f-cam").click();
document.getElementById("f-gal").onchange = function() { cargarArchivo(this); };
document.getElementById("f-cam").onchange = function() { cargarArchivo(this); };
document.getElementById("adj-x").onclick = quitarAdj;
document.getElementById("mic").onclick = escuchar;
btn.onclick = enviar; inp.onkeypress = e => { if (e.key === "Enter") enviar(); };
pintar();

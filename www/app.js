const GK = "CLAVEGROQ";
const OK = "CLAVEOR";
const GEMK = "CLAVEGEMINI";
const Z = 0;

const chat = document.getElementById("chat"), inp = document.getElementById("t"), btn = document.getElementById("s");
const cara = document.getElementById("cara"), est = document.getElementById("est"), selIA = document.getElementById("ia");
let caraOn = true, webOn = true, autoVoz = true, emocionActual = "", modGroq = "";

let sesiones = JSON.parse(localStorage.getItem("sesiones") || "[]");
let chatId = localStorage.getItem("chatId") || "";
let memoria = localStorage.getItem("memoria") || "";
document.getElementById("mem-txt").value = memoria;

if (!sesiones.length) {
  chatId = "c_" + Date.now();
  sesiones.push({ id: chatId, titulo: "Chat Principal", msgs: [] });
} else if (!sesiones.find(s => s.id === chatId)) {
  chatId = sesiones[Z].id;
}

function chatActual() { return sesiones.find(s => s.id === chatId); }
function guardarTodo() {
  localStorage.setItem("sesiones", JSON.stringify(sesiones.slice(-15)));
  localStorage.setItem("chatId", chatId);
}

selIA.value = localStorage.getItem("ia") || "auto";
selIA.onchange = () => localStorage.setItem("ia", selIA.value);

function setExp(clase, texto) { cara.className = clase; est.textContent = texto; }

window.finDeVoz = () => {
  setExp(emocionActual, "Listo");
  if (autoVoz) setTimeout(escuchar, 450);
};

function leerParrafo(texto) {
  const limpio = texto.replace(/\p{Extended_Pictographic}/gu, "").replace(/[\uFE0F\u200D*#_`~]/g, "").replace(/https?:\/\/\S+/g, "").trim();
  if (window.VozNativa && limpio) {
    setExp((emocionActual + " hablando").trim(), "Hablando...");
    window.VozNativa.hablar(limpio);
  }
}

function pintarChatsLateral() {
  const lista = document.getElementById("lista-chats");
  lista.innerHTML = "";
  sesiones.forEach(s => {
    const item = document.createElement("div");
    item.className = "chat-item" + (s.id === chatId ? " act" : "");
    const sp = document.createElement("span");
    sp.textContent = s.titulo;
    sp.style.flex = "1";
    sp.onclick = () => { chatId = s.id; guardarTodo(); pintar(); pintarChatsLateral(); document.getElementById("drawer").style.display = "none"; };
    const del = document.createElement("button");
    del.textContent = "🗑️";
    del.className = "btn";
    del.onclick = (e) => {
      e.stopPropagation();
      sesiones = sesiones.filter(x => x.id !== s.id);
      if (!sesiones.length) sesiones.push({ id: "c_" + Date.now(), titulo: "Nuevo Chat", msgs: [] });
      chatId = sesiones[Z].id;
      guardarTodo(); pintar(); pintarChatsLateral();
    };
    item.appendChild(sp); item.appendChild(del); lista.appendChild(item);
  });
}

function pintar() {
  chat.innerHTML = "";
  const h = chatActual().msgs;
  h.forEach(m => {
    const d = document.createElement("div"); d.className = "msg " + m.r;
    if (m.img) { const im = document.createElement("img"); im.src = m.img; d.appendChild(im); }

    const p = document.createElement("div");
    if (m.r === "b" && window.marked) {
      p.innerHTML = marked.parse(m.t);
      p.querySelectorAll("pre").forEach(pre => {
        const bCop = document.createElement("button");
        bCop.className = "copy-btn"; bCop.textContent = "📋 Copiar código";
        bCop.onclick = () => { navigator.clipboard.writeText(pre.innerText.replace("📋 Copiar código", "").trim()); bCop.textContent = "✅ Copiado"; };
        pre.prepend(bCop);
      });
    } else {
      p.textContent = m.t;
    }
    d.appendChild(p);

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
    if (res?.matches?.[Z]) {
      const dicho = res.matches[Z];
      if (dicho.toLowerCase() === "silencio" || dicho.toLowerCase() === "detente") {
        autoVoz = false;
        document.getElementById("b-auto").classList.remove("on");
        setExp("", "Voz continua pausada");
        return;
      }
      inp.value = dicho;
      enviar();
    }
  } catch (e) { setExp("", "Toca 🎙️"); }
}

async function pedirGemini(sys, historial, txt, adjActual) {
  if (!GEMK || GEMK.includes("CLAVE")) throw new Error("Sin clave Gemini (" + GEMK.slice(0, 5) + ")");
  const esAQ = GEMK.startsWith("AQ.");
  const gHost = esAQ ? ["aiplatform", "googleapis", "com"].join(".") : ["generativelanguage", "googleapis", "com"].join(".");
  const gPath = esAQ ? "/v1/publishers/google/models/gemini-2.5-flash:generateContent" : "/v1beta/models/gemini-2.5-flash:generateContent";
  const url = `https://${gHost}${gPath}?key=${GEMK}`;
  
  let parts = [{ text: `${sys}\n\nHistorial reciente:\n${historial.slice(1).map(m => m.role + ": " + (typeof m.content === "string" ? m.content : txt)).join("\n")}\n\nUsuario: ${txt}` }];
  if (adjActual?.tipo === "img") {
    const b64 = adjActual.data.split(",")[1];
    parts.push({ inline_data: { mime_type: "image/jpeg", data: b64 } });
  } else if (adjActual?.tipo === "txt") {
    parts[Z].text += `\n\n[Archivo ${adjActual.nombre}]:\n${adjActual.data}`;
  }

  const res = await fetch(url, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ contents: [{ parts: parts }] })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error?.message || "Error Gemini");
  return data.candidates[Z].content.parts[Z].text;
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
  const ses = chatActual();
  if (ses.msgs.length === Z && txt) ses.titulo = txt.slice(Z, 26);

  ses.msgs.push({ r: "u", t: (adjActual?.tipo === "txt" ? `[📄 ${adjActual.nombre}] ` : "") + txt, img: adjActual?.tipo === "img" ? adjActual.data : null });
  inp.value = ""; quitarAdj(); pintar();

  if (!adjActual && txt) {
    const accion = ejecutarAccionLocal(txt);
    if (accion) {
      emocionActual = "alegre"; ses.msgs.push({ r: "b", t: accion });
      guardarTodo(); pintar();
      if (autoVoz) leerParrafo(accion);
      return;
    }
  }

  btn.disabled = true; setExp("pensando", "Buscando y pensando...");
  let contextoWeb = (webOn && txt) ? await buscarEnRed(txt) : "";
  if (webOn && txt && !contextoWeb && !adjActual) {
    emocionActual = "serio";
    ses.msgs.push({ r: "b", t: "⚠️ El buscador web no devolvió resultados (verifica tu conexión)." });
    setExp("serio", "Sin resultados web");
    btn.disabled = false; guardarTodo(); pintar();
    return;
  }

  const hoy = new Date().toLocaleDateString("es-CL");
  const regla = "Inicia tu respuesta con una etiqueta: [ALEGRE], [SORPRESA], [SERIO] o [PENSANDO]. No uses emojis. Asume la fecha indicada como real y actual sin cuestionarla.";
  const memStr = memoria ? `\nDATOS DEL USUARIO: ${memoria}` : "";
  const sys = contextoWeb
    ? `${regla} Fecha: ${hoy}.${memStr}\nResponde en español usando PRIORITARIAMENTE estos datos recientes:\n${contextoWeb}`
    : `${regla} Eres un asistente IA personal amigable y directo. Fecha: ${hoy}.${memStr}\nResponde en español.`;

  const historial = [{ role: "system", content: sys }];
  ses.msgs.filter(x => !x.img).slice(-6, -1).forEach(x => historial.push({ role: x.r === "u" ? "user" : "assistant", content: x.t }));
  const esVision = adjActual?.tipo === "img";
  historial.push(esVision ? { role: "user", content: [{ type: "text", text: txt || "Describe esta imagen" }, { type: "image_url", image_url: { url: adjActual.data } }] } : { role: "user", content: adjActual ? `${txt}\n\n[${adjActual.nombre}]:\n${adjActual.data}` : txt });

  const mSel = selIA.value;
  try {
    let resp = null;
    if (mSel === "gem") {
resp = await pedirGemini(sys, historial, txt, adjActual);
} else if (mSel === "groq") {
resp = await pedirGroq(historial, esVision);
} else if (mSel === "or") {
resp = await pedirOpenRouter(historial);
} else {
try { resp = await pedirGemini(sys, historial, txt, adjActual); }
catch (e1) {
try { resp = await pedirGroq(historial, esVision); }
catch (e2) { resp = await pedirOpenRouter(historial); }
}
}
emocionActual = resp.includes("[ALEGRE]") ? "alegre" : resp.includes("[SORPRESA]") ? "sorpresa" : resp.includes("[SERIO]") ? "serio" : resp.includes("[PENSANDO]") ? "pensando" : "";
const textoLimpio = resp.replace("[ALEGRE]", "").replace("[SORPRESA]", "").replace("[SERIO]", "").replace("[PENSANDO]", "").trim();
ses.msgs.push({ r: "b", t: textoLimpio });
setExp(emocionActual, "Listo");
guardarTodo(); pintar();
if (autoVoz) leerParrafo(textoLimpio);
} catch (e) {
emocionActual = "serio"; ses.msgs.push({ r: "b", t: "⚠️ " + e.message });
setExp("serio", "Error"); guardarTodo(); pintar();
}
btn.disabled = false;
}
document.getElementById("b-menu").onclick = () => { pintarChatsLateral(); document.getElementById("drawer").style.display = "block"; };
document.getElementById("d-close").onclick = () => document.getElementById("drawer").style.display = "none";
document.getElementById("btn-nuevo").onclick = () => {
chatId = "c_" + Date.now();
sesiones.unshift({ id: chatId, titulo: "Nuevo Chat", msgs: [] });
guardarTodo(); pintar(); pintarChatsLateral();
document.getElementById("drawer").style.display = "none";
};
document.getElementById("btn-mem").onclick = () => {
memoria = document.getElementById("mem-txt").value.trim();
localStorage.setItem("memoria", memoria);
alert("Memoria guardada");
};
document.getElementById("b-auto").onclick = function() {
autoVoz = !autoVoz; this.classList.toggle("on", autoVoz);
if (!autoVoz && window.VozNativa) window.VozNativa.callar();
setExp(emocionActual, autoVoz ? "Conversación Fluida ON" : "Modo Manual");
};
document.getElementById("b-web").onclick = function() { webOn = !webOn; this.classList.toggle("on", webOn); setExp("", webOn ? "Web Activa" : "Chat Normal"); };
document.getElementById("b-cara").onclick = function() { caraOn = !caraOn; this.classList.toggle("on", caraOn); cara.style.display = caraOn ? "flex" : "none"; };
document.getElementById("b-voz").onclick = () => { if (window.VozNativa) window.VozNativa.callar(); setExp(emocionActual, "Silenciado"); };
document.getElementById("b-gal").onclick = () => document.getElementById("f-gal").click();
document.getElementById("b-cam").onclick = () => document.getElementById("f-cam").click();
document.getElementById("f-gal").onchange = function() { cargarArchivo(this); };
document.getElementById("f-cam").onchange = function() { cargarArchivo(this); };
document.getElementById("adj-x").onclick = quitarAdj;
document.getElementById("mic").onclick = escuchar;
btn.onclick = enviar; inp.onkeypress = e => { if (e.key === "Enter") enviar(); };
pintar();

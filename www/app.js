const GK = "CLAVEGROQ";
const OK = "CLAVEOR";
const chat = document.getElementById("chat");
const inp = document.getElementById("t");
const btn = document.getElementById("s");
let h = JSON.parse(localStorage.getItem("h") || "[]");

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

async function enviar() {
  const txt = inp.value.trim();
  if (!txt) return;
  h.push({ r: "u", t: txt });
  inp.value = "";
  pintar();
  btn.disabled = true;

  try {
    const url = "https://" + ["api", "groq", "com"].join(".") + "/openai/v1/chat/completions";
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": "Bearer " + GK },
      body: JSON.stringify({ model: "llama-3.3-70b-versatile", messages: [{ role: "user", content: txt }] })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error?.message || "Error de clave");
    h.push({ r: "b", t: data.choices[0].message.content });
  } catch (e) {
    h.push({ r: "b", t: "⚠️ " + e.message });
  }

  btn.disabled = false;
  localStorage.setItem("h", JSON.stringify(h.slice(-20)));
  pintar();
}

btn.onclick = enviar;
inp.onkeypress = e => { if (e.key === "Enter") enviar(); };
pintar();

// Funciones de interfaz: solo tocan el DOM. Todo texto de otros usuarios se inserta con textContent (sin HTML).
const $ = (s) => document.querySelector(s);

export function formatBytes(n) {
  if (n < 1024) return `${n} B`;
  if (n < 1048576) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1048576).toFixed(1)} MB`;
}

export function toast(msg, kind = "error", ms = 7000) {
  const d = document.createElement("div");
  d.className = `toast ${kind}`;
  d.textContent = msg;
  $("#toasts").append(d);
  if (ms > 0) setTimeout(() => d.remove(), ms);
  else d.onclick = () => d.remove();
}

export function showLogin(error = "") {
  $("#app").hidden = true;
  $("#login").hidden = false;
  $("#login-error").textContent = error;
}

export function showApp({ user, node }) {
  $("#login").hidden = true;
  $("#app").hidden = false;
  $("#who").textContent = `Usuario: ${user}`;
  $("#node-badge").textContent = `Nodo: ${node}`;
  $("#messages").replaceChildren();
  $("#transfers").replaceChildren();
}

// ------------------------------------------------------------------ chat
export function addChat({ label, text, mine = false, system = false }) {
  const d = document.createElement("div");
  d.className = "msg" + (mine ? " mine" : "") + (system ? " system" : "");
  if (system) d.textContent = text;
  else {
    const b = document.createElement("b");
    b.textContent = label;
    d.append(b, document.createElement("br"), document.createTextNode(text));
  }
  const box = $("#messages");
  box.append(d);
  box.scrollTop = box.scrollHeight;
}

// ------------------------------------------------------------------ usuarios y estado
export function renderUsers(users, selected, onSelect) {
  const ul = $("#users");
  ul.replaceChildren(...users.map((u) => {
    const li = document.createElement("li");
    if (u === selected) li.className = "sel";
    const b = document.createElement("button");
    b.type = "button";
    const dot = document.createElement("span");
    dot.className = "dot";
    b.append(dot, document.createTextNode(u));
    b.onclick = () => onSelect(u);
    li.append(b);
    return li;
  }));
  $("#users-empty").hidden = users.length > 0;
}

export function setPeerStatus(name, online) {
  const p = $("#peer-status");
  if (!name) { p.textContent = "elige un usuario"; p.className = "pill"; return; }
  p.textContent = online ? `${name}: conectado` : `${name}: desconectado`;
  p.className = "pill " + (online ? "on" : "off");
}

const STATE_TEXT = {
  new: "Conexión directa: iniciando", connecting: "Conexión directa: conectando…",
  connected: "Conexión directa: conectada", disconnected: "Conexión directa: interrumpida",
  failed: "Conexión directa: falló", closed: "Sin conexión directa",
};
export function setConnState(state) {
  const p = $("#conn-state");
  p.textContent = STATE_TEXT[state] || "Sin conexión directa";
  p.className = "pill " + (state === "connected" ? "on" : state === "failed" ? "off" : "");
}

/** Habilita o deshabilita controles según el estado de la aplicación. */
export function setControls({ canTalk, inCall, hasPeer, hasLocal, micOn, camOn, hasVideo }) {
  $("#btn-call").disabled = !canTalk || inCall;
  $("#btn-hangup").disabled = !hasPeer;
  $("#btn-mic").disabled = !hasLocal;
  $("#btn-cam").disabled = !hasLocal || !hasVideo;
  $("#btn-mic").textContent = micOn ? "🎤 Silenciar micrófono" : "🔇 Activar micrófono";
  $("#btn-cam").textContent = camOn ? "📷 Apagar cámara" : "🚫 Encender cámara";
  $("#chat-input").disabled = !canTalk;
  $("#chat-send").disabled = !canTalk;
  $("#file-input").disabled = !canTalk;
  $("#file-label").classList.toggle("disabled", !canTalk);
}

// ------------------------------------------------------------------ video
export function setLocalStream(stream) { $("#local").srcObject = stream; }
export function setRemoteStream(stream) {
  $("#remote").srcObject = stream;
  $("#video-empty").hidden = !!stream;
}
export function resetCall() {
  $("#local").srcObject = null;
  $("#remote").srcObject = null;
  $("#video-empty").hidden = false;
  $("#incoming").hidden = true;
}
export function showIncoming(name, onAccept, onReject) {
  $("#incoming-name").textContent = name;
  $("#incoming").hidden = false;
  $("#btn-accept").onclick = () => { $("#incoming").hidden = true; onAccept(); };
  $("#btn-reject").onclick = () => { $("#incoming").hidden = true; onReject(); };
}

// ------------------------------------------------------------------ transferencias
export function addTransfer({ name, size, dir }) {
  const row = document.createElement("div");
  row.className = "transfer";
  const title = document.createElement("div");
  title.className = "t-title";
  title.textContent = `${dir === "out" ? "⬆ Enviando" : "⬇ Recibiendo"}: ${name} (${formatBytes(size)})`;
  const bar = document.createElement("progress");
  bar.max = size || 1;
  bar.value = 0;
  const status = document.createElement("div");
  status.className = "t-status";
  const extra = document.createElement("div");
  extra.className = "t-extra";
  row.append(title, bar, status, extra);
  $("#transfers").prepend(row);

  return {
    status(t) { status.textContent = t; status.className = "t-status"; },
    progress(b) {
      bar.value = b;
      status.textContent = `${Math.round((b / (size || 1)) * 100)} % · ${formatBytes(b)} de ${formatBytes(size)}`;
    },
    done(t) { bar.value = bar.max; status.textContent = t; status.className = "t-status ok"; },
    error(t) { status.textContent = t; status.className = "t-status err"; bar.classList.add("failed"); },
    /** Reproducción (imagen, audio, video) y descarga del archivo recibido. */
    attach(blob, fname, mime) {
      const url = URL.createObjectURL(blob);
      let preview = null;
      if (mime.startsWith("image/")) { preview = document.createElement("img"); preview.src = url; }
      else if (mime.startsWith("audio/")) { preview = document.createElement("audio"); preview.controls = true; preview.src = url; }
      else if (mime.startsWith("video/")) { preview = document.createElement("video"); preview.controls = true; preview.src = url; }
      if (preview) { preview.className = "preview"; extra.append(preview); }
      const a = document.createElement("a");
      a.href = url;
      a.download = fname;
      a.textContent = "⬇ Descargar";
      extra.append(a);
    },
  };
}

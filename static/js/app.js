import { Signaling } from "./signaling.js";
import { Peer } from "./peer.js";
import { FileTransfer } from "./files.js";
import { getLocalMedia, describeMediaError, setTracksEnabled } from "./media.js";
import * as chat from "./chat.js";
import * as ui from "./ui.js";

const $ = (s) => document.querySelector(s);
const sig = new Signaling();

const S = {
  me: null,
  online: new Set(),      // usuarios conectados
  selected: null,         // interlocutor elegido
  peer: null,             // Peer activo
  files: null,            // FileTransfer del Peer activo
  localStream: null,
  remoteStream: null,
  inCall: false,
  incomingShown: false,
  micOn: true,
  camOn: true,
  hasVideo: false,
  connState: "closed",
};

// ====================================================================== interfaz
function refresh() {
  const peerOnline = !!S.selected && S.online.has(S.selected);
  ui.renderUsers([...S.online].sort(), S.selected, selectUser);
  ui.setPeerStatus(S.selected, peerOnline);
  ui.setConnState(S.peer ? S.connState : "closed");
  ui.setControls({
    canTalk: peerOnline, inCall: S.inCall, hasPeer: !!S.peer, hasLocal: !!S.localStream,
    micOn: S.micOn, camOn: S.camOn, hasVideo: S.hasVideo,
  });
}

function selectUser(name) {
  if (S.peer && S.peer.remoteName !== name) {
    ui.toast("Termina la comunicación actual antes de cambiar de usuario.", "warn");
    return;
  }
  S.selected = name;
  refresh();
}

// ====================================================================== conexión entre pares
function createPeer(remote) {
  S.connState = "new";
  S.peer = new Peer({
    me: S.me,
    remote,
    send: (type, payload) => sig.send(type, remote, payload),
    onChannel: (dc) => { S.files = new FileTransfer(dc, ui); },
    onTrack: (stream) => onRemoteStream(stream),
    onState: (st) => { S.connState = st; refresh(); },
  });
}

function onRemoteStream(stream) {
  S.remoteStream = stream;
  if (S.inCall) { ui.setRemoteStream(stream); return; }
  if (S.incomingShown) return;
  S.incomingShown = true;
  ui.showIncoming(S.peer.remoteName, acceptCall, rejectCall);
}

async function startLocalMedia() {
  const { stream, hasVideo, hasAudio, notice } = await getLocalMedia();
  S.localStream = stream;
  S.hasVideo = hasVideo;
  S.micOn = hasAudio;
  S.camOn = hasVideo;
  ui.setLocalStream(stream);
  if (notice) ui.toast(notice, "warn");
  return stream;
}

async function startCall() {
  if (!S.selected || !S.online.has(S.selected) || S.inCall) return;
  try { await startLocalMedia(); }
  catch (e) { ui.toast(describeMediaError(e)); return; }
  if (!S.peer) createPeer(S.selected);
  S.inCall = true;
  S.peer.addTracks(S.localStream);
  chat.system(`Llamando a ${S.selected}…`);
  refresh();
}

async function acceptCall() {
  S.incomingShown = false;
  try { await startLocalMedia(); }
  catch (e) { ui.toast(`${describeMediaError(e)} Podrás ver y oír al otro extremo, pero no te verá.`, "warn"); }
  S.inCall = true;
  ui.setRemoteStream(S.remoteStream);
  if (S.localStream) S.peer.addTracks(S.localStream);
  refresh();
}

function rejectCall() {
  const name = S.peer?.remoteName;
  if (name) sig.send("hangup", name, { reason: "rejected" });
  closePeer();
}

function hangup() {
  if (S.peer) sig.send("hangup", S.peer.remoteName, { reason: "hangup" });
  closePeer();
}

function closePeer() {
  S.localStream?.getTracks().forEach((t) => t.stop());
  S.localStream = null;
  S.remoteStream = null;
  S.inCall = false;
  S.incomingShown = false;
  S.hasVideo = false;
  S.micOn = S.camOn = true;
  S.peer?.close();
  S.peer = null;
  S.files = null;
  S.connState = "closed";
  ui.resetCall();
  refresh();
}

// ====================================================================== señalización entrante
function onSignal(m) {
  if (m.type === "offer") {
    if (S.peer && S.peer.remoteName !== m.from) {
      sig.send("hangup", m.from, { reason: "busy" });
      return;
    }
    if (!S.peer) { S.selected = m.from; createPeer(m.from); refresh(); }
    S.peer.signal(m);
  } else if (S.peer && S.peer.remoteName === m.from) {
    S.peer.signal(m);                      // answer | ice
  }
}

function onHangup(m) {
  if (!S.peer || S.peer.remoteName !== m.from) return;
  closePeer();
  const reason = m.payload?.reason;
  ui.toast(
    reason === "busy" ? `${m.from} está ocupado en otra comunicación.`
      : reason === "rejected" ? `${m.from} rechazó la llamada.`
      : `${m.from} terminó la comunicación.`, "info");
}

sig.on("offer", onSignal).on("answer", onSignal).on("ice", onSignal);
sig.on("hangup", onHangup);
sig.on("chat", (m) => { chat.receive(m); if (!S.selected) selectUser(m.from); });
sig.on("error", (m) => ui.toast(m.payload?.msg || "Error del servidor"));
sig.on("presence", (m) => {
  const { user, online } = m.payload;
  if (user === S.me) return;
  if (online) S.online.add(user);
  else {
    S.online.delete(user);
    if (S.peer && S.peer.remoteName === user) {
      closePeer();
      ui.toast(`${user} se desconectó. La comunicación terminó.`, "warn");
    }
  }
  refresh();
});
sig.on("close", () => {
  closePeer();
  ui.showLogin("Se perdió la conexión con el servidor. Vuelve a conectarte.");
});

// ====================================================================== acciones del usuario
$("#login-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const name = $("#user").value.trim();
  $("#login-error").textContent = "Conectando…";
  try {
    const w = await sig.connect(name);
    S.me = name;
    S.online = new Set((w.payload.online || []).filter((u) => u !== name));
    S.selected = null;
    S.peer = null;
    ui.showApp({ user: name, node: w.payload.node });
    refresh();
  } catch (err) {
    ui.showLogin(err.message);
  }
});

$("#btn-call").onclick = startCall;
$("#btn-hangup").onclick = hangup;
$("#btn-mic").onclick = () => {
  S.micOn = !S.micOn;
  setTracksEnabled(S.localStream, "audio", S.micOn);
  refresh();
};
$("#btn-cam").onclick = () => {
  S.camOn = !S.camOn;
  setTracksEnabled(S.localStream, "video", S.camOn);
  refresh();
};

$("#chat-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const input = $("#chat-input");
  const text = input.value.trim();
  if (!text || !S.selected) return;
  if (!chat.sendText(sig, S.selected, text)) ui.toast("No hay conexión con el servidor.");
  input.value = "";
});

$("#file-input").addEventListener("change", async (e) => {
  const files = [...e.target.files];
  e.target.value = "";
  if (!files.length || !S.selected || !S.online.has(S.selected)) return;
  if (!S.peer) createPeer(S.selected);
  refresh();
  try { await S.peer.channelOpen(20000); }
  catch {
    ui.toast("No se pudo establecer la conexión directa con el otro usuario.");
    return;
  }
  files.forEach((f) => S.files.send(f));
});

// Facilita las pruebas: http://localhost:8001/?user=ana rellena el nombre.
const q = new URLSearchParams(location.search).get("user");
if (q) $("#user").value = q;
// Conexión entre pares (RTCPeerConnection) con el patrón "perfect negotiation" (MDN / W3C).
// Un solo RTCPeerConnection por interlocutor: lleva audio, video y un DataChannel de archivos.

export const ICE_SERVERS = [{ urls: "stun:stun.l.google.com:19302" }];

export class Peer {
  constructor({ me, remote, send, onTrack, onState, onChannel, iceServers = ICE_SERVERS }) {
    this.remoteName = remote;
    this.sendSignal = send;                 // (type, payload) => void, por el servidor de señalización
    this.polite = me > remote;              // desempate determinista ante "glare"
    this.makingOffer = false;
    this.ignoreOffer = false;
    this.queue = Promise.resolve();         // serializa los mensajes de señalización entrantes

    const pc = (this.pc = new RTCPeerConnection({ iceServers }));
    // Canal "negociado": ambos lados lo crean con el mismo id, sin duplicados.
    this.dc = pc.createDataChannel("files", { negotiated: true, id: 0, ordered: true });
    onChannel?.(this.dc);

    pc.onnegotiationneeded = async () => {
      try {
        this.makingOffer = true;
        await pc.setLocalDescription();
        this.sendSignal(pc.localDescription.type, { sdp: pc.localDescription.sdp });
      } catch (e) { console.error("negociación", e); }
      finally { this.makingOffer = false; }
    };
    pc.onicecandidate = ({ candidate }) => {
      if (candidate) this.sendSignal("ice", { candidate: candidate.toJSON() });
    };
    pc.ontrack = (ev) => onTrack?.(ev.streams[0] ?? new MediaStream([ev.track]), ev.track);
    pc.onconnectionstatechange = () => {
      onState?.(pc.connectionState);
      if (pc.connectionState === "failed") pc.restartIce();
    };
  }

  addTracks(stream) {
    stream.getTracks().forEach((t) => this.pc.addTrack(t, stream));
  }

  /** Mensaje de señalización recibido (offer | answer | ice). */
  signal(m) {
    this.queue = this.queue.then(() => this.#handle(m)).catch((e) => console.error("señalización", e));
  }

  async #handle(m) {
    const pc = this.pc;
    if (m.type === "ice") {
      try { await pc.addIceCandidate(m.payload.candidate); }
      catch (e) { if (!this.ignoreOffer) console.warn("candidato ICE", e); }
      return;
    }
    const desc = { type: m.type, sdp: m.payload.sdp };
    const collision = desc.type === "offer" && (this.makingOffer || pc.signalingState !== "stable");
    this.ignoreOffer = !this.polite && collision;
    if (this.ignoreOffer) return;
    await pc.setRemoteDescription(desc);
    if (desc.type === "offer") {
      await pc.setLocalDescription();
      this.sendSignal(pc.localDescription.type, { sdp: pc.localDescription.sdp });
    }
  }

  /** Resuelve cuando el DataChannel está abierto; rechaza al agotar el tiempo. */
  channelOpen(timeoutMs = 20000) {
    return new Promise((resolve, reject) => {
      if (this.dc.readyState === "open") return resolve();
      const timer = setTimeout(() => { cleanup(); reject(new Error("timeout")); }, timeoutMs);
      const ok = () => { cleanup(); resolve(); };
      const cleanup = () => { clearTimeout(timer); this.dc.removeEventListener("open", ok); };
      this.dc.addEventListener("open", ok);
    });
  }

  close() {
    this.pc.onconnectionstatechange = null;
    this.pc.onnegotiationneeded = null;
    try { this.dc.close(); } catch { /* ya cerrado */ }
    this.pc.close();
  }
}

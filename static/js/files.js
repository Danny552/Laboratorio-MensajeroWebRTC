// Transferencia de archivos por RTCDataChannel: fragmentos de 16 KiB, control de búfer y SHA-256.
const CHUNK = 16 * 1024;       // tamaño interoperable entre navegadores (RFC 8831)
const HIGH = 1 << 20;          // si bufferedAmount supera 1 MiB, se espera
const LOW = 1 << 18;           // se reanuda cuando baja de 256 KiB

const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2));

async function sha256(blob) {
  if (!crypto.subtle) return null;       // solo disponible en contexto seguro
  const digest = await crypto.subtle.digest("SHA-256", await blob.arrayBuffer());
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export class FileTransfer {
  /** @param dc RTCDataChannel  @param ui módulo con addTransfer() */
  constructor(dc, ui) {
    this.dc = dc;
    this.ui = ui;
    this.incoming = null;
    this.pending = new Map();            
    this.queue = Promise.resolve(); 
    dc.binaryType = "arraybuffer";
    dc.bufferedAmountLowThreshold = LOW;
    dc.addEventListener("message", (e) => this.#onMessage(e.data));
    dc.addEventListener("close", () => this.#onClose());
  }

  send(file) {
    this.queue = this.queue.then(() => this.#send(file));
    return this.queue;
  }

  // ------------------------------------------------------------------ emisor
  async #send(file) {
    const id = uid();
    const view = this.ui.addTransfer({ name: file.name, size: file.size, dir: "out" });
    try {
      view.status("Calculando SHA-256…");
      const hash = await sha256(file);
      this.#assertOpen();
      this.dc.send(JSON.stringify({ t: "meta", id, name: file.name, size: file.size,
        mime: file.type || "application/octet-stream", sha256: hash }));
      const acked = new Promise((resolve, reject) => this.pending.set(id, { resolve, reject }));

      let sent = 0;
      for (let off = 0; off < file.size; off += CHUNK) {
        if (this.dc.bufferedAmount > HIGH) await this.#drain();
        this.#assertOpen();
        this.dc.send(await file.slice(off, off + CHUNK).arrayBuffer());
        sent = Math.min(off + CHUNK, file.size);
        view.progress(Math.max(0, sent - this.dc.bufferedAmount));
      }
      this.dc.send(JSON.stringify({ t: "eof", id }));
      view.status("Verificando en el receptor…");
      const ack = await Promise.race([acked, new Promise((_, rej) => setTimeout(() => rej(new Error("El receptor no confirmó la recepción")), 60000))]);
      if (ack.ok) view.done("Enviado y verificado ✔");
      else view.error(`El receptor reporta un problema: ${ack.reason || "archivo corrupto"}`);
    } catch (e) {
      view.error(`Envío interrumpido: ${e.message}`);
    } finally {
      this.pending.delete(id);
    }
  }

  #assertOpen() {
    if (this.dc.readyState !== "open") throw new Error("la conexión directa se cerró");
  }

  #drain() {
    return new Promise((resolve, reject) => {
      const cleanup = () => {
        this.dc.removeEventListener("bufferedamountlow", ok);
        this.dc.removeEventListener("close", bad);
      };
      const ok = () => { cleanup(); resolve(); };
      const bad = () => { cleanup(); reject(new Error("la conexión directa se cerró")); };
      this.dc.addEventListener("bufferedamountlow", ok);
      this.dc.addEventListener("close", bad);
    });
  }

  #onMessage(data) {
    if (typeof data !== "string") {
      const t = this.incoming;
      if (!t) return;
      t.chunks.push(data);
      t.received += data.byteLength;
      t.view.progress(t.received);
      return;
    }
    let m;
    try { m = JSON.parse(data); } catch { return; }
    if (m.t === "meta") {
      if (this.incoming) this.incoming.view.error("Transferencia reemplazada por otra");
      this.incoming = { ...m, chunks: [], received: 0,
        view: this.ui.addTransfer({ name: m.name, size: m.size, dir: "in" }) };
      this.incoming.view.status("Recibiendo…");
    } else if (m.t === "eof") {
      this.#finish(m);
    } else if (m.t === "ack") {
      this.pending.get(m.id)?.resolve(m);
    }
  }

  async #finish(m) {
    const t = this.incoming;
    if (!t || t.id !== m.id) return;
    this.incoming = null;
    const blob = new Blob(t.chunks, { type: t.mime });
    let ok = blob.size === t.size, reason = ok ? "" : `tamaño distinto (${blob.size} de ${t.size} bytes)`;
    if (ok && t.sha256) {
      const got = await sha256(blob);
      if (got !== t.sha256) { ok = false; reason = "SHA-256 distinto"; }
    }
    if (this.dc.readyState === "open") this.dc.send(JSON.stringify({ t: "ack", id: t.id, ok, reason }));
    if (ok) {
      t.view.done(t.sha256 ? "Recibido e íntegro (SHA-256 ✔)" : "Recibido (tamaño verificado)");
      t.view.attach(blob, t.name, t.mime);
    } else {
      t.view.error(`Archivo corrupto: ${reason}`);
    }
  }

  #onClose() {
    if (this.incoming) {
      this.incoming.view.error("Archivo interrumpido: se cerró la conexión");
      this.incoming = null;
    }
    this.pending.forEach((p) => p.reject(new Error("la conexión directa se cerró")));
  }
}

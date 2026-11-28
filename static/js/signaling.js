// Cliente WebSocket hacia el nodo que sirvió la página.
export class Signaling {
  constructor() { this.ws = null; this.handlers = {}; }

  on(type, fn) { (this.handlers[type] ||= []).push(fn); return this; }
  emit(type, msg) { (this.handlers[type] || []).forEach((fn) => fn(msg)); }

  /** Conecta y resuelve con el mensaje `welcome`; rechaza con el motivo del servidor. */
  connect(user) {
    return new Promise((resolve, reject) => {
      const proto = location.protocol === "https:" ? "wss" : "ws";
      const ws = new WebSocket(`${proto}://${location.host}/ws?user=${encodeURIComponent(user)}`);
      this.ws = ws;
      let welcomed = false;
      let firstError = null;
      ws.onmessage = (ev) => {
        let m;
        try { m = JSON.parse(ev.data); } catch { return; }
        if (m.type === "welcome" && !welcomed) { welcomed = true; resolve(m); return; }
        if (m.type === "error" && !welcomed) firstError = m.payload.msg;
        this.emit(m.type, m);
      };
      ws.onclose = (ev) => {
        if (!welcomed) reject(new Error(firstError || "No se pudo conectar con el servidor"));
        else this.emit("close", { code: ev.code });
      };
      ws.onerror = () => {};
    });
  }

  /** Envía un mensaje; devuelve false si el socket no está abierto. */
  send(type, to, payload = {}) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return false;
    this.ws.send(JSON.stringify({ type, to, payload }));
    return true;
  }

  close() { this.ws?.close(); }
}

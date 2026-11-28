import * as ui from "./ui.js";

export function sendText(sig, to, text) {
  const ok = sig.send("chat", to, { text });
  if (ok) ui.addChat({ label: `Tú → ${to}`, text, mine: true });
  return ok;
}

export function receive(m) {
  ui.addChat({ label: m.from, text: String(m.payload?.text ?? ""), mine: false });
}

export function system(text) {
  ui.addChat({ text, system: true });
}

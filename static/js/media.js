// Captura de cámara y micrófono (siempre en el navegador del anfitrión).

export function describeMediaError(e) {
  switch (e?.name) {
    case "NotAllowedError": return "Permiso de cámara/micrófono denegado. Habilítalo en el candado de la barra de direcciones.";
    case "NotFoundError": return "No se encontró cámara ni micrófono.";
    case "NotReadableError": return "La cámara o el micrófono están siendo usados por otra aplicación.";
    case "SecurityError": return "El navegador bloqueó el acceso por seguridad (usa localhost o HTTPS).";
    default: return e?.message || "No se pudo acceder a la cámara y al micrófono.";
  }
}

/**
 * Pide audio y video. Si la cámara falla por motivos distintos a un permiso denegado,
 * reintenta solo con audio. Devuelve { stream, hasVideo, hasAudio, notice }.
 */
export async function getLocalMedia() {
  if (!navigator.mediaDevices?.getUserMedia) {
    const e = new Error("Este navegador no permite acceder a la cámara aquí. Abre la página por http://localhost:PUERTO o por HTTPS.");
    e.name = "SecurityError";
    throw e;
  }
  const video = { width: { ideal: 1280 }, height: { ideal: 720 } };
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video });
    return { stream, hasVideo: true, hasAudio: true, notice: null };
  } catch (e) {
    if (e.name === "NotAllowedError" || e.name === "SecurityError") throw e;
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    return { stream, hasVideo: false, hasAudio: true, notice: `Se usará solo audio: ${describeMediaError(e)}` };
  }
}

export function setTracksEnabled(stream, kind, enabled) {
  stream?.getTracks().filter((t) => t.kind === kind).forEach((t) => { t.enabled = enabled; });
}

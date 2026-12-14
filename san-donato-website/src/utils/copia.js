/**
 * Copia negli appunti. navigator.clipboard esiste solo in un contesto sicuro
 * (https o localhost) e alcuni browser dentro le app lo negano: in quel caso
 * si ripiega sul vecchio textarea + execCommand, che funziona ancora ovunque.
 *
 * @returns true se è riuscito
 */
export async function copiaTesto(testo) {
  try {
    await navigator.clipboard.writeText(testo);
    return true;
  } catch {
    const area = document.createElement("textarea");
    area.value = testo;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    let riuscito;
    try { riuscito = document.execCommand("copy"); } catch { riuscito = false; }
    area.remove();
    return riuscito;
  }
}

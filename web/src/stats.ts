// web/src/stats.ts
// Kennzahlen-Leiste: wie viele Notizen und Verbindungen der Vault hat (z. B. zum Vorstellen).
import type { VaultStats } from "./api";

const de = new Intl.NumberFormat("de-DE");

/** Rendert die Kennzahlen als kurze Zeile; fehlen sie (alter Index), bleibt das Element leer. */
export function renderStats(el: HTMLElement, s: VaultStats | undefined): void {
  if (!s) {
    el.textContent = "";
    el.hidden = true;
    return;
  }
  el.hidden = false;
  el.innerHTML =
    `<span title="Markdown-Notizen im Vault (ohne Papierkorb und .claude)">📄 <b>${de.format(s.notes)}</b> Notizen</span>` +
    `<span title="Verweise zwischen zwei vorhandenen Notizen, je Richtung einmal gezählt">🔗 <b>${de.format(s.links)}</b> Verbindungen</span>` +
    `<span title="Links auf Dateien, die es nicht gibt (Details unter 🔧 Wartung)">⚠️ <b>${de.format(s.dead_links)}</b> tote Links</span>`;
}

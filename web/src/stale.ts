/** Wann die Desktop-App den Vault neu einliest.
 *
 * Die App indiziert nur beim Laden der Seite. Ein Fenster, das stundenlang offen
 * bleibt, zeigt sonst einen alten Stand (am 10.12.2026 so passiert: 1.165 statt 0
 * tote Links). Darum: wird das Fenster wieder sichtbar und ist der letzte Lauf
 * älter als STALE_MS, neu einlesen. */
export const STALE_MS = 10 * 60 * 1000;

export function shouldReindex(
  lastIndexedAt: number | null,
  now: number,
  visible: boolean,
  maxAgeMs: number = STALE_MS,
): boolean {
  if (!visible || lastIndexedAt === null) return false; // läuft noch oder unsichtbar
  return now - lastIndexedAt >= maxAgeMs;
}

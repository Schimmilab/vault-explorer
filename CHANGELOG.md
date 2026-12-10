# Changelog

## v1.3.3 — 2026-12-11

### Behoben
- Desktop-App: Ein Fenster, das lange offen bleibt, zeigte den Stand vom Öffnen
  (der Indexer lief nur beim Laden). Wird das Fenster wieder sichtbar und ist der
  letzte Lauf älter als 10 Minuten, liest die App den Vault neu ein.

### Intern
- Erste Frontend-Unit-Tests (`npm test`, Node-Testrunner), CI auf Node 22.

## v1.3.2 — 2026-12-10

### Behoben
- Tote Links: letzte Fehlalarme des Parsers entfernt. `file://`-Links, Platzhalter
  aus Vorlagen (`{projektname}`, `<pfad>`) und Fließtext in Klammern
  (`[x](Warum das so ist)`) zählen nicht mehr als Link; prozentkodierte Pfade
  (`%20`) werden dekodiert. Ein Pfad mit Erklärung dahinter
  (`[x](datei.md → ordner/)`) bleibt ein Link und wird geprüft.
  Am echten Vault: 16 → 0.

## v1.3.1 — 2026-12-10 (tote Links ohne Fehlalarme)

- **Tote Links ohne Fehlalarme:** Links auf vorhandene Bilder, Skripte, PDFs und Ordner gelten nicht mehr als tot (keine Kante, kein Befund). Links aus dem Vault heraus (anderes Repo, `~/…`, absolute Pfade) und Beispiel-Links in Code-Blöcken bzw. Inline-Code zählen nicht. `node_modules`, `venv`, `__pycache__` werden nicht indiziert. Echtes Vault: 1.165 → 68 tote Links, 1.982 → 1.949 Notizen.

## v1.3.0 — 2026-12-10 (Kennzahlen)

- **Kennzahlen-Leiste** unter den Bedienelementen: Anzahl Notizen, Verbindungen zwischen Notizen (je Richtung einmal, ohne Selbstverweise) und tote Links. Backend liefert sie als `stats` in `/api/insights` bzw. `insights.json` (`indexer.insights.stats`).

## v1.2.1 — 2026-12-10 (Desktop-App unter Windows)

- **Die Desktop-App läuft jetzt auch unter Windows** (#1): Indexer über
  `.venv/Scripts/python.exe`, kein `pwd -P` (gibt es unter Windows nicht), Indexer mit
  `PYTHONUTF8=1` (Windows-Konsolen sind cp1252, die Abschlusszeile enthält „→“ und brach ab).
- Standardpfade für eigene Builds per `VITE_VAULTX_REPO` / `VITE_VAULTX_VAULT`
  (localStorage-Overrides gewinnen weiter).
- **Sicherheit (#2):** Die Pfadprüfung für Notizen trennt jetzt auch an `\` und lehnt `:` ab.
  Unter Windows wäre `..\..\x` sonst an der Prüfung vorbei aus dem Vault heraus gekommen.

## v1.2.0 — 2026-11-29 (Claude-Desktop-App)

- **Als Claude-Desktop-App installierbar, ohne Server.** Die App darf `localhost` weder per
  `fetch` noch per `iframe` erreichen (CSP `connect-src`/`frame-src`, per Test-App belegt).
  Deshalb startet sie den Indexer als Prozess, liest dessen JSON-Dateien aus
  `~/.config/vault-explorer/data` und öffnet Notizen über die Desktop-API.
- `web/src/api.ts` wählt den Datenweg: Browser wie bisher über `/api/*`, Desktop über Dateien.
  Gleiche Schutzregeln wie der Server: Notizpfade bleiben im Vault, System-Dateien nur aus der
  Ring-Whitelist.
- `npm run build:desktop` baut `web/dist-desktop/vault-explorer.html` als eine Datei
  (JS/CSS inline). Die fertige Datei hängt an diesem Release.
- Memory-Ordner für den System-Ring wird aus dem echten Vault-Pfad abgeleitet wie in Claude Code.

Fix (auch Browser): Der Inspektor rendert das YAML-Frontmatter nicht mehr als fetten
Textblock über der Notiz.

## v1.1.0 — 2026-07-17 (M5: Post-Launch-Features)

- **Externe Links** in der Vorschau öffnen in einem neuen Tab (`target=_blank`, `rel=noopener`).
- **Suche überarbeitet:** Live-Trefferliste unter dem Suchfeld (nicht mehr nur der oberste
  Treffer); Highlight über **Titel + Vorschau**; **Treffer-zu-Treffer-Navigator** (◀ n/N ▶);
  **Filter** nach Bereich (Notizen) bzw. Segment (System-Ring).
- **Zurück/Vorwärts-Navigation** durch die geöffneten Dokumente (In-Memory-History).
- **Resizable Inspektor-Panel** per Zieh-Griff; Breite wird lokal gemerkt.
- **Verlinkte Nachbarknoten** im Inspektor als aufklappbare Dropdowns (ein-/ausgehend),
  klickbar zum Hinnavigieren; ersetzt die reine Anzahl-Anzeige.
- **CI:** GitHub Actions — pytest auf Linux/Windows/macOS (Python 3.11 + 3.12) + Frontend-Build.

Fixes im Zuge des Live-Tests: Zurück/Vorwärts fokussiert jetzt auch den Graph-Knoten
(nicht nur das Panel); der Such-Filter wird nun tatsächlich angewandt (der Index-Wrapper
reichte das Filter-Argument nicht durch).

## v1.0.2 und früher

Siehe Git-Historie. M1–M4: Graph, semantisches Zoomen, System-Ring, Kuchen, Suche,
Inspektor, Wartung (Orphans/Hubs/tote Links), Minimap.

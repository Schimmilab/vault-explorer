// Baut aus dist/index.html eine einzige HTML-Datei für die Claude-Desktop-App:
// JS und CSS inline, Manifest-Tag für den Vollzugriff, ohne Dokument-Gerüst
// (das Artifact-Werkzeug setzt <html>/<head> selbst).
// Aufruf: npm run build && node scripts/desktop-bundle.mjs
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const dist = "dist";
const html = readFileSync(join(dist, "index.html"), "utf8");
const body = html.match(/<body>([\s\S]*)<\/body>/)[1].replace(/<script[^>]*src="[^"]*"[^>]*><\/script>/g, "");
const css = [...html.matchAll(/<link[^>]*rel="stylesheet"[^>]*href="\/?([^"]+)"[^>]*>/g)]
  .map((m) => readFileSync(join(dist, m[1]), "utf8")).join("\n");
const js = [...html.matchAll(/<script[^>]*type="module"[^>]*src="\/?([^"]+)"[^>]*><\/script>/g)]
  .map((m) => readFileSync(join(dist, m[1]), "utf8")).join("\n")
  .replace(/<\/script/gi, "<\\/script")
  // U+FFFD steht in Bibliotheken (markdown-it) als Literal; als Escape bleibt es gleichwertig
  .replace(/\uFFFD/g, "\\uFFFD");
const out = `<title>Vault-Explorer</title>
<script type="application/json" id="claude-artifacts-manifest">{"permissions": ["full-access"]}</script>
<style>${css}</style>
${body.trim()}
<script type="module">${js}</script>
`;
mkdirSync("dist-desktop", { recursive: true });
writeFileSync("dist-desktop/vault-explorer.html", out);
console.log(`dist-desktop/vault-explorer.html · ${(out.length / 1024).toFixed(0)} KB`);

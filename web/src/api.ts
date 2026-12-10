// web/src/api.ts
// Zwei Datenwege hinter derselben Schnittstelle:
//  - Browser (Standard): FastAPI unter /api/* (vite proxyt im Dev auf :8000).
//  - Claude-Desktop-App: Die App darf localhost weder per fetch noch per iframe
//    erreichen (CSP connect-src/frame-src, Spike 29.11.2026). Stattdessen startet
//    sie den Indexer als Prozess, liest dessen JSON-Dateien und öffnet Dateien
//    über die Desktop-API. Gleiche Daten, kein Server.
export interface GraphNode {
  id: string; label: string; area: string; kind: string;
  in_degree: number; out_degree: number; size: number;
  frontmatter: Record<string, unknown>;
}
export interface GraphEdge { source: string; target: string; kind: string; broken: boolean; }
export interface GraphData { nodes: GraphNode[]; edges: GraphEdge[]; }
export interface SearchDoc { id: string; title: string; area: string; text: string; }
export interface SystemItem { id: string; label: string; segment: string; meta: Record<string, string>; }
export interface SystemData { segments: Record<string, SystemItem[]>; counts: Record<string, number>; }
export interface DeadLink { source: string; target: string; }
export interface VaultStats { notes: number; links: number; dead_links: number }
export interface InsightsData { orphans: string[]; hubs: string[]; dead_links: DeadLink[]; stats?: VaultStats }

// ── Desktop-Modus ────────────────────────────────────────────────────────────
interface Desk {
  fs: { readFile(p: string, enc: "utf8"): Promise<string>; mkdir(p: string, o?: { recursive?: boolean }): Promise<void> };
  childProcess: { exec(cmd: string, o?: { cwd?: string; env?: Record<string, string>; timeout?: number }):
    Promise<{ stdout: string; stderr: string; code: number | null }> };
  shell: { openPath(p: string): Promise<void> };
  os: { homedir(): Promise<string> };
}
interface DeskCfg { desk: Desk; repo: string; vault: string; data: string; memory: string; win: boolean }

// Pfade überschreibbar per localStorage (vaultx-repo / vaultx-vault), damit das
// öffentliche Repo keine persönlichen Pfade enthält. Für einen eigenen Build lassen
// sich die Standardpfade per VITE_VAULTX_REPO / VITE_VAULTX_VAULT vorgeben.
const deskPromise: Promise<DeskCfg | null> = (async () => {
  const use = (window as unknown as { claude?: { use?: (n: string) => Promise<unknown> } }).claude?.use;
  if (!use) return null;
  const desk = (await use("desktop").catch(() => null)) as Desk | null;
  if (!desk?.fs || !desk.childProcess) return null;
  const home = await desk.os.homedir();
  const ls = (k: string) => { try { return localStorage.getItem(k) || ""; } catch { return ""; } };
  const win = /^[A-Za-z]:[\\/]/.test(home);
  const repo = ls("vaultx-repo") || import.meta.env.VITE_VAULTX_REPO || `${home}/workspace/vault-explorer`;
  let vault = ls("vaultx-vault") || import.meta.env.VITE_VAULTX_VAULT || `${home}/ki-os`;
  // Echten Pfad auflösen (~/ki-os ist oft ein Symlink): daraus leitet Claude Code
  // den Projekt-Slug des Memory-Ordners ab. Unter Windows gibt es kein `pwd -P`.
  if (!win) {
    const real = await desk.childProcess.exec(`cd "${vault}" && pwd -P`, { timeout: 5000 }).catch(() => null);
    if (real?.code === 0 && real.stdout.trim()) vault = real.stdout.trim();
  }
  const memory = `${home}/.claude/projects/${vault.replace(/[^A-Za-z0-9]/g, "-")}/memory`;
  return { desk, repo, vault, data: `${home}/.config/vault-explorer/data`, memory, win };
})();

export const isDesktop = async () => (await deskPromise) !== null;

let indexed: Promise<void> | null = null;
let lastIndexedAt: number | null = null;
/** Zeitpunkt des letzten erfolgreichen Indexer-Laufs (Desktop), sonst null. */
export const getLastIndexedAt = () => lastIndexedAt;
async function runIndexer(c: DeskCfg): Promise<void> {
  await c.desk.fs.mkdir(c.data, { recursive: true });
  const python = c.win ? `${c.repo}/.venv/Scripts/python.exe` : `${c.repo}/.venv/bin/python`;
  const r = await c.desk.childProcess.exec(`"${python}" -m indexer.build`, {
    cwd: c.repo, timeout: 120000,
    // PYTHONUTF8: Windows-Konsolen sind cp1252, die Abschlusszeile des Indexers enthält „→“.
    env: { VAULTX_VAULT: c.vault, VAULTX_DATA: c.data, VAULTX_MEMORY_DIR: c.memory, PYTHONUTF8: "1" },
  });
  if (r.code !== 0) throw new Error("Indexer: " + (r.stderr.trim().split("\n").pop() || "Exit " + r.code));
  lastIndexedAt = Date.now();
}
function ensureIndexed(c: DeskCfg) { return (indexed ??= runIndexer(c)); }

async function readJson<T>(name: string): Promise<T> {
  const c = (await deskPromise)!;
  await ensureIndexed(c);
  return JSON.parse(await c.desk.fs.readFile(`${c.data}/${name}`, "utf8")) as T;
}

/** Gleiche Containment-Prüfung wie server._safe_path: keine Pfade aus dem Vault heraus. */
function safeNotePath(c: DeskCfg, id: string): string {
  const teile: string[] = [];
  // An / UND \ trennen: unter Windows ist auch der Backslash ein Trenner, sonst
  // käme "..\\..\\x" an der Prüfung vorbei. ":" (Laufwerk, Alternate Data Stream) nie.
  for (const t of id.split(/[\\/]/)) {
    if (!t || t === ".") continue;
    if (t === ".." || t.includes(":")) throw new Error("outside vault");
    teile.push(t);
  }
  if (!teile.length) throw new Error("outside vault");
  return `${c.vault}/${teile.join("/")}`;
}

let knownSystem: Set<string> | null = null;
async function systemWhitelist(): Promise<Set<string>> {
  if (knownSystem) return knownSystem;
  const s = await readJson<SystemData>("system.json");
  knownSystem = new Set(Object.values(s.segments).flat().map((it) => it.meta?.pfad).filter(Boolean) as string[]);
  return knownSystem;
}

// ── Browser-Modus ────────────────────────────────────────────────────────────
const j = async <T>(url: string): Promise<T> => {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url} → ${r.status}`);
  return r.json() as Promise<T>;
};

// ── Öffentliche Schnittstelle (unverändert für den Rest des Frontends) ───────
export const getGraph = async () =>
  (await deskPromise) ? readJson<GraphData>("graph.json") : j<GraphData>("/api/graph");

export const getSearchDocs = async () =>
  (await deskPromise) ? readJson<SearchDoc[]>("search-docs.json") : j<SearchDoc[]>("/api/search-index");

export const getSystem = async () =>
  (await deskPromise) ? readJson<SystemData>("system.json") : j<SystemData>("/api/system");

export const getInsights = async (): Promise<InsightsData> => {
  if (!(await deskPromise)) return j<InsightsData>("/api/insights");
  // build.py schreibt "deadLinks", die API liefert "dead_links".
  const d = await readJson<InsightsData & { deadLinks?: DeadLink[] }>("insights.json");
  return { orphans: d.orphans, hubs: d.hubs, dead_links: d.dead_links ?? d.deadLinks ?? [], stats: d.stats };
};

export const reloadData = async () => {
  const c = await deskPromise;
  if (!c) return fetch("/api/reload", { method: "POST" }).then((r) => r.json());
  // main.ts lädt danach die Seite neu; der Neustart lässt den Indexer frisch laufen.
  return { reloaded: true };
};

export const getNote = async (id: string) => {
  const c = await deskPromise;
  if (!c) return (await fetch(`/api/note/${id}`)).text();
  return c.desk.fs.readFile(safeNotePath(c, id), "utf8");
};

export const openNote = async (id: string) => {
  const c = await deskPromise;
  if (!c) return fetch("/api/open", { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id }) });
  await c.desk.shell.openPath(safeNotePath(c, id));
};

// System-Ring-Dateien (Skill/Command/Memory) read-only vorschauen + öffnen.
export const getSystemFile = async (path: string): Promise<string> => {
  const c = await deskPromise;
  if (!c) {
    const r = await fetch(`/api/system-file?path=${encodeURIComponent(path)}`);
    if (!r.ok) throw new Error(`system-file → ${r.status}`);
    return r.text();
  }
  if (!(await systemWhitelist()).has(path)) throw new Error("unknown system path");
  return c.desk.fs.readFile(path, "utf8");
};

export const openSystemFile = async (path: string) => {
  const c = await deskPromise;
  if (!c) return fetch("/api/open-system", { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ path }) });
  if (!(await systemWhitelist()).has(path)) throw new Error("unknown system path");
  await c.desk.shell.openPath(path);
};

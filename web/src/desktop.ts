// web/src/desktop.ts — nur in der Claude-Desktop-App aktiv: Dock-Icon und Fenstergröße.
// Im Browser tut diese Datei nichts.
type Win = { setOptions(o: Record<string, unknown>): Promise<void> };
type Desk = { app?: { dock?: { setIcon(png: string): Promise<unknown> } }; window?: Win; fs?: unknown };

function zeichneIcon(): string {
  const c = document.createElement("canvas"); c.width = c.height = 256;
  const g = c.getContext("2d")!;
  g.fillStyle = "#0e1822"; g.fillRect(0, 0, 256, 256);
  const knoten: [number, number, number, string][] = [
    [128, 128, 30, "#00d9db"], [62, 70, 18, "#a98bff"], [196, 64, 16, "#f2a33a"],
    [58, 190, 16, "#5be0a6"], [200, 192, 20, "#ff6fae"],
  ];
  g.strokeStyle = "rgba(224,229,233,.55)"; g.lineWidth = 7; g.lineCap = "round";
  for (const [x, y] of knoten.slice(1)) { g.beginPath(); g.moveTo(128, 128); g.lineTo(x, y); g.stroke(); }
  g.beginPath(); g.moveTo(62, 70); g.lineTo(196, 64); g.stroke();
  for (const [x, y, r, f] of knoten) { g.fillStyle = f; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
  return c.toDataURL("image/png");
}

export async function initDesktop(): Promise<boolean> {
  const use = (window as unknown as { claude?: { use?: (n: string) => Promise<unknown> } }).claude?.use;
  if (!use) return false;
  const desk = (await use("desktop").catch(() => null)) as Desk | null;
  if (!desk?.fs) return false;
  desk.app?.dock?.setIcon(zeichneIcon()).catch(() => {});
  desk.window?.setOptions({ width: 1600, height: 1000 }).catch(() => {});
  document.documentElement.classList.add("desktop-app");
  return true;
}

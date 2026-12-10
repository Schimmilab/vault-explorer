"""Parst Standard-Markdown-Links `[text](pfad)` und löst relative Pfade auf.
Doppelt-eckige Wikilinks werden bewusst NICHT unterstützt (Vault-Konvention)."""
import re
from pathlib import PurePosixPath
from urllib.parse import unquote

_LINK_RE = re.compile(r"(!?)\[[^\]]*\]\(([^)]+)\)")


_FENCE_RE = re.compile(r"^[ \t]*(```|~~~)[^\n]*\n.*?^[ \t]*\1[^\n]*$", re.M | re.S)
_INLINE_CODE_RE = re.compile(r"`[^`\n]*`")


def _strip_code(markdown: str) -> str:
    """Code-Blöcke und Inline-Code entfernen: Beispiel-Links darin sind keine Verweise."""
    return _INLINE_CODE_RE.sub("", _FENCE_RE.sub("", markdown))


_PATHISH_RE = re.compile(r"/|\.[A-Za-z0-9]{1,5}$")
# Platzhalter aus Vorlagen und Regeltexten: {projektname}, <pfad>, …
_PLACEHOLDER_RE = re.compile(r"[{}<>…]")


def _looks_like_path(token: str) -> bool:
    return bool(_PATHISH_RE.search(token.split("#", 1)[0]))


def parse_links(markdown: str) -> list[tuple[str, bool]]:
    """Liefert (raw_target, is_image) je Link in Reihenfolge des Auftretens (ohne Code)."""
    out: list[tuple[str, bool]] = []
    for m in _LINK_RE.finditer(_strip_code(markdown)):
        is_image = m.group(1) == "!"
        target = m.group(2).strip()
        if " " in target:
            first, rest = target.split(" ", 1)
            # [text](pfad "Titel") ist ein Link. Steht danach Fließtext, ist es nur
            # dann einer, wenn das erste Wort nach Pfad aussieht (Endung oder Slash);
            # „[x](Warum …)“ oder „[x](gibt es nur …)“ sind Prosa in Klammern.
            if not rest.lstrip().startswith(('"', "'")) and not _looks_like_path(first):
                continue
            target = first
        out.append((target, is_image))
    return out


def resolve_target(source_relpath: str, raw_target: str) -> str | None:
    """Auf vault-relativen POSIX-Pfad auflösen, oder None wenn extern, nur Anker oder außerhalb des Vaults."""
    t = raw_target.strip()
    if t.startswith(("http://", "https://", "mailto:", "#", "file:", "data:", "tel:", "obsidian:")):
        return None  # file:// zeigt auf absolute Pfade außerhalb des Vaults
    if _PLACEHOLDER_RE.search(t):
        return None
    t = unquote(t.split("#", 1)[0].split("?", 1)[0])
    if not t or t.startswith(("/", "~")):
        return None  # absolute Pfade und Home-Pfade zeigen aus dem Vault heraus
    combined = PurePosixPath(source_relpath).parent / t
    parts: list[str] = []
    for part in combined.parts:
        if part == "..":
            if not parts:
                return None  # über den Vault-Root hinaus: anderes Repo o. ä., nicht unsers
            parts.pop()
        elif part == ".":
            continue
        else:
            parts.append(part)
    return "/".join(parts) if parts else None

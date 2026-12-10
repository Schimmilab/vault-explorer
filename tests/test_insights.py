# tests/test_insights.py
from indexer.vault import build_graph
from indexer.insights import orphans, hubs, dead_links


def test_orphans(mini_vault):
    g = build_graph(mini_vault)
    o = orphans(g)
    assert "04-projects/orphan.md" in o
    assert "CLAUDE.md" in o        # niemand verlinkt CLAUDE.md
    assert "01-context/b.md" not in o


def test_hubs(mini_vault):
    g = build_graph(mini_vault)
    h = hubs(g, top=1)
    assert h == ["01-context/b.md"]  # höchster in_degree (2)


def test_dead_links(mini_vault):
    g = build_graph(mini_vault)
    d = dead_links(g)
    assert d == [{"source": "01-context/a.md", "target": "01-context/fehlt.md"}]


def test_stats_mini_vault(mini_vault):
    from indexer.insights import stats
    s = stats(build_graph(mini_vault))
    # CLAUDE, a, b, orphan — Papierkorb und .claude zählen nicht
    assert s["notes"] == 4
    # CLAUDE→a, CLAUDE→b, a→b; der tote Link a→fehlt zählt nicht als Verbindung
    assert s["links"] == 3
    assert s["dead_links"] == 1


def test_stats_counts_each_pair_once(tmp_path):
    """Doppelte Links und Selbstverweise blähen die Zahl nicht auf."""
    from indexer.insights import stats
    root = tmp_path / "v"
    root.mkdir()
    (root / "a.md").write_text("[B](b.md) und nochmal [B](b.md), dazu [ich](a.md)\n", encoding="utf-8")
    (root / "b.md").write_text("[A](a.md)\n", encoding="utf-8")
    s = stats(build_graph(root))
    assert s["notes"] == 2
    assert s["links"] == 2  # a→b und b→a, je einmal; a→a nicht


def test_dead_links_only_real_ones(tmp_path):
    """Links auf vorhandene Nicht-Markdown-Dateien und Ordner sind nicht tot;
    fehlende Dateien jeder Art schon. node_modules zählt nicht zum Vault."""
    root = tmp_path / "v"
    (root / "assets").mkdir(parents=True)
    (root / "assets" / "bild.png").write_bytes(b"png")
    (root / "skript.py").write_text("print(1)\n", encoding="utf-8")
    (root / "node_modules" / "pkg").mkdir(parents=True)
    (root / "node_modules" / "pkg" / "README.md").write_text("[x](//docs/api.md)\n", encoding="utf-8")
    (root / "a.md").write_text(
        "[Bild als Link](assets/bild.png) · [Skript](skript.py) · [Ordner](assets) · "
        "[fehlt](weg.md) · [fehlendes PDF](doku.pdf) · [B](b.md)\n",
        encoding="utf-8",
    )
    (root / "b.md").write_text("# B\n", encoding="utf-8")
    (root / "Mit Leerzeichen.pdf").write_bytes(b"pdf")
    (root / "c.md").write_text(
        "[PDF](Mit%20Leerzeichen.pdf) · [fehlt kodiert](Fehlt%20auch.pdf) · "
        "[lokal](file:///Users/x/y.pdf) · [Vorlage]({projektname}/README.md) · "
        "[Prosa](Warum das so ist)\n",
        encoding="utf-8",
    )
    g = build_graph(root)
    assert sorted(n.id for n in g.nodes) == ["a.md", "b.md", "c.md"]  # node_modules raus
    dead = sorted(d["target"] for d in dead_links(g))
    # Gegenprobe: echte Fehler bleiben sichtbar, auch prozentkodiert
    assert dead == ["Fehlt auch.pdf", "doku.pdf", "weg.md"]
    from indexer.insights import stats
    assert stats(g) == {"notes": 3, "links": 1, "dead_links": 3}

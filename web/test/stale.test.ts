import { test } from "node:test";
import assert from "node:assert/strict";
import { shouldReindex, STALE_MS } from "../src/stale.ts";

const t0 = 1_000_000;

test("altes Fenster, wieder sichtbar: neu einlesen", () => {
  assert.equal(shouldReindex(t0, t0 + STALE_MS, true), true);
  assert.equal(shouldReindex(t0, t0 + 5 * STALE_MS, true), true);
});

test("Gegenprobe: frischer Stand, unsichtbar oder Lauf offen: nicht neu einlesen", () => {
  assert.equal(shouldReindex(t0, t0 + STALE_MS - 1, true), false);
  assert.equal(shouldReindex(t0, t0 + 5 * STALE_MS, false), false);
  assert.equal(shouldReindex(null, t0 + 5 * STALE_MS, true), false);
});

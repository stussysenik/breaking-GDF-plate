// The owner's notes on a take: stored payloads are self-describing or
// refused with the field named, and an unreadable store is never overwritten.

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  addAnnotation,
  loadAnnotations,
  parseAnnotations,
  removeAnnotation,
  saveAnnotations,
  serializeAnnotations,
  updateAnnotation,
  type Annotation,
} from "../src/engine/annotations.ts";

const note = (over: Partial<Annotation> = {}): Annotation => ({
  id: "n1",
  take: "T2A/T2B",
  t: 12.5,
  label: "pairing",
  note: "dancer B leaves frame here",
  created: "2026-12-18T00:00:00Z",
  ...over,
});

const fakeStore = (): Storage => {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
    clear: () => m.clear(),
    key: (i: number) => [...m.keys()][i] ?? null,
    get length() {
      return m.size;
    },
  } as Storage;
};

describe("annotations", () => {
  it("round-trips a list through serialize and parse", () => {
    const list = [note(), note({ id: "n2", t: 40 })];
    assert.deepEqual(parseAnnotations(serializeAnnotations(list)), list);
  });

  it("refuses a row whose t is not a finite number, naming the field", () => {
    const raw = JSON.stringify([note(), { ...note(), t: null }]);
    assert.throws(() => parseAnnotations(raw), /annotations\[1\]\.t/);
  });

  it("refuses a non-object row, naming the index", () => {
    assert.throws(() => parseAnnotations(JSON.stringify([note(), 7])), /annotations\[1\]/);
  });

  it("refuses a payload that is not an array", () => {
    assert.throws(() => parseAnnotations(JSON.stringify({ notes: [] })), /mv-notes/);
  });

  it("adds by time order and returns a new list", () => {
    const list = [note({ id: "a", t: 30 })];
    const out = addAnnotation(
      list,
      { take: "T2A/T2B", t: 10, label: "gate", note: "25 px crossed" },
      { id: "b", now: "2026-12-18T00:01:00Z" },
    );
    assert.deepEqual(out.map((n) => n.id), ["b", "a"]);
    assert.equal(out[0].created, "2026-12-18T00:01:00Z");
    assert.equal(list.length, 1);
  });

  it("updates label and note only", () => {
    const out = updateAnnotation([note()], "n1", { note: "revised" });
    assert.deepEqual(
      { id: out[0].id, t: out[0].t, note: out[0].note, label: out[0].label },
      { id: "n1", t: 12.5, note: "revised", label: "pairing" },
    );
  });

  it("removes by id", () => {
    assert.deepEqual(removeAnnotation([note(), note({ id: "n2" })], "n1").map((n) => n.id), ["n2"]);
  });

  it("persists per take and reads back", () => {
    const store = fakeStore();
    saveAnnotations(store, "T2A/T2B", [note()]);
    saveAnnotations(store, "T1A/T1B", [note({ id: "t1", take: "T1A/T1B" })]);
    assert.deepEqual(loadAnnotations(store, "T2A/T2B").map((n) => n.id), ["n1"]);
    assert.deepEqual(loadAnnotations(store, "T1A/T1B").map((n) => n.id), ["t1"]);
    assert.deepEqual(loadAnnotations(store, "T3A/T3B"), []);
  });

  it("keeps unreadable stored notes untouched instead of overwriting them", () => {
    const store = fakeStore();
    store.setItem("mv-notes:T2A/T2B", "{not json");
    assert.throws(() => loadAnnotations(store, "T2A/T2B"));
    assert.equal(store.getItem("mv-notes:T2A/T2B"), "{not json");
  });
});

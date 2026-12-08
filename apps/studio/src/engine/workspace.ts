// Whole-workspace backup, the studio's answer to legacy's backupAll/restoreAll:
// one JSON envelope over every per-record edit, its undo history, the pose
// shelf and the autosaved sketch. Storage is injectable so this runs headless.
import {
  EDIT_PREFIX,
  HISTORY_PREFIX,
  loadEdits,
  loadHistory,
  parseStoredEdit,
  parseStoredHistory,
  saveEdits,
  saveHistory,
  type StoredEdit,
  type StoredHistory,
} from "./edits";
import { isSavedPose, loadPoses, savePoses, type SavedPose } from "./poses";
import { autosaveSketch, parseSketch, restoreSketch, type Sketch } from "./sketch";
import { loadVersions, parseVersions, saveVersions, VERSION_PREFIX, type Version } from "./versions";

export type Workspace = {
  app: "breakfloor.workspace";
  version: 1;
  edits: Record<string, StoredEdit>;
  history: Record<string, StoredHistory>;
  versions: Record<string, Version[]>;
  poses: SavedPose[];
  sketch: Sketch | null;
};

export const WORKSPACE_APP = "breakfloor.workspace";
export const WORKSPACE_VERSION = 1;

const defaultStore = (): Storage | null => (typeof localStorage === "undefined" ? null : localStorage);

// Ids are discovered from the storage keys themselves, so an entry is included
// exactly when its own loader would return it.
function collectIds(store: Storage | null, prefix: string): string[] {
  const ids: string[] = [];
  for (let i = 0; i < (store?.length ?? 0); i++) {
    const k = store?.key(i);
    if (k?.startsWith(prefix)) ids.push(k.slice(prefix.length));
  }
  return ids.sort();
}

export function collectWorkspace(store: Storage | null = defaultStore()): Workspace {
  const edits: Record<string, StoredEdit> = {};
  const history: Record<string, StoredHistory> = {};
  const versions: Record<string, Version[]> = {};
  for (const id of collectIds(store, EDIT_PREFIX)) {
    const e = loadEdits(id, store);
    if (e) edits[id] = e;
  }
  for (const id of collectIds(store, HISTORY_PREFIX)) {
    const h = loadHistory(id, store);
    if (h) history[id] = h;
  }
  for (const id of collectIds(store, VERSION_PREFIX)) {
    const v = loadVersions(id, store);
    if (v.length) versions[id] = v;
  }
  return {
    app: WORKSPACE_APP,
    version: WORKSPACE_VERSION,
    edits,
    history,
    versions,
    poses: loadPoses(store),
    sketch: restoreSketch(store),
  };
}

export function exportWorkspace(store: Storage | null = defaultStore()): string {
  return JSON.stringify(collectWorkspace(store));
}

// The envelope is checked once, then every entry goes through the same parser
// its own store uses on read: a backup never writes something a reload would
// reject.
export function parseWorkspace(text: string): { ok: true; workspace: Workspace } | { ok: false; error: string } {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: "not valid JSON" };
  }
  const w = raw as Partial<Workspace> | null;
  if (!w || w.app !== WORKSPACE_APP) return { ok: false, error: "not a breakfloor workspace" };
  if (w.version !== WORKSPACE_VERSION) return { ok: false, error: `unsupported workspace version ${String(w.version)}` };
  if (!w.edits || typeof w.edits !== "object" || Array.isArray(w.edits)) return { ok: false, error: "bad edits" };
  if (!w.history || typeof w.history !== "object" || Array.isArray(w.history)) return { ok: false, error: "bad history" };
  // Backups made before versions existed stay restorable: absent means none.
  if (w.versions !== undefined && (!w.versions || typeof w.versions !== "object" || Array.isArray(w.versions))) return { ok: false, error: "bad versions" };
  if (!Array.isArray(w.poses)) return { ok: false, error: "bad poses" };
  if (w.sketch !== null && w.sketch !== undefined) {
    const s = parseSketch(JSON.stringify(w.sketch));
    if (!s.ok) return { ok: false, error: `bad sketch: ${s.error}` };
  }
  const edits: Record<string, StoredEdit> = {};
  for (const [id, e] of Object.entries(w.edits)) {
    const v = parseStoredEdit(e);
    if (id && v) edits[id] = v;
  }
  const history: Record<string, StoredHistory> = {};
  for (const [id, h] of Object.entries(w.history)) {
    const v = parseStoredHistory(h);
    if (id && v) history[id] = v;
  }
  const versions: Record<string, Version[]> = {};
  for (const [id, arr] of Object.entries(w.versions ?? {})) {
    const v = parseVersions(arr);
    if (id && v.length) versions[id] = v;
  }
  return {
    ok: true,
    workspace: {
      app: WORKSPACE_APP,
      version: WORKSPACE_VERSION,
      edits,
      history,
      versions,
      poses: w.poses.filter(isSavedPose),
      sketch: w.sketch ?? null,
    },
  };
}

// Restore overwrites the keys named in the backup and leaves every other key
// alone: a backup is a snapshot of a workspace, not a wipe of this one.
export function restoreWorkspace(w: Workspace, store: Storage | null = defaultStore()): { edits: number; history: number; versions: number; poses: number; sketch: boolean } {
  let edits = 0;
  let history = 0;
  let versions = 0;
  for (const [id, e] of Object.entries(w.edits)) {
    if (saveEdits(id, e.joints, e.keys, e.curves ?? [], store)) edits++;
  }
  for (const [id, h] of Object.entries(w.history)) {
    if (saveHistory(id, h.joints, h.entries, store)) history++;
  }
  for (const [id, arr] of Object.entries(w.versions ?? {})) {
    if (saveVersions(id, arr, store)) versions++;
  }
  const poses = w.poses.filter(isSavedPose);
  const posesOk = savePoses(poses, store);
  const sketch = !!w.sketch && autosaveSketch(w.sketch, store);
  return { edits, history, versions, poses: posesOk ? poses.length : 0, sketch };
}

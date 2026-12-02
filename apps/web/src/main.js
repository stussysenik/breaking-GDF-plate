import { createBlankDoc, coerceToDanceDoc } from './state/doc.js';
import { createStore, createHistory } from './state/store.js';
import { AppShell } from './components/AppShell.js';

async function fetchJson(url) {
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.json();
}

function pickFromBundle(bundle, wanted) {
  if (!bundle?.records?.length) throw new Error('empty bundle');
  if (!wanted) return bundle.records[0];
  const needle = wanted.toLowerCase();
  return bundle.records.find(r => String(r.id||r.name||'').toLowerCase() === needle)
    || bundle.records.find(r => String(r.name||'').toLowerCase().includes(needle))
    || bundle.records[0];
}

async function loadInitial() {
  const q = new URLSearchParams(location.search);
  const record = q.get('record') || q.get('doc');
  try {
    if (record) {
      const data = await fetchJson(record);
      if (data?.schema === 'web-2' && Array.isArray(data.records)) {
        const rec = pickFromBundle(data, q.get('move'));
        return coerceToDanceDoc({ ...rec, schema: 'web-2-record' });
      }
      return coerceToDanceDoc(data);
    }
    return coerceToDanceDoc(await fetchJson('./library/toprock.breakfloor.json'));
  } catch (err) {
    console.error(err);
    try {
      const bundle = await fetchJson('./records.json');
      const rec = pickFromBundle(bundle, q.get('move'));
      return coerceToDanceDoc({ ...rec, schema: 'web-2-record' });
    } catch {}
  }
  return createBlankDoc({ name: 'Toprock' });
}

const doc = await loadInitial();
const store = createStore({
  doc,
  ui: { tab: 'Pose', playing: false, frame: 0, mode: 'local', selected: 'pelvis', cameraPreset: 'Track', bodyMode: 'Mannequin' },
});
store.history = createHistory(doc);
const app = new AppShell(store);
app.mount(document.getElementById('app'));
window.__bfStore = store;

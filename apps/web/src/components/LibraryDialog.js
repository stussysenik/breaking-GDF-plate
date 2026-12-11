import { coerceToDanceDoc } from '../state/doc.js';

export class LibraryDialog {
  constructor(store) {
    this.store = store;
    this.records = null;
    this.combo = [];
    this.el = document.createElement('dialog');
    this.el.className = 'library';
    this.el.addEventListener('click', (e) => {
      if (e.target === this.el) this.el.close();
    });
  }

  async open() {
    this.el.innerHTML = `
      <div class="library-head"><strong>Move library</strong><button data-close>Close</button></div>
      <div class="library-body muted">Loading records…</div>
      <div class="library-foot"><span class="combo-line muted">Combo empty</span><button data-clear>Clear</button><button data-solve disabled>Solve combo</button></div>`;
    this.el.querySelector('[data-close]').onclick = () => this.el.close();
    this.el.querySelector('[data-clear]').onclick = () => { this.combo = []; this.renderCombo(); };
    this.el.querySelector('[data-solve]').onclick = () => this.solveCombo();
    if (!this.el.open) this.el.showModal();
    try {
      this.records = this.records || (await fetchJson('./records.json')).records || [];
      this.renderList();
      this.renderCombo();
    } catch (err) {
      this.el.querySelector('.library-body').textContent = `Could not load records.json: ${err.message || err}`;
    }
  }

  renderList() {
    const body = this.el.querySelector('.library-body');
    body.innerHTML = '';
    body.className = 'library-body';
    if (!this.records.length) { body.textContent = 'No records in bundle.'; return; }
    const current = this.store.get().doc;
    for (const rec of this.records) {
      const gate = rec.gates?.gate1 || {};
      const pass = gate.status === 'PASS';
      const row = document.createElement('div');
      row.className = 'library-row' + (rec.name === current.name ? ' current' : '');
      const mu = Number(rec.meta?.grip?.mu_req ?? 0);
      const duration = Number(rec.frames || 0) / Number(rec.fps || 60);
      row.innerHTML = `
        <button class="library-load" type="button">
          <span class="library-name">${escapeHtml(rec.name || rec.id || 'Move')}</span>
          <span class="library-tags muted">${escapeHtml((rec.tags || []).join(' · '))}</span>
          <span class="badge ${pass ? 'pass' : 'fail'}">${pass ? 'PASS' : 'FAIL'}</span>
          <span class="library-stat mono">μ ${mu.toFixed(2)}</span>
          <span class="library-stat mono">${duration.toFixed(1)} s</span>
        </button>
        <button class="library-add" type="button" title="Append to combo">+</button>
      `;
      row.querySelector('.library-load').onclick = async () => { await this.loadRecord(rec); this.el.close(); };
      row.querySelector('.library-add').onclick = () => {
        if (this.combo.length >= 6) this.combo.shift();
        this.combo.push(rec.name);
        this.renderCombo();
      };
      body.append(row);
    }
  }

  async loadRecord(rec) {
    const doc = await this.docForRecord(rec);
    this.store.history.commit(doc);
    this.store.patch(s => ({ ...s, doc, ui: { ...s.ui, frame: 0, playing: false, selected: 'pelvis' } }));
  }

  async docForRecord(rec) {
    const moves = Array.isArray(rec.meta?.moves) ? rec.meta.moves.filter(Boolean) : [];
    if (moves.length > 1) {
      const docs = await Promise.all(moves.map(n => libraryDoc(n)));
      if (docs.every(Boolean)) return attachRecord(concatDocs(docs, `Combo · ${moves.join(' → ')}`), rec);
    }
    const doc = await libraryDoc(rec.name || rec.id);
    if (doc) return attachRecord(doc, rec);
    const baked = coerceToDanceDoc({ ...rec, schema: 'web-2-record' });
    baked.meta.body_from = 'record';
    return baked;
  }

  renderCombo() {
    const line = this.el.querySelector('.combo-line');
    const solve = this.el.querySelector('[data-solve]');
    if (!line || !solve) return;
    line.textContent = this.combo.length ? this.combo.join(' → ') : 'Combo empty';
    solve.disabled = this.combo.length < 2;
  }

  async solveCombo() {
    const state = this.store.get();
    const status = this.el.querySelector('.combo-line');
    if (state.ui.live === false) {
      status.textContent = 'Combo needs bf serve: run make dev, then reload this page';
      return;
    }
    status.textContent = 'Solving combo…';
    const q = state.ui.solve || { mass: state.doc.subject.mass_kg, height: state.doc.subject.height_mm, floor: 1.2, speed: 1.0, mode: 'projected', assist: 0, stiffness: 1 };
    const url = `./solve?mass=${encodeURIComponent(q.mass)}&height=${encodeURIComponent(q.height / 10)}&floor=${encodeURIComponent(q.floor)}&speed=${encodeURIComponent(q.speed)}&mode=${encodeURIComponent(q.mode)}&assist=${encodeURIComponent(q.assist)}&stiffness=${encodeURIComponent(q.stiffness)}&combo=${encodeURIComponent(this.combo.join(','))}`;
    try {
      const res = await fetch(url);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || res.statusText);
      const rec = data.records?.[0];
      if (!rec) throw new Error('empty combo bundle');
      const docs = await Promise.all(this.combo.map(n => libraryDoc(n)));
      const doc = docs.every(Boolean)
        ? attachRecord(concatDocs(docs, `Combo · ${this.combo.join(' → ')}`), rec)
        : coerceToDanceDoc({ ...rec, schema: 'web-2-record' });
      if (!docs.every(Boolean)) doc.meta.body_from = 'record';
      this.store.history.commit(doc);
      this.store.patch(s => ({ ...s, doc, ui: { ...s.ui, frame: 0, playing: false } }));
      this.el.close();
    } catch (err) {
      status.textContent = `Combo failed: ${err.message || err}`;
    }
  }
}

function concatDocs(docs, name) {
  const total = docs.reduce((sum, d) => sum + Number(d.duration_s), 0);
  const offsets = [];
  let acc = 0;
  for (const d of docs) { offsets.push(acc); acc += Number(d.duration_s); }
  const body = docs.flatMap((d, i) => d.tracks.body.map(k => ({ u: (offsets[i] + k.u * d.duration_s) / total, pose: k.pose }))).sort((a, b) => a.u - b.u);
  const camera = docs.flatMap((d, i) => d.tracks.camera.map(k => ({ ...k, u: (offsets[i] + k.u * d.duration_s) / total }))).sort((a, b) => a.u - b.u);
  const pins = docs.flatMap((d, i) => d.pins.map(p => ({ ...p, u0: (offsets[i] + p.u0 * d.duration_s) / total, u1: (offsets[i] + p.u1 * d.duration_s) / total })));
  const first = docs[0];
  return {
    ...first,
    id: first.id.replace(/-$/, '') + '-combo',
    name,
    duration_s: total,
    tracks: { body, camera },
    pins,
    compiled: null,
    meta: { ...first.meta, source: 'authored', body_from: 'tracks', updated_at: new Date().toISOString() },
  };
}

export function attachRecord(doc, rec) {
  const frames = Math.round(Number(doc.duration_s) * Number(doc.fps));
  const recFrames = Number(rec.frames || 0);
  const aligned = recFrames > 0 && Math.abs(frames - recFrames) <= Math.max(2, frames * 0.02);
  doc.compiled = {
    dirty: false,
    summary: { gates: rec.gates, meta: rec.meta, record: rec, frame_match: aligned ? 'exact' : 'ratio' },
    record: rec,
  };
  doc.meta = { ...(doc.meta || {}), body_from: 'tracks' };
  return doc;
}

async function libraryDoc(name) {
  const slug = String(name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  if (!slug) return null;
  try { return coerceToDanceDoc(await fetchJson(`./library/${slug}.breakfloor.json`)); } catch { return null; }
}

async function fetchJson(url) {
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.json();
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

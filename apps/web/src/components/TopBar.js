import { coerceToDanceDoc } from '../state/doc.js';

export class TopBar {
  constructor(store, app) {
    this.store = store; this.app = app;
    this.el = document.createElement('div');
    this.el.className = 'topbar';
  }
  render(state) {
    const d = state.doc;
    this.el.innerHTML = '';
    const name = document.createElement('div');
    name.innerHTML = `<strong>${escapeHtml(d.name)}</strong> <span class="muted mono">${escapeHtml(d.id)}.breakfloor.json</span> ${d.compiled?.dirty || !d.compiled ? '<span class="muted">· uncompiled</span>' : '<span class="muted">· compiled</span>'}`;
    const open = fileBtn('Open', async file => {
      const doc = coerceToDanceDoc(JSON.parse(await file.text()));
      this.store.history.commit(doc);
      this.store.patch(s => ({...s, doc, ui:{...s.ui, frame:0, playing:false}}));
    });
    const blank = btn('Blank', () => import('../state/doc.js').then(m => {
      const doc = m.createBlankDoc({ name:'Blank', height_mm:d.subject.height_mm, mass_kg:d.subject.mass_kg, bpm:d.bpm, fps:d.fps, duration_s:d.duration_s });
      this.store.history.commit(doc); this.store.patch(s => ({...s, doc, ui:{...s.ui, frame:0, playing:false}}));
    }));
    const play = btn(state.ui.playing ? 'Pause' : 'Play', () => this.store.patch(s => ({...s, ui:{...s.ui, playing:!s.ui.playing}})));
    const step = btn('Step', () => this.store.patch(s => ({...s, ui:{...s.ui, playing:false, frame:(Math.floor(s.ui.frame)+1)%total(s.doc)}})));
    const reset = btn('Reset', () => this.store.patch(s => ({...s, ui:{...s.ui, playing:false, frame:0}})));
    const cam = select(['Track','Front','Side','Plan','Force','Tripod'], state.ui.cameraPreset, v => this.store.patch(s => ({...s, ui:{...s.ui, cameraPreset:v}})));
    const body = select(['Mannequin','Wireframe','Both'], state.ui.bodyMode || 'Mannequin', v => this.store.patch(s => ({...s, ui:{...s.ui, bodyMode:v}})));
    const exportBtn = btn('Export', () => this.app.exportDialog.open());
    const theme = btn('Theme', () => {
      const dark = document.documentElement.dataset.theme !== 'dark';
      document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    });
    const spacer = document.createElement('div'); spacer.className = 'spacer';
    this.el.append(name, open, blank, play, step, reset, cam, body, spacer, theme, exportBtn);
  }
}
function total(doc) { return Math.max(1, Math.round(doc.duration_s * doc.fps)); }
function btn(label, onClick) { const b=document.createElement('button'); b.textContent=label; b.onclick=onClick; return b; }
function select(opts, value, onChange) { const s=document.createElement('select'); opts.forEach(o=>{const op=document.createElement('option'); op.value=o; op.textContent=o; op.selected=o===value; s.append(op);}); s.onchange=e=>onChange(e.target.value); return s; }
function fileBtn(label, onFile) {
  const l=document.createElement('label'); l.style.cursor='pointer'; l.style.border='1px solid var(--line)'; l.style.borderRadius='var(--radius)'; l.style.padding='4px 8px'; l.textContent=label;
  const i=document.createElement('input'); i.type='file'; i.accept='.json,.breakfloor.json'; i.style.display='none';
  i.onchange=async e=>{ const f=e.target.files?.[0]; if(f) await onFile(f); i.value=''; };
  l.append(i); return l;
}
function escapeHtml(s) { return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }

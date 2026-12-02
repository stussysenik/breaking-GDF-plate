import { markDirty } from '../state/doc.js';

export class TimelineDock {
  constructor(store) {
    this.store = store;
    this.el = document.createElement('div');
    this.el.className = 'timeline';
  }
  render(state) {
    const d = state.doc;
    const total = Math.max(1, Math.round(d.duration_s * d.fps));
    const u = (state.ui.frame % total) / Math.max(1, total - 1);
    this.el.innerHTML = '';
    const transport = document.createElement('div'); transport.className = 'transport';
    transport.innerHTML = `<span class="mono">${state.ui.frame}/${total-1}</span><span class="small">u ${u.toFixed(3)}</span><span class="small">${d.bpm} bpm</span>`;
    const lanes = document.createElement('div'); lanes.className = 'lanes';
    lanes.append(this.lane('Body', d.tracks.body, 'key', u));
    lanes.append(this.lane('Camera', d.tracks.camera, 'key camera', u));
    lanes.append(this.pinLane(d.pins, u));
    this.el.append(transport, lanes);
    this.el.onclick = (e) => {
      const track = e.target.closest('.track'); if (!track) return;
      const r = track.getBoundingClientRect();
      const uu = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
      const frame = Math.round(uu * (total - 1));
      this.store.patch(s => ({...s, ui:{...s.ui, frame, playing:false}}));
    };
  }
  lane(name, keys, cls, u) {
    const row = document.createElement('div'); row.className='lane';
    const label = document.createElement('div'); label.className='lane-name'; label.textContent = name;
    const track = document.createElement('div'); track.className='track';
    keys.forEach(k => { const el=document.createElement('div'); el.className=cls; el.style.left = `${(k.u||0)*100}%`; track.append(el); });
    const ph=document.createElement('div'); ph.className='playhead'; ph.style.left=`${u*100}%`; track.append(ph);
    row.append(label, track); return row;
  }
  pinLane(pins, u) {
    const row = document.createElement('div'); row.className='lane';
    const label = document.createElement('div'); label.className='lane-name'; label.textContent='Pins';
    const track = document.createElement('div'); track.className='track';
    pins.forEach(p => { const el=document.createElement('div'); el.className='key pin'; el.style.left=`${(p.u0||0)*100}%`; el.style.width=`${Math.max(0.5,((p.u1||0)-(p.u0||0))*100)}%`; track.append(el); });
    const ph=document.createElement('div'); ph.className='playhead'; ph.style.left=`${u*100}%`; track.append(ph);
    row.append(label, track); return row;
  }
  addKeyframe() {
    const s = this.store.get();
    const total = Math.max(1, Math.round(s.doc.duration_s * s.doc.fps));
    const u = (s.ui.frame % total) / Math.max(1, total - 1);
    const body = s.doc.tracks.body;
    const near = body.find(k => Math.abs(k.u - u) < 1e-3);
    const pose = near ? structuredClone(near.pose) : structuredClone(body[body.length-1].pose);
    const doc = structuredClone(s.doc);
    if (near) near.pose = pose; else doc.tracks.body.push({ u, pose });
    doc.tracks.body.sort((a,b)=>a.u-b.u);
    this.store.history.commit(markDirty(doc));
    this.store.patch(st => ({...st, doc}));
  }
}

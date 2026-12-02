import { markDirty } from '../state/doc.js';
import { renderPlateTab } from './PlateTab.js';

export class InspectorRail {
  constructor(store) {
    this.store = store;
    this.el = document.createElement('aside');
    this.el.className = 'inspector';
  }
  render(state) {
    const tab = state.ui.tab;
    this.el.innerHTML = '';
    const tabs = document.createElement('div'); tabs.className = 'tabs';
    for (const t of ['Pose','Camera','Plate']) {
      const b=document.createElement('button'); b.className='tab'+(t===tab?' active':''); b.textContent=t; b.onclick=()=>this.store.patch(s=>({...s, ui:{...s.ui, tab:t}})); tabs.append(b);
    }
    const panel = document.createElement('div'); panel.className='panel';
    if (tab === 'Pose') this.renderPose(panel, state);
    if (tab === 'Camera') this.renderCamera(panel, state);
    if (tab === 'Plate') renderPlateTab(panel, state, { patchSolve: (p)=>this.patchSolve(p), solvePlate: ()=>this.solvePlate() });
    this.el.append(tabs, panel);
  }
  renderPose(panel, state) {
    const d = state.doc; const subject = d.subject;
    panel.append(field('Name', inputText(d.name, v => this.patchDoc(doc => { doc.name=v; doc.id=v.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'') || 'dance'; return markDirty(doc); }))));
    panel.append(field('Height mm', inputNum(subject.height_mm, v => this.patchDoc(doc => { doc.subject.height_mm=v; return markDirty(doc); }))));
    panel.append(field('Mass kg', inputNum(subject.mass_kg, v => this.patchDoc(doc => { doc.subject.mass_kg=v; return markDirty(doc); }))));
    panel.append(field('BPM', inputNum(d.bpm, v => this.patchDoc(doc => { doc.bpm=v; return markDirty(doc); }))));
    panel.append(field('Duration s', inputNum(d.duration_s, v => this.patchDoc(doc => { doc.duration_s=Math.max(0.1,v); return markDirty(doc); }))));
    const selected = state.ui.selected;
    const info = document.createElement('div'); info.className='card small';
    info.textContent = `Selected: ${selected}. Drag viewport. Shift+drag=Z. K keyframe. P pin floor.`;
    panel.append(info);
    const pin = document.createElement('button');
    pin.textContent = 'Pin selected to floor';
    pin.onclick = () => this.addPin(state);
    panel.append(pin);
    const clearPins = document.createElement('button');
    clearPins.textContent = 'Clear selected pins';
    clearPins.onclick = () => this.patchDoc(doc => { doc.pins = (doc.pins||[]).filter(p => p.joint !== selected); return markDirty(doc); });
    panel.append(clearPins);
  }
  renderCamera(panel, state) {
    const d = state.doc;
    const c = document.createElement('div'); c.className='card small';
    c.textContent = `Preset: ${state.ui.cameraPreset}. Camera keyframes: ${d.tracks.camera.length}.`;
    panel.append(c);
    const add = document.createElement('button'); add.textContent = 'Add camera keyframe';
    add.onclick = () => this.addCameraKey(state);
    panel.append(add);
    const clear = document.createElement('button'); clear.textContent = 'Clear camera track';
    clear.onclick = () => this.patchDoc(doc => { doc.tracks.camera = []; return markDirty(doc); });
    panel.append(clear);
  }
  patchSolve(patch) { this.store.patch(s => ({...s, ui:{...s.ui, solve:{...(s.ui.solve||{mass:s.doc.subject.mass_kg,height:s.doc.subject.height_mm,floor:1.2,speed:1.0,mode:'projected',assist:0,stiffness:1}), ...patch}}})); }
  async solvePlate() {
    const s = this.store.get();
    const q = s.ui.solve || { mass:s.doc.subject.mass_kg,height:s.doc.subject.height_mm,floor:1.2,speed:1.0,mode:'projected',assist:0,stiffness:1 };
    this.store.patch(st => ({...st, ui:{...st.ui, plateStatus:'solving...'}}));
    try {
      const res = await fetch('/solve', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(s.doc) + '' , });
      // include query params via URL
    } catch {}
    try {
      const url = `/solve?mass=${encodeURIComponent(q.mass)}&height=${encodeURIComponent(q.height)}&floor=${encodeURIComponent(q.floor)}&speed=${encodeURIComponent(q.speed)}&mode=${encodeURIComponent(q.mode)}&assist=${encodeURIComponent(q.assist)}&stiffness=${encodeURIComponent(q.stiffness)}`;
      const res = await fetch(url, { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(s.doc) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || res.statusText);
      const rec = data.records?.[0];
      this.store.patch(st => {
        const doc = structuredClone(st.doc);
        doc.compiled = { dirty:false, summary:{ gates: rec?.gates, peak_bw: rec?.meta?.peak_bw, mu_req: rec?.meta?.grip?.mu_req, meta: rec?.meta?.angular }, record: rec };
        return {...st, doc, ui:{...st.ui, plateStatus:'ok'}};
      });
    } catch (err) {
      this.store.patch(st => ({...st, ui:{...st.ui, plateStatus:String(err.message||err)}}));
    }
  }
  addPin(state) {
    const joint = state.ui.selected;
    const allowed = ['l_hand','r_hand','l_elbow','r_elbow','l_shoulder','r_shoulder','chest','head','l_heel','l_toe','r_heel','r_toe'];
    if (!allowed.includes(joint)) return;
    const total = Math.max(1, Math.round(state.doc.duration_s * state.doc.fps));
    const u = (Math.floor(state.ui.frame) % total) / Math.max(1, total - 1);
    this.patchDoc(doc => { doc.pins.push({ joint, u0: Math.max(0,u-0.05), u1: Math.min(1,u+0.05), z_mode:'surface' }); return markDirty(doc); });
  }
  addCameraKey(state) {
    const preset = state.ui.cameraPreset;
    const total = Math.max(1, Math.round(state.doc.duration_s * state.doc.fps));
    const u = (Math.floor(state.ui.frame) % total) / Math.max(1, total - 1);
    const posByPreset = { Track:[2200,-2200,1700], Front:[0,-3200,1400], Side:[3200,0,1400], Plan:[0,0,3600], Force:[2200,-2200,1200], Tripod:[2400,-2900,1500] };
    const pos = posByPreset[preset] || posByPreset.Track;
    this.patchDoc(doc => { doc.tracks.camera.push({ u, pos, target:[0,0,500], fov:40, easing:'linear', preset }); doc.tracks.camera.sort((a,b)=>a.u-b.u); return markDirty(doc); });
  }
  patchDoc(fn) {
    const history = this.store.history;
    this.store.patch(s => {
      const doc = fn(structuredClone(s.doc));
      history?.commit(doc);
      return { ...s, doc };
    });
  }
}
function field(label, control) { const r=document.createElement('div'); r.className='row'; const l=document.createElement('label'); l.textContent=label; r.append(l,control); return r; }
function inputNum(value, onChange) { const i=document.createElement('input'); i.type='number'; i.step='any'; i.value=String(value); i.onchange=e=>onChange(Number(e.target.value)); return i; }
function inputText(value, onChange) { const i=document.createElement('input'); i.type='text'; i.value=String(value); i.onchange=e=>onChange(e.target.value); return i; }
function escapeHtml(s) { return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }

function select(opts, value, onChange) { const s=document.createElement('select'); opts.forEach(o=>{const op=document.createElement('option'); op.value=o; op.textContent=o; op.selected=o===value; s.append(op);}); s.onchange=e=>onChange(e.target.value); return s; }

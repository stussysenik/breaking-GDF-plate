import { buildPoseAt } from '../ik/rig25.js';
import { buildZip } from '../export/png_zip.js';
import { exportWebm } from '../export/video.js';

export class ExportDialog {
  constructor(store) {
    this.store = store;
    this.el = document.createElement('dialog');
    this.el.innerHTML = `<form method="dialog" class="panel" style="min-width:min(720px,92vw)">
      <div style="display:flex;gap:8px;align-items:center"><h3 style="margin:0">Export</h3><div class="spacer" style="flex:1"></div><button value="cancel">Close</button></div>
      <div class="small">Stage 1 exports: editable .breakfloor.json, deterministic WebM, PNG sequence ZIP.</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button id="exp-doc" value="default" type="button">.breakfloor.json</button>
        <button id="exp-webm" value="default" type="button">.webm</button>
        <button id="exp-zip" value="default" type="button">PNG ZIP</button>
      </div>
      <div class="small" id="exp-status"></div>
      <label class="small">Inspect JSON</label>
      <pre id="exp-pre" class="card mono small" style="max-height:280px;overflow:auto;white-space:pre-wrap"></pre>
    </form>`;
  }
  open() {
    const d = this.store.get().doc;
    this.el.querySelector('#exp-pre').textContent = JSON.stringify(d, null, 2);
    this.el.querySelector('#exp-status').textContent = '';
    this.el.querySelector('#exp-doc').onclick = () => download(`${d.id || 'dance'}.breakfloor.json`, JSON.stringify(d, null, 2), 'application/json');
    this.el.querySelector('#exp-webm').onclick = () => this.captureWebm();
    this.el.querySelector('#exp-zip').onclick = () => this.captureZip();
    this.el.showModal();
  }
  async captureZip() {
    const status = this.el.querySelector('#exp-status');
    try {
      status.textContent = 'Capturing frames…';
      const { files, doc } = await captureFrames(this.store.get().doc, (i,n)=> status.textContent = `Capturing ${i+1}/${n}`);
      const blob = await buildZip(files);
      downloadBlob(`${doc.id || 'dance'}-frames.zip`, blob);
      status.textContent = `Exported ${files.length} PNG frames.`;
    } catch (err) { status.textContent = String(err.message || err); console.error(err); }
  }
  async captureWebm() {
    const status = this.el.querySelector('#exp-status');
    try {
      status.textContent = 'Recording WebM…';
      const d = this.store.get().doc;
      const total = Math.max(1, Math.round(d.duration_s * d.fps));
      const { canvas, render, destroy } = await makeCapture(d);
      const blob = await exportWebm(canvas, total, d.fps, i => render(i));
      destroy();
      downloadBlob(`${d.id || 'dance'}.webm`, blob);
      status.textContent = `Exported ${total} frames.`;
    } catch (err) { status.textContent = String(err.message || err); console.error(err); }
  }
}

async function captureFrames(doc, progress) {
  const total = Math.max(1, Math.round(doc.duration_s * doc.fps));
  const { canvas, render, destroy } = await makeCapture(doc);
  const files = [];
  for (let i=0;i<total;i++) {
    await render(i); progress(i,total);
    const blob = await new Promise(r => canvas.toBlob(r, 'image/png'));
    const data = new Uint8Array(await blob.arrayBuffer());
    files.push({ name: `frame_${String(i).padStart(4,'0')}.png`, data });
  }
  destroy();
  return { files, doc };
}

async function makeCapture(doc) {
  const THREE = await import('three');
  const { createStage, applyTheme } = await import('../scene/stage.js');
  const { createCameraRig } = await import('../scene/camera_rig.js');
  const { createMannequin } = await import('../scene/mannequin.js');
  const canvas = document.createElement('canvas');
  canvas.width = 1440; canvas.height = 900;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(1440, 900, false);
  const scene = new THREE.Scene();
  const stage = createStage(renderer, scene);
  const rig = createCameraRig();
  rig.camera.aspect = 1440/900; rig.camera.updateProjectionMatrix();
  const mannequin = createMannequin(scene);
  const total = Math.max(1, Math.round(doc.duration_s * doc.fps));
  async function render(i) {
    const u = total <= 1 ? 0 : i / (total - 1);
    const kp = buildPoseAt(doc, u);
    applyTheme(scene, stage);
    mannequin.setMode('Mannequin');
    mannequin.update(kp, doc.pins, u);
    rig.update({ doc, ui:{ cameraPreset: 'Track' } }, u);
    renderer.render(scene, rig.camera);
  }
  function destroy() { renderer.dispose(); }
  return { canvas, render, destroy };
}

function download(name, text, type) { downloadBlob(name, new Blob([text], {type})); }
function downloadBlob(name, blob) { const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=name; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href), 1000); }

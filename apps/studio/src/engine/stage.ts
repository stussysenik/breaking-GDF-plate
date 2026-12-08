import * as THREE from "three";
import type { Bundle, RecordItem } from "../../../../packages/contracts/src/index";

export type Stage = {
  mount: (el: HTMLElement) => void;
  load: (bundle: Bundle, id?: string) => void;
  setFrame: (i: number) => void;
  play: () => void;
  pause: () => void;
  resize: () => void;
  getFrame: () => number;
  getTotal: () => number;
  isPlaying: () => boolean;
  destroy: () => void;
};

const BONES: [number, number][] = [
  [0, 1], [1, 2], [2, 3],
  [1, 4], [4, 5], [5, 6],
  [1, 7], [7, 8], [8, 9],
  [0, 10], [10, 11], [11, 12],
  [0, 13], [13, 14], [14, 15],
];

export function createStage(): Stage {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 10, 30000);
  camera.position.set(0, -2200, 1400);
  camera.up.set(0, 0, 1);
  camera.lookAt(0, 0, 850);

  scene.add(new THREE.AmbientLight(0xffffff, 0.95));
  const dir = new THREE.DirectionalLight(0xffffff, 0.65);
  dir.position.set(600, -800, 1600);
  scene.add(dir);

  const deck = new THREE.Group();
  scene.add(deck);
  const figure = new THREE.Group();
  scene.add(figure);
  const ghost = new THREE.Group();
  scene.add(ghost);

  let bundle: Bundle | null = null;
  let rec: RecordItem | null = null;
  let frame = 0;
  let playing = false;
  let raf = 0;
  let last = 0;
  let host: HTMLElement | null = null;

  function makeLine(color: number, opacity = 1): THREE.Line {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(6), 3));
    const m = new THREE.LineBasicMaterial({ color, transparent: opacity < 1, opacity });
    return new THREE.Line(g, m);
  }

  function drawDeck() {
    deck.clear();
    const size = bundle?.deck_mm ?? 904;
    const half = size / 2;
    const grid = new THREE.GridHelper(size, 3, 0x999999, 0xbbbbbb);
    grid.rotation.x = Math.PI / 2;
    deck.add(grid);
    const borderGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-half, -half, 0),
      new THREE.Vector3(half, -half, 0),
      new THREE.Vector3(half, half, 0),
      new THREE.Vector3(-half, half, 0),
      new THREE.Vector3(-half, -half, 0),
    ]);
    deck.add(new THREE.Line(borderGeo, new THREE.LineBasicMaterial({ color: 0x888888 })));
  }

  function kp(frameIndex: number): number[][] | null {
    const k = rec?.keypoints as number[][][] | undefined;
    if (!k || !k.length) return null;
    const i = Math.max(0, Math.min(k.length - 1, frameIndex));
    return k[i] ?? null;
  }

  function drawFigure(target: THREE.Group, frameIndex: number, color: number, opacity = 1) {
    target.clear();
    const pts = kp(frameIndex);
    if (!pts) return;
    for (const [a, b] of BONES) {
      const pa = pts[a], pb = pts[b];
      if (!pa || !pb) continue;
      const line = makeLine(color, opacity);
      const arr = line.geometry.getAttribute("position") as THREE.BufferAttribute;
      arr.setXYZ(0, pa[0], pa[1], pa[2]);
      arr.setXYZ(1, pb[0], pb[1], pb[2]);
      arr.needsUpdate = true;
      target.add(line);
    }
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      if (!p) continue;
      const m = new THREE.Mesh(
        new THREE.SphereGeometry(i === 1 ? 28 : 16, 10, 10),
        new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity }),
      );
      m.position.set(p[0], p[1], p[2]);
      target.add(m);
    }
  }

  function render() {
    renderer.render(scene, camera);
  }

  function show() {
    drawFigure(figure, frame, 0x17181a, 1);
    const ghostFrame = Math.max(0, frame - Math.max(1, Math.floor((rec?.fps ?? 30) / 5)));
    drawFigure(ghost, ghostFrame, 0x0f62fe, 0.18);
    render();
  }

  function tick(ts: number) {
    if (!playing) return;
    const fps = rec?.fps ?? 30;
    if (!last) last = ts;
    const dt = ts - last;
    if (dt >= 1000 / fps) {
      last = ts;
      const total = getTotal();
      frame = total > 1 ? (frame + 1) % total : 0;
      show();
    }
    raf = requestAnimationFrame(tick);
  }

  function getTotal() {
    return (rec?.keypoints as unknown[] | undefined)?.length ?? rec?.frames ?? 0;
  }

  function resize() {
    if (!host) return;
    const w = Math.max(100, host.clientWidth);
    const h = Math.max(280, host.clientHeight);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    render();
  }

  return {
    mount(el) {
      host = el;
      el.innerHTML = "";
      renderer.domElement.style.width = "100%";
      renderer.domElement.style.height = "100%";
      renderer.domElement.style.display = "block";
      el.appendChild(renderer.domElement);
      drawDeck();
      resize();
      show();
      window.addEventListener("resize", resize);
    },
    load(b, id) {
      bundle = b;
      rec = b.records.find((r) => r.id === id) ?? b.records[0] ?? null;
      frame = 0;
      last = 0;
      drawDeck();
      show();
    },
    setFrame(i) {
      frame = Math.max(0, Math.min(getTotal() - 1, i));
      show();
    },
    play() {
      if (playing || getTotal() < 2) return;
      playing = true;
      last = 0;
      raf = requestAnimationFrame(tick);
    },
    pause() {
      playing = false;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    },
    resize,
    getFrame: () => frame,
    getTotal,
    isPlaying: () => playing,
    destroy() {
      this.pause();
      window.removeEventListener("resize", resize);
      renderer.dispose();
      host = null;
    },
  };
}

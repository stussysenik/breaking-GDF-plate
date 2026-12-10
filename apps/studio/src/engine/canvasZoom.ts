// Zoom and pan for the small orthographic canvases: wheel zooms about the
// cursor, drag pans, double click resets. One shared view per canvas, applied
// as a 2D transform so the drawing code keeps its own millimetre mapping.
import type { Ref } from "vue";

export type ZoomView = { scale: number; x: number; y: number };
export const ZOOM_MIN = 0.5, ZOOM_MAX = 8;

export function attachZoom(el: HTMLCanvasElement, view: Ref<ZoomView>, redraw: () => void): () => void {
  let drag: { x: number; y: number } | null = null;
  const onWheel = (e: WheelEvent) => {
    e.preventDefault();
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) * (el.width / r.width);
    const py = (e.clientY - r.top) * (el.height / r.height);
    const scale = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, view.value.scale * Math.exp(-e.deltaY * 0.0015)));
    const k = scale / view.value.scale;
    view.value = { scale, x: px - (px - view.value.x) * k, y: py - (py - view.value.y) * k };
    redraw();
  };
  const onDown = (e: PointerEvent) => {
    drag = { x: e.clientX, y: e.clientY };
    try { el.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ }
  };
  const onMove = (e: PointerEvent) => {
    if (!drag) return;
    const k = el.width / el.getBoundingClientRect().width;
    view.value = { ...view.value, x: view.value.x + (e.clientX - drag.x) * k, y: view.value.y + (e.clientY - drag.y) * k };
    drag = { x: e.clientX, y: e.clientY };
    redraw();
  };
  const onUp = (e: PointerEvent) => {
    drag = null;
    try { el.releasePointerCapture(e.pointerId); } catch { /* never captured */ }
  };
  const onDouble = () => {
    view.value = { scale: 1, x: 0, y: 0 };
    redraw();
  };
  el.addEventListener("wheel", onWheel, { passive: false });
  el.addEventListener("pointerdown", onDown);
  el.addEventListener("pointermove", onMove);
  el.addEventListener("pointerup", onUp);
  el.addEventListener("dblclick", onDouble);
  return () => {
    el.removeEventListener("wheel", onWheel);
    el.removeEventListener("pointerdown", onDown);
    el.removeEventListener("pointermove", onMove);
    el.removeEventListener("pointerup", onUp);
    el.removeEventListener("dblclick", onDouble);
  };
}

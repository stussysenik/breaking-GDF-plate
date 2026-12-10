// The 3x3 force plate's tile layout in the deck frame, shared by the renderer
// and the activation attribution: T00 is (-pitch, -pitch), T04 the centre.
export const TILE_PITCH = 300;

export function tileCentre(t: number, pitch = TILE_PITCH): [number, number] {
  return [((t % 3) - 1) * pitch, (Math.floor(t / 3) - 1) * pitch];
}

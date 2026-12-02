export async function exportWebm(canvas, frames, fps, renderFrame) {
  if (typeof MediaRecorder === 'undefined') throw new Error('MediaRecorder unavailable');
  const mime = ['video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm'].find(m => MediaRecorder.isTypeSupported(m));
  if (!mime) throw new Error('WebM recording unsupported');
  const stream = canvas.captureStream(0);
  const track = stream.getVideoTracks()[0];
  const chunks = [];
  const rec = new MediaRecorder(stream, { mimeType: mime });
  rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
  const done = new Promise(resolve => rec.onstop = resolve);
  rec.start();
  for (let i=0;i<frames;i++) {
    await renderFrame(i);
    if (track.requestFrame) track.requestFrame();
    await new Promise(r => setTimeout(r, 0));
  }
  rec.stop();
  await done;
  return new Blob(chunks, { type: mime });
}

function monotoneTangents(times, values, periods) {
  const n = times.length, m = values.length / n;
  const out = new Array(values.length).fill(0);
  for (let c=0;c<m;c++) {
    const period = periods[c] || 0;
    const v = i => values[i*m+c];
    const delta = (i0,i1) => {
      const dt = times[i1]-times[i0];
      let dv = v(i1)-v(i0);
      if (period) dv = ((dv % period) + period) % period;
      if (period && dv > period/2) dv -= period;
      return dv / (dt || 1);
    };
    const endpointEqual = Math.abs(v(n-1)-v(0)) <= 1e-6 || (period && Math.abs(((v(n-1)-v(0))%period+period)%period) < 1e-6);
    for (let i=0;i<n;i++) {
      let t;
      if (i===0) t = endpointEqual ? delta(n-2,1) * 0.5 : delta(0,1);
      else if (i===n-1) t = endpointEqual ? delta(n-2,1) * 0.5 : delta(n-2,n-1);
      else {
        const d0 = delta(i-1,i), d1 = delta(i,i+1);
        t = d0*d1 <= 0 ? 0 : (d0+d1)/2;
        if (t !== 0) {
          const a = t/d0, b = t/d1;
          const s = a*a+b*b;
          if (s > 9) { const tau = 3/Math.sqrt(s); t = tau*d0; if (t/d1 !== tau) t = tau*d0; }
        }
      }
      out[i*m+c] = t;
    }
  }
  return out;
}

export function sampleHermite(keys, u, periods) {
  const sorted = keys.slice().sort((a,b)=>a.u-b.u);
  const times = sorted.map(k=>k.u);
  const width = sorted[0].values.length;
  const flat = [];
  for (const k of sorted) for (const v of k.values) flat.push(v);
  const tangents = monotoneTangents(times, flat, periods);
  if (u <= times[0]) return sorted[0].values.slice();
  if (u >= times[times.length-1]) return sorted[sorted.length-1].values.slice();
  let i = 0; while (i < times.length-2 && u > times[i+1]) i++;
  const t0 = times[i], t1 = times[i+1], dt = t1-t0 || 1;
  const w = (u-t0)/dt, w2=w*w, w3=w2*w;
  const h00=2*w3-3*w2+1, h10=w3-2*w2+w, h01=-2*w3+3*w2, h11=w3-w2;
  const out = new Array(width);
  for (let c=0;c<width;c++) {
    const p0=flat[i*width+c], p1=flat[(i+1)*width+c];
    const m0=tangents[i*width+c]*dt, m1=tangents[(i+1)*width+c]*dt;
    out[c]=h00*p0+h10*m0+h01*p1+h11*m1;
  }
  return out;
}

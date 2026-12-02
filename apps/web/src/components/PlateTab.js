export function renderPlateTab(panel, state, actions) {
  const d = state.doc; const compiled = d.compiled;
  const q = state.ui.solve || { mass:d.subject.mass_kg,height:d.subject.height_mm,floor:1.2,speed:1.0,mode:'projected',assist:0,stiffness:1 };
  const wrap = document.createElement('div'); wrap.className='panel'; wrap.style.padding='0';
  const controls = document.createElement('div'); controls.className='card'; controls.style.display='grid'; controls.style.gap='8px';
  controls.innerHTML = `<div><strong>Plate</strong> <span class="small">${compiled?.dirty || !compiled ? 'Uncompiled · Stage 2' : 'Compiled'}</span></div>`;
  controls.append(field('Mass kg', inputNum(q.mass, v=>actions.patchSolve({mass:v}))));
  controls.append(field('Height mm', inputNum(q.height, v=>actions.patchSolve({height:v}))));
  controls.append(field('Floor μ', inputNum(q.floor, v=>actions.patchSolve({floor:v}))));
  controls.append(field('Speed', inputNum(q.speed, v=>actions.patchSolve({speed:v}))));
  controls.append(field('Mode', select(['projected','mujoco_sim'], q.mode, v=>actions.patchSolve({mode:v}))));
  controls.append(field('Assist %', inputNum(q.assist, v=>actions.patchSolve({assist:v}))));
  controls.append(field('Stiffness', inputNum(q.stiffness, v=>actions.patchSolve({stiffness:v}))));
  const btn=document.createElement('button'); btn.textContent='Solve Plate'; btn.onclick=actions.solvePlate; controls.append(btn);
  const status=document.createElement('div'); status.className='small mono'; status.textContent=state.ui.plateStatus||''; controls.append(status);
  wrap.append(controls);
  const rec = compiled?.record;
  if (rec) {
    wrap.append(gateCards(rec.gates||{}));
    wrap.append(tileGrid(rec));
    wrap.append(sparkCard('H_z / μ_req', rec));
  } else {
    const info=document.createElement('div'); info.className='card small'; info.textContent='No compiled plate verdict for current doc.'; wrap.append(info);
  }
  panel.append(wrap);
}
function gateCards(gates){ const c=document.createElement('div'); c.className='card'; c.innerHTML='<div><strong>Gates</strong></div>'; ['gate1','gate2','gate3'].forEach(k=>{ const g=gates[k]||{}; const row=document.createElement('div'); row.className='small mono'; row.style.marginTop='6px'; row.textContent=`${k.toUpperCase()} ${g.status||'—'} ${g.reason? '· '+g.reason:''}`; c.append(row); }); return c; }
function tileGrid(rec){ const c=document.createElement('div'); c.className='card'; c.innerHTML='<div><strong>36 cells</strong></div>'; const grid=document.createElement('div'); grid.style.display='grid'; grid.style.gridTemplateColumns='repeat(6,1fr)'; grid.style.gap='3px'; grid.style.marginTop='8px'; const frame=rec.force?.[0]||[]; let max=1; for(const row of frame) for(const cell of row) max=Math.max(max, Number(cell)||0);
  for(let t=0;t<9;t++) for(let q=0;q<4;q++){ const v=Number(frame?.[t]?.[q]||0); const d=document.createElement('div'); d.title=`T${t}/Q${q} ${v.toFixed(1)}N`; d.style.height='18px'; d.style.background=`rgba(166,64,44,${Math.min(1,v/max)})`; d.style.border='1px solid var(--hairline)'; grid.append(d);} c.append(grid); return c; }
function sparkCard(title, rec){ const c=document.createElement('div'); c.className='card'; c.innerHTML=`<div><strong>${title}</strong></div>`; const svg=document.createElementNS('http://www.w3.org/2000/svg','svg'); svg.setAttribute('viewBox','0 0 300 60'); svg.style.width='100%'; svg.style.height='60px'; svg.style.marginTop='8px'; const mu=rec.mu_req||[]; const hz=(rec.spin||[]).map(s=>Number(s?.[2]||0)); const draw=(arr,color,yOff,scale)=>{ if(!arr.length) return; const max=Math.max(1e-6,...arr.map(v=>Math.abs(Number(v)||0))); let p=''; arr.forEach((v,i)=>{ const x=300*i/Math.max(1,arr.length-1); const y=yOff - (Number(v)||0)/max*scale; p+=`${i?'L':'M'}${x.toFixed(1)},${y.toFixed(1)} `; }); const path=document.createElementNS('http://www.w3.org/2000/svg','path'); path.setAttribute('d',p); path.setAttribute('fill','none'); path.setAttribute('stroke',color); path.setAttribute('stroke-width','1.5'); svg.append(path); }; draw(hz,'#2f5f9f',30,20); draw(mu,'#a6402c',55,20); c.append(svg); return c; }
function field(label, control) { const r=document.createElement('div'); r.className='row'; const l=document.createElement('label'); l.textContent=label; r.append(l,control); return r; }
function inputNum(value, onChange) { const i=document.createElement('input'); i.type='number'; i.step='any'; i.value=String(value); i.onchange=e=>onChange(Number(e.target.value)); return i; }
function select(opts, value, onChange) { const s=document.createElement('select'); opts.forEach(o=>{const op=document.createElement('option'); op.value=o; op.textContent=o; op.selected=o===value; s.append(op);}); s.onchange=e=>onChange(e.target.value); return s; }

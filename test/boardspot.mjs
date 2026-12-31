// Points per board at a spot: the same waves, half of them ridden by following the lights. SPOT [WAVES]
const d='../docs/js'; const { Wave, SPOTS, going } = await import(d+'/wave.js'), { Ride, Bot } = await import(d+'/ride.js'), { BOARDS, wax } = await import(d+'/boards.js');
const seeded = k => { let s = k * 7919; return () => (s = s * 16807 % 2147483647) / 2147483647; }, D=1/90, N=+process.argv[3]||80, spot=process.argv[2], o=[];
for (const id in BOARDS) { wax(id); const c=[]; let falls=0, tube=0, v=0;
 for (let k=1;k<=N;k++){ const sp=SPOTS[spot], w=new Wave(sp.other?going(sp,k%2===0):sp,seeded(k)), b=new Bot(seeded(k)), r=new Ride(w); let rest=0, lights=k%4<2;
  for(let i=0;i<90*70&&!['wipe','out'].includes(r.state);i++){ let x={...b.input(r),sign:false}; if(lights&&r.state==='ride'&&!r.tubed&&w.hollowS(r.s+w.H*2.5)<.6&&!w.closing){ x={x:0,y:r.s/w.H<1.2?1:0,act:false}; if(!r.call&&(rest+=D)>.5){x.call=r.fits[0]||'';rest=0;} } r.step(D,x); if(r.tubed)tube+=D; v=Math.max(v,r.v);} if(r.state==='wipe')falls++; c.push(r.cash + (r.line ? r.line.cash * r.times : 0)); }
 const m=c.reduce((a,b)=>a+Math.sqrt(b),0)/N, sd=Math.sqrt(c.reduce((a,b)=>a+(Math.sqrt(b)-m)**2,0)/N/N); o.push([id,(m*m/1000).toFixed(1)+'±'+(2*m*sd/1000).toFixed(1),'falls',falls,'tube',(tube/N).toFixed(1)].join(' ')); }
console.log(spot.padEnd(10), o.join(' | '));

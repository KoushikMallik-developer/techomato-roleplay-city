// node close.mjs name g h1,h2 rys own hc
const V='./'; const { stage, person } = await import(V+'figures.js'); const { THREE, shot } = await import(V+'headless.js'); const { pack } = await import(V+'../../shared/looks.js');
const [,,name,g,hs,rys='.45',own='',hc='0',top='tee',per='5']=process.argv, H=hs.split(',').flatMap(h=>rys.split(',').map(r=>[h,+r])), step=.42, cols=Math.min(+per,H.length), rows=Math.ceil(H.length/cols), W=cols*380, hh=.5, h=Math.round(380*hh/step)*rows;
const { renderer }=await import(V+'headless.js'); const S=stage(cols*380,h,{tier:'studio'}); S.r.autoClear=false; S.r.clear();
const cy=(g==='m'?1.60:1.49);
const P=[]; for (const [i,[hair,ry]] of H.entries()) { const p=await person(S,{look:pack({g,own:own===''?(g==='m'?7:10):+own,skin:4,hair,hc:+hc,ht:+hc}),ry,g,move:g==='f'?'idle_f':'idle',at:[(i%cols-(cols-1)/2)*step*3,0,-Math.floor(i/cols)*6],wear:top?{top:{n:top,a:'#7f8ea0',b:'#7f8ea0'}}:{}}); P.push(p); }
S.r.setScissorTest(true); for (const [i] of H.entries()) { const x=(i%cols), y=Math.floor(i/cols), h1=h/rows; S.r.setViewport(x*380,h-(y+1)*h1,380,h1); S.r.setScissor(x*380,h-(y+1)*h1,380,h1); const c=new THREE.PerspectiveCamera(13,380/h1,.1,60), px=(x-(cols-1)/2)*step*3, pz=-y*6; P.forEach((q,j)=>{q.root.visible=j===i;}); c.position.set(px,cy+.03,pz+2.3); c.lookAt(px,cy,pz); S.r.render(S.s,c); }
await shot(S.r,`/tmp/shots/${name}.png`); process.exit(0);

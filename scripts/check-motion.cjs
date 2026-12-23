// Animation health check. Build, run `npx astro preview --port 4321`, then `node scripts/check-motion.cjs`.
// Scrolls every page at phone, desktop and reduced-motion settings and reports anything left hidden, stuck counters, sideways scroll and console errors.
// On After hours it also checks each hobby's themed scene: drawn (not blank), animating, and still under reduced motion.
const {chromium}=require('playwright');
const BASE='http://localhost:4321';
const PAGES=['/','/experience/','/experience/altera/','/teams/','/teams/hpvdt/','/academic/','/personal/','/projects/fpga-synthesizer/','/projects/ssb-demodulator/','/projects/christmas_ornament/','/projects/this-website/','/experience/edl/','/outside/','/journal/'];
const HIDDEN=`(() => {
  const sel='[data-split],[data-rise],[data-reveal],[data-credits]>*,[data-pile]>*,[data-develop] .frame:not(.blank)';
  const bad=[];
  document.querySelectorAll(sel).forEach(el=>{
    const r=el.getBoundingClientRect(); if(!r.width) return;
    let o=1,n=el; while(n&&n!==document.body){o*=+getComputedStyle(n).opacity;n=n.parentElement}
    if(o<0.5) bad.push((el.className||el.tagName)+' opacity '+o.toFixed(2)); const cp=getComputedStyle(el).clipPath; if(cp&&cp!=='none')bad.push('clip '+cp);
  });
  document.querySelectorAll('[data-split] .line, [data-split] div[style]').forEach(l=>{const t=getComputedStyle(l).transform; if(t!=='none'&&!/matrix\\(1, 0, 0, 1, 0, 0\\)/.test(t)){const m=t.match(/-?[\\d.]+/g);if(m&&Math.abs(+m[5])>2)bad.push('split line stuck '+t)}});
  document.querySelectorAll('[data-count]').forEach(el=>{if(el.textContent.trim()!==el.dataset.count)bad.push('count '+el.textContent+' != '+el.dataset.count)});
  return bad.slice(0,12);
})()`;
async function scrollThrough(p,step=350){const H=await p.evaluate(()=>document.documentElement.scrollHeight);for(let y=0;y<H+900;y+=step){await p.mouse.wheel(0,step);await p.waitForTimeout(90);}await p.waitForTimeout(1800);}
(async()=>{
  const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist']});
  const report=[];
  for (const [w,h,tag,rm] of [[1440,900,'desktop',false],[390,844,'phone',false],[1440,900,'reduced',true]]){
    const ctx=await b.newContext({viewport:{width:w,height:h},reducedMotion:rm?'reduce':'no-preference'});
    const p=await ctx.newPage(); const errs=[];
    p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>{if(m.type()==='error'&&!/TUNNEL|net::/.test(m.text()))errs.push(m.text())});
    for(const url of PAGES){
      await p.goto(BASE+url); await p.waitForTimeout(700);
      await p.mouse.move(w*0.6,h*0.5);
      const pre=await p.evaluate(()=>({lenis:document.documentElement.classList.contains('lenis'),canvases:[...document.querySelectorAll('canvas[data-signal]')].map(c=>c.dataset.renderer||'?'),scenes:document.querySelectorAll('canvas[data-scene]').length}));
      await scrollThrough(p);
      const bad=await p.evaluate(HIDDEN);
      const sx=await p.evaluate(()=>document.documentElement.scrollWidth);
      report.push(`[${tag}] ${url} lenis=${pre.lenis} canvases=${pre.canvases.length} scenes=${pre.scenes} scrollW=${sx} ${bad.length?'STUCK: '+bad.join(' | '):'ok'}`);
    }
    // After hours scenes: each canvas[data-scene] must have ink on it, and must animate unless motion is reduced.
    await p.goto(BASE+'/outside/'); await p.waitForTimeout(600);
    const sceneIds=await p.evaluate(()=>[...document.querySelectorAll('canvas[data-scene]')].map(c=>c.parentElement.id));
    const sceneReport=[];
    for(const id of sceneIds){
      await p.evaluate(id=>document.getElementById(id).scrollIntoView(),id); await p.waitForTimeout(500);
      const probe=()=>p.evaluate(id=>{const c=document.querySelector('#'+id+' canvas[data-scene]');const g=c.getContext('2d');const d=g.getImageData(0,0,c.width,c.height).data;let ink=0;for(let i=3;i<d.length;i+=4*97)if(d[i]>20)ink++;return{kind:c.dataset.scene,frames:+c.dataset.frames||0,ink}},id);
      const a=await probe(); await p.waitForTimeout(700); const b2=await probe();
      const moving=b2.frames>a.frames;
      const ok=a.ink>0 && (rm?!moving:moving);
      sceneReport.push(`${b2.kind}${ok?'':' BAD(ink='+a.ink+' frames '+a.frames+'→'+b2.frames+')'}`);
    }
    report.push(`[${tag}] /outside/ scenes: ${sceneReport.join(', ')||'NONE'}`);
    // Jump straight to the bottom (keyboard End / fast flick) and check the home page.
    await p.goto(BASE+'/'); await p.waitForTimeout(600); await p.keyboard.press('End'); await p.waitForTimeout(2500);
    report.push(`[${tag}] home after End key: ${(await p.evaluate(HIDDEN)).join(' | ')||'ok'}`);
    // View transition: client-side nav from home to a tab and back.
    await p.goto(BASE+'/'); await p.waitForTimeout(600);
    await p.click('header nav a[href="/outside/"]'); await p.waitForURL('**/outside/'); await p.waitForTimeout(1200);
    const y0=await p.evaluate(()=>scrollY);
    await p.hover('.chips a >> nth=1'); await p.waitForTimeout(300);
    const wave=await p.evaluate(()=>document.querySelector('#outside-signal')?.dataset.wave);
    await scrollThrough(p);
    report.push(`[${tag}] nav→/outside/ scrollY at arrival=${y0} hover wave=${wave} ${(await p.evaluate(HIDDEN)).join(' | ')||'ok'}`);
    await p.goBack(); await p.waitForTimeout(1200); await scrollThrough(p);
    report.push(`[${tag}] back→home ${(await p.evaluate(HIDDEN)).join(' | ')||'ok'}`);
    report.push(`[${tag}] errors: ${JSON.stringify([...new Set(errs)])}`);
    await ctx.close();
  }
  console.log(report.join('\n')); await b.close();
})();

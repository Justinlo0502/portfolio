// Animation health check. Build, run `npx astro preview --port 4321`, then `node scripts/check-motion.cjs`.
// Scrolls every page at phone, desktop and reduced-motion settings and reports anything left hidden, stuck counters, sideways scroll and console errors.
// It also watches every split title frame by frame and reports titles whose reveal never visibly played
// ("no reveal": the lines were never seen low in their masks) or that flashed at full size before splitting.
const {chromium}=require('playwright');
const BASE=process.env.BASE||'http://localhost:4321';
const PAGES=['/','/experience/','/experience/altera/','/teams/','/teams/hpvdt/','/academic/','/personal/','/projects/fpga-synthesizer/','/outside/','/journal/'];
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
// Runs in the page before its scripts. For every [data-split] title, remember the lowest its first line was
// seen in its mask while on screen (as a share of line height), whether its reveal finished on screen or out of
// sight (a title you jumped past is completed off screen, which is fine), and whether it was ever on screen
// visible but not yet split.
const WATCH=`(()=>{const seen=new WeakMap();window.__titles=seen;
  const tick=()=>{document.querySelectorAll('[data-split]').forEach(el=>{
    const s=seen.get(el)||{low:0,flash:false,done:false,doneInView:false};const line=el.querySelector(':scope > div > div');
    const r=el.getBoundingClientRect();const inView=r.width&&r.top<innerHeight&&r.bottom>0;
    if(line){const m=getComputedStyle(line).transform.match(/-?[\\d.]+/g);const y=m?(+m[5])/(line.offsetHeight||1):0;
      if(inView)s.low=Math.max(s.low,y);if(!s.done&&y<0.02){s.done=true;s.doneInView=!!inView;}}
    else if(inView&&getComputedStyle(el).visibility==='visible'&&!('morphed' in el.dataset))s.flash=true;
    seen.set(el,s);});requestAnimationFrame(later)};
  // Sample after every other frame callback (GSAP's included) has run, so we see what was actually painted.
  const later=()=>setTimeout(tick,0);requestAnimationFrame(later)})()`;
// Titles on the current page whose entrance didn't show. Skipped with reduced motion and for titles that morphed in.
const TITLES=`(() => {
  if(matchMedia('(prefers-reduced-motion: reduce)').matches) return [];
  const bad=[];
  document.querySelectorAll('[data-split]').forEach(el=>{
    const s=window.__titles.get(el); const name=el.textContent.trim().slice(0,28);
    if('morphed' in el.dataset){ if(getComputedStyle(el).visibility!=='visible') bad.push('morphed title hidden: '+name); return; }
    if(!s||(s.low<0.5&&!(s.done&&!s.doneInView))) bad.push('no reveal: '+name+(s?' (lowest '+Math.round(s.low*100)+'%)':''));
    if(s&&s.flash) bad.push('flashed before split: '+name);
  });
  return bad.slice(0,12);
})()`;
const check=async(p)=>[...await p.evaluate(HIDDEN),...await p.evaluate(TITLES)];
async function scrollThrough(p,step=350){const H=await p.evaluate(()=>document.documentElement.scrollHeight);for(let y=0;y<H+900;y+=step){await p.mouse.wheel(0,step);await p.waitForTimeout(90);}await p.waitForTimeout(1800);}
(async()=>{
  const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist']});
  const report=[];
  // ONLY=phone (or desktop, reduced) runs one setting.
  for (const [w,h,tag,rm] of [[1440,900,'desktop',false],[390,844,'phone',false],[1440,900,'reduced',true]].filter(m=>!process.env.ONLY||m[2]===process.env.ONLY)){
    const ctx=await b.newContext({viewport:{width:w,height:h},reducedMotion:rm?'reduce':'no-preference'});
    await ctx.addInitScript(WATCH);
    // Pages take a moment to arrive on the live site. The view transition holds painting while the next page
    // downloads, which is what used to swallow title reveals, so add that wait here too (LATENCY=ms, default 400).
    await ctx.route(r=>r.pathname.endsWith('/'),async route=>{await new Promise(z=>setTimeout(z,+(process.env.LATENCY??400)));route.continue()});
    const p=await ctx.newPage(); const errs=[];
    p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>{if(m.type()==='error'&&!/TUNNEL|net::/.test(m.text()))errs.push(m.text())});
    for(const url of PAGES){
      await p.goto(BASE+url); await p.waitForTimeout(700);
      await p.mouse.move(w*0.6,h*0.5);
      const pre=await p.evaluate(()=>({lenis:document.documentElement.classList.contains('lenis'),canvases:[...document.querySelectorAll('canvas[data-signal]')].map(c=>c.dataset.renderer||'?')}));
      await scrollThrough(p);
      const bad=await check(p);
      const sx=await p.evaluate(()=>document.documentElement.scrollWidth);
      report.push(`[${tag}] ${url} lenis=${pre.lenis} canvases=${pre.canvases.length} scrollW=${sx} ${bad.length?'STUCK: '+bad.join(' | '):'ok'}`);
    }
    // Jump straight to the bottom (keyboard End / fast flick) and check the home page.
    await p.goto(BASE+'/'); await p.waitForTimeout(600); await p.keyboard.press('End'); await p.waitForTimeout(2500);
    report.push(`[${tag}] home after End key: ${(await check(p)).join(' | ')||'ok'}`);
    // View transition: client-side nav from home to a tab and back.
    await p.goto(BASE+'/'); await p.waitForTimeout(600);
    await p.click('header nav a[href="/outside/"]'); await p.waitForURL('**/outside/'); await p.waitForTimeout(1200);
    const y0=await p.evaluate(()=>scrollY);
    await p.hover('.chips a >> nth=1'); await p.waitForTimeout(300);
    const wave=await p.evaluate(()=>document.querySelector('#outside-signal')?.dataset.wave);
    await scrollThrough(p);
    report.push(`[${tag}] nav→/outside/ scrollY at arrival=${y0} hover wave=${wave} ${(await check(p)).join(' | ')||'ok'}`);
    await p.goBack(); await p.waitForTimeout(1200); await scrollThrough(p);
    report.push(`[${tag}] back→home ${(await check(p)).join(' | ')||'ok'}`);
    // Section tabs one after another (each title must slide in after the page change), then Back.
    for(const href of ['/experience/','/teams/','/academic/']){
      await p.click(`header nav a[href="${href}"]`); await p.waitForURL('**'+href); await scrollThrough(p);
      report.push(`[${tag}] nav→${href} ${(await check(p)).join(' | ')||'ok'}`);
    }
    await p.goBack(); await p.waitForURL('**/teams/'); await scrollThrough(p);
    report.push(`[${tag}] back→/teams/ ${(await check(p)).join(' | ')||'ok'}`);
    // Project title morphs from the Academic spread into the project page: it must stay visible, with no second reveal.
    await p.goto(BASE+'/academic/'); await p.waitForTimeout(800);
    await p.click('main .look a.cta >> nth=0'); await p.waitForURL('**/projects/**'); await p.waitForTimeout(1500);
    const morphed=await p.evaluate(()=>!!document.querySelector('main [data-split][data-morphed]'));
    report.push(`[${tag}] spread→project morphed=${morphed} ${(await check(p)).join(' | ')||'ok'}`);
    await p.goBack(); await p.waitForURL('**/academic/'); await p.waitForTimeout(800); await scrollThrough(p);
    report.push(`[${tag}] back→/academic/ ${(await check(p)).join(' | ')||'ok'}`);
    report.push(`[${tag}] errors: ${JSON.stringify([...new Set(errs)])}`);
    await ctx.close();
  }
  console.log(report.join('\n')); await b.close();
})();

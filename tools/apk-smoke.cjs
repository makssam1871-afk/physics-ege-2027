// Launch the actual offline bundle extracted from an APK; NOT an Android runtime test.
const {execFileSync} = require('node:child_process');
const os=require('node:os'),path=require('node:path'),{pathToFileURL}=require('node:url');
const root=require('node:fs').mkdtempSync(path.join(os.tmpdir(),'apk-ege-'));
const entry=pathToFileURL(path.join(root,'assets/trainer/index.html')).href;
execFileSync('unzip',['-qo',path.resolve(process.argv[2]||'physics-ege-2025-preview.apk'),'assets/trainer/*','-d',root]);
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('fs');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});const c=await b.newContext({isMobile:true,hasTouch:true,viewport:{width:360,height:740},offline:true});const p=await c.newPage();const fail=[],measure=[];p.on('pageerror',e=>fail.push(e.message));p.on('request',r=>{if(!/^(file|blob|data):/.test(r.url()))fail.push(r.url())});p.setDefaultTimeout(5500);
for(const path of ['', 'q/10401/twin/practice','q/1057/twin/guided','lab/lc-circuit','lab/buoyancy-bench','lab/pendulum-bench','recipes','exam']){
 await p.goto(entry+'#'+path);await p.locator('main').waitFor();await p.waitForTimeout(180);
 const record=await p.evaluate(()=>{const main=document.querySelector('main'), active=[...main.querySelectorAll('button')].map(e=>({text:e.innerText.slice(0,26),r:e.getBoundingClientRect()})).filter(b=>b.r.width*b.r.height>0);return {route:location.hash,heading:main.innerText.trim().slice(0,46),width:document.documentElement.scrollWidth,total:active.length,under44:active.filter(v=>Math.min(v.r.width,v.r.height)<44).length,under24:active.filter(v=>Math.min(v.r.width,v.r.height)<24).length}});assert(record.width<=361);measure.push(record);
 if(path==='lab/lc-circuit'){
 const lab=p.locator('.live-experiment:visible');await lab.getByRole('button',{name:'Запустить опыт'}).tap();await p.waitForFunction(()=>+document.querySelector('[data-kind="lc"]').dataset.time>0.5);await lab.getByRole('button',{name:'Пауза опыта'}).tap();
 const ctrl=lab.locator('.scene-handle');const phase=await ctrl.getAttribute('aria-valuenow');assert(+phase>0);assert.equal(phase,await p.locator('.precise-controls input[aria-label*="t/T"]').inputValue());record.pausedPhase=phase;}
}
assert.deepEqual(fail,[]);fs.writeFileSync('qa/offline-assets.json',JSON.stringify({measure,fail},null,2));console.log(measure.map(m=>[m.route,m.heading,m.total,m.under44,m.under24,m.pausedPhase]));await b.close();fs.rmSync(root,{recursive:true,force:true});})().catch(e=>{console.error(e);process.exit(1)});

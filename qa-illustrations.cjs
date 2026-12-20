const { chromium }=require('playwright'),fs=require('fs'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||require("child_process").execSync("command -v chromium").toString().trim(),args:['--no-sandbox']});const p=await b.newPage(),errors=[];
 p.setDefaultTimeout(6000);p.on('pageerror',e=>errors.push(e.message));p.on('requestfailed',r=>errors.push(r.url()));p.on('request',r=>{if(!/^(http:\/\/127\.0\.0\.1:8765\/|data:|file:)/.test(r.url()))errors.push(r.url())});
 const qs=JSON.parse(fs.readFileSync('source-data/questions.json'));let checked=0,viewer=0;
 const trigger=p.locator('.condition-card .source-figure:visible'),dlg=p.locator('.figure-zoom-backdrop:visible');
 async function go(id,v='main'){await p.goto(`http://127.0.0.1:8765/#q/${id}/${v}/practice`);await p.locator('.condition-card:visible').waitFor()}
 for(const width of [320,390]){
  await p.setViewportSize({width,height:844});
  for(const q of qs) for(const [v,d] of [['main',q],['twin',q.walkthrough.twin]]) if(d.figure?.svg){
   await go(q.id,v);await trigger.waitFor();assert.equal(await trigger.locator('svg').count(),1);
   assert(await trigger.evaluate((el,svg)=>{const actual=el.querySelector('svg');return actual.getAttribute('aria-label')===new DOMParser().parseFromString(svg,'image/svg+xml').documentElement.getAttribute('aria-label') && actual.getBoundingClientRect().width>0 && document.documentElement.scrollWidth<=innerWidth+1},d.figure.svg),q.id+' '+v);checked++;
  }
 }
 assert.equal(checked,98);
 for(const width of [320,390,1440]){
  await p.setViewportSize({width,height:900});await go(2273);assert.equal(await trigger.count(),0);
  for(const id of [1001,10401,1045,2171,2479,1054]){
   await go(id,'twin');await trigger.press('Enter');await dlg.waitFor();assert.equal(await dlg.getAttribute('aria-modal'),'true');
   for(let i=0;i<3;i++)await dlg.getByRole('button',{name:'Увеличить масштаб рисунка'}).click();
   assert((await dlg.innerText()).includes('300%'));await p.waitForFunction(()=>{const e=document.querySelector('.figure-pan');return e.scrollWidth>e.clientWidth*2});
   assert(await dlg.locator('.figure-pan').evaluate(e=>{e.scrollLeft=130;return e.scrollLeft>0}));
   await dlg.getByRole('button',{name:'По ширине'}).click();assert((await dlg.innerText()).includes('100%'));
   await p.keyboard.press('Escape');await dlg.waitFor({state:'detached'});assert(await trigger.evaluate(e=>e===document.activeElement));viewer++;
  }
 }
 await p.goto('file://'+__dirname+'/web/index.html#q/1013/main/practice');await trigger.click();await dlg.waitFor();assert(await p.evaluate(()=>window.appBack()));await dlg.waitFor({state:'detached'});assert.equal(await p.evaluate(()=>location.hash),'#q/1013/main/practice');
 assert.deepEqual(errors,[]);fs.writeFileSync('qa/illustrations-report.json',JSON.stringify({checked,viewer,errors}));await b.close();console.log('ILLUSTRATIONS PASS',checked,viewer);
})().catch(e=>{console.error(e);process.exit(1)});

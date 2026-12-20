const {chromium}=require('playwright'), assert=require('node:assert/strict'), fs=require('fs');
const bank=JSON.parse(fs.readFileSync('source-data/questions.json'));
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||require("child_process").execSync("command -v chromium").toString().trim(),args:['--no-sandbox']});
 const p=await browser.newPage(), errors=[]; p.on('pageerror', e=>errors.push(e.message)); p.setDefaultTimeout(6500);
 let steps=0,writeups=0;
 const go=async path=>{await p.goto('http://127.0.0.1:8765/#q/'+path);await p.locator('.answer-card:visible').waitFor()};
 const layout=async()=>{assert.equal(await p.locator('.katex-error:visible').count(),0);assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'overflow '+p.url())};
 for(const width of [320,390]) {
  await p.setViewportSize({width,height:844});await go('1001/main/practice');await p.evaluate(()=>localStorage.clear());await p.reload();
  for(const id of [1026,1045,1054,1055,1057,1064,2272,2274,2479,10611,2581,10401]) {
   const t=bank.find(q=>q.id===id).walkthrough.twin;
   await go(`${id}/twin/guided`);
   for(const [i,s] of t.steps.entries()) {
    const card=p.locator('.answer-card:visible');
    await card.getByRole('button',{name:'Подсказка',exact:true}).click();
    await card.getByRole('button',{name:'Объяснить проще',exact:true}).click();await layout();
    await card.locator(`[data-option-index="${s.ask.options.findIndex(o=>o.correct)}"]`).click();
    await p.waitForFunction(({id,i})=>window.__readState().runs[id+':twin']?.passed?.[i],{id,i});
    await card.locator('.step-explanation-box').waitFor();await layout();
    await card.locator('button.next-button.primary').click();steps++;
   }
   await p.getByRole('heading',{name:'Разбор завершён.'}).waitFor();
   await p.locator('.solution-writeup summary').click();await layout();
  }
  for(const q of bank.filter(q=>q.task_number>=21)) for(const v of ['main','twin']){
   await go(`${q.id}/${v}/practice`);
   await p.getByRole('button',{name:'Сравнить с эталоном',exact:true}).click();
   await p.locator('.solution-writeup h3').waitFor();await p.locator('.selfcheck:visible').waitFor();
   assert((await p.locator('.solution-writeup').innerText()).length>40);await layout();writeups++;
  }
 }
 assert.deepEqual(errors,[]);assert.equal(writeups,60);await browser.close();
 fs.writeFileSync('qa/restoration-ui-report.json',JSON.stringify({steps,writeups,errors}));console.log('RESTORED UI PASS',steps,writeups);
})().catch(e=>{console.error(e);process.exit(1)});

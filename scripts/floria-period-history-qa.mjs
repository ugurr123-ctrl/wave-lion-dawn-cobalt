import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
const root=path.resolve('mobile-www'),out=path.resolve('../../outputs/floria-period-history');await mkdir(out,{recursive:true});
const server=createServer(async(req,res)=>{try{const file=path.join(root,req.url==='/'?'index.html':req.url.split('?')[0]);res.setHeader('Content-Type',file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':file.endsWith('.png')?'image/png':'text/html');res.end(await readFile(file));}catch{res.statusCode=404;res.end();}}).listen(8100,'127.0.0.1');
const browser=await chromium.launch({channel:'chrome',headless:true});const results=[];
try {
 for (const [language,locale,width,height] of [['tr','tr-TR',390,844],['en','en-US',820,1180]]) {
  const page=await browser.newPage({locale,viewport:{width,height}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const iso=days=>{const d=new Date();d.setDate(d.getDate()-days);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;};
  const original=iso(30),recent=iso(3),older=iso(70),future=iso(-1);
  await page.addInitScript(({original,older})=>{if(localStorage.getItem('flora-onboarded'))return;localStorage.setItem('flora-onboarded','1');localStorage.setItem('flora-profile',JSON.stringify({name:'Bahar',lastPeriodDate:original,cycleLength:28,periodLength:5,waterGoalMl:2500}));localStorage.setItem('flora-days',JSON.stringify({[older]:{date:older,dayNumber:Number(older.slice(-2)),dayName:'',cycleDay:1,phase:'regl',isToday:false,note:'My original note',symptoms:['Baş ağrısı']}}));},{original,older});
  await page.goto('http://127.0.0.1:8100');
  const open=language==='tr'?'Geçmiş bir tarihe başlangıç ekle':'Log a past period start',save=language==='tr'?'Başlangıcı kaydet':'Save period start';
  await page.getByRole('button',{name:open,exact:true}).click();await page.locator('input[type=date]').fill(future);await page.getByRole('button',{name:save,exact:true}).click();assert.equal(await page.locator('input[type=date]').evaluate(el=>el.validity.rangeOverflow),true);
  await page.locator('input[type=date]').fill(recent);await page.getByRole('button',{name:save,exact:true}).click();await page.waitForFunction(recent=>JSON.parse(localStorage.getItem('flora-profile')).lastPeriodDate===recent,recent);
  await page.getByRole('button',{name:open,exact:true}).click();await page.locator('input[type=date]').fill(older);await page.screenshot({path:path.join(out,`${language}-past-date.png`)});await page.getByRole('button',{name:save,exact:true}).click();
  await page.reload();await page.getByRole('button',{name:open,exact:true}).waitFor();
  const state=await page.evaluate(()=>({profile:JSON.parse(localStorage.getItem('flora-profile')),cycles:JSON.parse(localStorage.getItem('flora-cycles')),days:JSON.parse(localStorage.getItem('flora-days'))}));
  assert.equal(state.profile.lastPeriodDate,recent);assert.equal(state.days[older].note,'My original note');assert.deepEqual(state.days[older].symptoms,['Baş ağrısı']);assert.equal(state.days[older].flow,'Hafif');assert.equal(state.days[older].date,older);assert.equal(state.cycles.filter(c=>c.start===older).length,1);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);assert.deepEqual(errors,[]);results.push({language,width,checks:'past start saved across reload, newer cycle preserved, future blocked, exact month key and user note preserved'});await page.close();
 }
 console.log(JSON.stringify(results));
}finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}

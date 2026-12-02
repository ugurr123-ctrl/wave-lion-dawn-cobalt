import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
const root=path.resolve('mobile-www'),out=path.resolve('../../outputs/floria-global');await mkdir(out,{recursive:true});
const server=createServer(async(req,res)=>{try{const file=path.join(root,req.url==='/'?'index.html':req.url.split('?')[0]);res.setHeader('Content-Type',file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':file.endsWith('.png')?'image/png':'text/html');res.end(await readFile(file));}catch{res.statusCode=404;res.end();}}).listen(8098,'127.0.0.1');
const browser=await chromium.launch({channel:'chrome',headless:true});const results=[];
try{
 const onboarding=await browser.newPage({locale:'en-US',viewport:{width:390,height:844}});await onboarding.goto('http://127.0.0.1:8098');await onboarding.locator('button').first().waitFor();await onboarding.screenshot({path:path.join(out,'onboarding-en.png')});results.push({onboarding:await onboarding.locator('body').innerText()});await onboarding.close();
 for(const [language,locale]of [['en','en-US'],['tr','tr-TR']])for(const [width,height]of [[390,844],[820,1180]]){
  const page=await browser.newPage({locale,viewport:{width,height}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{localStorage.setItem('flora-onboarded','1');localStorage.setItem('flora-profile',JSON.stringify({name:'Bahar',lastPeriodDate:'2026-11-24',cycleLength:28,periodLength:5,waterGoalMl:2500}));});
  await page.goto('http://127.0.0.1:8098');await page.locator('nav button').first().waitFor();assert.equal(await page.locator('html').getAttribute('lang'),language);
  const tabs=language==='en'?['Today','Cycle','Guide','Reports','Profile']:['Bugün','Döngü','Rehber','Raporlar','Profil'];
  for(const label of tabs){await page.locator('nav button').filter({hasText:label}).click();await page.locator('main').waitFor();assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false,`${language} ${label}: overflow`);await page.screenshot({path:path.join(out,`${language}-${width}-${label}.png`)});const text=await page.locator('main').innerText();results.push({language,width,label,text});}
  if(language==='en'){
   await page.locator('nav button').filter({hasText:'Guide'}).click();
   for(const name of ['Recipe & menu','Market','Balance','Workout','Energy','Stretching','Sound','Breathing & sleep','Skin']){
    const button=page.getByRole('button',{name:new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'i')}).first();
    if(await button.count()){
     await button.click();
     assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false,'English guide '+name+' overflows');
     await page.screenshot({path:path.join(out,`en-${width}-guide-${name.replace(/[^a-z]/gi,'')}.png`)});
     await page.getByRole('button',{name:'Return to Guide',exact:true}).click();
    }
   }
   await page.locator('nav button').filter({hasText:'Profile'}).click();

   assert.equal(await page.locator('input[maxlength="40"]').inputValue(),'Bahar','user name is never translated');
   const profile=await page.evaluate(()=>localStorage.getItem('flora-profile'));await page.getByRole('combobox',{name:'App language'}).selectOption('tr');await page.locator('nav button').filter({hasText:'Bugün'}).waitFor();assert.equal(await page.evaluate(()=>localStorage.getItem('flora-profile')),profile);assert.equal(await page.locator('html').getAttribute('lang'),'tr');await page.reload();await page.locator('nav button').filter({hasText:'Bugün'}).waitFor();
  }
  assert.deepEqual(errors,[]);await page.close();
 }
 await writeFile(path.join(out,'verification.json'),JSON.stringify(results,null,2));console.log('English/Turkish, phone/tablet, five tabs, device default, persisted language switch and unchanged profile: PASS');
}finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}

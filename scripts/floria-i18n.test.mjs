import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import ts from 'typescript';
async function fixture(language='en-US',stored=null){
 const english=JSON.parse(await readFile(new URL('../src/flora/locales/en.json',import.meta.url),'utf8'));
 let source=await readFile(new URL('../src/flora/i18n.ts',import.meta.url),'utf8');
 source=source.replace(/^import .*$/gm,'');
 const records=new Map(stored?[['floria-language',stored]]:[]);
 const window=new EventTarget();globalThis.__localeFixture={english,window,localStorage:{getItem:k=>records.get(k)??null,setItem:(k,v)=>records.set(k,v)},navigator:{language,languages:[language]},document:{documentElement:{lang:''}}};
 const prefix='const {english,window,localStorage,navigator,document}=globalThis.__localeFixture;const useSyncExternalStore=()=>{};\n';
 const js=ts.transpileModule(prefix+source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
 const api=await import('data:text/javascript;base64,'+Buffer.from(js+'\n//'+Math.random()).toString('base64'));
 return {api,records,window,english};
}
test('device language selects Turkish or English, saved choice wins',async()=>{
 assert.equal((await fixture('tr-TR')).api.getLanguage(),'tr');
 assert.equal((await fixture('de-DE')).api.getLanguage(),'en');
 assert.equal((await fixture('en-US','tr')).api.getLanguage(),'tr');
});
test('switch persists and emits without touching journal records',async()=>{
 const {api,records,window}=await fixture();records.set('flora-profile','{"name":"Bahar"}');let changed=0;window.addEventListener('floria-language-change',()=>changed++);
 api.setLanguage('tr');assert.equal(api.getLanguage(),'tr');assert.equal(records.get('flora-profile'),'{"name":"Bahar"}');assert.equal(changed,1);
});
test('cycle vocabulary, template numbers and brand remain correct',async()=>{
 const {api,english}=await fixture();assert.equal(api.translateDisplay('Döngü'),'Cycle');assert.equal(api.translateDisplay('Takviye'),'Supplement');assert.equal(api.translateDisplay('Flor'),'Flor');
 assert.equal(api.translateDisplay('Döngü 28 gün, akış 5 gün.'),'Cycle: 28 days. Period: 5 days.');
 for(const[key,value]of Object.entries(english))assert.deepEqual([...new Set(key.match(/\{\d+\}/g))].sort(),[...new Set(value.match(/\{\d+\}/g))].sort(),key);
});

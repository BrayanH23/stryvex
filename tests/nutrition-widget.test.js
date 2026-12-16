import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {nutritionWidgetUrl} from '../src/nutritionWidget.js';
const now=new Date(2026,11,16,10,30),today='2026-12-16';
const food={name:'PRIVATE FOOD',kcal:400,protein:40,fat:20,carbs:55,basis:100};
const row=(date,grams)=>({key:'nutrition:entry:test',value:{date,grams,food}});
const data=[row(today,75),row('2026-12-17',200),row('2026-12-15',300),
 {key:'nutrition:goals',value:{kcal:2450,protein:150,fat:70,carbs:305}}];
const params=records=>new URL(nutritionWidgetUrl(records,now)).searchParams.get('sv');
test('local app launch carries only the correct rounded totals and targets',()=>{
 const url=new URL(nutritionWidgetUrl(data,now));
 assert.equal(url.protocol,'scriptable:'); assert.equal(url.host,'');
 assert.equal(url.pathname,'/run');
 assert.equal(url.searchParams.get('scriptName'),'STRYVEX Nutrition');
 assert.deepEqual([...url.searchParams.keys()],['scriptName','sv']);
 assert.deepEqual(JSON.parse(params(data)),[1,today,+now,[300,30,15,41],[2450,150,70,305]]);
 assert.ok(!url.href.includes('PRIVATE'));
 assert.deepEqual(JSON.parse(params([])).slice(3),[[0,0,0,0],null]);
});
const code=await readFile(new URL('../widgets/STRYVEX-Nutrition.js',import.meta.url),'utf8');
async function render({incoming,stored,date=now}={}){
 const out=[],files=new Map(stored?[['widget',stored]]:[]);
 class LocalDate extends Date{constructor(...args){super(...(args.length?args:[+date]));}}
 class Widget {addText(s){out.push(s);return {};} addSpacer(){}}
 const mocks={
  FileManager:{local:()=>({joinPath:()=> 'widget',documentsDirectory:()=>'.',fileExists:k=>files.has(k),readString:k=>files.get(k),writeString:(k,v)=>files.set(k,v)})},
  Date:LocalDate,args:{queryParameters:{sv:incoming}},ListWidget:Widget,
  Color:class {},Font:{boldSystemFont(){},mediumSystemFont(){}},
  Script:{setWidget(){},complete(){}},config:{runsInApp:false}
 };
 Widget.prototype.setPadding=function(){};
 await vm.runInNewContext('(async()=>{'+code+'\n})()',mocks);
 return {out,stored:files.get('widget')};
}
test('Scriptable stores and renders a real synced summary locally',async()=>{
 const a=await render({incoming:params(data)});
 assert.ok(a.out.includes('300 kcal'));assert.ok(a.out.includes('30 / 150 g protein'));
 assert.ok(a.out.includes('41 g carbs   ·   15 g fat'));assert.equal(a.stored,params(data));
 const b=await render({stored:a.stored});
 assert.ok(b.out.includes('300 kcal'));
});
test('malformed updates do not replace the previous snapshot',async()=>{
 const a=await render({stored:params(data),incoming:'<script>bad</script>'});
 assert.equal(a.stored,params(data));assert.ok(a.out.includes('300 kcal'));
});
test('previous-day totals do not get displayed or accepted as today',async()=>{
 const a=await render({stored:params(data),incoming:params(data),date:new Date(2026,11,17,0,5)});
 assert.ok(a.out.includes('Ready to sync'));assert.ok(!a.out.includes('300 kcal'));
});


test('setup can run the exact installed script without sharing nutrition',async()=>{
 const page=await readFile(new URL('../widgets/index.html',import.meta.url),'utf8');
 const launch=new URL(page.match(/href="(scriptable:[^"]+)"/)[1]);
 const update=new URL(nutritionWidgetUrl(data,now));
 assert.equal(launch.protocol,update.protocol);
 assert.equal(launch.pathname,update.pathname);
 assert.equal(launch.searchParams.get('scriptName'),update.searchParams.get('scriptName'));
 assert.equal(launch.searchParams.has('sv'),false);
});

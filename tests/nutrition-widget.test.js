import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {nutritionWidgetCopyText} from '../src/nutritionWidget.js';
const now=new Date(2026,11,16,10,30),today='2026-12-16';
const food={name:'PRIVATE FOOD',kcal:400,protein:40,fat:20,carbs:55,basis:100};
const row=(date,grams)=>({key:'nutrition:entry:test',value:{date,grams,food}});
const data=[row(today,75),row('2026-12-17',200),row('2026-12-15',300),
 {key:'nutrition:goals',value:{kcal:2450,protein:150,fat:70,carbs:305}}];
const prefix='STRYVEX-NUTRITION:';
const copy=records=>nutritionWidgetCopyText(records,now);
const params=records=>copy(records).slice(prefix.length);
test('clipboard snapshot carries only today’s rounded totals and targets',()=>{
 assert.ok(copy(data).startsWith(prefix));
 assert.deepEqual(JSON.parse(params(data)),[1,today,+now,[300,30,15,41],[2450,150,70,305]]);
 assert.ok(!copy(data).includes('PRIVATE'));
 assert.deepEqual(JSON.parse(params([])).slice(3),[[0,0,0,0],null]);
});
const code=await readFile(new URL('../widgets/STRYVEX-Nutrition.js',import.meta.url),'utf8');
async function render({incoming,stored,date=now,inApp=false,choice=0,clip='',inWidget=!inApp,shortcutParameter=null,runsWithSiri=false}={}){
 let reads=0;
 let shortcutOutput;
 const out=[],files=new Map(stored?[['widget',stored]]:[]);
 class LocalDate extends Date{constructor(...args){super(...(args.length?args:[+date]));}}
 class Widget {addText(s){out.push(s);return {};} addSpacer(){} async presentSmall(){out.push('preview');}}
 class Alert{addAction(){} addCancelAction(){} async presentAlert(){if(this.title==='Could not update')out.push('invalid');return choice;}}
 const mocks={
  FileManager:{local:()=>({joinPath:()=> 'widget',documentsDirectory:()=>'.',fileExists:k=>files.has(k),readString:k=>files.get(k),writeString:(k,v)=>files.set(k,v)})},
  Date:LocalDate,args:{queryParameters:{sv:incoming},shortcutParameter},ListWidget:Widget,
  Color:class {},Font:{boldSystemFont(){},mediumSystemFont(){}},
  Script:{setWidget(){},complete(){},setShortcutOutput(value){shortcutOutput=value;}},config:{runsInApp:inApp,runsInWidget:inWidget,runsWithSiri},Alert,Pasteboard:{pasteString(){reads++;return clip;}}
 };
 Widget.prototype.setPadding=function(){};
 await vm.runInNewContext('(async()=>{'+code+'\n})()',mocks);
 return {out,stored:files.get('widget'),reads,shortcutOutput};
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



test('clipboard copy flows into in-app preview and local widget storage',async()=>{
 const a=await render({inApp:true,clip:copy(data)});
 assert.equal(a.reads,1);assert.ok(a.out.includes('300 kcal'));assert.ok(a.out.includes('preview'));
 const b=await render({stored:a.stored,clip:'unrelated',inApp:true,choice:1});
 assert.equal(b.reads,0);assert.ok(b.out.includes('300 kcal'));
 const c=await render({stored:a.stored,inApp:true,clip:'unrelated'});
 assert.equal(c.stored,a.stored);assert.ok(c.out.includes('invalid'));
 const d=await render({stored:a.stored,inApp:true,choice:-1,clip:'unrelated'});
 assert.equal(d.reads,0);assert.deepEqual(d.out,[]);
 const e=await render({stored:a.stored,inApp:true,inWidget:true,clip:'unrelated'});
 assert.equal(e.reads,0);assert.ok(e.out.includes('300 kcal'));assert.ok(!e.out.includes('preview'));
});


test('share-sheet Shortcut stores the same daily totals without clipboard or preview',async()=>{
 for(const value of [copy(data),[copy(data)]]){
  const a=await render({inWidget:false,inApp:true,shortcutParameter:value});
  assert.equal(a.reads,0);assert.deepEqual(a.out,[]);
  assert.match(a.shortcutOutput,/Nutrition totals saved/);
  const b=await render({stored:a.stored});assert.ok(b.out.includes('300 kcal'));
 }
 const c=await render({inWidget:false,shortcutParameter:'unrelated',stored:params(data)});
 assert.equal(c.stored,params(data));assert.match(c.shortcutOutput,/No update saved/);
 const d=await render({inWidget:false,inApp:true,runsWithSiri:true,clip:copy(data)});
 assert.equal(d.reads,0);assert.match(d.shortcutOutput,/No update saved/);
});

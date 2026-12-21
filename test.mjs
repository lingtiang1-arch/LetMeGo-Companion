import './build.mjs';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const hooks={},state=new Map();
createRequire(import.meta.url)('./dist/index.js').setup({id:'lmg-companion',on:(k,f)=>hooks[k]=f,storage:{get:(k,d)=>state.get(k)??d,set:(k,v)=>state.set(k,v)}});
const p={day:'2026-12-21',now:Date.now(),char:{name:'测试'},chat:{id:'room'},meters:{rapport:70},reduced:false};
for(let i=0;i<4300;i++){
  p.elapsed=i*50;p.now+=50;
  p.event=i===0?{kind:'open'}:i<=5?{kind:'button',index:i-1}:undefined;
  if(i===8)hooks['turn.reply']({...p,text:'很开心'});
  const r=hooks['ui.stage'](p);
  assert.ok(r.ops.length>30&&r.ops.length<=220);
  for(const op of r.ops)assert.ok(op.slice(4).flat().every(Number.isFinite)&&!JSON.stringify(op[1]).includes('null'),JSON.stringify(op));
}
assert.match(hooks['chat.command']({...p,cmd:'陪伴'}).text,/5 次/);
const core={id:'core',text:'keep'};
const sections=hooks['prompt.sections']({...p,sections:[core]}).sections;
assert.equal(sections.length,2);assert.deepEqual(sections[0],core);
assert.equal(hooks['prompt.sections']({...p,chat:{id:'other'}}),undefined);
assert.equal(hooks['prompt.sections']({...p,now:p.now+301000}),undefined);
console.log('OK: simulation, storage, chat scope and expiry');

p.live=true;p.event={kind:'gesture',name:'hug'};
assert.match(hooks['ui.stage'](p).caption,/拥抱/);
const prompt=hooks['prompt.sections'](p).sections.at(-1).text;
assert.match(prompt,/拥抱/);assert.doesNotMatch(prompt,/小猫/);
console.log('OK: native gesture to conversation');

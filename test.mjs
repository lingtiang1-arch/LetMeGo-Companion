import './build.mjs';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const hooks={},state=new Map();
createRequire(import.meta.url)('./dist/index.js').setup({id:'lmg-companion',on:(k,f)=>hooks[k]=f,storage:{get:(k,d)=>state.get(k)??d,set:(k,v)=>state.set(k,v)}});
const p={inStage:true,day:'2026-12-21',now:Date.now(),char:{name:'测试'},chat:{id:'room'},meters:{rapport:70},reduced:false};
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
assert.equal(hooks['prompt.sections']({...p,inStage:false,chat:{id:'other'}}),undefined);
assert.doesNotMatch(hooks['prompt.sections']({...p,now:p.now+301000}).sections.at(-1).text,/刚与你/);
console.log('OK: simulation, storage, chat scope and expiry');

p.live=true;p.event={kind:'gesture',name:'hug'};
assert.match(hooks['ui.stage'](p).caption,/拥抱/);
const prompt=hooks['prompt.sections'](p).sections.at(-1).text;
assert.match(prompt,/拥抱/);assert.doesNotMatch(prompt,/小猫/);
console.log('OK: native gesture to conversation');

// Deterministic installation, night, permission, isolation and recall checks.
function boot(db,deny=false){
  const handlers={};
  createRequire(import.meta.url)('./dist/index.js').setup({
    id:'lmg-companion',on:(k,f)=>handlers[k]=f,
    storage:{get:(k,d)=>structuredClone(db.get(k)??d),set:(k,v)=>deny?false:db.set(k,structuredClone(v))}
  });
  return handlers;
}
const database=new Map([['care',{day:p.day,count:17,action:0,chat:'room',at:p.now}],['legacy',{keep:true}]]);
const a=boot(database);
const step=(t,ev,h=a,hour=9,quiet=true)=>h['ui.stage']({...p,meters:{},elapsed:t,now:p.now+t,hour,quiet,event:ev});
const open={kind:'open'},pet={kind:'button',index:0};
assert.match(step(0,open).caption,/17 次/);
assert.deepEqual(database.get('legacy'),{keep:true});
const first=step(1000,pet);
const again=step(1100,pet);
assert.equal(again.vitals.closeness,.01);
assert.ok(again.vitals.valence<=first.vitals.valence);
assert.ok(step(31100,pet).vitals.valence>first.vitals.valence);
assert.equal(database.get('vitals').closeness,.01);
assert.equal(step(6*3600000+1,open).vitals.closeness,.02);
assert.equal(step(7*3600000,open).vitals.closeness,.02);
const db2=new Map(),active=boot(db2);
const run=(args,h=active,cmd='小屋记忆')=>h['chat.command']({...p,args,cmd}).text;
assert.match(run('活跃',active,'主动陪伴'),/活跃/);
assert.equal(step(0,open,active,23).bubble,'');
assert.equal(step(25000,null,active,3).bubble,'');
assert.equal(step(47000,null,active,10,false).bubble,'');
assert.match(step(68000,null,active).bubble,/玩一会儿/);
assert.equal(step(100000,null,active).bubble,'');
assert.equal(db2.get('initiative').at.length,1);
step(110000,open,active);step(145000,null,active);
assert.equal(db2.get('initiative').at.length,1);
run('安静',active,'主动陪伴');
assert.equal(step(3600000,open,active).bubble,'');
assert.equal(step(3700000,null,active).bubble,'');
assert.match(run('记住 我喜欢看星星'),/已保存/);
assert.match(run('记住 我喜欢看星星'),/重复/);
assert.match(run('修改 1 我喜欢看日落'),/已保存/);
run('置顶 1');
const newer=boot(db2);
const build=h=>h['prompt.sections']({...p,sections:[core]}).sections.at(-1).text;
assert.match(build(newer),/看日落/);
assert.doesNotMatch(build(newer),/看星星/);
assert.doesNotMatch(build(a),/看日落/);
assert.match(run('删除 1',boot(db2,true)),/保存失败/);
assert.match(build(newer),/看日落/);
run('删除 1',newer);
assert.doesNotMatch(build(newer),/看日落/);
step(0,open,newer);
newer['turn.reply']({...p,text:'嗯。[表情:害羞][动作:歪头]'});
assert.deepEqual(step(100,null,newer).mark,{emotion:'shy',action:'tilt'});
assert.equal(step(200,null,newer).mark,null);
for(let i=0;i<14;i++)run('记住 第'+i+'条',newer);
assert.match(run('查看 5',newer),/14\. 第13条/);
assert.equal(build(newer).match(/"kind":"fact"/g).length,12);
console.log('OK: old data, cooldown, six-hour growth, night, silence, recall limit, isolated storage, refusal to save, reply marks');

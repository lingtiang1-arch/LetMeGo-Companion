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

const cache=new Map(),host=boot(cache),quote='我最喜欢吃芒果布丁';
const frame=(time,extra={})=>host['ui.stage']({...p,canExtract:true,now:p.now+time,elapsed:time,quiet:true,hour:12,event:null,...extra});
const toggled=args=>host['chat.command']({...p,cmd:'小屋记忆',args,canExtract:true}).text;
frame(0,{event:open});
function exchange(text,time=1){
  host['turn.user']({...p,canExtract:true,text});
  host['turn.reply']({...p,text:'好的。',now:p.now+time});
  return frame(time).extract;
}
assert.equal(exchange(quote),undefined);
assert.match(toggled('自动开启'),/已开启/);
for(const s of ['如果我喜欢红茶','我喜欢的密码是abc','我最喜欢听“他说”','我最喜欢什么？'])assert.equal(exchange(s),undefined);
const job=exchange(quote);
assert.equal(job.quote,quote);
assert.ok(job.instruction.startsWith('你替伙伴小屋'));
assert.equal(frame(2).extract,undefined);
frame(3,{extraction:{quote:'虚构',result:'match'}});
assert.doesNotMatch(build(host),/布丁/);
frame(4,{extraction:{quote,result:'match'}});
assert.match(build(host),/未经确认.*芒果布丁/);
assert.equal(exchange(quote),undefined);
assert.match(toggled('查看'),/\[AI\]/);
toggled('修改 1 我爱蓝莓');
assert.match(build(host),/用户已确认/);
assert.doesNotMatch(build(host),/布丁/);
exchange(quote);
toggled('自动关闭');
frame(5,{extraction:{quote,result:'match'}});
assert.doesNotMatch(build(host),/布丁/);
const later=6*3600000;
frame(later,{event:open});
assert.equal(cache.get('daily').entries.length,1);
frame(later+500,{event:open});
assert.equal(cache.get('daily').entries.length,1);
assert.ok(!frame(later+501,{event:{kind:'button',index:3}}).bondEvent);
frame(later+520,{event:{kind:'button',index:3}});
assert.equal(frame(later+601,{event:pet}).bondEvent,true);
assert.equal(frame(later+602,{event:pet}).bondEvent,false);
const prior=structuredClone(cache.get('vitals'));
frame(later+800,{busy:true});
frame(later+900);
const idle=frame(later+18500);
assert.match(idle.bubble,/小屋日常/);
assert.ok(idle.mark.action&&!idle.bondEvent);
assert.deepEqual(cache.get('vitals'),prior);
assert.equal(frame(later+220000,{hour:23}).mark,null);
console.log('OK: automatic evidence, cancellation, correction, diary, touch, autonomous behavior');

for(const [energy,activity] of [[.25,'rest'],[.51,'snack'],[.9,'play']]){
  const data=new Map(),solo=boot(data);
  step(0,open,solo);
  data.get('vitals').energy=energy;
  step(1,open,solo);
  const saved=structuredClone(data.get('vitals'));
  const result=step(13000,null,solo);
  const changed=data.get('vitals');
  assert.equal(changed.activity,activity);
  assert.equal(changed.closeness,saved.closeness);
  assert.equal(changed.lastGainAt,saved.lastGainAt);
  assert.deepEqual(changed.lastEvents,saved.lastEvents);
  assert.equal(result.bondEvent,false);
}
console.log('OK: solo care without rewards');

host['turn.user']({...p,now:p.now+later+230000,text:'我不在的时候，你做了什么？'});
const question={...p,now:p.now+later+230001,sections:[]};
assert.match(host['prompt.sections'](question).sections[0].text,/本轮回答依据/);
host['turn.reply']({...question,text:'我记得。'});
assert.ok(frame(later+230002).bubble.includes(cache.get('daily').entries[0].text));
assert.doesNotMatch(host['prompt.sections'](question).sections[0].text,/本轮回答依据/);

for(const [score,name] of [[0,'初见'],[30000,'熟悉'],[100000,'亲近'],[300000,'相伴'],[600000,'知心'],[900000,'默契']]){
  const ledger=new Map(),h=boot(ledger);
  step(0,open,h);
  ledger.get('vitals').closeness=score/1000000;
  ledger.delete('affinity');
  const guest=boot(ledger);
  assert.ok(step(10,open,guest).detail.startsWith(name));
  assert.equal(ledger.get('affinity').score,score);
  const chat={...p,turnId:'one',text:'我最近很焦虑，记得问问我。'};
  for(let i=0;i<2;i++){
    guest['turn.user'](chat);
    guest['turn.reply']({...chat,text:'还好吗？'});
  }
  assert.equal(ledger.get('affinity').today.chat,1);
  assert.equal(ledger.get('affinity').today.confide,1);
  guest['turn.user']({...chat,turnId:'two'});
  guest['turn.reply']({...chat,turnId:'two',retry:true});
  assert.equal(ledger.get('affinity').today.chat,1);
  const later=day=>guest['ui.stage']({...p,elapsed:100,day,event:open,quiet:false});
  later('2026-12-22');
  const n=ledger.get('affinity').score;
  assert.ok(n>score&&n<=score+10000);
  later('2026-12-22');assert.equal(ledger.get('affinity').score,n);
  later('2027-02-05');assert.equal(ledger.get('affinity').score,score);
}
console.log('OK: six floors, seed, duplicate and retry rejection, daily settlement, absence protection');

{
 const store=new Map(), unit=boot(store), cmd=args=>run(args,unit);
 step(0,open,unit);
 cmd('记住 我喜欢喝咖啡');cmd('记住 我已经戒掉咖啡了');
 assert.match(cmd('历史'),/我喜欢喝咖啡/);
 const render=lastInput=>unit['prompt.sections']({...p,lastInput}).sections.at(-1).text;
 assert.doesNotMatch(render('咖啡'),/我喜欢喝咖啡/);
 assert.match(cmd('记住 我已经戒掉咖啡了。'),/不重复/);
 cmd('记住 我们约好看海');
 assert.match(cmd('分类 约定'),/看海/);
 for(let i=0;i<17;i++)cmd('记住 我读过第'+i+'本书');
 cmd('记住 我喜欢吃芒果布丁');cmd('联想开启');
 assert.match(render('甜点'),/布丁/);
 assert.match(render('饮品'),/戒掉咖啡/);
 const before=JSON.stringify(store.get('memories'));
 cmd('整理');assert.equal(JSON.stringify(store.get('memories')),before);
 store.set('roomOptions',{persona:{name:'小禾',callMe:'小舟'}});
 assert.match(render('早上好'),/小舟/);assert.doesNotMatch(render('你是谁'),/小舟/);
 console.log('OK: preserved history, corrected preferences, concepts, commitments, profile isolation');
}

{
 const db=new Map(),h=boot(db);
 const start=Date.UTC(2026,11,27,2),base={...p,now:start,zoneMinutes:480,allowCommands:true,hour:10};
 const page=(args='',now=start,title='交代')=>h['ui.stage']({...base,now,event:{kind:'page',title,args}}).studio.panel;
 const chat=(text,opts={})=>h['turn.user']({...base,text,...opts});
 const items=()=>db.get('stageTimers').items;
 h['ui.stage']({...base,event:{kind:'open'}});
 chat('他说“你好；明天八点提醒我喝水”');chat('明早九点提醒我读书',{retry:true});
 chat('明天九点提醒我浇花',{inStage:false});chat('明天九点提醒我浇花',{allowCommands:false});
 assert.deepEqual(db.get('stageTimers').letter.wire,['api.openai.com','max_completion_tokens','max_tokens']);
 assert.match(db.get('stageTimers').letter.style,/用你自己的口吻/);
 assert.match(db.get('stageTimers').letter.mood,/关系阶段/);
 assert.equal(items().length,0);
 for(let i=0;i<2;i++)chat('明天晚上八点半提醒我喝水；提醒我买花',{turnId:'A'});
 assert.equal(items().length,2);assert.equal(items()[0].at,Date.UTC(2026,11,28,12,30));assert.equal(items()[1].at,0);
 assert.match(page('改期 2 每周一九点'),/每周/);assert.equal(items()[1].at,Date.UTC(2026,11,28,1));
 assert.match(page('取消提醒'),/唯一/);
 assert.match(page('改期 1 2027-02-30 09:00'),/未来/);
 assert.match(page('今天九点提醒我出门'),/过去/);
 assert.match(page('每天 10:01 读书',start,'日程'),/每天/);
 assert.match(page('',start+62000),/到期/);
 assert.equal(items()[2].at,start+86460000);
 page('稍后 3 5',start+63000);assert.equal(items()[2].snooze,start+363000);
 page('',start+365000);assert.equal(items()[2].due,true);
 page('完成 3',start+366000);assert.equal(items()[2].due,false);
 page('取消 3');assert.equal(items().length,2);
 assert.match(page('把喝水的提醒改到明早七点'),/调整/);
 chat('取消喝水的提醒');assert.equal(items().length,1);
 assert.match(page('交代：给花换盆'),/待定/);
 assert.match(page('完成 4'),/已完成/);
 assert.match(page('remind me at tomorrow 11:00 to read'),/已安排/);
 assert.equal(items().at(-1).at,start+90000000);
 console.log('OK: quote handling, role and command limits, retry, offsets, repeats, pending tasks, snooze, amend and cancel');
}

assert.match(hooks['prompt.sections']({...p,lastLetter:'我画了一杯茶。'}).sections.at(-1).text,/【上一封来信】.*我画了一杯茶/);

{
  const roomState=new Map(),roomHooks={};
  createRequire(import.meta.url)('./dist/index.js').setup({id:'lmg-companion',on:(k,f)=>roomHooks[k]=f,
    storage:{get:(k,d)=>roomState.get(k)??d,set:(k,v)=>{roomState.set(k,v);return true;}}});
  let clock=100000;
  const frame=(event,extra={})=>{
    clock+=3000;
    return roomHooks['ui.stage']({...p,day:'2026-12-21',hour:12,now:Date.UTC(2026,11,21,12)+clock,elapsed:clock,
      chat:{id:'test'},inStage:true,meters:{rapport:90},event,modelKey:'a',canExtract:true,allowCommands:true,...extra});
  };
  const init=frame({kind:'open',portrait:'p'});
  assert.equal(init.studio.lineMenu.length,14);
  assert.equal(init.studio.wheel.length,6);
  const {fingerprint}=frame({kind:'lineRead'}).studio.job;
  const save={kind:'lineSave',scene:'patClose',fingerprint,raw:'{"patClose":["试试","试试","<tag>","再试"]}'};
  assert.deepEqual(frame(save).studio.job.lines.patClose,['试试','再试']);
  assert.ok(!frame({...save,raw:'{"patClose":'}).studio.job);
  assert.equal(frame({kind:'button',index:0}).bubble,'试试');
  assert.equal(frame({kind:'button',index:0}).bubble,'再试');
  assert.ok(!frame(save,{canExtract:false}).studio.job);
  frame({kind:'open',portrait:'other'});
  assert.ok(!frame(save).studio.job);
  assert.deepEqual(frame({kind:'lineRead'}).studio.job.lines,{});
  frame({kind:'open',portrait:'p'});
  assert.deepEqual(frame({kind:'lineRead'}).studio.job.lines.patClose,['试试','再试']);
  assert.deepEqual(frame({...save,clear:true}).studio.job.lines,{});
  console.log('OK: wheel, 14 moments, bounded parse, close relationship, consent, persona, stale write and reset');
}

{
 const h={},db=new Map([['automatic',true]]);createRequire(import.meta.url)('./dist/index.js').setup({id:'lmg-companion',on:(k,f)=>h[k]=f,storage:{get:(k,d)=>structuredClone(db.get(k)??d),set:(k,v)=>{db.set(k,structuredClone(v));return true}}});
 const now=Date.parse('2026-12-28T17:30:00Z'),x={...p,canExtract:true,hour:1,zoneMinutes:480,day:'2026-12-29',now,event:{kind:'open'},elapsed:0};
 h['ui.stage'](x);
 const say=text=>h['turn.user']({...x,text,turnId:text});
 say('如果我明天去面试，后天问我结果');say('我面试，明天问医生');assert.ok(!db.get('memories')?.length);
 say('我明天去面试，后天问我结果');assert.equal(db.get('memories')[0].followAt,Date.parse('2026-12-30T16:00:00Z'));
 say('面试还没结束了');assert.ok(!db.get('memories')[0].event42.closed);
 say('面试通过了');assert.ok(db.get('memories')[0].event42.closed);
 say('考试的事，等我说结束再问我');assert.ok(db.get('memories')[1].event42.wait);
 say('考试结束了');assert.equal(db.get('memories')[1].followAt,now);
 console.log('OK: invitation, local offset, exact recipient, suppression, completion and release');
}

// Port of _scoreAffinityDays. Use local date ordinals, not elapsed wall time,
// to finalize each day once. A running day is displayed as a projection.
const ranks=['初见','熟悉','亲近','相伴','知心','默契'];
const dateNo=day=>Math.floor(Date.parse(day+'T00:00:00Z')/86400000);
let bond,measured=0,bufferMs=0,turn=null,link=null;
const tierOf=n=>floors.filter(x=>n>=x).length-1;
function forecast(b){
  const f=b.today;
  const base=Math.min(1000,Math.floor((b.day-b.start+1)*1000/30))+
    Math.min(3000,Math.floor(f.ms/1200))+Math.min(8,f.chat)*375+
    Math.floor((1+b.active.filter(x=>b.day-x<14).length)*2000/14);
  const bonus=Math.min(1000,['pet','snack','play'].reduce((s,k)=>s+Math.min(2,f[k]||0)*100,0)+
    ['confide','answer','follow'].filter(k=>f[k]).length*200);
  return Math.min(1000000,b.score+Math.min(10000,base+Math.min(base,Math.floor(Math.max(0,b.peak-b.score)/2))+bonus));
}
function freshDay(){return {ms:0,chat:0,pet:0,snack:0,play:0,confide:0,answer:0,follow:0}}
function roll(p,open=false){
  const day=dateNo(p.day);
  if(open||!bond){
    const seed=Math.floor(readLife(p).closeness*1000000);
    bond=api.storage.get('affinity',null)||{score:seed,peak:seed,tier:tierOf(seed),day,start:day,today:freshDay(),active:[],recent:[]};
    measured=p.elapsed;bufferMs=0;
    if(open)turn=null;
  }
  if(day>bond.day){
    const total=forecast(bond);
    const prior=bond.tier;
    bond.peak=Math.max(bond.peak,total);bond.tier=Math.max(bond.tier,tierOf(total));
    if(bond.tier>prior)bond.milestones=[...(bond.milestones||[]),{at:p.now,tier:bond.tier}].slice(-6);
    bond.score=Math.max(floors[bond.tier],total-Math.max(0,day-bond.day-4)*2000);
    bond.active=[...bond.active,bond.day].filter(x=>day-x<14);
    bond.day=day;bond.today=freshDay();
    commit('affinity',bond,p);
  }
}
function pulse(p,open){
  roll(p,open);
  if(p.relationship!==undefined)link=p.relationship;
  if(open)link=p.relationship||null;
  const ms=p.elapsed-measured;measured=p.elapsed;
  if(!p.mini&&ms>0&&ms<1500)bufferMs+=ms;
  if(open||bufferMs>=10000||p.event?.kind==='leave'||p.event?.kind==='page'){
    bond.today.ms=Math.min(86400000,bond.today.ms+Math.floor(bufferMs));bufferMs=0;
    commit('affinity',bond,p);
  }
}
function recordContact(p,kind){
  if(['pet','snack','play'].includes(kind)){bond.today[kind]++;commit('affinity',bond,p)}
}
function consider(p){
  turn=null;
  if(!p.inStage||!bond||!p.turnId||bond.recent.includes(p.turnId))return;
  const text=p.text.trim();
  if(!text||text.startsWith('/'))return;
  const direct=!/假如|如果|引用|台词|[“”「」]|他说|她说|开玩笑/.test(text);
  const confide=direct&&/我.{0,10}(难过|焦虑|压力|失眠|孤独|紧张|伤心|烦恼|委屈|害怕|担心|想倾诉|好累|很累)/.test(text);
  const invite=bond.question;
  const answer=direct&&invite?.room===p.chat.id&&p.now>=invite.at&&p.now-invite.at<600000&&!/[?？]$/.test(text);
  turn={id:p.turnId,confide,answer,follow:answer&&invite.follow,
    check:confide&&/问问我|再问我|回头问我|记得问|再关心/.test(text),
    stop:/别再问|不用问|不要问|不想聊/.test(text)};
}
function delivered(p){
  if(!turn||turn.id!==p.turnId||p.retry||!bond){turn=null;return}
  roll(p);
  bond.receipts=[...(bond.receipts||[]),{id:turn.id,day:bond.day,extra:['confide','answer','follow'].filter(k=>turn[k])}].slice(-16);
  bond.today.chat++;
  for(const k of ['confide','answer','follow'])if(turn[k])bond.today[k]++;
  if(turn.check)bond.revisit=true;
  if(turn.stop||turn.follow)bond.revisit=false;
  bond.recent=[...bond.recent,turn.id].slice(-16);
  bond.question=/[?？]/.test(p.text)?{room:p.chat.id,at:p.now,follow:false}:null;
  turn=null;commit('affinity',bond,p);
}
function inviteLine(p,text,specific=false){
  if(!bond)return text;
  const follow=!!bond.revisit;
  bond.question={room:p.chat.id,at:p.now,follow};
  commit('affinity',bond,p);
  return follow?'你之前想让我再问问，现在感觉好些了吗？':!specific&&bond.tier>=3?'今天也想听你的故事，愿意跟我说说吗？':text;
}
function relationText(){
  if(!bond)return '';
  const f=bond.today;
  return ranks[bond.tier]+' · 关系 '+(bond.score/1000).toFixed(2)+' / 1000 · 今日预计 +'+((forecast(bond)-bond.score)/1000).toFixed(2)+
    '\n'+ranks.map((x,i)=>i===bond.tier?'【'+x+'】':x).join(' › ')+
    '\n今日陪伴 '+Math.floor(f.ms/1000)+' 秒 · 对话 '+f.chat+' 轮 · 倾诉 '+f.confide+' · 回应 '+f.answer+' · 回访 '+f.follow+
    '\n摸头 '+f.pet+' · 投喂 '+f.snack+' · 玩耍 '+f.play+' · 次日首次进入结算'+
    (link?'\n酒馆好感 '+link.score+' · 信任 '+link.trust+' · 亲密 '+link.close+' · 依赖 '+link.depend:'');
}

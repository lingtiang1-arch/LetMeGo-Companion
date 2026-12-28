// Non-destructive room maintenance. Link to a newer record, never rewrite its source.
function activeFold(m,rows,now){
 const to=m.fold?.to;
 return to&&rows.some(n=>n.id===to&&!n.fold&&(!n.expiresAt||n.expiresAt>now));
}
function reviewCards(p,e){
 const rows=memories(),now=p.now;
 const groups=cards(rows).filter(x=>!x.m.fold&&(!x.m.expiresAt||x.m.expiresAt>now));
 const plans=[];
 for(const a of groups){
   if(a.m.pinned)continue;
   const b=groups.find(b=>b.i>a.i&&(!b.m.expiresAt||a.m.expiresAt&&b.m.expiresAt>=a.m.expiresAt)&&
      (a.key===b.key||a.pref&&(b.pref&&a.pref[0]===b.pref[0]||a.pref[1]>0&&/(暂时不喝|暂时不吃|最近不喝|最近不吃|不能喝|不能吃|不再喝|不再吃)/.test(b.key)&&b.key.endsWith(a.pref[0]))));
   if(b)plans.push([a,b,a.key===b.key||a.pref?.[1]===b.pref?.[1]?'合并同义记录':'以新偏好为准']);
 }
 const past=rows.filter(m=>m.fold).sort((a,b)=>b.fold.at-a.fold.at);
 const batch=past[0]?.fold.at;
 const pairs=plans.slice(0,12).map(([a,b,kind])=>({old:a.m.text,next:b.m.text,from:a.m.id,to:b.m.id,kind}));
 const log=past.slice(0,16).map(m=>m.fold.kind+' · '+m.text);
 if(e.kind==='reviewRead')return {pairs,log,batch,stats:stats(projected),topics:groups.slice(0,16).map(x=>x.tag)};
 if(e.kind==='reviewUndo'){
   if(!batch||e.batch!==batch)return {message:'整理记录已变，请刷新'};
   const next=rows.map(m=>{if(m.fold?.at!==batch)return m;const {fold,...raw}=m;return raw});
   return {message:commit('memories',next,p)?'已撤销最近一次整理':'保存失败，原文保留'};
 }
 const chosen=pairs.filter(pair=>e.pairs?.some(x=>x.from===pair.from&&x.to===pair.to&&x.old===pair.old&&x.next===pair.next));
 if(!chosen.length)return {message:'没有待整理的有效记录'};
 const next=rows.map(m=>{
   const pair=chosen.find(x=>x.from===m.id);
   return !pair?m:{...m,fold:{to:pair.to,at:now,kind:pair.kind}};
 });
 return {message:commit('memories',next,p)?'已整理 '+chosen.length+' 条，原文保留':'保存失败，原文保留'};
}
function roomJob(p,e){
 if(!p.canExtract||!p.allowCommands||!p.inStage)return;
 if(e.kind==='dailyCare'){
   if(!e.preview&&(!availableCare(p)||!p.quiet||p.busy||p.hour<7||p.hour>=23||book.pace==='安静'||p.now<(book.declinedUntil||0)))return;
   const close=bond?.tier>=3;
   const line=e.reason==='早安'?(close?'早呀，今天也想陪你慢慢醒来。':'早上好，今天慢慢来。'):
    e.reason==='晚安'?(close?'晚安，今天辛苦啦，剩下的我们明天再聊。':'夜深了，愿你今晚睡个好觉。'):
    (close?'陪我一起伸个懒腰吧，眼睛也放个假。':'休息一下吧，可以喝口水、看看远处。');
   return {line};
 }
 if(e.kind==='companionRead'){
   const m=selectCards(p).filter(x=>!x.expiresAt&&x.pinned).slice(0,2).map(x=>x.text.slice(0,80));
   return {stats:stats(projected),bond:bond?.tier||0,pace:book.pace,m,waiting:p.now<(book.declinedUntil||0)||(!e.manual&&!availableCare(p))};
 }
 if(e.kind==='companionSay'&&p.quiet&&!p.busy&&p.hour>=7&&p.hour<23&&book.pace!=='安静'&&p.now>=(book.declinedUntil||0)){
   const text=String(e.line||'').trim();
   if(text&&text.length<=72&&!/[\[\]<>\n]/.test(text)){
     if(!e.manual&&!spendCare(p))return;flash(text,p,12000);playAction('tilt');renderMark={emotion:'happy',action:'tilt'};return {ok:true};
   }
 }
 if(['reviewRead','reviewApply','reviewUndo'].includes(e.kind))return reviewCards(p,e);
 if(e.kind==='noteConfirm'){
   try{
     const text=e.text;
     if(typeof text!=='string'||text.length>120||/[\r\n]/.test(text))throw Error();
     const item={source:'room.txt',startLine:1,endLine:1,quote:text,task:e.task,assignee:null,due:null};
     const verified=noteSource(JSON.stringify({todos:[item]}),{entries:[{name:'room.txt',text}]}).todos[0].task;
     const l=ledger();
     if(l.items.some(x=>x.text===verified&&!x.done))return {message:'这件事已记下'};
     if(l.items.length>=48)return {message:'交代已满'};
     l.items.push({id:++l.seq,text:verified,at:0,period:0});
     return {message:commit('stageTimers',l,p)?'已加入交代，请补时间':'保存失败'};
   }catch{return {message:'待办必须出自原文'}}
 }
}

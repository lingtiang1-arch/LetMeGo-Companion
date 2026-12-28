// Adapted from DSH Go companion_memory_rules.dart (normalization and bounded retrieval).
const normalizeCard=t=>original.normalizeRecallText(t).replace(/[A-Z]/g,x=>x.toLowerCase()).replace(/[。！!]+$/,'');
function topic(t){
 const m=normalizeCard(t).match(/^我(?:现在|已经|以前|最|一直|特别|很)*(不再喜欢|不喜欢|讨厌|戒掉了?|戒了|喜欢|偏爱|爱)(?:吃|喝)?(.+?)了?$/);
 return m?[m[2],/^(不|讨厌|戒)/.test(m[1])?-1:1]:null;
}
function category(t){return /约好|约定|答应|提醒/.test(t)?'约定':topic(t)||/习惯|喜欢|爱吃|过敏/.test(t)?'偏好':/朋友|家人|同学|爸爸|姐姐|妈妈|哥哥|妹妹|同事/.test(t)?'人物':'事实'}
function cards(rows){
 const seen=new Map(),recent=new Map();
 return rows.map((m,i)=>({m,i,tag:category(m.text),key:normalizeCard(m.text),pref:topic(m.text)}))
 .sort((a,b)=>b.i-a.i).map(x=>{
   const t=x.pref,old=t&&recent.get(t[0]);
   x.history=!!(old&&old.pref[1]!==t[1]);
   x.merged=seen.has(x.key)||!!(old&&!x.history);
   seen.set(x.key,x);if(t&&!old)recent.set(t[0],x);
   return x;
 });
}
const concepts=[['茶','饮品','饮料','解渴','喝'],['早餐','早饭'],['猫','喵','宠物'],['生日','出生'],['约好','约定','承诺','答应'],['咖啡','拿铁','美式','饮品'],['甜食','布丁','蛋糕','甜点']];
function related(t,q){
 if(!q)return 0;
 if(t.includes(q))return 20;
 let hits=0;for(let i=1;i<q.length;i++)if(t.includes(q.slice(i-1,i+1)))hits++;
 return Math.min(12,hits*3)+(concepts.some(g=>g.some(k=>q.includes(k))&&g.some(k=>t.includes(k)))?2:0);
}
function findCards(arg,rows){
 const query=normalizeCard(arg.replace(/^(搜索|分类)\s*/,''));
 const list=cards(rows).filter(x=>arg==='整理'||arg==='历史'&&(x.history||x.m.fold)||(arg.startsWith('分类')?x.tag===query:arg.startsWith('搜索')&&query&&(x.key.includes(query)||related(x.key,query)>0)));
 return '匹配 '+list.length+' 条（保留原记录，历史及重复项不参与召回）\n'+list.sort((a,b)=>related(b.key,query)-related(a.key,query)).slice(0,12).map(x=>(x.i+1)+'. '+x.tag+(x.m.fold?' [已整理]':x.history?' [历史]':x.merged?' [合并]':'')+' '+x.m.text).join('\n');
}
function selectCards(p){
 const query=normalizeCard(String(p.lastInput||'').slice(-96)),semantic=api.storage.get('concepts',false);
 const finished=api.storage.get('completed',[]);
 const rows=memories(),ranked=cards(rows).filter(x=>!activeFold(x.m,rows,p.now)&&!x.m.event42?.closed&&!x.m.event42?.wait&&(!x.m.event42||x.m.followAt<=p.now)&&!finished.includes(x.m.id)&&!x.history&&!x.merged&&(!x.m.expiresAt||x.m.expiresAt>p.now));
 for(const x of ranked){
   const days=Math.max(0,p.now-x.m.updatedAt)/86400000;
   const similarity=p.ranking?.[x.m.id];
   const linked=p.inStage&&!!query&&continuity?.id===p.chat.id&&p.now-continuity.at<1800000&&continuity.prior.includes(x.m.id);
   x.weight=(linked?7:0)+(responseWording.test(x.m.text)&&x.m.source.kind==="manual"?8:0)+(Number.isFinite(similarity)?Math.max(0,similarity-.35)*65:0)+(x.m.pinned?100:0)+(x.tag==='约定'?3:0)+(x.m.source.kind==='manual'?1:0)+4/(1+days/30)+(semantic?related(x.key,query):0);
 }
 let tokens=0;return ranked.sort((a,b)=>b.weight-a.weight||b.m.updatedAt-a.m.updatedAt).slice(0,recallLimit).map(x=>{const {trace,followAt,askedAt,fold,...core}=x.m;return core}).filter(m=>(tokens+=estimateLookupInputTokens(m.text))<=1200);
}

function level(m,now){
 if(m.expiresAt&&m.expiresAt<=now)return '已淡出';
 if(m.pinned)return '重要';
 if(m.expiresAt)return '近期';
 return '长期';
}
function memoryLayers(arg,p){
 const rows=memories().slice(),all=cards(rows);
 if(/^(近期|长期|重要|已淡出)$/.test(arg)){
   const list=all.filter(x=>!x.history&&!x.merged&&level(x.m,p.now)===arg);
   return arg+' · '+list.length+' 条\n'+list.slice(0,15).map(x=>(x.i+1)+'. '+x.m.text).join('\n');
 }
 const move=/^(近期|长期|重要) +(\d+)$/.exec(arg);
 if(!move)return;
 const i=Number(move[2])-1,m=rows[i];if(!m)return '编号不存在';
 rows[i]={...m,pinned:move[1]==='重要',expiresAt:move[1]==='近期'?p.now+7*DAY_MS:null};
 if(!commit('memories',rows,p))return '未能保存';
 syncPace(logbook(),p);
 return '已改为'+move[1]+(move[1]==='近期'?'，七天后停止召回，原文保留。':'。');
}
function mergeEvidence(rows,p,text,auto){
 const fresh=normalizeCard(text);
 const pref=topic(text);
 const x=cards(rows).find(x=>!x.history&&!x.merged&&(x.key===fresh||pref&&x.pref&&pref[0]===x.pref[0]&&pref[1]===x.pref[1]));
 if(!x)return;
 const m=x.m;
 if(!auto&&x.key===fresh&&m.source.kind==='manual'&&(!m.expiresAt||m.expiresAt>p.now))return '已记住，不重复添加';
 const entry={at:p.now,kind:auto?'重复原话':'用户确认',chat:p.origin||p.chat?.id,old:text};
 if(m.trace?.some(t=>t.at===entry.at&&t.chat===entry.chat&&t.kind===entry.kind))return '已记住，不重复添加';
 rows[x.i]={...m,updatedAt:Math.max(p.now,m.updatedAt),trace:[...(m.trace||[]),entry].slice(-6)};
 if(!auto){rows[x.i].source={kind:'manual'};rows[x.i].expiresAt=null}
 else if(m.expiresAt)rows[x.i].expiresAt=p.now+7*DAY_MS;
 if(!commit('memories',rows,p))return '保存失败';
 return '已保存，合并到第 '+(x.i+1)+' 条，保留来源。';
}
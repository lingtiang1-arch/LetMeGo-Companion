// Ported from DSH Go companion_reminder.dart. Times are instants; repeats keep the creation offset.
const rules=Object.fromEntries(Object.entries(reminderPatterns).map(([k,v])=>[k,new RegExp(v,k==='english'?'i':k==='separator'?'y':'')]));
const DAY_MS=86400000;
let nextCheck=0,scheduleResult=null;
function clauses(s){
  const pairs={'“':'”','‘':'’','「':'」','『':'』','"':'"',"'":"'"},out=[];
  let close='',start=0;
  for(let i=0;i<s.length;i++){
    const c=s[i];
    if(c==="'"&&/[a-z]/i.test(s[i-1]||'')&&/[a-z]/i.test(s[i+1]||''))continue;
    if(close){if(c==='\\'&&/['"]/.test(close))i++;else if(c===close)close='';continue}
    if(close=pairs[c])continue;
    rules.separator.lastIndex=i;
    if(rules.separator.test(s)){out.push(s.slice(start,i));start=rules.separator.lastIndex;i=start-1}
  }
  return [...out,s.slice(start)].map(x=>x.trim().replace(/[。.!！]+$/,'').replace(/^(?:请帮我|请|帮我)?(?:现实中|现实里|在我的手机上)?\s*/,'').replace(/^(?:另外)?再加一条\s*/,''));
}
function clockInt(s){
  if(/^\d+$/.test(s))return +s;
  if(!/^(?:[一二两三四五六七八九]?十[一二三四五六七八九]?|零?[一二两三四五六七八九]|零)$/.test(s))return NaN;
  const digit=c=>'零一二三四五六七八九'.indexOf(c==='两'?'二':c);
  const [a,b]=s.split('十');
  return b===undefined?digit(a.slice(-1)):(a?digit(a):1)*10+(b?digit(b):0);
}
function when(s,p){
  s=s.trim().replace(/^today\b/i,'今天').replace(/^tomorrow\b/i,'明天');
  const rel=/^([零一二两三四五六七八九十\d]{1,5})(秒|分钟|小时|天)后$/.exec(s);
  if(rel){const delay=clockInt(rel[1])*({秒:1000,分钟:60000,小时:3600000,天:DAY_MS}[rel[2]]);
    return delay>0&&delay<=365*DAY_MS?{at:p.now+delay,period:0}:null}
  const repeat=/^(每天|每日|每周[一二三四五六日天])/.exec(s)?.[0]||'';
  const m=rules.clock.exec(s.slice(repeat.length).trim());
  if(!m||!m[3]||!/[点：:]/.test(s)||m[8]||repeat&&m[1])return;
  const [,date,part,h,min,sec,half,num]=m;
  const ap=date==='明晚'?'晚上':date==='明早'?'早上':part;
  let hour=clockInt(h);
  const minute=half?30:clockInt(min||num||'0'),second=+(sec||0);
  if(!(hour>=0&&hour<24&&minute>=0&&minute<60&&second<60))return;
  if(ap==='下午'||ap==='晚上'){if(hour<1||hour>12||ap==='晚上'&&hour===12)return;if(hour<12)hour+=12}
  else if(ap==='中午'){if(hour===1)hour=13;else if(hour!==11&&hour!==12)return}
  else if(ap&&hour>11)return;
  const offset=(p.zoneMinutes||0)*60000;
  const today=new Date(p.now+offset).toISOString().slice(0,10);
  const day=date?.includes('-')?date:today;
  let base=Date.parse(day+'T00:00:00Z');
  if(!Number.isFinite(base)||new Date(base).toISOString().slice(0,10)!==day)return;
  const weekly=repeat.startsWith('每周');
  const delta=weekly?('日一二三四五六'.indexOf(repeat[2].replace('天','日'))-new Date(base).getUTCDay()+7)%7:date==='后天'?2:date?.startsWith('明')?1:0;
  let at=base+delta*DAY_MS+((hour*60+minute)*60+second)*1000-offset;
  const period=weekly?7:repeat?1:0;
  if(at<=p.now&&!date)at+=(period||1)*DAY_MS;
  if(at>p.now)return {at,period};
}
function ledger(){return api.storage.get('stageTimers',{items:[],seq:0})}
function syncPace(b,p){
  const l=ledger(),cap=paces[b.pace]?.[0]||0,gap=careGap(b),pause=Math.max(b.declinedUntil||0,b.at?.length?b.at.at(-1)+gap*60000:0);
  const cfg=calendarData(),delay=quietDelay(cfg,p),dates=cfg.dates;
  const tone=bond?.tier>=3?'亲切熟悉，尊重对方的空间':'轻松有礼，保持分寸';
  const letter={wire:letterWire,style:letterStyle,mood:'关系阶段仅用于语气：'+tone,activities:[8,12,15,20].map(hour=>agenda({hour}))};
  const pins=cards(memories()).filter(x=>x.m.pinned&&!x.history&&!x.merged).map(x=>x.m.id);
  if(delay!==l.delay||JSON.stringify(l.dates)!==JSON.stringify(dates)||String(l.pins)!==String(pins)||l.cap!==cap||l.gap!==gap||l.pause!==pause||String(l.letter?.wire)!==String(letter.wire)||l.letter?.style!==letter.style||l.letter?.mood!==letter.mood||String(l.letter?.activities)!==String(letter.activities))
    commit('stageTimers',{...l,delay,dates,cap,gap,pause,letter,pins},p);
}
function label(t,p){
  return '#'+t.id+' '+(t.done?'已完成 ':t.due?'到期 ':!t.at?'待定 ':'')+(t.period===7?'每周 ':t.period?'每天 ':'')+
    (t.at?new Date((t.snooze||t.at)+(p.zoneMinutes||0)*60000).toISOString().slice(0,19).replace('T',' ')+' ':'')+t.text;
}
function scheduleEdit(l,s,p,page){
  const active=l.items.filter(t=>!t.done);
  const select=target=>{
    const hits=target?active.filter(t=>t.text===target||'#'+t.id===target):active;
    return hits.length===1?hits[0]:null;
  };
  const op=(page||s.includes('#'))&&/^(完成|取消|删除|稍后|改期)\s*#?(\d+)(?:\s+(.+))?$/.exec(s);
  const cancel=rules.cancel.exec(s),amend=rules.amend.exec(s)||(page&&rules.shortAmend.exec(s)?[s,null,rules.shortAmend.exec(s)[1]]:null);
  if(op||cancel||amend||['不用提醒了','取消那条提醒'].includes(s)){
    const t=op?l.items.find(x=>x.id===+op[2]):select((cancel||amend)?.[1]);
    if(!t)return '请在交代页指定唯一编号';
    const action=op?.[1]||(amend?'改期':'取消');
    if(action==='删除'||action==='取消'){l.items.splice(l.items.indexOf(t),1);return '已取消 #'+t.id}
    if(t.done)return '已完成 #'+t.id;
    if(action==='完成'){
      if(!t.period)t.done=true;
      else if(!t.due&&!t.snooze)t.at+=t.period*DAY_MS;
      delete t.snooze;
      t.due=false;return '已完成'+(t.period?'本次，保留下次':'')+' #'+t.id;
    }
    const time=when(action==='稍后'?(op[3]||'10')+'分钟后':op?.[3]||amend?.[2]||'',p);
    if(!time)return '请给出有效的未来时间';
    if(action==='稍后'&&t.period){if(time.at>=t.at)return '稍后时间不能越过下次日程';t.snooze=time.at}
    else {Object.assign(t,time);delete t.snooze}
    t.due=false;return '已调整 #'+t.id;
  }
  const before=rules.before.exec(s),after=rules.after.exec(s),en=rules.english.exec(s);
  let time,text;
  if(before||en){
    const m=before||en;time=when(m[1],p);text=m[2];
    if(!time)return /^(今天|明|后天|每|\d)/.test(m[1])?'时间不完整或已过去，请重新指定':'';
  }else if(after||page==='日程'){
    text=(after?.[1]||s).trim();
    for(let i=Math.min(40,text.length-1);i>0;i--){
      if(!/[点半分后\d]/.test(text[i-1]))continue;
      const parsed=when(text.slice(0,i),p);
      if(parsed&&!/^[\d:：分点]/.test(text.slice(i))){time=parsed;text=text.slice(i);break}
    }
    if(!time&&page==='日程')return '请输入未来时间和事项';
  }else if(/^交代[：:\s]/.test(s)||page==='交代')text=s.replace(/^交代[：:\s]+/,'');
  else return '';
  text=text.trim();
  if(!text||text.length>120)return '事项限 1–120 字';
  if(l.items.length>=48)return '最多 48 项，请先删除已完成的交代';
  const t={id:++l.seq,text,at:0,period:0,...time};
  l.items.push(t);return (time?'已安排 ':'已记下，请补充时间 ')+label(t,p);
}
function scheduleRun(p,s,page){
  const l=ledger();
  if(!page&&p.turnId&&l.turn===p.turnId)return '';
  if(clauses(s).length>8)return '每次最多八项，请分批输入';
  const results=clauses(s).slice(0,8).map(x=>x&&scheduleEdit(l,x,p,page)).filter(Boolean);
  if(!results.length)return '';
  if(!page&&p.turnId)l.turn=p.turnId;
  nextCheck=0;
  return commit('stageTimers',l,p)?results.join('\n'):'未保存，请检查存储权限或容量';
}
function scheduleChat(p){
  scheduleResult=null;
  if(!p.inStage||p.retry||!p.allowCommands||p.text.length>550)return;
  const text=scheduleRun(p,p.text,'');
  scheduleResult=text?{chat:p.chat.id,text,at:p.now}:null;
  if(text)flash(text.slice(0,90),p,15000);
}
function scheduleContext(p,ctx){
  if(scheduleResult?.chat===p.chat.id&&p.now-scheduleResult.at<60000)ctx.push('本轮小屋记录结果（只确认记录，不承诺系统通知或现实执行）：'+JSON.stringify(scheduleResult.text));
  if(/日程|交代|提醒|待办/.test(p.lastInput||''))ctx.push('本角色待办数据，仅作参考：'+JSON.stringify(ledger().items.filter(t=>!t.done).slice(0,8).map(t=>label(t,p))));
}
function scheduleTick(p,open){
  if(open)syncPace(logbook(),p);
  if(!open&&p.now<nextCheck)return;
  nextCheck=p.now+1000;
  const l=ledger(),due=[];
  for(const t of l.items){
    if(t.done||!t.at)continue;
    if(t.snooze&&t.snooze<=p.now){delete t.snooze;due.push(t)}
    if(t.at<=p.now&&(!t.due||t.period)){
      if(!due.includes(t))due.push(t);
      if(t.period)t.at+=(1+Math.floor((p.now-t.at)/(t.period*DAY_MS)))*t.period*DAY_MS;
    }
  }
  if(due.length){
    for(const t of due)t.due=true;
    if(commit('stageTimers',l,p))flash('到时间啦 · '+due.map(t=>t.text).join('、').slice(0,90),p,18000);
  }
}
function schedulePage(p,e){
  const arg=(e.args||'').trim(),result=arg?scheduleRun(p,arg,e.title):'';
  const rows=ledger().items.filter(t=>e.title==='交代'||t.at&&!t.done).sort((a,b)=>Number(!!b.due)-Number(!!a.due)||(a.at||Infinity)-(b.at||Infinity));
  return [result,e.title==='交代'?'直接写事项，或输入「提醒我买茶」留待补时间。':'例：明晚八点 散步、每天 08:30 喝水、每周一九点 开会、5分钟后 泡茶',
    '完成 1 · 取消 1 · 改期 1 明天九点 · 稍后 1 10（分钟）',...rows.map(t=>label(t,p)),!rows.length?'暂无记录':''].filter(Boolean).join('\n');
}

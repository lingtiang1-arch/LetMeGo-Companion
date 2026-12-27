// Bounded reconstruction: never award affinity, spend inventory or run external tasks.
const hobbies=['画画','阅读','园艺','烘焙','手作'];
const projects={
  画画:['给一只猫画了轮廓','调出蜂蜜色，给小猫上色','把画装进木框，挂在窗边'],
  阅读:['挑了一本讲海岛的书','读到了灯塔那章，抄下喜欢的句子','读完了最后一页，写下一段读后感'],
  园艺:['把薄荷枝插进水瓶','给薄荷换了水，发现了细根','把生根的薄荷移进小陶盆'],
  烘焙:['挑了一份小饼干的配方','试烤了一盘，边缘略焦','调低炉温，烤出了酥脆的小饼干'],
  手作:['挑了两片压花','用压花和棉线做了一枚书签','把做好的书签夹进了画册']
};
function calendarData(){return api.storage.get('calendar',{interest:'',dates:[],started:0,visits:[]})}
function interest(cfg,p){
  if(hobbies.includes(cfg.interest))return cfg.interest;
  const bio=String(api.storage.get('roomOptions',{}).persona?.persona||'')+String(p.traits||cfg.suggested||'');
  return /植物|花|自然/.test(bio)?'园艺':/小说|书|读/.test(bio)?'阅读':/厨|烘|甜点/.test(bio)?'烘焙':/手工|编织/.test(bio)?'手作':'画画';
}
function todayEvents(cfg,p){return cfg.dates.filter(x=>x.date===p.day.slice(5)).map(x=>x.name)}
function livingPage(p,arg){
 const cfg=calendarData();
 let status='';
 if(arg){
   const m=/^(生日|纪念日|特殊日)\s+(\d\d-\d\d)(?:\s+(.{1,26}))?$/.exec(arg);
   if(m){
     const date=Date.parse('2000-'+m[2]+'T00:00:00Z');
     if(!Number.isFinite(date)||new Date(date).toISOString().slice(5,10)!==m[2])return '日期无效';
     const name=m[1]+(m[3]?' · '+m[3]:'');
     if(cfg.dates.length>=24)return '日期已满，请先移除';
     if(!cfg.dates.some(x=>x.date===m[2]&&x.name===name))cfg.dates.push({name,date:m[2]});
   }else if(/^移除 \d+$/.test(arg)&&cfg.dates[+arg.slice(3)-1])cfg.dates.splice(+arg.slice(3)-1,1);
   else if(/^兴趣 (画画|阅读|园艺|烘焙|手作|自动)$/.test(arg)){
     cfg.interest=arg.slice(3)==='自动'?'':arg.slice(3);cfg.started=p.now;
   }else return '请按示例输入兴趣、日期或移除编号';
   if(!commit('calendar',cfg,p))return '未保存';
   syncPace(logbook(),p);status='已保存 · ';
 }
 const h=interest(cfg,p);
 return status+'下一步 · '+everyday(p).plan+'\n兴趣 '+h+' · 现在 '+agenda(p)+'\n'+(todayEvents(cfg,p).length?'今天 '+todayEvents(cfg,p).join('、')+'\n':'')+
 '输入 兴趣 画画/阅读/园艺/烘焙/手作/自动\n生日 04-12 ｜ 纪念日 06-18 初遇 ｜ 特殊日 07-01 旅行 ｜ 移除 1\n'+
 cfg.dates.map((x,i)=>(i+1)+'. '+x.date+' '+x.name).join('\n')+'\n最近生活\n'+diary().entries.slice(0,4).map(e=>e.day+' '+e.text).join('\n');
}
function dayKey(ms,p){return new Date(ms+(p.zoneMinutes||0)*60000).toISOString().slice(0,10)}
function catchUp(p,from,cfg){
 const logs=[],span=Math.min(7,Math.floor((p.now-from)/DAY_MS)),hobby=interest(cfg,p);
 let pos=journal.hobby===hobby?(journal.progress||0):0;
 for(let i=span;i>=1;i--){
   const at=p.now-i*DAY_MS,day=dayKey(at,p);
   if(journal.entries.some(e=>e.day===day&&e.project))continue;
   if(cfg.started&&at<cfg.started)continue;
   const phase=pos%3,scene=projects[hobby][phase];
   const memory=phase===2?'。把'+giftNames[(Math.floor(at/DAY_MS)+pos)%giftNames.length]+'放在桌边，想等你回来给你看':'';
   const meal=['煮了热粥','做了番茄三明治','烤了面包'][Math.floor(at/DAY_MS)%3];
   logs.unshift({day,at,minutes:1440,project:hobby,text:'早上'+meal+'。下午'+scene+memory+'。晚上收拾好桌面，准备休息。'});
   pos++;
 }
 return {logs,hobby,progress:pos};
}
function rhythm(p){
 const cfg=calendarData(),today=todayEvents(cfg,p);
 if(p.traits)cfg.suggested=p.traits;
 if(!cfg.started)cfg.started=p.now;
 if(p.now>=(book.declinedUntil||0)&&today.length&&cfg.mark!==p.day&&book.pace!=='安静'&&p.hour>=7&&p.hour<23){
   cfg.mark=p.day;flash('今天是'+today.join('、')+'，想陪你一起庆祝。',p,16000);
 }
 commit('calendar',cfg,p);
}
function noteReply(p){
 if(!p.inStage||p.retry)return;
 const cfg=calendarData(),now=p.now;
 if(now-(cfg.visits.at(-1)||0)<600000)return;
 cfg.visits=[...cfg.visits.filter(t=>now-t<14*DAY_MS),now].slice(-24);
 if(commit('calendar',cfg,p))syncPace(logbook(),p);
}
function quietDelay(cfg,p){
 const recent=cfg.visits.filter(x=>p.now-x<14*DAY_MS);
 if(recent.length<4)return 0;
 const hours=recent.map(t=>new Date(t+(p.zoneMinutes||0)*60000).getUTCHours());
 return hours.some(h=>Math.abs(h-p.hour)<=2)?0:90;
}

// Local-only keepsakes. A date can be settled once, and only after a successful journal write.
function advanceProjects(p,next,logs,hobby,progress){
  const album={...(next.album||{})};
  const stock=[...(next.stock||[])];
  const unlocks=[...(next.unlocks||[])];
  const tier=Math.max(0,Math.min(5,bond?.tier||0));
  let milestone='';
  const stories=['','在窗边留了第二把椅子','把两人的名字写在书签上','为下次相聚留了一盏灯','把四季的片段装订成书','在时间胶囊里放进一封长信'];
  for(const row of [...logs].reverse()){
    if(row.day<=(next.settled||''))continue;
    next.settled=row.day;
    const k=Math.floor(row.at/DAY_MS)%giftNames.length;
    const name=giftNames[k];
    const prev=album[k];
    album[k]={name,first:prev?.first||row.day,count:(prev?.count||0)+1};
    stock.unshift({k,day:row.day});
    row.found=name;
    if(tier&&!unlocks.includes(tier)){
      milestone=stories[tier];unlocks.push(tier);row.text+=milestone+'。';
    }
  }
  const todo=projects[hobby][progress%3];
  return {...next,stock:stock.slice(0,7),album,unlocks,nextStep:todo,milestone:milestone||next.milestone};
}
function collection(p,arg){
  let d=diary();
  if(/^赠送 [1-7]$/.test(arg)){
    const idx=Number(arg.slice(3))-1,row=d.stock?.[idx];
    if(!row)return '物件不存在，请刷新';
    const name=d.album[row.k].name;
    const stock=d.stock.slice();stock.splice(idx,1);
    const next={...d,stock,given:[{day:p.day,name},...(d.given||[])].slice(0,14)};
    if(!commit('daily',next,p))return '未能保存，物件保留';
    journal=next;d=next;flash('谢谢你送我的'+name+'。',p,7000);
  }else if(arg)return '请输入 赠送 编号';
  const list=(d.stock||[]).map((r,i)=>(i+1)+'. '+d.album[r.k].name+' · '+r.day);
  return '窗边物件 · '+list.length+'/7（输入 赠送 1 送给角色）\n'+(list.join('\n')||'离开满一天，回来时看看窗边。')+
    '\n收藏册 · 已发现 '+Object.keys(d.album||{}).length+' 种\n'+Object.values(d.album||{}).map(x=>x.name+' × '+x.count).join('、')+
    '\n最近赠送：'+(d.given||[]).slice(0,4).map(x=>x.name).join('、')+'\n关系故事：'+(d.milestone||'等待相识更久');
}
function everyday(p){
 const d=diary(),cfg=calendarData(),h=interest(cfg,p);
 const recent=(d.given||[]).filter(r=>r.day===p.day);
 return {hobby:h,plan:d.hobby===h&&d.nextStep||projects[h][0],milestone:d.milestone||'',received:recent.map(x=>x.name)};
}

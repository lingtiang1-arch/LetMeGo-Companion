// DSH Go bridge state and confirmed memory selector are bundled by build.mjs.
// Pace and night boundaries follow companion_initiative.dart. Foreground rooms only.
// Initiative pacing is read from upstream at build time.
const actionKinds=['pet','snack','play','rest','wake','pet','pet','pet','pet'];
const phaseNames=['初见','熟悉','亲近','相伴'];
let projected,book,lastQuiet=0,invited=false,notice='',until=0,renderMark=null;
function flash(line,p,ms=8000){notice=line;until=p.now+ms}
function commit(k,data,p){
  if(api.storage.set(k,data)){if(k==='initiative')syncPace(data,p);if(k==='memories')syncPace(logbook(),p);return true;}
  flash('未保存，请检查存储权限或容量',p);return false;
}
function readLife(p){
  const v=api.storage.get('vitals',null);
  return v?.lastEvents&&Number.isFinite(v.anchorAt)?v:original.initialState(p.now);
}
function affect(p,kind){
  const old=readLife(p);
  let next=kind==='wake'?original.advanceState(old,p.now):original.applyEvent(old,kind,p.now);
  if(!next)return false;
  if(kind==='wake'||(old.activity==='rest'&&kind==='pet')){next.activity='idle';next.activityUntil=null}
  if(!commit('vitals',next,p))return false;
  projected=next;return true;
}
function stats(v){
  const percent=x=>Math.round(x*100);
  const level=BOND_STEPS.filter(x=>v.closeness>=x).length;
  return '亲密 '+percent(v.closeness)+' · 精力 '+percent(v.energy)+' · 心情 '+percent(v.valence);
}
function logbook(){return api.storage.get('initiative',{pace:'偶尔',at:[],last:0})}
function settleCare(p){
 if(!p.inStage||p.retry)return;
 const b=logbook(),text=(p.text||'').trim();
 const pause=/^(?:我)?(?:现在|这会儿)?(?:有点忙|很忙|在忙|忙着呢|别打扰我|先不聊了|不想聊|让我静静|晚点聊)[呀啊了吧。！!，,\s]*$/.test(text);
 const resume=/^(?:我)?(?:可以聊了|有空了|忙完了)[。！!]*$/.test(text);
 const next={...b,missed:0,answeredAt:p.now,...(pause?{declinedUntil:p.now+refusalMs}:resume?{declinedUntil:0}:{})};
 if(commit('initiative',next,p)){book=next;until=0;lastQuiet=p.now}
}
function careGap(b){
 const gap=paces[b.pace]?.[1]||0;
 return gap*Math.min(3,1+Math.max(0,(b.missed||0)-1)*.5);
}
function availableCare(p){
 const pace=paces[book.pace],at=book.at.filter(t=>p.now-t<DAY_MS);
 return pace&&p.now>=(book.declinedUntil||0)&&at.length<pace[0]&&p.now-(at.at(-1)||0)>=(careGap(book)+quietDelay(calendarData(),p))*60000;
}
function spendCare(p){
 if(!availableCare(p))return false;
 const next={...book,at:[...book.at.filter(t=>p.now-t<DAY_MS),p.now],missed:Math.min(5,(book.missed||0)+1)};
 if(!commit('initiative',next,p))return false;
 book=next;invited=true;return true;
}
function welcome(p,open){
  const day=p.hour>=7&&p.hour<23;
  if(open){book=logbook();invited=false;lastQuiet=p.now;until=0}
  if(!p.quiet||p.event||!day||p.busy)lastQuiet=p.now;
  const pace=paces[book.pace];
  if(p.now<(book.declinedUntil||0))return;
  if(!pace||!day||p.busy||!p.quiet)return;
  if(open&&availableCare(p)&&p.now-book.last>=stayGap){
    const next={...book,last:p.now};
    if(commit('initiative',next,p)){
      book=next;
      flash((p.hour<10?'早安':p.hour<18?'午安':'晚上好')+((rapport>=60||projected.closeness>=.03)?'，老朋友，今天想聊点什么？':'，来坐一会儿吧。'),p);
    }
  }
  if(invited||p.now-lastQuiet<pace[2]*1000||life.mood==='sleeping')return;
  if(spendCare(p)){
    nextIdle=p.now+45000;
    const reminder=promises()[0];
    const text=reminder?'还记得「'+reminder.m.text.slice(0,36)+'」，想接着聊聊吗？':projected.energy<.5?'忙了这么久，陪我歇一会儿好吗？':(rapport>=60||projected.closeness>=.03)?'还想和你多待一会儿，今天过得怎么样？':'要不要一起玩一会儿？';
    const cfg=calendarData(),day=todayEvents(cfg,p)[0];
    const favor=(care?.day===p.day&&care.count>=3&&care.action===2);
    const rest=projected.energy<.42;
    const topic=day?'今天是'+day+'，想怎么过呀？':rest?'想陪你安静歇一会儿，可以吗？':favor?'刚才玩得很开心，要再来一次吗？':'';
    flash(inviteLine(p,reminder?text:topic||text,!!(reminder||topic)),p,15000);
    const gesture=rest?'tilt':favor?'sway':'nodSmall';playAction(gesture);renderMark={emotion:rest?'calm':'happy',action:gesture};
  }
}
function memories(){return api.storage.get('memories',[])}
function editMemory(arg,p,auto=false){
  if(!auto&&/^(时间线|待跟进|跟进|取消跟进|结束跟进)( |$)/.test(arg))return chronicle(arg,p);
  if(/^(近期|长期|重要|已淡出)( |$)/.test(arg))return memoryLayers(arg,p)||'请输入分层名称和编号';
  if(/^来源 +\d+$/.test(arg)){
    const m=memories()[Number(arg.split(/ +/)[1])-1];
    if(!m)return '编号不存在';
    return [m.text,...(m.trace||[]).map(t=>new Date(t.at).toISOString().slice(0,10)+' · '+t.kind+(t.chat?' · '+t.chat:'')+(t.old?' · 原文 '+t.old:'')),!m.trace?'旧记录 · '+m.source.kind:''].filter(Boolean).join('\n');
  }
  if(['自动开启','自动关闭'].includes(arg)){
    const yes=arg==='自动开启';
    if(yes&&!p.canExtract)return '请先升级酒馆并授权舞台、面板、聊天、提示词、存储和记忆提取';
    candidate=waiting=null;if(!yes)commit("memoryQueue",[],p);
    return commit('automatic',yes,p)?yes?'已开启，每轮至多额外调用当前模型一次，可能计费。':'已关闭，已保存的记忆保留。':'无法保存';
  }
  if(/^(搜索 |分类 |历史$|整理$)/.test(arg))return findCards(arg,memories());
  if(['联想开启','联想关闭'].includes(arg))return commit('concepts',arg==='联想开启',p)?'本地词义联想已'+arg.slice(2):'保存失败';
  const rows=memories().slice(),match=arg.match(/^(删除|修改|置顶|取消置顶)\s+(\d+)(?:\s+(.+))?$/u);
  if(!arg||/^查看(?:\s+\d+)?$/.test(arg)){
    const pages=Math.max(1,Math.ceil(rows.length/3));
    const page=Math.min(pages,Math.max(1,Number(arg.split(/\s+/)[1])||1));
    const offset=(page-1)*3;
    return '记忆 '+rows.length+' / 512 条 · 第 '+page+'/'+pages+' 页\n'+rows.slice(offset,offset+3).map((m,i)=>(offset+i+1)+'. '+(m.pinned?'★ ':'')+(m.source.kind==='auto'?'[AI] ':'')+m.text).join('\n')+
      '\n近期/长期/重要 编号 · 近期七天后淡出，原文保留 ｜ 来源 编号 ｜ 搜索 关键词 ｜ 分类 偏好/约定/人物/事实 ｜ 整理 ｜ 历史 ｜ 联想开启/关闭\n/小屋记忆 查看 页码 ｜ 记住 内容 ｜ 修改 编号 新内容 ｜ 删除 编号 ｜ 置顶 编号 ｜ 取消置顶 编号\n/小屋记忆 自动开启 或 自动关闭（当前'+(api.storage.get('automatic',false)?'开':'关')+'）。开启后会把候选原句额外发给当前模型，可能计费。';
  }
  const index=match?Number(match[2])-1:rows.length;
  if(match&&!rows[index])return '编号不存在';
  if(match&&match[1]!=='修改'){
    if(match[3])return '请只输入操作和编号';
    if(match[1]==='删除'){if(!commit('memoryQueue',[],p))return '保存失败，无法取消待提取任务';waiting=null;rows.splice(index,1);}
    else rows[index]={...rows[index],pinned:match[1]==='置顶',expiresAt:match[1]==='置顶'?null:rows[index].expiresAt,updatedAt:Math.max(rows[index].createdAt,p.now)};
  }else{
    const text=original.normalizeRecallText(match?match[3]||'':arg.replace(/^记住\s+/, ''));
    if(!match&&!/^记住\s+/.test(arg))return '使用 /小屋记忆 记住 内容';
    if(!match){if(!text||text.length>512)return '请输入 1 到 512 个有效字符';const result=!p.recent&&mergeEvidence(rows,p,text,auto);if(result)return result}
    if(cards(rows).some(x=>x.i!==index&&!x.history&&x.key===normalizeCard(text)))return '已记住，不重复添加';
    if(!match&&rows.length>=512)return '已满 512 条，请先整理';
    const id='xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g,()=>Math.floor(Math.random()*16).toString(16));
    const item={...(rows[index]||{id,kind:'fact',keywords:[],source:{kind:'manual'},expiresAt:null,pinned:false,createdAt:p.now}),text,updatedAt:p.now};
    if(p.recent)item.expiresAt=p.now+7*DAY_MS;
    delete item.followAt;delete item.askedAt;delete item.fold;const previous=item.trace;delete item.trace;item.source={kind:'manual'};item.updatedAt=Math.max(item.createdAt,p.now);
    if(!text||!original.validMemory(item,true))return '请输入 1 到 512 个有效字符';
    if(auto){item.source={kind:'auto'};item.kind=/喜欢|偏爱|讨厌|习惯/.test(text)?'preference':'fact'}
    item.trace=[...(previous||[]),{at:p.now,kind:p.batch?'AI 批量提取':auto?'AI 摘录':match?'手动更正':'手动保存',chat:p.origin||p.chat?.id,old:match?rows[index].text:''}].slice(-6);
    delete item.event42;
    if(auto&&p.event42){
      item.event42=p.event42;
      if(p.event42.followAt)item.followAt=p.event42.followAt;
    }
    rows[index]=item;
  }
  return commit('memories',rows,p)?'已保存，共 '+rows.length+' 条记忆':'保存失败，请检查容量和权限';
}
function command(p){
  const name=p.cmd.replace(/^\//,''),arg=(p.args||'').trim();
  if(name==='小屋日记'){
    const entries=diary().entries;
    return {text:'小屋日记 · 离开半小时后重返小屋会生成故事\n'+entries.map(x=>x.day+(x.ai?' · AI':'')+' · 离开 '+x.minutes+' 分钟\n'+x.text).join('\n')};
  }
  if(!['陪伴','主动陪伴','小屋记忆'].includes(name))return;
  if(name==='小屋记忆')return {text:editMemory(arg,p)};
  if(name==='主动陪伴'){
    if(arg==='稍后'){const next={...logbook(),declinedUntil:p.now+(paces[logbook().pace]?.[1]||360)*60000};if(!commit('initiative',next,p))return {text:'无法保存'};book=next;until=0;return {text:'已暂停一个主动间隔'}}
    if(!Object.hasOwn(paces,arg))return {text:'输入 稍后 可暂停一个主动间隔。当前为'+logbook().pace+'。可选 安静、偶尔、经常、活跃。23 点至次日 7 点静音。'};
    const next={...logbook(),pace:arg};
    if(!commit('initiative',next,p)) return {text:'无法保存'};
    book=next;until=0;lastQuiet=p.now;return {text:'主动陪伴已设为'+arg};
  }
  return {text:relationText()+'\n'+summary(readCare(p))+'\n'+stats(original.publicState(readLife(p),p.now))+
    '\n/小屋记忆 查看或编辑本角色的记忆与自动提取设置\n/主动陪伴 调整频率。记忆只加入小屋的模型请求。'};
}
function expression(p){
  const text=p.text||'',s=p.status?.mood||text;
  const parse=(key,map)=>{const m=text.match(new RegExp('(?:\\[|【)'+key+'[:：]\\s*([^\\]】]{1,24})[\\]】]'));return m&&Object.hasOwn(map,m[1].trim())?map[m[1].trim()]:null};
  const emotion=parse('表情',marks.emotions)||(/难过|伤心|流泪/.test(s)?'sad':/生气|愤怒/.test(s)?'angry':/害羞|脸红/.test(s)?'shy':/开心|高兴|喜欢|笑/.test(s)?'happy':'calm');
  const action=parse('动作',marks.actions)||(/摇头/.test(s)?'shake':/歪头/.test(s)?'tilt':/点头/.test(s)?'nod':'nodSmall');
  return {emotion,action};
}

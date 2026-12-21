// DSH Go bridge state and confirmed memory selector are bundled by build.mjs.
// Pace and night boundaries follow companion_initiative.dart. Foreground rooms only.
const paces={'安静':null,'偶尔':[2,360,45],'经常':[6,120,30],'活跃':[12,30,20]};
const actionKinds=['pet','snack','play','rest','wake','pet','pet','pet','pet'];
const phaseNames=['初见','熟悉','亲近','相伴'];
let projected,book,lastQuiet=0,invited=false,notice='',until=0,renderMark=null;
function flash(line,p,ms=8000){notice=line;until=p.now+ms}
function commit(k,data,p){
  if(api.storage.set(k,data))return true;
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
  return phaseNames[level]+' · 亲密 '+percent(v.closeness)+' · 精力 '+percent(v.energy)+' · 心情 '+percent(v.valence);
}
function logbook(){return api.storage.get('initiative',{pace:'偶尔',at:[],last:0})}
function welcome(p,open){
  const day=p.hour>=7&&p.hour<23;
  if(open){book=logbook();invited=false;lastQuiet=p.now;until=0}
  if(!p.quiet||p.event||!day||p.busy)lastQuiet=p.now;
  const pace=paces[book.pace];
  if(!pace||!day||p.busy||!p.quiet)return;
  if(open&&p.now-book.last>=1800000){
    const next={...book,last:p.now};
    if(commit('initiative',next,p)){
      book=next;
      flash((p.hour<10?'早安':p.hour<18?'午安':'晚上好')+(projected.closeness>=.03?'，老朋友，今天想聊点什么？':'，来坐一会儿吧。'),p);
    }
  }
  if(invited||p.now-lastQuiet<pace[2]*1000||life.mood==='sleeping')return;
  const at=book.at.filter(t=>p.now-t<86400000);
  if(at.length>=pace[0]||p.now-(at.at(-1)||0)<pace[1]*60000)return;
  invited=true;
  const next={...book,at:[...at,p.now]};
  if(commit('initiative',next,p)){
    book=next;
    const text=projected.energy<.5?'忙了这么久，陪我歇一会儿好吗？':projected.closeness>=.03?'还想和你多待一会儿，今天过得怎么样？':'要不要一起玩一会儿？';
    flash(text,p,15000);playAction('tilt');renderMark={emotion:'happy',action:'tilt'};
  }
}
function memories(){return api.storage.get('memories',[])}
function editMemory(arg,p){
  const rows=memories().slice(),match=arg.match(/^(删除|修改|置顶|取消置顶)\s+(\d+)(?:\s+(.+))?$/u);
  if(!arg||/^查看(?:\s+\d+)?$/.test(arg)){
    const pages=Math.max(1,Math.ceil(rows.length/3));
    const page=Math.min(pages,Math.max(1,Number(arg.split(/\s+/)[1])||1));
    const offset=(page-1)*3;
    return '记忆 '+rows.length+' 条 · 第 '+page+'/'+pages+' 页\n'+rows.slice(offset,offset+3).map((m,i)=>(offset+i+1)+'. '+(m.pinned?'★ ':'')+m.text).join('\n')+
      '\n/小屋记忆 查看 页码 ｜ 记住 内容 ｜ 修改 编号 新内容 ｜ 删除 编号 ｜ 置顶 编号 ｜ 取消置顶 编号';
  }
  const index=match?Number(match[2])-1:rows.length;
  if(match&&!rows[index])return '编号不存在';
  if(match&&match[1]!=='修改'){
    if(match[3])return '请只输入操作和编号';
    if(match[1]==='删除')rows.splice(index,1);
    else rows[index]={...rows[index],pinned:match[1]==='置顶',updatedAt:p.now};
  }else{
    const text=original.normalizeRecallText(match?match[3]||'':arg.replace(/^记住\s+/, ''));
    if(!match&&!/^记住\s+/.test(arg))return '使用 /小屋记忆 记住 内容';
    if(rows.some((m,i)=>i!==index&&m.text===text))return '已记住，不重复添加';
    if(!match&&rows.length>=48)return '已满 48 条，请先整理';
    const id='xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g,()=>Math.floor(Math.random()*16).toString(16));
    const item={...(rows[index]||{id,kind:'fact',keywords:[],source:{kind:'manual'},expiresAt:null,pinned:false,createdAt:p.now}),text,updatedAt:p.now};
    if(!text||!original.validMemory(item,true))return '请输入 1 到 512 个有效字符';
    rows[index]=item;
  }
  return commit('memories',rows,p)?'已保存，共 '+rows.length+' 条记忆':'保存失败，请检查容量和权限';
}
function command(p){
  const name=p.cmd.replace(/^\//,''),arg=(p.args||'').trim();
  if(!['陪伴','主动陪伴','小屋记忆'].includes(name))return;
  if(name==='小屋记忆')return {text:editMemory(arg,p)};
  if(name==='主动陪伴'){
    if(!Object.hasOwn(paces,arg))return {text:'当前为'+logbook().pace+'。可选 安静、偶尔、经常、活跃。23 点至次日 7 点静音。'};
    const next={...logbook(),pace:arg};
    if(!commit('initiative',next,p)) return {text:'无法保存'};
    book=next;until=0;lastQuiet=p.now;return {text:'主动陪伴已设为'+arg};
  }
  return {text:summary(readCare(p))+'\n'+stats(original.publicState(readLife(p),p.now))+
    '\n/小屋记忆 查看或编辑本角色的已确认记忆\n/主动陪伴 调整频率。记忆只加入小屋的模型请求。'};
}
function expression(p){
  const text=p.text||'',s=p.status?.mood||text;
  const parse=(key,map)=>{const m=text.match(new RegExp('(?:\\[|【)'+key+'[:：]\\s*([^\\]】]{1,24})[\\]】]'));return m&&Object.hasOwn(map,m[1].trim())?map[m[1].trim()]:null};
  const emotion=parse('表情',marks.emotions)||(/难过|伤心|流泪/.test(s)?'sad':/生气|愤怒/.test(s)?'angry':/害羞|脸红/.test(s)?'shy':/开心|高兴|喜欢|笑/.test(s)?'happy':'calm');
  const action=parse('动作',marks.actions)||(/摇头/.test(s)?'shake':/歪头/.test(s)?'tilt':/点头/.test(s)?'nod':'nodSmall');
  return {emotion,action};
}

const scene=window.companionScene;
let prev=0,daylight='',room='',care,patUntil=0;
const choices=['摸头','投喂','玩耍','休息','唤醒','拥抱','连续轻戳','轻触','摇晃'];
function readCare(p){
  const c=api.storage.get('care',{});
  return c?.day===p.day?c:{day:p.day,count:0};
}
function summary(c){return '今日互动 '+c.count+' 次'+(choices[c.action]?' · '+choices[c.action]:'')}
api.on('chat.command',p=>{
  if(p.cmd==='陪伴'||p.cmd==='/陪伴')return {text:summary(readCare(p))+'。在聊天菜单中进入陪伴小屋。'};
});
api.on('prompt.sections',p=>{
  const c=readCare(p);
  if(c.chat===p.chat.id&&choices[c.action]&&p.now>=c.at&&p.now-c.at<300000)
    return {sections:[...(p.sections||[]),{id:api.id,priority:45,text:'陪伴小屋里，用户刚与你进行了「'+choices[c.action]+'」互动。可自然回应，保持原角色设定。'}]};
});
api.on('turn.reply',p=>{
  if(room!==p.chat.id)return;
  touched();life.speech=clamp(p.text.length*.09,.6,5);
  setEmotion(/开心|高兴|喜欢|笑/.test(p.status?.mood||p.text)?'happy':'calm');
});
api.on('ui.stage',p=>{
  ops=[];
  const e=p.event||{},tod=timeOfDay(new Date(p.now).getHours()),night=tod==='night';
  const open=e.kind==='open'||room!==p.chat.id;
  if(open){
    room=p.chat.id;scene.clear();scene.resize();prev=p.elapsed;
    Object.assign(life,{mood:'idle',pointer:null,patting:false,speech:0,sleep:0,pat:0,tailKick:0});
    life.actions.clear();life.face.clear();patUntil=0;touched();setEmotion('calm');
  }
  if(open||care?.day!==p.day)care=readCare(p);
  if(open||daylight!==tod||REDUCED!==p.reduced){
    daylight=document.documentElement.dataset.tod=tod;REDUCED=p.reduced;
    scene.configure({night,reducedMotion:REDUCED});
  }
  const dt=clamp((p.elapsed-prev)/1000,.001,.06);prev=p.elapsed;clock+=dt*1000;
  life.vitals.energy=clamp((p.meters?.['status-bar']??75)/100,0,1);
  life.vitals.closeness=clamp((p.meters?.rapport??0)/100,0,1);
  life.drowsy=night?.4:0;
  if(e.kind==='move'||e.kind==='press')life.pointer=[(e.x-180)/135,(165-e.y)/112];
  if(e.kind==='cancel'||e.kind==='resize')life.pointer=null;
  if(e.kind==='button'||e.kind==='tap'||e.kind==='gesture'){
    life.pointer=null;
    const action=e.kind==='gesture'?({hug:5,tease:6,tap:7,shake:8,pat:0,head:0}[e.name]??7):e.kind==='tap'?(e.y<164?0:2):e.index===3&&life.mood==='sleeping'?4:e.index;
    touched();
    care={day:p.day,count:(Number(care.count)||0)+1,action,at:p.now,chat:p.chat.id};
    api.storage.set('care',care);
    if(action===0){patUntil=clock+970;scene.marks.hearts(180,90);playAction('nodSmall');setEmotion('happy')}
    if(action===1){scene.marks.snack([70,285],mouthOnScreen(),'#e89d45');life.speech=1;playAction('nodSmall');setEmotion('happy')}
    if(action===2){life.tailKick=1;playAction('sway');scene.marks.note(260,116);setEmotion('shy')}
    if(action===3){life.speech=0;setMood('sleeping');scene.marks.zzz(246,90)}
  }
  if(p.busy)setMood('thinking');
  else if(life.mood!=='sleeping')setMood(life.speech>0?'speaking':'idle');
  life.patting=clock<patUntil;
  life.pat=ease(life.pat,life.patting?1:0,7,dt);
  const v={},m={tailIds:['tail'],set(k,n){v[k]=n},add(k,n){v[k]=(v[k]||0)+n}};
  animate.before(m,dt);animate.after(m,dt);
  if(!p.live||p.mini){draw(v,night);scene.step(dt,0)}else if(scene.busy())scene.clear();
  const mood={idle:'陪着你',thinking:'思考中',speaking:'说话中',sleeping:'睡着了'}[life.mood];
  return {ops,background:night?'#193846':'#32645c',caption:p.char.name+' · '+mood+' · '+summary(care),
    buttons:choices.slice(0,3).concat(life.mood==='sleeping'?'唤醒':'休息')};
});

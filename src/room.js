// Per-character settings travel with plugin exports, grouped by model fingerprint.
let desk={},outfit={},modelKey='',pendingMove=null;
function catalog(p){
  const e=p.event||{};
  const load=e.kind==='open'||e.kind==='options'||e.kind==='profile'||!phraseKey||modelKey!==(p.modelKey||'');
  if(e.kind==='open'||modelKey!==(p.modelKey||'')){
    modelKey=p.modelKey||'';
    desk=api.storage.get('roomOptions',{});
    outfit=api.storage.get('look.'+(modelKey||'default'),{});
  }
  if(e.kind==='options'){
    if(e.room&&commit('roomOptions',e.room,p))desk=e.room;
    if(e.look&&e.hash===modelKey&&commit('look.'+(modelKey||'default'),e.look,p))outfit=e.look;
  }
  if(load)loadPhrases(p,e);
  if(e.kind==='batchMemory'&&p.canExtract&&p.allowCommands){
    let n=0;
    for(const row of (e.rows||[]).slice(0,8)){
      if(editMemory('记住 '+row.text,{...p,batch:true,origin:row.origin},true).startsWith('已保存'))n++;
    }
    flash('批量记忆 · 已添加 '+n+' 条原话',p);
  }
  if(e.kind==='keepSignal'&&p.allowCommands&&p.canExtract&&typeof e.text==='string'&&e.text.length<=180){
    const result=editMemory('记住 '+e.text,{...p,recent:true},true);
    flash(result,p,3500);
  }
  const pages={收藏册:'收藏册',生活:'生活',记忆:'小屋记忆',关系:'陪伴',计划:'小屋计划',日程:'日程',交代:'交代',日记:'小屋日记',设置:'主动陪伴'};
  let panel;
  if(e.kind==='page'&&Object.hasOwn(pages,e.title)&&p.allowCommands){
    panel=e.title==='收藏册'?collection(p,(e.args||'').trim()):e.title==='生活'?livingPage(p,(e.args||'').trim()):['日程','交代'].includes(e.title)?schedulePage(p,e):e.title==='计划'?plans(p,(e.args||'').trim()):command({...p,cmd:pages[e.title],args:e.args||''})?.text;
  }
  const move=pendingMove;pendingMove=null;
  return {job:e.kind?(e.kind.startsWith('line')?lineJob(p,e):roomJob(p,e)):null,agent:true,move,activity:projected.activity,expires:projected.activityUntil,
    invite:p.now<until&&notice.endsWith('？')?'play':null,
    ...(e.kind?{desk,outfit,archive:1,sharedCare:true,callHandoff:true,rates,chronicle:true,desktopWait:callSeconds,lineMenu,wheel,petFrames,tempos,triagePrompt,voices,desktop:true,voiceCurve,callSeconds,pages:Object.keys(pages),panel}:{})};
}
function ownMoves(){
  return Object.values(outfit.names||{}).filter(x=>x.enabled&&x.label&&/^[\u3400-\u9fffA-Za-z0-9_-]{1,16}$/.test(x.label));
}

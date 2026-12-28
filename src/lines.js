// AGPL-3.0 · adapted from CompanionLines.parse, companionLinesCached and companionLinesWrite.
let phraseKey='',dictionary={},lastPhrase={},lastContact=0,streak=0,portrait='';
const lineNames=['摸头','亲近后摸头','拥抱','亲近后拥抱','连续轻戳','摇晃','头顶','脸颊','身体','尾巴','脚边','点心','玩耍','休息'];
const scenes=Object.keys(moments);
const lineMenu=scenes.map((key,i)=>({key,label:lineNames[i]}));
function normalizeLines(json){
  const out={};
  for(const k of scenes){
    const raw=json?.[k];
    const lines=(Array.isArray(raw)?raw:[raw]).filter(s=>typeof s==='string').map(s=>s.trim().replace(/\p{Cs}/gu,'\uFFFD'))
      .filter(s=>s&&Array.from(s).length<=16&&!/[<>\[\]{}\x00-\x1f]|https?:|^\//i.test(s));
    if(lines.length)out[k]=Array.from(new Set(lines)).slice(0,3);
  }
  return out;
}
function loadPhrases(p,e){
  if(e.kind==='open')portrait=String(e.portrait||'').slice(0,40);
  const identity=JSON.stringify([p.char.name,['name','callMe','persona'].map(k=>desk.persona?.[k]||''),portrait,modelKey]);
  let fingerprint=2166136261;
  for(let i=0;i<identity.length;i++)fingerprint=Math.imul(fingerprint^identity.charCodeAt(i),16777619);
  phraseKey='lines.v1.'+(fingerprint>>>0).toString(36);
  dictionary=normalizeLines(api.storage.get(phraseKey,{}));lastPhrase={};lastContact=streak=0;
}
function lineJob(p,e){
  if(!p.canExtract||!p.allowCommands||!p.inStage||!phraseKey)return;
  const k=e.scene;
  if(e.kind==='lineRead')return {fingerprint:phraseKey,lines:dictionary};
  if(e.fingerprint!==phraseKey||!scenes.includes(k))return;
  if(e.kind==='lineRequest')return {system:lineSystem,scene:k+' ('+lineNames[scenes.indexOf(k)]+') '+moments[k]};
  if(e.kind!=='lineSave')return;
  const next={...dictionary};
  if(e.clear===true)delete next[k];
  else{
    let json;
    if(typeof e.raw==='string'){
      const s=e.raw.slice(0,1600).trim(),a=s.indexOf('{'),b=s.lastIndexOf('}');
      if(a>=0&&b>a){try{json=JSON.parse(s.slice(a,b+1))}catch{return}}
      else if(!/[{}\[\]\n:：]/.test(s))json={[k]:s.replace(/^["“]|["”]$/g,'')};
    }else json={[k]:e.lines};
    const rows=normalizeLines(json)[k];if(!rows?.length)return;
    next[k]=rows;
  }
  if(!commit(phraseKey,next,p))return;
  dictionary=next;return {lines:next};
}
function interactionLine(p,e,action){
  streak=p.now-lastContact<2100?streak+1:1;lastContact=p.now;
  const close=rapport>=65||projected.closeness>=.6||bond?.tier>=3;
  const zone=({head:'tapHead',face:'tapFace',body:'tapBody',tail:'tapTail',legs:'tapLegs'})[e.name];
  let k=zone||['pat','snack','play','rest',null,'hug','tease','tapBody','shake'][action];
  if(!k)return;
  if(streak>=3&&[0,5,7].includes(action))k='tease';
  if(close&&['pat','hug'].includes(k)&&dictionary[k+'Close'])k+='Close';
  const lines=dictionary[k];
  let line;
  if(lines?.length){
    const i=((lastPhrase[k]??-1)+1)%lines.length;lastPhrase[k]=i;line=lines[i];
  }
  const tired=projected.energy<.32,down=projected.valence<.35;
  const dizzy=k==='tease'||k==='shake',rest=k==='rest';
  if(!line&&k==='tease')line='慢点呀，我有点痒。';
  if(!line&&tired&&k==='play')line='玩一小会儿就歇歇吧。';
  if(!line&&close&&k==='hug')line='再抱一会儿，好吗？';
  if(!line&&e.desktop)line=({pat:'再摸一下吧。',hug:'抱抱。',play:'接住啦！',snack:'分你一半。',rest:'我眯一会儿。'})[k];
  if(line)flash(line,p,3200);
  if(dizzy||rest||line||down){
    renderMark={emotion:dizzy?'dizzy':rest||tired?'calm':down||k.startsWith('hug')?'shy':'happy',action:dizzy?'shake':rest||tired?'tilt':k==='play'?'sway':'nodSmall'};
    setEmotion(renderMark.emotion);playAction(renderMark.action);
  }
}

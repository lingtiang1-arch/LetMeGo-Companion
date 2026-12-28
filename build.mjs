import fs from 'node:fs';
import {crc32} from 'node:zlib';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('.',import.meta.url)));
const read=f=>fs.readFileSync(f,'utf8').replace(/\r\n/g,'\n');
const files=['upstream/companion_notice_rate.dart','src/continuity.js','upstream/context-json.js','src/lines.js','upstream/companion_lines.dart','upstream/PetOverlay-wheel.kt','upstream/pet_prefs.dart','upstream/deepseek_speech.dart','upstream/companion_screen_pace.dart','upstream/companion_late_use.dart','upstream/companion_notice_decision.dart','upstream/notes-content.js','src/maintenance.js','upstream/companion_voice_source.dart','upstream/notice_triage.md','upstream/lookup-input.js','upstream/float.js','upstream/companion_call.dart','src/timeline.js','upstream/visit_gift_ideas.dart','upstream/full-context.js','upstream/companion_openai_wire.dart','upstream/companion_hive_news.dart','upstream/companion_reminder.dart','src/schedule.js','plugin.json','LICENSE','NOTICE','README.md','build.mjs','test.mjs','upstream/stage.js','upstream/scene.js','src/adapter.js','src/cat.js','src/hooks.js',...["upstream/state.js","upstream/schema.js","upstream/recall-selector.js","upstream/companion_reply.dart","upstream/companion_initiative.dart","upstream/companion_adapt_contract.dart","src/cards.js","src/life.js","src/daily.js","upstream/companion_loudness.dart","upstream/profile.js","src/room.js","src/affinity.js","upstream/companion_affinity_store.dart","upstream/companion_memory_rules.dart"]];
const sources=Object.fromEntries(files.map(f=>[f,read(f)]));
const lines=sources['upstream/stage.js'].split('\n');
const ranges=[[81,101],[112,187],[729,780],[893,913],[928,1096],[1111,1153],[1156,1232],[1604,1610],[2609,2614]];
const stage=ranges.map(([a,b])=>lines.slice(a-1,b).join('\n')).join('\n');
// Package original ESM modules inside a QuickJS closure, leaving their algorithms intact.
const bridge=['state.js','schema.js','recall-selector.js'].map(name=>sources['upstream/'+name]
  .replace(/^import .*$/gm,'').replace(/^export /gm,'')).join('\n');
const dart=sources['upstream/companion_reply.dart'];
const table=name=>Object.fromEntries([...dart.split('const _'+name+' = {')[1].split('};')[0].matchAll(/'([^']+)': '([^']+)'/g)].map(m=>m.slice(1)));
const marks=JSON.stringify({emotions:table('emotions'),actions:table('actions')});
const prompt=sources['upstream/companion_memory_rules.dart'].split("const companionMemoryExtractionPrompt = r'''\n")[1].split('\n')[0]+'值得长期记录时逐字提取这句话，放在引号里。不值得记录时输出无。';
const recallLimit=Number(sources['upstream/companion_memory_rules.dart'].match(/const memoryContextHardLimit = (\d+)/)[1]);
const floors=JSON.parse(sources['upstream/companion_affinity_store.dart'].match(/const _affinityFloors = (\[[^\]]+\])/)[1]);
const paceSource=sources['upstream/companion_initiative.dart'];
const paceNumber=key=>Number(paceSource.match(new RegExp('static const '+key+' = (\\d+)'))[1]);
const paceMap={'安静':null,'偶尔':[paceNumber('maxInvites'),paceNumber('inviteGapMs')*60,paceNumber('quietMs')/1000]};
for(const [id,label] of [['often','经常'],['chatty','活跃']]){
  const [,count,minutes,hrs,quiet]=paceSource.match(new RegExp(id+'\\(maxPerDay: (\\d+), gapMs: (\\d+)( \\* 60)? \\* 60000, quietMs: (\\d+)'));
  paceMap[label]=[+count,minutes*(hrs?60:1),quiet/1000];
}
const loudness=sources['upstream/companion_loudness.dart'];
const shape=loudness.match(/level \/ peak < ([\d.]+).*?pow\(level \/ peak, ([\d.]+)\) \* ([\d.]+)/);
if(!shape||!loudness.includes('frameMs = 40'))throw Error('upstream speech contract changed');
const timerDart=sources['upstream/companion_reminder.dart'];
const patterns={};
for(const name of ['separator','before','after','amend','shortAmend','cancel','english']){
  patterns[name]=timerDart.split('final '+name+" = RegExp(r'")[1].split("'")[0];
}
patterns.clock=[...timerDart.split('final match = RegExp(\n')[1].split(').firstMatch')[0].matchAll(/r'([^']+)'/g)].map(m=>m[1]).join('');
if(!patterns.clock.endsWith('$'))throw Error('upstream clock changed');
const tell=sources['upstream/companion_hive_news.dart'].split('const companionHiveTellRules =')[1].split("'''")[1].split('\n');
const tellStyle=tell.find(s=>s.startsWith('- 用你自己的口吻')).slice(2)+tell.find(s=>s.startsWith('- 用 language')).split('。')[1]+'。';
const wire=sources['upstream/companion_openai_wire.dart'].match(/final limit = endpoint.host == '([^']+)' \? '([^']+)' : '([^']+)'/);
if(!wire)throw Error('upstream wire rule changed');
const phoneRules=sources['upstream/full-context.js'].split('export const phoneMemoryRules = ')[1].split(';\n')[0];
const gifts=Array.from(sources['upstream/visit_gift_ideas.dart'].matchAll(/\('([^']+)',/g),m=>m[1]);
if(!gifts.length)throw Error('gift list');
const idleSeconds=Number(sources['upstream/companion_call.dart'].match(/_idle = Timer\(const Duration\(seconds: (\d+)/)[1]);
const floatSource=sources['upstream/float.js'];
const floatState=floatSource.slice(floatSource.indexOf('const states ='),floatSource.indexOf('const api ='));
if(!floatState.includes('function stateEffect'))throw Error('float mapping');
const estimate=sources['upstream/lookup-input.js'].replace('export function','function').replace('Buffer.byteLength(character)',"encodeURIComponent(character).replace(/%../g,'x').length");
const voices={};
for(const chunk of sources['upstream/companion_voice_source.dart'].split('CompanionVoicePreset(')){
  const provider=chunk.match(/^\s*id: '(\w+)'/)?.[1];
  if(provider)voices[provider]=Array.from(chunk.matchAll(/\(id: '([^']+)', kind:/g),m=>m[1]);
}
const deepSpeech=sources['upstream/deepseek_speech.dart'];
voices.deepseek=JSON.parse(deepSpeech.match(/const deepSeekVoices = (\[[^\]]+\])/)[1].replaceAll("'",'"'));
if(!deepSpeech.includes('/v1/tools/tts')||!deepSpeech.includes("deepSeekTtsRate = 24000"))throw Error('check DeepSeek voice contract');
if(!voices.mimo?.includes('冰糖')||!voices.bailian?.includes('Cherry'))throw Error('upstream voice options changed');
const noteModule=sources['upstream/notes-content.js'].replace(/^import .*/m,'').replace(/^export /gm,'');
const tempoSource=sources['upstream/companion_screen_pace.dart'],lateSource=sources['upstream/companion_late_use.dart'];
const tempos=Object.fromEntries(Array.from(tempoSource.matchAll(/'(\w+)': \(glance: (\d+), aside: (\d+), salience: (\.\d+)/g),m=>[m[1],{glance:+m[2],aside:+m[3],salience:+m[4]}]));
tempos.recent=Number(lateSource.match(/_lastInteraction! \+ (\d+)/)[1]);
tempos.rest=Number(lateSource.match(/_activeMs < (\d+) \* 60000/)[1])*60000;
if(!tempos.live||!tempos.quiet||!tempos.rest)throw Error('upstream observer timing changed');
const frames=Object.fromEntries([...sources['upstream/pet_prefs.dart'].matchAll(/(full|half)\(zoom: ([.\d]+), y: ([.\d]+)\)/g)].map(([,k,z,y])=>[k,[+z,+y]]));
if(!frames.full||!frames.half)throw Error('upstream framing changed');
const wheel=Array.from(sources['upstream/PetOverlay-wheel.kt'].matchAll(/PetMenuItem\.(\w+) -> .*?R.string.pet_wheel_(\w+)/g),m=>m[2]).filter(x=>['talk','screenshot','settings','tuck','stop','hide'].includes(x));
if(wheel.length!==6)throw Error('unexpected DSH menu');
const sentenceSource=sources['upstream/companion_lines.dart'];
const moments=Object.fromEntries([...sentenceSource.split('static const moments = {')[1].split('};')[0].matchAll(/'([a-zA-Z]+)': '([^']+)'/g)].map(x=>x.slice(1)));
const lineSystem=[...sentenceSource.split('final system = zh')[1].split(': \'You write')[0].matchAll(/'([^']+)'/g)].map(m=>m[1]).join('');
if(Object.keys(moments).length!==14||!lineSystem.includes('JSON'))throw Error('upstream lines changed');
const responseWording=sources['upstream/companion_memory_rules.dart'].split('final _responseWording = RegExp(')[1].split('\n);')[0];
const responsePattern=[...responseWording.matchAll(/r'([^']+)'/g)].map(m=>m[1]).join('');
if(!responsePattern.includes('briefly'))throw Error('DSH preference rule changed');
const rateDart=sources['upstream/companion_notice_rate.dart'];
const rates={limit:+rateDart.match(/dailyLimit = ([0-9]+)/)[1],cooldown:+rateDart.match(/minutes: ([0-9]+)/)[1],backoff:JSON.parse(rateDart.match(/_backoffMinutes = (.*);/)[1])};
const followDart=sources['upstream/companion_memory_rules.dart'];
const readRule=name=>[...followDart.split('final _'+name+' = RegExp(')[1].split(');')[0].matchAll(/r'([^']+)'/g)].map(m=>m[1]).join('');
const date=followDart.match(/const _followupDateWord = r'([^']+)'/)[1];
const followPatterns={date,ask:'^(?:('+date+readRule('followupAsk'),story:readRule('storyWording'),other:readRule('otherRecipient'),wait:followDart.match(/final wait = RegExp\(r'([^']+)'/)[1],block:followDart.match(/RegExp\(r'([^'\n]+不可以问[^']+)'/)[1]};
for(const v of Object.values(followPatterns))if(!v||!new RegExp(v))throw Error('Followup rule missing');
const trailing=dart.split('final _partialMark = RegExp(')[1].split("r'")[1].split("'")[0];
if(!trailing.endsWith('$'))throw Error('partial mark missing');
const code=['const trailingMark=new RegExp('+JSON.stringify(trailing)+',"i");','const followPatterns='+JSON.stringify(followPatterns)+';','const refusalMs='+paceNumber('inviteGapMs')*3600000+',stayGap='+paceNumber('greetingGapMs')*60000+';','const rates='+JSON.stringify(rates)+';','const responseWording=new RegExp('+JSON.stringify(responsePattern)+',"i");','const moments='+JSON.stringify(moments)+',lineSystem='+JSON.stringify(lineSystem)+';','const wheel='+JSON.stringify(wheel)+';','const petFrames='+JSON.stringify(frames)+';','const tempos='+JSON.stringify(tempos)+';','const noteSource=(()=>{const estimateInputTokens=estimateLookupInputTokens,Buffer={byteLength:s=>encodeURIComponent(s).replace(/%../g,"x").length};',noteModule,'return readNotesProposal;})();','const voices='+JSON.stringify(voices)+';','const triagePrompt='+JSON.stringify(sources['upstream/notice_triage.md'])+';',estimate,'const callSeconds='+idleSeconds+';','const giftNames='+JSON.stringify(gifts)+';','const phoneRules='+phoneRules+';','const letterWire='+JSON.stringify(wire.slice(1))+';','const letterStyle='+JSON.stringify(tellStyle)+';','const voiceCurve='+JSON.stringify(shape.slice(1).map(Number))+';','/*',sources.NOTICE,sources.LICENSE,'*/','module.exports = {setup(api){',sources['src/adapter.js'],sources['upstream/scene.js'],stage,'const original=(()=>{const structuredClone=x=>JSON.parse(JSON.stringify(x)),Buffer={byteLength:s=>encodeURIComponent(s).replace(/%../g,1).length};',bridge,'return {applyEvent,initialState,publicState,advanceState,selectRecallContext,validMemory,normalizeRecallText};})();','const marks='+marks+';','const memoryPrompt='+JSON.stringify(prompt)+';','const recallLimit='+recallLimit+';',sources['src/cards.js'],'const paces='+JSON.stringify(paceMap)+';',sources['src/life.js'],sources['src/daily.js'],sources['src/timeline.js'],'const floors='+JSON.stringify(floors)+';',sources['src/affinity.js'],'const companionFullDefault=\'沿用酒馆角色卡设定。\';',sources['upstream/context-json.js'].replace('export const','const'),sources['src/continuity.js'],sources['upstream/profile.js'].replace('export function','function'),'const reminderPatterns='+JSON.stringify(patterns)+';',sources['src/schedule.js'],floatState,sources['src/maintenance.js'],sources['src/lines.js'],sources['src/room.js'],sources['src/cat.js'],sources['src/hooks.js'],'}};'].join('\n');
export function pack(entries){
  const chunks=[],directory=[];
  let offset=0;
  for(const [file,body] of Object.entries(entries)){
    const name=Buffer.from(file),data=Buffer.from(body),h=Buffer.alloc(30),c=Buffer.alloc(46);
    h.writeUInt32LE(0x04034b50);h.writeUInt16LE(20,4);h.writeUInt16LE(33,12);
    h.writeUInt32LE(crc32(data),14);h.writeUInt32LE(data.length,18);h.writeUInt32LE(data.length,22);
    h.writeUInt16LE(name.length,26);c.writeUInt32LE(0x02014b50);c.writeUInt16LE(20,4);
    h.copy(c,6,4);c.writeUInt32LE(offset,42);
    chunks.push(h,name,data);directory.push(c,name);
    offset+=h.length+name.length+data.length;
  }
  const end=Buffer.alloc(22),table=Buffer.concat(directory);
  end.writeUInt32LE(0x06054b50);end.writeUInt16LE(directory.length/2,8);
  end.writeUInt16LE(directory.length/2,10);end.writeUInt32LE(table.length,12);end.writeUInt32LE(offset,16);
  return Buffer.concat([...chunks,table,end]);
}
const base='dist/LetMeGo-Companion-'+JSON.parse(sources['plugin.json']).version;
fs.mkdirSync('dist',{recursive:true});
fs.writeFileSync('dist/index.js',code);
fs.writeFileSync(base+'.zip',pack({...sources,'index.js':code}));
fs.writeFileSync(base+'-source.zip',pack(sources));

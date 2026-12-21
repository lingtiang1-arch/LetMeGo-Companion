import fs from 'node:fs';
import {crc32} from 'node:zlib';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('.',import.meta.url)));
const read=f=>fs.readFileSync(f,'utf8').replace(/\r\n/g,'\n');
const files=['plugin.json','LICENSE','NOTICE','README.md','build.mjs','test.mjs','upstream/stage.js','upstream/scene.js','src/adapter.js','src/cat.js','src/hooks.js'];
const sources=Object.fromEntries(files.map(f=>[f,read(f)]));
const lines=sources['upstream/stage.js'].split('\n');
const ranges=[[81,101],[112,187],[729,780],[893,913],[928,1096],[1111,1153],[1156,1232],[1604,1610],[2609,2614]];
const stage=ranges.map(([a,b])=>lines.slice(a-1,b).join('\n')).join('\n');
const code=['/*',sources.NOTICE,sources.LICENSE,'*/','module.exports = {setup(api){',sources['src/adapter.js'],sources['upstream/scene.js'],stage,sources['src/cat.js'],sources['src/hooks.js'],'}};'].join('\n');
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

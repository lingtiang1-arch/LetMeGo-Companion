// Local shims in the guest VM. No access to a browser window or device.
let clock=1,REDUCED=false,ops=[];
const performance={now:()=>clock}, FLOAT=false,SLEEP_AFTER_MS=180000;
const model={expressions:new Set(),startExpression(){}},home={gaze:null};
const post=()=>{}, swayStep=()=>0,headOnScreen=()=>[180,78],mouthOnScreen=()=>[180,203];
const humNotes=()=>scene.marks.note(228,100);
const window={devicePixelRatio:1},location={search:''};
class URLSearchParams {get(){return null}}
class Path2D {constructor(d){this.d=d}}
const document={documentElement:{dataset:{}},getElementById:()=>({clientWidth:360,clientHeight:360,getContext:()=>ctx})};
let tx=0,ty=0,angle=0,size=1,shape;
function pigment(s){return s.startsWith('#')?s:s.includes('120')?'#784828':'#ffffff'}
function emit(path,stroke){
  const ink=pigment(stroke?ctx.strokeStyle:ctx.fillStyle);
  const [x,y,w,h,r]=shape||[0,0,0,0,0];
  if(ops.length<200)ops.push([path?'path':'oval',path?path.d:[w,h],stroke?null:ink,stroke?ink:null,
    stroke?ctx.lineWidth:0,clamp(ctx.globalAlpha,0,1),tx+(path?0:x*size),ty+(path?0:y*size),angle+(path?0:r),clamp(size,.01,5)]);
}
const ctx={
  globalAlpha:1,lineWidth:1,save(){},restore(){tx=ty=angle=0;size=1},
  translate(x,y){tx=x;ty=y},rotate(a){angle=a},scale(s){size=s},
  setTransform(){this.restore()},clearRect(){},beginPath(){shape=null},
  ellipse(x,y,w,h,r){shape=[x,y,w,h,r]},arc(x,y,r){this.ellipse(x,y,r,r,0)},
  fill(path){emit(path,false)},stroke(path){emit(path,true)},strokeText(){},
  fillText(s){if(ops.length<200)ops.push(['label',s,pigment(this.fillStyle),null,0,clamp(this.globalAlpha,0,1),tx,ty,angle,clamp(size,.01,5)])}
};

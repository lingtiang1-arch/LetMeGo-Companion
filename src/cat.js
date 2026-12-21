// A small calico, drawn in local coordinates. Angles from the spring rig are in degrees.
function draw(v,night){
  const ink='#503839',fur='#fff1d8',ginger='#e99352',coal='#514b54',teal='#22877f';
  const oval=(x,y,w,h,c,s=null,r=0)=>ops.push(['oval',[w,h],c,s,3,1,x,y,r,1]);
  const path=(d,c,s=null,x=0,y=0,r=0)=>ops.push(['path',d,c,s,3,1,x,y,r,1]);
  oval(180,151,133,133,night?'#42627e':'#9cded7','#f9d9ae');
  oval(244,86,27,27,'#ffe4a1');
  if(night)oval(233,77,23,23,'#42627e');
  path('M24 225 Q88 124 175 196 Q260 106 337 226 L337 263 L24 263Z',night?'#305467':'#71b3a1');
  path('M0 230 Q66 200 140 230 Q230 254 300 220 L360 215 L360 360 L0 360Z',night?'#193846':'#32645c');
  oval(180,298,146,33,'#c77558');
  oval(180,295,135,27,'#efae76','#ffdd98');
  oval(182,297,101,17,'#ae614d');
  path('M0 0 C88 10 103 -71 84 -77 Q58 -90 60 -52 Q58 -24 0 -29Z',ginger,ink,222,296,-v.tail*.022);
  oval(180,246,72,55+v.ParamBreath*4,fur,ink);
  for(const x of [136,224]){
    oval(x,286,26,16,fur,ink);
    for(const dx of [-6,6])oval(x+dx,295,1.3,5,'#ce9676');
  }
  oval(180,226,68,20,teal,ink);
  oval(180,246,12,12,'#ffc34c',ink);oval(180,250,3,3,ink);
  const X=180+v.ParamAngleX*.56,Y=166-v.ParamAngleY*.6+life.sleep*8,R=-v.ParamAngleZ*.01745;
  const face=(d,c,s)=>path(d,c,s,X,Y,R);
  const dot=(x,y,w,h,c,s)=>oval(X+x*Math.cos(R)-y*Math.sin(R),Y+x*Math.sin(R)+y*Math.cos(R),w,h,c,s,R);
  face('M-87 -23 Q-98 -108 -75 -92 L-37 -65 Q0 -74 37 -65 L75 -92 Q98 -108 87 -23 C130 87 -130 87 -87 -23Z',fur,ink);
  face('M-85 -23 Q-96 -106 -75 -90 L-37 -63 Q-12 -66 -9 -66 Q-35 -5 -85 -23Z',ginger);
  face('M85 -23 Q96 -106 75 -90 L37 -63 L19 -66 Q26 -8 85 -23Z',coal);
  face('M-76 -42 L-77 -76 L-53 -57Z M76 -42 L77 -76 L53 -57Z','#f4a598');
  for(const d of [-1,1]){
    dot(d*60,24,15,7,'#f6b4a1');
    const x=d*38,h=18*clamp(v.ParamEyeLOpen,0,1),g=x+v.ParamEyeBallX*6;
    if(h<4)dot(x,5,14,2,ink);
    else{
      dot(g,4-v.ParamEyeBallY*4,13,h,'#273b40',ink);
      dot(g-4,-h*.4,4,4,'#ffffff');dot(g+4,h*.64,3,2,'#91d6be');
    }
  }
  face('M-66 14 L-104 10 M-66 23 L-104 29 M66 14 L104 10 M66 23 L104 29',null,ink);
  if(v.ParamMouthOpenY>.08)dot(0,31,9,4+v.ParamMouthOpenY*10,'#dd756f',ink);
  face(v.ParamMouthForm<-.1?'M-11 31 Q0 22 11 31':'M-16 24 Q-10 35 0 24 Q10 35 16 24',null,ink);
  face('M-6 16 Q0 13 6 16 Q0 26 -6 16Z','#ce7165',ink);
}

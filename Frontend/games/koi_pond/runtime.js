import * as THREE from '../lily_tic_tac_toe/vendor/three.module.js';

const api = (() => {
'use strict';
const H=10,TAU=Math.PI*2,R=(a=1,b)=>b===undefined?Math.random()*a:a+Math.random()*(b-a),pick=a=>a[R(a.length)|0];
let S=null,token=0;

/* ---------- textures ---------- */
const cv=(w,h,f)=>{const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'));return c};
const el=(g,x,y,rx,ry,c,a=0)=>{g.fillStyle=c;g.beginPath();g.ellipse(x,y,rx,ry,a,0,TAU);g.fill()};
const poly=(g,c,p)=>{g.fillStyle=c;g.beginPath();g.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=4)g.quadraticCurveTo(p[i],p[i+1],p[i+2],p[i+3]);g.fill()};
const grad=(g,c,x0,x1)=>{if(!Array.isArray(c))return c;const q=g.createLinearGradient(x0,40,x1,216);c.forEach((k,i)=>q.addColorStop(i/(c.length-1),k));return q};

// [body half-height, body colour, fin colour, pattern, pattern colour, shape (k=koi top view), size]
const SP={
kohaku:[34,'#f7f2e8','#f4eee2cc','patch','#e8461c','k',1.7],orange:[34,'#f57a14','#ffb35acc','patch','#d9480f','k',1.6],
white:[33,'#f4f1ea','#ffffffbb','none','','k',1.5],gold:[34,'#f2c230','#ffe48acc','none','','k',1.7],
showa:[35,'#f08a10','#ffc070bb','patch','#161210','k',1.8],grey:[34,'#6d6a60','#a8a598bb','patch','#2e2c28','k',1.8],
clown:[42,'#ff7a0d','#ff8c1a','band','#fff','s',.95],tang:[46,'#1741d8','#ffd21f','tang','#060b25','s',1.1],
butterfly:[60,'#ffd019','#ffb700','stripe','#f08c00','s',1],copper:[58,'#f4f4ee','#f2a51d','band','#e9930f','s',1],
pink:[48,'#ff8fb4','#ffc4d8','dot','#fff','s',.9],emerald:[46,'#19b893','#ffb224','dot','#b8ffe8','s',.95],
discus:[70,'#f04a16','#f26a20','wave','#ffe6c8','s',1.25],rabbit:[48,'#f5d521','#f3c911','dot','#5f86c9','s',1.15],
puffer:[52,'#f7c80f','#e5a800','dot','#181400','s',1.05],gramma:[40,['#8a1fd0','#a530d8','#ffc400','#ffd800'],'#ffcc00','none','','s',.85],
chromis:[36,'#39a8f5','#8fd4ffcc','none','','s',.6],sweetlips:[48,'#f3efe4','#ffc814','lines','#25163f','s',1.35],
angel:[58,'#e8eef2','#a9bccbdd','split','#ffd23a','a',1.15],lion:[38,'#d9c8bd','#8d3b2fdd','band','#6d231c','l',1.3],
whitebetta:[30,'#f6f0ee','#fff6f4bb','none','','b',1.25],bluebetta:[30,'#1b5fb4','#33508fcc','none','','b',1.35],
rainbow:[34,'#ff6a10',['#00d9c8','#ff2e93','#ffb300','#8a4bff'],'dot','#ffd060','b',1.5],
pearl:[46,'#f9b8cc','#ffdbe6cc','dot','#fff','s',.95],
bass:[30,'#aebfca','#7f95a5','lines','#3b5566','s',.75]};

function fish(k){const [h,c,fc,pt,pc,sh]=SP[k],koi=sh==='k';return cv(256,256,g=>{
 const f=grad(g,fc,20,150),Y=128;
 if(sh==='b'){for(const s of[-1,1]){poly(g,f,[120,Y,30,Y+s*30,8,Y+s*100,70,Y+s*125,150,Y+s*20]);}
  g.strokeStyle='#ffffff55';for(let i=-9;i<10;i++){g.beginPath();g.moveTo(110,Y);g.quadraticCurveTo(70,Y+i*5,22,Y+i*12);g.stroke()}}
 else{poly(g,f,[75,Y,40,Y-12,18,Y-48,46,Y,18,Y+48,40,Y+12,75,Y])}
 if(sh==='a')for(const s of[-1,1]){poly(g,f,[105,Y+s*40,90,Y+s*80,28,Y+s*122,110,Y+s*92,185,Y+s*25])}
 else if(sh==='l'){g.lineWidth=5;for(let i=0;i<9;i++)for(const s of[-1,1]){const x=185-i*13;g.strokeStyle=i%2?fc:'#f3e4da';g.beginPath();g.moveTo(x,Y+s*25);g.quadraticCurveTo(x-20,Y+s*80,x-55,Y+s*(112-i*4));g.stroke()}}
 else if(koi){for(const s of[-1,1]){el(g,160,Y+s*42,30,13,f,s*.8);el(g,104,Y+s*29,16,7,f,s*.7)}}
 else if(sh==='s'){for(const s of[-1,1])poly(g,f,[88,Y+s*h*.6,110,Y+s*(h+32),182,Y+s*h*.72,140,Y+s*h*.3,88,Y+s*h*.6])}
 g.save();g.beginPath();g.moveTo(66,Y-8);g.bezierCurveTo(100,Y-h*1.25,190,Y-h*1.2,234,Y);g.bezierCurveTo(190,Y+h*1.2,100,Y+h*1.25,66,Y+8);g.closePath();
 g.fillStyle=grad(g,c,60,235);g.fill();g.clip();
 if(pt==='patch')for(let i=0;i<6;i++){const x=R(80,215),y=Y+R(-h,h)*.6;for(let j=0;j<5;j++)el(g,x+R(-16,16),y+R(-12,12),R(7,19),R(6,15),pc)}
 if(pt==='band')for(const x of[90,140,188]){el(g,x,Y,15,h*1.3,'#111');el(g,x,Y,10,h*1.3,pc)}
 if(pt==='stripe')for(let i=-6;i<7;i++){g.fillStyle=pc;g.fillRect(70,Y+i*11,140,4)}
 if(pt==='lines')for(let i=-4;i<5;i++){g.strokeStyle=pc;g.lineWidth=6;g.beginPath();g.moveTo(66,Y+i*7);g.quadraticCurveTo(150,Y+i*19,230,Y+i*8);g.stroke()}
 if(pt==='dot')for(let i=0;i<110;i++)el(g,R(70,220),Y+R(-h,h),2.8,2.8,pc);
 if(pt==='wave'){g.strokeStyle=pc;g.lineWidth=4;for(let x=70;x<215;x+=14){g.beginPath();for(let y=-70;y<72;y+=9)g.lineTo(x+Math.sin(y*.16+x)*7,Y+y);g.stroke()}}
 if(pt==='tang'){el(g,135,Y-10,62,20,pc,.12);el(g,128,Y-6,32,8,'#1741d8')}
 if(pt==='split'){g.fillStyle=pc;g.fillRect(172,0,90,256);for(const x of[105,148]){g.fillStyle='#17202c';g.fillRect(x,0,18,256)}}
 g.strokeStyle='#00000018';g.lineWidth=1.3;for(let x=78;x<190;x+=9)for(let y=Y-h;y<Y+h;y+=9){g.beginPath();g.arc(x+(y%2)*4,y,6,-1.2,1.2);g.stroke()}
 const q=g.createLinearGradient(0,Y-h,0,Y+h);q.addColorStop(0,'#00112288');q.addColorStop(.3,'#ffffff44');q.addColorStop(.55,'#ffffff00');q.addColorStop(1,'#00112299');
 g.fillStyle=q;g.fillRect(0,0,256,256);g.restore();
 if(koi){g.strokeStyle='#00000033';g.lineWidth=4;g.beginPath();g.moveTo(80,Y);g.lineTo(175,Y);g.stroke()}
 for(const s of koi?[-1,1]:[-1]){const y=Y+s*(koi?h*.55:h*.22);el(g,210,y,9,9,'#f6d77a');el(g,212,y,6,6,'#08080a');el(g,214,y-2,2,2,'#fff')}
 if(!koi){el(g,160,Y+h*.3,23,11,Array.isArray(fc)?f:fc,.55);g.strokeStyle='#0005';g.lineWidth=2.5;g.beginPath();g.arc(194,Y,h*.55,-1,1);g.stroke()}
})}

function big(k){return cv(512,512,g=>{const Y=256,whale=k==='whale',c={dolphin:'#7d929f',shark:'#77756a',sawfish:'#a39770',whaleshark:'#3d5a6c',whale:'#123a63'}[k],w={dolphin:54,shark:52,sawfish:42,whaleshark:74,whale:90}[k];
 for(const s of[-1,1]){poly(g,c,[310,Y+s*w*.6,290,Y+s*(w+75),205,Y+s*(w+95),250,Y+s*(w+20),260,Y+s*w*.5]);
  poly(g,c,[85,Y,55,Y+s*15,20,Y+s*(k==='dolphin'||whale?75:s<0?100:65),75,Y+s*30,110,Y])}
 const nose=k==='dolphin'?490:k==='sawfish'?390:465;
 g.save();g.beginPath();g.moveTo(70,Y);g.bezierCurveTo(180,Y-w*.6,300,Y-w*1.5,420,Y-w*.6);g.quadraticCurveTo(nose-25,Y-18,nose,Y);g.quadraticCurveTo(nose-25,Y+18,420,Y+w*.6);g.bezierCurveTo(300,Y+w*1.5,180,Y+w*.6,70,Y);g.fillStyle=c;g.fill();g.clip();
 const q=g.createLinearGradient(0,Y-w,0,Y+w);q.addColorStop(0,'#c8d6dccc');q.addColorStop(.25,'#0000');q.addColorStop(.5,'#ffffff55');q.addColorStop(.75,'#0000');q.addColorStop(1,'#c8d6dccc');g.fillStyle=q;g.fillRect(0,0,512,512);
 if(k==='whaleshark')for(let x=90;x<450;x+=22)for(let y=Y-90;y<Y+90;y+=20)el(g,x+R(-4,4),y,3.5,3.5,'#dceaf0');
 if(whale)for(let i=0;i<150;i++){const x=R(90,450),y=Y+R(-w,w);el(g,x,y,7,7,'#35e8ff33');el(g,x,y,2.5,2.5,'#bffcff')}
 g.restore();
 poly(g,'#00000055',[290,Y,240,Y-8,200,Y,240,Y+8,290,Y]);
 if(k==='sawfish'){g.fillStyle=c;g.fillRect(385,Y-6,115,12);for(let x=395;x<500;x+=13)for(const s of[-1,1])poly(g,c,[x,Y+s*5,x+2,Y+s*19,x+5,Y+s*19,x+6,Y+s*10,x+8,Y+s*5])}
 g.strokeStyle='#222a';g.lineWidth=3;if(k==='shark'||k==='whaleshark')for(let i=0;i<5;i++)for(const s of[-1,1]){g.beginPath();g.moveTo(355-i*10,Y+s*26);g.quadraticCurveTo(346-i*10,Y+s*38,352-i*10,Y+s*(w*.85));g.stroke()}
 for(const s of[-1,1]){el(g,nose-60,Y+s*w*.45,6,6,'#05080a');el(g,nose-58,Y+s*w*.45-2,2,2,'#fff')}
})}

function star(c){return cv(256,256,g=>{for(let a=0;a<5;a++){const an=a*TAU/5,b=R(-.25,.25);for(let i=0;i<=22;i++){const t=i/22,r=t*108,x=128+Math.cos(an+b*t)*r,y=128+Math.sin(an+b*t)*r,w=29-t*19;
 const q=g.createRadialGradient(x-w*.3,y-w*.3,1,x,y,w);q.addColorStop(0,c[0]);q.addColorStop(1,c[1]);el(g,x,y,w,w,q)}
 for(let i=1;i<10;i++){const t=i/10,x=128+Math.cos(an+b*t)*t*108,y=128+Math.sin(an+b*t)*t*108;for(const s of[-1,0,1]){const o=s*(17-t*11);el(g,x-Math.sin(an)*o,y+Math.cos(an)*o,4.5-t*2,4.5-t*2,'#fff9')}}}
 el(g,128,128,15,15,c[1]);for(let i=0;i<14;i++)el(g,128+R(-18,18),128+R(-18,18),3.5,3.5,'#fffa')})}
const grass=()=>cv(256,256,g=>{g.lineCap='round';for(let i=0;i<90;i++){const a=R(TAU),r=R(55,118),b=R(-.8,.8);g.strokeStyle=pick(['#1c8a4a','#35b85a','#7ed957','#0f6e55','#a6e86a']);for(let j=0;j<3;j++){g.lineWidth=7-j*2.4;g.beginPath();g.moveTo(128,128);g.quadraticCurveTo(128+Math.cos(a+b)*r*.5,128+Math.sin(a+b)*r*.5,128+Math.cos(a)*r*(.5+j*.25),128+Math.sin(a)*r*(.5+j*.25));g.stroke()}}});
const snail=()=>cv(256,256,g=>{el(g,150,155,90,26,'#d9a679');for(const s of[0,18]){g.strokeStyle='#d9a679';g.lineWidth=7;g.beginPath();g.moveTo(215,150);g.lineTo(245,115+s*4);g.stroke()}for(let i=0;i<9;i++)el(g,118+i*3,128-i*2,72-i*8,68-i*7.5,i%2?'#b5652f':'#f2cf9a',i*.5)});
const chest=open=>cv(256,256,g=>{g.fillStyle='#5a3214';g.fillRect(45,75,166,120);if(open){g.fillStyle='#2a1408';g.fillRect(55,90,146,90);for(let i=0;i<120;i++)el(g,R(65,192),R(100,170),9,9,pick(['#ffd23a','#ffe98a','#e8a400']));g.fillStyle='#7a461d';g.fillRect(45,30,166,42)}else for(let y=82;y<190;y+=22){g.fillStyle='#8a5224';g.fillRect(48,y,160,18)}g.fillStyle='#e8b830';for(const x of[65,178])g.fillRect(x,72,14,126);g.fillRect(45,72,166,9);if(!open)el(g,128,135,17,17,'#ffdc60')});

/* ---------- shaders ---------- */
const VS='varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
const NOISE=`float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}`;
const PEBBLE=NOISE+`uniform vec2 W;varying vec2 v;
vec3 layer(vec2 p,vec3 base){vec2 i=floor(p),f=fract(p);float d=9.;vec2 id,o;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=vec2(x,y),c=i+g,r=g+vec2(h(c),h(c+7.))*.8-f;float a=h(c+3.)*6.28;vec2 q=mat2(cos(a),-sin(a),sin(a),cos(a))*r;q.y*=1.4;float l=length(q)/(.55+.35*h(c+9.));if(l<d){d=l;id=c;o=r;}}
float k=h(id+1.);vec3 c=k<.3?vec3(.62,.54,.42):k<.55?vec3(.42,.45,.44):k<.75?vec3(.72,.68,.56):k<.9?vec3(.5,.34,.25):vec3(.25,.3,.32);
c*=.8+.4*n(p*9.);float z=sqrt(max(0.,1.-d*d*.9));c*=.45+.6*z+.35*max(0.,dot(o,vec2(.6,-.6)))*z;return mix(base,c,smoothstep(1.02,.9,d));}
void main(){vec2 p=v*W;vec3 c=vec3(.3,.29,.23)*(.7+.6*n(p*30.));c=layer(p*4.5,c);c=layer(p*2.3+31.,c);gl_FragColor=vec4(c,1.);}`;
const BED=NOISE+`uniform sampler2D map;uniform vec2 W;uniform float t,night,party;varying vec2 v;
float caus(vec2 p){vec2 q=p+vec2(n(p+t*.3),n(p-t*.27+5.))*1.8;return pow(1.-abs(n(q*1.3+t*.15)-n(q*1.3+9.-t*.18)),9.);}
void main(){vec2 p=v*W;vec3 c=texture2D(map,v).rgb*vec3(.55,.92,.92)+vec3(0.,.07,.09);float k=caus(p*1.1)+.5*caus(p*2.1+4.);
vec3 cc=mix(vec3(.55,.9,.8),.5+.5*cos(6.28*(vec3(0,.33,.67)+p.x*.12+t*.25)),party);c+=cc*k*(.3+party*.25)*(1.-night*.5);
c=mix(c,c*vec3(.12,.22,.45)+vec3(0.,.4,.6)*k*.3,night);gl_FragColor=vec4(c,1.);}`;
const SIM=`uniform sampler2D map;uniform vec2 W;uniform vec4 d[12];varying vec2 v;
void main(){float e=1./256.;vec4 s=texture2D(map,v);float a=texture2D(map,v+vec2(e,0)).r+texture2D(map,v-vec2(e,0)).r+texture2D(map,v+vec2(0,e)).r+texture2D(map,v-vec2(0,e)).r;
float r=(a*.5-s.g)*.952;for(int i=0;i<12;i++){vec2 q=(v-d[i].xy)*W;r+=d[i].z*exp(-dot(q,q)*40.);}gl_FragColor=vec4(clamp(r,-1.,1.),s.r,0,1);}`;
const WATER=NOISE+`uniform sampler2D map,wave;uniform vec2 W;uniform float t,night,party;uniform vec4 P[8],br[4];uniform vec3 pc[8];varying vec2 v;
vec3 hue(float x){return .5+.5*cos(6.28*(vec3(0,.33,.67)+x));}
void main(){float e=1./256.;vec2 g=vec2(texture2D(wave,v+vec2(e,0)).r-texture2D(wave,v-vec2(e,0)).r,texture2D(wave,v+vec2(0,e)).r-texture2D(wave,v-vec2(0,e)).r);
vec2 p=v*W,b=vec2(n(p*.9+t*.5),n(p*.9-t*.4+3.))-.5;vec3 c=texture2D(map,v+g*.12+b*.006).rgb;
c+=vec3(.6,.9,1.)*max(0.,g.x-g.y)*.7;c+=vec3(.5,.8,.85)*pow(n(p*.45+vec2(t*.12,0)),4.)*.14;
c+=pow(n(p*5.+b*3.+t*.7)*n(p*6.-t*.6),9.)*3.;
float q=length((v-.5)*vec2(1.5,1.6));c=mix(c,vec3(0.,.1,.16),smoothstep(.45,1.25,q)*.8);
vec2 w=(v-.5)*W;
for(int i=0;i<8;i++){float a=P[i].z;if(a>0.){float l=length(w-P[i].xy),pu=sin(t*4.+float(i))*.05;vec3 col=mix(pc[i],hue(t*.6+l),party);
c+=col*a*(exp(-pow((l-.55-pu)*16.,2.))+.5*exp(-pow((l-.85+pu)*25.,2.))+.3*exp(-l*l*4.)+.2*exp(-abs(l-.55)*5.));}}
for(int i=0;i<4;i++){vec2 A=br[i].xy,B=br[i].zw;if(A==B)continue;vec2 ab=B-A,m=(A+B)*.5;float s=clamp(dot(w-A,ab)/dot(ab,ab),0.,1.);
float l=length(w-A-ab*s-normalize(vec2(-ab.y,ab.x))*sin(s*18.-t*7.)*.09*sin(s*3.14));vec3 col=mix(vec3(.2,1.,.9),vec3(1.,.8,.25),.5+.5*sin(s*9.+t*3.));
c+=col*(exp(-l*l*90.)+.35*exp(-l*5.));float r=length(w-m),an=atan(w.y-m.y,w.x-m.x);c+=col*pow(.5+.5*sin(an*4.+r*11.-t*7.),3.)*exp(-r*r*2.2);}
gl_FragColor=vec4(c,1.);}`;
const SVS=`uniform float t,amp,mode;varying vec2 v;void main(){v=uv;vec3 p=position;
if(mode<.5){float k=clamp(.62-uv.x,0.,1.);p.y+=sin(t+uv.x*6.5)*amp*k*k;p.y+=sin(t*1.4+uv.x*9.)*amp*.12*abs(p.y)*2.;}
else{float r=length(p.xy),a=sin(t+r*9.+atan(p.y,p.x)*2.)*amp*r;p.xy=mat2(cos(a),sin(a),-sin(a),cos(a))*p.xy;}
gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`;
const SFS=`uniform sampler2D map;uniform float shadow,alpha,night,t,party,glow;varying vec2 v;
void main(){vec4 c=texture2D(map,v,shadow*3.);if(c.a<.02)discard;
if(shadow>.5){gl_FragColor=vec4(0.,.05,.08,c.a*.4*alpha);return;}
c.rgb=mix(c.rgb,c.rgb*vec3(.3,.55,.85)+c.rgb*c.rgb*vec3(.1,.45,.55),night);
if(party>.5)c.rgb=mix(c.rgb,.5+.5*cos(6.28*(vec3(0,.33,.67)+v.x+v.y+t*.08)),.65);
c.rgb+=vec3(.1,.9,1.)*glow*pow(.5+.5*sin(length(v-.5)*40.-t*.7),4.);
gl_FragColor=vec4(c.rgb,c.a*alpha);}`;

/* ---------- audio ---------- */
let AC=null,ownsAC=false;
function tone(f,d=.2,v=.1,to=f,type='sine',wait=0){if(!AC||AC.state!=='running')return;const s=AC.currentTime+wait,o=AC.createOscillator(),g=AC.createGain();o.type=type;o.frequency.setValueAtTime(f,s);o.frequency.exponentialRampToValueAtTime(to,s+d);g.gain.setValueAtTime(.001,s);g.gain.linearRampToValueAtTime(v,s+Math.min(.4,d*.2));g.gain.exponentialRampToValueAtTime(.001,s+d);o.connect(g).connect(AC.destination);o.start(s);o.stop(s+d+.05)}
const SFX={bloop:()=>tone(260,.18,.12,620),splash:()=>{for(let i=0;i<6;i++)tone(R(500,1600),.09,.04,R(150,400),'triangle',i*.015)},
bubble:()=>[660,880,1320].forEach((f,i)=>tone(f,.4,.08,f*1.02,'sine',i*.09)),chord:()=>[262,330,392,523].forEach(f=>tone(f,1.8,.05,f,'triangle')),
whale:()=>[0,2.4,4.6].forEach((w,i)=>{tone(130+i*30,2.2,.12,320-i*40,'sine',w);tone(262+i*60,2,.035,180,'triangle',w+.3)}),
party:()=>[523,659,784,1047,1319].forEach((f,i)=>tone(f,.5,.07,f,'triangle',i*.07))};

/* ---------- game ---------- */
function build(el0,opts){
 const T=THREE,bin=[],keep=o=>(bin.push(o),o);
 const gl=new T.WebGLRenderer({antialias:false,powerPreference:'high-performance'});gl.setPixelRatio(Math.min(devicePixelRatio||1,1.25));gl.autoClear=false;el0.appendChild(gl.domElement);Object.assign(gl.domElement.style,{position:'absolute',left:'50%',top:'50%',transform:'translate(-50%,-50%)',zIndex:'1',touchAction:'none',cursor:'none'});
 const cam=new T.OrthographicCamera(-8,8,5,-5,-10,10),scene=new T.Scene(),quadScene=new T.Scene(),qcam=new T.OrthographicCamera(-1,1,1,-1,0,1);
 const quad=new T.Mesh(keep(new T.PlaneGeometry(2,2)));quad.frustumCulled=false;quadScene.add(quad);
 const rt=(w,h,type)=>keep(new T.WebGLRenderTarget(w,h,{depthBuffer:false,type:type||T.UnsignedByteType}));
 let simA=rt(256,256,T.HalfFloatType),simB=rt(256,256,T.HalfFloatType);const bedRT=rt(4,4),sceneRT=rt(4,4);
 const U={W:{value:new T.Vector2(16,10)},t:{value:0},night:{value:0},party:{value:0}};
 const v4=n=>Array.from({length:n},()=>new T.Vector4());
 const mat=(fs,u)=>keep(new T.ShaderMaterial({vertexShader:VS,fragmentShader:fs,uniforms:Object.assign({},U,u),depthTest:false,depthWrite:false}));
 const drops=v4(12),P=v4(8),br=v4(4),pc=Array.from({length:8},()=>new T.Vector3());
 const mPeb=mat(PEBBLE),mBed=mat(BED,{map:{value:bedRT.texture}}),mSim=mat(SIM,{map:{value:null},d:{value:drops}}),mWat=mat(WATER,{map:{value:sceneRT.texture},wave:{value:null},P:{value:P},br:{value:br},pc:{value:pc}});
 const pass=(m,target)=>{quad.material=m;gl.setRenderTarget(target);gl.render(quadScene,qcam)};
 let W=16,ratio=opts.ratio||el0.dataset.ratio||'auto';

 const tex={},T2=(k,f)=>tex[k]||(tex[k]=keep(new T.CanvasTexture(f())));
 const geo=keep(new T.PlaneGeometry(1,1,24,8));
 function sprite(map,size,mode=0,order=3){
  const mk=shadow=>{const m=new T.ShaderMaterial({vertexShader:SVS,fragmentShader:SFS,transparent:true,depthTest:false,depthWrite:false,side:T.DoubleSide,uniforms:{map:{value:map},t:{value:R(9)},amp:{value:mode?.1:.22},mode:{value:mode},shadow:{value:shadow},alpha:{value:1},night:U.night,party:{value:0},glow:{value:0}}});const o=new T.Mesh(geo,m);o.renderOrder=shadow?order-.5:order;o.scale.set(size,size,1);scene.add(o);return o};
  return{m:mk(0),s:mk(1),size}}
 const place=(s,x,y,a,depth=.3,sc=1,fy=1)=>{for(const o of[s.m,s.s]){o.rotation.z=a;o.scale.set(s.size*sc,s.size*sc*fy,1)}s.m.position.set(x,y,0);s.s.position.set(x+depth,y-depth,0)};
 const kill=s=>{for(const o of[s.m,s.s]){scene.remove(o);o.material.dispose()}};
 const uni=(s,k,v)=>{s.m.material.uniforms[k].value=v;s.s.material.uniforms[k].value=v};

 /* particles */
 const N=700,pos=new Float32Array(N*3),col=new Float32Array(N*3),siz=new Float32Array(N),parts=[];
 const pg=keep(new T.BufferGeometry());pg.setAttribute('position',new T.BufferAttribute(pos,3));pg.setAttribute('col',new T.BufferAttribute(col,3));pg.setAttribute('size',new T.BufferAttribute(siz,1));
 const pts=new T.Points(pg,keep(new T.ShaderMaterial({transparent:true,depthTest:false,blending:T.AdditiveBlending,vertexShader:'attribute float size;attribute vec3 col;varying vec3 c;void main(){c=col;gl_PointSize=size;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec3 c;void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;gl_FragColor=vec4(c,smoothstep(.45,.85,r)*smoothstep(1.,.85,r)+.35*(1.-r));}'})));pts.frustumCulled=false;pts.renderOrder=9;scene.add(pts);
 const C=new T.Color();
 function emit(x,y,n,kind){for(let i=0;i<n&&parts.length<N;i++){C.set(kind==='gold'?'#ffd23a':kind==='rain'?'#fff':'#bdf6ff');if(kind==='rain')C.setHSL(R(),1,.6);const a=R(TAU),v=R(.2,kind==='gold'?3:1.3),l=R(.7,1.8);parts.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,l,m:l,s:R(5,kind?14:18),c:[C.r,C.g,C.b]})}}

 /* creatures */
 const BIG=['dolphin','shark','sawfish','whaleshark'],SMALL=Object.keys(SP).filter(k=>k!=='bass');
 let actors=[];
 const outside=(m=1.5)=>{const s=R(4)|0;return s<2?{x:(s?1:-1)*(W/2+m),y:R(-4,4)}:{x:R(-W/2,W/2),y:(s>2?1:-1)*(5+m)}};
 function spawn(k,inside,at){const isBig=BIG.includes(k),sp=SP[k],size=isBig?{dolphin:3.6,shark:3.8,sawfish:3.5,whaleshark:4.6}[k]:sp[6]*(sp[6]<1.2?1.45:1)*R(.9,1.15);
  const p=at||(inside?{x:R(-W/2+1,W/2-1),y:R(-4,4)}:outside(size/2+.3));
  const a={k,big:isBig,side:!isBig&&sp[5]!=='k',...p,a:inside?R(TAU):Math.atan2(R(-2,2)-p.y,R(-3,3)-p.x),v:isBig?R(.8,1.2):R(.5,1.1),state:'swim',spin:0,entered:!!inside,s:sprite(T2(k,()=>isBig?big(k):fish(k)),size,0,isBig?4:3)};
  if(k.includes('betta')||k==='rainbow')a.v*=.6;actors.push(a);return a}
 const flee=(a,px,py)=>{if(a.state==='flee')return;a.state='flee';a.a=Math.atan2(a.y-py,a.x-px);if(a.k==='dolphin')a.spin=.9;emit(a.x,a.y,a.big?22:9);SFX.splash();drop(a.x,a.y,.12)};

 /* drops, props */
 let nd=0;const drop=(x,y,s)=>{if(nd<12)drops[nd++].set(x/W+.5,y/H+.5,s,0)};
 const stars=[['#ff8a70','#c81e1e'],['#ffc46a','#e8630a'],['#ffb0a0','#ee5a48'],['#e6f2ff','#7fa6d8']].map((c,i)=>({x:0,y:0,s:sprite(T2('star'+i,()=>star(c)),R(1.1,1.6),1,1),a:R(TAU),w:0,u:R(-.35,.35),v:(i%2?1:-1)*R(.15,.4),i}));
 let props=[],line=null;const queue=[];
 const prop=(type,x,y,map,size,life,mode=1)=>{const o={type,x,y,age:0,life,hold:0,s:sprite(map,size,mode,2)};o.s.m.material.uniforms.amp.value=type==='grass'?.3:type==='pstar'?.12:0;o.s.s.material.uniforms.amp.value=o.s.m.material.uniforms.amp.value;props.push(o);return o};
 const spot=()=>[R(-.38,.38)*W,R(-3.6,3.6)];
 const ev={line:6,whale:R(60,90),chest:R(25,45),snail:15,star:R(40,65)};let whale=null,partyT=0;
 function spawnWhale(){if(whale)return;const d=R()<.5?1:-1;whale={x:-d*(W/2+6),y:R(-1.5,1.5),d,s:sprite(T2('whale',()=>big('whale')),11,0,5)};SFX.whale()}
 const spawnChest=()=>{if(!props.some(p=>p.type==='chest'))prop('chest',...spot(),T2('chest',()=>chest()),1.8,22)};
 const spawnPStar=()=>{if(!props.some(p=>p.type==='pstar')){const o=prop('pstar',...spot(),T2('pstar',()=>star(['#ffffff','#bbbbdd'])),2,20);uni(o.s,'party',0);o.s.m.material.uniforms.party.value=1}};

 /* people */
 const COLORS=['#27e8ff','#ff4fd8','#ffd02e','#66ff8a','#ff7a3d','#9d7bff','#ff4f6d','#4f9bff'];
 let tracks=[],lidar={at:-9e9,list:[]},mouse=null,sim=false,uid=0,pairs=0,chordWait=0;
 const norm=e=>{const b=gl.domElement.getBoundingClientRect();return{x:(e.clientX-b.left)/b.width,y:(e.clientY-b.top)/b.height,id:'p'+e.pointerId}};
 const touches=new Map();
 const unlock=()=>{if(!AC){AC=new(window.AudioContext||window.webkitAudioContext)();ownsAC=true}AC.resume()};
 const down=e=>{unlock();if(e.pointerType==='mouse')mouse=norm(e);else touches.set(e.pointerId,norm(e))};
 const move=e=>{if(e.pointerType==='mouse')mouse=norm(e);else if(touches.has(e.pointerId))touches.set(e.pointerId,norm(e))};
 const up=e=>{touches.delete(e.pointerId);if(e.type==='pointerleave')mouse=null};
 const key=e=>{unlock();const k=e.key.toLowerCase();if(k==='1')setRatio('16:10');if(k==='2')setRatio('4:3');if(k==='0')setRatio('auto');if(k==='b')sim=!sim;if(k==='w')spawnWhale();if(k==='t')spawnChest();if(k==='p')spawnPStar()};
 function resize(){const cw=el0.clientWidth||innerWidth,ch=el0.clientHeight||innerHeight,r=ratio==='16:10'?1.6:ratio==='4:3'?4/3:cw/ch;
  gl.setSize(cw|0,ch|0);W=H*r;U.W.value.set(W,H);cam.left=-W/2;cam.right=W/2;cam.updateProjectionMatrix();
  const d=gl.getDrawingBufferSize(new T.Vector2());bedRT.setSize(d.x,d.y);sceneRT.setSize(d.x,d.y);pass(mPeb,bedRT);
  stars.forEach((s,i)=>{s.x=[-.36,.33,-.28,.37][i]*W;s.y=[2.8,-3,-2.7,2.5][i]})}
 function setRatio(r){ratio=['16:10','4:3','auto'].includes(r)?r:'auto';el0.dataset.ratio=ratio;resize()}
 const ons=[[el0,'pointerdown',down],[el0,'pointermove',move],[el0,'pointerup',up],[el0,'pointercancel',up],[el0,'pointerleave',up],[window,'keydown',key],[window,'resize',resize]];
 ons.forEach(([o,n,f])=>o.addEventListener(n,f));
 resize();
 ['kohaku','orange','white','gold','showa','grey','kohaku','clown','tang','butterfly','discus','pink','emerald','angel','lion','rainbow','whitebetta','bluebetta','sweetlips','puffer','dolphin','shark'].forEach(k=>spawn(k,true));
 gl.setClearColor(0,0);for(const t of[simA,simB]){gl.setRenderTarget(t);gl.clear()}

 function splash(t){const now=performance.now();if(now-(t.sp||0)<1200)return;t.sp=now;drop(t.x,t.y,.45);emit(t.x,t.y,45);SFX.splash();tone(180,.35,.16,60);
  actors.forEach(a=>{if(!a.big&&Math.hypot(a.x-t.x,a.y-t.y)<2.4)flee(a,t.x,t.y)})}
 function people(dt){
  const raw=[];if(performance.now()-lidar.at<600)raw.push(...lidar.list);if(mouse)raw.push(mouse);raw.push(...touches.values());if(sim)raw.push({x:.5,y:.5,id:'sim'});
  tracks.forEach(t=>t.seen=false);
  for(const q of raw.slice(0,8)){const x=(q.x-.5)*W,y=(.5-q.y)*H;
   let t=tracks.find(t=>!t.seen&&q.id!=null&&t.id===q.id);
   if(!t&&q.id==null)t=tracks.filter(t=>!t.seen&&Math.hypot(t.x-x,t.y-y)<2).sort((a,b)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y))[0];
   if(!t){if(tracks.length>=8){const i=tracks.findIndex(t=>!t.seen);if(i<0)continue;tracks.splice(i,1)}t={id:q.id,x,y,a:0,hx:x,hy:y,hold:0,grown:false,sx:x+9,sy:y,pulse:0,c:uid++%8};tracks.push(t)}
   const jumped=t.gone>.25&&t.a>0,k=Math.min(1,dt*14);t.x+=(x-t.x)*k;t.y+=(y-t.y)*k;t.gone=0;t.seen=true;if(jumped)splash(t)}
  for(const t of tracks){t.a=Math.max(0,Math.min(1,t.a+(t.seen?dt*4:-dt*1.6)));if(!t.seen){t.gone=(t.gone||0)+dt;continue}
   if(Math.hypot(t.x-t.sx,t.y-t.sy)>.55){t.sx=t.x;t.sy=t.y;const now=performance.now();if(now-(t.st||0)<120)splash(t);t.st=now;drop(t.x,t.y,.16);SFX.bloop();if(partyT>0){SFX.party();emit(t.x,t.y,14,'rain')}}
   else if((t.pulse+=dt)>1.3){t.pulse=0;drop(t.x,t.y,.05)}
   if(Math.hypot(t.x-t.hx,t.y-t.hy)>.6){t.hx=t.x;t.hy=t.y;t.hold=0;t.grown=false}
   else if((t.hold+=dt)>=5&&!t.grown){t.grown=true;prop('grass',t.x,t.y,T2('grass',grass),R(2.2,2.8),R(9,11));SFX.bubble()}}
  tracks=tracks.filter(t=>t.seen||t.a>0);
  P.forEach((v,i)=>{const t=tracks[i];if(t){v.set(t.x,t.y,t.a,0);C.set(COLORS[t.c]);pc[i].set(C.r,C.g,C.b)}else v.set(0,0,0,0)})}

 function step(dt,now){
  people(dt);const live=tracks.filter(t=>t.seen);
  const vort=[];br.forEach(v=>v.set(0,0,0,0));
  for(let i=0;i<live.length;i++)for(let j=i+1;j<live.length;j++){const a=live[i],b=live[j],d=Math.hypot(a.x-b.x,a.y-b.y);if(d<3.6&&d>.2&&vort.length<4){br[vort.length].set(a.x,a.y,b.x,b.y);vort.push({x:(a.x+b.x)/2,y:(a.y+b.y)/2})}}
  chordWait-=dt;if(vort.length>pairs&&chordWait<=0){SFX.chord();chordWait=2}pairs=vort.length;
  const near=(x,y,r)=>live.find(t=>Math.hypot(t.x-x,t.y-y)<r);

  if((ev.line-=dt)<0){ev.line=R(15,22);const d=R()<.5?1:-1,y=R(-2.2,2.2),ph=R(TAU);line={d,y,ph,s:0};for(let i=0;i<15;i++){const a=spawn('bass',false,{x:-d*(W/2+2),y});a.state='line';a.i=i}}
  if(line)line.s+=dt*2.4;
  if((ev.whale-=dt)<0){ev.whale=R(60,90);spawnWhale()}
  if((ev.chest-=dt)<0){ev.chest=R(45,70);spawnChest()}
  if((ev.star-=dt)<0){ev.star=R(55,80);spawnPStar()}
  if((ev.snail-=dt)<0){ev.snail=R(25,40);prop('snail',...spot(),T2('snail',snail),1.2,14)}
  for(let i=queue.length;i--;)if((queue[i].t-=dt)<0){spawn(pick(queue[i].big?BIG:SMALL));queue.splice(i,1)}

  for(const a of actors){const u=a.s.m.material.uniforms;let v=a.v,beat=4+a.v*3;
   const v0=vort.find(q=>Math.hypot(q.x-a.x,q.y-a.y)<4.5&&a.k!=='shark');
   if(v0&&a.state!=='flee'){a.state='dance';const an=Math.atan2(a.y-v0.y,a.x-v0.x),r=Math.hypot(a.x-v0.x,a.y-v0.y),r2=r+((a.big?2.6:1.6)-r)*dt*1.5,n=an+dt*(a.big?.8:1.4);
    const nx=v0.x+Math.cos(n)*r2,ny=v0.y+Math.sin(n)*r2;a.a=Math.atan2(ny-a.y,nx-a.x);a.x=nx;a.y=ny;v=0;beat=9;if(R()<dt*4)emit(a.x,a.y,1,'rain')}
   else{if(a.state==='dance')a.state='swim';
    if(a.state!=='flee'){const t=near(a.x,a.y,a.big?1.5:1);if(t&&(a.big||t.hold<2))flee(a,t.x,t.y)}
    const f=!a.big&&(a.state==='swim'||a.state==='feed')&&live.find(t=>t.hold>=2&&Math.hypot(t.x-a.x,t.y-a.y)<5);
    if(f)a.state='feed';else if(a.state==='feed')a.state='swim';
    if(a.state==='line'){const s=line.s-a.i*.92,px=-line.d*(W/2+1.5)+line.d*s,py=line.y+Math.sin(s*.55+line.ph)*1.7;a.a=Math.atan2(py-a.y,px-a.x);if(s<0)a.a=line.d>0?0:Math.PI;a.x=px;a.y=py;v=0;beat=10;if(s>W+3)a.dead=true}
    else if(a.state==='flee'){v=a.big?5.5:6.5;beat=20}
    else if(f){const r=Math.hypot(a.x-f.x,a.y-f.y),want=Math.atan2(a.y-f.y,a.x-f.x)+Math.PI/2+Math.max(-1.2,Math.min(1.2,r-1.5))*1.3,d=want-a.a;a.a+=Math.atan2(Math.sin(d),Math.cos(d))*Math.min(1,dt*4);v=1.3;beat=8;if(R()<dt*.6)emit(f.x,f.y,1,'gold')}
    else{a.a+=Math.sin(now*.5+a.s.size*17+a.v*40)*dt*.5;
     const inside=Math.abs(a.x)<W/2-1.2&&Math.abs(a.y)<3.8;if(inside)a.entered=true;else if(a.entered||Math.abs(a.x)>W/2+4||Math.abs(a.y)>9){let d=Math.atan2(-a.y,-a.x)-a.a;a.a+=Math.atan2(Math.sin(d),Math.cos(d))*dt*.9}}}
   a.x+=Math.cos(a.a)*v*dt;a.y+=Math.sin(a.a)*v*dt;
   if(a.state==='flee'&&(Math.abs(a.x)>W/2+a.s.size||Math.abs(a.y)>5+a.s.size)){a.dead=true;if(a.k!=='bass'&&!a.temp)queue.push({t:R(1.5,4),big:a.big})}
   u.t.value+=dt*beat;a.s.s.material.uniforms.t.value=u.t.value;
   let fy=a.side&&Math.cos(a.a)<0?-1:1,rot=a.a;if(a.spin>0){a.spin-=dt;rot+=(1-Math.max(0,a.spin)/.9)*TAU;if(R()<dt*30)emit(a.x,a.y,2,'rain')}
   place(a.s,a.x,a.y,rot,a.big?.55:.28,1,fy)}
  actors=actors.filter(a=>a.dead?(kill(a.s),false):true);

  for(const s of stars){if(near(s.x,s.y,1.3))s.w=1.5;s.w=Math.max(0,s.w-dt);uni(s.s,'t',(s.s.m.material.uniforms.t.value+dt*(s.w?8:.6)));uni(s.s,'amp',s.w?.45:.05);
   place(s.s,s.x,s.y,s.a+Math.sin(now*9)*s.w*.08,.14)}

  for(const p of props){p.age+=dt;let sc=Math.min(1,p.age/1.5,Math.max(0,(p.life-p.age)/1.5));
   uni(p.s,'t',p.s.m.material.uniforms.t.value+dt*2.5);
   if(p.type==='chest'&&!p.open){p.hold=near(p.x,p.y,1.2)?p.hold+dt:0;p.s.m.material.uniforms.glow.value=.15+p.hold*.2;if(R()<dt*5)emit(p.x,p.y,1,'gold');
    if(p.hold>=3){p.open=true;p.age=1.5;p.life=6.5;p.s.m.material.uniforms.map.value=T2('chestOpen',()=>chest(true));emit(p.x,p.y,120,'gold');emit(p.x,p.y,30);SFX.bubble();SFX.party();drop(p.x,p.y,.3);
     ['clown','tang','pink','emerald','gramma','chromis','butterfly'].forEach((k,i)=>{const f=spawn(k,true,{x:p.x,y:p.y});f.temp=true;f.state='flee';f.a=i*TAU/7;f.s.size*=.55})}}
   if(p.type==='snail'){const n=near(p.x,p.y,1.2);p.hold=n?p.hold+dt:0;if(p.hold>1&&!p.open){p.open=true;p.age=1.5;p.life=6;SFX.bubble()}if(p.open){p.s.m.material.uniforms.glow.value=.9;if(R()<dt*9)emit(p.x,p.y,1)}}
   if(p.type==='pstar'){p.s.m.material.uniforms.glow.value=.25;if(near(p.x,p.y,1.1)){p.life=0;partyT=8;emit(p.x,p.y,90,'rain');SFX.party()}}
   place(p.s,p.x,p.y,p.type==='pstar'?now*.4:0,.14,sc*(p.type==='grass'?1:1+p.hold*.04))}
  props=props.filter(p=>p.age<p.life?true:(kill(p.s),false));

  if(whale){whale.x+=whale.d*dt*1.3;const hit=live.some(t=>Math.abs(t.x-whale.x)<5&&Math.abs(t.y-whale.y)<1.8);
   const u=whale.s.m.material.uniforms;u.t.value+=dt*1.5;whale.s.s.material.uniforms.t.value=u.t.value;u.glow.value+=((hit?1:.12)-u.glow.value)*dt*3;u.alpha.value=.9;
   place(whale.s,whale.x,whale.y,whale.d>0?0:Math.PI,.8);if(Math.abs(whale.x)>W/2+7){kill(whale.s);whale=null}}

  partyT=Math.max(0,partyT-dt);U.party.value+=((partyT?1:0)-U.party.value)*Math.min(1,dt*4);
  if(partyT&&R()<dt*25)emit(R(-.5,.5)*W,R(-5,5),2,'rain');
  if(R()<dt*.7)drop(R(-.5,.5)*W,R(-5,5),.025);
  const d=gl.getPixelRatio();
  for(let i=parts.length;i--;){const p=parts[i];if((p.l-=dt)<0){parts.splice(i,1);continue}p.x+=p.vx*dt;p.y+=(p.vy+.3)*dt;p.vx*=.96;p.vy*=.96}
  parts.forEach((p,i)=>{pos.set([p.x,p.y,0],i*3);col.set(p.c,i*3);siz[i]=p.s*d*Math.min(1,p.l/p.m*2)});
  pg.setDrawRange(0,parts.length);for(const k in pg.attributes)pg.attributes[k].needsUpdate=true;
 }

 let raf=0,last=performance.now(),time=0,acc=0;
 function frame(ms){raf=requestAnimationFrame(frame);const dt=Math.min(.05,(ms-last)/1000);last=ms;if(dt<=0)return;time+=dt;U.t.value=time;
  // 150 s cycle: day, dusk, bioluminescent night, dawn
  U.night.value=Math.max(0,Math.min(1,.5-Math.cos(time*TAU/150)*1.1));
  step(dt,time);
  for(acc+=dt;acc>1/60;acc-=1/60){mSim.uniforms.map.value=simA.texture;pass(mSim,simB);[simA,simB]=[simB,simA];drops.forEach(v=>v.z=0);nd=0}
  pass(mBed,sceneRT);gl.render(scene,cam);mWat.uniforms.wave.value=simA.texture;pass(mWat,null)}
 raf=requestAnimationFrame(frame);

 return{setRatio,
  inputs(list){lidar={at:performance.now(),list}},
  destroy(){cancelAnimationFrame(raf);ons.forEach(([o,n,f])=>o.removeEventListener(n,f));actors.forEach(a=>kill(a.s));props.forEach(p=>kill(p.s));stars.forEach(s=>kill(s.s));whale&&kill(whale.s);bin.forEach(o=>o.dispose());gl.dispose();gl.forceContextLoss();gl.domElement.remove();if(AC&&ownsAC)AC.close();AC=null;ownsAC=false}};
}

/* ---------- launcher API ---------- */
const game={
 init(opts={}){api.stop();AC=opts.audioContext||null;ownsAC=false;const my=++token;
  let c=opts.container||document.getElementById('floor-container');
  if(!c){c=document.createElement('div');c.id='floor-container';c.style.cssText='position:fixed;inset:0;display:flex;align-items:center;justify-content:center;background:#01141a';document.body.appendChild(c)}
  const go=()=>{if(my===token)S=build(c,opts)};go()},
 update(ctx,width,height,inputs){if(!S)return;if(ctx&&ctx.clearRect)ctx.clearRect(0,0,width,height);
  const src=Array.isArray(inputs)?inputs:(inputs&&(inputs.players||inputs.points||inputs.people))||[];
  S.inputs(src.filter(p=>p&&p.active!==false&&isFinite(p.x)&&isFinite(p.y)).map(p=>({x:+p.x,y:+p.y,id:p.id==null?null:'l'+p.id})))},
 stop(){token++;if(S){S.destroy();S=null}},
 setAspectRatio(r){S&&S.setRatio(r)}
};
return game;
})();

export default api;

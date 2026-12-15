/* Backroad Bandits engine. Needs three.js r128 and levels.js (window.BB_DATA) loaded first, and a <div id="view"> on the page.
   Roads are 3D paths sampled every metre; terrain is a height grid stamped from the road; trucks, rivals and hazards all
   work in road distance (s) and sideways offset. */
(function(){
'use strict';
const view=document.getElementById('view');
const DATA=window.BB_DATA;
view.dataset.mode='garage';
view.insertAdjacentHTML('beforeend',`
<canvas id="lines"></canvas><div id="flash"></div>
<div class="hud"><div class="chip" id="mis">Garage</div><div class="tools"><button class="tb" id="mute" aria-pressed="false">Sound on</button><button class="tb drv" id="back">Garage</button></div></div>
<div class="tbox drv"><div id="timer" class="out">0.0</div><div class="bar"><i id="prog"></i></div><div id="place" class="out">4th</div><div id="meter"></div></div>
<div id="radio" class="drv" role="status" aria-live="polite"><b id="rwho"></b><span id="rtxt"></span></div>
<div id="spd" class="out drv">0<small>MPH · <span id="gear">1</span></small></div>
<div id="keys" class="drv">←→ steer<br>↑↓ nose up / down in the air<br>Space gas · Shift brake<br>R restart</div>
<div id="tiltnote" class="drv" role="status"></div>
<div id="ctrl" class="drv"><div id="pad" aria-label="Steering: put your thumb down anywhere here and slide left or right"><i class="ar">◀</i><div id="knob"></div><i class="ar">▶</i><span>Slide to steer</span></div><div class="pedals"><button class="pedal" id="brk">Brake</button><button class="pedal" id="gas">Gas</button></div></div>
<div class="garage gar"><div class="gname"><button class="arr" id="prev" aria-label="Previous level">‹</button><div><small id="lnum"></small><b id="lname"></b><p id="ldesc"></p></div><button class="arr" id="next" aria-label="Next level">›</button></div>
<div class="ltruck"><span id="tname"></span><span id="lstars"></span></div>
<div id="tstats"></div><p id="lock" hidden></p><div class="grow"><button id="rev">Rev it</button><button id="story" class="tb">Story</button><button class="go" id="drive">Drive</button></div>
<div class="opts"><label class="tiltopt"><input type="checkbox" id="usetilt"> Tilt steering</label><label class="tiltopt"><input type="checkbox" id="assist"> Steering assist</label></div></div>
<div id="pop" class="out"></div>
<div id="res"><div><h2 id="rt"></h2><div class="stars" id="rs"></div><p id="rp"></p><div class="say" id="rsay"><b></b><span></span></div><button class="tb" id="nextl">Next level</button> <button class="tb" id="again">Run it again</button> <button class="tb" id="rg">Garage</button></div></div>
<div id="comic" hidden><div id="panels"></div><div class="cbtn"><button class="tb" id="skip">Skip</button><button class="go" id="letsgo">Let's go!</button></div></div>
<div id="nogl" hidden><p>The 3D view needs WebGL and the three.js library, which did not load here.</p></div>`);
const $=s=>view.querySelector(s);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),sm=t=>t*t*(3-2*t),lerp=(a,b,t)=>a+(b-a)*t;
const DEG=Math.PI/180,G=26,RW=7;
if(!DATA){$('#nogl').hidden=false;return}
const TRUCKS=DATA.trucks,LEVELS=DATA.levels,CH=DATA.chars,RIVALS=DATA.rivals;
const SL=['Power','Top speed','Grip','Rumble'];
let lv=0,L=LEVELS[0],spec=TRUCKS[0],stars={},seen={},best={},unlockAll=false,assist=true;
try{stars=JSON.parse(localStorage.getItem('bb2-stars')||'null');if(!stars){stars={};const o=JSON.parse(localStorage.getItem('bb-stars')||'{}')||{};['milk','creek','ridge'].forEach((id,i)=>{if(o[i])stars[id]=o[i]})}
 seen=JSON.parse(localStorage.getItem('bb2-seen')||'{}')||{};best=JSON.parse(localStorage.getItem('bb2-best')||'{}')||{};assist=localStorage.getItem('bb2-assist')!=='0'}catch(e){stars={};seen={};best={}}
const save=()=>{try{localStorage.setItem('bb2-stars',JSON.stringify(stars));localStorage.setItem('bb2-seen',JSON.stringify(seen));localStorage.setItem('bb2-best',JSON.stringify(best));localStorage.setItem('bb2-assist',assist?'1':'0')}catch(e){}};
const passed=l=>(stars[l.id]||0)>0;
/* levels open strictly in order: every level before this one must be passed */
const unlocked=i=>{if(unlockAll)return true;for(let k=0;k<i;k++)if(!passed(LEVELS[k]))return false;return true};
const nextLevel=()=>{let i=0;while(i<LEVELS.length-1&&passed(LEVELS[i]))i++;return i};
const isBowl=l=>l.round==='bowl';
function roadNum(i){let n=0;for(let k=0;k<=i;k++)if(!isBowl(LEVELS[k]))n++;return n}
const ROADS=LEVELS.filter(l=>!isBowl(l)).length;
function specFor(l){const b=TRUCKS[l.truck];return l.stadium?Object.assign({},b,{cage:1,grip:b.grip*1.15,steer:b.steer*1.05,acc:b.acc*1.08,top:b.top*1.02}):b}
function card(){const l=LEVELS[lv],t=TRUCKS[l.truck],s=stars[l.id]||0,ok=unlocked(lv);
 $('#lnum').textContent=isBowl(l)?'Thunder Bowl · stadium race':`Round ${l.round} · ${l.area} · Level ${roadNum(lv)} of ${ROADS}`;
 $('#lname').textContent=l.name;$('#ldesc').textContent=l.desc;
 $('#tname').textContent=`${t.name}${l.stadium?' (stadium spec)':''} · ${l.laps?`${l.laps} laps, top ${l.pass} to pass`:`${l.limit} s limit`}`;
 $('#lstars').textContent=(best[l.id]?`Best ${best[l.id].toFixed(1)} s  `:'')+'★'.repeat(s)+'☆'.repeat(3-s);
 $('#tstats').innerHTML=t.st.map((v,k)=>`<div class="st">${SL[k]}<i><b style="width:${v*10}%"></b></i></div>`).join('');
 const lk=$('#lock');lk.hidden=ok;if(!ok)lk.textContent=`Locked: levels open in order. Next up is ${LEVELS[nextLevel()].name}.`;
 $('#drive').disabled=!ok;$('#story').disabled=!l.story}
const coarse=matchMedia('(pointer:coarse)').matches;
const tiltBox=$('#usetilt');tiltBox.checked=false;
if(!('DeviceOrientationEvent' in window))tiltBox.parentNode.hidden=true;
$('#assist').checked=assist;
if(!window.THREE){card();$('#nogl').hidden=false;$('#drive').disabled=true;return}

/* ---------- renderer ---------- */
const sl=$('#lines'),sx=sl.getContext('2d');
const R=new THREE.WebGLRenderer({antialias:true});
R.setPixelRatio(Math.min(devicePixelRatio,2));
view.prepend(R.domElement);
const scene=new THREE.Scene();
scene.background=new THREE.Color(0x9fd8e4);scene.fog=new THREE.Fog(0x9fd8e4,150,560);
const cam=new THREE.PerspectiveCamera(62,1,0.5,2600);
const hemi=new THREE.HemisphereLight(0xffffff,0x9a8656,0.6);scene.add(hemi);
const sun=new THREE.DirectionalLight(0xffffff,0.8);sun.position.set(-40,90,25);scene.add(sun);scene.add(sun.target);
const head=new THREE.SpotLight(0xfff1c8,0,150,0.55,0.55,1);scene.add(head);scene.add(head.target);
const gm=new THREE.DataTexture(new Uint8Array([95,95,95,255,180,180,180,255,255,255,255,255]),3,1,THREE.RGBAFormat);
gm.minFilter=gm.magFilter=THREE.NearestFilter;gm.generateMipmaps=false;gm.needsUpdate=true;
const MC={},toon=c=>MC[c]||(MC[c]=new THREE.MeshToonMaterial({color:c,gradientMap:gm}));
const BC={},glow=c=>BC[c]||(BC[c]=new THREE.MeshBasicMaterial({color:c}));
const INK=new THREE.MeshBasicMaterial({color:0x16130f,side:THREE.BackSide});
const T=0.045;
function add(p,g,c,x,y,z,sc){const m=new THREE.Mesh(g,typeof c==='number'?toon(c):c);m.position.set(x,y,z);if(sc){const o=new THREE.Mesh(g,INK);o.scale.set(sc[0],sc[1],sc[2]);m.add(o)}p.add(m);return m}
const box=(p,w,h,d,c,x,y,z,ol=1,s)=>add(p,s?new THREE.BoxGeometry(w,h,d,s[0],s[1],s[2]):new THREE.BoxGeometry(w,h,d),c,x,y,z,ol&&[(w+2*T)/w,(h+2*T)/h,(d+2*T)/d]);
const cyl=(p,r,h,c,x,y,z,ol=1,seg=16)=>add(p,new THREE.CylinderGeometry(r,r,h,seg),c,x,y,z,ol&&[(r+T)/r,(h+2*T)/h,(r+T)/r]);
const ball=(p,r,c,x,y,z,ol=1,d=1)=>{const k=(r+2*T)/r;return add(p,new THREE.IcosahedronGeometry(r,d),c,x,y,z,ol&&[k,k,k])};
let seed=11;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
const hash=(x,y,z)=>{const v=Math.sin(x*12.9898+y*78.233+z*37.719)*43758.5453;return v-Math.floor(v)-0.5};

/* ---------- sky, sun and moon ---------- */
const SKY=new THREE.Mesh(new THREE.SphereGeometry(2200,24,14),new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.BackSide,fog:false,depthWrite:false}));
SKY.renderOrder=-2;scene.add(SKY);{const p=SKY.geometry.attributes.position;SKY.geometry.setAttribute('color',new THREE.BufferAttribute(new Float32Array(p.count*3),3))}
const STARS=(()=>{const n=600,P=new Float32Array(n*3);for(let i=0;i<n;i++){const a=Math.random()*Math.PI*2,e=0.08+Math.random()*1.4,r=2000;P[i*3]=Math.cos(a)*Math.cos(e)*r;P[i*3+1]=Math.sin(e)*r;P[i*3+2]=Math.sin(a)*Math.cos(e)*r}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(P,3));const m=new THREE.Points(g,new THREE.PointsMaterial({color:0xffffff,size:2.2,sizeAttenuation:false,fog:false,transparent:true,opacity:0,depthWrite:false}));m.renderOrder=-1;scene.add(m);return m})();
const DISC=new THREE.Mesh(new THREE.CircleGeometry(70,32),new THREE.MeshBasicMaterial({color:0xfff6d8,fog:false,depthWrite:false}));DISC.renderOrder=-1;scene.add(DISC);
const skyTop=new THREE.Color(),skyHor=new THREE.Color();
function paintSky(){const p=SKY.geometry.attributes.position,c=SKY.geometry.attributes.color,C=new THREE.Color();for(let i=0;i<p.count;i++){const y=p.getY(i)/2200,t=clamp(y*2.2,0,1);C.copy(skyHor).lerp(skyTop,Math.pow(t,0.7));c.setXYZ(i,C.r,C.g,C.b)}c.needsUpdate=true}

/* ---------- weather and time of day ---------- */
const WB={top:0x6fc3e6,hor:0xc6e8ef,fogN:150,fogF:600,hemi:0.62,hemiS:0xffffff,hemiG:0x9a8656,sun:0.82,sunC:0xffffff,sunD:[-40,90,25],rain:0,snow:0,dust:0,night:0,lights:0,grip:1,storm:0,disc:0xfff6d8,discA:1};
const WX={
 morning:{top:0x8fcde6,hor:0xf4e3bd,sunC:0xfff1d6,sunD:[-70,50,40]},noon:{top:0x6fbde0,hor:0xe8e4c8,fogN:110,fogF:480,hemi:0.66,sun:0.9,sunD:[-20,100,20]},
 golden:{top:0x7fb0d8,hor:0xf6c27a,hemi:0.55,hemiG:0x8a6a40,sun:0.85,sunC:0xffd08a,sunD:[-80,35,30],disc:0xffd27a},clear:{},
 grey:{top:0x95a5ae,hor:0xc3ccce,fogN:120,fogF:480,hemi:0.62,sun:0.45,sunC:0xe8eef0,discA:0},
 rain:{top:0x6f7f8a,hor:0x9eabb1,fogN:70,fogF:330,hemi:0.52,sun:0.3,rain:1,grip:0.9,lights:1,discA:0},
 storm:{top:0x4d5a66,hor:0x8592a0,fogN:60,fogF:300,hemi:0.46,sun:0.25,rain:1,storm:1,grip:0.86,lights:1,discA:0},
 night:{top:0x0a1230,hor:0x26345e,fogN:60,fogF:330,hemi:0.32,hemiS:0x8fa6ff,hemiG:0x2a2a3a,sun:0.22,sunC:0xb8c8ff,sunD:[40,70,-30],night:1,lights:1,disc:0xf0f2ff,discA:0.9},
 nightfog:{top:0x0f1838,hor:0x3a4668,fogN:12,fogF:95,hemi:0.34,hemiS:0x8fa6ff,hemiG:0x2a2a3a,sun:0.2,sunC:0xb8c8ff,night:1,lights:1,discA:0},
 moon:{top:0x101a44,hor:0x3a4a7a,fogN:80,fogF:560,hemi:0.4,hemiS:0x9fb2ff,hemiG:0x3a3a4a,sun:0.32,sunC:0xc8d4ff,sunD:[-30,60,60],night:1,lights:1,disc:0xf4f4ff,discA:1},
 fog:{top:0xb7c3c6,hor:0xd3dadb,fogN:6,fogF:80,hemi:0.64,sun:0.35,lights:1,discA:0},
 dawn:{top:0x9ec4dd,hor:0xf4d3b0,fogN:60,fogF:380,hemi:0.6,sun:0.6,sunC:0xffe0b8,sunD:[-90,25,-20],disc:0xffe0b8},
 cloud:{top:0xc9d1d4,hor:0xdfe4e5,fogN:8,fogF:70,hemi:0.64,sun:0.35,lights:1,grip:0.95,discA:0},
 summit:{top:0x4f8fd6,hor:0xf3c98a,fogN:240,fogF:1300,hemi:0.62,sun:0.9,sunC:0xffe0a8,sunD:[-80,30,40],disc:0xffe3a0},
 snow:{top:0xa9bccb,hor:0xdde5ea,fogN:50,fogF:330,hemi:0.64,sun:0.5,snow:1,lights:1,discA:0},
 dusk:{top:0x34447a,hor:0xf08a5d,fogN:120,fogF:520,hemi:0.44,hemiG:0x5a4050,sun:0.55,sunC:0xff9a60,sunD:[-90,12,10],lights:1,disc:0xffa060},
 desert:{top:0x4fb0e6,hor:0xf3dcae,fogN:220,fogF:900,hemi:0.64,sun:0.95,sunC:0xfff3dc,sunD:[-40,90,30]},
 dust:{top:0xc4925a,hor:0xd9a66a,fogN:20,fogF:170,hemi:0.62,hemiS:0xffe2b8,sun:0.4,sunC:0xffc98a,dust:1,lights:1,discA:0},
 stadium:{top:0x070b1e,hor:0x1d2650,fogN:300,fogF:1400,hemi:0.9,hemiS:0xfff6e0,hemiG:0x4a4030,sun:0.6,sunC:0xfff2d8,sunD:[30,80,-20],night:1,lights:1,discA:0}};
const wxOf=k=>Object.assign({},WB,WX[k]||{});
const W=wxOf('clear');const CA=new THREE.Color(),CB=new THREE.Color();
const mixC=(a,b,t)=>CA.setHex(a).lerp(CB.setHex(b),t).getHex();
function weatherAt(p){let cur=wxOf(L.wx0||'clear');for(const k of RD.wx){if(p<k.s)break;const nx=wxOf(k.wx),t=sm(clamp((p-k.s)/(k.blend||200),0,1));cur=blendWx(cur,nx,t)}return cur}
function blendWx(a,b,t){const o={};for(const k in WB){const x=a[k],y=b[k];if(k==='sunD')o[k]=x.map((v,i)=>lerp(v,y[i],t));else if(/^(top|hor|hemiS|hemiG|sunC|disc)$/.test(k))o[k]=mixC(x,y,t);else o[k]=lerp(x,y,t)}return o}
let lastSky='',flashT=0;
function applyWx(w,dt){Object.assign(W,w);
 const fl=flashT>0?flashT/0.18:0;if(flashT>0)flashT-=dt;
 skyTop.setHex(w.top);skyHor.setHex(w.hor);const key=w.top+'|'+w.hor;if(key!==lastSky){paintSky();lastSky=key}
 scene.background.setHex(w.hor);scene.fog.color.setHex(w.hor);scene.fog.near=w.fogN;scene.fog.far=w.fogF;
 hemi.color.setHex(w.hemiS);hemi.groundColor.setHex(w.hemiG);hemi.intensity=w.hemi+fl*1.4;
 sun.color.setHex(w.sunC);sun.intensity=w.sun;
 STARS.material.opacity=clamp(w.night,0,1)*(1-clamp((w.fogF<200?1:0),0,1)*0.8);STARS.visible=w.night>0.05;
 DISC.material.color.setHex(w.disc);DISC.visible=w.discA>0.3&&w.fogF>200;
 $('#flash').style.opacity=fl*0.55}

/* ---------- the road: a path sampled every metre ---------- */
let RD=null;
function featY(f,u){switch(f.f){
 case'crest':if(u>-f.up&&u<=0)return f.h*Math.pow((u+f.up)/f.up,1.6);if(u>0&&u<f.dn)return f.h*Math.pow(1-u/f.dn,2);return 0;
 case'kick':return u>-f.len&&u<0?f.h*Math.pow((u+f.len)/f.len,1.6):0;
 case'guard':return u>-6&&u<0?1.1*Math.pow((u+6)/6,1.6):0;
 case'creek':return -f.depth*Math.exp(-((u/f.w)**2));
 case'leap':{if(u>-f.kl&&u<0)return f.h*Math.pow((u+f.kl)/f.kl,1.6);if(u<f.gap)return 0;const v=Math.min(1,(u-f.gap)/f.ll);return -f.drop-f.d2*(1-(1-v)*(1-v))}
 case'drop':{if(u<=0)return 0;const v=Math.min(1,u/f.len);return -f.h*(1-(1-v)*(1-v))}
 case'ramp':{if(u<0)return 0;if(u<=f.up)return f.h*Math.pow(u/f.up,1.6);const a=f.up+f.gap;if(u<a)return 0;if(u<a+f.dn)return f.hl*Math.pow(1-(u-a)/f.dn,1.4);return 0}
 case'table':{if(u<0)return 0;if(u<f.up)return f.h*Math.pow(u/f.up,1.6);if(u<f.up+f.top)return f.h;const v=(u-f.up-f.top)/f.dn;return v<1?f.h*Math.pow(1-v,2):0}
 case'whoops':return u<0||u>f.len?0:f.h*(0.5-0.5*Math.cos(2*Math.PI*f.n*u/f.len))}return 0}
function buildRoad(){
 const loop=!!L.loop,segs=[],marks=[];let s=0;
 for(const e of L.route){if(Array.isArray(e)){segs.push([s,e[0],e[1]*DEG]);s+=e[0]}else marks.push(Object.assign({},e,{s:s+(e.o||0)}))}
 const len=s,PRE=loop?0:180,POST=loop?0:380,N=Math.round(len)+PRE+POST+1,n=Math.round(len);
 const X=new Float32Array(N),Z=new Float32Array(N),TH=new Float32Array(N),K=new Float32Array(N),Y=new Float32Array(N),GP=new Uint8Array(N),ST=new Uint8Array(N);
 let si=0;for(let i=0;i<N;i++){const sv=i-PRE;let k=0;if(sv>=0&&sv<len){while(si<segs.length-1&&sv>=segs[si][0]+segs[si][1])si++;const[s0,l,t]=segs[si],u=(sv-s0)/l;k=t/l*(1-Math.cos(2*Math.PI*u))}K[i]=k}
 for(let i=PRE;i<N-1;i++){const km=(K[i]+K[i+1])/2;TH[i+1]=TH[i]+km;const tm=TH[i]+km/2;X[i+1]=X[i]+Math.sin(tm);Z[i+1]=Z[i]+Math.cos(tm)}
 for(let i=PRE-1;i>=0;i--){X[i]=0;Z[i]=Z[i+1]-1}
 if(loop){const ex=X[n]-X[0],ez=Z[n]-Z[0];for(let i=0;i<N;i++){X[i]-=ex*i/n;Z[i]-=ez*i/n}}
 // height: grade, rolling hills, then the features
 const gmk=marks.filter(m=>m.g!=null).sort((a,b)=>a.s-b.s);
 const grade=sv=>{let g=0;for(const m of gmk){if(sv<m.s)break;g+=(m.g-g)*sm(clamp((sv-m.s)/60,0,1))}return g/100};
 for(let i=PRE;i<N-1;i++)Y[i+1]=Y[i]+grade(i-PRE+0.5);
 const F=marks.filter(m=>m.f);
 for(let i=0;i<N;i++){const sv=i-PRE;let h=0;if(!loop)for(const[a,l,p]of(L.roll||[]))h+=a*(Math.sin(sv/l+p)-Math.sin(p))*sm(clamp((sv-20)/90,0,1));
  for(const f of F){const v=featY(f,sv-f.s);h+=v;if(L.stadium&&(f.f==='ramp'||f.f==='table')&&v>0.05)ST[i]=1}Y[i]+=h}
 const gaps=[];
 for(const f of F){if(f.f==='gap'){const a=f.s-f.w,b=f.s+f.w,lip=Y[Math.round(a)+PRE-1];gaps.push({a,b,kind:1,lip,fl:lip-f.depth,after:b+12,water:lip-4.6})}
  if(f.f==='leap'){const a=f.s,b=f.s+f.gap,lip=Y[Math.round(a)+PRE-1];gaps.push({a,b,kind:2,lip,fl:lip-75,after:b+f.ll*0.35,water:null})}}
 for(const g of gaps)for(let i=Math.ceil(g.a)+PRE;i<=Math.floor(g.b)+PRE;i++){GP[i]=g.kind;Y[i]=g.fl}
 // curvature look-ahead for rival speeds
 const KA=new Float32Array(N);for(let i=0;i<N;i++){let m=0;for(let j=5;j<=55;j+=2){const q=loop?(i+j)%n:Math.min(N-1,i+j);m=Math.max(m,Math.abs(K[q]))}KA[i]=m}
 let ymin=1e9,ymax=-1e9;for(let i=PRE;i<=PRE+n;i++){if(GP[i])continue;ymin=Math.min(ymin,Y[i]);ymax=Math.max(ymax,Y[i])}
 RD={loop,len,n,PRE,N,X,Z,TH,K,KA,Y,GP,ST,gaps,ymin,ymax,
  creeks:F.filter(f=>f.f==='creek'),mud:marks.filter(m=>m.mud).map(m=>[m.s,m.mud]),
  cb:marks.filter(m=>m.cb),wx:marks.filter(m=>m.wx).sort((a,b)=>a.s-b.s),haz:marks.filter(m=>m.hz),deco:marks.filter(m=>m.deco),arch:marks.filter(m=>m.arch),
  guards:F.filter(f=>f.f==='guard').map(f=>f.s),segs};
 buildGrid()}
const wrapI=i=>RD.loop?((i%RD.n)+RD.n)%RD.n:clamp(i,0,RD.N-1);
function smp(s){const u=s+RD.PRE;let i=Math.floor(u),t=u-i;if(RD.loop){i=wrapI(i)}else if(i<0){i=0;t=0}else if(i>=RD.N-1){i=RD.N-2;t=1}
 const j=RD.loop?wrapI(i+1):i+1,{X,Z,Y,TH}=RD;let dh=TH[j]-TH[i];if(RD.loop&&j===0)dh=0;return{x:X[i]+(X[j]-X[i])*t,z:Z[i]+(Z[j]-Z[i])*t,y:Y[i]+(Y[j]-Y[i])*t,h:TH[i]+dh*t,i}}
function at(s,off){const p=smp(s);return[p.x+Math.cos(p.h)*off,p.z-Math.sin(p.h)*off,p]}
const rY=s=>smp(s).y;
const sIdx=s=>wrapI(Math.round(s+RD.PRE));
function proj(x,z,hint){const{X,Z,TH}=RD;let best=1e18,bi=hint|0;
 for(let k=-40;k<=40;k+=2){const i=wrapI((hint|0)+k),dx=x-X[i],dz=z-Z[i],d=dx*dx+dz*dz;if(d<best){best=d;bi=i}}
 for(let k=-2;k<=2;k++){const i=wrapI(bi+k),dx=x-X[i],dz=z-Z[i],d=dx*dx+dz*dz;if(d<best){best=d;bi=i}}
 const t=TH[bi],dx=x-X[bi],dz=z-Z[bi];return{i:bi,s:bi-RD.PRE+dx*Math.sin(t)+dz*Math.cos(t),d:dx*Math.cos(t)-dz*Math.sin(t)}}
const gapAt=s=>{for(const g of RD.gaps)if(s>g.a-0.5&&s<g.b+0.5)return g;return null};

/* ---------- terrain: a height grid stamped from the road ---------- */
let GR=null;
const noise=(x,z)=>0.55*Math.sin(x/53+z/97)+0.35*Math.sin(x/23-z/41+1)+0.4*Math.sin(z/150+x/90)+0.18*Math.sin(x/11+z/13);
function buildGrid(){const{X,Z,Y,TH,N}=RD;let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(let i=0;i<N;i++){x0=Math.min(x0,X[i]);x1=Math.max(x1,X[i]);z0=Math.min(z0,Z[i]);z1=Math.max(z1,Z[i])}
 const M=L.loop?170:300,C=2,gx=x0-M,gz=z0-M,GW=Math.ceil((x1-x0+2*M)/C)+1,GH=Math.ceil((z1-z0+2*M)/C)+1,NN=GW*GH;
 const nd=new Float32Array(NN).fill(1e9),ni=new Int32Array(NN).fill(-1),hY=new Float32Array(NN);const rc=22;
 for(let i=0;i<N;i++){const px=X[i],pz=Z[i],cx=Math.round((px-gx)/C),cz=Math.round((pz-gz)/C);
  for(let a=Math.max(0,cz-rc);a<=Math.min(GH-1,cz+rc);a++){const dz=gz+a*C-pz,dz2=dz*dz,row=a*GW;for(let b=Math.max(0,cx-rc);b<=Math.min(GW-1,cx+rc);b++){const dx=gx+b*C-px,d2=dx*dx+dz2,k=row+b;if(d2<nd[k]){nd[k]=d2;ni[k]=i}}}}
 const CC=16,CW=Math.ceil(GW*C/CC)+1,CHh=Math.ceil(GH*C/CC)+1,cnd=new Float32Array(CW*CHh).fill(1e12),cy=new Float32Array(CW*CHh),rcc=34;
 for(let i=0;i<N;i+=3){const px=X[i],pz=Z[i],cx=Math.round((px-gx)/CC),cz=Math.round((pz-gz)/CC);
  for(let a=Math.max(0,cz-rcc);a<=Math.min(CHh-1,cz+rcc);a++){const dz=gz+a*CC-pz;for(let b=Math.max(0,cx-rcc);b<=Math.min(CW-1,cx+rcc);b++){const dx=gx+b*CC-px,d2=dx*dx+dz*dz,k=a*CW+b;if(d2<cnd[k]){cnd[k]=d2;cy[k]=Y[i]}}}}
 const kind=L.kind,amp=L.land||0;
 for(let a=0;a<GH;a++)for(let b=0;b<GW;b++){const k=a*GW+b,wx=gx+b*C,wz=gz+a*C;let base,dist;
  if(ni[k]>=0){base=Y[ni[k]];dist=Math.sqrt(nd[k])}else{const ca=clamp(Math.round(a*C/CC),0,CHh-1),cb=clamp(Math.round(b*C/CC),0,CW-1),q=ca*CW+cb;base=cy[q];dist=Math.sqrt(cnd[q])}
  const t=sm(clamp((dist-RW-2)/30,0,1));let h=base+noise(wx,wz)*amp*t;
  if(kind==='pine'||kind==='mountain'||kind==='snow')h+=t*Math.min(dist-RW,160)*0.06;
  if(kind==='desert'&&dist>40){const q=noise(wx*0.6,wz*0.6);if(q>0.35)h+=Math.min(30,(q-0.35)*90)*sm(clamp((dist-40)/60,0,1))}
  if(kind==='stadium')h=base*(1-t)+0*t;
  hY[k]=h}
 // soften the steps between switchback legs away from the road
 if(kind==='mountain'||kind==='pine'||kind==='snow'){const tmp=hY.slice();for(let a=1;a<GH-1;a++)for(let b=1;b<GW-1;b++){const k=a*GW+b;if(nd[k]<(RW+8)**2)continue;tmp[k]=(hY[k]*4+hY[k-1]+hY[k+1]+hY[k-GW]+hY[k+GW])/8}hY.set(tmp)}
 GR={gx,gz,C,GW,GH,hY,nd,ni}}
function H(x,z){const{gx,gz,C,GW,GH,hY}=GR;let u=(x-gx)/C,v=(z-gz)/C;u=clamp(u,0,GW-1.001);v=clamp(v,0,GH-1.001);const b=Math.floor(u),a=Math.floor(v),fu=u-b,fv=v-a,k=a*GW+b;
 return(hY[k]*(1-fu)+hY[k+1]*fu)*(1-fv)+(hY[k+GW]*(1-fu)+hY[k+GW+1]*fu)*fv}
function nearRoad(x,z){const{gx,gz,C,GW,GH,nd,ni}=GR;const b=clamp(Math.round((x-gx)/C),0,GW-1),a=clamp(Math.round((z-gz)/C),0,GH-1),k=a*GW+b;return ni[k]<0?[1e9,-1]:[Math.sqrt(nd[k]),ni[k]]}
function zoneAt(s,d){if(Math.abs(d)>RW+1)return null;for(const c of RD.creeks)if(Math.abs(s-c.s)<c.w*0.9)return'ford';for(const[a,n]of RD.mud)if(s>a&&s<a+n)return'mud';return null}
const creekAt=s=>RD.creeks.find(c=>Math.abs(s-c.s)<c.w*0.9);

/* ---------- world building ---------- */
let world=null,HZ=[],SPIN=[],FERRIS=[];
const D=new THREE.Object3D();D.rotation.order='YXZ';
function inst(geo,c,n,ol){const m=new THREE.InstancedMesh(geo,typeof c==='number'?toon(c):c,Math.max(1,n));m.frustumCulled=false;world.add(m);let o=null;if(ol){o=new THREE.InstancedMesh(geo,INK,Math.max(1,n));o.frustumCulled=false;world.add(o)}return{m,o,i:0,n}}
function put(I,x,y,z,ry,s,os,rx2){if(I.i>=I.n)return;D.position.set(x,y,z);D.rotation.set(rx2||0,ry||0,0);s=s||[1,1,1];D.scale.set(s[0],s[1],s[2]);D.updateMatrix();I.m.setMatrixAt(I.i,D.matrix);if(I.o){const q=Array.isArray(os)?os:[os||1.1,os||1.1,os||1.1];D.scale.set(s[0]*q[0],s[1]*q[1],s[2]*q[2]);D.updateMatrix();I.o.setMatrixAt(I.i,D.matrix)}I.i++}
const fin=(...a)=>a.forEach(I=>{I.m.count=I.i;if(I.o)I.o.count=I.i});
function ribbon(hw,dy,c,off,s0,s1,step,only){off=off||0;step=step||2;const{X,Z,Y,TH,GP,ST,PRE}=RD;const P=[],I=[];let prev=-1,v=0;
 const i0=RD.loop?0:Math.max(0,Math.round(s0+PRE)),i1=RD.loop?RD.n:Math.min(RD.N-1,Math.round(s1+PRE));
 for(let i=i0;i<=i1;i+=step){const j=RD.loop?i%RD.n:i;const skip=GP[j]||(only&&!ST[j]);if(skip){prev=-1;continue}
  const nx=Math.cos(TH[j]),nz=-Math.sin(TH[j]),x=X[j]+nx*off,z=Z[j]+nz*off,y=Y[j]+dy;P.push(x-nx*hw,y,z-nz*hw,x+nx*hw,y,z+nz*hw);
  if(prev>=0){const a=prev;I.push(a,v,a+1,a+1,v,v+1)}prev=v;v+=2}
 if(!I.length)return null;const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setIndex(I);g.computeVertexNormals();const m=new THREE.Mesh(g,typeof c==='number'?toon(c):c);world.add(m);return m}
function wall(off,h,c){const{X,Z,Y,TH}=RD;const P=[],I=[];let v=0;for(let i=0;i<=RD.n;i+=2){const j=i%RD.n,nx=Math.cos(TH[j]),nz=-Math.sin(TH[j]),x=X[j]+nx*off,z=Z[j]+nz*off,y=Y[j];P.push(x,y-0.5,z,x,y+h,z);if(v){I.push(v-2,v,v-1,v-1,v,v+1)}v+=2}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setIndex(I);g.computeVertexNormals();const mt=new THREE.MeshToonMaterial({color:c,gradientMap:gm,side:THREE.DoubleSide});world.add(new THREE.Mesh(g,mt));
 const top=ribbon(0.18,h+0.02,0x16130f,off,0,RD.len,2);return top}
function textTex(txt,w,h,bg,fg,stripes){const c=document.createElement('canvas');c.width=w;c.height=h;const t=new THREE.CanvasTexture(c);const draw=()=>{const g=c.getContext('2d');g.fillStyle=bg;g.fillRect(0,0,w,h);if(stripes)for(let i=0;i<w/16;i++){g.fillStyle=i%2?'#fff':'#16130f';g.fillRect(i*16,0,16,12);g.fillStyle=i%2?'#16130f':'#fff';g.fillRect(i*16,h-12,16,12)}g.fillStyle=fg;let fs=h*0.62;g.font=`${fs}px Bangers, Impact, sans-serif`;while(g.measureText(txt).width>w*0.92&&fs>10){fs-=2;g.font=`${fs}px Bangers, Impact, sans-serif`}g.textAlign='center';g.textBaseline='middle';g.fillText(txt,w/2,h/2+2);t.needsUpdate=true};draw();if(document.fonts)document.fonts.load('60px Bangers').then(draw).catch(()=>{});return t}
function arch(s,txt){const g=new THREE.Group(),hw=RW+1.6;for(const x of[-hw,hw])box(g,0.6,9,0.6,0xe2432b,x,3.5,0);const bm=new THREE.MeshBasicMaterial({map:textTex(txt,512,96,'#16130f','#f2b632',1)}),geo=new THREE.BoxGeometry(hw*2+0.6,1.9,0.35),rm=toon(0xe2432b),m=new THREE.Mesh(geo,[rm,rm,rm,rm,bm,bm]);m.position.y=7.2;const o=new THREE.Mesh(geo,INK);o.scale.set(1.01,1.08,1.4);m.add(o);g.add(m);const p=smp(s);g.position.set(p.x,p.y,p.z);g.rotation.y=p.h;world.add(g)}
function plant(g,s,off,dy){const[x,z,p]=at(s,off);g.position.set(x,H(x,z)+(dy||0),z);return p}
function waterMat(){return new THREE.MeshToonMaterial({color:L.col.water||0x4fb6c9,gradientMap:gm,transparent:true,opacity:0.86})}
function ground(){const{gx,gz,C,GW,GH,hY,nd,ni}=GR,step=2,CS=64;const col=L.col,C3=new THREE.Color();
 const vy=(a,b)=>{const k=a*GW+b;let y=hY[k];if(ni[k]>=0&&nd[k]<(RW+1.6)**2&&!RD.GP[ni[k]])y-=0.45;return y};
 for(let a0=0;a0<GH-1;a0+=CS*step)for(let b0=0;b0<GW-1;b0+=CS*step){const na=Math.min(CS,Math.floor((GH-1-a0)/step)),nb=Math.min(CS,Math.floor((GW-1-b0)/step));if(na<1||nb<1)continue;
  const P=new Float32Array((na+1)*(nb+1)*3),I=[];let v=0;for(let i=0;i<=na;i++)for(let j=0;j<=nb;j++){const a=a0+i*step,b=b0+j*step;P[v++]=gx+b*C;P[v++]=vy(a,b);P[v++]=gz+a*C}
  for(let i=0;i<na;i++)for(let j=0;j<nb;j++){const q=i*(nb+1)+j;I.push(q,q+nb+1,q+1,q+1,q+nb+1,q+nb+2)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setIndex(I);g.computeVertexNormals();
  const nm=g.attributes.normal,cols=new Float32Array(P.length);
  for(let q=0;q<P.length/3;q++){const x=P[q*3],y=P[q*3+1],z=P[q*3+2],[d,ri]=nearRoad(x,z);let c=col.grass;
   if(L.stadium)c=d<RW+3.5?col.verge:0x3a3530;else if(ri>=0&&RD.GP[ri]===2)c=col.rock;else if(d<RW+3.5)c=col.verge;else if(col.fields&&d>26){const cx=Math.floor((x+4000)/78),cz=Math.floor((z+4000)/96),k=Math.abs(Math.floor(hash(cx,cz,3)*1000))%col.fields.length;c=col.fields[k]}
   else if(col.sand&&d>14)c=hash(Math.floor(x/30),Math.floor(z/30),5)>0.2?col.rock:col.sand;
   if(nm.getY(q)<0.86)c=col.rock;if(L.snowline!=null&&y>L.snowline+hash(x,z,7)*30&&d>RW+2)c=col.snow||0xf2f4f6;
   C3.setHex(c).multiplyScalar(0.95+hash(x,z,1)*0.08);cols[q*3]=C3.r;cols[q*3+1]=C3.g;cols[q*3+2]=C3.b}
  g.setAttribute('color',new THREE.BufferAttribute(cols,3));world.add(new THREE.Mesh(g,new THREE.MeshToonMaterial({vertexColors:true,gradientMap:gm})))}}
function buildWorld(){
 if(world){scene.remove(world);world.traverse(o=>{if(o.geometry)o.geometry.dispose()})}
 world=new THREE.Group();scene.add(world);HZ=[];SPIN=[];FERRIS=[];seed=L.id.length*977+13;
 buildRoad();ground();
 const col=L.col,lenE=RD.loop?RD.len:RD.len+260,s0=RD.loop?0:-150;
 ribbon(RW+2.4,0.03,col.verge,0,s0,lenE);ribbon(RW,0.06,col.road,0,s0,lenE);
 for(const o of[-4.3,-2.5,2.5,4.3])ribbon(0.32,0.08,col.rut,o,s0,lenE);
 for(const[a,n]of RD.mud)ribbon(RW-0.3,0.1,col.mud||0x5b3f26,0,a,a+n,1);
 for(const g2 of RD.guards){ribbon(RW,0.12,0x3b3836,0,g2-1.6,g2,1);for(let k=-6;k<=6;k+=1.2)ribbon(0.12,0.16,0xd5dade,k,g2-1.6,g2,1)}
 if(L.stadium){ribbon(RW,0.1,0x9aa3ab,0,0,RD.len,1,1);for(const o of[-3,0,3])ribbon(0.25,0.12,0x6b7680,o,0,RD.len,1,1);wall(RW+1.3,1.3,0xd9d4ca);wall(-RW-1.3,1.3,0xd9d4ca);stadium()}
 // water: fords, the bridge gap, canyon rivers
 for(const c of RD.creeks){const p=smp(c.s),m=new THREE.Mesh(new THREE.PlaneGeometry(160,c.w*3.4),waterMat());m.rotation.order='YXZ';m.rotation.set(-Math.PI/2,p.h,0);m.position.set(p.x,p.y+0.45,p.z);world.add(m)}
 for(const g of RD.gaps){const p=smp((g.a+g.b)/2),m=new THREE.Mesh(new THREE.PlaneGeometry(g.kind===1?300:420,g.b-g.a+(g.kind===1?4:10)),g.kind===1?waterMat():toon(0x4fb6c9));m.rotation.order='YXZ';m.rotation.set(-Math.PI/2,p.h,0);m.position.set(p.x,g.kind===1?g.water:g.fl+1.2,p.z);world.add(m);
  if(g.kind===1){ribbon(RW-1.2,0.14,0x8a6238,0,g.a-14,g.a-0.6,1);ribbon(RW-1.2,0.14,0x8a6238,0,g.b+0.6,g.b+10,1);
   for(const e of[-1,1])for(const sd of[-1,1]){const s=e<0?g.a-0.3:g.b+0.3,[x,z]=at(s,sd*(RW-0.8)),q=cyl(world,0.35,7,0x6b4a2c,x,rY(s-e*1.5)-3,z,1,8);q.rotation.z=e*0.08}}}
 // fences
 if(L.fence){const post=inst(new THREE.BoxGeometry(0.22,1.3,0.22),0x8a6238,1400,1),rail=inst(new THREE.BoxGeometry(0.09,0.13,6),0xb98d5c,2800,1),gaps=RD.haz.map(h=>h.s);
  for(let s=-40;s<RD.len+60;s+=6){if(gaps.some(c=>Math.abs(s-c)<16)||gapAt(s)||creekAt(s))continue;for(const sd of[-1,1]){const[x,z]=at(s,sd*12);if(nearRoad(x,z)[0]<11)continue;put(post,x,H(x,z)+0.55,z,0,0,[1.45,1.07,1.45]);
   const[x2,z2,p2]=at(s+3,sd*12),[x3,z3]=at(s+6,sd*12),pt=-Math.atan2(H(x3,z3)-H(x,z),6);for(const hh of[0.55,1.0])put(rail,x2,H(x2,z2)+hh,z2,p2.h,0,[2,1.7,1.01],pt)}}fin(post,rail)}
 // reflector posts (fog)
 if(L.posts){const pm=inst(new THREE.BoxGeometry(0.16,1.1,0.16),0xf4f1e8,900,1),rf=inst(new THREE.BoxGeometry(0.2,0.22,0.06),new THREE.MeshBasicMaterial({color:0xffb21e,fog:false}),900,0);
  for(let s=0;s<RD.len+100;s+=18)for(const sd of[-1,1]){const[x,z,p]=at(s,sd*(RW+1.4));if(nearRoad(x,z)[0]<RW)continue;const y=H(x,z);put(pm,x,y+0.55,z,p.h,0,[1.4,1.08,1.4]);put(rf,x,y+0.92,z,p.h)}fin(pm,rf)}
 // trees
 const tr=L.trees||{n:0};if(tr.n){const trunk=inst(new THREE.CylinderGeometry(0.28,0.4,2.4,6),0x7a5230,tr.n,0),leaf=inst(new THREE.IcosahedronGeometry(2.3,0),tr.col,tr.n,1),cone=inst(new THREE.ConeGeometry(1.7,5.6,7),L.snow?0x3a6f42:0x3a7438,tr.n,1),cap=inst(new THREE.ConeGeometry(1.25,2.2,7),0xf2f4f6,L.snow?tr.n:1,0);
  let k=0,tries=0;while(k<tr.n&&tries++<tr.n*4){const s=-90+rnd()*(RD.len+260),sd=rnd()<.5?-1:1,off=15+rnd()*rnd()*170,[x,z]=at(s,sd*off),sc=0.8+rnd()*0.9;if(nearRoad(x,z)[0]<RW+5||((gapAt(s)||creekAt(s))&&off<70))continue;const y=H(x,z);if(L.treeline!=null&&y>L.treeline+hash(x,z,2)*40)continue;k++;
   put(trunk,x,y+1.1*sc,z,0,[sc,sc,sc]);if(rnd()>tr.cone)put(leaf,x,y+3.8*sc,z,rnd()*3,[sc,sc*0.9,sc],1.1);else{put(cone,x,y+4.5*sc,z,0,[sc,sc*1.15,sc],1.09);if(L.snow)put(cap,x,y+6.2*sc,z,0,[sc,sc,sc])}}
  fin(trunk,leaf,cone,cap)}
 // cactus
 if(L.cactus){const cb=inst(new THREE.CylinderGeometry(0.42,0.5,4.6,8),0x4f8a3a,L.cactus,1),ca=inst(new THREE.CylinderGeometry(0.3,0.3,1.8,8),0x4f8a3a,L.cactus*2,1);
  for(let k=0;k<L.cactus;k++){const s=-60+rnd()*(RD.len+200),sd=rnd()<.5?-1:1,off=13+rnd()*rnd()*150,[x,z]=at(s,sd*off);if(nearRoad(x,z)[0]<RW+4||gapAt(s))continue;const y=H(x,z),sc=0.7+rnd()*0.7;put(cb,x,y+2.2*sc,z,0,[sc,sc,sc]);for(const e of[-1,1])if(rnd()<0.7)put(ca,x+e*0.8*sc,y+(2.4+rnd())*sc,z,0,[sc,sc,sc])}fin(cb,ca)}
 // distant hills and clouds
 if(!L.stadium)for(let k=0;k<16;k++){const s=-200+k*(RD.len+400)/16,sd=k%2?-1:1,[x,z,p]=at(s,sd*(320+rnd()*200)),r=90+rnd()*90,hc=L.kind==='desert'?[0xc98a5a,0xb8734a,0xd9a06a][k%3]:L.kind==='snow'?[0xe9eef2,0xdfe6ec,0xf2f4f6][k%3]:[0x7fa64a,0x93b552,0x6c9442][k%3];const h=ball(world,r,hc,x,p.y+(L.land||0)*0.4-10,z,1,2);h.scale.y=L.kind==='mountain'||L.kind==='pine'?0.7:0.4}
 const CMt=new THREE.MeshToonMaterial({color:0xffffff,gradientMap:gm,fog:false}),CI=new THREE.MeshBasicMaterial({color:0x16130f,side:THREE.BackSide,fog:false});
 if(!L.stadium)for(let k=0;k<18;k++){const g3=new THREE.Group(),n=3+(k%3);for(let j=0;j<n;j++){const r=7+rnd()*6,geo=new THREE.IcosahedronGeometry(r,1),m=new THREE.Mesh(geo,CMt);m.position.set(j*9-n*4,rnd()*4,rnd()*6);const o=new THREE.Mesh(geo,CI);o.scale.setScalar(1.05);m.add(o);g3.add(m)}g3.scale.y=0.6;const[x,z,p]=at(-150+k*(RD.len+300)/18,(k%2?-1:1)*(90+rnd()*300));g3.position.set(x,Math.max(RD.ymax,p.y)+95+rnd()*45,z);world.add(g3)}
 // a sea of clouds below the summit
 if(L.cloudY){const cs=inst(new THREE.IcosahedronGeometry(9,1),new THREE.MeshToonMaterial({color:0xffffff,gradientMap:gm}),420,0);const{gx,gz,GW,GH,C}=GR;
  for(let k=0;k<420;k++){const x=gx+rnd()*GW*C,z=gz+rnd()*GH*C;if(nearRoad(x,z)[0]<26)continue;const s2=1+rnd()*1.6;put(cs,x,L.cloudY+rnd()*6,z,rnd()*3,[s2*1.6,s2*0.55,s2*1.6])}fin(cs)}
 // farm buildings and scenery
 for(let k=0;k<(L.barns||0);k++)barn((k+0.6)*RD.len/((L.barns||1)+0.3),k%2?1:-1);
 for(let k=0;k<(L.mills||0);k++)mill((k+0.35)*RD.len/L.mills,k%2?-1:1);
 for(const d of RD.deco)DECO[d.deco]&&DECO[d.deco](d);
 if(!L.stadium){arch(0,'START');arch(RD.len,L.finish||'FINISH')}else arch(0,L.finish||'FINISH');
 for(const a of RD.arch)arch(a.s,a.arch);
 for(const h of RD.haz)HMAKE[h.hz]&&HMAKE[h.hz](h);
 avalancheBuild()}
function barn(s,sd){const g=new THREE.Group();box(g,9,8,12,0xb8322a,0,2,0);const tri=box(g,6.36,6.36,11.9,0xb8322a,0,6,0);tri.rotation.z=Math.PI/4;for(const e of[-1,1]){const r=box(g,6.9,0.35,12.8,0x3b3330,e*2.3,8.4,0);r.rotation.z=-e*Math.PI/4}
 box(g,4.2,4.6,0.1,0xf3efe6,0,2.3,6.03,0);box(g,3.5,3.9,0.12,0xb8322a,0,2.0,6.06,0);box(g,1.6,1.6,0.12,0xf3efe6,0,7.4,6.04,0);
 const[x,z,p]=at(s,sd*34);if(nearRoad(x,z)[0]<20)return;g.position.set(x,H(x,z)-0.5,z);g.rotation.y=p.h+sd*Math.PI/2+0.3;world.add(g);const si=new THREE.Group();cyl(si,2.2,15,0xd8d4cc,0,5.5,0);ball(si,2.2,0x9aa6ad,0,13,0,1,2);const[x2,z2]=at(s+11,sd*36);si.position.set(x2,H(x2,z2)-0.5,z2);world.add(si)}
function mill(s,sd){const g=new THREE.Group();cyl(g,0.3,15,0x9aa0a6,0,5.5,0,1,6);const hub=new THREE.Group();hub.position.set(0,13,0.6);g.add(hub);for(let k=0;k<8;k++){const q=new THREE.Group();q.rotation.z=k*Math.PI/4;box(q,0.5,2.8,0.08,0xe9e4da,0,1.7,0);hub.add(q)}box(g,0.2,1.2,2.4,0xe2432b,0,13,-1.4);
 const[x,z,p]=at(s,sd*28);if(nearRoad(x,z)[0]<16)return;g.position.set(x,H(x,z),z);g.rotation.y=p.h+Math.PI;world.add(g);SPIN.push(hub)}
const DECO={
 ferris(m){const g=new THREE.Group(),wh=new THREE.Group();for(const x of[-2,2]){const a=box(g,0.5,16,0.5,0x9aa0a6,x,7,2.2);a.rotation.x=0.18;const b=box(g,0.5,16,0.5,0x9aa0a6,x,7,-2.2);b.rotation.x=-0.18}wh.position.y=15;g.add(wh);
  for(let k=0;k<12;k++){const q=new THREE.Group();q.rotation.z=k*Math.PI/6;box(q,0.25,11,0.25,0xe2432b,0,5.5,0,0);const c=box(q,1.6,1.4,1.4,[0xf2b632,0x2a9aa0,0xe2432b,0xf4f1e8][k%4],0,11,0);q.userData.c=c;wh.add(q)}
  plant(g,m.s,(m.a||1)*42);g.rotation.y=smp(m.s).h+Math.PI/2;world.add(g);FERRIS.push(wh)},
 tower(m){const g=new THREE.Group();for(const x of[-2,2])for(const z of[-2,2]){const l=box(g,0.3,16,0.3,0x8a6238,x*0.8,8,z*0.8);l.rotation.z=-x*0.04;l.rotation.x=z*0.04}box(g,5,3,5,0xb8322a,0,17.5,0);box(g,6,0.4,6,0x3b3330,0,19.2,0);box(g,4.6,1.2,4.7,0x22384c,0,17.8,0,0);
  plant(g,m.s,(m.a||1)*26);world.add(g)},
 sign(m){const g=new THREE.Group();box(g,0.3,4,0.3,0x8a6238,0,2,0);const geo=new THREE.BoxGeometry(5.2,1.6,0.2),bm=new THREE.MeshBasicMaterial({map:textTex(m.text||'',512,160,'#f2b632','#16130f',0)}),k=toon(0xf2b632),mm=new THREE.Mesh(geo,[k,k,k,k,bm,bm]);mm.position.y=4.4;const o=new THREE.Mesh(geo,INK);o.scale.set(1.03,1.1,1.6);mm.add(o);g.add(mm);
  const p=plant(g,m.s,(m.a||1)*(RW+4));g.rotation.y=p.h+Math.PI;world.add(g)}};
function stadium(){const{X,Z}=RD;let cx=0,cz=0;for(let i=0;i<RD.n;i++){cx+=X[i];cz+=Z[i]}cx/=RD.n;cz/=RD.n;
 const crowd=(()=>{const c=document.createElement('canvas');c.width=512;c.height=128;const g=c.getContext('2d');g.fillStyle='#2a2440';g.fillRect(0,0,512,128);const cols=['#e2432b','#f2b632','#f4f1e8','#2a9aa0','#6a3fa0','#e8742e','#c9ced3'];for(let y=6;y<128;y+=10)for(let x=3;x<512;x+=7){g.fillStyle=cols[(Math.random()*cols.length)|0];g.beginPath();g.arc(x+Math.random()*2,y+Math.random()*2,2.6,0,7);g.fill()}const t=new THREE.CanvasTexture(c);t.wrapS=THREE.RepeatWrapping;return t})();
 for(const[s0,l,t]of RD.segs){if(t!==0||l<100)continue;const mid=s0+l/2,p=smp(mid),nx=Math.cos(p.h),nz=-Math.sin(p.h),side=((p.x-cx)*nx+(p.z-cz)*nz)>0?1:-1;
  for(let r=0;r<4;r++){const off=side*(RW+7+r*3.2),x=p.x+nx*off,z=p.z+nz*off,len=l*1.1;const tx=crowd.clone();tx.needsUpdate=true;tx.repeat.set(len/40,1);const fm=new THREE.MeshToonMaterial({map:tx,gradientMap:gm}),gm2=toon(0x8a857c);
   const geo=new THREE.BoxGeometry(3.4,1.6,len),mats=side>0?[gm2,fm,gm2,gm2,gm2,gm2]:[fm,gm2,gm2,gm2,gm2,gm2],m=new THREE.Mesh(geo,mats);m.position.set(x,p.y+1.2+r*1.6,z);m.rotation.y=p.h;world.add(m)}
  for(const e of[-1,1]){const[x,z]=at(mid+e*l*0.5,side*(RW+22)),g=new THREE.Group();box(g,0.6,26,0.6,0x9aa0a6,0,13,0);const pn=box(g,4,2.4,0.5,0xfff6d8,0,26,0,1);pn.material=glow(0xfff6d8);g.position.set(x,p.y,z);g.rotation.y=p.h+(side>0?-Math.PI/2:Math.PI/2);world.add(g)}}}

/* ---------- hazards ---------- */
const lead=()=>Math.max(tk.p||0,...RIV.map(r=>r.s));
function cowMesh(g,kind){const elk=kind===1,goat=kind===2,k=elk?0x8a5a33:goat?0xf1ede4:0xf6f3ec;box(g,1.1,1.0,2.1,k,0,1.35,0);if(!elk&&!goat){box(g,1.14,0.55,0.7,0x1d1b18,0,1.5,0.3,0);box(g,1.14,0.5,0.5,0x1d1b18,0,1.3,-0.7,0)}box(g,0.62,0.62,0.78,k,0,1.75,1.35);box(g,0.52,0.3,0.2,elk?0x3b2a1c:goat?0xd9cfc0:0xf0a3a8,0,1.6,1.78,0);
 if(elk){for(const x of[-1,1]){box(g,0.1,0.9,0.1,0xe9dcc0,x*0.3,2.45,1.2,0);box(g,0.5,0.1,0.1,0xe9dcc0,x*0.5,2.75,1.2,0);box(g,0.1,0.4,0.1,0xe9dcc0,x*0.7,2.95,1.2,0)}}
 else if(goat){for(const x of[-.2,.2]){const h=box(g,0.1,0.5,0.1,0x5a4a3a,x,2.25,1.15,0);h.rotation.x=-0.5}box(g,0.12,0.3,0.12,0xd9cfc0,0,1.35,1.75,0)}else for(const x of[-.3,.3])box(g,0.12,0.25,0.12,0xf4f1e8,x,2.15,1.2,0);
 const legs=[];for(const x of[-.35,.35])for(const z of[.7,-.7])legs.push(box(g,0.22,0.85,0.22,k,x,0.42,z));if(goat)g.scale.setScalar(0.72);if(elk)g.scale.setScalar(1.25);return legs}
function mover(m,o){const g=new THREE.Group();o.body(g);world.add(g);g.rotation.order='YXZ';
 const h={g,r:o.r,txt:o.txt,cd:0,s:0,off:o.off,len:o.len||0,reset(){h.st=0;h.s=m.s+(o.start||0);h.off=o.off;h.t=0;h.up(0)},
  up(dt){if(h.st===0&&lead()>h.s-(o.trig||230))h.st=1;const stop=o.stopAt!=null?o.stopAt:RD.len-30;if(h.st===1&&h.s<stop){h.s+=o.speed*dt;h.t+=dt;if(o.spin)o.spin(dt)}if(o.swerve)h.off=o.off+Math.sin(h.t*0.8)*o.swerve;
   const p=plant(g,h.s,h.off);g.rotation.y=p.h;const[x,z]=at(h.s,h.off);g.rotation.x=Math.atan2(H(x-Math.sin(p.h)*1.5,z-Math.cos(p.h)*1.5)-H(x+Math.sin(p.h)*1.5,z+Math.cos(p.h)*1.5),3);if(o.tick)o.tick(h,dt)}};HZ.push(h);return h}
const HMAKE={
 cow(m,kind){kind=kind||0;const g=new THREE.Group(),legs=cowMesh(g,kind);world.add(g);const sd=m.a||1,sp=[2.8,4.2,3.4][kind];
  const h={g,r:kind===2?1.1:1.6,txt:['MOO!','WHOA, ELK!','BAAA!'][kind],cd:0,s:m.s,off:sd*15,
   reset(){h.st=0;h.off=sd*15;h.trig=85+rnd()*35;h.up(0)},
   up(dt){if(h.st===0&&lead()>m.s-h.trig)h.st=1;if(h.st===1){h.off-=sd*sp*dt;legs.forEach((l,i)=>l.rotation.x=Math.sin(clock*9+i*Math.PI)*0.5);if(h.off*sd<-15)h.st=2}const p=plant(g,m.s,h.off);g.rotation.y=p.h-(h.st===1?sd*Math.PI/2:-sd*0.6)}};HZ.push(h)},
 elk(m){HMAKE.cow(m,1)},goat(m){HMAKE.cow(m,2)},
 pig(m){const g=new THREE.Group();box(g,0.9,0.8,1.4,0xf0a3a8,0,0.75,0);box(g,0.6,0.55,0.4,0xf0a3a8,0,0.85,0.85);box(g,0.36,0.28,0.12,0xd97d88,0,0.8,1.1,0);const legs=[];for(const x of[-.28,.28])for(const z of[.45,-.45])legs.push(box(g,0.18,0.45,0.18,0xf0a3a8,x,0.23,z));world.add(g);
  const h={g,r:1.2,txt:'OINK!',cd:0,s:m.s,off:0,reset(){h.st=0;h.s=m.s;h.ph=rnd()*6;h.up(0)},up(dt){if(h.st===0&&lead()>m.s-70)h.st=1;if(h.st===1&&h.s<m.s+280){h.s+=7.5*dt;legs.forEach((l,i)=>l.rotation.x=Math.sin(clock*16+i*Math.PI)*0.6)}h.off=Math.sin(h.s/9+h.ph)*4;const p=plant(g,h.s,h.off);g.rotation.y=p.h-Math.cos(h.s/9+h.ph)*0.44}};HZ.push(h)},
 bale(m,kind){kind=kind||0;const g=new THREE.Group(),r=[0.95,0.55,1.4][kind];if(kind===2)ball(g,r,0xf2f4f6,0,0,0,1,1);else{const c=cyl(g,r,kind?7:1.5,kind?0x8a5a33:0xe6c25a,0,0,0,1,14);c.rotation.x=Math.PI/2;if(kind){for(const e of[-1,1]){const c2=cyl(g,r*0.8,0.06,0xd9b98a,0,0,e*3.52,0,14);c2.rotation.x=Math.PI/2}}else box(g,0.2,1.92,1.52,0xc9a23e,0,0,0,0)}world.add(g);
  const sd=m.a||1,h={g,r:[1.4,1.3,1.7][kind],len:kind===1?3.5:0,txt:['THUD!','TIMBER!','SPLOMF!'][kind],cd:0,s:m.s,off:sd*34,reset(){h.st=0;h.off=sd*34;h.up(0)},
   up(dt){if(h.st===0&&lead()>m.s-105)h.st=1;if(h.st===1){const v=-sd*(kind===1?8:kind===2?11:10);h.off+=v*dt;g.rotation.z-=v/r*dt;if(h.off*sd<-40)h.st=2}const p=plant(g,m.s,h.off,r);g.rotation.y=p.h}};HZ.push(h)},
 log(m){HMAKE.bale(m,1)},snowball(m){HMAKE.bale(m,2)},
 rock(m){const g=new THREE.Group(),q=ball(g,1.5,0x8f8a82,0,0.9,0,1,0);q.scale.set(1.2,0.85,1);q.rotation.y=rnd()*3;ball(g,0.7,0x7d7870,1.3,0.4,0.6,1,0);world.add(g);plant(g,m.s,m.off||0);HZ.push({g,r:1.7,txt:'CLONK!',cd:0,s:m.s,off:m.off||0,reset(){},up(){}})},
 cactus(m){const g=new THREE.Group();cyl(g,0.42,4.6,0x4f8a3a,0,2.3,0,1,8);for(const e of[-1,1]){cyl(g,0.3,1.6,0x4f8a3a,e*0.8,2.8,0,1,8);cyl(g,0.3,0.9,0x4f8a3a,e*0.45,2.1,0,1,8).rotation.z=Math.PI/2}world.add(g);plant(g,m.s,m.off||0);HZ.push({g,r:0.9,txt:'OUCH!',cd:0,s:m.s,off:m.off||0,reset(){},up(){}})},
 rocket(m){const g=new THREE.Group(),b=cyl(g,0.8,9,0xc9ced3,0,1.1,0,1,14);b.rotation.x=Math.PI/2;const n=add(g,new THREE.ConeGeometry(0.8,2.4,14),0xe2432b,0,1.1,5.7,[1.06,1.03,1.06]);n.rotation.x=Math.PI/2;box(g,0.12,2.4,2,0xe2432b,0,2.4,-3.8);box(g,3.2,0.12,1.2,0xc9ced3,0,0.6,-3);world.add(g);const p=plant(g,m.s,m.off||0);g.rotation.y=p.h;HZ.push({g,r:1.4,len:4,txt:'CLANG!',cd:0,s:m.s,off:m.off||0,reset(){},up(){}})},
 tractor(m){const W2=[];mover(m,{off:-3.2,speed:6.5,start:-90,r:2.2,txt:'CRUNCH!',body(g){box(g,1.5,1.1,2.6,0x3f8f3a,0,1.25,0.3);box(g,1.1,0.4,1.4,0x3f8f3a,0,1.9,0.9);box(g,0.25,1.1,0.25,0x2b2a28,0.3,2.4,1.3);box(g,1.7,0.1,1.6,0xf2c230,0,3.0,-0.7);for(const x of[-.75,.75])for(const z of[-.05,-1.35])box(g,0.08,1.2,0.08,0x2b2a28,x,2.4,z,0);
  for(const x of[-1.15,1.15]){const w=new THREE.Group();w.position.set(x,1.0,-0.7);const t=cyl(w,1.0,0.6,0x24211e,0,0,0,1,16);t.rotation.z=Math.PI/2;const hb=cyl(w,0.5,0.64,0xf2c230,0,0,0,0,10);hb.rotation.z=Math.PI/2;g.add(w);W2.push(w)}for(const x of[-.8,.8]){const t=cyl(g,0.48,0.35,0x24211e,x,0.48,1.3,1,12);t.rotation.z=Math.PI/2}},spin(dt){W2.forEach(w=>w.rotation.x+=6.5*dt)}})},
 float(m){mover(m,{off:-2.6,speed:5,start:-40,r:2.6,len:1.5,txt:'PARADE!',body(g){box(g,3.2,0.9,6,[0xe2432b,0x2a9aa0,0x6a3fa0][(m.s|0)%3],0,0.9,0);box(g,3.3,0.3,6.1,0xf4f1e8,0,1.45,0);for(let k=0;k<6;k++)ball(g,0.55,[0xf2b632,0xe2432b,0xf4f1e8][k%3],-1+(k%2)*2,1.9,-2.2+k*0.9,1,0);box(g,0.4,3.2,0.4,0x8a6238,0,2.6,1.8);box(g,2.6,1,0.12,0xf2b632,0,3.8,1.8);
  for(const x of[-1.3,1.3])for(const z of[-2,2]){const t=cyl(g,0.45,0.3,0x24211e,x,0.45,z,1,12);t.rotation.z=Math.PI/2}}})},
 haul(m){mover(m,{off:-3,speed:17,start:-40,trig:200,r:2.4,len:3.5,txt:'HONK!',body(g){box(g,2.3,1.6,2.6,0x2a5f8f,0,1.6,3.6);box(g,2.2,0.8,1.4,0x22384c,0,2.6,3.2,0);box(g,2.4,0.4,7.4,0x3b3330,0,0.9,-1.4);for(let k=0;k<3;k++){const lg=cyl(g,0.45,7,0x8a5a33,-0.6+k*0.6,1.6+(k%2)*0.6,-1.4,1,10);lg.rotation.x=Math.PI/2}
  for(const x of[-1.2,1.2])for(const z of[3.6,-0.6,-3.2]){const t=cyl(g,0.55,0.45,0x24211e,x,0.55,z,1,12);t.rotation.z=Math.PI/2}}})},
 trailer(m){mover(m,{off:0,speed:27,start:0,trig:400,swerve:3.2,r:2.4,len:3,stopAt:RD.len-70,txt:'WHAM!',body(g){box(g,2.4,2.2,7,0xc9ced3,0,1.9,0);box(g,2.42,0.4,7.02,0x6a3fa0,0,1.4,0,0);const t2=cyl(g,0.12,2,0x3b3330,0,0.9,4,0,6);t2.rotation.x=Math.PI/2;
  for(const x of[-1.2,1.2])for(const z of[-2.4,-1.2]){const t=cyl(g,0.5,0.4,0x24211e,x,0.5,z,1,12);t.rotation.z=Math.PI/2}},tick(h){h.g.rotation.z=Math.sin(h.t*2.2)*0.08}})},
 cop(m){const g=new THREE.Group();box(g,2,0.8,4.4,0xf4f1e8,0,0.95,0);box(g,2.02,0.45,1.6,0x16130f,0,0.95,0,0);box(g,1.8,0.7,2.2,0x16130f,0,1.7,-0.2);box(g,1.7,0.62,2.1,0x22384c,0,1.72,-0.2,0);
  const lr=box(g,0.6,0.22,0.3,0xe2432b,-0.35,2.15,-0.2,0),lb=box(g,0.6,0.22,0.3,0x2a6fe2,0.35,2.15,-0.2,0);for(const x of[-1,1])for(const z of[1.4,-1.4]){const t=cyl(g,0.42,0.35,0x24211e,x,0.42,z,1,12);t.rotation.z=Math.PI/2}world.add(g);
  const h={g,r:2.1,len:1.2,txt:'WEE-OO!',cd:0,s:m.s,off:-2.5,reset(){h.off=-2.5;h.up(0)},up(dt){if(mode==='drive'&&tk.p>m.s-70&&tk.p<m.s)h.off+=clamp(clamp(tk.d||0,-4.5,4.5)-h.off,-3.5*dt,3.5*dt);const f=(clock*6|0)%2;lr.material=f?glow(0xff3b2b):toon(0x7a1a14);lb.material=f?toon(0x1a2a6a):glow(0x4a8aff);const p=plant(g,m.s,h.off);g.rotation.y=p.h+0.5}};HZ.push(h)},
 chick(m){const C=[];for(let k=0;k<10;k++){const g=new THREE.Group();box(g,0.42,0.4,0.55,0xffffff,0,0.35,0);box(g,0.1,0.18,0.18,0xe2432b,0,0.63,0.18,0);box(g,0.1,0.08,0.14,0xf2b632,0,0.5,0.34,0);world.add(g);C.push({g})}
  const h={g:new THREE.Object3D(),r:0,s:m.s,off:0,said:0,reset(){h.said=0;C.forEach((c,k)=>{const[x,z]=at(m.s+(k>4?3:-3)+rnd()*2,(k%5-2)*2.4);c.x=x;c.z=z;c.y=0;c.vy=0;c.vx=0;c.vz=0;c.st=0;c.g.rotation.y=rnd()*6;c.g.position.set(c.x,H(c.x,c.z),c.z)})},
   up(dt){C.forEach(c=>{let nr=null,nd=1e9;for(const p of racers()){const d=Math.hypot(c.x-p.x,c.z-p.z);if(d<nd){nd=d;nr=p}}if(nd<24&&c.y<=0){c.st=1;c.vy=3+rnd()*3;const s=c.x>=nr.x?1:-1;c.vx=s*(5+rnd()*5);c.vz=(rnd()-.3)*6;c.g.rotation.y=Math.atan2(c.vx,c.vz);if(!h.said&&Math.hypot(c.x-tk.x,c.z-tk.z)<16){h.said=1;pop('BAWK!')}}
    if(c.st){c.vy-=18*dt;c.y=Math.max(0,c.y+c.vy*dt);c.x+=c.vx*dt;c.z+=c.vz*dt;if(c.y<=0){c.vx*=0.6;c.vz*=0.6}}c.g.position.set(c.x,H(c.x,c.z)+c.y,c.z);c.g.rotation.z=c.y>0?Math.sin(clock*30)*0.3:0})}};HZ.push(h)},
 outhouse(m){const g=new THREE.Group();box(g,1.4,2.3,1.4,0x9c6b3e,0,1.15,0);box(g,1.7,0.18,1.7,0x5a3f28,0,2.4,0);box(g,0.3,0.3,0.05,0xf2c230,0,1.9,0.72,0);world.add(g);const sd=m.a||1;
  const h={g,r:1.4,txt:'WHAM!',cd:0,s:m.s,off:sd*30,reset(){h.st=0;h.off=sd*30;h.up(0)},up(dt){if(h.st===0&&lead()>m.s-95)h.st=1;if(h.st===1){h.off-=sd*7*dt;g.rotation.z=Math.sin(clock*7)*0.25;g.rotation.y+=dt*1.5;if(h.off*sd<-40)h.st=2}plant(g,m.s,h.off)}};HZ.push(h)},
 ufo(m){const g=new THREE.Group(),s=ball(g,4,0xbfc6cc,0,18,0,1,2);s.scale.y=0.25;ball(g,1.8,0x7fe0d0,0,18.6,0,1,2);const LT=[];for(let k=0;k<8;k++){const a=k/8*Math.PI*2;LT.push(ball(g,0.3,0xf2c230,Math.cos(a)*3.7,17.9,Math.sin(a)*3.7,0,0))}
  const beam=new THREE.Mesh(new THREE.ConeGeometry(4.6,17,24,1,true),new THREE.MeshBasicMaterial({color:0xd8ff9a,transparent:true,opacity:0.32,depthWrite:false,side:THREE.DoubleSide}));beam.position.y=8.6;g.add(beam);
  const cg=new THREE.Group();cowMesh(cg,0);cg.scale.setScalar(0.8);g.add(cg);world.add(g);
  const h={g,r:0,s:m.s,off:0,cd:0,reset(){h.in=0},up(dt){h.off=Math.sin(clock*0.55)*6;const[x,z,p]=at(m.s,h.off);g.position.set(x,p.y+Math.sin(clock*2)*0.4,z);LT.forEach((l,k)=>l.visible=((clock*6|0)+k)%2===0);cg.position.y=7+Math.sin(clock*1.3)*2;cg.rotation.set(clock*0.7,clock,0.3);
   const d=Math.hypot(tk.x-x,tk.z-z);if(d<4.3&&mode==='drive'){tk.vy+=34*dt;if(!h.in){h.in=1;pop('WHOA!')}}else h.in=0}};HZ.push(h)},
 devil(m){const g=new THREE.Group(),mt=new THREE.MeshBasicMaterial({color:0xc98a4a,transparent:true,opacity:0.42,depthWrite:false,side:THREE.DoubleSide});const c=new THREE.Mesh(new THREE.ConeGeometry(5,22,16,4,true),mt);c.rotation.x=Math.PI;c.position.y=11;g.add(c);const c2=new THREE.Mesh(new THREE.ConeGeometry(3,14,12,3,true),mt);c2.rotation.x=Math.PI;c2.position.y=7;g.add(c2);world.add(g);const sd=m.a||1;
  const h={g,r:0,s:m.s,off:sd*40,cd:0,reset(){h.st=0;h.off=sd*40;h.hit=0;h.up(0)},up(dt){if(h.st===0&&lead()>m.s-130)h.st=1;if(h.st===1){h.off-=sd*6*dt;if(h.off*sd<-45)h.st=2}c.rotation.y+=dt*9;c2.rotation.y-=dt*12;plant(g,m.s,h.off);
   const d=Math.hypot(tk.x-g.position.x,tk.z-g.position.z);if(d<7&&mode==='drive'&&tk.air===0){const p=smp(m.s);tk.vx+=Math.cos(p.h)*-sd*22*dt;tk.vz+=-Math.sin(p.h)*-sd*22*dt;tk.w+=sd*5*dt;if(!h.hit){h.hit=1;pop('WHOOSH!');shake=0.5;bang(400,0.6,0.8)}}}};HZ.push(h)},
 tumble(m){const g=new THREE.Group();const b=new THREE.Mesh(new THREE.IcosahedronGeometry(0.9,1),new THREE.MeshBasicMaterial({color:0x8a6a3a,wireframe:true}));g.add(b);const b2=new THREE.Mesh(new THREE.IcosahedronGeometry(0.65,0),new THREE.MeshBasicMaterial({color:0xa07a44,wireframe:true}));g.add(b2);world.add(g);const sd=m.a||(m.s%2?1:-1);
  const h={g,r:0.9,soft:1,txt:'TUMBLEWEED!',cd:0,s:m.s,off:sd*30,reset(){h.st=0;h.off=sd*30;h.up(0)},up(dt){if(h.st===0&&lead()>m.s-90)h.st=1;if(h.st===1){h.off-=sd*12*dt;b.rotation.z+=dt*8;b.rotation.x+=dt*5;if(h.off*sd<-40)h.st=2}plant(g,m.s,h.off,0.9+Math.abs(Math.sin(clock*5))*1.4)}};HZ.push(h)}};

/* ---------- avalanche ---------- */
let AV=null;
function avalancheBuild(){AV=null;if(!L.avalanche)return;const g=new THREE.Group(),mt=toon(0xf6f8fa);for(let k=0;k<26;k++){const r=2.5+Math.random()*3.5,b=ball(g,r,mt,(Math.random()-.5)*40,r*0.6+Math.random()*4,-Math.random()*10,1,1);b.userData.ph=Math.random()*6}world.add(g);AV={g,s:-80,on:0,t:0}}
function avalancheStep(dt){if(!AV)return;AV.g.visible=mode!=='garage';if(mode!=='drive'){AV.s=-80;AV.t=0;return}AV.t+=dt;if(AV.t<L.avalanche.delay){AV.s=-80;return}
 if(!AV.on){AV.on=1;pop('RUMBLE!');shake=0.8;bang(60,1.5,2)}const v=spec.top*L.avalanche.pace*(1+0.06*Math.sin(AV.t*0.7));AV.s+=v*dt;
 const p=smp(AV.s);AV.g.position.set(p.x,p.y,p.z);AV.g.rotation.y=p.h;AV.g.children.forEach((b,i)=>{b.position.y+=Math.sin(clock*3+b.userData.ph)*0.03;b.rotation.x+=dt*(1+i%3)});
 if(Math.random()<dt*20)puff(0xf6f8fa,4,V.set(p.x+(Math.random()-.5)*30,p.y+3,p.z),0,0,1.2,3);
 if(AV.s>tk.p-3&&mode==='drive'){pop('BURIED!');end(false,'buried')}}

/* ---------- trucks with cosmetic damage ---------- */
function buildTruck(s,opt){opt=opt||{};
 const root=new THREE.Group(),body=new THREE.Group();root.add(body);root.rotation.order='YXZ';
 const lift=s.cage?0.32:0,L2=s.L,Wd=2.1,r=s.r*(s.cage?1.12:1),b=r+0.3+lift,fz=L2/2,bz=-L2/2,top=b+0.85,wf=s.wb/2,cf=s.cf||s.c1;
 const lower=box(body,Wd,0.85,L2,s.c1,0,b+0.425,0,1,[4,3,10]);
 const stripe=box(body,Wd+0.03,s.panel?0.42:0.13,L2*0.8,s.c3,0,b+(s.panel?0.46:0.62),-0.05,0,[1,1,8]);
 const hood=new THREE.Group();hood.position.set(0,top+0.02,fz-L2*0.30);body.add(hood);box(hood,Wd*0.84,0.12,L2*0.28,s.c1,0,0.04,L2*0.14);
 box(body,Wd*0.84,0.52,0.08,0x2b2a28,0,b+0.47,fz+0.03,0);
 const lights=[];for(const x of[-0.72,0.72]){const h=cyl(body,0.17,0.1,glow(0xfff2b8),x,b+0.5,fz+0.07,0,14);h.rotation.x=Math.PI/2;lights.push(h)}
 for(const x of[-0.85,0.85])box(body,0.3,0.18,0.06,glow(0xff3b2b),x,b+0.55,bz-0.03,0);
 const fb=box(body,Wd+0.24,0.22,0.26,0xd5dade,0,b+0.08,fz+0.1),rb=box(body,Wd+0.24,0.22,0.26,0xd5dade,0,b+0.08,bz-0.1);
 for(const x of[-1,1])for(const z of[wf,-wf])box(body,0.18,0.24,r*2.3,cf,x*(Wd/2+0.07),b+0.12,z);
 const ch=0.66,cy=top+ch/2,cs=fz-L2*0.33,ce=s.type==='pickup'?cs-L2*0.27:bz+0.12,cl=cs-ce,cz=(cs+ce)/2;
 let glass,roof;
 if(s.type==='mule'){glass=box(body,Wd*0.9,0.55,0.08,0x22384c,0,top+0.32,cs,1,[3,2,1]);roof=box(body,Wd*0.92,0.08,0.1,s.c2,0,top+0.62,cs,1,[3,1,1]);for(const x of[-1,1])box(body,0.1,0.75,0.1,s.c2,x*Wd*0.45,top+0.38,cs-L2*0.45);box(body,Wd*0.9,0.1,0.1,s.c2,0,top+0.75,cs-L2*0.45);box(body,0.35,0.5,0.25,0x55622d,Wd*0.32,top+0.25,bz+0.25)}
 else{glass=box(body,Wd*0.9,ch,cl,0x22384c,0,cy,cz,1,[3,2,6]);roof=box(body,Wd*0.97,0.14,cl+0.12,s.c2,0,top+ch+0.07,cz,1,[3,1,6]);if(s.type==='suv')box(body,Wd*0.93,ch,0.16,s.c2,0,cy,cs-cl*0.42,0)}
 if(s.type==='pickup'){const bw=s.step?Wd*0.78:Wd,bl=ce-bz-0.1,bc=(ce-0.1+bz)/2;for(const x of[-1,1])box(body,0.12,0.5,bl,s.c1,x*(bw/2-0.06),top+0.25,bc);box(body,bw,0.5,0.12,s.c1,0,top+0.25,bz+0.06);box(body,bw-0.2,0.06,bl,0x6b4a2c,0,top+0.03,bc,0);if(s.step)for(const x of[-1,1])box(body,0.42,0.5,r*2.3,s.c1,x*(bw/2+0.22),top-0.1,-wf)}
 if(s.spare){const a=cyl(body,0.42,0.3,0x24211e,0,top+0.15,bz-0.3);a.rotation.x=Math.PI/2;const h=cyl(body,0.22,0.32,s.hub,0,top+0.15,bz-0.3,0);h.rotation.x=Math.PI/2}
 if(s.cage){const ct=top+ch+0.5;for(const x of[-1,1])for(const z of[cs+0.1,ce-0.1]){box(body,0.1,ct-top,0.1,0x2b2a28,x*Wd*0.44,(ct+top)/2,z,0)}for(const z of[cs+0.1,ce-0.1])box(body,Wd*0.9,0.1,0.1,0x2b2a28,0,ct,z,0);for(const x of[-1,1])box(body,0.1,0.1,cl+0.2,0x2b2a28,x*Wd*0.44,ct,cz,0);
  for(const x of[-0.6,0.6])box(body,0.08,0.6,0.08,0x2b2a28,x,top+0.3,bz+0.35,0);const wg=box(body,Wd*1.05,0.08,0.7,s.c3,0,top+0.62,bz+0.3);wg.rotation.x=-0.12;box(body,0.06,0.45,0.75,s.c1,Wd*0.52,top+0.5,bz+0.3,0);box(body,0.06,0.45,0.75,s.c1,-Wd*0.52,top+0.5,bz+0.3,0)}
 const p=cyl(body,0.09,0.7,0xc9ced3,Wd/2-0.4,b-0.02,bz-0.2,1,8);p.rotation.x=Math.PI/2;
 const tip=new THREE.Object3D();tip.position.set(Wd/2-0.4,b-0.02,bz-0.6);body.add(tip);
 const hoodPt=new THREE.Object3D();hoodPt.position.set(0,top+0.3,fz-L2*0.2);body.add(hoodPt);
 const front=new THREE.Object3D();front.position.set(0,b+0.5,fz+0.3);body.add(front);
 const ant=new THREE.Group();ant.position.set(-Wd/2+0.12,top+0.1,fz-L2*0.3);body.add(ant);cyl(ant,0.025,1.5,0x2b2a28,0,0.75,0,0,5);
 const beam=new THREE.Mesh(new THREE.ConeGeometry(3.2,18,16,1,true),new THREE.MeshBasicMaterial({color:0xfff3c4,transparent:true,opacity:0.16,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide}));beam.rotation.x=-Math.PI/2;beam.position.set(0,b+0.4,fz+9);beam.visible=false;body.add(beam);
 const wheels=[];
 for(const x of[-1,1])for(const z of[wf,-wf]){const st=new THREE.Group(),sp=new THREE.Group();st.position.set(x*(Wd/2+0.05+(s.cage?0.1:0)),r,z);st.add(sp);root.add(st);
  const t=cyl(sp,r,0.56,0x24211e,0,0,0,1,18);t.rotation.z=Math.PI/2;const h=cyl(sp,r*0.55,0.6,s.hub,0,0,0,0,12);h.rotation.z=Math.PI/2;box(sp,0.62,r*0.18,r*0.9,0x24211e,0,0,0,0);wheels.push({st,sp,front:z>0,hub:h})}
 const sg=new THREE.Group();sg.rotation.order='YXZ';const sh=new THREE.Mesh(new THREE.PlaneGeometry(Wd+0.7,L2+0.5),new THREE.MeshBasicMaterial({color:0,transparent:true,opacity:0.28,depthWrite:false}));sh.rotation.x=-Math.PI/2;sh.position.y=0.14;sg.add(sh);scene.add(sg);
 return{s,root,body,wheels,pipe:tip,hoodPt,front,beam,shadow:sg,shm:sh.material,ant,hood,fb,rb,lights,glass,dent:[lower,stripe,glass,roof],dm:{f:0,r:0,s:0,all:0},open:0,L:L2,Wd,b};
}
function dropTruck(t){if(!t)return;scene.remove(t.root);scene.remove(t.shadow);t.root.traverse(o=>{if(o.geometry)o.geometry.dispose()})}
const V2=new THREE.Vector3(),V=new THREE.Vector3();
function damage(t,wx,wz,amt){
 t.root.updateMatrixWorld(true);
 const p=t.body.worldToLocal(V2.set(wx,t.root.position.y+t.b+0.4,wz));
 p.x=clamp(p.x,-t.Wd/2,t.Wd/2);p.z=clamp(p.z,-t.L/2,t.L/2);p.y=t.b+0.45;
 const side=t.Wd/2-Math.abs(p.x)<t.L/2-Math.abs(p.z);
 if(side)p.x=Math.sign(p.x||1)*t.Wd/2;else p.z=Math.sign(p.z||1)*t.L/2;
 for(const m of t.dent){const pa=m.geometry.attributes.position,lx=p.x-m.position.x,ly=p.y-m.position.y,lz=p.z-m.position.z,Rr=1.25;
  for(let i=0;i<pa.count;i++){const x=pa.getX(i),y=pa.getY(i),z=pa.getZ(i),d=Math.hypot(x-lx,(y-ly)*0.6,z-lz);if(d>=Rr)continue;const k=(1-d/Rr)*amt*0.3;
   pa.setXYZ(i,side?x-Math.sign(x)*k:x+hash(x,y,z)*k*0.4,y+hash(z,x,y)*k*0.5,side?z+hash(y,z,x)*k*0.4:z-Math.sign(z)*k)}
  pa.needsUpdate=true;m.geometry.computeVertexNormals()}
 const zone=side?'s':(p.z>0?'f':'r');t.dm[zone]+=amt;t.dm.all+=amt;
 if(zone==='f'){if(t.dm.f>0.5&&t.lights.length){t.lights.splice(Math.random()*t.lights.length|0,1)[0].material=toon(0x3a3632)}if(t.dm.f>1.1)t.open=1;if(t.dm.f>0.8){t.fb.rotation.z=(p.x>0?-1:1)*Math.min(0.35,t.dm.f*0.15);t.fb.position.y=t.b-0.02}}
 if(zone==='r'&&t.dm.r>0.8){t.rb.rotation.z=(p.x>0?-1:1)*Math.min(0.4,t.dm.r*0.18);t.rb.position.y=t.b-0.05}
 if(t.dm.all>1.8)t.glass.material=toon(0x7d93a6);
}

/* ---------- smoke, splashes and weather particles ---------- */
const PUFF=[];for(let i=0;i<80;i++){const m=ball(scene,0.32,0xe9e6df,0,-500,0,1,0);m.visible=false;PUFF.push({m,t:9,life:1})}
let pi=0;
function puff(c,size,src,vx,vz,life,vy){const p=PUFF[pi++%PUFF.length];if(src.isObject3D)src.getWorldPosition(V);else V.copy(src);p.m.position.copy(V);p.m.material=toon(c);p.t=0;p.life=life+Math.random()*0.25;p.size=size;p.m.visible=true;p.v=[(Math.random()-.5)*0.8+vx,(vy||0.8)+Math.random(),(Math.random()-.5)*0.8+vz]}
function particles(n,mk){const P=new Float32Array(n*3),O=new Float32Array(n*3);for(let i=0;i<n;i++){O[i*3]=(Math.random()-.5)*80;O[i*3+1]=Math.random()*40-8;O[i*3+2]=(Math.random()-.5)*80}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(P,3));const m=mk(g);m.frustumCulled=false;m.visible=false;scene.add(m);return{m,P,O,n,g}}
const RAIN=(()=>{const n=700,P=new Float32Array(n*6),O=new Float32Array(n*3);for(let i=0;i<n;i++){O[i*3]=(Math.random()-.5)*70;O[i*3+1]=Math.random()*36-8;O[i*3+2]=(Math.random()-.5)*70}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(P,3));const m=new THREE.LineSegments(g,new THREE.LineBasicMaterial({color:0xd6e6f0,transparent:true,opacity:0.6}));m.frustumCulled=false;m.visible=false;scene.add(m);return{m,P,O,n,g}})();
const SNOW=particles(900,g=>new THREE.Points(g,new THREE.PointsMaterial({color:0xffffff,size:0.28,transparent:true,opacity:0.95})));
const DUST=particles(800,g=>new THREE.Points(g,new THREE.PointsMaterial({color:0xe0a868,size:0.35,transparent:true,opacity:0.8})));
const FIRE=particles(160,g=>new THREE.Points(g,new THREE.PointsMaterial({color:0xfff27a,size:3,sizeAttenuation:false,transparent:true,opacity:0.9,fog:false})));
function stepParticles(dt){const c=cam.position;
 RAIN.m.visible=W.rain>0.02;if(RAIN.m.visible){const n=Math.round(RAIN.n*W.rain),{P,O}=RAIN,wx=-tk.vx*0.02,wz=-tk.vz*0.02;for(let i=0;i<n;i++){O[i*3+1]-=40*dt;if(O[i*3+1]<-8){O[i*3+1]+=36;O[i*3]=(Math.random()-.5)*70;O[i*3+2]=(Math.random()-.5)*70}const x=c.x+O[i*3],y=c.y+O[i*3+1],z=c.z+O[i*3+2];P.set([x,y,z,x+wx,y+1.3,z+wz],i*6)}RAIN.g.setDrawRange(0,n*2);RAIN.g.attributes.position.needsUpdate=true}
 for(const[S,amt,fn]of[[SNOW,W.snow,(O,i)=>{O[i*3+1]-=2.6*dt;O[i*3]+=Math.sin(clock+i)*0.6*dt}],[DUST,W.dust,(O,i)=>{const p=smp(tk.p||0);O[i*3]+=Math.cos(p.h)*22*dt;O[i*3+2]-=Math.sin(p.h)*22*dt;O[i*3+1]+=Math.sin(clock*3+i)*dt}],[FIRE,L.fireflies&&mode!=='garage'?1:0,(O,i)=>{O[i*3]+=Math.sin(clock*0.7+i)*0.5*dt;O[i*3+1]+=Math.cos(clock*0.9+i)*0.3*dt}]]){
  S.m.visible=amt>0.02;if(!S.m.visible)continue;const n=Math.round(S.n*amt),{P,O}=S;for(let i=0;i<n;i++){fn(O,i);for(let a=0;a<3;a+=2){if(O[i*3+a]>40)O[i*3+a]-=80;if(O[i*3+a]<-40)O[i*3+a]+=80}if(O[i*3+1]<-8)O[i*3+1]+=40;if(O[i*3+1]>32)O[i*3+1]-=40;P[i*3]=c.x+O[i*3];P[i*3+1]=c.y+O[i*3+1];P[i*3+2]=c.z+O[i*3+2]}
  S.g.setDrawRange(0,n);S.g.attributes.position.needsUpdate=true;if(S===FIRE)S.m.material.opacity=0.5+0.5*Math.sin(clock*4)}}

/* ---------- V8 sound and ambience ---------- */
let AC=null,MS=null,muted=false,WAVE=null,NB=null,VP=null,VR=null,SQ=null,AMB=null,AMBF=null;
/* Cross-plane V8: eight exhaust pulses per two crank turns, unevenly spaced and alternating
   between the banks, each a short low ring. That unevenness is the muscle-car burble. */
function v8Wave(){const N=2048,Hn=200,sig=new Float32Array(N),off=[0,.031,-.018,.042,-.027,.012,.036,-.022],amp=[1,.58,.97,.52,.92,.64,.84,.6];
 for(let p=0;p<8;p++){const c=(p/8+off[p])*N;for(let i=0;i<N;i++){let t=(i-c)/N;t-=Math.floor(t);const s=t*8;if(s<1.9)sig[i]+=amp[p]*Math.exp(-s*3.1)*(Math.sin(s*Math.PI*2*0.9)+0.35*Math.sin(s*Math.PI*2*2.7))}}
 const re=new Float32Array(Hn+1),im=new Float32Array(Hn+1);for(let k=1;k<=Hn;k++){let a=0,b=0;for(let i=0;i<N;i++){const w=2*Math.PI*k*i/N;a+=sig[i]*Math.cos(w);b+=sig[i]*Math.sin(w)}re[k]=a/N;im[k]=b/N}
 return AC.createPeriodicWave(re,im)}
function curve(k){const c=new Float32Array(1024);for(let i=0;i<1024;i++){const x=i/512-1;c[i]=Math.tanh(k*x)/Math.tanh(k)}return c}
function noiseSrc(){const n=AC.createBufferSource();n.buffer=NB;n.loop=true;n.start();return n}
function voice(level){
 const o1=AC.createOscillator(),o2=AC.createOscillator();o1.setPeriodicWave(WAVE);o2.setPeriodicWave(WAVE);o2.detune.value=14;
 const mix=AC.createGain();mix.gain.value=0.5;o1.connect(mix);o2.connect(mix);
 // body: soft-clipped, dark and chesty
 const pre=AC.createGain();mix.connect(pre);const ws=AC.createWaveShaper();ws.curve=curve(3.2);ws.oversample='2x';pre.connect(ws);
 const lp=AC.createBiquadFilter();lp.type='lowpass';lp.Q.value=1.1;ws.connect(lp);
 const pk=AC.createBiquadFilter();pk.type='peaking';pk.frequency.value=70;pk.Q.value=0.9;pk.gain.value=11;lp.connect(pk);
 const pipe=AC.createBiquadFilter();pipe.type='peaking';pipe.Q.value=2.2;pipe.gain.value=6;pk.connect(pipe);
 const ls=AC.createBiquadFilter();ls.type='lowshelf';ls.frequency.value=140;ls.gain.value=6;pipe.connect(ls);
 const out=AC.createGain();out.gain.value=0;ls.connect(out);out.connect(MS);
 // rasp: a harder-clipped, higher band that opens up under load
 const rpre=AC.createGain();mix.connect(rpre);const rws=AC.createWaveShaper();rws.curve=curve(9);rpre.connect(rws);const rbp=AC.createBiquadFilter();rbp.type='bandpass';rbp.Q.value=0.8;rws.connect(rbp);const rg=AC.createGain();rg.gain.value=0;rbp.connect(rg);rg.connect(out);
 // intake roar
 const nb=AC.createBiquadFilter();nb.type='bandpass';nb.frequency.value=900;nb.Q.value=0.7;const ng=AC.createGain();ng.gain.value=0;noiseSrc().connect(nb);nb.connect(ng);ng.connect(out);
 // big-cam lope: the idle surges and sags every couple of engine cycles
 const lfo=AC.createOscillator();lfo.type='sine';lfo.frequency.value=2.6;const lg=AC.createGain();lg.gain.value=0;lfo.connect(lg);lg.connect(out.gain);
 const hunt=AC.createOscillator();hunt.frequency.value=1.3;const hg=AC.createGain();hg.gain.value=0;hunt.connect(hg);hg.connect(o1.frequency);hg.connect(o2.frequency);
 o1.start();o2.start();lfo.start();hunt.start();
 return{set(rpm,load,vol){const t=AC.currentTime,u=clamp((rpm-700)/5400,0,1),idle=Math.pow(1-clamp((rpm-700)/1500,0,1),2),f=rpm/120*(1+(Math.random()-.5)*0.08*idle);
  o1.frequency.setTargetAtTime(f,t,0.03);o2.frequency.setTargetAtTime(f,t,0.03);hg.gain.setTargetAtTime(f*0.06*idle,t,0.1);
  pre.gain.setTargetAtTime(1+load*2.6,t,0.05);rpre.gain.setTargetAtTime(0.6+load*1.6,t,0.05);
  lp.frequency.setTargetAtTime(220+u*1100+load*900,t,0.05);pipe.frequency.setTargetAtTime(clamp(f*2.2,90,420),t,0.05);rbp.frequency.setTargetAtTime(500+u*900,t,0.05);
  const base=vol*level*(0.31+0.24*load+0.14*u);
  rg.gain.setTargetAtTime(base*load*(0.15+0.5*u)*0.5,t,0.05);ng.gain.setTargetAtTime(load*u*0.07,t,0.05);
  lfo.frequency.setTargetAtTime(f*0.25,t,0.1);lg.gain.setTargetAtTime(base*0.55*idle,t,0.1);out.gain.setTargetAtTime(base,t,0.06)}}}
/* crackle and pop on the overrun */
let popT=0;function overrun(dt,rpm,g){if(!AC||g||rpm<2200){popT=0;return}popT-=dt;if(popT<=0){popT=0.05+Math.random()*0.22;const big=Math.random()<0.18;bang(big?260:380+Math.random()*500,big?0.12:0.04,big?1.1:0.35+Math.random()*0.4)}}
function audioInit(){if(AC){if(AC.state!=='running')AC.resume();return}
 try{AC=new(window.AudioContext||window.webkitAudioContext)()}catch(e){return}
 const comp=AC.createDynamicsCompressor();comp.threshold.value=-16;comp.ratio.value=4;MS=AC.createGain();MS.gain.value=muted?0:1;MS.connect(comp);comp.connect(AC.destination);
 NB=AC.createBuffer(1,AC.sampleRate*2,AC.sampleRate);const d=NB.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
 WAVE=v8Wave();VP=voice(1);VR=voice(0.55);
 const bp=AC.createBiquadFilter();bp.type='bandpass';bp.frequency.value=1150;bp.Q.value=7;SQ=AC.createGain();SQ.gain.value=0;noiseSrc().connect(bp);bp.connect(SQ);SQ.connect(MS);
 AMBF=AC.createBiquadFilter();AMBF.type='lowpass';AMBF.frequency.value=900;AMB=AC.createGain();AMB.gain.value=0;noiseSrc().connect(AMBF);AMBF.connect(AMB);AMB.connect(MS)}
function bang(fq,dur,vol){if(!AC)return;const n=AC.createBufferSource(),b=AC.createBuffer(1,AC.sampleRate*dur|0,AC.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/d.length,3);n.buffer=b;const f=AC.createBiquadFilter();f.type='bandpass';f.frequency.value=fq;const g=AC.createGain();g.gain.value=vol;n.connect(f);f.connect(g);g.connect(MS);n.start()}
function setMute(m){muted=m;const b=$('#mute');b.textContent=m?'Sound off':'Sound on';b.setAttribute('aria-pressed',m);if(MS)MS.gain.setTargetAtTime(m||document.hidden?0:1,AC.currentTime,0.05)}
document.addEventListener('visibilitychange',()=>setMute(muted));

/* ---------- tilt ---------- */
let airAssist=true,tiltOn=false,tiltSeen=0,tiltAsked=0,p0=null,tiltMsg='';const tilt={s:0,p:0};
function onOri(e){if(e.beta==null||e.gamma==null)return;tiltSeen=performance.now();const b=e.beta*DEG,g=e.gamma*DEG;
 const ux=-Math.sin(g)*Math.cos(b),uy=Math.sin(b),uz=Math.cos(g)*Math.cos(b);
 let a=(screen.orientation&&screen.orientation.angle)||window.orientation||0;a=((a%360)+360)%360;let qx=ux,qy=uy;
 if(a===90){qx=uy;qy=-ux}else if(a===270){qx=-uy;qy=ux}else if(a===180){qx=-ux;qy=-uy}
 tilt.s=Math.asin(clamp(-qx,-1,1));tilt.p=Math.atan2(qy,uz);if(p0===null)p0=tilt.p}
const note=t=>{$('#tiltnote').textContent=t};
function askTilt(){if(!tiltBox.checked){tiltOn=false;return}
 if(!tiltOn){addEventListener('deviceorientation',onOri);tiltOn=true}tiltAsked=performance.now();tiltMsg='No motion data reached this page, so steer with the strip. Tilt works when the game runs on its own page.';
 try{if(typeof DeviceOrientationEvent!=='undefined'&&typeof DeviceOrientationEvent.requestPermission==='function'){
   DeviceOrientationEvent.requestPermission().then(r=>{if(r!=='granted')tiltMsg='Motion access was refused, so steer with the strip.'}).catch(()=>{});
 }}catch(e){}}
const dz=(v,d)=>Math.abs(v)<d?0:v-Math.sign(v)*d;

/* ---------- state ---------- */
let mode='garage',truck=null,tLeft=0,raceT=0,cnt=0,shake=0,clock=0,orb=0,hits=0,gear=0,rpm=800,shiftT=0,prevG=0,lastCnt=0,place=4,finPlace=0,portrait=false,said={},airTot=0,firstAir=0,slow=1,cbDone={},radioT=0,failWhy='';
const GRR=[0.27,0.48,0.72,1];
const tk={},ctl={s:0,l:0,g:0,b:0},key={},pad={on:0,s:0,l:0,t:0},btn={g:0,b:0,rev:0};
const cp=new THREE.Vector3(),look=new THREE.Vector3();
const RIV=[];
const racers=()=>[tk,...RIV];
const laps=()=>L.laps||1,total=()=>RD.len*laps();
function place0(o,s,lane){const[x,z,p]=at(s,lane);o.x=x;o.z=z;o.h=p.h;o.y=H(x,z);o.gh0=o.y;o.vy=0;o.air=0;o.pg=0;o.rz=0;o.dv=0;o.dvv=0}
function grid(){const n=1+(L.rivals||3);if(L.stadium)return[[-6,-3],[-6,3],[-16,-3],[-16,3],[-26,3],[-26,-3]].slice(0,n);return[[18,-3.2],[18,3.2],[8,3.2],[8,-3.2]]}
function reset(){const gp=grid(),me=gp[L.rivals||3]||[8,-3.2];Object.assign(tk,{vx:0,vz:0,w:0,roll:0,rv:0,pitch:0,pv:0,fw:0,lt:0,aL:0,resp:0,heat:0,d:0});tk.p=me[0];tk.sp=me[0];tk.si=sIdx(me[0]);place0(tk,me[0],me[1]);
 HZ.forEach(h=>{h.cd=0;h.reset()});hits=0;gear=0;finPlace=0;said={};airTot=0;firstAir=0;cbDone={};raceT=0;failWhy='';if(AV){AV.s=-80;AV.t=0;AV.on=0}}
function spawn(){dropTruck(truck);truck=buildTruck(spec);scene.add(truck.root);
 RIV.forEach(r=>dropTruck(r.T));RIV.length=0;const gp=grid();
 const ids=L.stadium?(L.royce?[0,1,2,3,4]:[0,1,2,3,5]):[[0,1,2],[1,2,3],[0,2,3],[0,1,3]][lv%4];
 ids.slice(0,L.rivals||3).forEach((id,i)=>{const rv=RIVALS[id],b=TRUCKS[rv.base],s=Object.assign({},b,{c1:rv.c1,c2:rv.c2,c3:rv.c3,hub:rv.hub,cf:rv.cf||rv.c1,spare:b.spare,panel:0,cage:L.stadium?1:0,name:rv.name});
  const T=buildTruck(s);scene.add(T.root);const r={s:gp[i][0],sp:s,T,name:rv.name,base:gp[i][1],lane:gp[i][1],laneT:gp[i][1],v:0,skill:Math.min(1.02,(L.stadium?0.9:0.83)+i*0.035+Math.random()*0.03+(id===4?0.03:0)),yaw:0,yv:0,roll:0,rv:0,cd:0,lv:0};place0(r,r.s,r.lane);RIV.push(r)});
 reset()}
function setLevel(i){lv=(i+LEVELS.length)%LEVELS.length;L=LEVELS[lv];spec=specFor(L);card();buildWorld();RIV.forEach(r=>dropTruck(r.T));RIV.length=0;reset();spawn();label();applyWx(weatherAt(0),0)}
function label(){$('#mis').textContent=mode==='garage'?`Garage · ${L.name}`:L.stadium?`${L.name} · ${L.laps} laps`:`${L.name} · ${L.limit} s limit`}
function setMode(m){mode=m;view.dataset.mode=m;label();if(m==='garage'){reset();RIV.forEach((r,i)=>{const gp=grid()[i];r.s=gp[0];r.v=0;r.lane=r.laneT=gp[1];place0(r,r.s,r.lane)});pop('');note('');radio(null)}}
function start(skipStory){if(!unlocked(lv))return;if(!skipStory&&L.story&&!seen[L.id]&&!(window.BB&&BB.noStory)){comic(true);return}
 askTilt();audioInit();setMode('garage');tLeft=L.limit||0;cnt=3.2;lastCnt=4;p0=null;note('');setMode('count');cp.set(tk.x-Math.sin(tk.h)*10,tk.y+5,tk.z-Math.cos(tk.h)*10);
 const r=view.getBoundingClientRect();if(r.top<0||r.bottom>innerHeight)scrollTo(0,scrollY+r.top-Math.max(0,(innerHeight-r.height)/2))}
const ord=n=>n+(['th','st','nd','rd'][n]||'th');
function end(ok,why){if(mode!=='drive')return;failWhy=why||'';const n=1+RIV.length;if(ok&&L.laps&&finPlace>L.pass)ok=false;setMode('done');
 const st=ok?(finPlace===1?3:finPlace===2?2:1):0;let nb=false;if(ok&&(!best[L.id]||raceT<best[L.id])){nb=!!best[L.id];best[L.id]=Math.round(raceT*10)/10;save()}if(st>(stars[L.id]||0)){stars[L.id]=st;save()}card();
 $('#rt').textContent=ok?(finPlace===1?'First place!':'Made it!'):why==='buried'?'Buried!':L.laps?'Not this time!':"Time's up!";$('#rs').textContent=ok?'★'.repeat(st)+'☆'.repeat(3-st):'';
 const air=(airTot>0.5?` ${airTot.toFixed(1)} s of air.`:'')+(ok?(nb?` New best: ${raceT.toFixed(1)} s!`:` Best ${best[L.id].toFixed(1)} s.`):'');
 $('#rp').textContent=L.laps?`${ord(finPlace)} of ${n} in ${raceT.toFixed(1)} s. ${ok?'Through!':`You needed top ${L.pass}.`}${air}`:ok?`${ord(finPlace)} of ${n}, ${tLeft.toFixed(1)} s to spare, ${hits} ${hits===1?'hit':'hits'}.${air}${L.id==='grav'?(hits?' The cake has a dent in it.':' Not a crumb out of place.'):''}`:`${Math.max(0,Math.round(total()-tk.p))} m short. ${hits} ${hits===1?'hit':'hits'}.${air}`;
 const sy=L.story&&(ok?L.story.win:L.story.lose),rs=$('#rsay');rs.hidden=!sy;if(sy){const c=CH[sy[0]]||[sy[0],'#16130f'];rs.firstChild.textContent=c[0];rs.lastChild.textContent=sy[1];rs.style.setProperty('--c',c[1])}
 $('#nextl').hidden=!(ok&&lv<LEVELS.length-1);if(ok&&lv===LEVELS.length-1)$('#rt').textContent='Contract won!'}
function pop(t){const p=$('#pop');p.textContent=t;p.classList.remove('go');if(t){void p.offsetWidth;p.classList.add('go')}}
function radio(m){const el=$('#radio');if(!m){el.classList.remove('on');radioT=0;return}const c=CH[m.cb]||[m.cb,'#16130f'];$('#rwho').textContent=c[0];$('#rtxt').textContent=m.say;el.style.setProperty('--c',c[1]);el.classList.add('on');radioT=4.2;bang(2600,0.12,0.25);setTimeout(()=>bang(1900,0.08,0.18),90)}
function comic(thenDrive){const l=L,P=$('#panels');P.innerHTML='';(l.story.intro||[]).forEach(([who,t],i)=>{const c=CH[who]||[who,'#16130f'],d=document.createElement('div');d.className='panel p'+i;d.style.setProperty('--c',c[1]);d.innerHTML=`<b></b><p></p>`;d.firstChild.textContent=c[0];d.lastChild.textContent=t;P.appendChild(d)});
 const h=document.createElement('h3');h.textContent=l.name;P.prepend(h);$('#comic').hidden=false;$('#comic').dataset.drive=thenDrive?'1':'';$('#letsgo').focus({preventScroll:true})}
function comicDone(go){$('#comic').hidden=true;seen[L.id]=1;save();if(go)start(true)}
function hit(h){const hx=h.g.position.x,hz=h.g.position.z,dx=tk.x-hx,dz2=tk.z-hz,d=Math.hypot(dx,dz2)||1;h.cd=1.3;pop(h.txt);
 if(h.soft){tk.vx*=0.92;tk.vz*=0.92;bang(500,0.15,0.6);return}damage(truck,hx,hz,0.9);tk.vx=tk.vx*0.35+dx/d*7;tk.vz=tk.vz*0.35+dz2/d*7;tk.w+=(Math.random()-.5)*4;shake=0.8;hits++;bang(170,0.3,1.8)}
function hdist(h,o){const g=h.g.position;if(h.len){const p=smp(h.s),s=Math.sin(p.h),c=Math.cos(p.h),dx=o.x-g.x,dz2=o.z-g.z,along=clamp(dx*s+dz2*c,-h.len,h.len);return Math.hypot(dx-s*along,dz2-c*along)}return Math.hypot(o.x-g.x,o.z-g.z)}

/* ---------- vertical motion shared by all trucks: hills launch you ---------- */
function vertical(o,dt,f0,f1,l0,l1){
 const gp=Math.atan2(H(o.x-f0*1.6,o.z-f1*1.6)-H(o.x+f0*1.6,o.z+f1*1.6),3.2),gr=Math.atan2(H(o.x+l0,o.z+l1)-H(o.x-l0,o.z-l1),2);
 o.vy-=(o.air>0.05?(L.airG||G):G)*dt;o.y+=o.vy*dt;const gh=H(o.x,o.z);let landed=0;
 if(o.y<=gh||(o.air===0&&o.y-gh<0.08)){if(o.air>0.25)landed=o.air;const gv=(gh-o.gh0)/Math.max(dt,1e-3);o.y=gh;o.vy=clamp(gv,-25,25);o.air=0;o.pg+=(gp-o.pg)*Math.min(1,12*dt);o.rz+=(gr-o.rz)*Math.min(1,10*dt)}
 else{o.air+=dt;o.rz*=Math.exp(-2*dt)}
 o.gh0=gh;return{gp,landed,onG:o.air===0}}

/* ---------- player physics ---------- */
function respawn(s){place0(tk,s,-2);tk.vx=Math.sin(tk.h)*14;tk.vz=Math.cos(tk.h)*14;tk.w=0;tk.si=sIdx(s);const pr=proj(tk.x,tk.z,tk.si);tk.si=pr.i;tk.sp=pr.s;tk.p=Math.max(tk.p,s)}
function phys(dt){
 if(tk.resp>0){tk.resp-=dt;if(tk.resp<=0)respawn(tk.respS);return false}
 const S=spec,f0=Math.sin(tk.h),f1=Math.cos(tk.h),l0=Math.cos(tk.h),l1=-Math.sin(tk.h);
 let fw=tk.vx*f0+tk.vz*f1,lt=tk.vx*l0+tk.vz*l1;
 const pr=proj(tk.x,tk.z,tk.si);tk.si=pr.i;tk.d=pr.d;let ds=pr.s-tk.sp;if(RD.loop){if(ds<-RD.len/2)ds+=RD.len;if(ds>RD.len/2)ds-=RD.len}tk.sp=pr.s;if(Math.abs(ds)<30)tk.p+=ds;
 const sv=pr.s,gap=gapAt(sv),off=!gap&&Math.abs(pr.d)>RW+1.2&&!L.stadium,zn=zoneAt(sv,pr.d),{s,l,g,b}=ctl;
 const surf=W.grip*(L.grip||1);
 const pf=L.thin?1-0.38*clamp((rY(sv)-RD.ymin)/Math.max(1,RD.ymax-RD.ymin),0,1):1;tk.pf=pf;
 if(L.fade){tk.heat=clamp(tk.heat+(b&&fw>6?fw*0.0065:-0.24)*dt,0,1.5);if(tk.heat>1&&!said.fade){said.fade=1;pop('BRAKES FADING!')}}
 const fade=L.fade?clamp((tk.heat-0.55)*1.1,0,0.7):0;
 if(tk.air<0.12){const top=S.top*(off?0.72:1)*(zn==='mud'?(S.mud?0.8:0.6):zn==='ford'?0.55:1);let a=0;
  if(g)a+=S.acc*pf*(1-Math.pow(clamp(fw/top,0,1),2.2))*(1+0.25*Math.max(-l,0)-0.1*Math.max(l,0))*(shiftT>0?0.3:1);
  if(b)a-=(fw>0.5?26:8)*(1-fade);
  a-=fw*(off?0.5:0.035)+(g||b?0:Math.sign(fw)*1.0)+(zn?fw*(S.mud&&zn==='mud'?0.3:0.7):0)+Math.max(0,fw-S.top)*0.6+(g?0:Math.max(0,fw-8)*0.02);
  a+=G*0.6*Math.sin(tk.pg);
  fw+=a*dt;if(fw<-11)fw=-11;if(!g&&!b&&Math.abs(fw)<0.5)fw=0;tk.aL=a;
  const pw=g*clamp(fw/16,0,1);
  const sf=clamp(fw/6,-1,1)/(1+Math.abs(fw)/15),tgt=-s*S.steer*sf*(1+0.5*l)*(1+0.08*pw);
  tk.w+=(tgt-tk.w)*Math.min(1,13*dt);
  const gr=S.grip*surf*(off?0.75:1)*(zn==='mud'&&!S.mud?0.55:1)*(1-0.3*Math.max(l,0)+0.35*Math.max(-l,0))*(1-0.08*pw)*(b&&fw>8?0.75:1);
  lt*=Math.exp(-gr*dt);fw-=Math.sign(fw)*Math.min(Math.abs(fw),Math.abs(lt)*0.1*dt);
 }else{tk.w*=Math.exp(-6*dt);tk.pg+=(l*2.4+0.12)*dt;tk.aL=0;
  if(airAssist){const la=clamp(fw*0.35,4,14),ax=tk.x+f0*la,az=tk.z+f1*la,tg=Math.atan2(H(ax-f0*1.6,az-f1*1.6)-H(ax+f0*1.6,az+f1*1.6),3.2);tk.pg+=(tg-tk.pg)*Math.min(1,2.4*dt)}}
 tk.vx=f0*fw+l0*lt;tk.vz=f1*fw+l1*lt;tk.fw=fw;tk.lt=tk.air<0.12?lt:0;
 // shoves: river current and sandstorm gusts
 const pp=smp(sv),nx=Math.cos(pp.h),nz=-Math.sin(pp.h);
 /* steering assist: on the ground and near the road, ease the nose toward the road's direction and gently back toward the middle; strongest with no steering input */
 if(assist&&tk.air<0.12&&!gap&&Math.abs(pr.d)<RW+8&&fw>3&&mode==='drive'){const sp=clamp((fw-3)/15,0,1),inp=Math.min(1,Math.abs(ctl.s)*1.4);let dh=pp.h-clamp(pr.d*0.045,-0.22,0.22)-tk.h;dh=Math.atan2(Math.sin(dh),Math.cos(dh));if(Math.abs(dh)<0.9)tk.h+=dh*1.5*sp*(1-0.75*inp)*dt}let push=0;const ck=zn==='ford'&&creekAt(sv);if(ck&&ck.cur)push+=ck.cur;
 if(L.wind&&mode==='drive')push+=L.wind*(0.65*Math.sin(clock*0.9)+0.45*Math.sin(clock*2.3+1))*(tk.air?0.3:1);
 if(push){tk.vx+=nx*push*dt;tk.vz+=nz*push*dt}
 tk.h+=tk.w*dt;tk.x+=tk.vx*dt;tk.z+=tk.vz*dt;
 const pre=tk.pg,v=vertical(tk,dt,f0,f1,l0,l1);
 if(tk.air>0.3&&mode==='drive')airTot+=dt;
 if(v.landed&&fw>3){const hv=Math.atan2(tk.vx,tk.vz);let d=tk.h-hv;d=Math.atan2(Math.sin(d),Math.cos(d));tk.h=hv+d*0.15;tk.dv=(tk.dv||0)+d*0.85;tk.dvv=(tk.dvv||0)+d*3;tk.w*=0.3;
  const sp2=Math.hypot(tk.vx,tk.vz);tk.vx=Math.sin(tk.h)*sp2;tk.vz=Math.cos(tk.h)*sp2}
 if(v.landed&&mode==='drive'){if(Math.abs(pre-v.gp)>0.62){pop('OOF!');shake=0.9;tk.vx*=0.4;tk.vz*=0.4;tk.w+=(Math.random()-.5)*3;bang(140,0.3,1.6);hits++;const fs=pre>v.gp?1:-1;damage(truck,tk.x+f0*fs*5,tk.z+f1*fs*5,1)}
  else{if(v.landed>2.2)pop('HUGE AIR!');else if(v.landed>1.1)pop('BIG AIR!');else if(v.landed>0.6)pop('SWEET AIR!');shake=Math.max(shake,Math.min(0.8,v.landed*0.4));bang(110,0.18,0.7*v.landed);
   if(v.landed>1.1&&!firstAir){firstAir=1;if(Math.random()<0.6)radio({cb:'gran',say:['Yee-haw! That\'s my grandkid!','Land it soft, sugar, land it soft!','Your grandpa would\'ve loved that one.'][Math.random()*3|0]})}}}
 if(zn&&v.onG&&Math.abs(fw)>4){const w=truck.wheels[Math.random()<.5?1:3];if(Math.random()<dt*(zn==='ford'?40:24))puff(zn==='ford'?0xd8f1f6:0x6b4a2c,zn==='ford'?2:1.3,w.st,tk.vx*0.4,tk.vz*0.4,0.6,zn==='ford'?3:1.2);
  const key2=zn+Math.round(sv/40);if(!said[key2]&&mode==='drive'){said[key2]=1;pop(zn==='ford'?'SPLOOSH!':'SPLAT!')}}
 if(gap&&mode==='drive'&&tk.y<gap.lip-(gap.kind===1?2.6:9)){if(gap.kind===1){pop('SPLASH!');for(let k=0;k<10;k++)puff(0xd8f1f6,2.4,V.set(tk.x,tk.y+1,tk.z),0,0,0.9,5);bang(300,0.5,1.4)}else{pop('CANYON!');bang(90,0.8,1.6)}tk.resp=gap.kind===1?1.1:1.4;tk.respS=gap.after;return off}
 if(L.stadium){const lim=RW+0.7;if(Math.abs(pr.d)>lim){const e=(Math.abs(pr.d)-lim)*Math.sign(pr.d);tk.x-=nx*e;tk.z-=nz*e;const vn=tk.vx*nx+tk.vz*nz;if(vn*Math.sign(pr.d)>0){tk.vx-=nx*vn*1.4;tk.vz-=nz*vn*1.4;if(Math.abs(vn)>5&&mode==='drive'){pop('CLANG!');bang(250,0.25,1.2);damage(truck,tk.x+nx*Math.sign(pr.d)*2,tk.z+nz*Math.sign(pr.d)*2,0.5)}}}}
 else if(Math.abs(pr.d)>70){const e=(Math.abs(pr.d)-70)*Math.sign(pr.d);tk.x-=nx*e;tk.z-=nz*e;tk.vx*=0.7;tk.vz*=0.7}
 if(!RD.loop&&tk.p<-150){respawn(0)}
 const rT=clamp(tk.w*fw*0.02,-0.34,0.34);tk.rv+=((rT-tk.roll)*30-tk.rv*1.9)*dt;tk.roll+=tk.rv*dt;
 const pT=clamp(-tk.aL*0.02+l*0.035,-0.22,0.18);tk.pv+=((pT-tk.pitch)*28-tk.pv*2.2)*dt;
 /* looks loose, drives tight: the body swings its tail out on its own spring, physics ignore it */
 const dT=tk.air<0.12?clamp(tk.w*clamp(Math.abs(fw),0,32)*0.022+tk.lt*0.03+(g&&gear===0&&fw<14&&fw>1?Math.sin(clock*9)*0.06:0),-0.45,0.45):tk.dv*0.6;tk.dvv=(tk.dvv||0)+((dT-(tk.dv||0))*22-(tk.dvv||0)*6.5)*dt;tk.dv=(tk.dv||0)+tk.dvv*dt;tk.pitch+=tk.pv*dt;
 if(mode==='drive')for(const h of HZ){h.cd-=dt;if(h.r&&h.cd<=0&&Math.abs(tk.y-h.g.position.y)<2.6&&hdist(h,tk)<h.r+1.3)hit(h)}
 return off}

/* ---------- rivals ---------- */
function rival(r,dt){const S=r.sp;
 if(mode==='drive'||mode==='done'){
  const i=sIdx(r.s);let vt=(L.stadium?Math.min(S.top,spec.top)*0.92:S.top*0.8)*r.skill;const ka=RD.KA[i];if(ka>0.004)vt=Math.min(vt,Math.sqrt((L.stadium?15:12)*r.skill/ka));
  const gap=r.s-tk.p;if(gap>70)vt*=0.8;else if(gap<-50)vt*=L.stadium?1.05:1.15;
  if(zoneAt(r.s,r.lane))vt*=S.mud?0.85:0.7;for(const g of RD.gaps){const a=g.a-r.s;if(a>0&&a<160)vt=Math.max(vt,g.kind===1?33:Math.min(S.top*0.98,42))}
  if(!RD.loop&&r.s>RD.len+60)vt=0;if(RD.loop&&mode==='done'&&r.s>total()+40)vt=0;
  r.laneT=r.base;if(Math.abs(r.s-tk.p)<9&&Math.abs(r.lane-tk.d)<3.4)r.laneT=clamp(tk.d+(r.lane>tk.d?3.8:-3.8),-RW+1.5,RW-1.5);
  for(const h of HZ){if(!h.r)continue;let ahead=h.s-r.s;if(RD.loop)ahead=((ahead%RD.len)+RD.len)%RD.len;if(ahead>0&&ahead<38){if(Math.abs(h.off-r.lane)<(h.len?h.len+2:3.4))r.laneT=h.off>0?-4:4}}
  if(r.air===0)r.v+=clamp(vt-r.v,-20*dt,S.acc*0.8*dt);
  for(const h of HZ){if(!h.r||h.soft)continue;if(r.cd<=0&&Math.abs(r.y-h.g.position.y)<2.4&&hdist(h,r)<h.r+1.2){r.v*=0.4;r.yv+=(Math.random()-.5)*9;damage(r.T,h.g.position.x,h.g.position.z,0.8);r.cd=1.2;if(Math.abs(r.s-tk.p)<35)bang(170,0.25,0.9)}}
 }else r.v=0;
 r.cd-=dt;
 const pl=r.lane;r.lane+=(r.laneT-r.lane)*Math.min(1,1.6*dt);r.lane=clamp(r.lane,L.stadium?-RW+1.2:-14,L.stadium?RW-1.2:14);
 r.s+=r.v*dt;r.lv=(r.lane-pl)/Math.max(dt,1e-3);const[x,z,p]=at(r.s,r.lane);r.x=x;r.z=z;
 r.yv+=(-r.yaw*14-r.yv*2.5)*dt;r.yaw+=r.yv*dt;
 r.h=p.h+Math.atan2(r.lv,Math.max(r.v,2))*0.9+r.yaw;
 const f0=Math.sin(r.h),f1=Math.cos(r.h);vertical(r,dt,f0,f1,f1,-f0);if(r.air>0)r.pg+=0.12*dt;
 const gp=gapAt(RD.loop?((r.s%RD.len)+RD.len)%RD.len:r.s);if(gp&&r.y<gp.lip-6){r.s=gp.after;r.v=14;place0(r,r.s,r.base)}
 const rT=clamp(-r.lv*0.05-r.yv*0.03,-0.22,0.22);r.rv+=((rT-r.roll)*34-r.rv*2.8)*dt;r.roll+=r.rv*dt;
 const T=r.T;T.root.position.set(r.x,r.y,r.z);T.root.rotation.set(r.pg,r.h,r.rz);T.body.rotation.z=r.roll;
 T.wheels.forEach(w=>{w.sp.rotation.x+=r.v/S.r*dt;if(w.front)w.st.rotation.y=clamp(r.lv*0.08,-0.4,0.4)});
 T.beam.visible=W.lights>0.5;
 shadowAt(T,r.x,r.z,r.h,r.y);
 if(T.open)T.hood.rotation.x=-(0.55+0.3*Math.sin(clock*17+r.s)*clamp(r.v/25,0,1));
}
function shadowAt(T,x,z,h,y){const gy=H(x,z),f0=Math.sin(h),f1=Math.cos(h);T.shadow.position.set(x,gy,z);T.shadow.rotation.set(Math.atan2(H(x-f0*1.6,z-f1*1.6)-H(x+f0*1.6,z+f1*1.6),3.2),h,Math.atan2(H(x+f1,z-f0)-H(x-f1,z+f0),2));T.shm.opacity=0.28/(1+Math.max(0,y-gy)*0.4)}
function bumps(){for(const r of RIV){const dx=r.x-tk.x,dz2=r.z-tk.z,f0=Math.sin(tk.h),f1=Math.cos(tk.h),al=dx*f0+dz2*f1,sd=dx*f1-dz2*f0,reach=(spec.L+r.sp.L)/2;
 if(Math.abs(al)>=reach||Math.abs(sd)>=2.35||Math.abs(tk.y-r.y)>1.4)continue;
 const pa=reach-Math.abs(al),ps=2.35-Math.abs(sd);let nx,nz;if(ps<pa){const s=Math.sign(sd)||1;nx=f1*s;nz=-f0*s}else{const s=Math.sign(al)||1;nx=f0*s;nz=f1*s}
 const p=smp(r.s),tx=Math.sin(p.h),tz=Math.cos(p.h),qx=Math.cos(p.h),qz=-Math.sin(p.h);
 const push=Math.min(pa,ps)*0.5;tk.x-=nx*push;tk.z-=nz*push;r.lane+=(nx*qx+nz*qz)*push;r.s+=(nx*tx+nz*tz)*push;
 const rvx=Math.sin(r.h)*r.v,rvz=Math.cos(r.h)*r.v,rel=(tk.vx-rvx)*nx+(tk.vz-rvz)*nz;
 if(rel>0){tk.vx-=nx*rel*0.85;tk.vz-=nz*rel*0.85;r.v=Math.max(0,r.v+(nx*tx+nz*tz)*rel*0.7);r.lane+=(nx*qx+nz*qz)*rel*0.18;r.yv+=(Math.random()-.5)*rel*0.7;tk.w+=(Math.random()-.5)*rel*0.12;
  if(rel>2.5&&r.cd<=0&&mode==='drive'){r.cd=0.7;const mx=(tk.x+r.x)/2,mz=(tk.z+r.z)/2,a=clamp(rel/12,0.25,1);damage(truck,mx,mz,a);damage(r.T,mx,mz,a);pop(rel>8?'BANG!':'BUMP!');shake=Math.min(1,rel*0.08);bang(150,0.25,clamp(rel/7,0.5,1.8));hits++}}}}

/* ---------- frame ---------- */
function drivetrain(dt,fw,g,air){
 const sp=Math.abs(fw)/spec.top;let tgt=800+sp/GRR[gear]*5000;
 if(gear===0&&g&&!air)tgt=Math.max(tgt,2800+sp*9000);if(air&&g)tgt=6200;if(!g)tgt=Math.max(700,tgt*0.97);
 if(mode==='garage')tgt=btn.rev||key.gas?5600:680;
 if(mode!=='garage'&&gear<3&&800+sp/GRR[gear]*5000>5700&&!air){gear++;shiftT=0.14;if(g){bang(700,0.08,0.9);puff(0xff7a22,1.5,truck.pipe,tk.vx*0.7,tk.vz*0.7,0.3)}}
 else if(gear>0&&800+sp/GRR[gear-1]*5000<4500)gear--;
 rpm+=(clamp(tgt,660,6300)-rpm)*Math.min(1,(g||btn.rev?9:5)*dt);if(shiftT>0){shiftT-=dt;rpm-=1800*dt*6}
 return clamp(rpm,640,6400)}
let ltT=6,thunder=0,airCam=0;
function frame(dt){
 clock+=dt;
 const live=mode==='drive'&&!(tk.resp>0),now=performance.now();
 const useTilt=tiltOn&&now-tiltSeen<600&&!pad.on;
 if(mode==='drive'&&tiltOn&&tiltAsked&&now-tiltAsked>1600){if(now-tiltSeen>1500&&coarse)note(tiltMsg);tiltAsked=0}
 if(useTilt&&p0===null)p0=tilt.p;
 const ks=(key.right?1:0)-(key.left?1:0),kl=(key.fwd?1:0)-(key.back?1:0);
 let ts=0,tl=0,ag=null,ab=null;
 if(live){if(pad.on){ts=pad.s;tl=pad.l}else if(useTilt){ts=clamp(dz(tilt.s,2.5*DEG)/(22*DEG),-1,1);tl=clamp(dz(p0-tilt.p,3*DEG)/(18*DEG),-1,1)}else{ts=ks;tl=kl}}
 if(window.BB&&BB.auto&&live){const a=BB.auto();ts=a.s;tl=a.l||0;if(a.g!=null)ag=a.g;if(a.b!=null)ab=a.b}
 const rate=pad.on?22:useTilt?14:6;airAssist=!useTilt&&!kl;ctl.s+=(ts-ctl.s)*Math.min(1,rate*dt);ctl.l+=(tl-ctl.l)*Math.min(1,rate*dt);
 ctl.g=live&&(ag!=null?ag:(key.gas||btn.g))?1:0;ctl.b=live&&(ab!=null?ab:(key.brake||btn.b))?1:0;if(mode==='done'){ctl.g=0;ctl.b=1}
 const off=mode==='garage'?false:phys(dt);
 RIV.forEach(r=>rival(r,dt));if(mode!=='garage')bumps();
 HZ.forEach(h=>h.up(dt));SPIN.forEach((m,i)=>m.rotation.z+=dt*(1.2+i*0.3));FERRIS.forEach(f=>{f.rotation.z+=dt*0.25;f.children.forEach(q=>{if(q.userData.c)q.userData.c.rotation.z=-f.rotation.z-q.rotation.z})});
 avalancheStep(dt);
 if(mode==='count'){cnt-=dt;const c=Math.ceil(cnt-0.2);if(c!==lastCnt&&c>=0){lastCnt=c;pop(c>0?String(c):'GO!');bang(c>0?600:900,0.12,0.8)}if(cnt<=0.2){setMode('drive');if(tiltOn)p0=tilt.p}}
 if(mode==='drive'){raceT+=dt;if(!L.laps)tLeft-=dt;const all=[tk.p,...RIV.map(r=>r.s)];place=1+RIV.filter(r=>r.s>tk.p).length;
  for(const m of RD.cb){if(!cbDone[m.s+m.say]&&tk.p>=m.s){cbDone[m.s+m.say]=1;radio(m)}}
  if(tk.p>=total()){finPlace=place;end(true)}else if(!L.laps&&tLeft<=0){tLeft=0;end(false)}}
 if(radioT>0){radioT-=dt;if(radioT<=0)radio(null)}
 // weather and light
 const ww=weatherAt(mode==='garage'?0:RD.loop?0:tk.p);applyWx(ww,dt);
 if(W.storm>0.5&&mode!=='garage'){ltT-=dt;if(ltT<0){ltT=5+Math.random()*8;flashT=0.18;thunder=0.5+Math.random()*1.2}}
 if(thunder>0){thunder-=dt;if(thunder<=0)bang(55,1.6,2.2)}
 const fw=tk.fw||0,t=truck;t.root.visible=!(tk.resp>0);
 t.root.position.set(tk.x,tk.y,tk.z);t.root.rotation.set(tk.pg,tk.h+(tk.dv||0),tk.rz);
 t.body.rotation.z=tk.roll;t.body.rotation.x=tk.pitch;
 t.body.position.y=off&&tk.air===0?Math.sin(clock*23)*0.05*Math.min(1,Math.abs(fw)/10):0;
 t.ant.rotation.z=-tk.roll*3-tk.rv*0.15;t.ant.rotation.x=tk.pitch*3;
 const hot=L.fade?clamp(tk.heat-0.6,0,1):0;
 t.wheels.forEach(w=>{w.sp.rotation.x+=(w.front?fw:(ctl.g&&gear===0&&fw<14&&tk.air===0?fw+12:fw))/spec.r*dt;if(w.front)w.st.rotation.y=clamp(-ctl.s*0.5-(tk.dv||0)*1.1,-0.6,0.6);if(L.fade)w.hub.material=hot>0.15?glow(hot>0.6?0xff5a1e:0xc8401e):toon(spec.hub)});
 if(hot>0.3&&Math.random()<dt*hot*14){const w=t.wheels[Math.random()*4|0];puff(0x8a857c,1.2,w.st,tk.vx*0.5,tk.vz*0.5,0.6)}
 if(t.open)t.hood.rotation.x=-(0.55+0.3*Math.sin(clock*17)*clamp(Math.abs(fw)/25,0,1));
 shadowAt(t,tk.x,tk.z,tk.h,tk.y);
 // headlights
 const lit=W.lights>0.5&&mode!=='garage';head.intensity=lit?2.4:0;t.beam.visible=W.lights>0.5;if(lit){t.front.getWorldPosition(V);head.position.copy(V);head.target.position.set(V.x+Math.sin(tk.h)*30,V.y-2,V.z+Math.cos(tk.h)*30);head.target.updateMatrixWorld()}
 const air=tk.air>0.05,load=mode==='garage'?(btn.rev||key.gas?1:0):ctl.g*(shiftT>0?0.15:1);
 const rp=drivetrain(dt,fw,ctl.g,air);
 if(AC){VP.set(rp,load,1);overrun(dt,rp,ctl.g||(mode==='garage'&&(btn.rev||key.gas)));let nd=1e9,nr=null;for(const r of RIV){const d=Math.hypot(r.x-tk.x,r.z-tk.z);if(d<nd){nd=d;nr=r}}
  VR.set(nr?900+clamp(nr.v/nr.sp.top,0,1)*4200+Math.sin(clock*0.7)*300:800,nr&&nr.v>1?0.8:0.1,mode==='garage'?0.25:1/(1+nd/14));
  SQ.gain.setTargetAtTime(clamp((Math.abs(tk.dv||0)-0.1)*1.6+(Math.abs(tk.lt)-2.5)/9,0,0.45)+(ctl.g&&gear===0&&fw<12&&fw>1&&!air?0.25:0),AC.currentTime,0.05);
  const amb=L.stadium?0.16+0.1*Math.sin(clock*0.4)+(mode==='done'?0.15:0):W.rain*0.22+W.dust*0.3+W.snow*0.06+(L.wind?0.05:0);AMB.gain.setTargetAtTime(amb,AC.currentTime,0.3);AMBF.frequency.setTargetAtTime(L.stadium?650:W.dust>0.5?500:1600,AC.currentTime,0.3)}
 if(prevG&&!ctl.g&&fw>16){puff(0xff7a22,1.5,t.pipe,tk.vx*0.7,tk.vz*0.7,0.3);bang(900,0.09,1.2);setTimeout(()=>bang(1100,0.07,0.9),110)}prevG=ctl.g;
 const sp=Math.abs(fw);
 if(Math.random()<dt*(load?14:4))puff(0xe9e6df,1.2,t.pipe,tk.vx*0.7,tk.vz*0.7,0.75/(1+sp/6));
 const slide=Math.abs(tk.lt)>3||Math.abs(tk.dv||0)>0.15||(ctl.g&&gear===0&&fw<14&&fw>0.5);
 if(slide&&tk.air===0&&Math.random()<dt*14){const w=t.wheels[Math.random()<.5?1:3];puff(L.snow?0xffffff:L.col.road,0.8,w.st,tk.vx*0.55,tk.vz*0.55,0.6)}
 if(W.rain>0.5&&tk.air===0&&sp>10&&Math.random()<dt*20){const w=t.wheels[Math.random()<.5?1:3];puff(0xd8e6ee,1.1,w.st,tk.vx*0.5,tk.vz*0.5,0.4,1.6)}
 if(t.dm.all>2.4&&Math.random()<dt*6)puff(0x4a4540,1.6,t.hoodPt,tk.vx*0.8,tk.vz*0.8,0.7);
 PUFF.forEach(p=>{if(!p.m.visible)return;p.t+=dt;const k=p.t/p.life;if(k>=1){p.m.visible=false;return}const dc=p.m.position.distanceTo(cam.position);p.m.scale.setScalar((Math.sin(k*Math.PI)*p.size+0.15)*clamp((dc-2)/6,0,1));p.m.position.x+=p.v[0]*dt;p.m.position.y+=p.v[1]*dt;p.m.position.z+=p.v[2]*dt});
 // camera, with a pull-back and slow motion on big jumps
 const bigAir=mode==='drive'&&tk.air>0.45&&tk.y-H(tk.x,tk.z)>5;airCam+=((bigAir?1:0)-airCam)*Math.min(1,2.5*dt);
 slow=bigAir&&tk.air>0.6&&tk.vy>-9?0.5:1;
 if(mode==='garage'){orb+=dt*0.3;const rr=portrait?11:9;cam.position.set(tk.x+Math.sin(orb)*rr,tk.y+(portrait?3.6:3.1),tk.z+Math.cos(orb)*rr);cam.lookAt(tk.x,tk.y+(portrait?-1.4:0.4),tk.z);setFov(portrait?62:50)}
 else{const f0=Math.sin(tk.h),f1=Math.cos(tk.h),back=(portrait?11.5:9.5)+airCam*7,up=(portrait?6.6:3.9)+Math.min(sp,45)*0.045+airCam*4,ah=(portrait?6:5)+Math.min(sp,45)*0.34;V.set(tk.x-f0*back,tk.y+up,tk.z-f1*back);cp.lerp(V,1-Math.exp(-5*dt));
  const gy=H(cp.x,cp.z)+1.5;if(cp.y<gy)cp.y=gy;const lx=tk.x+f0*ah,lz=tk.z+f1*ah;lkY+=(clamp(H(lx,lz)-tk.y,-5,2)*0.5*(1-airCam)-lkY)*Math.min(1,3*dt);look.set(lx,tk.y+(portrait?-1.6:1.2)+lkY,lz);
  cam.position.copy(cp);if(shake>0.01){cam.position.x+=(Math.random()-.5)*shake;cam.position.y+=(Math.random()-.5)*shake}shake*=Math.exp(-4*dt);cam.lookAt(look);setFov(baseFov+Math.min(20,sp*0.42)+airCam*6,dt)}
 SKY.position.copy(cam.position);STARS.position.copy(cam.position);{const sd=W.sunD,n=Math.hypot(sd[0],sd[1],sd[2])||1;sun.position.set(tk.x+sd[0],tk.y+sd[1],tk.z+sd[2]);sun.target.position.set(tk.x,tk.y,tk.z);sun.target.updateMatrixWorld();DISC.position.set(cam.position.x+sd[0]/n*1900,cam.position.y+sd[1]/n*1900,cam.position.z+sd[2]/n*1900);DISC.lookAt(cam.position)}
 stepParticles(dt);
 if(mode!=='garage'){const tm=$('#timer');tm.textContent=(L.laps?raceT:tLeft).toFixed(1);tm.classList.toggle('low',!L.laps&&tLeft<10);$('#prog').style.width=clamp(tk.p/total(),0,1)*100+'%';$('#spd').firstChild.nodeValue=Math.round(sp*2.237);$('#gear').textContent=fw<-0.5?'R':gear+1;$('#place').textContent=`${ord(finPlace||place)} / ${1+RIV.length}`;
  let mt='';if(L.laps)mt=`LAP ${clamp(Math.floor(Math.max(0,tk.p)/RD.len)+1,1,L.laps)} / ${L.laps}`;else if(L.thin)mt=`${Math.round(9400+clamp((rY(tk.sp||0)-RD.ymin)/Math.max(1,RD.ymax-RD.ymin),0,1)*4700).toLocaleString('en-US')} FT · POWER ${Math.round((tk.pf||1)*100)}%`;else if(L.fade)mt=`BRAKES ${tk.heat>1?'FADING':tk.heat>0.6?'HOT':'OK'}`;else if(AV&&AV.on)mt=`AVALANCHE ${Math.max(0,Math.round(tk.p-AV.s))} M BEHIND`;
  const me=$('#meter');if(me.textContent!==mt)me.textContent=mt;me.classList.toggle('warn',L.fade?tk.heat>1:AV&&AV.on?tk.p-AV.s<60:false)}
 knob.style.transform=`translateX(${ctl.s*knobR}px)`;
 lines(sp);
}
let baseFov=60,lkY=0;
function setFov(f,dt){if(dt)f=cam.fov+(f-cam.fov)*Math.min(1,4*dt);if(Math.abs(cam.fov-f)>0.02){cam.fov=f;cam.updateProjectionMatrix()}}
function lines(v){sx.clearRect(0,0,Wd,Hh);if(v<20||mode!=='drive')return;const a=Math.min(.6,(v-20)/28),cx=Wd/2,cy=Hh*0.45,M=Math.hypot(Wd,Hh)/2;sx.strokeStyle=`rgba(255,255,255,${a})`;sx.lineWidth=2.2;sx.beginPath();for(let i=0;i<36;i++){const t=Math.random()*Math.PI*2,r0=M*(0.45+Math.random()*0.25);sx.moveTo(cx+Math.cos(t)*r0,cy+Math.sin(t)*r0);sx.lineTo(cx+Math.cos(t)*M*1.05,cy+Math.sin(t)*M*1.05)}sx.stroke()}
let Wd=1,Hh=1;
function size(){Wd=view.clientWidth;Hh=view.clientHeight;R.setSize(Wd,Hh,false);const asp=Wd/Hh;cam.aspect=asp;portrait=asp<0.9;baseFov=clamp(2*Math.atan(Math.tan(35*DEG)/asp)/DEG,56,84);cam.fov=baseFov;cam.updateProjectionMatrix();const d=Math.min(devicePixelRatio,2);sl.width=Wd*d;sl.height=Hh*d;sx.setTransform(d,0,0,d,0,0)}
const ro=new ResizeObserver(size);ro.observe(view);size();

/* ---------- input ---------- */
$('#prev').addEventListener('click',()=>setLevel(lv-1));$('#next').addEventListener('click',()=>setLevel(lv+1));
$('#drive').addEventListener('click',()=>start());$('#again').addEventListener('click',()=>start(true));
$('#nextl').addEventListener('click',()=>{setLevel(lv+1);start()});
$('#story').addEventListener('click',()=>comic(true));$('#letsgo').addEventListener('click',()=>comicDone(true));$('#skip').addEventListener('click',()=>comicDone(true));
$('#assist').addEventListener('change',e=>{assist=e.target.checked;save()});
$('#rg').addEventListener('click',()=>setMode('garage'));$('#back').addEventListener('click',()=>setMode('garage'));
$('#mute').addEventListener('click',()=>{setMute(!muted);if(!muted)audioInit()});
const padEl=$('#pad'),knob=$('#knob');let knobR=40;new ResizeObserver(()=>{knobR=Math.max(20,padEl.clientWidth/2-50)}).observe(padEl);
const SR=80;/* px of slide for full lock, measured from where the thumb lands */
function padMove(e){let d=e.clientX-pad.x0;if(Math.abs(d)>SR){pad.x0+=d-Math.sign(d)*SR;d=Math.sign(d)*SR}const u=Math.abs(d)<5?0:(d-Math.sign(d)*5)/(SR-5);pad.s=0.35*u+0.65*u*Math.abs(u);pad.l=0}
padEl.addEventListener('pointerdown',e=>{if(pad.down)return;padEl.setPointerCapture(e.pointerId);pad.id=e.pointerId;pad.x0=e.clientX;pad.down=1;pad.on=1;padMove(e);padEl.classList.add('on');e.preventDefault()});
padEl.addEventListener('pointermove',e=>{if(pad.down&&e.pointerId===pad.id)padMove(e)});
const padUp=e=>{if(e.pointerId!==pad.id)return;pad.on=0;pad.down=0;pad.s=pad.l=0;padEl.classList.remove('on')};padEl.addEventListener('pointerup',padUp);padEl.addEventListener('pointercancel',padUp);
for(const[id,k]of[['gas','g'],['brk','b'],['rev','rev']]){const el=$('#'+id);const on=e=>{if(k==='rev')audioInit();btn[k]=1;el.classList.add('on');e.preventDefault();try{el.setPointerCapture(e.pointerId)}catch(_){}},offF=()=>{btn[k]=0;el.classList.remove('on')};el.addEventListener('pointerdown',on);el.addEventListener('pointerup',offF);el.addEventListener('pointercancel',offF);el.addEventListener('lostpointercapture',offF);el.addEventListener('contextmenu',e=>e.preventDefault())}
const KM={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ArrowUp:'fwd',KeyW:'fwd',ArrowDown:'back',KeyS:'back',Space:'gas',KeyJ:'gas',ShiftLeft:'brake',ShiftRight:'brake',KeyK:'brake'};
addEventListener('keydown',e=>{const k=KM[e.code];if(!$('#comic').hidden)return;if(mode==='garage'){if(k==='gas'&&view.matches(':hover')){audioInit();key.gas=1;e.preventDefault()}return}if(k){key[k]=1;e.preventDefault()}if(e.code==='KeyR'){start(true);e.preventDefault()}});
addEventListener('keyup',e=>{const k=KM[e.code];if(k)key[k]=0});
addEventListener('blur',()=>{for(const k in key)key[k]=0});

if(/[?&]debug\b/.test(location.search))window.BB={tk,RIV,btn,setLevel,start,smp,at,proj,H,lvl:()=>L,rd:()=>RD,mode:()=>mode,stars:()=>stars,levels:LEVELS,hz:()=>HZ,unlock:v=>{unlockAll=!!v;card()},air:()=>airTot,info:()=>({raceT,tLeft,place,hits,airTot,p:tk.p,av:AV&&AV.s}),steps:1,noStory:1};
let startLv=nextLevel();{const m=/[?&]level=([\w-]+)/.exec(location.search);if(m){const i=LEVELS.findIndex(l=>l.id===m[1]);if(i>=0&&unlocked(i))startLv=i}}
setLevel(startLv);
let last=performance.now();
function loop(now){const rdt=Math.min(0.05,(now-last)/1000);last=now;const n=window.BB&&BB.steps!=null?BB.steps:1,fx=window.BB&&BB.fixed;for(let k=0;k<n;k++)frame((fx?1/60:rdt)*slow);R.render(scene,cam);requestAnimationFrame(loop)}
requestAnimationFrame(loop);
})();

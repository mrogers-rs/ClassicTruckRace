/* Backroad Bandits: playable prototype, levels 1-3. Needs three.js r128 loaded first and a <div id="view"> on the page. */
(function(){
'use strict';
const view=document.getElementById('view');
view.dataset.mode='garage';
view.insertAdjacentHTML('beforeend',`
<canvas id="lines"></canvas>
<div class="hud"><div class="chip" id="mis">Garage</div><div class="tools"><button class="tb" id="mute" aria-pressed="false">Sound on</button><button class="tb drv" id="back">Garage</button></div></div>
<div class="tbox drv"><div id="timer" class="out">0.0</div><div class="bar"><i id="prog"></i></div><div id="place" class="out">4th</div></div>
<div id="spd" class="out drv">0<small>MPH · <span id="gear">1</span></small></div>
<div id="keys" class="drv">←→ steer<br>↑↓ nose up / down in the air<br>Space gas · Shift brake<br>R restart</div>
<div id="tiltnote" class="drv" role="status"></div>
<div id="ctrl" class="drv"><div id="pad" aria-label="Steering: put your thumb down anywhere here and slide left or right"><i class="ar">◀</i><div id="knob"></div><i class="ar">▶</i><span>Slide to steer</span></div><div class="pedals"><button class="pedal" id="brk">Brake</button><button class="pedal" id="gas">Gas</button></div></div>
<div class="garage gar"><div class="gname"><button class="arr" id="prev" aria-label="Previous level">‹</button><div><small id="lnum"></small><b id="lname"></b><p id="ldesc"></p></div><button class="arr" id="next" aria-label="Next level">›</button></div>
<div class="ltruck"><span id="tname"></span><span id="lstars"></span></div>
<div id="tstats"></div><div class="grow"><button id="rev">Rev it</button><button class="go" id="drive">Drive</button></div>
<label class="tiltopt"><input type="checkbox" id="usetilt"> Steer by tilting the phone instead</label></div>
<div id="pop" class="out"></div>
<div id="res"><div><h2 id="rt"></h2><div class="stars" id="rs"></div><p id="rp"></p><button class="tb" id="nextl">Next level</button> <button class="tb" id="again">Run it again</button> <button class="tb" id="rg">Garage</button></div></div>
<div id="nogl" hidden><p>The 3D view needs WebGL and the three.js library, which did not load here.</p></div>`);
const $=s=>view.querySelector(s);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),sm=t=>t*t*(3-2*t);
const DEG=Math.PI/180,G=26,RW=7;
const TRUCKS=[
 {name:"Halvorsen Coyote '68",type:'suv',L:3.9,wb:2.3,r:0.5,c1:0xe8742e,c2:0xf4f1e8,c3:0xf4f1e8,hub:0xf4f1e8,spare:1,acc:17,top:44,grip:3.6,steer:2.6,st:[10,6,2,8]},
 {name:"Dunmore Roamer '74",type:'suv',L:4.7,wb:2.8,r:0.53,c1:0x2a9aa0,c2:0xf4f1e8,c3:0x14484c,hub:0xd5dade,acc:15.5,top:50,grip:3.2,steer:2.2,st:[8,10,2,10]},
 {name:"Granger Sidestep '79",type:'pickup',step:1,L:5.1,wb:3.1,r:0.47,c1:0xc8322b,c2:0xf2e6c8,c3:0xf2e6c8,hub:0xf2e6c8,acc:16,top:48,grip:3.0,steer:2.4,st:[9,8,1,9]},
 {name:"Stallworth Haymaker '61",type:'pickup',L:4.9,wb:3.0,r:0.45,c1:0xe8b632,c2:0x1d1b18,c3:0x1d1b18,hub:0xd23a2a,cf:0x1d1b18,acc:14,top:45,grip:3.9,steer:2.0,st:[7,7,4,8]}];
/* crest: [z, height, rise length, fall length]; creek: [z, depth, width]; gap: [z, half width]; mud: [z, length] */
const LEVELS=[
 {name:'Milk Run',area:'County Line',desc:'Rolling farm roads, wandering cows and five big crests. Get the milk to the co-op.',truck:0,limit:62,len:1500,seed:11,
  curve:[[26,110,0],[10,47,1]],roll:[[4,90,0],[2,37,2]],crest:[[190,3.6,30,40],[470,4.6,34,46],[760,5,34,50],[1060,4.2,30,45],[1330,5.6,38,55]],creek:[],land:7,
  col:{sky:0x9fd8e4,grass:0xa8c158,verge:0xb7b062,road:0xc39a62,rut:0x9b744a,rock:0x9a958c,fields:[0xe2c460,0xa97b4c,0x86b04a,0xc9d46a,0x739e3f,0xa8c158]},
  trees:{n:260,cone:0.3,col:0x5f9c3c},barns:4,mills:3,fence:1,
  haz:[['cow',300,1],['chick',415],['tractor',560],['bale',640,-1],['cow',900,-1],['bale',1190,1],['cow',1255,-1],['ufo',1420]]},
 {name:'Creek Crossing',area:'Bottomland',desc:'Mud flats after the storm. Splash through the creeks, then floor it over the washed-out bridge.',truck:1,limit:68,len:1600,seed:29,
  curve:[[20,90,0.5],[12,39,2]],roll:[[2.5,80,1],[1.5,29,0]],crest:[[250,3,30,35],[640,3.6,30,40],[1120,4,32,40]],creek:[[430,2.3,7],[880,2.6,8]],gap:[1390,6],mud:[[300,40],[720,50],[1010,35],[1250,45]],land:3.5,
  col:{sky:0xaed3d9,grass:0x7fae4f,verge:0x8a9a52,road:0x9a7650,rut:0x7a5a3a,rock:0x8d8a80,mud:0x5b3f26,water:0x4fb6c9,fields:[0x6f9e45,0x8dbb55,0x5e8b3d,0xa3c46a,0x76a24a,0x7fae4f]},
  trees:{n:320,cone:0.12,col:0x4f8a3a},barns:2,mills:1,fence:0,
  haz:[['pig',350],['pig',570],['bale',800,1],['cow',975,-1],['pig',1100],['outhouse',1290,1]]},
 {name:'Ridge Run',area:'Ridge Run',desc:'Gravel roads over pine ridges. Huge crests, rolling logs, loose boulders and elk.',truck:2,limit:74,len:1700,seed:47,
  curve:[[34,95,0],[14,41,1.5]],roll:[[11,120,0.4],[4,48,1]],crest:[[230,5,35,50],[520,6,40,55],[830,5.5,35,60],[1150,7,40,60],[1470,6,35,55]],creek:[],guards:[395,705,1000,1300],land:20,
  col:{sky:0xa7d3e8,grass:0x6f9a48,verge:0x8f8a62,road:0xb39a78,rut:0x8e7a5e,rock:0x9a958c,fields:null},
  trees:{n:560,cone:0.88,col:0x3f7f3a},barns:0,mills:0,fence:0,
  haz:[['rock',330,2.2],['log',470,1],['elk',640,-1],['rock',760,-3],['log',940,-1],['elk',1080,1],['rock',1225,1.6],['log',1385,1],['rock',1560,-2.4]]}];
const SL=['Power','Top speed','Grip','Rumble'];
let lv=0,L=LEVELS[0],spec=TRUCKS[0],stars={};
try{stars=JSON.parse(localStorage.getItem('bb-stars')||'{}')||{}}catch(e){stars={}}
function card(){const l=LEVELS[lv],t=TRUCKS[l.truck],s=stars[lv]||0;$('#lnum').textContent=`Level ${lv+1} of ${LEVELS.length} · ${l.area}`;$('#lname').textContent=l.name;$('#ldesc').textContent=l.desc;$('#tname').textContent=`${t.name} · ${l.limit} s limit`;$('#lstars').textContent='★'.repeat(s)+'☆'.repeat(3-s);$('#tstats').innerHTML=t.st.map((v,k)=>`<div class="st">${SL[k]}<i><b style="width:${v*10}%"></b></i></div>`).join('')}
card();
const coarse=matchMedia('(pointer:coarse)').matches;
const tiltBox=$('#usetilt');tiltBox.checked=false;
if(!('DeviceOrientationEvent' in window))tiltBox.parentNode.hidden=true;
if(!window.THREE){$('#nogl').hidden=false;$('#drive').disabled=true;return}

/* ---------- renderer ---------- */
const sl=$('#lines'),sx=sl.getContext('2d');
const R=new THREE.WebGLRenderer({antialias:true});
R.setPixelRatio(Math.min(devicePixelRatio,2));
view.prepend(R.domElement);
const scene=new THREE.Scene();
scene.background=new THREE.Color(0x9fd8e4);scene.fog=new THREE.Fog(0x9fd8e4,150,560);
const cam=new THREE.PerspectiveCamera(62,1,0.5,1500);
scene.add(new THREE.HemisphereLight(0xffffff,0x9a8656,0.6));
const sun=new THREE.DirectionalLight(0xffffff,0.8);sun.position.set(-40,90,25);scene.add(sun);
const gm=new THREE.DataTexture(new Uint8Array([95,95,95,255,180,180,180,255,255,255,255,255]),3,1,THREE.RGBAFormat);
gm.minFilter=gm.magFilter=THREE.NearestFilter;gm.generateMipmaps=false;gm.needsUpdate=true;
const MC={},toon=c=>MC[c]||(MC[c]=new THREE.MeshToonMaterial({color:c,gradientMap:gm}));
const INK=new THREE.MeshBasicMaterial({color:0x16130f,side:THREE.BackSide});
const T=0.045;
function add(p,g,c,x,y,z,sc){const m=new THREE.Mesh(g,typeof c==='number'?toon(c):c);m.position.set(x,y,z);if(sc){const o=new THREE.Mesh(g,INK);o.scale.set(sc[0],sc[1],sc[2]);m.add(o)}p.add(m);return m}
const box=(p,w,h,d,c,x,y,z,ol=1,s)=>add(p,s?new THREE.BoxGeometry(w,h,d,s[0],s[1],s[2]):new THREE.BoxGeometry(w,h,d),c,x,y,z,ol&&[(w+2*T)/w,(h+2*T)/h,(d+2*T)/d]);
const cyl=(p,r,h,c,x,y,z,ol=1,seg=16)=>add(p,new THREE.CylinderGeometry(r,r,h,seg),c,x,y,z,ol&&[(r+T)/r,(h+2*T)/h,(r+T)/r]);
const ball=(p,r,c,x,y,z,ol=1,d=1)=>{const k=(r+2*T)/r;return add(p,new THREE.IcosahedronGeometry(r,d),c,x,y,z,ol&&[k,k,k])};
let seed=11;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
const hash=(x,y,z)=>{const v=Math.sin(x*12.9898+y*78.233+z*37.719)*43758.5453;return v-Math.floor(v)-0.5};

/* ---------- terrain ---------- */
const rx0=z=>{let x=0;for(const[a,l,p]of L.curve)x+=a*(Math.sin(z/l+p)-Math.sin(p));return x};
/* the road runs straight through every jump, so you land where the road is: bends are faded out
   of each jump zone (never sharpened) and the road is rebuilt from that, one metre at a time */
const RX0=-300;
function roadTable(){if(L._rt)return L._rt;const zs=L.crest.map(([c,,u,d])=>[c-u*0.7,c+d+50]);
 for(const g of L.guards||[])zs.push([g-14,g+34]);if(L.gap)zs.push([L.gap[0]-L.gap[1]-30,L.gap[0]+L.gap[1]+35]);
 const n=L.len+800,t=new Float32Array(n),R=35;let x=rx0(RX0),sl=rx0(RX0+0.5)-rx0(RX0-0.5);
 for(let i=0;i<n;i++){const z=RX0+i;t[i]=x;let w=0;for(const[a,b]of zs)w=Math.max(w,sm(clamp((z-a+R)/R,0,1))*sm(clamp((b+R-z)/R,0,1)));
  sl+=((rx0(z+1)-2*rx0(z)+rx0(z-1))+(rx0(z+0.5)-rx0(z-0.5)-sl)/75)*(1-w);x+=sl}
 /* take out the overall slant the straightened jumps add up to (a straight-line correction adds no bend) */
 let m=0,c=0,k=0,sz=0,sx=0,szz=0,szx=0;for(let i=-RX0;i<=L.len-RX0;i++){const z=RX0+i;k++;sz+=z;sx+=t[i];szz+=z*z;szx+=z*t[i]}
 m=(k*szx-sz*sx)/(k*szz-sz*sz);c=(sx-m*sz)/k;for(let i=0;i<n;i++)t[i]-=m*(RX0+i)+c;
 return L._rt=t}
const rx=z=>{const t=roadTable(),u=z-RX0,i=Math.floor(u);if(i<0)return t[0];if(i>=t.length-1)return t[t.length-1];return t[i]+(t[i+1]-t[i])*(u-i)};
const rd=z=>rx(z+0.5)-rx(z-0.5);
const nrm=z=>{const d=rd(z),l=Math.hypot(1,d);return[1/l,-d/l]};
function base(z){let h=0;for(const[a,l,p]of L.roll)h+=a*(Math.sin(z/l+p)-Math.sin(p));
 for(const[c,hh,u,d]of L.crest){if(z>c-u&&z<=c)h+=hh*Math.pow((z-c+u)/u,1.6);else if(z>c&&z<c+d)h+=hh*Math.pow(1-(z-c)/d,2)}
 for(const g of L.guards||[]){const u=z-(g-6);if(u>0&&u<6)h+=1.1*Math.pow(u/6,1.6)}
 if(L.gap){const u=z-(L.gap[0]-L.gap[1]-9);if(u>0&&u<9)h+=1.6*Math.pow(u/9,1.6)}
 return h*sm(clamp((z-20)/90,0,1))}
function cr(z){let h=0;for(const[c,dp,w]of L.creek)h-=dp*Math.exp(-(((z-c)/w)**2));if(L.gap){const u=L.gap[1]+1-Math.abs(z-L.gap[0]);if(u>0)h-=6*Math.min(1,u)}return h}
const rH=z=>base(z)+cr(z);
const land=(x,z)=>L.land*(0.55*Math.sin(x/53+z/97)+0.35*Math.sin(x/23-z/41+1)+0.4*Math.sin(z/150+x/90));
function H(x,z){const d=Math.abs(x-rx(z)),t=sm(clamp((d-RW-3)/32,0,1)),b=base(z);return b+(land(x,z)-b*0.5)*t+cr(z)}
function zoneAt(x,z){if(Math.abs(x-rx(z))>RW+1)return null;for(const[c,,w]of L.creek)if(Math.abs(z-c)<w*0.9)return'ford';for(const[a,n]of L.mud||[])if(z>a&&z<a+n)return'mud';return null}

/* ---------- world building ---------- */
let world=null,HZ=[],MILLS=[];
const D=new THREE.Object3D();D.rotation.order='YXZ';
function inst(geo,c,n,ol){const m=new THREE.InstancedMesh(geo,toon(c),n);m.frustumCulled=false;world.add(m);let o=null;if(ol){o=new THREE.InstancedMesh(geo,INK,n);o.frustumCulled=false;world.add(o)}return{m,o,i:0}}
function put(I,x,y,z,ry,s,os,rx2){D.position.set(x,y,z);D.rotation.set(rx2||0,ry||0,0);s=s||[1,1,1];D.scale.set(s[0],s[1],s[2]);D.updateMatrix();I.m.setMatrixAt(I.i,D.matrix);if(I.o){const q=Array.isArray(os)?os:[os||1.1,os||1.1,os||1.1];D.scale.set(s[0]*q[0],s[1]*q[1],s[2]*q[2]);D.updateMatrix();I.o.setMatrixAt(I.i,D.matrix)}I.i++}
const fin=(...a)=>a.forEach(I=>{I.m.count=I.i;if(I.o)I.o.count=I.i});
function ribbon(hw,dy,c,off,z0,z1,step){off=off||0;z0=z0==null?-140:z0;z1=z1==null?L.len+260:z1;step=step||2.5;const P=[],I=[];let i=0;
 for(let z=z0;z<=z1+0.01;z+=step,i++){const[nx,nz]=nrm(z),x=rx(z)+nx*off,zz=z+nz*off,y=rH(z)+dy;P.push(x-nx*hw,y,zz-nz*hw,x+nx*hw,y,zz+nz*hw);if(i){const a=(i-1)*2;I.push(a,a+2,a+1,a+1,a+2,a+3)}}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setIndex(I);g.computeVertexNormals();const m=new THREE.Mesh(g,typeof c==='number'?toon(c):c);world.add(m);return m}
function banner(txt){const c=document.createElement('canvas');c.width=512;c.height=96;const t=new THREE.CanvasTexture(c);const draw=()=>{const g=c.getContext('2d');g.fillStyle='#16130f';g.fillRect(0,0,512,96);for(let i=0;i<32;i++){g.fillStyle=i%2?'#fff':'#16130f';g.fillRect(i*16,0,16,12);g.fillStyle=i%2?'#16130f':'#fff';g.fillRect(i*16,84,16,12)}g.fillStyle='#f2b632';g.font='60px Bangers, Impact, sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(txt,256,50);t.needsUpdate=true};draw();if(document.fonts)document.fonts.load('60px Bangers').then(draw).catch(()=>{});return t}
function arch(z,txt){const g=new THREE.Group(),hw=RW+1.6;for(const x of[-hw,hw])box(g,0.6,9,0.6,0xe2432b,x,3.5,0);const bm=new THREE.MeshBasicMaterial({map:banner(txt)}),geo=new THREE.BoxGeometry(hw*2+0.6,1.9,0.35),rm=toon(0xe2432b),m=new THREE.Mesh(geo,[rm,rm,rm,rm,bm,bm]);m.position.y=7.2;const o=new THREE.Mesh(geo,INK);o.scale.set(1.01,1.08,1.4);m.add(o);g.add(m);g.position.set(rx(z),rH(z),z);g.rotation.y=Math.atan2(rd(z),1);world.add(g)}
const wet=z=>L.creek.some(([c,,w])=>Math.abs(z-c)<w*1.6)||(L.gap&&Math.abs(z-L.gap[0])<L.gap[1]+5);
function waterMat(){return new THREE.MeshToonMaterial({color:L.col.water||0x4fb6c9,gradientMap:gm,transparent:true,opacity:0.86})}
function buildWorld(){
 if(world){scene.remove(world);world.traverse(o=>{if(o.geometry)o.geometry.dispose()})}
 world=new THREE.Group();scene.add(world);HZ=[];MILLS=[];seed=L.seed;
 scene.background.setHex(L.col.sky);scene.fog.color.setHex(L.col.sky);
 // ground
 const gw=700,gl=L.len+560,g=new THREE.PlaneGeometry(gw,gl,140,Math.round(gl/5));g.rotateX(-Math.PI/2);g.translate(0,0,L.len/2);
 const pa=g.attributes.position;for(let i=0;i<pa.count;i++){const x=pa.getX(i),z=pa.getZ(i),d=Math.abs(x-rx(z));pa.setY(i,H(x,z)-(d<RW+1.6?0.4:0))}
 g.computeVertexNormals();const nm=g.attributes.normal,cols=new Float32Array(pa.count*3),C=new THREE.Color();
 for(let i=0;i<pa.count;i++){const x=pa.getX(i),z=pa.getZ(i),d=Math.abs(x-rx(z));let c=L.col.grass;
  if(d<RW+3.5)c=L.col.verge;else if(L.col.fields&&d>26){const cx=Math.floor((x+2000)/78),cz=Math.floor((z+2000)/96),k=Math.abs(Math.floor(hash(cx,cz,3)*1000))%L.col.fields.length;c=L.col.fields[k]}
  if(nm.getY(i)<0.88)c=L.col.rock;C.setHex(c).multiplyScalar(0.95+hash(x,z,1)*0.08);cols[i*3]=C.r;cols[i*3+1]=C.g;cols[i*3+2]=C.b}
 g.setAttribute('color',new THREE.BufferAttribute(cols,3));world.add(new THREE.Mesh(g,new THREE.MeshToonMaterial({vertexColors:true,gradientMap:gm})));
 // road: dirt with ruts
 ribbon(RW+2.4,0.03,L.col.verge);ribbon(RW,0.06,L.col.road);
 for(const o of[-4.3,-2.5,2.5,4.3])ribbon(0.32,0.08,L.col.rut,o);
 for(const[a,n]of L.mud||[])ribbon(RW-0.3,0.1,L.col.mud,0,a,a+n,2);
 for(const g2 of L.guards||[]){ribbon(RW,0.12,0x3b3836,0,g2-1.6,g2,0.4);for(let k=-6;k<=6;k+=1.2)ribbon(0.12,0.16,0xd5dade,k,g2-1.6,g2,0.4)}
 // water: fords and the bridge gap
 for(const[c,,w]of L.creek){const m=new THREE.Mesh(new THREE.PlaneGeometry(700,w*3.4),waterMat());m.rotation.x=-Math.PI/2;m.position.set(0,rH(c)+0.45,c);world.add(m)}
 if(L.gap){const[c,hw]=L.gap,m=new THREE.Mesh(new THREE.PlaneGeometry(700,hw*2+4),waterMat());m.rotation.x=-Math.PI/2;m.position.set(0,rH(c)+1.4,c);world.add(m);
  ribbon(RW-1.2,0.14,0x8a6238,0,c-hw-14,c-hw-0.2,1);ribbon(RW-1.2,0.14,0x8a6238,0,c+hw+0.2,c+hw+10,1);
  for(const e of[-1,1])for(const s of[-1,1]){const z=c+e*(hw+0.3),[nx,nz]=nrm(z),p=cyl(world,0.35,7,0x6b4a2c,rx(z)+nx*s*(RW-0.8),rH(z-e*1)-3,z+nz*s*(RW-0.8),1,8);p.rotation.z=e*0.08}
  arch(c-70,'BRIDGE OUT · FLOOR IT')}
 // fences
 if(L.fence){const post=inst(new THREE.BoxGeometry(0.22,1.3,0.22),0x8a6238,800,1),rail=inst(new THREE.BoxGeometry(0.09,0.13,6),0xb98d5c,1600,1),gaps=L.haz.map(h=>h[1]);
  for(let z=-40;z<L.len+60;z+=6){if(gaps.some(c=>Math.abs(z-c)<16))continue;for(const sd of[-1,1]){const[nx,nz]=nrm(z),x=rx(z)+nx*sd*12,zz=z+nz*sd*12;put(post,x,H(x,zz)+0.55,zz,0,0,[1.45,1.07,1.45]);const[mx,mz]=nrm(z+3),x2=rx(z+3)+mx*sd*12,z2=z+3+mz*sd*12,ry=Math.atan2(rd(z+3),1),pt=-Math.atan2(H(rx(z+6)+mx*sd*12,z+6)-H(x,zz),6);for(const h of[0.55,1.0])put(rail,x2,H(x2,z2)+h,z2,ry,0,[2,1.7,1.01],pt)}}fin(post,rail)}
 // trees
 const tr=L.trees,trunk=inst(new THREE.CylinderGeometry(0.28,0.4,2.4,6),0x7a5230,tr.n,0),leaf=inst(new THREE.IcosahedronGeometry(2.3,0),tr.col,tr.n,1),cone=inst(new THREE.ConeGeometry(1.7,5.6,7),0x3a7438,tr.n,1);
 for(let k=0;k<tr.n;k++){const z=-90+rnd()*(L.len+260),sd=rnd()<.5?-1:1,off=15+rnd()*rnd()*170,x=rx(z)+sd*off,s=0.8+rnd()*0.9;if(wet(z)&&off<60)continue;const y=H(x,z);put(trunk,x,y+1.1*s,z,0,[s,s,s]);if(rnd()>tr.cone)put(leaf,x,y+3.8*s,z,rnd()*3,[s,s*0.9,s],1.1);else put(cone,x,y+4.5*s,z,0,[s,s*1.15,s],1.09)}
 fin(trunk,leaf,cone);
 // distant hills and clouds
 for(let k=0;k<14;k++){const z=-200+k*(L.len+400)/14,sd=k%2?-1:1,r=80+rnd()*80,h=ball(world,r,[0x7fa64a,0x93b552,0x6c9442][k%3],rx(z)+sd*(300+rnd()*160),L.land*0.5,z,1,2);h.scale.y=0.4}
 const CM=new THREE.MeshToonMaterial({color:0xffffff,gradientMap:gm,fog:false}),CI=new THREE.MeshBasicMaterial({color:0x16130f,side:THREE.BackSide,fog:false});
 for(let k=0;k<18;k++){const g3=new THREE.Group(),n=3+(k%3);for(let j=0;j<n;j++){const r=7+rnd()*6,geo=new THREE.IcosahedronGeometry(r,1),m=new THREE.Mesh(geo,CM);m.position.set(j*9-n*4,rnd()*4,rnd()*6);const o=new THREE.Mesh(geo,CI);o.scale.setScalar(1.05);m.add(o);g3.add(m)}g3.scale.y=0.6;g3.position.set((k%2?-1:1)*(90+rnd()*300),95+rnd()*45,-150+k*(L.len+300)/18);world.add(g3)}
 // farm buildings
 for(let k=0;k<L.barns;k++){const z=(k+0.6)*L.len/(L.barns+0.3),sd=k%2?1:-1;barn(z,sd)}
 for(let k=0;k<L.mills;k++){const z=(k+0.35)*L.len/L.mills,sd=k%2?-1:1;mill(z,sd)}
 arch(0,'START');arch(L.len,'FINISH');
 for(const h of L.haz)HMAKE[h[0]](h[1],h[2]);
}
function barn(z,sd){const g=new THREE.Group();box(g,9,8,12,0xb8322a,0,2,0);const tri=box(g,6.36,6.36,11.9,0xb8322a,0,6,0);tri.rotation.z=Math.PI/4;for(const s of[-1,1]){const r=box(g,6.9,0.35,12.8,0x3b3330,s*2.3,8.4,0);r.rotation.z=-s*Math.PI/4}
 box(g,4.2,4.6,0.1,0xf3efe6,0,2.3,6.03,0);box(g,3.5,3.9,0.12,0xb8322a,0,2.0,6.06,0);box(g,1.6,1.6,0.12,0xf3efe6,0,7.4,6.04,0);
 const x=rx(z)+sd*34;g.position.set(x,H(x,z)-0.5,z);g.rotation.y=sd*Math.PI/2+0.3;world.add(g);const s=new THREE.Group();cyl(s,2.2,15,0xd8d4cc,0,5.5,0);ball(s,2.2,0x9aa6ad,0,13,0,1,2);s.position.set(x,H(x,z+11)-0.5,z+11);world.add(s)}
function mill(z,sd){const g=new THREE.Group();cyl(g,0.3,15,0x9aa0a6,0,5.5,0,1,6);const hub=new THREE.Group();hub.position.set(0,13,0.6);g.add(hub);for(let k=0;k<8;k++){const p=new THREE.Group();p.rotation.z=k*Math.PI/4;box(p,0.5,2.8,0.08,0xe9e4da,0,1.7,0);hub.add(p)}box(g,0.2,1.2,2.4,0xe2432b,0,13,-1.4);const x=rx(z)+sd*28;g.position.set(x,H(x,z),z);g.rotation.y=Math.PI;world.add(g);MILLS.push(hub)}

/* ---------- hazards ---------- */
const near=(gp,y)=>Math.abs(tk.y-y)<2.4;
function cowMesh(g,c,elk){const k=c||0xf6f3ec;box(g,1.1,1.0,2.1,k,0,1.35,0);if(!elk){box(g,1.14,0.55,0.7,0x1d1b18,0,1.5,0.3,0);box(g,1.14,0.5,0.5,0x1d1b18,0,1.3,-0.7,0)}box(g,0.62,0.62,0.78,k,0,1.75,1.35);box(g,0.52,0.3,0.2,elk?0x3b2a1c:0xf0a3a8,0,1.6,1.78,0);
 if(elk){for(const x of[-1,1]){box(g,0.1,0.9,0.1,0xe9dcc0,x*0.3,2.45,1.2,0);box(g,0.5,0.1,0.1,0xe9dcc0,x*0.5,2.75,1.2,0);box(g,0.1,0.4,0.1,0xe9dcc0,x*0.7,2.95,1.2,0)}}else for(const x of[-.3,.3])box(g,0.12,0.25,0.12,0xf4f1e8,x,2.15,1.2,0);
 const legs=[];for(const x of[-.35,.35])for(const z of[.7,-.7])legs.push(box(g,0.22,0.85,0.22,k,x,0.42,z));return legs}
const HMAKE={
 cow(z,sd,elk){const g=new THREE.Group(),legs=cowMesh(g,elk?0x8a5a33:0,elk);if(elk)g.scale.setScalar(1.25);world.add(g);const sp=elk?4.2:2.8;const h={g,r:1.6,txt:elk?'WHOA, ELK!':'MOO!',cd:0,
  reset(){h.st=0;h.x=rx(z)+sd*15;h.trig=85+rnd()*35;g.rotation.y=sd*0.6;h.up(0)},
  up(dt){if(h.st===0&&lead()>z-h.trig)h.st=1;if(h.st===1){h.x-=sd*sp*dt;g.rotation.y=-sd*Math.PI/2;legs.forEach((l,i)=>l.rotation.x=Math.sin(clock*9+i*Math.PI)*0.5);if((h.x-rx(z))*sd<-15)h.st=2}g.position.set(h.x,H(h.x,z),z)}};HZ.push(h)},
 elk(z,sd){HMAKE.cow(z,sd,1)},
 pig(z){const g=new THREE.Group();box(g,0.9,0.8,1.4,0xf0a3a8,0,0.75,0);box(g,0.6,0.55,0.4,0xf0a3a8,0,0.85,0.85);box(g,0.36,0.28,0.12,0xd97d88,0,0.8,1.1,0);const legs=[];for(const x of[-.28,.28])for(const zz of[.45,-.45])legs.push(box(g,0.18,0.45,0.18,0xf0a3a8,x,0.23,zz));world.add(g);
  const h={g,r:1.2,txt:'OINK!',cd:0,reset(){h.st=0;h.z=z;h.ph=rnd()*6;h.up(0)},up(dt){if(h.st===0&&lead()>z-70)h.st=1;if(h.st===1&&h.z<z+280){h.z+=7.5*dt;legs.forEach((l,i)=>l.rotation.x=Math.sin(clock*16+i*Math.PI)*0.6)}const x=rx(h.z)+Math.sin(h.z/9+h.ph)*4;g.position.set(x,H(x,h.z),h.z);g.rotation.y=Math.atan2(rd(h.z)+Math.cos(h.z/9+h.ph)*0.44,1)}};HZ.push(h)},
 bale(z,sd,log){const g=new THREE.Group(),r=log?0.55:0.95,m=cyl(g,r,log?7:1.5,log?0x8a5a33:0xe6c25a,0,0,0,1,14);m.rotation.x=Math.PI/2;if(log){for(const e of[-1,1]){const c2=cyl(g,r*0.8,0.06,0xd9b98a,0,0,e*3.52,0,14);c2.rotation.x=Math.PI/2}}else box(g,0.2,1.92,1.52,0xc9a23e,0,0,0,0);world.add(g);
  const h={g,r:log?1.3:1.4,len:log?3.5:0,txt:log?'TIMBER!':'THUD!',cd:0,reset(){h.st=0;h.x=rx(z)+sd*34;h.up(0)},up(dt){if(h.st===0&&lead()>z-105)h.st=1;if(h.st===1){const v=-sd*(log?8:10);h.x+=v*dt;g.rotation.z-=v/r*dt;if((h.x-rx(z))*sd<-40)h.st=2}g.position.set(h.x,H(h.x,z)+r,z);g.rotation.y=Math.atan2(rd(z),1)}};HZ.push(h)},
 log(z,sd){HMAKE.bale(z,sd,1)},
 rock(z,off){const g=new THREE.Group(),m=ball(g,1.5,0x8f8a82,0,0.9,0,1,0);m.scale.set(1.2,0.85,1);m.rotation.y=rnd()*3;ball(g,0.7,0x7d7870,1.3,0.4,0.6,1,0);world.add(g);const x=rx(z)+off;g.position.set(x,H(x,z),z);HZ.push({g,r:1.7,txt:'CLONK!',cd:0,reset(){},up(){}})},
 tractor(z0){const g=new THREE.Group();box(g,1.5,1.1,2.6,0x3f8f3a,0,1.25,0.3);box(g,1.1,0.4,1.4,0x3f8f3a,0,1.9,0.9);box(g,0.25,1.1,0.25,0x2b2a28,0.3,2.4,1.3);box(g,1.7,0.1,1.6,0xf2c230,0,3.0,-0.7);for(const x of[-.75,.75])for(const z of[-.05,-1.35])box(g,0.08,1.2,0.08,0x2b2a28,x,2.4,z,0);
  const W=[];for(const x of[-1.15,1.15]){const w=new THREE.Group();w.position.set(x,1.0,-0.7);const t=cyl(w,1.0,0.6,0x24211e,0,0,0,1,16);t.rotation.z=Math.PI/2;const hb=cyl(w,0.5,0.64,0xf2c230,0,0,0,0,10);hb.rotation.z=Math.PI/2;box(w,0.66,0.18,0.9,0x24211e,0,0,0,0);g.add(w);W.push(w)}
  for(const x of[-.8,.8]){const t=cyl(g,0.48,0.35,0x24211e,x,0.48,1.3,1,12);t.rotation.z=Math.PI/2}world.add(g);g.rotation.order='YXZ';
  const h={g,r:2.2,txt:'CRUNCH!',cd:0,reset(){h.st=0;h.z=z0-90;h.up(0)},up(dt){if(h.st===0&&lead()>h.z-230)h.st=1;if(h.st===1&&h.z<L.len-30){h.z+=6.5*dt;W.forEach(w=>w.rotation.x+=6.5*dt)}const x=rx(h.z)-3.2;g.position.set(x,H(x,h.z),h.z);g.rotation.y=Math.atan2(rd(h.z),1);g.rotation.x=Math.atan2(H(x,h.z-1.5)-H(x,h.z+1.5),3)}};HZ.push(h)},
 chick(z0){const C=[];for(let k=0;k<10;k++){const g=new THREE.Group();box(g,0.42,0.4,0.55,0xffffff,0,0.35,0);box(g,0.1,0.18,0.18,0xe2432b,0,0.63,0.18,0);box(g,0.1,0.08,0.14,0xf2b632,0,0.5,0.34,0);world.add(g);C.push({g})}
  const h={g:new THREE.Object3D(),r:0,said:0,reset(){h.said=0;C.forEach((c,k)=>{c.x=rx(z0)+(k%5-2)*2.4;c.z=z0+(k>4?3:-3)+rnd()*2;c.y=0;c.vy=0;c.vx=0;c.vz=0;c.st=0;c.g.rotation.y=rnd()*6;c.g.position.set(c.x,H(c.x,c.z),c.z)})},
  up(dt){C.forEach(c=>{let nr=null,nd=1e9;for(const p of racers()){const d=Math.hypot(c.x-p.x,c.z-p.z);if(d<nd){nd=d;nr=p}}if(nd<24&&c.y<=0){c.st=1;c.vy=3+rnd()*3;const s=c.x>=nr.x?1:-1;c.vx=s*(5+rnd()*5);c.vz=2+rnd()*4;c.g.rotation.y=Math.atan2(c.vx,c.vz);if(!h.said&&Math.hypot(c.x-tk.x,c.z-tk.z)<16){h.said=1;pop('BAWK!')}}
   if(c.st){c.vy-=18*dt;c.y=Math.max(0,c.y+c.vy*dt);c.x+=c.vx*dt;c.z+=c.vz*dt;if(c.y<=0){c.vx*=0.6;c.vz*=0.6}}c.g.position.set(c.x,H(c.x,c.z)+c.y,c.z);c.g.rotation.z=c.y>0?Math.sin(clock*30)*0.3:0})}};HZ.push(h)},
 outhouse(z,sd){const g=new THREE.Group();box(g,1.4,2.3,1.4,0x9c6b3e,0,1.15,0);box(g,1.7,0.18,1.7,0x5a3f28,0,2.4,0);box(g,0.3,0.3,0.05,0xf2c230,0,1.9,0.72,0);world.add(g);
  const h={g,r:1.4,txt:'WHAM!',cd:0,reset(){h.st=0;h.x=rx(z)+sd*30;h.up(0)},up(dt){if(h.st===0&&lead()>z-95)h.st=1;if(h.st===1){h.x-=sd*7*dt;g.rotation.z=Math.sin(clock*7)*0.25;g.rotation.y+=dt*1.5;if((h.x-rx(z))*sd<-40)h.st=2}g.position.set(h.x,H(h.x,z),z)}};HZ.push(h)},
 ufo(Z){const g=new THREE.Group(),s=ball(g,4,0xbfc6cc,0,18,0,1,2);s.scale.y=0.25;ball(g,1.8,0x7fe0d0,0,18.6,0,1,2);const LT=[];for(let k=0;k<8;k++){const a=k/8*Math.PI*2;LT.push(ball(g,0.3,0xf2c230,Math.cos(a)*3.7,17.9,Math.sin(a)*3.7,0,0))}
  const beam=new THREE.Mesh(new THREE.ConeGeometry(4.6,17,24,1,true),new THREE.MeshBasicMaterial({color:0xd8ff9a,transparent:true,opacity:0.32,depthWrite:false,side:THREE.DoubleSide}));beam.position.y=8.6;g.add(beam);
  const cg=new THREE.Group();cowMesh(cg);cg.scale.setScalar(0.8);g.add(cg);world.add(g);
  const h={g,r:0,cd:0,reset(){h.in=0},up(dt){const x=rx(Z)+Math.sin(clock*0.55)*6;g.position.set(x,rH(Z)+Math.sin(clock*2)*0.4,Z);LT.forEach((l,k)=>l.visible=((clock*6|0)+k)%2===0);cg.position.y=7+Math.sin(clock*1.3)*2;cg.rotation.set(clock*0.7,clock,0.3);
   const d=Math.hypot(tk.x-x,tk.z-Z);if(d<4.3&&mode==='drive'){tk.vy+=34*dt;if(!h.in){h.in=1;pop('WHOA!')}}else h.in=0}};HZ.push(h)}};

/* ---------- trucks with cosmetic damage ---------- */
function buildTruck(s){
 const root=new THREE.Group(),body=new THREE.Group();root.add(body);root.rotation.order='YXZ';
 const L2=s.L,Wd=2.1,r=s.r,b=r+0.3,fz=L2/2,bz=-L2/2,top=b+0.85,wf=s.wb/2,cf=s.cf||s.c1;
 const lower=box(body,Wd,0.85,L2,s.c1,0,b+0.425,0,1,[4,3,10]);
 const stripe=box(body,Wd+0.03,0.13,L2*0.8,s.c3,0,b+0.62,-0.05,0,[1,1,8]);
 const hood=new THREE.Group();hood.position.set(0,top+0.02,fz-L2*0.30);body.add(hood);box(hood,Wd*0.84,0.12,L2*0.28,s.c1,0,0.04,L2*0.14);
 box(body,Wd*0.84,0.52,0.08,0x2b2a28,0,b+0.47,fz+0.03,0);
 const lights=[];for(const x of[-0.72,0.72]){const h=cyl(body,0.17,0.1,0xfff2b8,x,b+0.5,fz+0.07,0,14);h.rotation.x=Math.PI/2;lights.push(h)}
 const fb=box(body,Wd+0.24,0.22,0.26,0xd5dade,0,b+0.08,fz+0.1),rb=box(body,Wd+0.24,0.22,0.26,0xd5dade,0,b+0.08,bz-0.1);
 for(const x of[-1,1])for(const z of[wf,-wf])box(body,0.18,0.24,r*2.3,cf,x*(Wd/2+0.07),b+0.12,z);
 const ch=0.66,cy=top+ch/2,cs=fz-L2*0.33,ce=s.type==='suv'?bz+0.12:cs-L2*0.27,cl=cs-ce,cz=(cs+ce)/2;
 const glass=box(body,Wd*0.9,ch,cl,0x22384c,0,cy,cz,1,[3,2,6]),roof=box(body,Wd*0.97,0.14,cl+0.12,s.c2,0,top+ch+0.07,cz,1,[3,1,6]);
 if(s.type==='suv')box(body,Wd*0.93,ch,0.16,s.c2,0,cy,cs-cl*0.42,0);
 if(s.type==='pickup'){const bw=s.step?Wd*0.78:Wd,bl=ce-bz-0.1,bc=(ce-0.1+bz)/2;for(const x of[-1,1])box(body,0.12,0.5,bl,s.c1,x*(bw/2-0.06),top+0.25,bc);box(body,bw,0.5,0.12,s.c1,0,top+0.25,bz+0.06);box(body,bw-0.2,0.06,bl,0x6b4a2c,0,top+0.03,bc,0);if(s.step)for(const x of[-1,1])box(body,0.42,0.5,r*2.3,s.c1,x*(bw/2+0.22),top-0.1,-wf)}
 if(s.spare){const a=cyl(body,0.42,0.3,0x24211e,0,top+0.15,bz-0.3);a.rotation.x=Math.PI/2;const h=cyl(body,0.22,0.32,s.hub,0,top+0.15,bz-0.3,0);h.rotation.x=Math.PI/2}
 const p=cyl(body,0.09,0.7,0xc9ced3,Wd/2-0.4,b-0.02,bz-0.2,1,8);p.rotation.x=Math.PI/2;
 const tip=new THREE.Object3D();tip.position.set(Wd/2-0.4,b-0.02,bz-0.6);body.add(tip);
 const hoodPt=new THREE.Object3D();hoodPt.position.set(0,top+0.3,fz-L2*0.2);body.add(hoodPt);
 const ant=new THREE.Group();ant.position.set(-Wd/2+0.12,top+0.1,fz-L2*0.3);body.add(ant);cyl(ant,0.025,1.5,0x2b2a28,0,0.75,0,0,5);
 const wheels=[];
 for(const x of[-1,1])for(const z of[wf,-wf]){const st=new THREE.Group(),sp=new THREE.Group();st.position.set(x*(Wd/2+0.05),r,z);st.add(sp);root.add(st);
  const t=cyl(sp,r,0.56,0x24211e,0,0,0,1,18);t.rotation.z=Math.PI/2;const h=cyl(sp,r*0.55,0.6,s.hub,0,0,0,0,12);h.rotation.z=Math.PI/2;box(sp,0.62,r*0.18,r*0.9,0x24211e,0,0,0,0);wheels.push({st,sp,front:z>0})}
 const sg=new THREE.Group();sg.rotation.order='YXZ';const sh=new THREE.Mesh(new THREE.PlaneGeometry(Wd+0.7,L2+0.5),new THREE.MeshBasicMaterial({color:0,transparent:true,opacity:0.28,depthWrite:false}));sh.rotation.x=-Math.PI/2;sh.position.y=0.14;sg.add(sh);scene.add(sg);
 return{s,root,body,wheels,pipe:tip,hoodPt,shadow:sg,shm:sh.material,ant,hood,fb,rb,lights,glass,dent:[lower,stripe,glass,roof],dm:{f:0,r:0,s:0,all:0},open:0,L:L2,Wd,b};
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

/* ---------- smoke and splashes ---------- */
const PUFF=[];for(let i=0;i<70;i++){const m=ball(scene,0.32,0xe9e6df,0,-500,0,1,0);m.visible=false;PUFF.push({m,t:9,life:1})}
let pi=0;
function puff(c,size,src,vx,vz,life,vy){const p=PUFF[pi++%PUFF.length];if(src.isObject3D)src.getWorldPosition(V);else V.copy(src);p.m.position.copy(V);p.m.material=toon(c);p.t=0;p.life=life+Math.random()*0.25;p.size=size;p.m.visible=true;p.v=[(Math.random()-.5)*0.8+vx,(vy||0.8)+Math.random(),(Math.random()-.5)*0.8+vz]}

/* ---------- V8 sound ---------- */
let AC=null,MS=null,muted=false,WAVE=null,NB=null,VP=null,VR=null,SQ=null;
function v8Wave(){const N=2048,Hn=220,sig=new Float32Array(N),off=[0,.014,-.009,.022,-.016,.007,.019,-.012],amp=[1,.76,.94,.68,.98,.8,.72,.9];
 for(let p=0;p<8;p++){const c=(p/8+off[p])*N;for(let i=0;i<N;i++){let t=(i-c)/N;t-=Math.floor(t);const s=t*8;if(s<1.5)sig[i]+=amp[p]*Math.exp(-s*4.2)*Math.sin(s*Math.PI*2*1.4)}}
 const re=new Float32Array(Hn+1),im=new Float32Array(Hn+1);for(let k=1;k<=Hn;k++){let a=0,b=0;for(let i=0;i<N;i++){const w=2*Math.PI*k*i/N;a+=sig[i]*Math.cos(w);b+=sig[i]*Math.sin(w)}re[k]=a/N;im[k]=b/N}
 return AC.createPeriodicWave(re,im)}
function curve(k){const c=new Float32Array(1024);for(let i=0;i<1024;i++){const x=i/512-1;c[i]=Math.tanh(k*x)/Math.tanh(k)}return c}
function noise(){const n=AC.createBufferSource();n.buffer=NB;n.loop=true;n.start();return n}
function voice(level){
 const o1=AC.createOscillator(),o2=AC.createOscillator();o1.setPeriodicWave(WAVE);o2.setPeriodicWave(WAVE);o2.detune.value=9;
 const mix=AC.createGain();mix.gain.value=0.5;o1.connect(mix);o2.connect(mix);
 const pre=AC.createGain();mix.connect(pre);const ws=AC.createWaveShaper();ws.curve=curve(2.6);ws.oversample='2x';pre.connect(ws);
 const lp=AC.createBiquadFilter();lp.type='lowpass';lp.Q.value=0.8;ws.connect(lp);
 const pk=AC.createBiquadFilter();pk.type='peaking';pk.frequency.value=95;pk.Q.value=1.1;pk.gain.value=9;lp.connect(pk);
 const ls=AC.createBiquadFilter();ls.type='lowshelf';ls.frequency.value=180;ls.gain.value=5;pk.connect(ls);
 const out=AC.createGain();out.gain.value=0;ls.connect(out);out.connect(MS);
 const nb=AC.createBiquadFilter();nb.type='bandpass';nb.frequency.value=1700;nb.Q.value=0.9;const ng=AC.createGain();ng.gain.value=0;noise().connect(nb);nb.connect(ng);ng.connect(out);
 o1.start();o2.start();
 return{set(rpm,load,vol){const t=AC.currentTime,u=clamp((rpm-800)/5200,0,1),f=rpm/120*(1+(Math.random()-.5)*0.06*(1-u));
  o1.frequency.setTargetAtTime(f,t,0.03);o2.frequency.setTargetAtTime(f,t,0.03);pre.gain.setTargetAtTime(0.8+load*2.4,t,0.05);
  lp.frequency.setTargetAtTime(280+u*1700+load*1700,t,0.05);ng.gain.setTargetAtTime(load*u*0.1,t,0.05);out.gain.setTargetAtTime(vol*level*(0.32+0.3*load+0.18*u),t,0.06)}}}
function audioInit(){if(AC){if(AC.state!=='running')AC.resume();return}
 try{AC=new(window.AudioContext||window.webkitAudioContext)()}catch(e){return}
 const comp=AC.createDynamicsCompressor();comp.threshold.value=-16;comp.ratio.value=4;MS=AC.createGain();MS.gain.value=muted?0:1;MS.connect(comp);comp.connect(AC.destination);
 NB=AC.createBuffer(1,AC.sampleRate*2,AC.sampleRate);const d=NB.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
 WAVE=v8Wave();VP=voice(1);VR=voice(0.55);
 const bp=AC.createBiquadFilter();bp.type='bandpass';bp.frequency.value=1150;bp.Q.value=7;SQ=AC.createGain();SQ.gain.value=0;noise().connect(bp);bp.connect(SQ);SQ.connect(MS)}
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
 if(!tiltOn){addEventListener('deviceorientation',onOri);tiltOn=true}tiltAsked=performance.now();tiltMsg='No motion data reached this page, so the tilt pad is on. Tilt steering works when the game runs on its own page.';
 try{if(typeof DeviceOrientationEvent!=='undefined'&&typeof DeviceOrientationEvent.requestPermission==='function'){
   DeviceOrientationEvent.requestPermission().then(r=>{if(r!=='granted')tiltMsg='Motion access was refused, so the tilt pad is on. To allow it, close the tab, reopen the game and tap Allow.'}).catch(()=>{});
 }}catch(e){}}
const dz=(v,d)=>Math.abs(v)<d?0:v-Math.sign(v)*d;

/* ---------- state ---------- */
let mode='garage',truck=null,tLeft=0,cnt=0,shake=0,clock=0,orb=0,hits=0,gear=0,rpm=800,shiftT=0,prevG=0,lastCnt=0,place=4,finPlace=0,portrait=false,said={};
const GR=[0.27,0.48,0.72,1];
const tk={},ctl={s:0,l:0,g:0,b:0},key={},pad={on:0,s:0,l:0,t:0},btn={g:0,b:0,rev:0};
const cp=new THREE.Vector3(),look=new THREE.Vector3();
const RIV=[];
const racers=()=>[tk,...RIV];
const lead=()=>Math.max(tk.z||0,...RIV.map(r=>r.z));
function place0(o,z,lane){o.z=z;o.x=rx(z)+lane;o.h=Math.atan2(rd(z),1);o.y=rH(z);o.gh0=o.y;o.vy=0;o.air=0;o.pg=0;o.rz=0;o.dv=0;o.dvv=0}
function reset(){Object.assign(tk,{vx:0,vz:0,w:0,roll:0,rv:0,pitch:0,pv:0,fw:0,lt:0,aL:0,resp:0});place0(tk,8,-3.2);HZ.forEach(h=>{h.cd=0;h.reset()});hits=0;gear=0;finPlace=0;said={}}
function spawn(){dropTruck(truck);truck=buildTruck(spec);scene.add(truck.root);
 RIV.forEach(r=>dropTruck(r.T));RIV.length=0;const grid=[[18,-3.2],[18,3.2],[8,3.2]];
 TRUCKS.filter(t=>t!==spec).slice(0,3).forEach((s,i)=>{const T=buildTruck(s);scene.add(T.root);const r={s,T,base:grid[i][1],lane:grid[i][1],laneT:grid[i][1],v:0,skill:0.83+i*0.04+Math.random()*0.03,yaw:0,yv:0,roll:0,rv:0,cd:0,lv:0};place0(r,grid[i][0],grid[i][1]);RIV.push(r)})}
function setLevel(i){lv=(i+LEVELS.length)%LEVELS.length;L=LEVELS[lv];spec=TRUCKS[L.truck];card();buildWorld();reset();spawn();label()}
function label(){$('#mis').textContent=mode==='garage'?`Garage · Level ${lv+1}: ${L.name}`:`Level ${lv+1} · ${L.name} · ${L.limit} s limit`}
function setMode(m){mode=m;view.dataset.mode=m;label();if(m==='garage'){reset();spawn();pop('');note('')}}
function start(){askTilt();audioInit();reset();spawn();tLeft=L.limit;cnt=3.2;lastCnt=4;p0=null;note('');setMode('count');cp.set(tk.x-Math.sin(tk.h)*10,tk.y+5,tk.z-Math.cos(tk.h)*10);
 const r=view.getBoundingClientRect();if(r.top<0||r.bottom>innerHeight)scrollTo(0,scrollY+r.top-Math.max(0,(innerHeight-r.height)/2))}
const ord=n=>n+(['th','st','nd','rd'][n]||'th');
function end(ok){setMode('done');const st=ok?(finPlace===1?3:finPlace===2?2:1):0;
 if(st>(stars[lv]||0)){stars[lv]=st;try{localStorage.setItem('bb-stars',JSON.stringify(stars))}catch(e){}}card();
 $('#rt').textContent=ok?(finPlace===1?'First place!':'Made it!'):"Time's up!";$('#rs').textContent=ok?'★'.repeat(st)+'☆'.repeat(3-st):'';
 $('#rp').textContent=ok?`${L.name}: ${ord(finPlace)} of 4, ${tLeft.toFixed(1)} s to spare, ${hits} ${hits===1?'hit':'hits'}.`:`${Math.max(0,Math.round(L.len-tk.z))} m short of the finish. ${hits} ${hits===1?'hit':'hits'}.`;
 $('#nextl').hidden=!(ok&&lv<LEVELS.length-1)}
function pop(t){const p=$('#pop');p.textContent=t;p.classList.remove('go');if(t){void p.offsetWidth;p.classList.add('go')}}
function hit(h){const hx=h.g.position.x,hz=h.g.position.z,dx=tk.x-hx,dz2=tk.z-hz,d=Math.hypot(dx,dz2)||1;damage(truck,hx,hz,0.9);tk.vx=tk.vx*0.35+dx/d*7;tk.vz=tk.vz*0.35+dz2/d*7;tk.w+=(Math.random()-.5)*4;shake=0.8;h.cd=1.3;hits++;pop(h.txt);bang(170,0.3,1.8)}
function hdist(h,o){const g=h.g.position;if(h.len){const s=Math.sin(Math.atan2(rd(g.z),1)),c=Math.cos(Math.atan2(rd(g.z),1)),dx=o.x-g.x,dz2=o.z-g.z,along=clamp(dx*s+dz2*c,-h.len,h.len);return Math.hypot(dx-s*along,dz2-c*along)}return Math.hypot(o.x-g.x,o.z-g.z)}

/* ---------- vertical motion shared by all trucks: hills launch you ---------- */
function vertical(o,dt,f0,f1,l0,l1){
 const gp=Math.atan2(H(o.x-f0*1.6,o.z-f1*1.6)-H(o.x+f0*1.6,o.z+f1*1.6),3.2),gr=Math.atan2(H(o.x+l0,o.z+l1)-H(o.x-l0,o.z-l1),2);
 o.vy-=G*dt;o.y+=o.vy*dt;const gh=H(o.x,o.z);let landed=0;
 if(o.y<=gh){if(o.air>0.25)landed=o.air;const gv=(gh-o.gh0)/Math.max(dt,1e-3);o.y=gh;o.vy=clamp(gv,-25,25);o.air=0;o.pg+=(gp-o.pg)*Math.min(1,12*dt);o.rz+=(gr-o.rz)*Math.min(1,10*dt)}
 else{o.air+=dt;o.rz*=Math.exp(-2*dt)}
 o.gh0=gh;return{gp,landed,onG:o.air===0}}

/* ---------- player physics ---------- */
function phys(dt){
 if(tk.resp>0){tk.resp-=dt;if(tk.resp<=0){const z=L.gap[0]+L.gap[1]+10;place0(tk,z,-2);tk.vx=Math.sin(tk.h)*12;tk.vz=Math.cos(tk.h)*12;tk.w=0}return false}
 const S=spec,f0=Math.sin(tk.h),f1=Math.cos(tk.h),l0=Math.cos(tk.h),l1=-Math.sin(tk.h);
 let fw=tk.vx*f0+tk.vz*f1,lt=tk.vx*l0+tk.vz*l1;
 const onG=tk.air===0,off=Math.abs(tk.x-rx(tk.z))>RW+1.2,zn=zoneAt(tk.x,tk.z),{s,l,g,b}=ctl;
 if(onG){const top=S.top*(off?0.72:1)*(zn==='mud'?0.6:zn==='ford'?0.55:1);let a=0;
  if(g)a+=S.acc*(1-Math.pow(clamp(fw/top,0,1),2.2))*(1+0.25*Math.max(-l,0)-0.1*Math.max(l,0))*(shiftT>0?0.3:1);
  if(b)a-=fw>0.5?26:8;
  a-=fw*(off?0.5:0.035)+(g||b?0:Math.sign(fw)*1.0)+(zn?fw*0.7:0);
  a+=G*0.45*Math.sin(tk.pg);
  fw+=a*dt;if(fw<-11)fw=-11;if(!g&&!b&&Math.abs(fw)<0.5)fw=0;tk.aL=a;
  const pw=g*clamp(fw/16,0,1);
  const sf=clamp(fw/6,-1,1)/(1+Math.abs(fw)/15),tgt=-s*S.steer*sf*(1+0.5*l)*(1+0.08*pw);
  tk.w+=(tgt-tk.w)*Math.min(1,13*dt);
  const gr=S.grip*(off?0.75:1)*(zn==='mud'?0.55:1)*(1-0.3*Math.max(l,0)+0.35*Math.max(-l,0))*(1-0.08*pw)*(b&&fw>8?0.75:1);
  lt*=Math.exp(-gr*dt);fw-=Math.sign(fw)*Math.min(Math.abs(fw),Math.abs(lt)*0.1*dt);
 }else{tk.w*=Math.exp(-6*dt);tk.pg+=(l*2.4+0.12)*dt;tk.aL=0;
  if(airAssist){const la=clamp(fw*0.35,4,14),ax=tk.x+f0*la,az=tk.z+f1*la,tg=Math.atan2(H(ax-f0*1.6,az-f1*1.6)-H(ax+f0*1.6,az+f1*1.6),3.2);tk.pg+=(tg-tk.pg)*Math.min(1,2.4*dt)}}
 tk.vx=f0*fw+l0*lt;tk.vz=f1*fw+l1*lt;tk.fw=fw;tk.lt=onG?lt:0;
 tk.h+=tk.w*dt;tk.x+=tk.vx*dt;tk.z+=tk.vz*dt;
 const pre=tk.pg,v=vertical(tk,dt,f0,f1,l0,l1);
 if(v.landed&&fw>3){const hv=Math.atan2(tk.vx,tk.vz);let d=tk.h-hv;d=Math.atan2(Math.sin(d),Math.cos(d));tk.h=hv+d*0.15;tk.dv=(tk.dv||0)+d*0.85;tk.dvv=(tk.dvv||0)+d*3;tk.w*=0.3;
  const sp2=Math.hypot(tk.vx,tk.vz);tk.vx=Math.sin(tk.h)*sp2;tk.vz=Math.cos(tk.h)*sp2}
 if(v.landed&&mode==='drive'){if(Math.abs(pre-v.gp)>0.62){pop('OOF!');shake=0.9;tk.vx*=0.4;tk.vz*=0.4;tk.w+=(Math.random()-.5)*3;bang(140,0.3,1.6);hits++;const fs=pre>v.gp?1:-1;damage(truck,tk.x+f0*fs*5,tk.z+f1*fs*5,1)}else{if(v.landed>1.1)pop('BIG AIR!');else if(v.landed>0.6)pop('SWEET AIR!');shake=Math.max(shake,Math.min(0.6,v.landed*0.4));bang(110,0.18,0.7*v.landed)}}
 if(zn&&v.onG&&Math.abs(fw)>4){const w=truck.wheels[Math.random()<.5?1:3];if(Math.random()<dt*(zn==='ford'?40:24))puff(zn==='ford'?0xd8f1f6:0x6b4a2c,zn==='ford'?2:1.3,w.st,tk.vx*0.4,tk.vz*0.4,0.6,zn==='ford'?3:1.2);
  const key2=zn+Math.round(tk.z/40);if(!said[key2]&&mode==='drive'){said[key2]=1;pop(zn==='ford'?'SPLOOSH!':'SPLAT!')}}
 if(L.gap&&Math.abs(tk.z-L.gap[0])<L.gap[1]+0.5&&tk.y<rH(L.gap[0]-L.gap[1]-2)-2.6&&mode==='drive'){pop('SPLASH!');for(let k=0;k<10;k++)puff(0xd8f1f6,2.4,V.set(tk.x,tk.y+1,tk.z),0,0,0.9,5);bang(300,0.5,1.4);tk.resp=1.1;return off}
 const dx=tk.x-rx(tk.z);if(Math.abs(dx)>60){tk.x=rx(tk.z)+Math.sign(dx)*60;tk.vx*=-0.3}
 if(tk.z<-60){tk.z=-60;tk.vz=Math.abs(tk.vz)*0.3}
 const rT=clamp(tk.w*fw*0.02,-0.34,0.34);tk.rv+=((rT-tk.roll)*30-tk.rv*1.9)*dt;tk.roll+=tk.rv*dt;
 const pT=clamp(-tk.aL*0.02+l*0.035,-0.22,0.18);tk.pv+=((pT-tk.pitch)*28-tk.pv*2.2)*dt;
 /* looks loose, drives tight: the body swings its tail out on its own spring, physics ignore it */
 const dT=onG?clamp(tk.w*clamp(Math.abs(fw),0,32)*0.022+tk.lt*0.03+(g&&gear===0&&fw<14&&fw>1?Math.sin(clock*9)*0.06:0),-0.45,0.45):tk.dv*0.6;tk.dvv=(tk.dvv||0)+((dT-(tk.dv||0))*22-(tk.dvv||0)*6.5)*dt;tk.dv=(tk.dv||0)+tk.dvv*dt;tk.pitch+=tk.pv*dt;
 if(mode==='drive')for(const h of HZ){h.cd-=dt;if(h.r&&h.cd<=0&&near(h,h.g.position.y)&&hdist(h,tk)<h.r+1.3)hit(h)}
 return off;
}

/* ---------- rivals ---------- */
function rival(r,dt){const S=r.s;
 if(mode==='drive'||mode==='done'){
  let vt=S.top*0.8*r.skill*(1-clamp(Math.abs(rd(r.z+18)-rd(r.z-6))*3,0,0.3));
  const gap=r.z-tk.z;if(gap>70)vt*=0.8;else if(gap<-50)vt*=1.15;
  if(Math.abs(r.lane)>8.5)vt*=0.7;if(zoneAt(r.x,r.z))vt*=0.7;if(L.gap&&L.gap[0]-r.z>0&&L.gap[0]-r.z<120)vt=Math.max(vt,33);if(r.z>L.len+60)vt=0;
  r.laneT=r.base;
  for(const h of HZ){if(!h.r)continue;const ahead=h.g.position.z-r.z;if(ahead>0&&ahead<38){const hl=h.g.position.x-rx(h.g.position.z);if(Math.abs(hl-r.lane)<(h.len?h.len+2:3.4))r.laneT=hl>0?-4:4}}
  if(r.air===0)r.v+=clamp(vt-r.v,-20*dt,S.acc*0.8*dt);
  for(const h of HZ){if(!h.r)continue;if(r.cd<=0&&Math.abs(r.y-h.g.position.y)<2.4&&hdist(h,r)<h.r+1.2){r.v*=0.4;r.yv+=(Math.random()-.5)*9;damage(r.T,h.g.position.x,h.g.position.z,0.8);r.cd=1.2;if(Math.abs(r.z-tk.z)<35)bang(170,0.25,0.9)}}
 }else r.v=0;
 r.cd-=dt;
 const pl=r.lane;r.lane+=(r.laneT-r.lane)*Math.min(1,1.6*dt);r.lane=clamp(r.lane,-14,14);
 r.z+=r.v*dt;r.lv=(r.lane-pl)/Math.max(dt,1e-3);r.x=rx(r.z)+r.lane;
 r.yv+=(-r.yaw*14-r.yv*2.5)*dt;r.yaw+=r.yv*dt;
 r.h=Math.atan2(rd(r.z),1)+Math.atan2(r.lv,Math.max(r.v,2))*0.9+r.yaw;
 const f0=Math.sin(r.h),f1=Math.cos(r.h);vertical(r,dt,f0,f1,f1,-f0);if(r.air>0)r.pg+=0.12*dt;
 if(L.gap&&Math.abs(r.z-L.gap[0])<L.gap[1]+0.5&&r.y<rH(L.gap[0]-L.gap[1]-2)-2.6){place0(r,L.gap[0]+L.gap[1]+8,r.base);r.v=12}
 const rT=clamp(-r.lv*0.05-r.yv*0.03,-0.22,0.22);r.rv+=((rT-r.roll)*34-r.rv*2.8)*dt;r.roll+=r.rv*dt;
 const T=r.T;T.root.position.set(r.x,r.y,r.z);T.root.rotation.set(r.pg,r.h,r.rz);T.body.rotation.z=r.roll;
 T.wheels.forEach(w=>{w.sp.rotation.x+=r.v/S.r*dt;if(w.front)w.st.rotation.y=clamp(r.lv*0.08,-0.4,0.4)});
 shadowAt(T,r.x,r.z,r.h,r.y);
 if(T.open)T.hood.rotation.x=-(0.55+0.3*Math.sin(clock*17+r.z)*clamp(r.v/25,0,1));
}
function shadowAt(T,x,z,h,y){const gy=H(x,z),f0=Math.sin(h),f1=Math.cos(h);T.shadow.position.set(x,gy,z);T.shadow.rotation.set(Math.atan2(H(x-f0*1.6,z-f1*1.6)-H(x+f0*1.6,z+f1*1.6),3.2),h,Math.atan2(H(x+f1,z-f0)-H(x-f1,z+f0),2));T.shm.opacity=0.28/(1+Math.max(0,y-gy)*0.4)}
function bumps(){for(const r of RIV){const dx=r.x-tk.x,dz2=r.z-tk.z,f0=Math.sin(tk.h),f1=Math.cos(tk.h),al=dx*f0+dz2*f1,sd=dx*f1-dz2*f0,reach=(spec.L+r.s.L)/2;
 if(Math.abs(al)>=reach||Math.abs(sd)>=2.35||Math.abs(tk.y-r.y)>1.4)continue;
 const pa=reach-Math.abs(al),ps=2.35-Math.abs(sd);let nx,nz;if(ps<pa){const s=Math.sign(sd)||1;nx=f1*s;nz=-f0*s}else{const s=Math.sign(al)||1;nx=f0*s;nz=f1*s}
 const push=Math.min(pa,ps)*0.5;tk.x-=nx*push;tk.z-=nz*push;r.lane+=nx*push;r.z+=nz*push;
 const rvx=Math.sin(r.h)*r.v,rvz=Math.cos(r.h)*r.v,rel=(tk.vx-rvx)*nx+(tk.vz-rvz)*nz;
 if(rel>0){tk.vx-=nx*rel*0.85;tk.vz-=nz*rel*0.85;r.v=Math.max(0,r.v+nz*rel*0.7);r.lane+=nx*rel*0.18;r.yv+=(Math.random()-.5)*rel*0.7;tk.w+=(Math.random()-.5)*rel*0.12;
  if(rel>2.5&&r.cd<=0&&mode==='drive'){r.cd=0.7;const mx=(tk.x+r.x)/2,mz=(tk.z+r.z)/2,a=clamp(rel/12,0.25,1);damage(truck,mx,mz,a);damage(r.T,mx,mz,a);pop(rel>8?'BANG!':'BUMP!');shake=Math.min(1,rel*0.08);bang(150,0.25,clamp(rel/7,0.5,1.8));hits++}}}}

/* ---------- frame ---------- */
function drivetrain(dt,fw,g,air){
 const sp=Math.abs(fw)/spec.top;let tgt=800+sp/GR[gear]*5000;
 if(gear===0&&g&&!air)tgt=Math.max(tgt,2800+sp*9000);if(air&&g)tgt=6200;if(!g)tgt=Math.max(800,tgt*0.97);
 if(mode==='garage')tgt=btn.rev||key.gas?5600:780;
 if(mode!=='garage'&&gear<3&&800+sp/GR[gear]*5000>5700&&!air){gear++;shiftT=0.14;if(g){bang(700,0.08,0.9);puff(0xff7a22,1.5,truck.pipe,tk.vx*0.7,tk.vz*0.7,0.3)}}
 else if(gear>0&&800+sp/GR[gear-1]*5000<4500)gear--;
 rpm+=(clamp(tgt,750,6300)-rpm)*Math.min(1,(g||btn.rev?9:5)*dt);if(shiftT>0){shiftT-=dt;rpm-=1800*dt*6}
 return clamp(rpm,700,6400)}
function frame(dt){
 clock+=dt;
 const live=mode==='drive'&&!(tk.resp>0),now=performance.now();
 const useTilt=tiltOn&&now-tiltSeen<600&&!pad.on;
 if(mode==='drive'&&tiltOn&&tiltAsked&&now-tiltAsked>1600){if(now-tiltSeen>1500&&coarse)note(tiltMsg);tiltAsked=0}
 if(useTilt&&p0===null)p0=tilt.p;
 const ks=(key.right?1:0)-(key.left?1:0),kl=(key.fwd?1:0)-(key.back?1:0);
 let ts=0,tl=0;
 if(live){if(pad.on){ts=pad.s;tl=pad.l}else if(useTilt){ts=clamp(dz(tilt.s,2.5*DEG)/(22*DEG),-1,1);tl=clamp(dz(p0-tilt.p,3*DEG)/(18*DEG),-1,1)}else{ts=ks;tl=kl}}
 if(window.BB&&BB.auto)({s:ts,l:tl}=BB.auto());
 const rate=pad.on?22:useTilt?14:6;airAssist=!useTilt&&!kl;ctl.s+=(ts-ctl.s)*Math.min(1,rate*dt);ctl.l+=(tl-ctl.l)*Math.min(1,rate*dt);
 ctl.g=live&&(key.gas||btn.g)?1:0;ctl.b=live&&(key.brake||btn.b)?1:0;if(mode==='done'){ctl.g=0;ctl.b=1}
 $('#pad').classList.toggle('live',useTilt);
 const off=mode==='garage'?false:phys(dt);
 RIV.forEach(r=>rival(r,dt));if(mode!=='garage')bumps();
 HZ.forEach(h=>h.up(dt));MILLS.forEach((m,i)=>m.rotation.z+=dt*(1.2+i*0.3));
 if(mode==='count'){cnt-=dt;const c=Math.ceil(cnt-0.2);if(c!==lastCnt&&c>=0){lastCnt=c;pop(c>0?String(c):'GO!');bang(c>0?600:900,0.12,0.8)}if(cnt<=0.2){setMode('drive');if(tiltOn)p0=tilt.p}}
 if(mode==='drive'){tLeft-=dt;place=1+RIV.filter(r=>r.z>tk.z).length;if(tk.z>=L.len){finPlace=place;end(true)}else if(tLeft<=0){tLeft=0;end(false)}}
 const fw=tk.fw||0,t=truck;t.root.visible=!(tk.resp>0);
 t.root.position.set(tk.x,tk.y,tk.z);t.root.rotation.set(tk.pg,tk.h+(tk.dv||0),tk.rz);
 t.body.rotation.z=tk.roll;t.body.rotation.x=tk.pitch;
 t.body.position.y=off&&tk.air===0?Math.sin(clock*23)*0.05*Math.min(1,Math.abs(fw)/10):0;
 t.ant.rotation.z=-tk.roll*3-tk.rv*0.15;t.ant.rotation.x=tk.pitch*3;
 t.wheels.forEach(w=>{w.sp.rotation.x+=(w.front?fw:(ctl.g&&gear===0&&fw<14&&tk.air===0?fw+12:fw))/spec.r*dt;if(w.front)w.st.rotation.y=clamp(-ctl.s*0.5-(tk.dv||0)*1.1,-0.6,0.6)});
 if(t.open)t.hood.rotation.x=-(0.55+0.3*Math.sin(clock*17)*clamp(Math.abs(fw)/25,0,1));
 shadowAt(t,tk.x,tk.z,tk.h,tk.y);
 const air=tk.air>0.05,load=mode==='garage'?(btn.rev||key.gas?1:0):ctl.g*(shiftT>0?0.15:1);
 const rp=drivetrain(dt,fw,ctl.g,air);
 if(AC){VP.set(rp,load,1);let nd=1e9,nr=null;for(const r of RIV){const d=Math.hypot(r.x-tk.x,r.z-tk.z);if(d<nd){nd=d;nr=r}}
  VR.set(nr?900+clamp(nr.v/nr.s.top,0,1)*4200+Math.sin(clock*0.7)*300:800,nr&&nr.v>1?0.8:0.1,mode==='garage'?0.25:1/(1+nd/14));
  SQ.gain.setTargetAtTime(clamp((Math.abs(tk.dv||0)-0.1)*1.6+(Math.abs(tk.lt)-2.5)/9,0,0.45)+(ctl.g&&gear===0&&fw<12&&fw>1&&!air?0.25:0),AC.currentTime,0.05)}
 if(prevG&&!ctl.g&&fw>16){puff(0xff7a22,1.5,t.pipe,tk.vx*0.7,tk.vz*0.7,0.3);bang(900,0.09,1.2);setTimeout(()=>bang(1100,0.07,0.9),110)}prevG=ctl.g;
 const sp=Math.abs(fw);
 if(Math.random()<dt*(load?14:4))puff(0xe9e6df,1.2,t.pipe,tk.vx*0.7,tk.vz*0.7,0.75/(1+sp/6));
 const slide=Math.abs(tk.lt)>3||Math.abs(tk.dv||0)>0.15||(ctl.g&&gear===0&&fw<14&&fw>0.5);
 if(slide&&tk.air===0&&Math.random()<dt*30){const w=t.wheels[Math.random()<.5?1:3];puff(L.col.road,1.4,w.st,tk.vx*0.55,tk.vz*0.55,0.6)}
 if(t.dm.all>2.4&&Math.random()<dt*6)puff(0x4a4540,1.6,t.hoodPt,tk.vx*0.8,tk.vz*0.8,0.7);
 PUFF.forEach(p=>{if(!p.m.visible)return;p.t+=dt;const k=p.t/p.life;if(k>=1){p.m.visible=false;return}const dc=p.m.position.distanceTo(cam.position);p.m.scale.setScalar((Math.sin(k*Math.PI)*p.size+0.15)*clamp((dc-2)/6,0,1));p.m.position.x+=p.v[0]*dt;p.m.position.y+=p.v[1]*dt;p.m.position.z+=p.v[2]*dt});
 if(mode==='garage'){orb+=dt*0.3;const rr=portrait?11:9;cam.position.set(tk.x+Math.sin(orb)*rr,tk.y+(portrait?3.6:3.1),tk.z+Math.cos(orb)*rr);cam.lookAt(tk.x,tk.y+(portrait?-1.4:0.4),tk.z);setFov(portrait?62:50)}
 else{const f0=Math.sin(tk.h),f1=Math.cos(tk.h),back=portrait?11.5:9.5,up=(portrait?6.6:3.9)+Math.min(sp,45)*0.045,ah=(portrait?6:5)+Math.min(sp,45)*0.34;V.set(tk.x-f0*back,tk.y+up,tk.z-f1*back);cp.lerp(V,1-Math.exp(-5*dt));
  const gy=H(cp.x,cp.z)+1.5;if(cp.y<gy)cp.y=gy;const lx=tk.x+f0*ah,lz=tk.z+f1*ah;lkY+=(clamp(H(lx,lz)-tk.y,-5,2)*0.5-lkY)*Math.min(1,3*dt);look.set(lx,tk.y+(portrait?-1.6:1.2)+lkY,lz);
  cam.position.copy(cp);if(shake>0.01){cam.position.x+=(Math.random()-.5)*shake;cam.position.y+=(Math.random()-.5)*shake}shake*=Math.exp(-4*dt);cam.lookAt(look);setFov(baseFov+Math.min(20,sp*0.42),dt)}
 if(mode!=='garage'){const tm=$('#timer');tm.textContent=tLeft.toFixed(1);tm.classList.toggle('low',tLeft<10);$('#prog').style.width=clamp(tk.z/L.len,0,1)*100+'%';$('#spd').firstChild.nodeValue=Math.round(sp*2.237);$('#gear').textContent=fw<-0.5?'R':gear+1;$('#place').textContent=`${ord(finPlace||place)} / 4`}
 knob.style.transform=`translateX(${ctl.s*knobR}px)`;
 lines(sp);
}
let baseFov=60,lkY=0;
function setFov(f,dt){if(dt)f=cam.fov+(f-cam.fov)*Math.min(1,4*dt);if(Math.abs(cam.fov-f)>0.02){cam.fov=f;cam.updateProjectionMatrix()}}
function lines(v){sx.clearRect(0,0,W,Hh);if(v<20||mode!=='drive')return;const a=Math.min(.6,(v-20)/28),cx=W/2,cy=Hh*0.45,M=Math.hypot(W,Hh)/2;sx.strokeStyle=`rgba(255,255,255,${a})`;sx.lineWidth=2.2;sx.beginPath();for(let i=0;i<36;i++){const t=Math.random()*Math.PI*2,r0=M*(0.45+Math.random()*0.25);sx.moveTo(cx+Math.cos(t)*r0,cy+Math.sin(t)*r0);sx.lineTo(cx+Math.cos(t)*M*1.05,cy+Math.sin(t)*M*1.05)}sx.stroke()}
let W=1,Hh=1;
function size(){W=view.clientWidth;Hh=view.clientHeight;R.setSize(W,Hh,false);const asp=W/Hh;cam.aspect=asp;portrait=asp<0.9;baseFov=clamp(2*Math.atan(Math.tan(35*DEG)/asp)/DEG,56,84);cam.fov=baseFov;cam.updateProjectionMatrix();const d=Math.min(devicePixelRatio,2);sl.width=W*d;sl.height=Hh*d;sx.setTransform(d,0,0,d,0,0)}
const ro=new ResizeObserver(size);ro.observe(view);size();

/* ---------- input ---------- */
$('#prev').addEventListener('click',()=>setLevel(lv-1));$('#next').addEventListener('click',()=>setLevel(lv+1));
$('#drive').addEventListener('click',start);$('#again').addEventListener('click',start);
$('#nextl').addEventListener('click',()=>{setLevel(lv+1);start()});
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
addEventListener('keydown',e=>{const k=KM[e.code];if(mode==='garage'){if(k==='gas'&&view.matches(':hover')){audioInit();key.gas=1;e.preventDefault()}return}if(k){key[k]=1;e.preventDefault()}if(e.code==='KeyR'){start();e.preventDefault()}});
addEventListener('keyup',e=>{const k=KM[e.code];if(k)key[k]=0});
addEventListener('blur',()=>{for(const k in key)key[k]=0});

if(/[?&]debug\b/.test(location.search))window.BB={tk,RIV,btn,rx,rd,rH,H,setLevel,start,lvl:()=>L,mode:()=>mode,stars:()=>stars};
setLevel(0);
let last=performance.now();
function loop(now){const dt=Math.min(0.05,(now-last)/1000);last=now;frame(dt);R.render(scene,cam);requestAnimationFrame(loop)}
requestAnimationFrame(loop);
})();

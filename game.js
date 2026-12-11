/* Backroad Bandits: playable prototype. Needs three.js r128 loaded first and a <div id="view"> on the page. */
(function(){
'use strict';
const view=document.getElementById('view');
view.dataset.mode='garage';
view.insertAdjacentHTML('beforeend',`
<canvas id="lines"></canvas>
<div class="hud"><div class="chip" id="mis">Garage</div><div class="tools"><button class="tb" id="mute" aria-pressed="false">Sound on</button><button class="tb drv" id="back">Garage</button></div></div>
<div class="tbox drv"><div id="timer" class="out">0.0</div><div class="bar"><i id="prog"></i></div><div id="place" class="out">4th</div></div>
<div id="spd" class="out drv">0<small>MPH · <span id="gear">1</span></small></div>
<div id="keys" class="drv">←→ tilt steer<br>↑↓ tilt fwd / back<br>Space gas · Shift brake<br>R restart</div>
<div id="tiltnote" class="drv" role="status"></div>
<div id="ctrl" class="drv"><button class="pedal" id="brk">Brake</button><div id="pad" aria-label="Tilt pad: drag to tilt. Tap to re-centre tilt."><div id="phone"></div><span>Tilt pad</span></div><button class="pedal" id="gas">Gas</button></div>
<div class="garage gar"><div class="gname"><button class="arr" id="prev" aria-label="Previous truck">‹</button><div><b id="tname"></b><p id="ttag"></p></div><button class="arr" id="next" aria-label="Next truck">›</button></div>
<div id="tstats"></div><div class="grow"><button id="rev">Rev it</button><button class="go" id="drive">Drive</button></div>
<label class="tiltopt"><input type="checkbox" id="usetilt"> Steer by tilting the phone</label></div>
<div id="pop" class="out"></div>
<div id="res"><div><h2 id="rt"></h2><div class="stars" id="rs"></div><p id="rp"></p><button class="tb" id="again">Run it again</button> <button class="tb" id="rg">Garage</button></div></div>
<div id="nogl" hidden><p>The 3D view needs WebGL and the three.js library, which did not load here.</p></div>`);
const $=s=>view.querySelector(s);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const DEG=Math.PI/180;
const ROUND={n:1,name:'County Line',limit:55};
const TRUCKS=[
 {name:"Halvorsen Coyote '68",tag:'Short half-cab. Light, twitchy, hops everything.',mis:'Milk Run',type:'suv',L:3.9,wb:2.3,r:0.5,c1:0xe8742e,c2:0xf4f1e8,c3:0xf4f1e8,hub:0xf4f1e8,spare:1,acc:17,top:44,grip:1.35,steer:2.6,st:[10,6,2,8]},
 {name:"Dunmore Roamer '74",tag:'Full-size big-block brute. Wallows, then flies.',mis:'Feed Store Dash',type:'suv',L:4.7,wb:2.8,r:0.53,c1:0x2a9aa0,c2:0xf4f1e8,c3:0x14484c,hub:0xd5dade,acc:15.5,top:50,grip:1.15,steer:2.1,st:[8,10,2,10]},
 {name:"Granger Sidestep '79",tag:'Square-body stepside. Empty bed, loose tail.',mis:'Late for the Fair',type:'pickup',step:1,L:5.1,wb:3.1,r:0.47,c1:0xc8322b,c2:0xf2e6c8,c3:0xf2e6c8,hub:0xf2e6c8,acc:16,top:48,grip:1.0,steer:2.3,st:[9,8,1,9]},
 {name:"Stallworth Haymaker '61",tag:'Old farm hauler. Torque for days, a bit of bite.',mis:'Beat the Rain',type:'pickup',L:4.9,wb:3.0,r:0.45,c1:0xe8b632,c2:0x1d1b18,c3:0x1d1b18,hub:0xd23a2a,cf:0x1d1b18,acc:14,top:45,grip:1.6,steer:1.9,st:[7,7,4,8]}];
const SL=['Power','Top speed','Grip','Rumble'];
let sel=0;
function card(){const t=TRUCKS[sel];$('#tname').textContent=t.name;$('#ttag').textContent=t.tag;$('#tstats').innerHTML=t.st.map((v,k)=>`<div class="st">${SL[k]}<i><b style="width:${v*10}%"></b></i></div>`).join('')}
card();
const coarse=matchMedia('(pointer:coarse)').matches;
const tiltBox=$('#usetilt');tiltBox.checked=coarse&&'DeviceOrientationEvent' in window;
if(!('DeviceOrientationEvent' in window))tiltBox.parentNode.hidden=true;
if(!window.THREE){$('#nogl').hidden=false;$('#drive').disabled=true;return}

/* ---------- renderer and scene ---------- */
const sl=$('#lines'),sx=sl.getContext('2d');
const R=new THREE.WebGLRenderer({antialias:true});
R.setPixelRatio(Math.min(devicePixelRatio,2));
view.prepend(R.domElement);
const scene=new THREE.Scene(),SKY=0x9fd8e4;
scene.background=new THREE.Color(SKY);scene.fog=new THREE.Fog(SKY,150,560);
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

/* ---------- road and scenery ---------- */
const LEN=1400,RW=7,RAMP=700;
const rx=z=>22*Math.sin(z/95)+9*Math.sin(z/41+1)-9*Math.sin(1);
const rd=z=>rx(z+0.5)-rx(z-0.5);
const nrm=z=>{const d=rd(z),l=Math.hypot(1,d);return[1/l,-d/l]};
function ribbon(hw,y,c,off=0){const P=[],I=[];let i=0;for(let z=-140;z<=LEN+260;z+=3,i++){const[nx,nz]=nrm(z),x=rx(z)+nx*off,zz=z+nz*off;P.push(x-nx*hw,y,zz-nz*hw,x+nx*hw,y,zz+nz*hw);if(i){const a=(i-1)*2;I.push(a,a+2,a+1,a+1,a+2,a+3)}}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setIndex(I);g.computeVertexNormals();scene.add(new THREE.Mesh(g,toon(c)))}
const ground=new THREE.Mesh(new THREE.PlaneGeometry(1800,2600),toon(0xa8c158));ground.rotation.x=-Math.PI/2;ground.position.z=650;scene.add(ground);
ribbon(RW+2.8,0.04,0xc79c5e);ribbon(RW,0.08,0x56545b);
for(const o of[-1,1])ribbon(0.14,0.1,0xf4f1e8,o*(RW-0.45));
const D=new THREE.Object3D();
function inst(geo,c,n,ol){const m=new THREE.InstancedMesh(geo,toon(c),n);m.frustumCulled=false;scene.add(m);let o=null;if(ol){o=new THREE.InstancedMesh(geo,INK,n);o.frustumCulled=false;scene.add(o)}return{m,o,i:0}}
function put(I,x,y,z,ry,s,os){D.position.set(x,y,z);D.rotation.set(0,ry||0,0);s=s||[1,1,1];D.scale.set(s[0],s[1],s[2]);D.updateMatrix();I.m.setMatrixAt(I.i,D.matrix);if(I.o){const q=Array.isArray(os)?os:[os||1.1,os||1.1,os||1.1];D.scale.set(s[0]*q[0],s[1]*q[1],s[2]*q[2]);D.updateMatrix();I.o.setMatrixAt(I.i,D.matrix)}I.i++}
const fin=(...a)=>a.forEach(I=>{I.m.count=I.i;if(I.o)I.o.count=I.i});
const dash=inst(new THREE.BoxGeometry(0.24,0.02,3.2),0xf2c230,220,0);
for(let z=-100;z<LEN+200;z+=10)put(dash,rx(z),0.1,z,Math.atan2(rd(z),1));
const CZ=[230,420,600,860,1150,1260];
const post=inst(new THREE.BoxGeometry(0.22,1.3,0.22),0x8a6238,700,1),rail=inst(new THREE.BoxGeometry(0.09,0.13,6),0xb98d5c,1400,1);
for(let z=-40;z<LEN+60;z+=6){if(CZ.some(c=>Math.abs(z-c)<14))continue;for(const sd of[-1,1]){const[nx,nz]=nrm(z),x=rx(z)+nx*sd*12,zz=z+nz*sd*12;put(post,x,0.65,zz,0,0,[1.45,1.07,1.45]);const[mx,mz]=nrm(z+3),ry=Math.atan2(rd(z+3),1);for(const h of[0.55,1.0])put(rail,rx(z+3)+mx*sd*12,h,z+3+mz*sd*12,ry,0,[2,1.7,1.01])}}
const trunk=inst(new THREE.CylinderGeometry(0.28,0.4,2.4,6),0x7a5230,300,0),leaf=inst(new THREE.IcosahedronGeometry(2.3,0),0x5f9c3c,300,1),cone=inst(new THREE.ConeGeometry(1.7,5.6,7),0x3f7f3a,300,1);
for(let k=0;k<300;k++){const z=-90+rnd()*(LEN+260),sd=rnd()<.5?-1:1,off=16+rnd()*rnd()*150,x=rx(z)+sd*off,s=0.8+rnd()*0.8;put(trunk,x,1.2*s,z,0,[s,s,s]);if(k%3)put(leaf,x,3.9*s,z,rnd()*3,[s,s*0.9,s],1.1);else put(cone,x,4.6*s,z,0,[s,s,s],1.09)}
fin(dash,post,rail,trunk,leaf,cone);
const FC=[0xe2c460,0xa97b4c,0x86b04a,0xc9d46a,0x739e3f];
let fk=0;for(let z=-180;z<LEN+300;z+=105)for(const sd of[-1,1]){const w=60+rnd()*90,m=box(scene,w,0.05,80+rnd()*30,FC[fk%5],rx(z)+sd*(30+w/2+rnd()*30),0.01+(fk%4)*0.012,z,0);m.rotation.y=(rnd()-.5)*0.25;fk++}
const HC=[0x7fa64a,0x93b552,0x6c9442];
for(let k=0;k<16;k++){const z=-200+k*110+rnd()*60,sd=k%2?-1:1,r=70+rnd()*70,h=ball(scene,r,HC[k%3],rx(z)+sd*(260+rnd()*180),0,z,1,2);h.scale.y=0.32}
const CM=new THREE.MeshToonMaterial({color:0xffffff,gradientMap:gm,fog:false}),CI=new THREE.MeshBasicMaterial({color:0x16130f,side:THREE.BackSide,fog:false});
for(let k=0;k<18;k++){const g=new THREE.Group(),n=3+(k%3);for(let j=0;j<n;j++){const r=7+rnd()*6,geo=new THREE.IcosahedronGeometry(r,1),m=new THREE.Mesh(geo,CM);m.position.set(j*9-n*4,rnd()*4,rnd()*6);const o=new THREE.Mesh(geo,CI);o.scale.setScalar(1.05);m.add(o);g.add(m)}g.scale.y=0.6;const sd=k%2?-1:1;g.position.set(sd*(90+rnd()*300),75+rnd()*45,-150+k*100+rnd()*80);scene.add(g)}
function barn(z,sd){const g=new THREE.Group();box(g,9,6,12,0xb8322a,0,3,0);const tri=box(g,6.36,6.36,11.9,0xb8322a,0,6,0);tri.rotation.z=Math.PI/4;for(const s of[-1,1]){const r=box(g,6.9,0.35,12.8,0x3b3330,s*2.3,8.4,0);r.rotation.z=-s*Math.PI/4}
 box(g,4.2,4.6,0.1,0xf3efe6,0,2.3,6.03,0);box(g,3.5,3.9,0.12,0xb8322a,0,2.0,6.06,0);box(g,1.6,1.6,0.12,0xf3efe6,0,7.4,6.04,0);
 g.position.set(rx(z)+sd*34,0,z);g.rotation.y=sd*Math.PI/2+0.3;scene.add(g);const s=new THREE.Group();cyl(s,2.2,13,0xd8d4cc,0,6.5,0);ball(s,2.2,0x9aa6ad,0,13,0,1,2);s.position.set(rx(z)+sd*34,0,z+11);scene.add(s)}
[[120,-1],[380,1],[770,-1],[1190,1]].forEach(a=>barn(...a));
const MILLS=[];function mill(z,sd){const g=new THREE.Group();cyl(g,0.3,13,0x9aa0a6,0,6.5,0,1,6);const hub=new THREE.Group();hub.position.set(0,13,0.6);g.add(hub);for(let k=0;k<8;k++){const p=new THREE.Group();p.rotation.z=k*Math.PI/4;box(p,0.5,2.8,0.08,0xe9e4da,0,1.7,0);hub.add(p)}box(g,0.2,1.2,2.4,0xe2432b,0,13,-1.4);g.position.set(rx(z)+sd*28,0,z);g.rotation.y=Math.PI;scene.add(g);MILLS.push(hub)}
[[260,1],[640,-1],[1010,-1]].forEach(a=>mill(...a));
for(let k=0;k<36;k++){const z=rnd()*LEN,sd=rnd()<.5?-1:1,b=cyl(scene,0.9,1.4,0xe6c25a,rx(z)+sd*(18+rnd()*60),0.9,z,1,14);b.rotation.set(Math.PI/2,0,rnd()*3)}
function banner(txt){const c=document.createElement('canvas');c.width=512;c.height=96;const t=new THREE.CanvasTexture(c);const draw=()=>{const g=c.getContext('2d');g.fillStyle='#16130f';g.fillRect(0,0,512,96);for(let i=0;i<32;i++){g.fillStyle=i%2?'#fff':'#16130f';g.fillRect(i*16,0,16,12);g.fillStyle=i%2?'#16130f':'#fff';g.fillRect(i*16,84,16,12)}g.fillStyle='#f2b632';g.font='62px Bangers, Impact, sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(txt,256,50);t.needsUpdate=true};draw();if(document.fonts)document.fonts.load('62px Bangers').then(draw).catch(()=>{});return t}
function arch(z,txt){const g=new THREE.Group(),hw=RW+1.6;for(const x of[-hw,hw])box(g,0.6,7,0.6,0xe2432b,x,3.5,0);const bm=new THREE.MeshBasicMaterial({map:banner(txt)}),geo=new THREE.BoxGeometry(hw*2+0.6,1.9,0.35),rm=toon(0xe2432b),m=new THREE.Mesh(geo,[rm,rm,rm,rm,bm,bm]);m.position.y=7.2;const o=new THREE.Mesh(geo,INK);o.scale.set(1.01,1.08,1.4);m.add(o);g.add(m);g.position.set(rx(z),0,z);g.rotation.y=Math.atan2(rd(z),1);scene.add(g)}
arch(0,'START');arch(LEN,'FINISH');arch(RAMP+40,'SWEET AIR ZONE');
const ramp=box(scene,6,0.3,6.2,0xb07a45,rx(RAMP-3),0.62,RAMP-3);ramp.rotation.set(-Math.atan(1.4/6),Math.atan2(rd(RAMP),1),0,'YXZ');
const rampH=(x,z)=>(z>RAMP-6&&z<RAMP&&Math.abs(x-rx(z))<3.1)?(z-RAMP+6)/6*1.4:0;

/* ---------- trucks, with cosmetic damage ---------- */
function buildTruck(s){
 const root=new THREE.Group(),body=new THREE.Group();root.add(body);root.rotation.order='YXZ';
 const L=s.L,Wd=2.1,r=s.r,b=r+0.3,fz=L/2,bz=-L/2,top=b+0.85,wf=s.wb/2,cf=s.cf||s.c1;
 const lower=box(body,Wd,0.85,L,s.c1,0,b+0.425,0,1,[4,3,10]);
 const stripe=box(body,Wd+0.03,0.13,L*0.8,s.c3,0,b+0.62,-0.05,0,[1,1,8]);
 const hood=new THREE.Group();hood.position.set(0,top+0.02,fz-L*0.30);body.add(hood);box(hood,Wd*0.84,0.12,L*0.28,s.c1,0,0.04,L*0.14);
 box(body,Wd*0.84,0.52,0.08,0x2b2a28,0,b+0.47,fz+0.03,0);
 const lights=[];for(const x of[-0.72,0.72]){const h=cyl(body,0.17,0.1,0xfff2b8,x,b+0.5,fz+0.07,0,14);h.rotation.x=Math.PI/2;lights.push(h)}
 const fb=box(body,Wd+0.24,0.22,0.26,0xd5dade,0,b+0.08,fz+0.1),rb=box(body,Wd+0.24,0.22,0.26,0xd5dade,0,b+0.08,bz-0.1);
 for(const x of[-1,1])for(const z of[wf,-wf])box(body,0.18,0.24,r*2.3,cf,x*(Wd/2+0.07),b+0.12,z);
 const ch=0.66,cy=top+ch/2,cs=fz-L*0.33,ce=s.type==='suv'?bz+0.12:cs-L*0.27,cl=cs-ce,cz=(cs+ce)/2;
 const glass=box(body,Wd*0.9,ch,cl,0x22384c,0,cy,cz,1,[3,2,6]),roof=box(body,Wd*0.97,0.14,cl+0.12,s.c2,0,top+ch+0.07,cz,1,[3,1,6]);
 if(s.type==='suv')box(body,Wd*0.93,ch,0.16,s.c2,0,cy,cs-cl*0.42,0);
 if(s.type==='pickup'){const bw=s.step?Wd*0.78:Wd,bl=ce-bz-0.1,bc=(ce-0.1+bz)/2;for(const x of[-1,1])box(body,0.12,0.5,bl,s.c1,x*(bw/2-0.06),top+0.25,bc);box(body,bw,0.5,0.12,s.c1,0,top+0.25,bz+0.06);box(body,bw-0.2,0.06,bl,0x6b4a2c,0,top+0.03,bc,0);if(s.step)for(const x of[-1,1])box(body,0.42,0.5,r*2.3,s.c1,x*(bw/2+0.22),top-0.1,-wf)}
 if(s.spare){const a=cyl(body,0.42,0.3,0x24211e,0,top+0.15,bz-0.3);a.rotation.x=Math.PI/2;const h=cyl(body,0.22,0.32,s.hub,0,top+0.15,bz-0.3,0);h.rotation.x=Math.PI/2}
 const p=cyl(body,0.09,0.7,0xc9ced3,Wd/2-0.4,b-0.02,bz-0.2,1,8);p.rotation.x=Math.PI/2;
 const tip=new THREE.Object3D();tip.position.set(Wd/2-0.4,b-0.02,bz-0.6);body.add(tip);
 const hoodPt=new THREE.Object3D();hoodPt.position.set(0,top+0.3,fz-L*0.2);body.add(hoodPt);
 const ant=new THREE.Group();ant.position.set(-Wd/2+0.12,top+0.1,fz-L*0.3);body.add(ant);cyl(ant,0.025,1.5,0x2b2a28,0,0.75,0,0,5);
 const wheels=[];
 for(const x of[-1,1])for(const z of[wf,-wf]){const st=new THREE.Group(),sp=new THREE.Group();st.position.set(x*(Wd/2+0.05),r,z);st.add(sp);root.add(st);
  const t=cyl(sp,r,0.56,0x24211e,0,0,0,1,18);t.rotation.z=Math.PI/2;const h=cyl(sp,r*0.55,0.6,s.hub,0,0,0,0,12);h.rotation.z=Math.PI/2;box(sp,0.62,r*0.18,r*0.9,0x24211e,0,0,0,0);wheels.push({st,sp,front:z>0})}
 const sh=new THREE.Mesh(new THREE.PlaneGeometry(Wd+0.7,L+0.5),new THREE.MeshBasicMaterial({color:0,transparent:true,opacity:0.28,depthWrite:false}));sh.rotation.x=-Math.PI/2;scene.add(sh);
 return{s,root,body,wheels,pipe:tip,hoodPt,shadow:sh,ant,hood,fb,rb,lights,glass,dent:[lower,stripe,glass,roof],dm:{f:0,r:0,s:0,all:0},open:0,L,Wd,b};
}
function dropTruck(t){if(!t)return;scene.remove(t.root);scene.remove(t.shadow);t.root.traverse(o=>{if(o.geometry&&o.geometry.type!=='IcosahedronGeometry')o.geometry.dispose()});t.shadow.geometry.dispose()}
const V2=new THREE.Vector3(),V=new THREE.Vector3();
const hash=(x,y,z)=>{const v=Math.sin(x*12.9898+y*78.233+z*37.719)*43758.5453;return v-Math.floor(v)-0.5};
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

/* ---------- hazards ---------- */
const HZ=[];
function cowMesh(g){box(g,1.1,1.0,2.1,0xf6f3ec,0,1.35,0);box(g,1.14,0.55,0.7,0x1d1b18,0,1.5,0.3,0);box(g,1.14,0.5,0.5,0x1d1b18,0,1.3,-0.7,0);box(g,0.62,0.62,0.78,0xf6f3ec,0,1.75,1.35);box(g,0.52,0.3,0.2,0xf0a3a8,0,1.6,1.78,0);for(const x of[-.3,.3])box(g,0.12,0.25,0.12,0xf4f1e8,x,2.15,1.2,0);const legs=[];for(const x of[-.35,.35])for(const z of[.7,-.7])legs.push(box(g,0.22,0.85,0.22,0xf6f3ec,x,0.42,z));return legs}
function cow(z,sd){const g=new THREE.Group(),legs=cowMesh(g);scene.add(g);const h={g,r:1.5,txt:'MOO!',cd:0,
 reset(){h.st=0;h.x=rx(z)+sd*15;h.trig=85+rnd()*35;g.position.set(h.x,0,z);g.rotation.y=sd*0.6},
 up(dt){if(h.st===0&&lead()>z-h.trig)h.st=1;if(h.st===1){h.x-=sd*2.8*dt;g.rotation.y=-sd*Math.PI/2;legs.forEach((l,i)=>l.rotation.x=Math.sin(clock*9+i*Math.PI)*0.5);if((h.x-rx(z))*sd<-15)h.st=2}g.position.x=h.x}};HZ.push(h)}
[[230,1],[420,-1],[860,1],[1150,-1]].forEach(a=>cow(...a));
function bale(z,sd){const g=new THREE.Group(),m=cyl(g,0.95,1.5,0xe6c25a,0,0,0,1,14);m.rotation.x=Math.PI/2;box(g,0.2,1.92,1.52,0xc9a23e,0,0,0,0);scene.add(g);const h={g,r:1.4,txt:'THUD!',cd:0,
 reset(){h.st=0;h.x=rx(z)+sd*34;g.position.set(h.x,0.95,z)},
 up(dt){if(h.st===0&&lead()>z-105)h.st=1;if(h.st===1){const v=-sd*10;h.x+=v*dt;g.rotation.z-=v/0.95*dt;if((h.x-rx(z))*sd<-40)h.st=2}g.position.x=h.x}};HZ.push(h)}
bale(600,-1);bale(1260,1);
(function(){const g=new THREE.Group();box(g,1.5,1.1,2.6,0x3f8f3a,0,1.25,0.3);box(g,1.1,0.4,1.4,0x3f8f3a,0,1.9,0.9);box(g,0.25,1.1,0.25,0x2b2a28,0.3,2.4,1.3);box(g,1.7,0.1,1.6,0xf2c230,0,3.0,-0.7);for(const x of[-.75,.75])for(const z of[-.05,-1.35])box(g,0.08,1.2,0.08,0x2b2a28,x,2.4,z,0);
 const W=[];for(const x of[-1.15,1.15]){const w=new THREE.Group();w.position.set(x,1.0,-0.7);const t=cyl(w,1.0,0.6,0x24211e,0,0,0,1,16);t.rotation.z=Math.PI/2;const hb=cyl(w,0.5,0.64,0xf2c230,0,0,0,0,10);hb.rotation.z=Math.PI/2;box(w,0.66,0.18,0.9,0x24211e,0,0,0,0);g.add(w);W.push(w)}
 for(const x of[-.8,.8]){const t=cyl(g,0.48,0.35,0x24211e,x,0.48,1.3,1,12);t.rotation.z=Math.PI/2}
 scene.add(g);const h={g,r:2.2,txt:'CRUNCH!',cd:0,reset(){h.st=0;h.z=470},up(dt){if(h.st===0&&lead()>h.z-230)h.st=1;if(h.st===1&&h.z<LEN-30){h.z+=6.5*dt;W.forEach(w=>w.rotation.x+=6.5*dt)}g.position.set(rx(h.z)-3.2,0,h.z);g.rotation.y=Math.atan2(rd(h.z),1)}};HZ.push(h)})();
(function(){const C=[];for(let k=0;k<10;k++){const g=new THREE.Group();box(g,0.42,0.4,0.55,0xffffff,0,0.35,0);box(g,0.1,0.18,0.18,0xe2432b,0,0.63,0.18,0);box(g,0.1,0.08,0.14,0xf2b632,0,0.5,0.34,0);scene.add(g);C.push({g})}
 const h={g:new THREE.Object3D(),r:0,said:0,reset(){h.said=0;C.forEach((c,k)=>{c.x=rx(320)+(k%5-2)*2.4;c.z=320+(k>4?3:-3)+rnd()*2;c.y=0;c.vy=0;c.vx=0;c.vz=0;c.st=0;c.g.rotation.y=rnd()*6})},
 up(dt){C.forEach(c=>{let near=null,nd=1e9;for(const p of racers()){const d=Math.hypot(c.x-p.x,c.z-p.z);if(d<nd){nd=d;near=p}}if(nd<24&&c.y<=0){c.st=1;c.vy=3+rnd()*3;const s=c.x>=near.x?1:-1;c.vx=s*(5+rnd()*5);c.vz=2+rnd()*4;c.g.rotation.y=Math.atan2(c.vx,c.vz);if(!h.said&&Math.hypot(c.x-tk.x,c.z-tk.z)<16){h.said=1;pop('BAWK!')}}
  if(c.st){c.vy-=18*dt;c.y=Math.max(0,c.y+c.vy*dt);c.x+=c.vx*dt;c.z+=c.vz*dt;if(c.y<=0){c.vx*=0.6;c.vz*=0.6}}c.g.position.set(c.x,c.y,c.z);c.g.rotation.z=c.y>0?Math.sin(clock*30)*0.3:0})}};HZ.push(h)})();
(function(){const Z=1000,g=new THREE.Group(),s=ball(g,4,0xbfc6cc,0,18,0,1,2);s.scale.y=0.25;ball(g,1.8,0x7fe0d0,0,18.6,0,1,2);const L=[];for(let k=0;k<8;k++){const a=k/8*Math.PI*2;L.push(ball(g,0.3,0xf2c230,Math.cos(a)*3.7,17.9,Math.sin(a)*3.7,0,0))}
 const beam=new THREE.Mesh(new THREE.ConeGeometry(4.6,17,24,1,true),new THREE.MeshBasicMaterial({color:0xd8ff9a,transparent:true,opacity:0.32,depthWrite:false,side:THREE.DoubleSide}));beam.position.y=8.6;g.add(beam);
 const cg=new THREE.Group();cowMesh(cg);cg.scale.setScalar(0.8);g.add(cg);scene.add(g);
 const h={g,r:0,cd:0,reset(){h.in=0},up(dt){const x=rx(Z)+Math.sin(clock*0.55)*6;g.position.set(x,Math.sin(clock*2)*0.4,Z);L.forEach((l,k)=>l.visible=((clock*6|0)+k)%2===0);cg.position.y=7+Math.sin(clock*1.3)*2;cg.rotation.set(clock*0.7,clock,0.3);
  const d=Math.hypot(tk.x-x,tk.z-Z);if(d<4.3&&mode==='drive'){tk.vy+=34*dt;if(!h.in){h.in=1;pop('WHOA!')}}else h.in=0}};HZ.push(h)})();

/* ---------- smoke ---------- */
const PUFF=[];for(let i=0;i<60;i++){const m=ball(scene,0.32,0xe9e6df,0,-5,0,1,0);m.visible=false;PUFF.push({m,t:9,life:1})}
let pi=0;
function puff(c,size,src,vx,vz,life){const p=PUFF[pi++%PUFF.length];src.getWorldPosition(V);p.m.position.copy(V);p.m.material=toon(c);p.t=0;p.life=life+Math.random()*0.25;p.size=size;p.m.visible=true;p.v=[(Math.random()-.5)*0.8+vx,0.8+Math.random(),(Math.random()-.5)*0.8+vz]}

/* ---------- V8 sound ---------- */
let AC=null,MS=null,muted=false,WAVE=null,NB=null,VP=null,VR=null,SQ=null;
function v8Wave(){const N=2048,H=220,sig=new Float32Array(N),off=[0,.014,-.009,.022,-.016,.007,.019,-.012],amp=[1,.76,.94,.68,.98,.8,.72,.9];
 for(let p=0;p<8;p++){const c=(p/8+off[p])*N;for(let i=0;i<N;i++){let t=(i-c)/N;t-=Math.floor(t);const s=t*8;if(s<1.5)sig[i]+=amp[p]*Math.exp(-s*4.2)*Math.sin(s*Math.PI*2*1.4)}}
 const re=new Float32Array(H+1),im=new Float32Array(H+1);for(let k=1;k<=H;k++){let a=0,b=0;for(let i=0;i<N;i++){const w=2*Math.PI*k*i/N;a+=sig[i]*Math.cos(w);b+=sig[i]*Math.sin(w)}re[k]=a/N;im[k]=b/N}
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
let tiltOn=false,tiltSeen=0,tiltAsked=0,p0=null;const tilt={s:0,p:0};
function onOri(e){if(e.beta==null||e.gamma==null)return;tiltSeen=performance.now();const b=e.beta*DEG,g=e.gamma*DEG;
 const ux=-Math.sin(g)*Math.cos(b),uy=Math.sin(b),uz=Math.cos(g)*Math.cos(b);
 let a=(screen.orientation&&screen.orientation.angle)||window.orientation||0;a=((a%360)+360)%360;let qx=ux,qy=uy;
 if(a===90){qx=uy;qy=-ux}else if(a===270){qx=-uy;qy=ux}else if(a===180){qx=-ux;qy=-uy}
 tilt.s=Math.asin(clamp(-qx,-1,1));tilt.p=Math.atan2(qy,uz);if(p0===null)p0=tilt.p}
const note=t=>{$('#tiltnote').textContent=t};
let tiltMsg='';
function askTilt(){if(!tiltBox.checked){tiltOn=false;return}
 if(!tiltOn){addEventListener('deviceorientation',onOri);tiltOn=true}tiltAsked=performance.now();tiltMsg='No motion data reached this page, so the tilt pad is on. Tilt steering works when the game runs on its own page.';
 try{if(typeof DeviceOrientationEvent!=='undefined'&&typeof DeviceOrientationEvent.requestPermission==='function'){
   DeviceOrientationEvent.requestPermission().then(r=>{if(r!=='granted')tiltMsg='Motion access was refused, so the tilt pad is on. To allow it, close the tab, reopen the game and tap Allow.'}).catch(()=>{});
 }}catch(e){}}
const dz=(v,d)=>Math.abs(v)<d?0:v-Math.sign(v)*d;

/* ---------- state ---------- */
let mode='garage',spec=TRUCKS[0],truck=null,tLeft=0,cnt=0,shake=0,clock=0,orb=0,hits=0,gear=0,rpm=800,shiftT=0,prevG=0,lastCnt=0,place=4,finPlace=0,portrait=false,raceT=0;
const GR=[0.27,0.48,0.72,1];
const tk={},ctl={s:0,l:0,g:0,b:0},key={},pad={on:0,s:0,l:0,t:0},btn={g:0,b:0,rev:0};
const cp=new THREE.Vector3(),look=new THREE.Vector3();
const RIV=[];
const racers=()=>[tk,...RIV];
const lead=()=>Math.max(tk.z||0,...RIV.map(r=>r.z));
function reset(){const z=8;Object.assign(tk,{x:rx(z)-3.2,z,h:Math.atan2(rd(z),1),vx:0,vz:0,w:0,y:0,vy:0,roll:0,rv:0,pitch:0,pv:0,air:0,ap:0,fw:0,lt:0,aL:0});HZ.forEach(h=>{h.cd=0;h.reset()});hits=0;gear=0;finPlace=0;raceT=0}
function spawn(){dropTruck(truck);truck=buildTruck(spec);scene.add(truck.root);
 RIV.forEach(r=>dropTruck(r.T));RIV.length=0;const grid=[[18,-3.2],[18,3.2],[8,3.2]];
 TRUCKS.filter(t=>t!==spec).forEach((s,i)=>{const T=buildTruck(s);scene.add(T.root);RIV.push({s,T,z:grid[i][0],base:grid[i][1],lane:grid[i][1],laneT:grid[i][1],v:0,skill:0.83+i*0.04+Math.random()*0.03,yaw:0,yv:0,roll:0,rv:0,cd:0,x:0,h:0,lv:0,fin:0})})}
function choose(i){sel=(i+TRUCKS.length)%TRUCKS.length;spec=TRUCKS[sel];card();reset();spawn();label()}
function label(){$('#mis').textContent=mode==='garage'?`Garage · Round ${ROUND.n}: ${ROUND.name}`:`Round ${ROUND.n} · ${spec.mis} · ${ROUND.limit} s limit`}
function setMode(m){mode=m;view.dataset.mode=m;label();if(m==='garage'){reset();spawn();pop('');note('')}}
function start(){askTilt();audioInit();reset();spawn();tLeft=ROUND.limit;cnt=3.2;lastCnt=4;p0=null;note('');setMode('count');cp.set(tk.x-Math.sin(tk.h)*10,5,tk.z-Math.cos(tk.h)*10);
 const r=view.getBoundingClientRect();if(r.top<0||r.bottom>innerHeight)scrollTo(0,scrollY+r.top-Math.max(0,(innerHeight-r.height)/2))}
const ord=n=>n+(['th','st','nd','rd'][n]||'th');
function end(ok){setMode('done');const st=ok?(finPlace===1?3:finPlace===2?2:1):0;$('#rt').textContent=ok?(finPlace===1?'First place!':'Made it!'):"Time's up!";$('#rs').textContent=ok?'★'.repeat(st)+'☆'.repeat(3-st):'';
 $('#rp').textContent=ok?`${spec.mis}: ${ord(finPlace)} of 4, ${tLeft.toFixed(1)} s to spare, ${hits} ${hits===1?'hit':'hits'}.`:`${Math.max(0,Math.round(LEN-tk.z))} m short of the finish. ${hits} ${hits===1?'hit':'hits'}.`}
function pop(t){const p=$('#pop');p.textContent=t;p.classList.remove('go');if(t){void p.offsetWidth;p.classList.add('go')}}
function hit(h){const hx=h.g.position.x,hz=h.g.position.z,dx=tk.x-hx,dz2=tk.z-hz,d=Math.hypot(dx,dz2)||1;damage(truck,hx,hz,0.9);tk.vx=tk.vx*0.35+dx/d*7;tk.vz=tk.vz*0.35+dz2/d*7;tk.w+=(Math.random()-.5)*4;shake=0.8;h.cd=1.3;hits++;pop(h.txt);bang(170,0.3,1.8)}

/* ---------- player physics: loose and powerful ---------- */
function phys(dt){
 const S=spec,f0=Math.sin(tk.h),f1=Math.cos(tk.h),l0=Math.cos(tk.h),l1=-Math.sin(tk.h);
 let fw=tk.vx*f0+tk.vz*f1,lt=tk.vx*l0+tk.vz*l1;
 const gh=rampH(tk.x,tk.z),onG=tk.y<=gh+0.02,off=Math.abs(tk.x-rx(tk.z))>RW+1.2,{s,l,g,b}=ctl;
 if(onG){const top=S.top*(off?0.72:1);let a=0;
  if(g)a+=S.acc*(1-Math.pow(clamp(fw/top,0,1),2.2))*(1+0.25*Math.max(-l,0)-0.1*Math.max(l,0))*(shiftT>0?0.3:1);
  if(b)a-=fw>0.5?26:8;
  a-=fw*(off?0.5:0.035)+(g||b?0:Math.sign(fw)*1.0);
  fw+=a*dt;if(fw<-11)fw=-11;if(!g&&!b&&Math.abs(fw)<0.5)fw=0;tk.aL=a;
  const pw=g*clamp(fw/16,0,1);
  const sf=clamp(fw/6,-1,1)/(1+Math.abs(fw)/45),tgt=-s*S.steer*sf*(1+0.5*l)*(1+0.35*pw);
  tk.w+=(tgt-tk.w)*Math.min(1,4*dt);
  const gr=S.grip*(off?0.75:1)*(1-0.45*Math.max(l,0)+0.35*Math.max(-l,0))*(1-0.35*pw)*(b&&fw>8?0.6:1);
  lt*=Math.exp(-gr*dt);fw-=Math.sign(fw)*Math.min(Math.abs(fw),Math.abs(lt)*0.1*dt);
  if(tk.ap)tk.ap*=Math.exp(-8*dt);
 }else{tk.w*=Math.exp(-dt);tk.ap+=l*2.4*dt;tk.aL=0}
 tk.vx=f0*fw+l0*lt;tk.vz=f1*fw+l1*lt;tk.fw=fw;tk.lt=onG?lt:0;
 tk.h+=tk.w*dt;
 const pz=tk.z;tk.x+=tk.vx*dt;tk.z+=tk.vz*dt;
 tk.vy-=24*dt;tk.y+=tk.vy*dt;
 if(pz<RAMP&&tk.z>=RAMP&&onG&&gh>0.5&&fw>6){tk.vy=fw*0.3;tk.y=1.4;tk.air=0.01}
 const g2=rampH(tk.x,tk.z);
 if(tk.y<=g2){if(tk.air>0.3&&mode==='drive'){if(Math.abs(tk.ap)>0.55){pop('OOF!');shake=0.9;tk.vx*=0.4;tk.vz*=0.4;tk.w+=(Math.random()-.5)*3;bang(140,0.3,1.6);hits++;const f=tk.ap>0?1:-1;damage(truck,tk.x+Math.sin(tk.h)*f*5,tk.z+Math.cos(tk.h)*f*5,1)}else{if(tk.air>0.6)pop('SWEET AIR!');shake=Math.max(shake,0.35)}}tk.y=g2;tk.vy=0;tk.air=0}else tk.air+=dt;
 const dx=tk.x-rx(tk.z);if(Math.abs(dx)>70){tk.x=rx(tk.z)+Math.sign(dx)*70;tk.vx*=-0.3}
 if(tk.z<-60){tk.z=-60;tk.vz=Math.abs(tk.vz)*0.3}
 const rT=clamp(tk.w*fw*0.012,-0.26,0.26);
 tk.rv+=((rT-tk.roll)*34-tk.rv*2.8)*dt;tk.roll+=tk.rv*dt;
 const pT=clamp(-tk.aL*0.014+l*0.035,-0.18,0.15);
 tk.pv+=((pT-tk.pitch)*30-tk.pv*3)*dt;tk.pitch+=tk.pv*dt;
 if(mode==='drive')for(const h of HZ){h.cd-=dt;if(h.r&&h.cd<=0&&tk.y<1.6){const d=Math.hypot(tk.x-h.g.position.x,tk.z-h.g.position.z);if(d<h.r+1.3)hit(h)}}
 return off;
}

/* ---------- rivals ---------- */
function rival(r,dt){const S=r.s;
 if(mode==='drive'||mode==='done'){
  let vt=S.top*0.8*r.skill*(1-clamp(Math.abs(rd(r.z+18)-rd(r.z-6))*3,0,0.3));
  const gap=r.z-tk.z;if(gap>70)vt*=0.8;else if(gap<-50)vt*=1.15;
  if(Math.abs(r.lane)>8.5)vt*=0.7;if(r.z>LEN+60)vt=0;
  r.laneT=r.base;
  for(const h of HZ){if(!h.r)continue;const ahead=h.g.position.z-r.z;if(ahead>0&&ahead<38){const hl=h.g.position.x-rx(h.g.position.z);if(Math.abs(hl-r.lane)<3.4)r.laneT=hl>0?-3.8:3.8}}
  r.v+=clamp(vt-r.v,-20*dt,S.acc*0.8*dt);
  for(const h of HZ){if(!h.r)continue;const d=Math.hypot(r.x-h.g.position.x,r.z-h.g.position.z);if(r.cd<=0&&d<h.r+1.2){r.v*=0.4;r.yv+=(Math.random()-.5)*9;damage(r.T,h.g.position.x,h.g.position.z,0.8);r.cd=1.2;if(Math.abs(r.z-tk.z)<35){bang(170,0.25,0.9)}}}
 }else r.v=0;
 r.cd-=dt;
 const pl=r.lane;r.lane+=(r.laneT-r.lane)*Math.min(1,1.6*dt);r.lane=clamp(r.lane,-14,14);
 r.z+=r.v*dt;r.lv=(r.lane-pl)/Math.max(dt,1e-3);r.x=rx(r.z)+r.lane;
 r.yv+=(-r.yaw*14-r.yv*2.5)*dt;r.yaw+=r.yv*dt;
 r.h=Math.atan2(rd(r.z),1)+Math.atan2(r.lv,Math.max(r.v,2))*0.9+r.yaw;
 const rT=clamp(-r.lv*0.05-r.yv*0.03,-0.22,0.22);r.rv+=((rT-r.roll)*34-r.rv*2.8)*dt;r.roll+=r.rv*dt;
 const T=r.T;T.root.position.set(r.x,0,r.z);T.root.rotation.y=r.h;T.body.rotation.z=r.roll;T.body.rotation.x=-0.04*(r.v<S.top*0.5&&r.v>0.5?1:0);
 T.wheels.forEach(w=>{w.sp.rotation.x+=r.v/S.r*dt;if(w.front)w.st.rotation.y=clamp(r.lv*0.08,-0.4,0.4)});
 T.shadow.position.set(r.x,0.12,r.z);T.shadow.rotation.z=r.h;
 if(T.open)T.hood.rotation.x=-(0.55+0.3*Math.sin(clock*17+r.z)*clamp(r.v/25,0,1));
}
function bumps(){for(const r of RIV){const dx=r.x-tk.x,dz2=r.z-tk.z,f0=Math.sin(tk.h),f1=Math.cos(tk.h),al=dx*f0+dz2*f1,sd=dx*f1-dz2*f0,reach=(spec.L+r.s.L)/2;
 if(Math.abs(al)>=reach||Math.abs(sd)>=2.35||tk.y>1)continue;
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
 const live=mode==='drive',now=performance.now();
 const useTilt=tiltOn&&now-tiltSeen<600&&!pad.on;
 if(live&&tiltOn&&tiltAsked&&now-tiltAsked>1600){if(now-tiltSeen>1500&&coarse)note(tiltMsg);tiltAsked=0}
 if(useTilt&&p0===null)p0=tilt.p;
 const ks=(key.right?1:0)-(key.left?1:0),kl=(key.fwd?1:0)-(key.back?1:0);
 let ts=0,tl=0;
 if(live){if(pad.on){ts=pad.s;tl=pad.l}else if(useTilt){ts=clamp(dz(tilt.s,2.5*DEG)/(22*DEG),-1,1);tl=clamp(dz(p0-tilt.p,3*DEG)/(18*DEG),-1,1)}else{ts=ks;tl=kl}}
 const rate=pad.on||useTilt?14:6;ctl.s+=(ts-ctl.s)*Math.min(1,rate*dt);ctl.l+=(tl-ctl.l)*Math.min(1,rate*dt);
 ctl.g=live&&(key.gas||btn.g)?1:0;ctl.b=live&&(key.brake||btn.b)?1:0;if(mode==='done'){ctl.g=0;ctl.b=1}
 $('#pad').classList.toggle('live',useTilt);
 const off=mode==='garage'?false:phys(dt);
 if(mode!=='garage')raceT+=dt;
 RIV.forEach(r=>rival(r,dt));if(mode!=='garage')bumps();
 HZ.forEach(h=>h.up(dt));MILLS.forEach((m,i)=>m.rotation.z+=dt*(1.2+i*0.3));
 if(mode==='count'){cnt-=dt;const c=Math.ceil(cnt-0.2);if(c!==lastCnt&&c>=0){lastCnt=c;pop(c>0?String(c):'GO!');bang(c>0?600:900,0.12,0.8)}if(cnt<=0.2){setMode('drive');if(tiltOn)p0=tilt.p}}
 if(mode==='drive'){tLeft-=dt;place=1+RIV.filter(r=>r.z>tk.z).length;if(tk.z>=LEN){finPlace=place;end(true)}else if(tLeft<=0){tLeft=0;end(false)}}
 const fw=tk.fw||0,t=truck;
 t.root.position.set(tk.x,tk.y,tk.z);t.root.rotation.y=tk.h;t.root.rotation.x=tk.ap;
 t.body.rotation.z=tk.roll;t.body.rotation.x=tk.pitch;
 t.body.position.y=off&&tk.y<0.05?Math.sin(clock*23)*0.05*Math.min(1,Math.abs(fw)/10):0;
 t.ant.rotation.z=-tk.roll*3-tk.rv*0.15;t.ant.rotation.x=tk.pitch*3;
 t.wheels.forEach(w=>{w.sp.rotation.x+=(w.front?fw:(ctl.g&&gear===0&&fw<14&&tk.y<0.1?fw+12:fw))/spec.r*dt;if(w.front)w.st.rotation.y=-ctl.s*0.5});
 if(t.open)t.hood.rotation.x=-(0.55+0.3*Math.sin(clock*17)*clamp(Math.abs(fw)/25,0,1));
 t.shadow.position.set(tk.x,0.12+rampH(tk.x,tk.z),tk.z);t.shadow.rotation.z=tk.h;t.shadow.material.opacity=0.28/(1+tk.y*0.4);
 const air=tk.y>0.3,load=mode==='garage'?(btn.rev||key.gas?1:0):ctl.g*(shiftT>0?0.15:1);
 const rp=drivetrain(dt,fw,ctl.g,air);
 if(AC){VP.set(rp,load,1);let nd=1e9,nr=null;for(const r of RIV){const d=Math.hypot(r.x-tk.x,r.z-tk.z);if(d<nd){nd=d;nr=r}}
  VR.set(nr?900+clamp(nr.v/nr.s.top,0,1)*4200+Math.sin(clock*0.7)*300:800,nr&&nr.v>1?0.8:0.1,mode==='garage'?0.25:1/(1+nd/14));
  SQ.gain.setTargetAtTime(clamp((Math.abs(tk.lt)-2.5)/9,0,0.45)+(ctl.g&&gear===0&&fw<12&&fw>1&&!air?0.25:0),AC.currentTime,0.05)}
 if(prevG&&!ctl.g&&fw>16){puff(0xff7a22,1.5,t.pipe,tk.vx*0.7,tk.vz*0.7,0.3);bang(900,0.09,1.2);setTimeout(()=>bang(1100,0.07,0.9),110)}prevG=ctl.g;
 const sp=Math.abs(fw);
 if(Math.random()<dt*(load?14:4))puff(0xe9e6df,1.2,t.pipe,tk.vx*0.7,tk.vz*0.7,0.75/(1+sp/6));
 const slide=Math.abs(tk.lt)>4||(ctl.g&&gear===0&&fw<14&&fw>0.5);
 if(slide&&tk.y<0.1&&Math.random()<dt*30){const w=t.wheels[Math.random()<.5?1:3];puff(0xf4f1e8,1.4,w.st,tk.vx*0.55,tk.vz*0.55,0.6)}
 if(t.dm.all>2.4&&Math.random()<dt*6)puff(0x4a4540,1.6,t.hoodPt,tk.vx*0.8,tk.vz*0.8,0.7);
 PUFF.forEach(p=>{if(!p.m.visible)return;p.t+=dt;const k=p.t/p.life;if(k>=1){p.m.visible=false;return}const dc=p.m.position.distanceTo(cam.position);p.m.scale.setScalar((Math.sin(k*Math.PI)*p.size+0.15)*clamp((dc-2)/6,0,1));p.m.position.x+=p.v[0]*dt;p.m.position.y+=p.v[1]*dt;p.m.position.z+=p.v[2]*dt});
 if(mode==='garage'){orb+=dt*0.3;const rr=portrait?11:9;cam.position.set(tk.x+Math.sin(orb)*rr,portrait?3.6:3.1,tk.z+Math.cos(orb)*rr);cam.lookAt(tk.x,portrait?-1.4:0.4,tk.z);setFov(portrait?62:50)}
 else{const f0=Math.sin(tk.h),f1=Math.cos(tk.h),back=portrait?11.5:9.5,up=portrait?6.6:3.9,ah=portrait?6:5;V.set(tk.x-f0*back,tk.y*0.6+up,tk.z-f1*back);cp.lerp(V,1-Math.exp(-5*dt));look.set(tk.x+f0*ah,tk.y*0.7+(portrait?-1.6:1.2),tk.z+f1*ah);
  cam.position.copy(cp);if(shake>0.01){cam.position.x+=(Math.random()-.5)*shake;cam.position.y+=(Math.random()-.5)*shake}shake*=Math.exp(-4*dt);cam.lookAt(look);setFov(baseFov+Math.min(16,sp*0.35),dt)}
 if(mode!=='garage'){const tm=$('#timer');tm.textContent=tLeft.toFixed(1);tm.classList.toggle('low',tLeft<10);$('#prog').style.width=clamp(tk.z/LEN,0,1)*100+'%';$('#spd').firstChild.nodeValue=Math.round(sp*2.237);$('#gear').textContent=fw<-0.5?'R':gear+1;$('#place').textContent=`${ord(finPlace||place)} / 4`}
 $('#phone').style.transform=`perspective(220px) rotateX(${ctl.l*30}deg) rotate(${ctl.s*28}deg)`;
 lines(sp);
}
let baseFov=60;
function setFov(f,dt){if(dt)f=cam.fov+(f-cam.fov)*Math.min(1,4*dt);if(Math.abs(cam.fov-f)>0.02){cam.fov=f;cam.updateProjectionMatrix()}}
function lines(v){sx.clearRect(0,0,W,H);if(v<20||mode!=='drive')return;const a=Math.min(.6,(v-20)/28),cx=W/2,cy=H*0.45,M=Math.hypot(W,H)/2;sx.strokeStyle=`rgba(255,255,255,${a})`;sx.lineWidth=2.2;sx.beginPath();for(let i=0;i<36;i++){const t=Math.random()*Math.PI*2,r0=M*(0.45+Math.random()*0.25);sx.moveTo(cx+Math.cos(t)*r0,cy+Math.sin(t)*r0);sx.lineTo(cx+Math.cos(t)*M*1.05,cy+Math.sin(t)*M*1.05)}sx.stroke()}
let W=1,H=1;
function size(){W=view.clientWidth;H=view.clientHeight;R.setSize(W,H,false);const asp=W/H;cam.aspect=asp;portrait=asp<0.9;baseFov=clamp(2*Math.atan(Math.tan(35*DEG)/asp)/DEG,56,84);cam.fov=baseFov;cam.updateProjectionMatrix();const d=Math.min(devicePixelRatio,2);sl.width=W*d;sl.height=H*d;sx.setTransform(d,0,0,d,0,0)}
const ro=new ResizeObserver(size);ro.observe(view);size();

/* ---------- input ---------- */
$('#prev').addEventListener('click',()=>choose(sel-1));$('#next').addEventListener('click',()=>choose(sel+1));
$('#drive').addEventListener('click',start);$('#again').addEventListener('click',start);
$('#rg').addEventListener('click',()=>setMode('garage'));$('#back').addEventListener('click',()=>setMode('garage'));
$('#mute').addEventListener('click',()=>{setMute(!muted);if(!muted)audioInit()});
const padEl=$('#pad');
function padMove(e){const r=padEl.getBoundingClientRect(),R2=r.width/2;pad.s=clamp((e.clientX-r.left-R2)/R2,-1,1);pad.l=clamp(-(e.clientY-r.top-R2)/R2,-1,1);if(Math.hypot(e.clientX-pad.x0,e.clientY-pad.y0)>8)pad.on=1}
padEl.addEventListener('pointerdown',e=>{padEl.setPointerCapture(e.pointerId);pad.x0=e.clientX;pad.y0=e.clientY;pad.t=performance.now();pad.down=1;if(!tiltOn){pad.on=1;padMove(e)}e.preventDefault()});
padEl.addEventListener('pointermove',e=>{if(pad.down)padMove(e)});
const padUp=()=>{if(tiltOn&&!pad.on&&performance.now()-pad.t<300){p0=tilt.p;pop('CENTRED')}pad.on=0;pad.down=0;pad.s=pad.l=0};padEl.addEventListener('pointerup',padUp);padEl.addEventListener('pointercancel',padUp);
for(const[id,k]of[['gas','g'],['brk','b'],['rev','rev']]){const el=$('#'+id);const on=e=>{if(k==='rev')audioInit();btn[k]=1;el.classList.add('on');e.preventDefault();try{el.setPointerCapture(e.pointerId)}catch(_){}},offF=()=>{btn[k]=0;el.classList.remove('on')};el.addEventListener('pointerdown',on);el.addEventListener('pointerup',offF);el.addEventListener('pointercancel',offF);el.addEventListener('lostpointercapture',offF);el.addEventListener('contextmenu',e=>e.preventDefault())}
const KM={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ArrowUp:'fwd',KeyW:'fwd',ArrowDown:'back',KeyS:'back',Space:'gas',KeyJ:'gas',ShiftLeft:'brake',ShiftRight:'brake',KeyK:'brake'};
addEventListener('keydown',e=>{const k=KM[e.code];if(mode==='garage'){if(k==='gas'&&view.matches(':hover')){audioInit();key.gas=1;e.preventDefault()}return}if(k){key[k]=1;e.preventDefault()}if(e.code==='KeyR'){start();e.preventDefault()}});
addEventListener('keyup',e=>{const k=KM[e.code];if(k)key[k]=0});
addEventListener('blur',()=>{for(const k in key)key[k]=0});

choose(0);
let last=performance.now();
function loop(now){const dt=Math.min(0.05,(now-last)/1000);last=now;frame(dt);R.render(scene,cam);requestAnimationFrame(loop)}
requestAnimationFrame(loop);
})();

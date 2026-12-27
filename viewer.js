// 3D floor viewer. Settings for each floor come from models.json.
{
const $=i=>document.getElementById(i), wait=$('wait'), still=matchMedia('(prefers-reduced-motion:reduce)').matches;
const O=MODEL.origin; // game position of the model's centre
const HORIZON=0x34486f;

async function load(){
  const r=await fetch('scene.json'); if(!r.ok) throw Error('scene '+r.status);
  const rd=r.body.getReader(), parts=[]; let n=0;
  for(;;){const {done,value}=await rd.read(); if(done)break; parts.push(value); n+=value.length; wait.textContent='Loading the floor… '+(n/1e6).toFixed(1)+' MB'}
  return JSON.parse(await new Blob(parts).text());
}

// shapes, one unit across, matching Roblox parts
function solid(p){const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(p.flat(),3)); g.computeVertexNormals(); return g}
const flat=g=>{const o=g.index?g.toNonIndexed():g; o.deleteAttribute('uv'); return o};
const h=.5;
function wedge(){const a=[-h,-h,-h],b=[h,-h,-h],c=[h,-h,h],d=[-h,-h,h],e=[-h,h,h],f=[h,h,h];
  return solid([a,b,c,a,c,d, d,c,f,d,f,e, a,e,f,a,f,b, a,d,e, b,f,c])}
function corner(){const a=[-h,-h,-h],b=[h,-h,-h],c=[h,-h,h],d=[-h,-h,h],t=[h,h,-h];
  return solid([a,b,c,a,c,d, b,a,t, c,b,t, a,d,t, d,c,t])}
const G=[flat(new THREE.BoxGeometry(1,1,1)),wedge(),corner(),flat(new THREE.IcosahedronGeometry(h,1)),
  flat(new THREE.CylinderGeometry(h,h,1,12).rotateZ(Math.PI/2)),flat(new THREE.CylinderGeometry(h,h,1,12)),flat(new THREE.CylinderGeometry(.12,h,1,6)),flat(new THREE.IcosahedronGeometry(h,0))]; // 7: small bulbs, fewer faces

// stone, wood and paving detail plus the lamp light, worked out from the position in the world
const glow={value:null}, on={value:1};
function matte(o){
  const m=new THREE.MeshLambertMaterial(o);
  m.onBeforeCompile=s=>{
    s.uniforms.glow=glow; s.uniforms.lampOn=on;
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute float mat; varying float vM; varying vec3 vW,vN;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvM=mat; vec4 wq=vec4(position,1.); vec3 wn=normal;\n#ifdef USE_INSTANCING\nwq=instanceMatrix*wq; mat3 im=mat3(instanceMatrix); wn=im*(wn/vec3(dot(im[0],im[0]),dot(im[1],im[1]),dot(im[2],im[2])));\n#endif\nvW=wq.xyz; vN=normalize(wn);');
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
varying float vM; varying vec3 vW,vN; uniform sampler2D glow; uniform float lampOn;
float hs(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}`)
    .replace('#include <color_fragment>',`#include <color_fragment>
{ vec3 an=abs(vN); vec2 u=an.y>.6?vW.xz:(an.x>an.z?vW.zy:vW.xy); float d=1., far=clamp(1.-fwidth(u.x)*1.5,0.,1.);
if(vM>.5&&vM<1.5) d=.8+.4*ns(u*.7)*(.6+.8*ns(u*2.3));
else if(vM>1.5&&vM<2.5) d=.86+.28*ns(u*vec2(.6,5.));
else if(vM>2.5&&vM<3.5){ vec2 g=u*.42,i=floor(g),f=fract(g); float a=9.,b=9.,id=0.; for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 o=vec2(x,y),q=o+.15+.7*vec2(hs(i+o),hs(i+o+7.))-f; float l=dot(q,q); if(l<a){b=a;a=l;id=hs(i+o+3.);}else if(l<b)b=l;} float e=smoothstep(.02,.16,sqrt(b)-sqrt(a)); d=an.y>.6?mix(.88,(.62+.38*e)*(.85+.3*id),far):.75; }
else if(vM>3.5&&vM<4.5) d=.95+.08*ns(u*.8);
diffuseColor.rgb*=d; }`)
    .replace('gl_FragColor = vec4( outgoingLight',`vec3 lg=texture2D(glow,(vW.xz+350.)/800.).rgb; float hf=exp(-max(vW.y-11.,0.)*.085)*step(-4.,vW.y);
outgoingLight+=diffuseColor.rgb*lg*hf*lampOn*(.55+.45*max(vN.y,0.));
gl_FragColor = vec4( outgoingLight`);
  };
  return m;
}
const solidM=matte({color:0xffffff}), clearM=matte({color:0xffffff,transparent:true,opacity:.5,depthWrite:false}), neonM=new THREE.MeshBasicMaterial({color:0xffffff,fog:true});

const scene=new THREE.Scene(), gr={0:new THREE.Group,1:new THREE.Group,off:new THREE.Group}; scene.add(gr[0],gr[1],gr.off);
const lamps=[], lit=[]; let ids=[];

function build(S){
  const n=S.parts.length/9, b={}, P=S.parts, col=S.cols.map(c=>new THREE.Color('#'+c));
  for(let i=0;i<n;i++){
    const o=i*9, m=P[o+2], f=P[o+3], k=f&3, t=f>>2, sh=P[o]===3&&Math.min(S.sizes[P[o+7]*3],S.sizes[P[o+7]*3+1],S.sizes[P[o+7]*3+2])<75?7:P[o];
    const put=(g,mm,c)=>{const key=g+'|'+sh+'|'+(mm===6?'n':t?'t':'s'); (b[key]=b[key]||[]).push([i,mm,c])};
    if(k===2){put(1,6,0xe09a50); put('off',m,null); lit.push(i)} else put(k,m,null);
    if(k===1&&m===6&&sh===0) lamps.push(i);
  }
  const M=new THREE.Matrix4,p=new THREE.Vector3,q=new THREE.Quaternion,s=new THREE.Vector3,c=new THREE.Color;
  for(const key in b){
    const [g,sh,kind]=key.split('|'), L=b[key], me=new THREE.InstancedMesh(G[sh].clone(),kind==='n'?neonM:kind==='t'?clearM:solidM,L.length), mat=new Float32Array(L.length);
    L.forEach(([i,mm,over],j)=>{
      const o=i*9,z=P[o+7]*3,r=P[o+8]*4; p.set(P[o+4],P[o+5],P[o+6]).multiplyScalar(.02);
      s.set(S.sizes[z],S.sizes[z+1],S.sizes[z+2]).multiplyScalar(.02); if(+sh===3||+sh===7){const d=Math.min(s.x,s.y,s.z);s.set(d,d,d)}
      q.set(S.rots[r],S.rots[r+1],S.rots[r+2],S.rots[r+3]).normalize();
      me.setMatrixAt(j,M.compose(p,q,s)); me.setColorAt(j,over!==null?c.set(over):col[P[o+1]]); mat[j]=mm;
    });
    me.geometry.setAttribute('mat',new THREE.InstancedBufferAttribute(mat,1));
    me.userData.ids=L.map(e=>e[0]); me.frustumCulled=false; me.castShadow=kind==='s'; me.receiveShadow=kind==='s'; gr[g].add(me);
  }
  for(const e of S.meshes){
    if(!e.i.length) continue;
    let g=new THREE.BufferGeometry; g.setAttribute('position',new THREE.Float32BufferAttribute(e.v.map(x=>x/2000),3)); g.setIndex(e.t); g=g.toNonIndexed(); g.computeVertexNormals();
    const neon=e.i[0][1]===6, me=new THREE.InstancedMesh(g,neon?neonM:solidM,e.i.length), mat=new Float32Array(e.i.length);
    e.i.forEach((a,j)=>{p.set(a[2],a[3],a[4]).multiplyScalar(.02);s.set(a[5],a[6],a[7]).multiplyScalar(.02);q.set(a[8],a[9],a[10],a[11]).normalize();me.setMatrixAt(j,M.compose(p,q,s));me.setColorAt(j,c.set('#'+a[0]));mat[j]=a[1]});
    g.setAttribute('mat',new THREE.InstancedBufferAttribute(mat,1)); me.frustumCulled=false; me.castShadow=me.receiveShadow=!neon; gr[0].add(me);
  }
  // paint every lamp and lit window into one light map seen from above
  const cv=document.createElement('canvas'); cv.width=cv.height=1024; const x=cv.getContext('2d'); x.fillStyle='#000'; x.fillRect(0,0,1024,1024); x.globalCompositeOperation='lighter';
  const spot=(i,r,a)=>{const u=(P[i*9+4]*.02+350)*1.28,v=(P[i*9+6]*.02+350)*1.28,gd=x.createRadialGradient(u,v,0,u,v,r*1.28); gd.addColorStop(0,`rgba(255,168,84,${a})`);gd.addColorStop(.4,`rgba(255,150,70,${a*.4})`);gd.addColorStop(1,'rgba(255,140,60,0)');x.fillStyle=gd;x.fillRect(u-r*1.3,v-r*1.3,r*2.6,r*2.6)};
  lamps.forEach(i=>P[i*9+5]*.02<30&&spot(i,26,.6)); lit.forEach(i=>spot(i,11,.1));
  glow.value=new THREE.CanvasTexture(cv); glow.value.flipY=false;
  // campfire flames
  for(const F of MODEL.fires||[])for(const [dx,dz,w,t,c] of [[1,0,4.2,17,0xff7a2c],[4.6,2.6,2.8,11,0xff8a35],[-4.4,-1.6,2.9,12,0xff8a35],[-1,4.6,2.6,10,0xff9a40],[1.6,-5,2.6,10,0xff9a40],[-3,3.4,2,13,0xffc060]]){const f=new THREE.Mesh(new THREE.ConeGeometry(w,t,6),new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:.85})); f.position.set(F[0]-O[0]+dx,F[1]-O[1]+t/2,F[2]-O[2]+dz); gr[1].add(f)}
  // soft halos
  const hp=[]; lamps.forEach(i=>hp.push(P[i*9+4]*.02,P[i*9+5]*.02,P[i*9+6]*.02));
  const hc=document.createElement('canvas'); hc.width=hc.height=64; const hx=hc.getContext('2d'),hg=hx.createRadialGradient(32,32,0,32,32,32); hg.addColorStop(0,'rgba(255,205,130,.75)');hg.addColorStop(.25,'rgba(255,160,80,.25)');hg.addColorStop(1,'rgba(255,140,60,0)');hx.fillStyle=hg;hx.fillRect(0,0,64,64);
  const hgeo=new THREE.BufferGeometry; hgeo.setAttribute('position',new THREE.Float32BufferAttribute(hp,3));
  gr[1].add(new THREE.Points(hgeo,new THREE.PointsMaterial({map:new THREE.CanvasTexture(hc),size:13,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:false})));
}

// night sky with stars, and the northern lights over the north side
const sky=new THREE.Mesh(new THREE.SphereGeometry(3000,32,20),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:{b:{value:new THREE.Color(HORIZON)}},
  vertexShader:'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'varying vec3 d;uniform vec3 b;float h(vec3 p){return fract(sin(dot(p,vec3(12.98,78.23,37.7)))*43758.5);}void main(){vec3 n=normalize(d);vec3 c=mix(b,vec3(.045,.075,.17),smoothstep(0.,.6,n.y));vec3 g=n*140.,q=floor(g);float s=step(.9965,h(q))*smoothstep(.45,.1,length(fract(g)-.5));c+=s*smoothstep(.05,.3,n.y);gl_FragColor=vec4(c,1.);}'}));
scene.add(sky); scene.fog=new THREE.Fog(HORIZON,650,2300);
const time={value:0};
if(MODEL.aurora) for(let k=0;k<3;k++){
  const g=new THREE.PlaneGeometry(1100,130,90,1), a=g.attributes.position;
  for(let i=0;i<a.count;i++){const x=a.getX(i); a.setZ(i,Math.sin(x*.008+k*2)*55+Math.sin(x*.021+k)*18)}
  const m=new THREE.Mesh(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,uniforms:{t:time,k:{value:k}},
    vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 u;uniform float t,k;void main(){float s=.6+.4*sin(u.x*34.+t*.35+k*3.)*sin(u.x*11.-t*.2);float a=pow(1.-u.y,1.6)*smoothstep(0.,.12,u.y)*smoothstep(0.,.2,u.x)*smoothstep(1.,.8,u.x);gl_FragColor=vec4(mix(vec3(.2,.95,.62),vec3(.42,.4,.95),u.y),a*s*.42);}'}));
  m.position.set(-20+k*60,265+k*22,-330-k*90); gr[1].add(m);
}

const R=new THREE.WebGLRenderer({canvas:$('view'),antialias:true,powerPreference:'high-performance'});
R.setPixelRatio(Math.min(devicePixelRatio,1.75)); R.shadowMap.enabled=true; R.shadowMap.type=THREE.PCFSoftShadowMap; R.shadowMap.autoUpdate=false;
scene.add(new THREE.HemisphereLight(0xa9bfe8,0x4a4a5c,.82));
const moon=new THREE.DirectionalLight(0xd9e4ff,.62); moon.position.set(-330,520,260); moon.castShadow=true; moon.shadow.mapSize.set(4096,4096); moon.shadow.bias=-.0006; moon.shadow.normalBias=.6;
Object.assign(moon.shadow.camera,{left:-560,right:560,top:560,bottom:-560,near:50,far:1500}); moon.target.position.set(90,0,0); scene.add(moon,moon.target);

const cam=new THREE.PerspectiveCamera(50,1,1,6000), ctl=new THREE.OrbitControls(cam,R.domElement);
Object.assign(ctl,{enableDamping:true,dampingFactor:.08,maxDistance:1100,minDistance:12,maxPolarAngle:1.53,autoRotate:!still,autoRotateSpeed:.45,screenSpacePanning:false});
const at=(x,y,z)=>new THREE.Vector3(x-O[0],y-O[1],z-O[2]);
const VIEWS={}; for(const k in MODEL.views) VIEWS[k]=MODEL.views[k].map(p=>at(...p));
const HOME=Object.keys(VIEWS)[0];
let fly=null;
function go(v,jump){const [p,t]=v; let q=p.clone(); if(innerWidth<innerHeight) q=t.clone().add(p.clone().sub(t).multiplyScalar(1.45)); if(jump||still){cam.position.copy(q);ctl.target.copy(t)}else fly={p0:cam.position.clone(),t0:ctl.target.clone(),p1:q,t1:t,s:performance.now()}}
for(const k in VIEWS){const b=document.createElement('button'); b.id='v-'+k.toLowerCase().replace(/ /g,'-'); b.textContent=k; b.onclick=()=>{ctl.autoRotate=k===HOME&&!still;go(VIEWS[k])}; $('views').append(b)}
R.domElement.addEventListener('pointerdown',()=>{ctl.autoRotate=false;fly=null}); R.domElement.addEventListener('wheel',()=>{fly=null},{passive:true});
function mode(a){gr[1].visible=a;gr.off.visible=!a;on.value=a?1:0;if(MODEL.compare){$('m-after').setAttribute('aria-pressed',a);$('m-before').setAttribute('aria-pressed',!a)}R.shadowMap.needsUpdate=true}
if(MODEL.compare){$('m-after').onclick=()=>mode(true);$('m-before').onclick=()=>mode(false)}
function size(){R.setSize(innerWidth,innerHeight,false);cam.aspect=innerWidth/innerHeight;cam.setViewOffset(innerWidth,innerHeight,0,Math.min(60,innerHeight*.06),innerWidth,innerHeight);cam.updateProjectionMatrix()} addEventListener('resize',size); size();
function frame(n){
  requestAnimationFrame(frame); if(!still) time.value=n/1000;
  if(fly){const u=Math.min(1,(n-fly.s)/1400),e=u*u*(3-2*u);cam.position.lerpVectors(fly.p0,fly.p1,e);ctl.target.lerpVectors(fly.t0,fly.t1,e);if(u===1)fly=null}
  ctl.update(); sky.position.copy(cam.position); R.render(scene,cam);
}
go(VIEWS[HOME],true);
load().then(S=>{build(S);mode(true);wait.remove();self.H={scene,gr,R,cam,ctl,VIEWS,at,go};requestAnimationFrame(frame)}).catch(e=>{console.error(e);wait.textContent='The model could not load. Reload the page to try again.'});
}

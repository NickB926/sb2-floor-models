// 3D floor viewer. Settings for each floor come from models.json.
{
const $=i=>document.getElementById(i), wait=$('wait'), still=matchMedia('(prefers-reduced-motion:reduce)').matches;
const O=MODEL.origin; // game position of the model's centre
const HORIZON=0x34486f;

async function load(){
  const r=await fetch('scene.json?v='+VERSION); if(!r.ok) throw Error('scene '+r.status);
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

// Surface patterns, drawn once into one repeating picture (64 studs wide): stone, wood, paving, snow in its four channels.
function rnd(n,seed){let x=seed*7919+13; const a=new Float32Array(n); for(let i=0;i<n;i++){x=(x*16807)%2147483647;a[i]=x/2147483647} return a}
function noise(cx,cy,seed){const g=rnd(cx*cy,seed); return (u,v)=>{u*=cx;v*=cy; const x=Math.floor(u),y=Math.floor(v); let f=u-x,h=v-y; f=f*f*(3-2*f);h=h*h*(3-2*h);
  const x1=(x+1)%cx,y0=y*cx,y1=((y+1)%cy)*cx; return (g[y0+x]*(1-f)+g[y0+x1]*f)*(1-h)+(g[y1+x]*(1-f)+g[y1+x1]*f)*h}}
function repeating(out,N){const x=new THREE.DataTexture(out,N,N,THREE.RGBAFormat); x.wrapS=x.wrapT=THREE.RepeatWrapping; x.magFilter=THREE.LinearFilter; x.minFilter=THREE.LinearMipmapLinearFilter; x.generateMipmaps=true; x.anisotropy=4; x.needsUpdate=true; return x}
// Close-up detail, 8 studs wide so it stays crisp with the camera against a wall: chips and cracks, wood grain, grit, snow crust.
function details(){
  const N=512, out=new Uint8Array(N*N*4), speck=rnd(N*N,31);
  const s1=noise(9,14,11),s2=noise(23,37,12),s3=noise(61,83,13),s4=noise(170,190,14),k2=noise(17,25,16);
  const w1=noise(3,40,21),w2=noise(7,110,22),w3=noise(20,256,23),bend=noise(4,5,24), c1=noise(150,150,26), g1=noise(40,40,25);
  const crack=(x,t)=>Math.min(1,Math.abs(x-.5)/t);
  for(let j=0,o=0;j<N;j++) for(let i=0;i<N;i++,o+=4){
    const u=i/N,v=j/N,q=speck[o>>2]-.5, fine=s4(u,v)-.5, mid=s3(u,v)-.5;
    const some=Math.max(0,Math.min(1,(s1(u,v)-.55)*5)), cr=1-.3*some*(1-crack(k2(u,v)+mid*.12,.03)); // short, faint cracks here and there
    const stone=(1.04+(s1(u,v)-.5)*.16+(s2(u,v)-.5)*.3+mid*.34+fine*.3+q*.12)*cr;
    const v2=(v+bend(u,v)*.05)%1, wood=(1.03+(w1(u,v2)-.5)*.35+(w2(u,v2)-.5)*.4+(w3(u,v)-.5)*.28+q*.08)*(.6+.4*crack(w1(u,v2),.05));
    const grit=1+(g1(u,v)-.5)*.16+mid*.2+(c1(u,v)-.5)*.28+q*.16, snow=1+(g1(u,v)-.5)*.05+(c1(u,v)-.5)*.07+q*.07;
    out[o]=Math.max(0,Math.min(255,stone*127)); out[o+1]=Math.max(0,Math.min(255,wood*127)); out[o+2]=Math.min(255,grit*127); out[o+3]=Math.min(255,snow*127);
  }
  return repeating(out,N);
}
function patterns(){
  const N=1024, out=new Uint8Array(N*N*4);
  const a=noise(45,45,1), b=noise(147,147,2), w=noise(38,320,3), n=noise(51,51,4), C=27, px=rnd(C*C,5), py=rnd(C*C,6), tone=rnd(C*C,7);
  for(let j=0,o=0;j<N;j++) for(let i=0;i<N;i++,o+=4){
    const u=i/N,v=j/N, gx=u*C,gy=v*C,ix=Math.floor(gx),iy=Math.floor(gy); let d1=9,d2=9,t=0;
    for(let y=iy-1;y<iy+2;y++) for(let x=ix-1;x<ix+2;x++){const k=((y+C)%C)*C+(x+C)%C, dx=x+.15+.7*px[k]-gx, dy=y+.15+.7*py[k]-gy, d=dx*dx+dy*dy; if(d<d1){d2=d1;d1=d;t=tone[k]}else if(d<d2)d2=d}
    let e=Math.min(1,Math.max(0,(Math.sqrt(d2)-Math.sqrt(d1)-.025)/.09)); e=e*e*(3-2*e);
    out[o]=(.8+.4*a(u,v)*(.6+.8*b(u,v)))*159; out[o+1]=(.86+.28*w(u,v))*159; out[o+2]=(.62+.38*e)*(.85+.3*t)*159; out[o+3]=(.95+.08*n(u,v))*159;
  }
  return repeating(out,N);
}
const SHADOW=matchMedia('(pointer:coarse)').matches?2048:4096;
// One light shader for everything: sky and moon light per corner, then one look-up each for pattern, lamp light and moon shadow.
const U={glow:{value:null},on:{value:1},pat:{value:patterns()},fin:{value:details()},sh:{value:null},shM:{value:new THREE.Matrix4},moon:{value:new THREE.Vector3},fogC:{value:new THREE.Color(HORIZON)}}, on=U.on, glow=U.glow;
const matte=o=>new THREE.ShaderMaterial({...o,uniforms:U,vertexShader:`
attribute float mat; uniform mat4 shM; uniform vec3 moon; uniform float on;
varying vec3 vC,vM,vS; varying vec4 vP; varying vec4 vU; varying vec2 vF;
void main(){
  vec4 w=vec4(position,1.); vec3 n=normal;
#ifdef USE_INSTANCING
  w=instanceMatrix*w; mat3 im=mat3(instanceMatrix); n=im*(n/vec3(dot(im[0],im[0]),dot(im[1],im[1]),dot(im[2],im[2])));
#endif
  n=normalize(n);
#ifdef USE_COLOR
  vec3 c=color.rgb;
#elif defined(USE_INSTANCING_COLOR)
  vec3 c=instanceColor;
#else
  vec3 c=vec3(1.);
#endif
  vC=c*mix(vec3(.290,.290,.361),vec3(.663,.749,.910),n.y*.5+.5)*.82;
  vM=c*vec3(.851,.894,1.)*.62*max(dot(n,moon),0.);
  vec4 s=shM*vec4(w.xyz+n*.6,1.); vS=s.xyz; vS.z-=.0006;
  vec3 a=abs(n); vec2 u=a.y>.6?w.xz:(a.x>a.z?w.zy:w.xy);
  float m=mat+.5; if(m>8.?a.y>.6:m>7.) u=u.yx; // upright posts, and boards lying the other way: turn the grain along them
  vP=vec4(m>1.&&m<2.,(m>2.&&m<3.)||m>7.,m>3.&&m<4.&&a.y>.6,m>4.&&m<5.); // which pattern
  float plain=1.-dot(vP,vec4(1.)); if(m>3.&&m<4.&&a.y<=.6){vP.x=.87;plain=0.;}
  vU=vec4(u/64.,(w.xz+350.)/800.); 
  vec4 v=viewMatrix*w; vF=vec2(-v.z,plain); vG=c*on*(.55+.45*max(n.y,0.)); vH=w.y; gl_Position=projectionMatrix*v;
}`.replace('varying vec2 vF;','varying vec2 vF; varying vec3 vG; varying float vH;'),fragmentShader:`
varying vec3 vC,vM,vS,vG; varying vec4 vP,vU; varying vec2 vF; varying float vH;
uniform sampler2D glow,pat,fin,sh; uniform vec3 fogC; uniform float opacity;
const vec4 K=vec4(1./(256.*256.*256.),1./(256.*256.),1./256.,1.)*(255./256.);
float lit(vec2 p){return step(vS.z,dot(texture2D(sh,p),K));}
void main(){
  float d=dot(texture2D(pat,vU.xy),vP)*dot(texture2D(fin,vU.xy*8.),vP)*3.22+vF.y;
  vec3 c=vC;
  if(vM.b>.004){ vec2 t=vS.xy*SHN-.5,f=fract(t); t=(floor(t)+.5)/SHN; float e=1./SHN;
    c+=vM*mix(mix(lit(t),lit(t+vec2(e,0.)),f.x),mix(lit(t+vec2(0.,e)),lit(t+e),f.x),f.y); }
  if(vH>-4.) c+=vG*texture2D(glow,vU.zw).rgb*exp(-max(vH-11.,0.)*.085);
  gl_FragColor=vec4(mix(c*d,fogC,smoothstep(650.,2300.,vF.x)),ALPHA);
}`.replace(/SHN/g,(SHADOW+'.')).replace('ALPHA',o.transparent?'.5':'1.')});
const solidV=matte({vertexColors:true}), clearV=matte({vertexColors:true,transparent:true,depthWrite:false}), neonV=new THREE.MeshBasicMaterial({vertexColors:true,fog:true});
const solidM=matte({}), neonM=new THREE.MeshBasicMaterial({color:0xffffff,fog:true});

const scene=new THREE.Scene(), gr={0:new THREE.Group,1:new THREE.Group,off:new THREE.Group}; scene.add(gr[0],gr[1],gr.off);
const lamps=[], lit=[], blocks=[];

function build(S){
  // Join the pieces of each block of the map into a few big meshes. S.far and S.near say which sides of a piece
  // can be seen from a distance and which only from close by; sides nobody can see are left out.
  const cell=165, P=S.parts, n=P.length/9, col=S.cols.map(c=>new THREE.Color('#'+c)), tri=[2,1,0,0,0,0,0,0], b={};
  for(let i=0;i<n;i++){
    const o=i*9, m=P[o+2], k=P[o+3]&3, t=P[o+3]>>2&1, z=P[o+7]*3, sz=S.sizes, small=Math.min(sz[z],sz[z+1],sz[z+2]), big=Math.max(sz[z],sz[z+1],sz[z+2])*.02;
    const sh=P[o]===3&&small<75?7:P[o], where=Math.floor(P[o+4]*.02/cell)+','+Math.floor(P[o+6]*.02/cell);
    const put=(g,mm,c,mask,range)=>{if(!mask)return; const key=g+'|'+(mm===6?'n':t?'t':'s')+'|'+range+'|'+where; (b[key]=b[key]||[]).push([i,sh,mm,c,mask])};
    const both=(g,mm,c)=>{const f=t?255:S.far[i]; put(g,mm,c,f,big<.7?0:big<1.6?1:big<5?2:3); put(g,mm,c,t?0:S.near[i],0)};
    if(k===2){both(1,6,0xe09a50); both('off',m,null); lit.push(i)} else both(k,m,null);
    if(k===1&&m===6&&sh===0) lamps.push(i);
  }
  const M=new THREE.Matrix4,p=new THREE.Vector3,q=new THREE.Quaternion,s=new THREE.Vector3,v=new THREE.Vector3,c=new THREE.Color;
  const faces=(sh,mask)=>{const all=G[sh].attributes.position.count/3, per=tri[sh], out=[]; for(let f=0;f<all;f++) if(!per||mask>>Math.floor(f/per)&1) out.push(f); return out};
  for(const key in b){
    const [g,kind,range]=key.split('|'), L=b[key]; let count=0, tris=0; for(const e of L){const f=faces(e[1],e[4]).length; tris+=f*3; count+=tri[e[1]]===2?f*2:f*3}
    const pos=new Float32Array(count*3), nor=new Int8Array(count*4), cl=new Uint8Array(count*4), mat=new Uint8Array(count), ind=new Uint32Array(tris); let w=0, x=0;
    for(const [i,sh,mm,over,mask] of L){
      const o=i*9,z=P[o+7]*3,r=P[o+8]*4; p.set(P[o+4],P[o+5],P[o+6]).multiplyScalar(.02);
      s.set(S.sizes[z],S.sizes[z+1],S.sizes[z+2]).multiplyScalar(.02); if(sh===3||sh===7){const d=Math.min(s.x,s.y,s.z);s.set(d,d,d)}
      q.set(S.rots[r],S.rots[r+1],S.rots[r+2],S.rots[r+3]).normalize(); M.compose(p,q,s); if(over!==null) c.set(over); else c.copy(col[P[o+1]]);
      let look=mm; if(mm===2){v.set(s.x>=s.y&&s.x>=s.z?1:0,s.y>s.x&&s.y>=s.z?1:0,s.z>s.x&&s.z>s.y?1:0).applyQuaternion(q); look=Math.abs(v.y)>.7?7:Math.abs(v.z)>Math.abs(v.x)?8:2}
      const gp=G[sh].attributes.position, gn=G[sh].attributes.normal;
      const quad=tri[sh]===2; // box sides share corners: four points in place of six
      for(const f of faces(sh,mask)) for(let j=f*3;j<f*3+3;j++){
        if(quad&&f%2&&j%3!==1){ind[x++]=w-2; continue}
        ind[x++]=w;
        v.fromBufferAttribute(gp,j).applyMatrix4(M).toArray(pos,w*3);
        v.fromBufferAttribute(gn,j).divide(s).normalize().applyQuaternion(q); nor[w*4]=v.x*127;nor[w*4+1]=v.y*127;nor[w*4+2]=v.z*127;
        cl[w*4]=c.r*255;cl[w*4+1]=c.g*255;cl[w*4+2]=c.b*255;cl[w*4+3]=255; mat[w++]=look;
      }
    }
    const geo=new THREE.BufferGeometry; geo.setAttribute('position',new THREE.BufferAttribute(pos,3)); geo.setAttribute('normal',new THREE.BufferAttribute(nor,4,true));
    geo.setAttribute('color',new THREE.BufferAttribute(cl,4,true)); geo.setAttribute('mat',new THREE.BufferAttribute(mat,1)); geo.setIndex(new THREE.BufferAttribute(ind,1)); geo.computeBoundingSphere();
    const me=new THREE.Mesh(geo,kind==='n'?neonV:kind==='t'?clearV:solidV); blocks.push([me,geo.boundingSphere,+range]);
    me.castShadow=kind==='s'&&range>1; me.receiveShadow=kind==='s'; me.matrixAutoUpdate=false; gr[g].add(me);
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
sky.renderOrder=1e5; scene.add(sky); scene.fog=new THREE.Fog(HORIZON,650,2300);
const time={value:0};
if(MODEL.aurora) for(let k=0;k<3;k++){
  const g=new THREE.PlaneGeometry(1100,130,90,1), a=g.attributes.position;
  for(let i=0;i<a.count;i++){const x=a.getX(i); a.setZ(i,Math.sin(x*.008+k*2)*55+Math.sin(x*.021+k)*18)}
  const m=new THREE.Mesh(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,uniforms:{t:time,k:{value:k}},
    vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 u;uniform float t,k;void main(){float s=.6+.4*sin(u.x*34.+t*.35+k*3.)*sin(u.x*11.-t*.2);float a=pow(1.-u.y,1.6)*smoothstep(0.,.12,u.y)*smoothstep(0.,.2,u.x)*smoothstep(1.,.8,u.x);gl_FragColor=vec4(mix(vec3(.2,.95,.62),vec3(.42,.4,.95),u.y),a*s*.42);}'}));
  m.position.set(-20+k*60,265+k*22,-330-k*90); gr[1].add(m);
}

// Quality steps down by itself when frames take too long. Each step: pixels per screen pixel, how far small things show.
const STEPS=[[2,1],[1.5,.8],[1.25,.6],[1,.45],[.8,.35]], RANGE=[150,330,800,Infinity];
let step=devicePixelRatio>=2&&matchMedia('(pointer:coarse)').matches?1:0, sharp=true, dirty=true, soft=false; // soft: no graphics chip
// Built-in and phone graphics are slow at smoothing edges, so there the picture is drawn plain while moving and extra fine once still.
const chip=(()=>{try{const g=document.createElement('canvas').getContext('webgl'),x=g.getExtension('WEBGL_debug_renderer_info'),n=g.getParameter(x?x.UNMASKED_RENDERER_WEBGL:g.RENDERER);g.getExtension('WEBGL_lose_context')?.loseContext();return n}catch(e){return ''}})();
const smooth=devicePixelRatio<2&&/nvidia|geforce|radeon.*(rx|pro)|apple m\d|arc\W/i.test(chip);
let R; try{R=new THREE.WebGLRenderer({canvas:$('view'),antialias:smooth,powerPreference:'high-performance'})}catch(e){wait.textContent='This browser can\'t show 3D right now. Turn on hardware acceleration in its settings, or try another browser.';throw e}
R.shadowMap.enabled=true; R.shadowMap.type=THREE.BasicShadowMap; R.shadowMap.autoUpdate=false;
{if(/swiftshader|llvmpipe|software|basic render/i.test(chip)){step=3;soft=true;pixels(false);const w=document.createElement('p');w.textContent='Your browser has hardware acceleration turned off, so this will be slow. Turn it on in the browser settings and reload.';document.querySelector('header').append(w)}}
scene.add(new THREE.HemisphereLight(0xa9bfe8,0x4a4a5c,.82));
const moon=new THREE.DirectionalLight(0xd9e4ff,.62); moon.position.set(-330,520,260); moon.castShadow=true; moon.shadow.mapSize.setScalar(SHADOW); moon.shadow.bias=-.0006; moon.shadow.normalBias=.6;
Object.assign(moon.shadow.camera,{left:-560,right:560,top:560,bottom:-560,near:50,far:1500}); moon.target.position.set(90,0,0); scene.add(moon,moon.target); U.moon.value.copy(moon.position).sub(moon.target.position).normalize();

const cam=new THREE.PerspectiveCamera(50,1,1,6000), ctl=new THREE.OrbitControls(cam,R.domElement);
Object.assign(ctl,{enableDamping:true,dampingFactor:.08,maxDistance:1100,minDistance:12,maxPolarAngle:1.53,autoRotate:!still,autoRotateSpeed:.45,screenSpacePanning:false});
const at=(x,y,z)=>new THREE.Vector3(x-O[0],y-O[1],z-O[2]);
const VIEWS={}; for(const k in MODEL.views) VIEWS[k]=MODEL.views[k].map(p=>at(...p));
const HOME=Object.keys(VIEWS)[0];
let fly=null;
function go(v,jump){const [p,t]=v; let q=p.clone(); if(innerWidth<innerHeight) q=t.clone().add(p.clone().sub(t).multiplyScalar(1.45)); if(jump||still){cam.position.copy(q);ctl.target.copy(t)}else fly={p0:cam.position.clone(),t0:ctl.target.clone(),p1:q,t1:t,s:performance.now()}}
for(const k in VIEWS){const b=document.createElement('button'); b.id='v-'+k.toLowerCase().replace(/ /g,'-'); b.textContent=k; b.onclick=()=>{ctl.autoRotate=k===HOME&&!still;go(VIEWS[k])}; $('views').append(b)}
R.domElement.addEventListener('pointerdown',()=>{ctl.autoRotate=false;fly=null}); R.domElement.addEventListener('wheel',()=>{fly=null},{passive:true});
function mode(a){gr[1].visible=a;gr.off.visible=!a;on.value=a?1:0;if(MODEL.compare){$('m-after').setAttribute('aria-pressed',a);$('m-before').setAttribute('aria-pressed',!a)}R.shadowMap.needsUpdate=true;dirty=true}
if(MODEL.compare){$('m-after').onclick=()=>mode(true);$('m-before').onclick=()=>mode(false)}
function pixels(full){sharp=full;
  const most=Math.sqrt(8e6/(innerWidth*innerHeight)), still=smooth?devicePixelRatio:Math.max(2,devicePixelRatio);
  R.setPixelRatio(full?soft?1:Math.min(still,3,Math.max(1,most)):Math.min(devicePixelRatio,STEPS[step][0]))}
function size(){R.setSize(innerWidth,innerHeight,false);cam.aspect=innerWidth/innerHeight;cam.setViewOffset(innerWidth,innerHeight,0,Math.min(60,innerHeight*.06),innerWidth,innerHeight);cam.updateProjectionMatrix();dirty=true} addEventListener('resize',size); pixels(true); size();
function lod(){const far=STEPS[step][1]; for(const [m,s,r] of blocks){const d=cam.position.distanceTo(s.center);
  m.visible=r===3||d-s.radius<RANGE[r]*far; m.renderOrder=m.material.transparent?-d:d}} // nearest first, so hidden parts cost nothing
let baked=false;
function draw(){
  if(R.shadowMap.needsUpdate) for(const b of blocks) b[0].visible=true; // shadows are baked once, with everything in place
  else lod();
  baked=R.shadowMap.needsUpdate; sky.position.copy(cam.position); R.render(scene,cam); if(baked){U.sh.value=moon.shadow.map.texture;U.shM.value.copy(moon.shadow.matrix);lod();R.render(scene,cam)}
}
ctl.addEventListener('change',()=>{dirty=true});
addEventListener('focus',()=>{fails.fill(0)});
let last=0, times=[], rest=0; const fails=[0,0,0,0,0];
function frame(n){
  requestAnimationFrame(frame); const dt=n-last; last=n;
  if(fly){const u=Math.min(1,(n-fly.s)/1400),e=u*u*(3-2*u);cam.position.lerpVectors(fly.p0,fly.p1,e);ctl.target.lerpVectors(fly.t0,fly.t1,e);if(u===1)fly=null;dirty=true}
  ctl.update();
  if(!dirty){ // nothing moved: draw one sharp picture, then stop working
    if(rest>=0&&(rest+=dt)>120){rest=-1; if(!sharp){pixels(true);draw()}}
    times=[]; return;
  }
  dirty=false; rest=0; if(!still) time.value=n/1000;
  if(sharp&&(step>0||!smooth||devicePixelRatio>1.5)) pixels(false);
  draw();
  if(dt>700||baked){times=[];baked=false;return}
  times.push(dt); const n2=times.length; if(n2<6) return;
  const mid=[...times].sort((a,b)=>a-b)[n2>>1]; // the middle frame time, so a single hiccup doesn't count
  if(mid>36&&(n2>=14||mid>90)&&step<STEPS.length-1){fails[step]++; step=Math.min(STEPS.length-1,step+(mid>60?2:1)); pixels(false); draw(); if(step>2) ctl.autoRotate=false; times=[]}
  else if(n2>=45){if(mid<18&&step>0&&fails[step-1]<2){step--; pixels(false); draw()} times=[]}
}
go(VIEWS[HOME],true);
load().then(S=>{build(S);mode(true);wait.remove();self.H={SHADOW,scene,gr,R,cam,ctl,VIEWS,at,go,lod,get step(){return step}};requestAnimationFrame(frame)}).catch(e=>{console.error(e);wait.textContent='The model could not load. Reload the page to try again.'});
}

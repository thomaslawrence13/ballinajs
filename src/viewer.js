// Ballina, Co. Mayo: a town model built from OpenStreetMap and EU-DEM data.
// Units are metres: x east, z south (north is -z), y up. Origin 54.1149 N, 9.1530 W.
window.__boot=function(){
"use strict";
const D=JSON.parse(document.getElementById('ballina-data').textContent);
const $=id=>document.getElementById(id);
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
const lerp=(a,b,t)=>a+(b-a)*t;
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
function hashi(a,b){let h=(a|0)*374761393+(b|0)*668265263;h=(h^(h>>>13))*1274126177;h^=h>>>16;return (h>>>0)/4294967296;}
function rng(seed){let s=(seed>>>0)||1;return()=>{s^=s<<13;s>>>=0;s^=s>>>17;s^=s<<5;s>>>=0;return s/4294967296;};}
const _c=new THREE.Color();
// Colours are written in sRGB and converted to the renderer's linear space.
function lin(hex){_c.set(hex).convertSRGBToLinear();return [_c.r,_c.g,_c.b];}
function C(hex){return new THREE.Color(hex).convertSRGBToLinear();}
function pick(list,h){let t=0;for(const e of list)t+=e[1];h*=t;for(const e of list){h-=e[1];if(h<=0)return e[0];}return list[list.length-1][0];}

/* ================= renderer, scene, sky ================= */
const R=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:true});
R.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
R.setSize(innerWidth,innerHeight);
R.outputEncoding=THREE.sRGBEncoding;
R.toneMapping=THREE.ACESFilmicToneMapping;R.toneMappingExposure=1.0;
R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFSoftShadowMap;
document.body.appendChild(R.domElement);
const MAXANISO=Math.min(8,R.capabilities.getMaxAnisotropy());
const SC=new THREE.Scene();
const FOG=C('#c4c9cc');
SC.fog=new THREE.Fog(FOG,350,2600);
SC.background=FOG.clone();

// Overcast Atlantic sky: a bright, even cloud deck with soft darker billows.
const skyMat=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,
  uniforms:{top:{value:C('#aeb7bf')},hor:{value:FOG.clone()},lite:{value:C('#e3e5e4')},dark:{value:C('#8e979e')}},
  vertexShader:`varying vec3 vD;void main(){vD=normalize(position);vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_Position.z=gl_Position.w*.9999;}`,
  fragmentShader:`varying vec3 vD;uniform vec3 top,hor,lite,dark;
  float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n(p);p*=2.03;a*=.5;}return s;}
  void main(){float y=max(vD.y,0.);vec2 p=vD.xz/(y+.12)*1.6;float c=fbm(p+vec2(3.,7.));float c2=fbm(p*2.3-vec2(5.,1.));
  vec3 col=mix(top,lite,smoothstep(.35,.75,c));col=mix(col,dark,smoothstep(.55,.85,c2)*.45);
  col=mix(hor,col,smoothstep(0.,.32,y));if(vD.y<0.)col=hor;gl_FragColor=vec4(col,1.);}`});
const sky=new THREE.Mesh(new THREE.SphereGeometry(9000,32,16),skyMat);
sky.frustumCulled=false;sky.renderOrder=-1;
SC.add(sky);
// Reflection map for glass and water: the overcast sky painted onto a small cube.
const ENV=(()=>{
  const S=128,top=lin('#aeb7bf'),hor=lin('#c4c9cc'),lite=lin('#e3e5e4'),gnd=lin('#5f6455');
  const hs=(x,y)=>{const h=Math.sin(x*127.1+y*311.7)*43758.5453;return h-Math.floor(h);};
  const vn=(x,y)=>{const i=Math.floor(x),j=Math.floor(y),f=x-i,g=y-j,u=f*f*(3-2*f),v=g*g*(3-2*g);return lerp(lerp(hs(i,j),hs(i+1,j),u),lerp(hs(i,j+1),hs(i+1,j+1),u),v);};
  const faces=[(u,v)=>[1,-v,-u],(u,v)=>[-1,-v,u],(u,v)=>[u,1,v],(u,v)=>[u,-1,-v],(u,v)=>[u,-v,1],(u,v)=>[-u,-v,-1]];
  const imgs=faces.map(f=>{const c=document.createElement('canvas');c.width=c.height=S;const x=c.getContext('2d'),im=x.createImageData(S,S);
    for(let j=0;j<S;j++)for(let i=0;i<S;i++){let d=f(2*(i+.5)/S-1,2*(j+.5)/S-1);const l=Math.hypot(...d);d=d.map(q=>q/l);
      let col;if(d[1]<0)col=hor.map((q,k)=>lerp(q,gnd[k],smooth(0,.25,-d[1])));
      else{const py=d[1]+.12,cl=vn(d[0]/py*1.6+3,d[2]/py*1.6+7)*.6+vn(d[0]/py*3.4,d[2]/py*3.4)*.4;
        col=top.map((q,k)=>lerp(q,lite[k],smooth(.4,.7,cl)));col=hor.map((q,k)=>lerp(q,col[k],smooth(0,.3,d[1])));}
      const o=(j*S+i)*4;for(let k=0;k<3;k++)im.data[o+k]=Math.round(255*Math.pow(clamp(col[k],0,1),1/2.2));im.data[o+3]=255;}
    x.putImageData(im,0,0);return c;});
  const t=new THREE.CubeTexture(imgs);t.encoding=THREE.sRGBEncoding;t.needsUpdate=true;return t;
})();
const hemi=new THREE.HemisphereLight(C('#e4e9ee'),C('#6a6656'),.85);SC.add(hemi);
const sun=new THREE.DirectionalLight(C('#fff2df'),1.3);
const SUNDIR=new THREE.Vector3(-.52,.72,.46).normalize();   // from the south-west, mid-afternoon
sun.castShadow=true;sun.shadow.mapSize.set(4096,4096);sun.shadow.bias=-.00025;sun.shadow.normalBias=.04;
SC.add(sun);SC.add(sun.target);

/* ================= textures ================= */
function canvasTex(w,h,draw,srgb=true){
  const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);
  const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=MAXANISO;
  if(srgb)t.encoding=THREE.sRGBEncoding;return t;
}
function speckle(ctx,w,h,n,cols,r0,r1,rand){for(let i=0;i<n;i++){ctx.fillStyle=cols[(rand()*cols.length)|0];const r=r0+rand()*(r1-r0);ctx.fillRect(rand()*w,rand()*h,r,r);}}
const TEX={};
{
  let r=rng(11);
  TEX.tarmac=canvasTex(512,512,(x,w,h)=>{x.fillStyle='#a2a2a2';x.fillRect(0,0,w,h);
    speckle(x,w,h,26000,['#8c8c8c','#b0b0b0','#979797','#a8a8a8','#7e7e7e','#bcbcbc'],.8,2.2,r);
    for(let i=0;i<14;i++){x.fillStyle=`rgba(40,40,40,${.05+r()*.07})`;x.beginPath();x.ellipse(r()*w,r()*h,20+r()*70,8+r()*30,r()*3,0,7);x.fill();}
    for(let i=0;i<5;i++){x.strokeStyle='rgba(35,35,35,.25)';x.lineWidth=1.2;x.beginPath();let px=r()*w,py=r()*h;x.moveTo(px,py);for(let k=0;k<8;k++){px+=(r()-.5)*60;py+=(r()-.5)*60;x.lineTo(px,py);}x.stroke();}
  });
  TEX.paving=canvasTex(512,512,(x,w,h)=>{x.fillStyle='#8d8b86';x.fillRect(0,0,w,h);
    const s=w/6;for(let j=0;j<6;j++)for(let i=0;i<6;i++){const l=134+r()*10|0;x.fillStyle=`rgb(${l},${l-1},${l-5})`;x.fillRect(i*s+1.5,j*s+1.5,s-3,s-3);}
    speckle(x,w,h,9000,['rgba(70,70,66,.25)','rgba(200,200,195,.2)'],.8,1.8,r);
    x.fillStyle='rgba(60,60,55,.12)';for(let i=0;i<8;i++){x.beginPath();x.ellipse(r()*w,r()*h,6+r()*14,4+r()*10,0,0,7);x.fill();}
  });
  TEX.grass=canvasTex(512,512,(x,w,h)=>{x.fillStyle='#d4d6cc';x.fillRect(0,0,w,h);
    for(let i=0;i<40;i++){const l=170+r()*70|0;x.fillStyle=`rgba(${l},${l+4},${l-12},.22)`;x.beginPath();x.ellipse(r()*w,r()*h,20+r()*60,20+r()*60,0,0,7);x.fill();}
    speckle(x,w,h,30000,['#bfc3b2','#e1e3d8','#c9ccbb','#eceee3','#b0b4a0'],.8,2,r);
  });
  TEX.slate=canvasTex(512,512,(x,w,h)=>{x.fillStyle='#808080';x.fillRect(0,0,w,h);
    // 4 m tile: courses of slates about 0.3 m wide with 0.22 m exposed.
    const tw=w/13,th=h/18;
    for(let j=0;j<18;j++){const off=(j%2)*tw/2;for(let i=-1;i<14;i++){const l=110+r()*40|0;x.fillStyle=`rgb(${l},${l},${l+3})`;x.fillRect(i*tw+off+1,j*th+1,tw-2,th-1.5);
      x.fillStyle='rgba(20,20,22,.45)';x.fillRect(i*tw+off,j*th+th-2.2,tw,2.2);}}
    speckle(x,w,h,5000,['rgba(255,255,255,.08)','rgba(0,0,0,.08)'],.8,1.6,r);
  });
  TEX.stone=canvasTex(512,512,(x,w,h)=>{x.fillStyle='#707070';x.fillRect(0,0,w,h);
    // Coursed limestone: irregular blocks, recessed mortar.
    let y=0;while(y<h){const ch=26+r()*22;let px=-r()*60;while(px<w){const bw=40+r()*90,l=120+r()*45|0;
      x.fillStyle=`rgb(${l},${l-2},${l-7})`;x.fillRect(px+2,y+2,bw-4,ch-3);x.fillStyle='rgba(255,255,255,.07)';x.fillRect(px+3,y+3,bw-6,2);px+=bw;}y+=ch;}
    speckle(x,w,h,12000,['rgba(30,30,30,.12)','rgba(220,220,210,.1)'],.6,1.6,r);
  });
  TEX.ripple=canvasTex(256,256,(x,w,h)=>{const img=x.createImageData(w,h);const hgt=new Float32Array(w*h);
    for(let k=0;k<70;k++){const cx=r()*w,cy=r()*h,f=.02+r()*.08,a=r()*6.28,amp=.3+r();for(let j=0;j<h;j++)for(let i=0;i<w;i++){hgt[j*w+i]+=Math.sin(((i-cx)*Math.cos(a)+(j-cy)*Math.sin(a))*f*6.28)*amp*.02;}}
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){const dx=hgt[j*w+(i+1)%w]-hgt[j*w+(i+w-1)%w],dy=hgt[((j+1)%h)*w+i]-hgt[((j+h-1)%h)*w+i];
      const o=(j*w+i)*4;img.data[o]=128+clamp(dx*600,-127,127);img.data[o+1]=128+clamp(dy*600,-127,127);img.data[o+2]=255;img.data[o+3]=255;}
    x.putImageData(img,0,0);},false);
}
function tiled(t,metres){const c=t.clone();c.needsUpdate=true;c.repeat.set(1/metres,1/metres);return c;}

/* ================= geometry accumulator ================= */
function Acc(extra){this.P=[];this.N=[];this.C=[];this.U=[];this.X={};for(const k in extra||{})this.X[k]={n:extra[k],d:[]};}
Acc.prototype.vert=function(p,n,c,uv,ex){this.P.push(p[0],p[1],p[2]);this.N.push(n[0],n[1],n[2]);this.C.push(c[0],c[1],c[2]);this.U.push(uv?uv[0]:0,uv?uv[1]:0);
  if(ex)for(const k in ex)this.X[k].d.push(...ex[k]);};
// a triangle oriented to face along n
Acc.prototype.tri=function(a,b,c,n,col,ua,ub,uc,ea,eb,ec){
  const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];
  const cx=uy*vz-uz*vy,cy=uz*vx-ux*vz,cz=ux*vy-uy*vx;
  if(cx*n[0]+cy*n[1]+cz*n[2]<0){this.vert(a,n,col,ua,ea);this.vert(c,n,col,uc,ec);this.vert(b,n,col,ub,eb);}
  else{this.vert(a,n,col,ua,ea);this.vert(b,n,col,ub,eb);this.vert(c,n,col,uc,ec);}
};
Acc.prototype.quad=function(a,b,c,d,n,col,ua,ub,uc,ud,ea,eb,ec,ed){this.tri(a,b,c,n,col,ua,ub,uc,ea,eb,ec);this.tri(a,c,d,n,col,ua,uc,ud,ea,ec,ed);};
Acc.prototype.box=function(cx,cy,cz,sx,sy,sz,col,ax){ // ax: unit [x,z] for the box's local x
  const a=ax||[1,0],b=[-a[1],a[0]],hx=sx/2,hy=sy/2,hz=sz/2;
  const P=(i,j,k)=>[cx+a[0]*i*hx+b[0]*k*hz,cy+j*hy,cz+a[1]*i*hx+b[1]*k*hz];
  const fs=[[[1,0,0],[[1,-1,-1],[1,1,-1],[1,1,1],[1,-1,1]]],[[-1,0,0],[[-1,-1,-1],[-1,-1,1],[-1,1,1],[-1,1,-1]]],
    [[0,1,0],[[-1,1,-1],[-1,1,1],[1,1,1],[1,1,-1]]],[[0,-1,0],[[-1,-1,-1],[1,-1,-1],[1,-1,1],[-1,-1,1]]],
    [[0,0,1],[[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]]],[[0,0,-1],[[-1,-1,-1],[-1,1,-1],[1,1,-1],[1,-1,-1]]]];
  for(const [ln,vs] of fs){const n=[a[0]*ln[0]+b[0]*ln[2],ln[1],a[1]*ln[0]+b[1]*ln[2]];const q=vs.map(v=>P(...v));
    const uvs=q.map(p=>ln[1]?[p[0],p[2]]:[(p[0]*-n[2]+p[2]*n[0]),p[1]]);this.quad(q[0],q[1],q[2],q[3],n,col,uvs[0],uvs[1],uvs[2],uvs[3]);}
};
Acc.prototype.geom=function(){const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(this.P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(this.N,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(this.C,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(this.U,2));
  for(const k in this.X)g.setAttribute(k,new THREE.Float32BufferAttribute(this.X[k].d,this.X[k].n));return g;};
function addMesh(acc,mat,cast=true,recv=true){if(!acc.P.length)return null;const m=new THREE.Mesh(acc.geom(),mat);m.castShadow=cast;m.receiveShadow=recv;SC.add(m);return m;}

/* ================= draped ground surfaces ================= */
function ringPts(r){const a=r.slice();const f=a[0],l=a[a.length-1];if(a.length>3&&Math.abs(f[0]-l[0])<1e-6&&Math.abs(f[1]-l[1])<1e-6)a.pop();return a;}
function triangulate(pg){
  const outer=ringPts(pg[0]).map(p=>new THREE.Vector2(p[0],p[1]));const holes=pg.slice(1).map(h=>ringPts(h).map(p=>new THREE.Vector2(p[0],p[1])));
  if(outer.length<3)return [];
  let tris;try{tris=THREE.ShapeUtils.triangulateShape(outer,holes);}catch(e){return [];}
  const all=outer.concat(...holes);return tris.map(t=>t.map(i=>[all[i].x,all[i].y]));
}
function subdivide(t,maxE,out){
  const [a,b,c]=t;const ab=Math.hypot(a[0]-b[0],a[1]-b[1]),bc=Math.hypot(b[0]-c[0],b[1]-c[1]),ca=Math.hypot(c[0]-a[0],c[1]-a[1]);
  const m=Math.max(ab,bc,ca);if(m<=maxE||out.length>4e6){out.push(t);return;}
  if(m===ab){const p=[(a[0]+b[0])/2,(a[1]+b[1])/2];subdivide([a,p,c],maxE,out);subdivide([p,b,c],maxE,out);}
  else if(m===bc){const p=[(b[0]+c[0])/2,(b[1]+c[1])/2];subdivide([a,b,p],maxE,out);subdivide([a,p,c],maxE,out);}
  else{const p=[(c[0]+a[0])/2,(c[1]+a[1])/2];subdivide([a,b,p],maxE,out);subdivide([p,b,c],maxE,out);}
}
function landN(x,z){const e=1.5;const dx=landH(x+e,z)-landH(x-e,z),dz=landH(x,z+e)-landH(x,z-e);const l=Math.hypot(dx,2*e,dz);return [-dx/l,2*e/l,-dz/l];}
function drape(polys,off,col,maxE,acc,hf){
  acc=acc||new Acc();hf=hf||landH;
  for(const pg of polys)for(const t of triangulate(pg)){const out=[];subdivide(t,maxE||4,out);
    for(const s of out){const v=s.map(p=>[p[0],hf(p[0],p[1])+off,p[1]]);acc.tri(v[0],v[1],v[2],[0,1,0],col,[s[0][0],s[0][1]],[s[1][0],s[1][1]],[s[2][0],s[2][1]]);}}
  // smooth normals from the terrain
  for(let i=0;i<acc.P.length;i+=3){const n=landN(acc.P[i],acc.P[i+2]);acc.N[i]=n[0];acc.N[i+1]=n[1];acc.N[i+2]=n[2];}
  return acc;
}
/* ================= terrain ================= */
const T=D.terrain;
function demH(x,z){
  let fx=(x-T.x0)/T.s,fz=(z-T.z0)/T.s;fx=clamp(fx,0,T.nx-1.001);fz=clamp(fz,0,T.nz-1.001);
  const i=fx|0,j=fz|0,u=fx-i,v=fz-j,h=T.h,n=T.nx;
  return h[j*n+i]*(1-u)*(1-v)+h[j*n+i+1]*u*(1-v)+h[(j+1)*n+i]*(1-u)*v+h[(j+1)*n+i+1]*u*v;
}
// Raster masks at 2 m over a domain wide enough for the river.
const MS=2,MX0=-900,MZ0=-1100,MNX=900,MNZ=1100;
function raster(draw){
  const c=document.createElement('canvas');c.width=MNX;c.height=MNZ;const x=c.getContext('2d');
  x.setTransform(1/MS,0,0,1/MS,-MX0/MS,-MZ0/MS);draw(x);
  const d=x.getImageData(0,0,MNX,MNZ).data,a=new Float32Array(MNX*MNZ);for(let i=0;i<a.length;i++)a[i]=d[i*4]/255;return a;
}
function pathRings(x,polys){x.beginPath();for(const pg of polys)for(const ring of pg){ring.forEach((p,i)=>i?x.lineTo(p[0],p[1]):x.moveTo(p[0],p[1]));x.closePath();}}
function blur(a,r,it){const w=MNX,h=MNZ;let s=a.slice(),t=new Float32Array(a.length);
  for(let k=0;k<it;k++){
    for(let j=0;j<h;j++){let acc=0;const row=j*w;for(let i=-r;i<=r;i++)acc+=s[row+clamp(i,0,w-1)];
      for(let i=0;i<w;i++){t[row+i]=acc/(2*r+1);acc+=s[row+Math.min(i+r+1,w-1)]-s[row+Math.max(i-r,0)];}}
    for(let i=0;i<w;i++){let acc=0;for(let j=-r;j<=r;j++)acc+=t[clamp(j,0,h-1)*w+i];
      for(let j=0;j<h;j++){s[j*w+i]=acc/(2*r+1);acc+=t[Math.min(j+r+1,h-1)*w+i]-t[Math.max(j-r,0)*w+i];}}
  }return s;}
function samp(a,x,z){let fx=(x-MX0)/MS-.5,fz=(z-MZ0)/MS-.5;if(fx<0||fz<0||fx>=MNX-1||fz>=MNZ-1)return 0;
  const i=fx|0,j=fz|0,u=fx-i,v=fz-j;return a[j*MNX+i]*(1-u)*(1-v)+a[j*MNX+i+1]*u*(1-v)+a[(j+1)*MNX+i]*(1-u)*v+a[(j+1)*MNX+i+1]*u*v;}
const riverSharp=raster(x=>{x.fillStyle='#fff';pathRings(x,D.river);x.fill('evenodd');});
const riverNear=blur(riverSharp,6,2);
// cells of the terrain grid lying wholly within 7.5 m of the water are replaced by the exact bank strip
const riverZone=raster(x=>{x.fillStyle='#fff';x.strokeStyle='#fff';pathRings(x,D.river);x.fill('evenodd');x.lineWidth=15;x.lineJoin='round';x.stroke();});
const inRiver=(x,z)=>samp(riverSharp,x,z)>.5;

// Water levels: the Moy is tidal below the salmon weir; the weir holds about 2 m above it.
const WL_DOWN=1.0,WL_UP=3.0;
const WEIR=D.weir[0];
function upstream(x,z){
  let best=1e9,side=0;
  for(let i=0;i<WEIR.length-1;i++){const a=WEIR[i],b=WEIR[i+1],dx=b[0]-a[0],dz=b[1]-a[1];
    const t=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz),0,1),ex=a[0]+dx*t-x,ez=a[1]+dz*t-z,d=Math.hypot(ex,ez);
    if(d<best){best=d;side=dx*(z-a[1])-dz*(x-a[0]);}}
  if(best>80){const a=WEIR[0],b=WEIR[WEIR.length-1];side=(b[0]-a[0])*(z-a[1])-(b[1]-a[1])*(x-a[0]);}
  return side<0;
}
const wl=(x,z)=>upstream(x,z)?WL_UP:WL_DOWN;

// Bridges: road decks follow a straight grade with a gentle hump between the abutments.
const BRIDGES=[];
{
  const groups={};
  for(const r of D.roads){if(!r.b||r.k==='footway')continue;const key=r.n||r.id;(groups[key]=groups[key]||[]).push(r);}
  for(const key in groups){
    const segs=groups[key];let pts=segs[0].p.slice();
    for(let k=1;k<segs.length;k++){const q=segs[k].p,last=pts[pts.length-1];
      if(Math.hypot(q[0][0]-last[0],q[0][1]-last[1])<.5)pts=pts.concat(q.slice(1));else if(Math.hypot(q[q.length-1][0]-pts[0][0],q[q.length-1][1]-pts[0][1])<.5)pts=q.slice(0,-1).concat(pts);}
    const a=pts[0],b=pts[pts.length-1],len=Math.hypot(b[0]-a[0],b[1]-a[1]);
    const d=[(b[0]-a[0])/len,(b[1]-a[1])/len];
    // extend 6 m into each bank for the approach
    const A=[a[0]-d[0]*6,a[1]-d[1]*6],B=[b[0]+d[0]*6,b[1]+d[1]*6];
    BRIDGES.push({name:segs[0].n||'',k:segs[0].k,w:segs[0].w,A,B,len:len+12,d,
      hA:demH(A[0],A[1]),hB:demH(B[0],B[1]),hump:segs[0].k==='cycleway'?.35:.7});
  }
}
function bridgeH(x,z){
  // returns [weight, deck height] for the bridge corridor containing (x,z)
  let best=null;
  for(const b of BRIDGES){const t=((x-b.A[0])*b.d[0]+(z-b.A[1])*b.d[1])/b.len;if(t<-.05||t>1.05)continue;
    const off=Math.abs(-(x-b.A[0])*b.d[1]+(z-b.A[1])*b.d[0]),half=b.w/2+3.5;if(off>half+6)continue;
    const h=lerp(b.hA,b.hB,clamp(t,0,1))+b.hump*Math.sin(Math.PI*clamp(t,0,1));
    const w=(1-smooth(half,half+6,off))*(1-smooth(0,.05,-t))*(1-smooth(1,1.05,t));
    if(!best||w>best[0])best=[w,h];}
  return best;
}

const GS=4,GX0=-900,GZ0=-1100,GNX=451,GNZ=551;
const Hland=new Float32Array(GNX*GNZ);
for(let j=0;j<GNZ;j++)for(let i=0;i<GNX;i++){
  const x=GX0+i*GS,z=GZ0+j*GS,k=j*GNX+i;
  let h=demH(x,z);const w=wl(x,z),near=Math.min(1,samp(riverNear,x,z)*2.2);
  if(near>0)h=Math.max(h,w+1.7-5*(1-near));
  const bh=bridgeH(x,z);if(bh)h=lerp(h,bh[1],bh[0]);
  Hland[k]=h;
}
function gridH(H,x,z){
  let fx=(x-GX0)/GS,fz=(z-GZ0)/GS;fx=clamp(fx,0,GNX-1.0001);fz=clamp(fz,0,GNZ-1.0001);
  const i=fx|0,j=fz|0,u=fx-i,v=fz-j,k=j*GNX+i;
  // matches the triangle split used by the terrain mesh (diagonal k -> k+GNX+1)
  return u>v?H[k]+(H[k+1]-H[k])*u+(H[k+GNX+1]-H[k+1])*v:H[k]+(H[k+GNX+1]-H[k+GNX])*u+(H[k+GNX]-H[k])*v;
}
const landH=(x,z)=>gridH(Hland,x,z);
const groundH=landH;

// Built-up masks: where yards are hard-standing rather than grass, and where gardens are free.
const bldMask=raster(x=>{x.fillStyle='#fff';for(const b of D.buildings)for(const p of b.p){x.beginPath();p.g.forEach((q,i)=>i?x.lineTo(q[0],q[1]):x.moveTo(q[0],q[1]));x.closePath();x.fill();}});
const urban=blur(bldMask,5,2);
const occupied=raster(x=>{x.fillStyle='#fff';
  for(const b of D.buildings)for(const p of b.p){x.beginPath();p.g.forEach((q,i)=>i?x.lineTo(q[0],q[1]):x.moveTo(q[0],q[1]));x.closePath();x.fill();}
  for(const k of['carriage','footpath','footways','parking','pitch','river']){pathRings(x,D[k]);x.fill('evenodd');}
  x.strokeStyle='#fff';x.lineWidth=5;for(const r of D.roads){x.beginPath();r.p.forEach((q,i)=>i?x.lineTo(q[0],q[1]):x.moveTo(q[0],q[1]));x.stroke();}
});

let TERRAIN_MAT;
const grassA=lin('#6b7a4c'),grassB=lin('#5d6d43'),grassC=lin('#77835a'),mud=lin('#6a6150'),yard=lin('#8e8a7f');
function groundCol(x,z,h){
  const v=hashi(Math.floor(x/4)*7+3,Math.floor(z/4)*13+5),f=Math.sin(x*.013+Math.sin(z*.011)*2)*.5+.5;
  let c=v<.33?grassA:v<.66?grassB:grassC;c=c.map((q,m)=>lerp(q,(f>.5?grassC:grassB)[m],.35));
  const ur=smooth(.1,.38,samp(urban,x,z));
  c=c.map((q,m)=>lerp(q,yard[m],ur*.8));
  const wet=smooth(.0,.35,samp(riverNear,x,z))*.5;c=c.map((q,m)=>lerp(q,mud[m],wet));
  return c;
}
{
  const n=GNX*GNZ,pos=new Float32Array(n*3),col=new Float32Array(n*3),uv=new Float32Array(n*2);
  for(let j=0;j<GNZ;j++)for(let i=0;i<GNX;i++){
    const k=j*GNX+i,x=GX0+i*GS,z=GZ0+j*GS,h=Hland[k];
    pos[k*3]=x;pos[k*3+1]=h;pos[k*3+2]=z;uv[k*2]=x;uv[k*2+1]=z;
    const c=groundCol(x,z,h);
    col[k*3]=c[0];col[k*3+1]=c[1];col[k*3+2]=c[2];
  }
  const idx=new Uint32Array((GNX-1)*(GNZ-1)*6);let o=0;
  const zone=new Uint8Array(GNX*GNZ);for(let j=0;j<GNZ;j++)for(let i=0;i<GNX;i++)zone[j*GNX+i]=samp(riverZone,GX0+i*GS,GZ0+j*GS)>.5?1:0;
  for(let j=0;j<GNZ-1;j++)for(let i=0;i<GNX-1;i++){const k=j*GNX+i;
    if(zone[k]&&zone[k+1]&&zone[k+GNX]&&zone[k+GNX+1])continue;
    idx[o++]=k;idx[o++]=k+GNX+1;idx[o++]=k+1;idx[o++]=k;idx[o++]=k+GNX;idx[o++]=k+GNX+1;}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('color',new THREE.BufferAttribute(col,3));
  g.setAttribute('uv',new THREE.BufferAttribute(uv,2));g.setIndex(new THREE.BufferAttribute(idx.subarray(0,o),1));g.computeVertexNormals();
  TERRAIN_MAT=new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,map:tiled(TEX.grass,9)});
  const m=new THREE.Mesh(g,TERRAIN_MAT);
  m.receiveShadow=true;SC.add(m);
  // the bank strip: exact on the river edge, coloured like the neighbouring ground
  const bank=drape(D.bank,0,[1,1,1],4);
  for(let i=0;i<bank.P.length;i+=3){const x=bank.P[i],z=bank.P[i+2];const c=groundCol(x,z,bank.P[i+1]);bank.C[i]=c[0];bank.C[i+1]=c[1];bank.C[i+2]=c[2];}
  const bm=new THREE.Mesh(bank.geom(),new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,map:tiled(TEX.grass,9),polygonOffset:true,polygonOffsetFactor:-.5,polygonOffsetUnits:-1}));
  bm.receiveShadow=true;SC.add(bm);
  // Outer countryside ring beyond the data, fading into the haze.
  const og=new THREE.PlaneGeometry(14000,14000,70,70);og.rotateX(-Math.PI/2);
  const op=og.attributes.position;for(let i=0;i<op.count;i++){const x=op.getX(i),z=op.getZ(i);
    const inside=Math.max(Math.abs(x)/905,Math.abs(z)/1105);op.setY(i,inside<1?-30:demH(x,z)-.6-Math.min(8,(inside-1)*6));}
  og.computeVertexNormals();
  const om=new THREE.Mesh(og,new THREE.MeshStandardMaterial({color:C('#72824f'),roughness:1,map:tiled(TEX.grass,9)}));om.receiveShadow=true;SC.add(om);
}

function surfMat(tex,metres,color,rough,po){const m=new THREE.MeshStandardMaterial({vertexColors:true,map:tiled(tex,metres),color:color||0xffffff,roughness:rough==null?.95:rough,
  polygonOffset:true,polygonOffsetFactor:-po,polygonOffsetUnits:-po*2});return m;}
const WHITE=[1,1,1];
addMesh(drape(D.green,.04,lin('#7a8c53')),surfMat(TEX.grass,7,0xffffff,1,1),false,true);
addMesh(drape(D.pitch,.05,lin('#6f8a4b')),surfMat(TEX.grass,5,0xffffff,1,1),false,true);
addMesh(drape(D.parking,.06,lin('#8f8d88')),surfMat(TEX.tarmac,5,0xffffff,.95,2),false,true);
addMesh(drape(D.carriage,.08,lin('#7d7e7e')),surfMat(TEX.tarmac,6,0xffffff,.92,3),false,true);
addMesh(drape(D.footways,.1,lin('#b6b1a6')),surfMat(TEX.paving,3,0xffffff,.95,3),false,true);
{ // footpaths: raised 0.12 m above the road with granite kerbs
  const top=drape(D.footpath,.2,lin('#d6d3cc'));addMesh(top,surfMat(TEX.paving,3.6,0xffffff,.95,4),false,true);
  const k=new Acc();const kc=lin('#a9a7a0');
  for(const pg of D.footpath)for(const ring of pg){const r=ringPts(ring);for(let i=0;i<r.length;i++){const a=r[i],b=r[(i+1)%r.length];
    const L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L<.05)continue;const steps=Math.ceil(L/4);
    for(let s=0;s<steps;s++){const t0=s/steps,t1=(s+1)/steps;const p0=[lerp(a[0],b[0],t0),lerp(a[1],b[1],t0)],p1=[lerp(a[0],b[0],t1),lerp(a[1],b[1],t1)];
      const h0=landH(...p0),h1=landH(...p1);const n=[(b[1]-a[1])/L,0,-(b[0]-a[0])/L];
      k.quad([p0[0],h0+.2,p0[1]],[p1[0],h1+.2,p1[1]],[p1[0],h1+.03,p1[1]],[p0[0],h0+.03,p0[1]],n,kc,[0,0],[1,0],[1,1],[0,1]);}}}
  const km=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.9,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-6});
  addMesh(k,km,false,true);
}

/* ================= road markings ================= */
{
  const acc=new Acc();const white=lin('#e9e7df'),yellow=lin('#d9a93a');
  const J=D.junctions;const jgrid={};for(const j of J){const key=Math.floor(j[0]/20)+','+Math.floor(j[1]/20);(jgrid[key]=jgrid[key]||[]).push(j);}
  const nearJ=(x,z,r)=>{const gx=Math.floor(x/20),gz=Math.floor(z/20);for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){const l=jgrid[(gx+a)+','+(gz+b)];if(l)for(const j of l)if(Math.hypot(j[0]-x,j[1]-z)<r)return true;}return false;};
  const CENTRE=new Set(['Pearse Street','Tone Street','Garden Street','Bridge Street','Bury Street','Lord Edward Street','Arran Street','Knox Street','Teeling Street','Abbey Street','Emmet Street','Hill Street',"O'Rahilly Street",'Dillon Terrace','Cathedral Road','Casement Street','Barrett Street','Market Square','Francis Street','King Street','Walsh Street','Kevin Barry Street','Bachelors Walk','Clare Street','Ridgepool Road','Lord Edward St']);
  function strip(p0,p1,off,wd,col,yo){const dx=p1[0]-p0[0],dz=p1[1]-p0[1],L=Math.hypot(dx,dz);if(L<.05)return;const nx=-dz/L,nz=dx/L;
    const a=[p0[0]+nx*(off-wd/2),p0[1]+nz*(off-wd/2)],b=[p0[0]+nx*(off+wd/2),p0[1]+nz*(off+wd/2)],c=[p1[0]+nx*(off+wd/2),p1[1]+nz*(off+wd/2)],d=[p1[0]+nx*(off-wd/2),p1[1]+nz*(off-wd/2)];
    const v=q=>[q[0],landH(q[0],q[1])+yo,q[1]];acc.quad(v(a),v(b),v(c),v(d),[0,1,0],col,a,b,c,d);}
  for(const r of D.roads){
    const major=['trunk','primary','secondary','tertiary','unclassified','residential'].includes(r.k);if(!major)continue;
    const centre=CENTRE.has(r.n);
    let acc0=0;
    for(let i=0;i<r.p.length-1;i++){const a=r.p[i],b=r.p[i+1],L=Math.hypot(b[0]-a[0],b[1]-a[1]);
      for(let s=0;s<L;s+=1.5){const t0=s/L,t1=Math.min(1,(s+1.5)/L);const p0=[lerp(a[0],b[0],t0),lerp(a[1],b[1],t0)],p1=[lerp(a[0],b[0],t1),lerp(a[1],b[1],t1)];
        const along=acc0+s;const mid=[(p0[0]+p1[0])/2,(p0[1]+p1[1])/2];
        if(nearJ(mid[0],mid[1],r.w*.9+3))continue;
        if(!r.o&&r.w>=5.6&&(along%9)<3&&!r.b)strip(p0,p1,0,.1,white,.11);
        if(centre&&!r.b){for(const sd of[-1,1]){strip(p0,p1,sd*(r.w/2-.25),.08,yellow,.11);strip(p0,p1,sd*(r.w/2-.42),.08,yellow,.11);}}
      }
      acc0+=L;}
  }
  addMesh(acc,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.7,polygonOffset:true,polygonOffsetFactor:-5,polygonOffsetUnits:-10}),false,true);
}

/* ================= river, weir, streams ================= */
let waterMat;
{
  const acc=new Acc();
  const wc=lin('#2c2c25'),foam=lin('#c9cbc4');
  for(const pg of D.river)for(const t of triangulate(pg)){
    const cx=(t[0][0]+t[1][0]+t[2][0])/3,cz=(t[0][1]+t[1][1]+t[2][1])/3;
    let dw=1e9;for(const p of WEIR)dw=Math.min(dw,Math.hypot(p[0]-cx,p[1]-cz));
    const out=[];subdivide(t,dw<120?2.5:30,out);
    for(const s of out){const mx=(s[0][0]+s[1][0]+s[2][0])/3,mz=(s[0][1]+s[1][1]+s[2][1])/3;
      if(Math.abs(mx)>900||Math.abs(mz)>1100)continue;
      const v=s.map(p=>[p[0],wl(p[0],p[1]),p[1]]);
      let fd=1e9;for(let i=0;i<WEIR.length-1;i++){const a=WEIR[i],b=WEIR[i+1],dx=b[0]-a[0],dz=b[1]-a[1];const tt=clamp(((mx-a[0])*dx+(mz-a[1])*dz)/(dx*dx+dz*dz),0,1);fd=Math.min(fd,Math.hypot(a[0]+dx*tt-mx,a[1]+dz*tt-mz));}
      const f=upstream(mx,mz)?smooth(2.5,0,fd)*.6:smooth(9,0,fd)*(.6+.4*Math.random());
      const c=wc.map((q,m)=>lerp(q,foam[m],f));
      acc.tri(v[0],v[1],v[2],[0,1,0],c,[s[0][0],s[0][1]],[s[1][0],s[1][1]],[s[2][0],s[2][1]]);}
  }
  const nrm=tiled(TEX.ripple,26);
  waterMat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.16,metalness:0,normalMap:nrm,normalScale:new THREE.Vector2(.1,.1),envMap:ENV,envMapIntensity:.7});
  const m=addMesh(acc,waterMat,false,true);
  // the weir: a stepped concrete sill holding the upper pool
  const w=new Acc();const cc=lin('#8a8a82');
  for(let i=0;i<WEIR.length-1;i++){const a=WEIR[i],b=WEIR[i+1],L=Math.hypot(b[0]-a[0],b[1]-a[1]),cx=(a[0]+b[0])/2,cz=(a[1]+b[1])/2;
    w.box(cx,(WL_DOWN-2.4+WL_UP+.08)/2,cz,L+1.2,WL_UP+.08-(WL_DOWN-2.4),1.4,cc,[(b[0]-a[0])/L,(b[1]-a[1])/L]);}
  addMesh(w,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.85,map:tiled(TEX.stone,3)}),true,true);
  // small streams and drains as narrow channels at ground level
  const st=new Acc();
  for(const s of D.streams){for(let i=0;i<s.length-1;i++){const a=s[i],b=s[i+1],L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L<.1)continue;const nx=-(b[1]-a[1])/L*1.2,nz=(b[0]-a[0])/L*1.2;
    const v=(p,sx)=>[p[0]+nx*sx,landH(p[0],p[1])-.25,p[1]+nz*sx];st.quad(v(a,-1),v(b,-1),v(b,1),v(a,1),[0,1,0],wc,[a[0],a[1]],[b[0],b[1]],[b[0],b[1]],[a[0],a[1]]);}}
  addMesh(st,waterMat,false,true);
}

/* ================= quay walls ================= */
{
  // Coursed limestone walls where the river edge meets streets and buildings.
  const acc=new Acc(),nb=new Acc();const sc=lin('#9b978c'),cope=lin('#b9b5aa');
  for(const pg of D.river)for(const ring of pg){const r=ringPts(ring);
    // split the edge into ~3 m pieces, classify each as quay or natural bank, then close short gaps
    const seg=[];
    for(let i=0;i<r.length;i++){const a=r[i],b=r[(i+1)%r.length],L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L<.2)continue;
      const steps=Math.ceil(L/3);
      for(let s=0;s<steps;s++){const t0=s/steps,t1=(s+1)/steps,p0=[lerp(a[0],b[0],t0),lerp(a[1],b[1],t0)],p1=[lerp(a[0],b[0],t1),lerp(a[1],b[1],t1)];
        const mx=(p0[0]+p1[0])/2,mz=(p0[1]+p1[1])/2;
        seg.push({p0,p1,mx,mz,len:L/steps,q:samp(urban,mx,mz)>=.04||samp(occupied,mx,mz)>=.3||!!bridgeH(mx,mz)});}}
    const q0=seg.map(x=>x.q);
    for(let i=0;i<seg.length;i++){let k=false;for(let d=-10;d<=10&&!k;d++)k=q0[(i+d+seg.length)%seg.length];
      // a piece is quay if quay pieces lie on both sides within 30 m
      let lft=false,rgt=false;for(let d=1;d<=10;d++){lft=lft||q0[(i-d+seg.length)%seg.length];rgt=rgt||q0[(i+d)%seg.length];}
      seg[i].q=q0[i]||(lft&&rgt);}
    for(const {p0,p1,mx,mz,len,q} of seg){{
        if(Math.abs(mx)>895||Math.abs(mz)>1095)continue;
        const L=len,steps=1;
        const n=[(p1[1]-p0[1])/len,0,-(p1[0]-p0[0])/len];
        // make n point away from the water
        const tx=mx+n[0]*1.5,tz=mz+n[2]*1.5;if(inRiver(tx,tz)){n[0]=-n[0];n[2]=-n[2];}
        if(!q){  // natural bank: earth slope into the water
          const w=wl(mx,mz),h0=landH(p0[0],p0[1]),h1=landH(p1[0],p1[1]),b0=[p0[0]-n[0]*3.5,p0[1]-n[2]*3.5],b1=[p1[0]-n[0]*3.5,p1[1]-n[2]*3.5];
          const sl=[-n[0]*.5,1,-n[2]*.5];nb.quad([p0[0],h0,p0[1]],[p1[0],h1,p1[1]],[b1[0],w-.8,b1[1]],[b0[0],w-.8,b0[1]],sl,lin('#5f5a47'),[p0[0],p0[1]],[p1[0],p1[1]],[b1[0],b1[1]],[b0[0],b0[1]]);
          continue;}
        const w=wl(mx,mz),top0=landH(p0[0],p0[1])+.25,top1=landH(p1[0],p1[1])+.25,bot=w-2.6;
        // water face
        acc.quad([p0[0],bot,p0[1]],[p1[0],bot,p1[1]],[p1[0],top1,p1[1]],[p0[0],top0,p0[1]],[-n[0],0,-n[2]],sc,[0,bot],[L/steps,bot],[L/steps,top1],[0,top0]);
        // coping and land face
        const q0=[p0[0]+n[0]*.5,p0[1]+n[2]*.5],q1=[p1[0]+n[0]*.5,p1[1]+n[2]*.5];
        acc.quad([p0[0],top0,p0[1]],[p1[0],top1,p1[1]],[q1[0],top1,q1[1]],[q0[0],top0,q0[1]],[0,1,0],cope,[0,0],[1,0],[1,.5],[0,.5]);
        acc.quad([q0[0],top0,q0[1]],[q1[0],top1,q1[1]],[q1[0],top1-.6,q1[1]],[q0[0],top0-.6,q0[1]],[n[0],0,n[2]],sc,[0,top0],[1,top1],[1,top1-.6],[0,top0-.6]);
      }}}
  addMesh(acc,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.9,map:tiled(TEX.stone,2.6),side:THREE.DoubleSide}),true,true);
  addMesh(nb,new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,map:tiled(TEX.grass,6)}),false,true);
}

/* ================= bridges ================= */
{
  const stoneM=new THREE.MeshStandardMaterial({color:C('#a29e93'),roughness:.9,map:tiled(TEX.stone,2.6)});
  const dressM=new THREE.MeshStandardMaterial({color:C('#bdb9ae'),roughness:.85,map:tiled(TEX.stone,1.6)});
  const pave=new THREE.MeshStandardMaterial({color:C('#c9c6be'),roughness:.95,map:tiled(TEX.paving,3),polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-8});
  const steel=new THREE.MeshStandardMaterial({color:C('#3b4a45'),roughness:.55,metalness:.6});
  const conc=new THREE.MeshStandardMaterial({color:C('#a5a49d'),roughness:.9});
  function place(geo,b,mat,zOff){
    // shape space: x = distance along the bridge from A, y = height, z = across (extrusion)
    const nrm=[-b.d[1],b.d[0]];
    // columns: along, up, across (along x up = across keeps the basis right-handed)
    const m=new THREE.Matrix4().set(b.d[0],0,nrm[0],b.A[0]+nrm[0]*zOff, 0,1,0,0, b.d[1],0,nrm[1],b.A[1]+nrm[1]*zOff, 0,0,0,1);
    geo.applyMatrix4(m);const mesh=new THREE.Mesh(geo,mat);mesh.castShadow=mesh.receiveShadow=true;SC.add(mesh);return mesh;
  }
  const deckAt=(b,s)=>{const x=b.A[0]+b.d[0]*s,z=b.A[1]+b.d[1]*s;return landH(x,z);};
  for(const b of BRIDGES){
    const foot=b.k==='cycleway'||b.k==='footway'||b.k==='path';
    // water span along the centreline
    let s0=null,s1=null;for(let s=0;s<=b.len;s+=.5){const x=b.A[0]+b.d[0]*s,z=b.A[1]+b.d[1]*s;if(inRiver(x,z)){if(s0===null)s0=s;s1=s;}}
    if(s0===null)continue;
    const w=wl(b.A[0]+b.d[0]*(s0+s1)/2,b.A[1]+b.d[1]*(s0+s1)/2),bed=w-2.7;
    if(foot){
      // Salmon Weir Bridge: a slim concrete deck on piers with steel railings.
      const W=b.w+.4,sh=new THREE.Shape();const N=Math.ceil(b.len/2);
      for(let i=0;i<=N;i++){const s=b.len*i/N;i?sh.lineTo(s,deckAt(b,s)-.05):sh.moveTo(s,deckAt(b,s)-.05);}
      for(let i=N;i>=0;i--){const s=b.len*i/N;sh.lineTo(s,deckAt(b,s)-.75);}
      place(new THREE.ExtrudeGeometry(sh,{depth:W,bevelEnabled:false,steps:1}),b,conc,-W/2);
      const nP=Math.max(1,Math.round((s1-s0)/16));
      for(let i=1;i<=nP;i++){const s=s0+(s1-s0)*i/(nP+1);const ps=new THREE.Shape();ps.moveTo(s-.35,bed);ps.lineTo(s+.35,bed);ps.lineTo(s+.35,deckAt(b,s)-.7);ps.lineTo(s-.35,deckAt(b,s)-.7);
        place(new THREE.ExtrudeGeometry(ps,{depth:W-.6,bevelEnabled:false}),b,conc,-(W-.6)/2);}
      const ra=new Acc();const rc=lin('#33413c');
      for(const sd of[-1,1]){const off=sd*(W/2-.08);
        for(let s=0;s<=b.len;s+=1.6){const x=b.A[0]+b.d[0]*s-b.d[1]*off,z=b.A[1]+b.d[1]*s+b.d[0]*off,y=deckAt(b,s);ra.box(x,y+.55,z,.07,1.1,.07,rc,b.d);}
        for(const hh of[1.1,.55]){const sA=0,sB=b.len,steps=Math.ceil(b.len/4);for(let i=0;i<steps;i++){const t0=sA+(sB-sA)*i/steps,t1=sA+(sB-sA)*(i+1)/steps,tm=(t0+t1)/2;
          const x=b.A[0]+b.d[0]*tm-b.d[1]*off,z=b.A[1]+b.d[1]*tm+b.d[0]*off;ra.box(x,(deckAt(b,t0)+deckAt(b,t1))/2+hh,z,t1-t0+.02,.06,.06,rc,b.d);}}}
      addMesh(ra,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.5,metalness:.5}));
      continue;
    }
    // Masonry road bridge: an arcade wall extruded across the full width.
    const lower=/Lower/.test(b.name);
    const nArch=lower?4:5,pier=lower?2.6:2.2;
    const a0=s0+.6,a1=s1-.6,span=(a1-a0-(nArch-1)*pier)/nArch;
    const W=b.w+2*2.1+2*.45;   // carriageway, two footways, two parapets
    const sA=Math.max(0,s0-5),sB=Math.min(b.len,s1+5);
    const spring=w+.5;
    const arches=[];
    for(let i=0;i<nArch;i++){const x0=a0+i*(span+pier),x1=x0+span,deck=Math.min(deckAt(b,x0),deckAt(b,x1),deckAt(b,(x0+x1)/2));
      const rise=Math.max(1.2,Math.min(lower?span*.36:span*.28,deck-1.15-spring));arches.push([x0,x1,rise]);}
    function archPts(x0,x1,rise,grow){const pts=[],n=20,cx=(x0+x1)/2,hw=(x1-x0)/2+grow;
      if(lower){for(let k=0;k<=n;k++){const t=Math.PI*k/n;pts.push([cx+Math.cos(t)*hw,spring+Math.sin(t)*(rise+grow)]);}}
      else{const R2=(hw*hw+rise*rise)/(2*rise),cy=spring+rise-R2,th=Math.asin(clamp(hw/R2,-1,1));
        for(let k=0;k<=n;k++){const t=-th+2*th*k/n;pts.push([cx+Math.sin(t)*(R2+grow),cy+Math.cos(t)*(R2+grow)]);}pts.reverse();}
      return pts;}   // from x1 side to x0 side, over the top
    const sh=new THREE.Shape();const N=Math.ceil((sB-sA)/2);
    sh.moveTo(sA,bed);sh.lineTo(sB,bed);for(let i=N;i>=0;i--){const s=sA+(sB-sA)*i/N;sh.lineTo(s,deckAt(b,s)-.06);}
    for(const [x0,x1,rise] of arches){const h=new THREE.Path();h.moveTo(x0,bed+.35);h.lineTo(x1,bed+.35);for(const p of archPts(x0,x1,rise,0))h.lineTo(p[0],p[1]);h.lineTo(x0,bed+.35);sh.holes.push(h);}
    place(new THREE.ExtrudeGeometry(sh,{depth:W,bevelEnabled:false,steps:1,curveSegments:2}),b,stoneM,-W/2);
    // dressed voussoir rings standing slightly proud of both faces
    for(const [x0,x1,rise] of arches){const r=new THREE.Shape();const out=archPts(x0,x1,rise,.55),inn=archPts(x0,x1,rise,0).reverse();
      r.moveTo(out[0][0],out[0][1]);for(const p of out)r.lineTo(p[0],p[1]);r.lineTo(inn[0][0],inn[0][1]);for(const p of inn)r.lineTo(p[0],p[1]);
      for(const z of[-W/2-.07,W/2-.05])place(new THREE.ExtrudeGeometry(r,{depth:.12,bevelEnabled:false}),b,dressM,z);}
    // cutwaters on both faces of each pier
    const cw=new Acc();const cc=lin('#a29e93');
    for(let i=0;i<nArch-1;i++){const sp=a0+(i+1)*span+i*pier+pier/2;const top=spring+(lower?1.6:1.2);
      for(const sd of[-1,1]){const f=sd*W/2,tip=sd*(W/2+pier*.9);
        const P=(s,o,y)=>[b.A[0]+b.d[0]*s-b.d[1]*o,y,b.A[1]+b.d[1]*s+b.d[0]*o];
        const L0=P(sp-pier/2,f,bed),R0=P(sp+pier/2,f,bed),T0=P(sp,tip,bed),L1=P(sp-pier/2,f,top),R1=P(sp+pier/2,f,top),T1=P(sp,tip,top),A1=P(sp,f,top+pier*.55);
        const nn=(p,q)=>{const dx=q[0]-p[0],dz=q[2]-p[2],l=Math.hypot(dx,dz);const n=[dz/l,0,-dx/l];const mx=(p[0]+q[0])/2-(b.A[0]+b.d[0]*sp-b.d[1]*f),mz=(p[2]+q[2])/2-(b.A[1]+b.d[1]*sp+b.d[0]*f);if(n[0]*mx+n[2]*mz<0){n[0]=-n[0];n[2]=-n[2];}return n;};
        cw.quad(L0,T0,T1,L1,nn(L0,T0),cc,[0,bed],[1,bed],[1,top],[0,top]);cw.quad(T0,R0,R1,T1,nn(T0,R0),cc,[0,bed],[1,bed],[1,top],[0,top]);
        const up=(p,q,r)=>{const u=[q[0]-p[0],q[1]-p[1],q[2]-p[2]],v=[r[0]-p[0],r[1]-p[1],r[2]-p[2]];let n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];const l=Math.hypot(...n);n=n.map(q=>q/l);if(n[1]<0)n=n.map(q=>-q);return n;};
        cw.tri(L1,T1,A1,up(L1,T1,A1),cc,[0,0],[1,0],[.5,1]);cw.tri(T1,R1,A1,up(T1,R1,A1),cc,[0,0],[1,0],[.5,1]);}}
    addMesh(cw,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.9,map:tiled(TEX.stone,2.6)}));
    // parapets with coping, and a string course at deck level
    for(const sd of[-1,1]){
      const ps=new THREE.Shape(),cs=new THREE.Shape(),ss=new THREE.Shape();const M=Math.ceil((sB-sA)/2);
      for(let i=0;i<=M;i++){const s=sA+(sB-sA)*i/M,h=deckAt(b,s);i?ps.lineTo(s,h+1.0):ps.moveTo(s,h+1.0);}
      for(let i=M;i>=0;i--){const s=sA+(sB-sA)*i/M;ps.lineTo(s,deckAt(b,s)-.3);}
      for(let i=0;i<=M;i++){const s=sA+(sB-sA)*i/M,h=deckAt(b,s);i?cs.lineTo(s,h+1.14):cs.moveTo(s,h+1.14);}
      for(let i=M;i>=0;i--){const s=sA+(sB-sA)*i/M;cs.lineTo(s,deckAt(b,s)+1.0);}
      for(let i=0;i<=M;i++){const s=sA+(sB-sA)*i/M,h=deckAt(b,s);i?ss.lineTo(s,h-.32):ss.moveTo(s,h-.32);}
      for(let i=M;i>=0;i--){const s=sA+(sB-sA)*i/M;ss.lineTo(s,deckAt(b,s)-.58);}
      const zo=sd<0?-W/2:W/2-.45;
      place(new THREE.ExtrudeGeometry(ps,{depth:.45,bevelEnabled:false}),b,stoneM,zo);
      place(new THREE.ExtrudeGeometry(cs,{depth:.6,bevelEnabled:false}),b,dressM,zo-.075);
      place(new THREE.ExtrudeGeometry(ss,{depth:.1,bevelEnabled:false}),b,dressM,sd<0?-W/2-.08:W/2-.02);
      // footway on the deck between parapet and carriageway
      const fa=new Acc(),rd=new Acc();const off0=sd*(b.w/2),off1=sd*(W/2-.45);
      for(let i=0;i<M;i++){const t0=sA+(sB-sA)*i/M,t1=sA+(sB-sA)*(i+1)/M;
        const P=(s,o,y)=>[b.A[0]+b.d[0]*s-b.d[1]*o,y,b.A[1]+b.d[1]*s+b.d[0]*o];
        fa.quad(P(t0,off0,deckAt(b,t0)+.18),P(t1,off0,deckAt(b,t1)+.18),P(t1,off1,deckAt(b,t1)+.18),P(t0,off1,deckAt(b,t0)+.18),[0,1,0],WHITE,[t0,off0],[t1,off0],[t1,off1],[t0,off1]);
        fa.quad(P(t0,off0,deckAt(b,t0)+.18),P(t1,off0,deckAt(b,t1)+.18),P(t1,off0,deckAt(b,t1)),P(t0,off0,deckAt(b,t0)),[-b.d[1]*-sd,0,b.d[0]*-sd],WHITE,[t0,0],[t1,0],[t1,.2],[t0,.2]);
        if(sd>0)rd.quad(P(t0,off0,deckAt(b,t0)+.08),P(t1,off0,deckAt(b,t1)+.08),P(t1,-off0,deckAt(b,t1)+.08),P(t0,-off0,deckAt(b,t0)+.08),[0,1,0],lin('#6d6e6e'),[t0,off0],[t1,off0],[t1,-off0],[t0,-off0]);}
      addMesh(fa,pave,false,true);addMesh(rd,surfMat(TEX.tarmac,6,0xffffff,.92,3),false,true);
    }
  }
}

/* ================= buildings ================= */
const facadeUniforms={};
function facadeMaterial(){
  const m=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.92,metalness:0,envMap:ENV,envMapIntensity:.35});
  m.onBeforeCompile=sh=>{
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 aW;attribute vec4 aI;varying vec4 vW;varying vec4 vI;varying vec3 vWP;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvW=aW;vI=aI;vWP=(modelMatrix*vec4(position,1.)).xyz;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
varying vec4 vW;varying vec4 vI;varying vec3 vWP;
float fh1(float n){return fract(sin(n*12.9898)*43758.5453);}
float fh2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float fvn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(fh2(i),fh2(i+vec2(1.,0.)),f.x),mix(fh2(i+vec2(0.,1.)),fh2(i+vec2(1.,1.)),f.x),f.y);}
float aas(float e,float x){float w=clamp(fwidth(x)*.75,1e-4,.04);return smoothstep(e-w,e+w,x);}
float rectf(vec2 p,vec2 a,vec2 b){return aas(a.x,p.x)*(1.-aas(b.x,p.x))*aas(a.y,p.y)*(1.-aas(b.y,p.y));}
vec3 doorCol(float h){if(h<.2)return vec3(.42,.05,.04);if(h<.34)return vec3(.04,.09,.22);if(h<.48)return vec3(.04,.15,.08);if(h<.6)return vec3(.025,.025,.03);
  if(h<.7)return vec3(.6,.42,.06);if(h<.82)return vec3(.78,.78,.75);return vec3(.22,.11,.05);}
vec3 fasciaCol(float i){if(i<.5)return vec3(.16,.025,.025);if(i<1.5)return vec3(.015,.035,.1);if(i<2.5)return vec3(.015,.08,.04);if(i<3.5)return vec3(.015,.015,.018);
  if(i<4.5)return vec3(.5,.34,.05);if(i<5.5)return vec3(.72,.7,.62);if(i<6.5)return vec3(.09,.16,.21);return vec3(.3,.05,.08);}
`).replace('#include <color_fragment>',`#include <color_fragment>
float fGl=0.;
{
  vec3 fc=diffuseColor.rgb;
  float u=vW.x,v=vW.y,L=floor(vW.z*100.+.5)/100.,H=floor(vW.w*100.+.5)/100.,st=floor(vI.x+.5),ty=floor(vI.y+.5),sd=floor(vI.z*100.+.5)/100.,ws=mod(floor(vI.w+.5),4.),fi=floor((floor(vI.w+.5))/4.+.01);
  float n1=fvn(vec2(u*.45+sd*41.,v*.45)),n2=fvn(vec2(u,v)*6.+sd*17.);
  fc*=.9+.15*n1+.05*n2;
  float strk=fvn(vec2(u*2.7+sd*9.,v*.12));
  fc*=1.-.1*smoothstep(.55,.9,strk)*smoothstep(H*.25,H,v);
  fc*=mix(.74,1.,smoothstep(0.,1.1,v));
  if(ty>.5&&ty<4.5)fc=mix(fc,vec3(.13,.13,.12)*(.85+.3*n2),1.-aas(.42,v));
  if(ty<3.5||ty>4.5)fc*=1.-.38*smoothstep(H-.55,H-.02,v)*(1.-aas(H+.01,v));
  if(ty>4.5){
    float rib=abs(fract(u/.333)-.5);fc*=.84+.16*aas(.1,rib);
    fc*=1.-.25*(1.-aas(.03,abs(fract(v/3.)-.5)*3.-1.47));
  } else if(ty>.5&&ty<3.5&&st>.5&&L>1.5&&v<H-.1){
    float gfl=ty>2.5?3.8:3.15,uh=2.85;
    float nb=ty<1.5?max(1.,floor(L/3.8)):max(1.,floor(L/2.9+.3));
    float bw=L/nb,uc=clamp(u,0.,L-.001),bi=floor(uc/bw),bu=uc-(bi+.5)*bw;
    float hb=fh1(bi*7.13+sd*113.+ty);
    float s=v<gfl?0.:1.+floor((v-gfl)/uh);
    float sv=v<gfl?v:v-gfl-(s-1.)*uh;
    bool on=s<st-.5&&bw>1.3;
    if(ty<1.5&&hb<.42)on=false;
    float qn=fh1(sd*71.3);
    if(ty>1.5&&qn>.72){float blk=floor(v/.3);float qw=mod(blk,2.)<1.?.46:.28;
      float qm=max(1.-aas(qw,u),aas(L-qw,u))*(1.-aas(H-.25,v))*aas(.45,v);
      fc=mix(fc,qn>.86?vec3(.55,.53,.48):vec3(.2,.2,.19),qm*.92);}
    if(ty>2.5&&s<.5){
      vec3 fasc=fasciaCol(fi);float m=.3;
      float sfm=rectf(vec2(u,v),vec2(m,0.),vec2(L-m,gfl-.05));
      float pil=max(1.-aas(m+.38,u),aas(L-m-.38,u));
      vec3 pilc=fh1(sd*4.4)<.5?fasc*1.4+.03:vec3(.7,.68,.62);
      float fz=rectf(vec2(u,v),vec2(m,gfl-.95),vec2(L-m,gfl-.25));
      float corn=rectf(vec2(u,v),vec2(m-.08,gfl-.25),vec2(L-m+.08,gfl-.05));
      float riser=1.-aas(.55,v);
      float gz=rectf(vec2(u,v),vec2(m+.38,.55),vec2(L-m-.38,gfl-1.05));
      float dpos=m+.38+fh1(sd*6.6)*max(0.,L-2.*m-.76-1.1);
      float dr=rectf(vec2(u,v),vec2(dpos,0.),vec2(dpos+1.05,gfl-1.05));
      float mul=L>4.?1.45:1.2,mx=abs(fract((u-m)/mul)-.5)*mul,tr=abs(v-(gfl-1.45));
      vec3 g=mix(vec3(.02,.025,.03),vec3(.08,.08,.075),smoothstep(.55,2.2,v));
      float disp=fvn(vec2(u*1.6+sd*3.,v*2.3))*smoothstep(1.7,.7,v);
      g=mix(g,vec3(.3,.26,.2),disp*.55);
      float bars=max(1.-aas(.035,mx),1.-aas(.03,tr));
      vec3 c=mix(fasc,mix(g,fasc,bars),gz);
      c=mix(c,vec3(.025,.025,.03),dr);
      c=mix(c,pilc,pil);
      c=mix(c,fasc*.6,riser*(1.-pil)*(1.-dr));
      c=mix(c,fasc,fz);c=mix(c,fasc*.5+.04,corn);
      fc=mix(fc,c,sfm);fGl=max(fGl,gz*(1.-bars)*(1.-dr)*sfm);
      on=false;
    }
    if(on){
      bool door=ty>1.5&&ty<2.5&&s<.5&&abs(bi-floor(fh1(sd*2.1)*nb*.999))<.5;
      if(door){
        float dw=.98,dh=2.2;
        float sr=rectf(vec2(bu,v),vec2(-dw*.5-.16,0.),vec2(dw*.5+.16,dh+.62));
        fc=mix(fc,vec3(.6,.59,.55),sr*step(.5,fh1(sd*3.3)));
        float op=rectf(vec2(bu,v),vec2(-dw*.5,0.),vec2(dw*.5,dh+.5));
        vec3 dc=doorCol(fh1(sd*5.7));
        float pnl=rectf(vec2(abs(bu),v),vec2(.09,.25),vec2(dw*.5-.09,1.)) + rectf(vec2(abs(bu),v),vec2(.09,1.15),vec2(dw*.5-.09,dh-.12));
        vec3 dd=mix(dc,dc*.7,min(pnl,1.));
        float fan=rectf(vec2(bu,v),vec2(-dw*.5+.05,dh+.06),vec2(dw*.5-.05,dh+.45));
        fc=mix(fc,dd,op);fc=mix(fc,vec3(.03,.035,.04),fan);fGl=max(fGl,fan);
        fc=mix(fc,vec3(.35,.35,.33),rectf(vec2(bu,v),vec2(-dw*.5-.1,-.1),vec2(dw*.5+.1,.13)));
      } else {
        float ww=max(min(bw-.75,s<.5?1.15:1.05),.55);if(ty<1.5)ww=min(ww,.85);
        float sill=s<.5?.92:(s<1.5?.72:.78);
        float wh=s<.5?1.5:(s<1.5?1.62:(s<2.5?1.42:1.2));
        if(ty<1.5)wh=min(wh,1.25);
        wh=min(wh,H-.3-(v-sv)-sill);
        vec2 q=vec2(bu,sv-sill);
        if(wh>.5){
        fc=mix(fc,vec3(.42,.42,.39),rectf(q,vec2(-ww*.5-.09,-.12),vec2(ww*.5+.09,0.)));
        fc*=1.-.12*rectf(q,vec2(-ww*.5,-.9),vec2(ww*.5,-.12))*smoothstep(-.9,-.12,q.y);
        float op=rectf(q,vec2(-ww*.5,0.),vec2(ww*.5,wh));
        if(op>0.){
          float hw=fh1(bi*3.1+s*17.+sd*29.);
          vec3 frame=ws<.5?vec3(.82,.82,.8):(fh1(sd*2.9)>.82?vec3(.15,.09,.05):vec3(.78,.78,.74));
          float fr=ws<.5?.075:.055,rev=.07;
          vec2 qq=vec2(q.x+ww*.5,q.y);
          vec3 wc=fc*.45;
          wc=mix(wc,frame,rectf(qq,vec2(rev,rev*.5),vec2(ww-rev*.5,wh-rev)));
          float gx0=rev+fr,gx1=ww-rev*.5-fr,gy0=rev*.5+fr,gy1=wh-rev-fr;
          float inG=rectf(qq,vec2(gx0,gy0),vec2(gx1,gy1));
          float gyN=(qq.y-gy0)/(gy1-gy0),gxN=(qq.x-gx0)/(gx1-gx0),H2=gy1-gy0,W2=gx1-gx0;
          vec3 gc=mix(vec3(.018,.02,.025),vec3(.05,.055,.06),gyN);
          float blind=hw<.4?aas(1.-(.12+.45*fh1(hw*9.)),gyN):0.;
          vec3 cc=fh1(hw*13.)<.5?vec3(.55,.5,.42):vec3(.42,.44,.47);
          float curt=(hw>.4&&hw<.72)?min(1.,(1.-aas(.2,gxN))+aas(.8,gxN)):0.;
          gc=mix(gc,cc*.45,max(blind,curt));
          float bar=0.;
          if(ws<.5){bar=max(bar,1.-aas(.04,abs(gyN-.72)*H2));if(W2>.8)bar=max(bar,(1.-aas(.035,abs(gxN-.5)*W2))*step(gyN,.72));}
          else{bar=max(bar,1.-aas(.03,abs(gyN-.5)*H2));
            if(ws>1.5)bar=max(bar,1.-aas(.014,abs(gxN-.5)*W2));
            if(ws>2.5){bar=max(bar,1.-aas(.012,abs(fract(gxN*3.+.5)-.5)/3.*W2));bar=max(bar,1.-aas(.012,abs(fract(gyN*4.+.5)-.5)/4.*H2));}}
          gc=mix(gc,frame,bar);
          wc=mix(wc,gc,inG);
          fGl=max(fGl,inG*(1.-bar)*op);
          fc=mix(fc,wc,op);
        }}
      }
    }
  }
  diffuseColor.rgb=fc;
}`).replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.05,fGl);');
  };
  m.extensions={derivatives:true};
  return m;
}

// Ballina palettes (sRGB): painted render and dash on houses; stronger colours on commercial fronts.
const HOUSE_COL=[['#ece9e0',4],['#e9e1cc',4],['#e6dcc3',3],['#d9d4c7',2],['#c7c5bd',2],['#b8b1a2',3],['#a9a59c',2],['#e8d8a8',1.5],['#d8c48e',1],['#c9b8a6',1],['#cfd8d6',1],['#b9c7b0',.7],['#dcb8a8',.6],['#c98c74',.4]];
const SHOP_COL=[['#f0ece2',2],['#e3d6b8',2],['#7d2a28',1],['#2c3e50',.8],['#355e4a',1],['#c9a24a',1],['#d9c9a9',1],['#8aa0a8',1],['#a2473a',.8],['#5b6e7a',.8],['#e7c9b8',.8],['#3b3b3b',.5],['#b6c4a8',.6],['#e2cf7d',.8]];
const SLATE=[['#646b72',3],['#585e65',3],['#6e7376',2],['#4f5459',2]];
const TILE=[['#5d6064',3],['#6e5a4d',2],['#5f4d43',1.5],['#7e5140',1],['#71645a',1],['#4c4f53',2]];
const FASCIA_SRGB=['#6f2b2b','#1c2a4a','#1f4a33','#1e1e20','#b8902e','#dcd8cc','#3d5866','#5e2630'];
const BIG=new Set(['retail','industrial','warehouse','commercial','supermarket','service','hangar','office']);
const CENTRE_ST=new Set(['Pearse Street','Tone Street','Garden Street','Bridge Street','Bury Street','Lord Edward Street','Arran Street','Knox Street','Teeling Street','Abbey Street','Emmet Street','Hill Street',"O'Rahilly Street",'Dillon Terrace','Cathedral Road','Casement Street','Barrett Street','Market Square','Francis Street','King Street','Walsh Street','Kevin Barry Street','Bachelors Walk','Clare Street','Ridgepool Road','Thomas Street','Bridge Street','Church Lane']);
const PLAIN=lin('#b9b6ac');
const COLLIDE=[];   // footprints for the walk mode
const FASCIAS=[];
{
  const W=new Acc({aW:4,aI:4}),RF=new Acc(),FL=new Acc(),CH=new Acc(),PT=new Acc(),GT=new Acc();
  const pitch=Math.tan(36*Math.PI/180);
  const area=g=>{let a=0;for(let i=0;i<g.length;i++){const p=g[i],q=g[(i+1)%g.length];a+=p[0]*q[1]-q[0]*p[1];}return a/2;};
  D.buildings.forEach((b,bi)=>{
    if(b.k==='cathedral')return;
    const h0=hashi(bi,1),h1=hashi(bi,2),h2=hashi(bi,3),h3=hashi(bi,4);
    const main=b.p[0].g;
    let ymin=1e9,ymax=-1e9;for(const p of b.p)for(const q of p.g){const h=landH(q[0],q[1]);ymin=Math.min(ymin,h);ymax=Math.max(ymax,h);}
    const floorY=ymax-ymin<1.3?ymax+.05:ymin+.7;
    const A=Math.abs(area(main));
    const shed=b.k==='shed'||b.k==='garage'||b.k==='garages'||b.k==='hut'||b.k==='roof';
    const big=(BIG.has(b.k)&&A>400&&(b.l||1)<=2)||(A>1400&&(b.l||1)<=1);
    const centre=CENTRE_ST.has(b.s);
    const church=!!b.x;
    let wallHex=church?'#a7a59c':big?pick([['#c3c6c6',3],['#9fa8a8',2],['#b9bdb6',2],['#8d9a95',1]],h0):b.c&&centre?pick(SHOP_COL,h0):pick(HOUSE_COL,h0);
    if(shed)wallHex=pick([['#a9a59c',2],['#8f8f88',2],['#c7c5bd',1]],h0);
    const wc=lin(wallHex);
    const roofHex=(centre||church||h3<.35)?pick(SLATE,h1):pick(TILE,h1);
    const rc=lin(roofHex).map(q=>q*(.9+.2*h2));
    const style=centre?(h2<.3?0:h2<.55?1:h2<.8?2:3):(h2<.78?0:h2<.9?1:2);
    const fIdx=Math.floor(hashi(bi,9)*8);
    const seed=hashi(bi,5)*97;
    COLLIDE.push(main);
    b.p.forEach((part,pi)=>{
      const g=part.g,n=g.length;if(n<3)return;
      const H=part.h,eY=floorY+H;
      let lv=pi===0?(b.l||Math.max(1,Math.round((H-.3)/3))):Math.max(1,Math.round((H-.3)/3));
      if(shed)lv=0;
      const cx=g.reduce((s,p)=>s+p[0],0)/n,cz=g.reduce((s,p)=>s+p[1],0)/n;
      const flags=part.e||'w'.repeat(n);
      const parapet=part.r===0&&!shed?(big?.5:.65):0;
      for(let i=0;i<n;i++){const a=g[i],c=g[(i+1)%n],L=Math.hypot(c[0]-a[0],c[1]-a[1]);if(L<.05)continue;
        let nx=(c[1]-a[1])/L,nz=-(c[0]-a[0])/L;const mx=(a[0]+c[0])/2,mz=(a[1]+c[1])/2;if((mx-cx)*nx+(mz-cz)*nz<0){nx=-nx;nz=-nz;}
        const f=flags[i];let ty=f==='f'?(b.c?3:2):f==='p'?0:1;
        if(big)ty=5;if(shed||church)ty=church?1:0;if(pi>0&&ty>1)ty=1;
        const y0=ymin-.6,y1=eY+parapet;
        const ai=[lv,ty,seed+i*.37+pi*3.1,style+4*fIdx];
        const P=(p,y)=>[p[0],y,p[1]],nn=[nx,0,nz];
        // only the street front carries the paint scheme; rears and gables are plain render
        const ec=f==='f'||big||church||shed?wc:wc.map((q,m)=>lerp(q,PLAIN[m],b.c?.8:.45));
        W.quad(P(a,y0),P(c,y0),P(c,y1),P(a,y1),nn,ec,[0,y0],[L,y0],[L,y1],[0,y1],
          {aW:[0,y0-floorY,L,H],aI:ai},{aW:[L,y0-floorY,L,H],aI:ai},{aW:[L,y1-floorY,L,H],aI:ai},{aW:[0,y1-floorY,L,H],aI:ai});
        if(f==='f'&&b.sn&&b.c&&pi===0&&L>3)FASCIAS.push({a,c,n:nn,y:floorY+3.8-.6,L,name:b.sn,fi:fIdx});
      }
      if(part.r>0&&part.a){
        const ax=part.a,nr=[-ax[1],ax[0]];
        let hl=0,hw=0;for(const p of g){hl=Math.max(hl,Math.abs((p[0]-cx)*ax[0]+(p[1]-cz)*ax[1]));hw=Math.max(hw,Math.abs((p[0]-cx)*nr[0]+(p[1]-cz)*nr[1]));}
        const steep=church?Math.tan(50*Math.PI/180):pitch;
        const rise=Math.min(hw*steep,church?9:big?3:4.6),o=big?.15:.32,vg=.18,tp=rise/hw;
        const W2=(l,w,y)=>[cx+ax[0]*l+nr[0]*w,y,cz+ax[1]*l+nr[1]*w];
        const eyO=eY-o*tp,rY=eY+rise;
        const slopeLen=Math.hypot(hw+o,rise+o*tp);
        if(part.r===1){
          for(const sd of[-1,1]){const e1=W2(-hl-vg,sd*(hw+o),eyO),e2=W2(hl+vg,sd*(hw+o),eyO),r2=W2(hl+vg,0,rY),r1=W2(-hl-vg,0,rY);
            const nn=[nr[0]*sd*tp,1,nr[1]*sd*tp];const l=Math.hypot(...nn);nn[0]/=l;nn[1]/=l;nn[2]/=l;
            RF.quad(e1,e2,r2,r1,nn,rc,[-hl-vg,0],[hl+vg,0],[hl+vg,slopeLen],[-hl-vg,slopeLen]);
            // gutter
            GT.box(cx+nr[0]*sd*(hw+o),eyO-.08,cz+nr[1]*sd*(hw+o),2*(hl+vg),.16,.16,lin('#26282a'),ax);}
          // gable walls
          for(const se of[-1,1]){const a=W2(se*hl,-hw,eY),c=W2(se*hl,hw,eY),t=W2(se*hl,0,rY),nn=[ax[0]*se,0,ax[1]*se];
            const ai=[0,4,seed,0];W.tri(a,c,t,nn,wc,[0,0],[1,0],[.5,1],{aW:[0,eY-floorY,2*hw,H],aI:ai},{aW:[2*hw,eY-floorY,2*hw,H],aI:ai},{aW:[hw,rY-floorY,2*hw,H],aI:ai});}
          // ridge capping
          for(const sd of[-1,1]){const p1=W2(-hl-vg,0,rY+.06),p2=W2(hl+vg,0,rY+.06),p3=W2(hl+vg,sd*.2,rY-.06),p4=W2(-hl-vg,sd*.2,rY-.06);
            RF.quad(p1,p2,p3,p4,[nr[0]*sd*.5,1,nr[1]*sd*.5],rc.map(q=>q*.7),[0,0],[1,0],[1,.1],[0,.1]);}
          // chimney stacks at the gables (shared where houses adjoin)
          if(!shed&&!big&&!church&&h3>.12){
            for(const se of[-1,1]){if(se>0&&h0<.25)continue;
              const l=se*(hl-.32),cH=.9+h2*.5,top=rY+cH,base=rY-1.2,w=Math.min(1.25,hw*.3);
              const ccol=h0<.25&&!centre?lin('#8a5a46'):wc;
              CH.box(cx+ax[0]*l,(top+base)/2,cz+ax[1]*l,.62,top-base,w,ccol,ax);
              CH.box(cx+ax[0]*l,top+.05,cz+ax[1]*l,.72,.1,w+.1,lin('#8e8c86'),ax);
              const np=1+Math.floor(h1*3);for(let k=0;k<np;k++){const off=(k-(np-1)/2)*.36;
                PT.box(cx+ax[0]*l+nr[0]*off,top+.33,cz+ax[1]*l+nr[1]*off,.2,.46,.2,h2<.6?lin('#a2583c'):lin('#b9a58a'),ax);}}
          }
        } else {
          const ridge=Math.max(0,hl-hw);
          const K=(sl,sw)=>W2(sl*(hl+o),sw*(hw+o),eyO);const R1=W2(-ridge,0,rY),R2=W2(ridge,0,rY);
          for(const sd of[-1,1]){const nn=[nr[0]*sd*tp,1,nr[1]*sd*tp];const l=Math.hypot(...nn);
            RF.quad(K(-1,sd),K(1,sd),R2,R1,nn.map(q=>q/l),rc,[-hl,0],[hl,0],[ridge,slopeLen],[-ridge,slopeLen]);
            const ne=[ax[0]*sd*tp,1,ax[1]*sd*tp];const le=Math.hypot(...ne);
            RF.tri(K(sd,-1),K(sd,1),sd>0?R2:R1,ne.map(q=>q/le),rc,[-hw,0],[hw,0],[0,slopeLen]);
            GT.box(cx+nr[0]*sd*(hw+o),eyO-.08,cz+nr[1]*sd*(hw+o),2*(hl+o),.16,.16,lin('#26282a'),ax);
            GT.box(cx+ax[0]*sd*(hl+o),eyO-.08,cz+ax[1]*sd*(hl+o),.16,.16,2*(hw+o),lin('#26282a'),ax);}
          if(ridge>0){for(const sd of[-1,1]){const p1=W2(-ridge,0,rY+.06),p2=W2(ridge,0,rY+.06),p3=W2(ridge,sd*.2,rY-.06),p4=W2(-ridge,sd*.2,rY-.06);RF.quad(p1,p2,p3,p4,[nr[0]*sd*.5,1,nr[1]*sd*.5],rc.map(q=>q*.7),[0,0],[1,0],[1,.1],[0,.1]);}}
          if(!shed&&!big&&!church&&h3>.2){const l=ridge>0?(h0-.5)*2*ridge:0,cH=.9+h2*.4,top=rY+cH,base=rY-1.2;
            CH.box(cx+ax[0]*l,(top+base)/2,cz+ax[1]*l,.62,top-base,1.0,wc,ax);CH.box(cx+ax[0]*l,top+.05,cz+ax[1]*l,.72,.1,1.1,lin('#8e8c86'),ax);
            PT.box(cx+ax[0]*l,top+.33,cz+ax[1]*l,.2,.46,.2,lin('#a2583c'),ax);}
        }
      } else {
        // flat roof behind a parapet, or a low shed roof
        const top=eY+.04;
        const ring=g.map(p=>[p[0],p[1]]);if(area(ring)<0)ring.reverse();
        for(const t of triangulate([ring])){const v=t.map(p=>[p[0],top,p[1]]);FL.tri(v[0],v[1],v[2],[0,1,0],lin(big?'#8a8c8c':'#6a6b69'),[t[0][0],t[0][1]],[t[1][0],t[1][1]],[t[2][0],t[2][1]]);}
        if(parapet>0){const cc=lin('#bdbab2');
          for(let i=0;i<n;i++){const a=g[i],c=g[(i+1)%n],L=Math.hypot(c[0]-a[0],c[1]-a[1]);if(L<.05)continue;
            let nx=(c[1]-a[1])/L,nz=-(c[0]-a[0])/L;const mx=(a[0]+c[0])/2,mz=(a[1]+c[1])/2;if((mx-cx)*nx+(mz-cz)*nz<0){nx=-nx;nz=-nz;}
            const ia=[a[0]-nx*.25,a[1]-nz*.25],ic=[c[0]-nx*.25,c[1]-nz*.25],yt=eY+parapet;
            W.quad([ia[0],top,ia[1]],[ic[0],top,ic[1]],[ic[0],yt,ic[1]],[ia[0],yt,ia[1]],[-nx,0,-nz],wc.map(q=>q*.85),[0,0],[1,0],[1,1],[0,1],
              {aW:[0,9,L,1],aI:[0,0,seed,0]},{aW:[L,9,L,1],aI:[0,0,seed,0]},{aW:[L,9,L,1],aI:[0,0,seed,0]},{aW:[0,9,L,1],aI:[0,0,seed,0]});
            FL.quad([a[0]+nx*.04,yt+.08,a[1]+nz*.04],[c[0]+nx*.04,yt+.08,c[1]+nz*.04],[ic[0],yt+.08,ic[1]],[ia[0],yt+.08,ia[1]],[0,1,0],cc,[0,0],[1,0],[1,1],[0,1]);
            FL.quad([a[0]+nx*.04,yt,a[1]+nz*.04],[c[0]+nx*.04,yt,c[1]+nz*.04],[c[0]+nx*.04,yt+.08,c[1]+nz*.04],[a[0]+nx*.04,yt+.08,a[1]+nz*.04],[nx,0,nz],cc,[0,0],[1,0],[1,1],[0,1]);}}
      }
    });
  });
  addMesh(W,facadeMaterial());
  addMesh(RF,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.78,map:tiled(TEX.slate,4),side:THREE.DoubleSide}));
  addMesh(FL,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.95,map:tiled(TEX.tarmac,8)}));
  addMesh(CH,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.9}));
  addMesh(PT,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.85}),true,false);
  addMesh(GT,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.5}),false,false);
}
// Painted fascia boards with the business names recorded in OSM.
{
  const edgeMat=new THREE.MeshStandardMaterial({color:C('#2a2a2a'),roughness:.6});
  for(const f of FASCIAS){
    const w=f.L-.7;if(w<2.4)continue;
    const bg=FASCIA_SRGB[f.fi],light=f.fi===4||f.fi===5;
    const t=canvasTex(1024,128,(x,cw,ch)=>{x.fillStyle=bg;x.fillRect(0,0,cw,ch);
      x.strokeStyle=light?'rgba(40,40,40,.6)':'rgba(230,210,160,.75)';x.lineWidth=5;x.strokeRect(8,8,cw-16,ch-16);
      const txt=f.name.toUpperCase();let fs=72;x.font=`700 ${fs}px Georgia, "Times New Roman", serif`;
      const aspect=w/.62;const textW=cw*Math.min(1,(aspect*ch)/cw)*.88;
      while(x.measureText(txt).width>textW&&fs>20){fs-=2;x.font=`700 ${fs}px Georgia, "Times New Roman", serif`;}
      x.fillStyle=light?'#1d2b22':'#eadfb8';x.textAlign='center';x.textBaseline='middle';
      // stretch the canvas text to the board's aspect
      x.save();x.translate(cw/2,ch/2+3);x.scale(Math.min(1,cw/(aspect*ch)),1);x.fillText(txt,0,0);x.restore();
    });
    t.repeat.set(1,1);
    const mats=[edgeMat,edgeMat,edgeMat,edgeMat,new THREE.MeshStandardMaterial({map:t,roughness:.55}),edgeMat];
    const m=new THREE.Mesh(new THREE.BoxGeometry(w,.62,.08),mats);
    const mx=(f.a[0]+f.c[0])/2+f.n[0]*.06,mz=(f.a[1]+f.c[1])/2+f.n[2]*.06;
    m.position.set(mx,f.y,mz);m.rotation.y=Math.atan2(f.n[0],f.n[2]);m.castShadow=true;SC.add(m);
  }
}

/* ================= St Muredach's Cathedral ================= */
{
  const cb=D.buildings.find(b=>b.k==='cathedral');
  if(cb&&typeof buildCathedral==='function'){
    const g=cb.p[0].g;const cx=g.reduce((s,p)=>s+p[0],0)/g.length,cz=g.reduce((s,p)=>s+p[1],0)/g.length;
    // principal axis of the footprint (the nave), signed to point west towards the river
    let sxx=0,szz=0,sxz=0;for(const p of g){const dx=p[0]-cx,dz=p[1]-cz;sxx+=dx*dx;szz+=dz*dz;sxz+=dx*dz;}
    const th=.5*Math.atan2(2*sxz,sxx-szz);let d=[Math.cos(th),Math.sin(th)];if(d[0]>0)d=[-d[0],-d[1]];
    let lo=1e9,hi=-1e9;for(const p of g){const t=(p[0]-cx)*d[0]+(p[1]-cz)*d[1];lo=Math.min(lo,t);hi=Math.max(hi,t);}
    const root=buildCathedral(R);
    const bb=new THREE.Box3().setFromObject(root);
    root.rotation.y=Math.atan2(d[0],d[1]);
    // local +z (west front) maps to d; align the model's length centre with the footprint's
    const midL=(lo+hi)/2,midM=(bb.min.z+bb.max.z)/2;
    const px=cx+d[0]*(midL-midM),pz=cz+d[1]*(midL-midM);
    root.position.set(px,landH(cx,cz)-.05,pz);
    root.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
    SC.add(root);
    COLLIDE.push(g);
    window.__CATH={osmLen:hi-lo,modelLen:bb.max.z-bb.min.z};
  }
}

/* ================= boundary walls ================= */
{
  const acc=new Acc();const sc=lin('#a5a297'),cap=lin('#c0bdb3');
  for(const w of D.walls){for(let i=0;i<w.length-1;i++){const a=w[i],b=w[i+1],L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L<.1)continue;const d=[(b[0]-a[0])/L,(b[1]-a[1])/L];
    const mx=(a[0]+b[0])/2,mz=(a[1]+b[1])/2,y=Math.min(landH(a[0],a[1]),landH(b[0],b[1]));acc.box(mx,y+.7,mz,L+.2,1.6,.42,sc,d);acc.box(mx,y+1.55,mz,L+.2,.1,.52,cap,d);}}
  addMesh(acc,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.92,map:tiled(TEX.stone,2)}));
}

/* ================= trees ================= */
{
  const spots=[];  // [x,z,height,kind]  kind 0 broadleaf, 1 conifer, 2 garden shrub
  const r=rng(77);
  for(const t of D.trees)spots.push([t[0],t[1],8+r()*7,0]);
  for(const row of D.treerows)for(let i=0;i<row.length-1;i++){const a=row[i],b=row[i+1],L=Math.hypot(b[0]-a[0],b[1]-a[1]);for(let s=0;s<L;s+=7)spots.push([lerp(a[0],b[0],s/L),lerp(a[1],b[1],s/L),7+r()*5,0]);}
  // parkland: scattered trees towards the edges of green spaces
  for(const pg of D.green){const ring=pg[0];let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(const p of ring){x0=Math.min(x0,p[0]);x1=Math.max(x1,p[0]);z0=Math.min(z0,p[1]);z1=Math.max(z1,p[1]);}
    const n=Math.min(60,Math.floor((x1-x0)*(z1-z0)/900));
    for(let k=0;k<n;k++){const x=lerp(x0,x1,r()),z=lerp(z0,z1,r());let inside=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])inside=!inside;}
      if(inside&&samp(occupied,x,z)<.1)spots.push([x,z,7+r()*8,r()<.15?1:0]);}}
  // gardens: behind and beside houses outside the centre
  D.buildings.forEach((b,bi)=>{
    if(b.c||b.k==='shed'||b.k==='garage'||CENTRE_ST.has(b.s))return;
    const g=b.p[0].g;const cx=g.reduce((s,p)=>s+p[0],0)/g.length,cz=g.reduce((s,p)=>s+p[1],0)/g.length;
    for(let k=0;k<3;k++){if(hashi(bi,20+k)>.42)continue;
      const a=hashi(bi,30+k)*6.283,d=9+hashi(bi,40+k)*9,x=cx+Math.cos(a)*d,z=cz+Math.sin(a)*d;
      if(samp(occupied,x,z)>.05||Math.abs(x)>880||Math.abs(z)>1080)continue;
      const kind=hashi(bi,50+k)<.25?1:hashi(bi,50+k)<.6?2:0;spots.push([x,z,kind===2?2.5+r()*2:kind===1?6+r()*6:5+r()*5,kind]);}
  });
  function canopy(seed,kind){
    const rr=rng(seed);const parts=[];
    if(kind===1){const g=new THREE.ConeGeometry(.32,1,9,4);g.translate(0,.62,0);parts.push(g);}
    else{const n=kind===2?5:13;for(let i=0;i<n;i++){const y=.45+rr()*.42,rad=(.16+rr()*.1)*(1-.5*Math.abs(y-.62)),g=new THREE.IcosahedronGeometry(rad,1);const a=rr()*6.28,d=(.08+rr()*.2)*(1-Math.abs(y-.62));g.translate(Math.cos(a)*d,y,Math.sin(a)*d);parts.push(g);}}
    // merge
    let n=0;for(const p of parts)n+=p.attributes.position.count;
    const pos=new Float32Array(n*3),col=new Float32Array(n*3);let o=0;
    const nrm=new Float32Array(n*3);
    for(const p of parts){const g=p.index?p.toNonIndexed():p;const a=g.attributes.position;
      g.computeBoundingSphere();const ce=g.boundingSphere.center;
      for(let i=0;i<a.count;i++){let x=a.getX(i),y=a.getY(i),z=a.getZ(i);
        let nx=x-ce.x,ny=(y-ce.y)+.15*(kind===1?0:1),nz2=z-ce.z;if(kind===1){nx=x;nz2=z;ny=.45*Math.hypot(x,z);}const nl=Math.hypot(nx,ny,nz2)||1;nrm[o*3]=nx/nl;nrm[o*3+1]=ny/nl;nrm[o*3+2]=nz2/nl;
        const nz=1+.12*Math.sin(x*37+y*23)*Math.cos(z*31+y*19)+.06*Math.sin(x*91+z*77);x*=nz;z*=nz;y=.62+(y-.62)*(1+.08*Math.sin(x*53+z*41));pos[o*3]=x;pos[o*3+1]=y;pos[o*3+2]=z;
        const sh=(.5+.5*clamp((y-.35)/.6,0,1))*(.85+.3*rr());col[o*3]=sh;col[o*3+1]=sh;col[o*3+2]=sh;o++;}}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos.slice(0,o*3),3));g.setAttribute('color',new THREE.BufferAttribute(col.slice(0,o*3),3));g.setAttribute('normal',new THREE.BufferAttribute(nrm.slice(0,o*3),3));return g;
  }
  const leaf=new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,flatShading:false});
  const bark=new THREE.MeshStandardMaterial({color:C('#4e463c'),roughness:1});
  const trunkG=new THREE.CylinderGeometry(.6,1,1,6);trunkG.translate(0,.5,0);
  const greens=[['#4d6233',3],['#56703a',3],['#3f552c',2],['#627a42',2],['#6b7f3e',1]].map(([h,w])=>[lin(h),w]);
  const conGreens=[[lin('#2f4328'),1],[lin('#36502f'),1]];
  const kinds=[[],[],[]];spots.forEach(s=>kinds[s[3]].push(s));
  const dummy=new THREE.Object3D(),col=new THREE.Color();
  kinds.forEach((list,kind)=>{
    if(!list.length)return;
    const variants=kind===0?4:2;
    for(let v=0;v<variants;v++){
      const sub=list.filter((s,i)=>i%variants===v);if(!sub.length)continue;
      const cm=new THREE.InstancedMesh(canopy(100+v*7+kind*31,kind),leaf,sub.length);
      const tm=kind===2?null:new THREE.InstancedMesh(trunkG,bark,sub.length);
      sub.forEach((s,i)=>{const [x,z,h]=s,y=landH(x,z),rot=hashi(i,v*13+kind)*6.28;
        const wdt=kind===1?h*.75:kind===2?h*1.4:h*(.8+hashi(i,v+3)*.35);
        dummy.position.set(x,y-.1,z);dummy.rotation.set(0,rot,0);dummy.scale.set(wdt,h,wdt);dummy.updateMatrix();cm.setMatrixAt(i,dummy.matrix);
        const c=pick(kind===1?conGreens:greens,hashi(i,v+7));col.setRGB(c[0],c[1],c[2]);cm.setColorAt(i,col);
        if(tm){dummy.scale.set(.18+h*.012,h*.5,.18+h*.012);dummy.updateMatrix();tm.setMatrixAt(i,dummy.matrix);}});
      cm.castShadow=true;cm.receiveShadow=true;SC.add(cm);if(tm){tm.castShadow=true;SC.add(tm);}
    }
  });
}

/* ================= street lamps and parked cars ================= */
{
  const J=D.junctions;const jg={};for(const j of J){const k=Math.floor(j[0]/20)+','+Math.floor(j[1]/20);(jg[k]=jg[k]||[]).push(j);}
  const nearJ=(x,z,r)=>{const gx=Math.floor(x/20),gz=Math.floor(z/20);for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){const l=jg[(gx+a)+','+(gz+b)];if(l)for(const j of l)if(Math.hypot(j[0]-x,j[1]-z)<r)return true;}return false;};
  const inBld=(x,z)=>samp(bldMask,x,z)>.3;
  const lamps=[],cars=[];const r=rng(404);
  for(const rd of D.roads){
    if(!['trunk','primary','secondary','tertiary','unclassified','residential'].includes(rd.k)||rd.b)continue;
    const centre=CENTRE_ST.has(rd.n);let along=0,side=1,nextLamp=8+r()*10;
    for(let i=0;i<rd.p.length-1;i++){const a=rd.p[i],b=rd.p[i+1],L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L<.1)continue;
      const d=[(b[0]-a[0])/L,(b[1]-a[1])/L],n=[-d[1],d[0]];
      for(let s=0;s<L;s+=.5){const x=a[0]+d[0]*s,z=a[1]+d[1]*s,t=along+s;
        if(t>=nextLamp){nextLamp=t+30+r()*6;side=-side;const o=rd.w/2+.55,lx=x+n[0]*o*side,lz=z+n[1]*o*side;
          if(!inBld(lx,lz)&&!inRiver(lx,lz)&&samp(urban,lx,lz)>.03)lamps.push([lx,lz,Math.atan2(-n[0]*side,-n[1]*side)]);}
      }
      if(centre||(rd.k==='residential'&&samp(urban,(a[0]+b[0])/2,(a[1]+b[1])/2)>.12)){
        for(const sd of[-1,1]){let s=2+r()*3;while(s<L-2.5){const x=a[0]+d[0]*s,z=a[1]+d[1]*s,o=rd.w/2-1.05;const cx=x+n[0]*o*sd,cz=z+n[1]*o*sd;
          const p=centre?.72:.35;
          if(r()<p&&!nearJ(x,z,rd.w+6)&&!inBld(cx,cz)&&!inRiver(cx,cz)&&!bridgeH(cx,cz))cars.push([cx,cz,Math.atan2(-d[1],d[0])+(sd>0?Math.PI:0)]);  // traffic keeps left: kerbside cars face the flow
          s+=5.4+r()*1.2;}}
      }
      along+=L;}
  }
  const dummy=new THREE.Object3D();
  // lamp standard: tapered steel column with an outreach arm and a flat lantern
  const la=new Acc();const grey=lin('#5d6264');
  for(let k=0;k<8;k++){const a0=k/8*Math.PI*2,a1=(k+1)/8*Math.PI*2;const P=(a,r,y)=>[Math.cos(a)*r,y,Math.sin(a)*r];
    la.quad(P(a0,.09,0),P(a1,.09,0),P(a1,.05,7),P(a0,.05,7),[Math.cos((a0+a1)/2),0,Math.sin((a0+a1)/2)],grey,[0,0],[1,0],[1,1],[0,1]);}
  la.box(0,7.0,.6,.06,.06,1.2,grey);la.box(0,6.95,1.25,.28,.12,.55,lin('#3d4244'));la.box(0,6.88,1.25,.22,.02,.45,lin('#e9e6d8'));
  const lm=new THREE.InstancedMesh(la.geom(),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.5,metalness:.4}),lamps.length);
  lamps.forEach(([x,z,yaw],i)=>{dummy.position.set(x,landH(x,z)+.18,z);dummy.rotation.set(0,yaw,0);dummy.scale.set(1,1,1);dummy.updateMatrix();lm.setMatrixAt(i,dummy.matrix);});
  lm.castShadow=true;SC.add(lm);
  // a generic hatchback: an extruded side profile, wraparound glass and wheels
  const prof=(pts)=>{const sh=new THREE.Shape();pts.forEach((p,i)=>i?sh.lineTo(p[0],p[1]):sh.moveTo(p[0],p[1]));return sh;};
  const bodyG=new THREE.ExtrudeGeometry(prof([[-2.02,.3],[2.02,.3],[2.08,.6],[1.95,.84],[.95,.97],[.35,1.42],[-1.5,1.46],[-1.98,1.06],[-2.06,.62]]),
    {depth:1.62,bevelEnabled:true,bevelThickness:.06,bevelSize:.06,bevelSegments:2,curveSegments:2});bodyG.translate(0,0,-.81);
  const glassG=new THREE.ExtrudeGeometry(prof([[.99,.97],[.39,1.445],[-1.53,1.485],[-2.03,1.07],[-2.06,.97]]),{depth:1.76,bevelEnabled:false});glassG.translate(0,0,-.88);
  bodyG.setAttribute('color',new THREE.BufferAttribute(new Float32Array(bodyG.attributes.position.count*3).fill(1),3));
  const wheelG=new THREE.CylinderGeometry(.31,.31,.2,14);wheelG.rotateX(Math.PI/2);
  const carCols=[['#e8e8e6',4],['#1c1d20',3],['#8c9196',3],['#b9bcbf',3],['#5b1f22',1],['#22324f',1.4],['#3c4c44',.6],['#8a1d1f',.8],['#d6d2c4',.6]].map(([h,w])=>[lin(h),w]);
  const bm=new THREE.InstancedMesh(bodyG,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.38,metalness:.05,envMap:ENV,envMapIntensity:.45}),cars.length);
  const gm=new THREE.InstancedMesh(glassG,new THREE.MeshStandardMaterial({color:C('#1b2024'),roughness:.08,envMap:ENV,envMapIntensity:1.1}),cars.length);
  const wm=new THREE.InstancedMesh(wheelG,new THREE.MeshStandardMaterial({color:C('#161616'),roughness:.85}),cars.length*4);
  const col=new THREE.Color(),wd=new THREE.Object3D();
  cars.forEach(([x,z,th],i)=>{const y=landH(x,z)+.08;dummy.position.set(x,y,z);dummy.rotation.set(0,th,0);const sc=.92+hashi(i,3)*.16;dummy.scale.set(sc,.95+hashi(i,4)*.1,1);dummy.updateMatrix();
    bm.setMatrixAt(i,dummy.matrix);gm.setMatrixAt(i,dummy.matrix);const c=pick(carCols,hashi(i,5));col.setRGB(c[0],c[1],c[2]);bm.setColorAt(i,col);
    let k=0;for(const fx of[-1.32,1.3])for(const fz of[-.76,.76]){wd.position.set(fx,.31,fz);wd.updateMatrix();wd.matrix.premultiply(dummy.matrix);wm.setMatrixAt(i*4+k++,wd.matrix);}});
  for(const m of[bm,gm,wm]){m.castShadow=true;m.receiveShadow=true;SC.add(m);}
  window.__COUNTS={lamps:lamps.length,cars:cars.length};
}

/* ================= camera and controls ================= */
const cam=new THREE.PerspectiveCamera(50,innerWidth/innerHeight,.4,12000);
const ORB={x:60,y:8,z:140,dist:900,yaw:-.75,pitch:.55};
const WALK={x:0,z:0,y:0,yaw:0,pitch:0};
let mode='orbit',anim=null;
function camFromOrbit(o){const cp=Math.cos(o.pitch);return [o.x+Math.sin(o.yaw)*cp*o.dist,o.y+Math.sin(o.pitch)*o.dist,o.z+Math.cos(o.yaw)*cp*o.dist];}
function applyCam(){
  if(mode==='orbit'){const p=camFromOrbit(ORB);const gy=groundH(p[0],p[2])+2;cam.position.set(p[0],Math.max(p[1],gy),p[2]);cam.lookAt(ORB.x,ORB.y,ORB.z);}
  else{cam.position.set(WALK.x,WALK.y,WALK.z);const cp=Math.cos(WALK.pitch);cam.lookAt(WALK.x-Math.sin(WALK.yaw)*cp,WALK.y+Math.sin(WALK.pitch),WALK.z-Math.cos(WALK.yaw)*cp);}
}
// Footprint grid for walking collisions.
const CGRID={};COLLIDE.forEach((g,i)=>{let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(const p of g){x0=Math.min(x0,p[0]);x1=Math.max(x1,p[0]);z0=Math.min(z0,p[1]);z1=Math.max(z1,p[1]);}
  for(let a=Math.floor(x0/25);a<=Math.floor(x1/25);a++)for(let b=Math.floor(z0/25);b<=Math.floor(z1/25);b++)(CGRID[a+','+b]=CGRID[a+','+b]||[]).push(i);});
function blocked(x,z){const l=CGRID[Math.floor(x/25)+','+Math.floor(z/25)];if(!l)return false;
  for(const i of l){const g=COLLIDE[i];let ins=false;for(let a=0,b=g.length-1;a<g.length;b=a++){const p=g[a],q=g[b];if((p[1]>z)!==(q[1]>z)&&x<(q[0]-p[0])*(z-p[1])/(q[1]-p[1])+p[0])ins=!ins;}if(ins)return true;}return false;}
const blockedR=(x,z)=>blocked(x,z)||blocked(x+.3,z)||blocked(x-.3,z)||blocked(x,z+.3)||blocked(x,z-.3)||inRiver(x,z)&&!bridgeH(x,z);

function setMode(m){mode=m;$('mOrbit').classList.toggle('on',m==='orbit');$('mWalk').classList.toggle('on',m==='walk');
  $('help').innerHTML=m==='orbit'?'Drag to turn · right-drag or Shift-drag to pan · wheel or pinch to zoom · WASD to move':'Drag to look · WASD or arrows to walk · Shift to hurry';}
function startWalk(x,z,yaw){mode='walk';WALK.x=x;WALK.z=z;WALK.yaw=yaw;WALK.pitch=-.02;WALK.y=landH(x,z)+1.85;setMode('walk');applyCam();}
function flyTo(o,dur=1.4){const from={...ORB};anim={from,to:o,t:0,dur};if(mode!=='orbit')setMode('orbit');}
function roadMid(name){const segs=D.roads.filter(r=>r.n===name);if(!segs.length)return null;let best=null,bl=0;
  for(const r of segs){let L=0;for(let i=0;i<r.p.length-1;i++)L+=Math.hypot(r.p[i+1][0]-r.p[i][0],r.p[i+1][1]-r.p[i][1]);if(L>bl){bl=L;best=r;}}
  // start on a vertex of the centreline (those lie on the street), clear of buildings
  const p=best.p;let i=Math.max(0,Math.floor(p.length/2)-1),b=p[Math.min(p.length-1,i+1)];let a=p[i];
  if(Math.hypot(b[0]-a[0],b[1]-a[1])<1&&i>0){a=p[i-1];}
  let x=a[0],z=a[1];for(let k=0;k<60&&blockedR(x,z);k++){x=a[0]+(Math.random()-.5)*k*.4;z=a[1]+(Math.random()-.5)*k*.4;}
  return {x,z,yaw:Math.atan2(-(b[0]-a[0]),-(b[1]-a[1]))};}
const cath=D.buildings.find(b=>b.k==='cathedral');
const cathC=cath?cath.p[0].g.reduce((s,p)=>[s[0]+p[0]/cath.p[0].g.length,s[1]+p[1]/cath.p[0].g.length],[0,0]):[159,220];
const lowerB=BRIDGES.find(b=>/Lower/.test(b.name)),upperB=BRIDGES.find(b=>/Upper/.test(b.name));
const mid=b=>b?[(b.A[0]+b.B[0])/2,(b.A[1]+b.B[1])/2]:[0,0];
const VIEWS=[
  ['Town',()=>flyTo({x:60,y:8,z:140,dist:950,yaw:-.75,pitch:.55})],
  ['Lower Bridge',()=>{const m=mid(lowerB);flyTo({x:m[0],y:4,z:m[1],dist:120,yaw:2.3,pitch:.16});}],
  ['Upper Bridge',()=>{const m=mid(upperB);flyTo({x:m[0],y:4,z:m[1],dist:110,yaw:.35,pitch:.14});}],
  ['Cathedral',()=>flyTo({x:cathC[0],y:12,z:cathC[1],dist:170,yaw:-1.25,pitch:.2})],
  ['Ridge Pool & weir',()=>flyTo({x:-90,y:3,z:420,dist:200,yaw:2.75,pitch:.3})],
  ['Pearse St',()=>{const r=roadMid('Pearse Street');if(r)startWalk(r.x,r.z,r.yaw);}],
  ['Tone St',()=>{const r=roadMid('Tone Street');if(r)startWalk(r.x,r.z,r.yaw);}],
  ['Bridge St',()=>{const r=roadMid('Bridge Street');if(r)startWalk(r.x,r.z,r.yaw);}],
  ['Ardnaree',()=>flyTo({x:300,y:8,z:-60,dist:420,yaw:-2.4,pitch:.38})],
];
for(const [n,f] of VIEWS){const b=document.createElement('button');b.textContent=n;b.onclick=f;$('views').appendChild(b);}
$('mOrbit').onclick=()=>{if(mode==='walk'){ORB.x=WALK.x-Math.sin(WALK.yaw)*30;ORB.z=WALK.z-Math.cos(WALK.yaw)*30;ORB.y=landH(ORB.x,ORB.z);ORB.dist=90;ORB.yaw=WALK.yaw;ORB.pitch=.35;}setMode('orbit');};
$('mWalk').onclick=()=>{if(mode==='walk')return;const p=camFromOrbit(ORB);let x=ORB.x,z=ORB.z;for(let k=0;k<40&&blockedR(x,z);k++){x+=(Math.random()-.5)*8;z+=(Math.random()-.5)*8;}
  startWalk(x,z,Math.atan2(p[0]-ORB.x,p[2]-ORB.z));};
$('hide').onclick=()=>{$('ui').classList.toggle('min');$('hide').textContent=$('ui').classList.contains('min')?'+':'–';};
setMode('orbit');

const keys={};addEventListener('keydown',e=>{if(e.target.tagName==='INPUT')return;keys[e.code]=true;});addEventListener('keyup',e=>{keys[e.code]=false;});
const ptrs=new Map();let lastPinch=null;
const cv=R.domElement;cv.addEventListener('contextmenu',e=>e.preventDefault());
cv.addEventListener('pointerdown',e=>{cv.setPointerCapture(e.pointerId);ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY,b:e.button,shift:e.shiftKey});anim=null;});
cv.addEventListener('pointerup',e=>{ptrs.delete(e.pointerId);lastPinch=null;});
cv.addEventListener('pointercancel',e=>{ptrs.delete(e.pointerId);lastPinch=null;});
// forward on the ground is -(sin yaw, cos yaw); right is (cos yaw, -sin yaw)
function moveTarget(f,r){const fx=-Math.sin(ORB.yaw),fz=-Math.cos(ORB.yaw),rx=Math.cos(ORB.yaw),rz=-Math.sin(ORB.yaw);
  ORB.x=clamp(ORB.x+fx*f+rx*r,-880,880);ORB.z=clamp(ORB.z+fz*f+rz*r,-1080,1080);ORB.y=landH(ORB.x,ORB.z);}
// dragging moves the ground with the pointer
function pan(dx,dy){const s=ORB.dist*.0016;moveTarget(dy*s,-dx*s);}
cv.addEventListener('pointermove',e=>{const p=ptrs.get(e.pointerId);if(!p)return;const dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;
  if(ptrs.size===2){const [a,b]=[...ptrs.values()];const d=Math.hypot(a.x-b.x,a.y-b.y),cx=(a.x+b.x)/2,cy=(a.y+b.y)/2;
    if(lastPinch){if(mode==='orbit'){ORB.dist=clamp(ORB.dist*lastPinch.d/d,12,2600);pan(cx-lastPinch.cx,cy-lastPinch.cy);}}lastPinch={d,cx,cy};return;}
  if(mode==='orbit'){if(p.b===2||p.shift||p.b===1)pan(dx,dy);else{ORB.yaw-=dx*.005;ORB.pitch=clamp(ORB.pitch+dy*.004,.02,1.52);}}
  else{WALK.yaw-=dx*.004;WALK.pitch=clamp(WALK.pitch-dy*.004,-1.2,1.2);}
});
cv.addEventListener('wheel',e=>{e.preventDefault();anim=null;if(mode==='orbit')ORB.dist=clamp(ORB.dist*Math.exp(e.deltaY*.0011),12,2600);},{passive:false});
addEventListener('resize',()=>{cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();R.setSize(innerWidth,innerHeight);});

/* ================= frame loop ================= */
const named=D.roads.filter(r=>r.n&&r.k!=='footway'&&r.k!=='service');
function nearestStreet(x,z){let best=null,bd=40;for(const r of named)for(let i=0;i<r.p.length-1;i++){const a=r.p[i],b=r.p[i+1],dx=b[0]-a[0],dz=b[1]-a[1];
  const t=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1),0,1),d=Math.hypot(a[0]+dx*t-x,a[1]+dz*t-z);if(d<bd){bd=d;best=r.n;}}return best;}
let shadowKey='',whereT=0,lastT=performance.now();
function updateShadow(){
  const fx=mode==='orbit'?ORB.x:WALK.x-Math.sin(WALK.yaw)*60,fz=mode==='orbit'?ORB.z:WALK.z-Math.cos(WALK.yaw)*60;
  const ext=mode==='orbit'?clamp(ORB.dist*.75,90,520):110;
  const key=Math.round(fx/20)+','+Math.round(fz/20)+','+Math.round(ext/30);
  if(key===shadowKey)return;shadowKey=key;
  const y=landH(fx,fz);sun.target.position.set(fx,y,fz);sun.position.set(fx+SUNDIR.x*700,y+SUNDIR.y*700,fz+SUNDIR.z*700);
  const s=sun.shadow.camera;s.left=-ext;s.right=ext;s.top=ext;s.bottom=-ext;s.near=100;s.far=1500;s.updateProjectionMatrix();sun.target.updateMatrixWorld();
}
function frame(now){
  const dt=Math.min(.1,(now-lastT)/1000);lastT=now;
  if(anim){anim.t+=dt/anim.dur;const t=smooth(0,1,anim.t),f=anim.from,o=anim.to;
    let dy=o.yaw-f.yaw;dy=Math.atan2(Math.sin(dy),Math.cos(dy));
    ORB.x=lerp(f.x,o.x,t);ORB.y=lerp(f.y,o.y,t);ORB.z=lerp(f.z,o.z,t);ORB.yaw=f.yaw+dy*t;ORB.pitch=lerp(f.pitch,o.pitch,t);
    ORB.dist=Math.exp(lerp(Math.log(f.dist),Math.log(o.dist),t));if(anim.t>=1)anim=null;}
  const fwd=(keys.KeyW||keys.ArrowUp?1:0)-(keys.KeyS||keys.ArrowDown?1:0),side=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0);
  if(mode==='orbit'){if(fwd||side){const sp=dt*clamp(ORB.dist*.9,40,900);moveTarget(fwd*sp,side*sp);}if(keys.KeyQ)ORB.yaw+=dt*1.2;if(keys.KeyE)ORB.yaw-=dt*1.2;}
  else if(fwd||side){const sp=(keys.ShiftLeft||keys.ShiftRight?7:2.2)*dt;const fx=-Math.sin(WALK.yaw),fz=-Math.cos(WALK.yaw);
    const nx=WALK.x+(fx*fwd-fz*side)*sp,nz=WALK.z+(fz*fwd+fx*side)*sp;
    if(!blockedR(nx,nz)){WALK.x=nx;WALK.z=nz;}else if(!blockedR(nx,WALK.z))WALK.x=nx;else if(!blockedR(WALK.x,nz))WALK.z=nz;}
  if(mode==='walk'){const ty=landH(WALK.x,WALK.z)+1.85;WALK.y+=(ty-WALK.y)*Math.min(1,dt*8);}
  applyCam();updateShadow();
  waterMat.normalMap.offset.set(now*.000006,now*.000013);
  // compass: north is -z
  const fw=cam.getWorldDirection(new THREE.Vector3());
  $('needle').setAttribute('transform',`rotate(${Math.atan2(-fw.x,-fw.z)*180/Math.PI})`);
  if((whereT-=dt)<0){whereT=.5;const n=mode==='walk'?nearestStreet(WALK.x,WALK.z):null;const w=$('where');if(n){w.textContent=n;w.style.opacity=1;}else w.style.opacity=0;}
  R.render(SC,cam);
  requestAnimationFrame(frame);
}
applyCam();updateShadow();
$('loading').remove();
window.__VIEW={R,SC,cam,ORB,WALK,setMode,startWalk,flyTo,landH,groundH,BRIDGES,applyCam,updateShadow,get mode(){return mode;},set mode(v){mode=v;}};
requestAnimationFrame(frame);
window.__READY=1;
};

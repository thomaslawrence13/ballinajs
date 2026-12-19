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
R.toneMapping=THREE.ACESFilmicToneMapping;R.toneMappingExposure=.92;
R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFSoftShadowMap;
document.body.appendChild(R.domElement);
const MAXANISO=Math.min(8,R.capabilities.getMaxAnisotropy());
const SC=new THREE.Scene();
const FOG=C('#c7d1d8');
SC.fog=new THREE.Fog(FOG,420,3400);
SC.background=FOG.clone();
const SUNDIR=new THREE.Vector3(-.58,.6,.55).normalize();   // from the south-west, mid-afternoon, about 37 degrees up

// A Mayo afternoon of bright spells: Atlantic cumulus over a washed blue sky, a pale haze at the horizon.
const skyMat=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,
  uniforms:{zen:{value:C('#5f8cbf')},mid:{value:C('#9ab7d4')},hor:{value:FOG.clone()},lit:{value:C('#fbf8f1')},shade:{value:C('#8d98a6')},sunD:{value:SUNDIR.clone()}},
  vertexShader:`varying vec3 vD;void main(){vD=normalize(position);vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_Position.z=gl_Position.w*.9999;}`,
  fragmentShader:`varying vec3 vD;uniform vec3 zen,mid,hor,lit,shade,sunD;
  float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<6;i++){s+=a*n(p);p=p*2.07+vec2(1.7,9.2);a*=.5;}return s;}
  void main(){vec3 d=normalize(vD);float y=max(d.y,0.);
    vec3 col=mix(hor,mid,smoothstep(0.,.18,y));col=mix(col,zen,smoothstep(.15,.85,y));
    float s=max(dot(d,sunD),0.);col+=vec3(1.,.93,.8)*(pow(s,6.)*.18+pow(s,90.)*.35);
    // cumulus on a flat cloud deck: rounded tops lit from the sun, greyer flat bases
    vec2 p=d.xz/(y+.06)*1.15;float c=fbm(p+vec2(4.,1.)),c2=fbm(p*2.6+vec2(-3.,5.));
    float cov=smoothstep(.5,.74,c+.12*c2);
    float cs=fbm(p+vec2(4.,1.)+sunD.xz*.22);float lt=clamp(.62+2.4*(c-cs)+.3*(c2-.5)-.9*max(c-.66,0.),0.,1.);
    vec3 cc=mix(shade,lit,smoothstep(.2,.95,lt));cc=mix(cc,lit,pow(s,4.)*.5);
    cov*=smoothstep(.0,.16,y);
    col=mix(col,cc,cov*.94);
    col=mix(hor,col,smoothstep(-.02,.1,d.y));if(d.y<0.)col=hor;
    gl_FragColor=vec4(col,1.);}`});
const sky=new THREE.Mesh(new THREE.SphereGeometry(9000,32,16),skyMat);
sky.frustumCulled=false;sky.renderOrder=-1;
SC.add(sky);
// Reflection map for glass and water: the same sky painted onto a small cube.
const ENV=(()=>{
  const S=128,zen=lin('#5f8cbf'),mid=lin('#9ab7d4'),hor=lin('#c7d1d8'),lite=lin('#f4f2ec'),gnd=lin('#5b604f');
  const hs=(x,y)=>{const h=Math.sin(x*127.1+y*311.7)*43758.5453;return h-Math.floor(h);};
  const vn=(x,y)=>{const i=Math.floor(x),j=Math.floor(y),f=x-i,g=y-j,u=f*f*(3-2*f),v=g*g*(3-2*g);return lerp(lerp(hs(i,j),hs(i+1,j),u),lerp(hs(i,j+1),hs(i+1,j+1),u),v);};
  const faces=[(u,v)=>[1,-v,-u],(u,v)=>[-1,-v,u],(u,v)=>[u,1,v],(u,v)=>[u,-1,-v],(u,v)=>[u,-v,1],(u,v)=>[-u,-v,-1]];
  const imgs=faces.map(f=>{const c=document.createElement('canvas');c.width=c.height=S;const x=c.getContext('2d'),im=x.createImageData(S,S);
    for(let j=0;j<S;j++)for(let i=0;i<S;i++){let d=f(2*(i+.5)/S-1,2*(j+.5)/S-1);const l=Math.hypot(...d);d=d.map(q=>q/l);
      let col;if(d[1]<0)col=hor.map((q,k)=>lerp(q,gnd[k],smooth(0,.25,-d[1])));
      else{const py=d[1]+.06,cl=vn(d[0]/py*1.15+4,d[2]/py*1.15+1)*.65+vn(d[0]/py*3,d[2]/py*3)*.35;
        col=hor.map((q,k)=>lerp(q,mid[k],smooth(0,.18,d[1])));col=col.map((q,k)=>lerp(q,zen[k],smooth(.15,.85,d[1])));
        col=col.map((q,k)=>lerp(q,lite[k],smooth(.5,.72,cl)*smooth(0,.16,d[1])*.9));}
      const o=(j*S+i)*4;for(let k=0;k<3;k++)im.data[o+k]=Math.round(255*Math.pow(clamp(col[k],0,1),1/2.2));im.data[o+3]=255;}
    x.putImageData(im,0,0);return c;});
  const t=new THREE.CubeTexture(imgs);t.encoding=THREE.sRGBEncoding;t.needsUpdate=true;return t;
})();
const hemi=new THREE.HemisphereLight(C('#c4d6ea'),C('#6b6551'),.62);SC.add(hemi);
const sun=new THREE.DirectionalLight(C('#ffeed6'),2.35);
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
    const tw=w/16,th=h/22;
    for(let j=0;j<22;j++){const off=(j%2)*tw/2+(r()-.5)*3;for(let i=-1;i<17;i++){const l=118+r()*22|0,t=r()<.04?14:0;x.fillStyle=`rgb(${l+t},${l+t*.6|0},${l+3})`;x.fillRect(i*tw+off+.8,j*th+.6,tw-1.6,th-.8);
      x.fillStyle='rgba(20,20,22,.32)';x.fillRect(i*tw+off,j*th+th-1.6,tw,1.6);x.fillStyle='rgba(20,20,22,.18)';x.fillRect(i*tw+off,j*th,1,th);}}
    // lichen and weathering
    for(let i=0;i<60;i++){x.fillStyle=`rgba(${150+r()*40|0},${150+r()*30|0},${110+r()*20|0},${.04+r()*.06})`;x.beginPath();x.ellipse(r()*w,r()*h,4+r()*18,3+r()*10,0,0,7);x.fill();}
    speckle(x,w,h,6000,['rgba(255,255,255,.06)','rgba(0,0,0,.07)'],.6,1.4,r);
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
{
  let r=rng(23);
  // Built-up felt on a flat roof, 8 m tile: 1 m rolls with lapped seams, patches, dried ponding marks and moss.
  TEX.felt=canvasTex(512,512,(x,w,h)=>{x.fillStyle='#7c7c7a';x.fillRect(0,0,w,h);const s=w/8;
    for(let i=0;i<8;i++){const l=112+r()*26|0;x.fillStyle=`rgb(${l},${l},${l-3})`;x.fillRect(i*s,0,s,h);
      for(let j=0;j<3;j++){const y0=r()*h;x.fillStyle='rgba(30,30,30,.35)';x.fillRect(i*s,y0,s,2);}
      x.fillStyle='rgba(25,25,25,.45)';x.fillRect(i*s,0,2.5,h);x.fillStyle='rgba(255,255,255,.08)';x.fillRect(i*s+2.5,0,2,h);}
    speckle(x,w,h,26000,['rgba(255,255,255,.07)','rgba(0,0,0,.1)','rgba(160,150,120,.08)'],.8,1.8,r);
    for(let i=0;i<7;i++){const pw=20+r()*60,ph=16+r()*50,l=70+r()*50|0;x.fillStyle=`rgba(${l},${l},${l},.75)`;x.fillRect(r()*w,r()*h,pw,ph);}   // patch repairs
    for(let i=0;i<9;i++){const cx=r()*w,cy=r()*h,rx=18+r()*55,ry=12+r()*40;   // ponding: a pale tide ring around a darker silty centre
      x.strokeStyle='rgba(200,195,180,.28)';x.lineWidth=3;x.beginPath();x.ellipse(cx,cy,rx,ry,r()*3,0,7);x.stroke();
      x.fillStyle='rgba(50,48,40,.22)';x.beginPath();x.ellipse(cx,cy,rx*.75,ry*.75,0,0,7);x.fill();}
    for(let i=0;i<40;i++){x.fillStyle=`rgba(${80+r()*30|0},${100+r()*30|0},${50+r()*20|0},${.12+r()*.2})`;x.beginPath();x.ellipse(r()*w,r()*h,2+r()*9,2+r()*6,0,0,7);x.fill();}
  });
  // Interlocking concrete roof tiles, 4 m tile: 12 tiles across, 12 courses up, laid straight-bond as they are on
  // estate roofs; each tile has a double roll, a thick nose casting a shadow on the course below, moss in the laps.
  TEX.ctile=canvasTex(512,512,(x,w,h)=>{x.fillStyle='#8a8a8a';x.fillRect(0,0,w,h);const tw=w/12,th=h/12;
    for(let j=0;j<12;j++){const y0=j*th;
      for(let i=0;i<12;i++){const x0=i*tw+(r()-.5)*1.2,l=r()*14-7;
        const g=x.createLinearGradient(x0,0,x0+tw,0);
        for(const [t,v] of [[0,.62],[.12,.9],[.25,1.04],[.38,.86],[.5,.7],[.62,.9],[.75,1.04],[.88,.86],[1,.62]]){const c=(138+l)*v|0;g.addColorStop(t,`rgb(${c},${c},${c})`);}
        x.fillStyle=g;x.fillRect(x0,y0,tw+1,th);
        if(r()<.06){x.fillStyle=`rgba(${r()<.5?40:200},${r()<.5?40:200},40,.08)`;x.fillRect(x0,y0,tw,th);}}   // the odd replaced tile
      const sg=x.createLinearGradient(0,y0+th-7,0,y0+th);sg.addColorStop(0,'rgba(0,0,0,0)');sg.addColorStop(1,'rgba(10,10,10,.55)');x.fillStyle=sg;x.fillRect(0,y0+th-7,w,7);   // nose shadow
      x.fillStyle='rgba(255,255,255,.14)';x.fillRect(0,y0,w,1.5);}
    for(let i=0;i<220;i++){const cx=r()*w,cy=Math.floor(r()*12)*th+th-3;x.fillStyle=`rgba(${70+r()*30|0},${92+r()*30|0},${40+r()*20|0},${.25+r()*.35})`;x.beginPath();x.ellipse(cx,cy,2+r()*7,1.5+r()*2.5,0,0,7);x.fill();}   // moss in the laps
    for(let i=0;i<70;i++){x.fillStyle=`rgba(${170+r()*40|0},${170+r()*30|0},${120+r()*30|0},${.05+r()*.08})`;x.beginPath();x.ellipse(r()*w,r()*h,3+r()*14,2+r()*9,0,0,7);x.fill();}   // lichen
    speckle(x,w,h,14000,['rgba(255,255,255,.06)','rgba(0,0,0,.08)'],.6,1.3,r);
  });
  // Trapezoidal steel sheeting, 4 m tile: ribs every 333 mm, end laps every 3 m or so, a little weathering.
  TEX.sheet=canvasTex(512,512,(x,w,h)=>{x.fillStyle='#9a9a9a';x.fillRect(0,0,w,h);const rib=w/12;
    for(let i=0;i<12;i++){const g=x.createLinearGradient(i*rib,0,(i+1)*rib,0);
      g.addColorStop(0,'#7e7e7e');g.addColorStop(.12,'#c9c9c9');g.addColorStop(.22,'#a6a6a6');g.addColorStop(.3,'#8f8f8f');g.addColorStop(.85,'#9c9c9c');g.addColorStop(1,'#7e7e7e');
      x.fillStyle=g;x.fillRect(i*rib,0,rib,h);}
    for(const y of[h*.27,h*.71]){x.fillStyle='rgba(40,40,40,.35)';x.fillRect(0,y,w,2);x.fillStyle='rgba(255,255,255,.12)';x.fillRect(0,y+2,w,2);}
    for(let i=0;i<70;i++){x.fillStyle=`rgba(${110+r()*40|0},${100+r()*30|0},${80+r()*20|0},${.05+r()*.08})`;const cx=r()*w;x.fillRect(cx,r()*h,2+r()*5,20+r()*90);}   // streaks
    speckle(x,w,h,8000,['rgba(255,255,255,.05)','rgba(0,0,0,.06)'],.6,1.4,r);
  });
}
function tiled(t,metres){const c=t.clone();c.needsUpdate=true;c.repeat.set(1/metres,1/metres);return c;}

/* ================= geometry accumulator ================= */
function Acc(extra){this.P=[];this.N=[];this.C=[];this.U=[];this.X={};for(const k in extra||{})this.X[k]={n:extra[k],d:[]};}
Acc.prototype.vert=function(p,n,c,uv,ex){this.P.push(p[0],p[1],p[2]);this.N.push(n[0],n[1],n[2]);this.C.push(c[0],c[1],c[2]);this.U.push(uv?uv[0]:0,uv?uv[1]:0);
  for(const k in this.X){const v=ex&&ex[k];if(v)this.X[k].d.push(...v);else for(let i=0;i<this.X[k].n;i++)this.X[k].d.push(0);}};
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
// The modelled domain: wider to the east, where it takes in Bunree and the Greenhills estate.
const DX0=-900,DX1=1500,DZ0=-1100,DZ1=1100;
const inDom=(x,z,m)=>x>DX0+m&&x<DX1-m&&z>DZ0+m&&z<DZ1-m;
const MS=2,MX0=DX0,MZ0=DZ0,MNX=(DX1-DX0)/MS,MNZ=(DZ1-DZ0)/MS;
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

const GS=4,GX0=DX0,GZ0=DZ0,GNX=(DX1-DX0)/GS+1,GNZ=(DZ1-DZ0)/GS+1;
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
// hard yards belong to the town's streets, shops and works; estate houses stand in lawns
const HARDK=new Set(['retail','industrial','warehouse','commercial','supermarket','school','public','office','hotel','train_station','fire_station','civic','bank']);
const yardU=blur(raster(x=>{x.fillStyle='#fff';for(const b of D.buildings){if(!(b.c||HARDK.has(b.k)||/Street|Square|Quay|Lane|Row|Bridge|Place/.test(b.s||'')))continue;
  for(const p of b.p){x.beginPath();p.g.forEach((q,i)=>i?x.lineTo(q[0],q[1]):x.moveTo(q[0],q[1]));x.closePath();x.fill();}}}),5,2);
const occupied=raster(x=>{x.fillStyle='#fff';
  for(const b of D.buildings)for(const p of b.p){x.beginPath();p.g.forEach((q,i)=>i?x.lineTo(q[0],q[1]):x.moveTo(q[0],q[1]));x.closePath();x.fill();}
  for(const k of['carriage','footpath','footways','parking','pitch','river']){pathRings(x,D[k]);x.fill('evenodd');}
  x.strokeStyle='#fff';x.lineWidth=5;for(const r of D.roads){x.beginPath();r.p.forEach((q,i)=>i?x.lineTo(q[0],q[1]):x.moveTo(q[0],q[1]));x.stroke();}
});

const carMask=raster(x=>{x.fillStyle='#fff';pathRings(x,D.carriage);x.fill('evenodd');});
const streetMask=raster(x=>{x.fillStyle='#fff';for(const k of['carriage','footpath','footways','parking']){pathRings(x,D[k]);x.fill('evenodd');}});

// Countryside: beyond the built-up edge, a patchwork of small fields bounded by hedgerows.
// The lattice is skewed off the compass so boundaries do not run in tidy rows.
const urbanFar=blur(bldMask,12,2);
const parkMask=raster(x=>{x.fillStyle='#fff';for(const k of['green','pitch']){pathRings(x,D[k]);x.fill('evenodd');}});
const openAt=(x,z)=>inDom(x,z,14)&&samp(urbanFar,x,z)<.035&&samp(occupied,x,z)<.15&&samp(riverZone,x,z)<.05&&samp(parkMask,x,z)<.3;
const FIELD={sp:84,n:40,rot:.33};
FIELD.P=[];{const cr=Math.cos(FIELD.rot),sr=Math.sin(FIELD.rot),n=FIELD.n,sp=FIELD.sp;
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    // fields stretch along one axis, as Mayo farms do: long strips back from the road
    const u=(i-n/2)*sp*1.25+(hashi(i,j*3+1)-.5)*sp*.6,v=(j-n/2)*sp*.8+(hashi(i*5+2,j)-.5)*sp*.45;
    FIELD.P.push([u*cr-v*sr,u*sr+v*cr]);}}
FIELD.at=(i,j)=>FIELD.P[j*FIELD.n+i];
const FIELD_COLS=[['#52693a',4],['#4b6236',3],['#5a713f',3],['#6b7a48',1.4],['#5a6345',1.2],['#607842',2],['#77825a',.5]];
const FIELDC=(()=>{const c=document.createElement('canvas');c.width=MNX;c.height=MNZ;const x=c.getContext('2d');
  x.setTransform(1/MS,0,0,1/MS,-MX0/MS,-MZ0/MS);
  for(let j=0;j<FIELD.n-1;j++)for(let i=0;i<FIELD.n-1;i++){const q=[FIELD.at(i,j),FIELD.at(i+1,j),FIELD.at(i+1,j+1),FIELD.at(i,j+1)];
    x.fillStyle=pick(FIELD_COLS,hashi(i*31+7,j*17+3));x.beginPath();q.forEach((p,k)=>k?x.lineTo(p[0],p[1]):x.moveTo(p[0],p[1]));x.closePath();x.fill();}
  const d=x.getImageData(0,0,MNX,MNZ).data,L=new Float32Array(256);for(let i=0;i<256;i++)L[i]=Math.pow(i/255,2.2);
  const o=new Float32Array(MNX*MNZ*3);for(let i=0;i<MNX*MNZ;i++){o[i*3]=L[d[i*4]];o[i*3+1]=L[d[i*4+1]];o[i*3+2]=L[d[i*4+2]];}return o;})();
function fieldCol(x,z){const i=clamp(Math.floor((x-MX0)/MS),0,MNX-1),j=clamp(Math.floor((z-MZ0)/MS),0,MNZ-1),k=(j*MNX+i)*3;return [FIELDC[k],FIELDC[k+1],FIELDC[k+2]];}
function fieldOpen(x,z){if(!inDom(x,z,2))return 0;
  return (1-smooth(.01,.05,samp(urbanFar,x,z)))*(1-samp(parkMask,x,z))*(1-smooth(.05,.35,samp(riverNear,x,z)));}
// Ground ambient occlusion: buildings and walls darken the ground at their feet (1 m raster, blurred).
const AOTEX=(()=>{
  const W=DX1-DX0,H=DZ1-DZ0,c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d');
  x.fillStyle='#000';x.fillRect(0,0,W,H);x.setTransform(1,0,0,1,-MX0,-MZ0);x.fillStyle='#fff';
  for(const b of D.buildings)for(const p of b.p){x.beginPath();p.g.forEach((q,i)=>i?x.lineTo(q[0],q[1]):x.moveTo(q[0],q[1]));x.closePath();x.fill();}
  x.strokeStyle='#bbb';x.lineWidth=.5;for(const w of D.walls){x.beginPath();w.forEach((q,i)=>i?x.lineTo(q[0],q[1]):x.moveTo(q[0],q[1]));x.stroke();}
  const c2=document.createElement('canvas');c2.width=W;c2.height=H;const y=c2.getContext('2d');y.filter='blur(2.2px)';y.drawImage(c,0,0);
  const t=new THREE.CanvasTexture(c2);t.flipY=false;t.minFilter=THREE.LinearFilter;t.generateMipmaps=false;return t;
})();
// g: how much natural mottling to lay over the surface (grass: worn and lush patches, dry tufts; tarmac: repairs and stains)
function withAO(m,k,g=0){
  m.onBeforeCompile=sh=>{sh.uniforms.aoTex={value:AOTEX};sh.uniforms.aoK={value:k};sh.uniforms.gV={value:g};
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vAOuv;').replace('#include <begin_vertex>','#include <begin_vertex>\nvAOuv=((modelMatrix*vec4(transformed,1.)).xz-vec2('+DX0+'.,'+DZ0+'.))/vec2('+(DX1-DX0)+'.,'+(DZ1-DZ0)+'.);');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
varying vec2 vAOuv;uniform sampler2D aoTex;uniform float aoK,gV;
float gh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float gn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(gh(i),gh(i+vec2(1,0)),f.x),mix(gh(i+vec2(0,1)),gh(i+vec2(1,1)),f.x),f.y);}`)
      .replace('#include <color_fragment>',`#include <color_fragment>
diffuseColor.rgb*=1.-aoK*texture2D(aoTex,vAOuv).r;
if(gV>0.){vec2 w=vAOuv*vec2(${DX1-DX0}.,${DZ1-DZ0}.);float a=gn(w*.028),b=gn(w*.1+7.3),c=gn(w*.42-3.1),d=gn(w*1.7);
  float m=a*.5+b*.3+c*.2;
  diffuseColor.rgb*=mix(1.,.8+.4*m+.08*(d-.5),gV);
  diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.14,1.06,.74),gV*smoothstep(.62,.82,b)*.55);
  diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.8,.9,.78),gV*smoothstep(.6,.85,a)*.4);}`);};
  return m;
}

let TERRAIN_MAT;
const grassA=lin('#6b7a4c'),grassB=lin('#5d6d43'),grassC=lin('#77835a'),mud=lin('#6a6150'),yard=lin('#8e8a7f');
function groundCol(x,z,h){
  const v=hashi(Math.floor(x/4)*7+3,Math.floor(z/4)*13+5),f=Math.sin(x*.013+Math.sin(z*.011)*2)*.5+.5;
  let c=v<.33?grassA:v<.66?grassB:grassC;c=c.map((q,m)=>lerp(q,(f>.5?grassC:grassB)[m],.35));
  const fo=fieldOpen(x,z);
  if(fo>0){const fc=fieldCol(x,z),nn=.86+.22*hashi(Math.floor(x/6)*3+1,Math.floor(z/6)*5+2)+.1*Math.sin(x*.05+z*.031);c=c.map((q,m)=>lerp(q,fc[m]*nn,fo*.7));}
  const ur=smooth(.1,.38,samp(yardU,x,z));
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
  TERRAIN_MAT=withAO(new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,map:tiled(TEX.grass,9)}),.5,1);
  const m=new THREE.Mesh(g,TERRAIN_MAT);
  m.receiveShadow=true;SC.add(m);
  // the bank strip: exact on the river edge, coloured like the neighbouring ground
  const bank=drape(D.bank,0,[1,1,1],4);
  for(let i=0;i<bank.P.length;i+=3){const x=bank.P[i],z=bank.P[i+2];const c=groundCol(x,z,bank.P[i+1]);bank.C[i]=c[0];bank.C[i+1]=c[1];bank.C[i+2]=c[2];}
  const bm=new THREE.Mesh(bank.geom(),withAO(new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,map:tiled(TEX.grass,9),polygonOffset:true,polygonOffsetFactor:-.5,polygonOffsetUnits:-1}),.5,1));
  bm.receiveShadow=true;SC.add(bm);
  // Outer countryside ring beyond the data, fading into the haze.
  const og=new THREE.PlaneGeometry(14000,14000,140,140);og.rotateX(-Math.PI/2);
  const op=og.attributes.position;for(let i=0;i<op.count;i++){const x=op.getX(i),z=op.getZ(i);
    const ex=Math.max(DX0-x,x-DX1,DZ0-z,z-DZ1);op.setY(i,ex<-1?-30:demH(x,z)-.6-Math.min(8,ex*.0066));}
  og.computeVertexNormals();
  // the same patchwork, painted: fields, hedge lines and their trees, repeating every 1.6 km
  const FT=canvasTex(1024,1024,(x,w,h)=>{const r=rng(55),n=18,sp=w/n,P=[];
    for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){const e=i===0||i===n||j===0||j===n;P.push([i*sp+(e?0:(r()-.5)*sp*.6),j*sp+(e?0:(r()-.5)*sp*.6)]);}
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){const q=[P[j*(n+1)+i],P[j*(n+1)+i+1],P[(j+1)*(n+1)+i+1],P[(j+1)*(n+1)+i]];
      x.fillStyle=pick(FIELD_COLS,r());x.beginPath();q.forEach((p,k)=>k?x.lineTo(p[0],p[1]):x.moveTo(p[0],p[1]));x.closePath();x.fill();
      x.strokeStyle='#2f4024';x.lineWidth=2.2;if(r()>.15){x.beginPath();x.moveTo(...q[0]);x.lineTo(...q[1]);x.stroke();}if(r()>.12){x.beginPath();x.moveTo(...q[0]);x.lineTo(...q[3]);x.stroke();}
      for(let k=0;k<3;k++){if(r()<.5)continue;const a=q[r()<.5?0:3],b=q[r()<.5?1:0],t=r();x.fillStyle='#2a3a20';x.beginPath();x.arc(lerp(a[0],b[0],t),lerp(a[1],b[1],t),2.5+r()*2.5,0,7);x.fill();}}});
  FT.repeat.set(14000/1600,14000/1600);
  const om=new THREE.Mesh(og,new THREE.MeshStandardMaterial({color:C('#ffffff'),roughness:1,map:FT}));om.receiveShadow=true;SC.add(om);
}

// Hedgerows: lumpy whitethorn-and-bramble banks on every field boundary and along country roads,
// broken by gateways, with ash and sycamore standing up out of them.
const HEDGE_TREES=[];
{
  const HT=canvasTex(256,256,(x,w,h)=>{x.fillStyle='#26341e';x.fillRect(0,0,w,h);const r=rng(901);
    for(let i=0;i<2600;i++){const px=r()*w,py=r()*h,l=r();x.fillStyle=l<.25?`rgba(18,26,14,.9)`:`rgb(${40+l*48|0},${58+l*55|0},${26+l*28|0})`;
      x.save();x.translate(px,py);x.rotate(r()*6.283);x.beginPath();x.ellipse(0,0,2+r()*3.5,1.2+r()*1.6,0,0,7);x.fill();x.restore();}
    for(let i=0;i<60;i++){x.fillStyle=r()<.5?'rgba(235,232,220,.85)':'rgba(120,40,60,.6)';x.beginPath();x.arc(r()*w,r()*h,1.1,0,7);x.fill();}});
  const A=new Acc(),GA=new Acc(),r=rng(4242);let nRun=0,nGate=0;
  const PRO=[[-1,0],[-1.08,.42],[-.8,.86],[-.3,1],[.3,1],[.8,.86],[1.08,.42],[1,0]];
  const PN=[[-1,.05],[-.95,.3],[-.6,.8],[-.15,1],[.15,1],[.6,.8],[.95,.3],[1,.05]];
  const nz=(s,k)=>Math.sin(s*.19+k)*.5+Math.sin(s*.53+k*2.1)*.3+Math.sin(s*1.31+k*.7)*.2;
  const gateC=lin('#8f9396'),postC=lin('#6b6458');
  function run(pts,seed){
    if(pts.length<3)return;nRun++;
    let s=0;const ring=[];
    for(let i=0;i<pts.length;i++){const p=pts[i],q=pts[Math.min(i+1,pts.length-1)],o=pts[Math.max(i-1,0)];
      let tx=q[0]-o[0],tz=q[1]-o[1];const tl=Math.hypot(tx,tz)||1;tx/=tl;tz/=tl;
      if(i)s+=Math.hypot(p[0]-pts[i-1][0],p[1]-pts[i-1][1]);
      const h=2.1+.8*nz(s,seed)+.3*hashi(seed,i),hw=1.15+.35*nz(s*.7,seed+3),g=landH(p[0],p[1])-.15;
      const lit=.8+.35*hashi(seed*7,i);
      ring.push(PRO.map(([o,y],k)=>{const j=(y>.3?1:0)*(hashi(seed*31+i,k)-.5)*.5;return {p:[p[0]-tz*o*(hw+j),g+y*h+(y>.9?j*.8:0),p[1]+tx*o*(hw+j)],n:[-tz*PN[k][0],PN[k][1],tx*PN[k][0]],u:[s/2.2,(k<4?k:7-k)*h*.3+(k>3?1.3:0)],c:[lit*(y>.9?1.05:.9),lit*(y>.9?1.05:.9),lit*.9]};}));
      if(r()<.085){const k=r()<.08?1:r()<.22?2:0;HEDGE_TREES.push([p[0]+(r()-.5)*.8,p[1]+(r()-.5)*.8,k===2?3.2+r()*1.8:6+r()*8,k]);}}
    for(let i=0;i<ring.length-1;i++)for(let k=0;k<PRO.length-1;k++){const a=ring[i][k],b=ring[i+1][k],c=ring[i+1][k+1],d=ring[i][k+1];
      for(const v of[a,b,c,a,c,d])A.vert(v.p,v.n,v.c,v.u);}
    // close the ends
    for(const [e,dir] of[[ring[0],-1],[ring[ring.length-1],1]]){const m=e[3].p.map((q,j)=>(q+e[4].p[j])/2);m[1]=e[0].p[1];
      for(let k=0;k<PRO.length-1;k++){A.vert(m,[0,1,0],e[k].c,[0,0]);A.vert(e[dir>0?k:k+1].p,[0,1,0],e[k].c,[1,0]);A.vert(e[dir>0?k+1:k].p,[0,1,0],e[k].c,[1,1]);}}
  }
  // a galvanised five-bar gate across a gap, hung on concrete posts
  function gate(p,t){nGate++;const g=landH(p[0],p[1]);const n=[-t[1],t[0]];
    for(const sgn of[-1,1])GA.box(p[0]+t[0]*sgn*1.95,g+.65,p[1]+t[1]*sgn*1.95,.22,1.5,.22,postC,t);
    for(let b=0;b<5;b++)GA.box(p[0],g+.25+b*.24,p[1],3.6,.045,.045,gateC,t);
    GA.box(p[0]-t[0]*1.75,g+.75,p[1]-t[1]*1.75,.05,1.1,.05,gateC,t);
  }
  function lay(pts,seed){
    // walk the line; keep the open stretches, leave a gateway now and then
    let cur=[],gapAt=pts.length>14&&r()<.55?6+Math.floor(r()*(pts.length-12)):-99;
    for(let i=0;i<pts.length;i++){const p=pts[i];
      if(i===gapAt||i===gapAt+1){if(i===gapAt&&openAt(p[0],p[1])&&cur.length){const q=pts[i+1]||p,t0=[q[0]-p[0],q[1]-p[1]],tl=Math.hypot(...t0)||1;gate([(p[0]+q[0])/2,(p[1]+q[1])/2],[t0[0]/tl,t0[1]/tl]);}
        run(cur,seed+i);cur=[];continue;}
      if(openAt(p[0],p[1]))cur.push(p);else{run(cur,seed+i);cur=[];}}
    run(cur,seed+999);
  }
  const STEP=2.4;
  function edge(a,b,seed){const L=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(2,Math.ceil(L/STEP)),t=[(b[0]-a[0])/L,(b[1]-a[1])/L];const pts=[];
    for(let k=0;k<=n;k++){const s=k/n,w=Math.sin(s*Math.PI)*(Math.sin(s*7+seed)*1.4+Math.sin(s*17.3+seed*.3)*.5);pts.push([lerp(a[0],b[0],s)-t[1]*w,lerp(a[1],b[1],s)+t[0]*w]);}
    lay(pts,seed);}
  const n=FIELD.n;
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    if(i<n-1&&hashi(i*13+1,j*7+2)>.16)edge(FIELD.at(i,j),FIELD.at(i+1,j),i*97+j*31);
    if(j<n-1&&hashi(i*11+5,j*19+3)>.12)edge(FIELD.at(i,j),FIELD.at(i,j+1),i*53+j*71+7);}
  // country roads run between hedges, set back past the verge
  for(const rd of D.roads){if(rd.b||!['trunk','primary','secondary','tertiary','unclassified','residential','service','track'].includes(rd.k))continue;
    const off=(rd.w||5)/2+2.2;
    for(const sd of[-1,1]){const pts=[];
      for(let i=0;i<rd.p.length-1;i++){const a=rd.p[i],b=rd.p[i+1],L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L<.1)continue;const t=[(b[0]-a[0])/L,(b[1]-a[1])/L];
        for(let s=0;s<L;s+=STEP)pts.push([a[0]+t[0]*s-t[1]*off*sd,a[1]+t[1]*s+t[0]*off*sd]);}
      if(pts.length>3)lay(pts,(rd.id|0)%9973+(sd>0?5:0));}}
  const hm=addMesh(A,new THREE.MeshStandardMaterial({vertexColors:true,map:tiled(HT,1),roughness:1}),true,true);
  addMesh(GA,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.6,metalness:.4,envMap:ENV,envMapIntensity:.5}),true,true);
  window.__COUNTS=Object.assign(window.__COUNTS||{},{hedgeRuns:nRun,hedgeTris:A.P.length/9|0,gates:nGate,hedgeTrees:HEDGE_TREES.length});
}

function surfMat(tex,metres,color,rough,po,g){const m=new THREE.MeshStandardMaterial({vertexColors:true,map:tiled(tex,metres),color:color||0xffffff,roughness:rough==null?.95:rough,
  polygonOffset:true,polygonOffsetFactor:-po,polygonOffsetUnits:-po*2});return withAO(m,.45,g||0);}
const WHITE=[1,1,1];
addMesh(drape(D.green,.04,lin('#7a8c53')),surfMat(TEX.grass,7,0xffffff,1,1,.8),false,true);
addMesh(drape(D.pitch,.05,lin('#6f8a4b')),surfMat(TEX.grass,5,0xffffff,1,1,.45),false,true);
addMesh(drape(D.parking,.06,lin('#8f8d88')),surfMat(TEX.tarmac,5,0xffffff,.95,2,.35),false,true);
addMesh(drape(D.carriage,.08,lin('#7d7e7e')),surfMat(TEX.tarmac,6,0xffffff,.92,3,.25),false,true);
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
// On-street parking in the town centre: marked pay bays 5.6 m long on one kerb (both where the street is wide),
// clear of junctions; double yellow lines everywhere else. The parked cars below fill the same bays.
let PARKING=null;
{
  const acc=new Acc();const white=lin('#e9e7df'),yellow=lin('#d9a93a'),grate=lin('#2b2c2c'),cover=lin('#4a4a48');
  const J=D.junctions;const jgrid={};for(const j of J){const key=Math.floor(j[0]/20)+','+Math.floor(j[1]/20);(jgrid[key]=jgrid[key]||[]).push(j);}
  const nearJ=(x,z,r)=>{const gx=Math.floor(x/20),gz=Math.floor(z/20);for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){const l=jgrid[(gx+a)+','+(gz+b)];if(l)for(const j of l)if(Math.hypot(j[0]-x,j[1]-z)<r)return true;}return false;};
  const CENTRE=new Set(['Pearse Street','Tone Street','Garden Street','Bridge Street','Bury Street','Lord Edward Street','Arran Street','Knox Street','Teeling Street','Abbey Street','Emmet Street','Hill Street',"O'Rahilly Street",'Dillon Terrace','Cathedral Road','Casement Street','Barrett Street','Market Square','Francis Street','King Street','Walsh Street','Kevin Barry Street','Bachelors Walk','Clare Street','Ridgepool Road','Lord Edward St']);
  const plen=new Map();
  PARKING={side:r=>!CENTRE.has(r.n)||r.b||r.k==='residential'?0:r.w>=7.2?2:(hashi(r.id|0,7)<.5?1:-1),
    has:(r,sd)=>{const s=PARKING.side(r);return s===2||s===sd;},
    len:r=>{if(!plen.has(r)){let t=0;for(let i=0;i<r.p.length-1;i++)t+=Math.hypot(r.p[i+1][0]-r.p[i][0],r.p[i+1][1]-r.p[i][1]);plen.set(r,t);}return plen.get(r);},
    nb:r=>Math.max(0,Math.floor((PARKING.len(r)-6)/5.6)),
    // the point and direction at distance t along the road
    at:(r,t)=>{for(let i=0;i<r.p.length-1;i++){const a=r.p[i],b=r.p[i+1],L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(t<=L||i===r.p.length-2){const f=L>0?clamp(t/L,0,1):0;return [lerp(a[0],b[0],f),lerp(a[1],b[1],f),(b[0]-a[0])/(L||1),(b[1]-a[1])/(L||1)];}t-=L;}},
    // bay k: usable if clear of junctions
    ok:(r,k)=>{const p=PARKING.at(r,3+(k+.5)*5.6);return !nearJ(p[0],p[1],r.w+7);},
    bayAt:(r,t)=>{const k=Math.floor((t-3)/5.6);return t>=3&&k<PARKING.nb(r)&&PARKING.ok(r,k)?k:-1;}};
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
        if(nearJ(mid[0],mid[1],r.w*.9+3)||!inDom(mid[0],mid[1],10)||inRiver(mid[0],mid[1]))continue;
        if(!r.o&&r.w>=5.6&&r.k!=='residential'&&(along%9)<3&&!r.b)strip(p0,p1,0,.1,white,.11);
        if(centre&&!r.b){for(const sd of[-1,1]){
          const k=PARKING.has(r,sd)?PARKING.bayAt(r,along+.75):-1;
          if(k>=0){strip(p0,p1,sd*(r.w/2-2.05),.1,white,.11);   // bay edge line, a tick across each bay end
            for(const e of[3+k*5.6,3+(k+1)*5.6])if(along<=e&&e<along+1.5){const f=(s+e-along)/L,q0=[lerp(a[0],b[0],f),lerp(a[1],b[1],f)],q1=[lerp(a[0],b[0],f+.1/L),lerp(a[1],b[1],f+.1/L)];
              for(let o=.3;o<2.05;o+=.35)strip(q0,q1,sd*(r.w/2-o),.35,white,.111);}}
          else{strip(p0,p1,sd*(r.w/2-.25),.08,yellow,.11);strip(p0,p1,sd*(r.w/2-.42),.08,yellow,.11);}}}
        const sl=Math.floor(along/1.5);
        if(!r.b&&sl%16===5){const sd=sl%32<16?1:-1;strip(p0,[lerp(p0[0],p1[0],.32),lerp(p0[1],p1[1],.32)],sd*(r.w/2-.24),.42,grate,.115);}
        if(!r.b&&sl%41===20){strip(p0,[lerp(p0[0],p1[0],.45),lerp(p0[1],p1[1],.45)],(hashi(sl,r.p.length)-.5)*r.w*.4,.68,cover,.112);}
      }
      acc0+=L;}
  }
  addMesh(acc,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.7,polygonOffset:true,polygonOffsetFactor:-5,polygonOffsetUnits:-10}),false,true);
}

/* ================= river, weir, streams ================= */
let waterMat;const FOAM_T={value:0};
{
  const acc=new Acc();
  const wc=lin('#2c2c25'),foam=lin('#c9cbc4');
  for(const pg of D.river)for(const t of triangulate(pg)){
    const cx=(t[0][0]+t[1][0]+t[2][0])/3,cz=(t[0][1]+t[1][1]+t[2][1])/3;
    let dw=1e9;for(const p of WEIR)dw=Math.min(dw,Math.hypot(p[0]-cx,p[1]-cz));
    const out=[];subdivide(t,dw<120?2.5:30,out);
    for(const s of out){const mx=(s[0][0]+s[1][0]+s[2][0])/3,mz=(s[0][1]+s[1][1]+s[2][1])/3;
      if(!inDom(mx,mz,0))continue;
      const v=s.map(p=>[p[0],wl(p[0],p[1]),p[1]]);
      let fd=1e9;for(let i=0;i<WEIR.length-1;i++){const a=WEIR[i],b=WEIR[i+1],dx=b[0]-a[0],dz=b[1]-a[1];const tt=clamp(((mx-a[0])*dx+(mz-a[1])*dz)/(dx*dx+dz*dz),0,1);fd=Math.min(fd,Math.hypot(a[0]+dx*tt-mx,a[1]+dz*tt-mz));}
      const f=0;
      const c=wc.map((q,m)=>lerp(q,foam[m],f));
      acc.tri(v[0],v[1],v[2],[0,1,0],c,[s[0][0],s[0][1]],[s[1][0],s[1][1]],[s[2][0],s[2][1]]);}
  }
  const nrm=tiled(TEX.ripple,26);
  waterMat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.16,metalness:0,normalMap:nrm,normalScale:new THREE.Vector2(.1,.1),envMap:ENV,envMapIntensity:.7});
  const m=addMesh(acc,waterMat,false,true);
  // the salmon weir: a dressed limestone crest with a long sloping apron, white water pouring over it
  const w=new Acc(),fo=new Acc();const crestC=lin('#a3a096'),wetC=lin('#6e6c64'),faceC=lin('#85837a');
  for(let i=0;i<WEIR.length-1;i++){const a=WEIR[i],b=WEIR[i+1],L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L<.5)continue;
    const d=[(b[0]-a[0])/L,(b[1]-a[1])/L];let n=[-d[1],d[0]];const mx=(a[0]+b[0])/2,mz=(a[1]+b[1])/2;
    if(upstream(mx+n[0]*3,mz+n[1]*3)){n=[-n[0],-n[1]];}   // n points downstream
    const P=(s,o,y)=>[a[0]+d[0]*s+n[0]*o,y,a[1]+d[1]*s+n[1]*o];const s0=-.7,s1=L+.7;
    const top=WL_UP+.05,toe=WL_DOWN-.3,bed=WL_UP-2.6,run=4.6;
    w.quad(P(s0,-.7,top),P(s1,-.7,top),P(s1,0,top),P(s0,0,top),[0,1,0],crestC,[s0,-.7],[s1,-.7],[s1,0],[s0,0]);
    const sl=[n[0]*(top-toe),run,n[1]*(top-toe)],sll=Math.hypot(...sl);
    w.quad(P(s0,0,top),P(s1,0,top),P(s1,run,toe),P(s0,run,toe),sl.map(q=>q/sll),wetC,[s0,0],[s1,0],[s1,run],[s0,run]);
    w.quad(P(s0,-.7,bed),P(s1,-.7,bed),P(s1,-.7,top),P(s0,-.7,top),[-n[0],0,-n[1]],faceC,[s0,bed],[s1,bed],[s1,top],[s0,top]);
    // foam ribbon: over the apron and out across the tailwater
    const K=10;for(let k=0;k<K;k++){const o0=-.25+k/K*10,o1=-.25+(k+1)/K*10;
      const y=o=>o<=0?top+.03:o<run?lerp(top,toe,o/run)+.06:WL_DOWN+.03;
      fo.quad(P(s0,o0,y(o0)),P(s1,o0,y(o0)),P(s1,o1,y(o1)),P(s0,o1,y(o1)),[0,1,0],WHITE,[s0/5,k/K],[s1/5,k/K],[s1/5,(k+1)/K],[s0/5,(k+1)/K]);}
  }
  addMesh(w,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.7,map:tiled(TEX.stone,2.2)}),true,true);
  const foamTex=canvasTex(256,256,(x,cw,ch)=>{x.clearRect(0,0,cw,ch);const r=rng(55);
    for(let i=0;i<900;i++){const px=r()*cw,py=r()*ch,len=8+r()*60;x.strokeStyle=`rgba(255,255,255,${.25+r()*.5})`;x.lineWidth=1+r()*3;x.beginPath();x.moveTo(px,py);x.lineTo(px+(r()-.5)*4,py+len);x.stroke();}
    for(let i=0;i<1400;i++){x.fillStyle=`rgba(255,255,255,${.3+r()*.6})`;x.beginPath();x.arc(r()*cw,r()*ch,.8+r()*2.4,0,7);x.fill();}});
  const foamM=new THREE.MeshStandardMaterial({map:foamTex,transparent:true,depthWrite:false,roughness:.55,color:C('#f2f3ef'),polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4});
  foamM.onBeforeCompile=sh=>{sh.uniforms.uT=FOAM_T;sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform float uT;')
    .replace('#include <map_fragment>',`vec4 tA=mapTexelToLinear(texture2D(map,vec2(vUv.x,vUv.y*2.-uT))),tB=mapTexelToLinear(texture2D(map,vec2(vUv.x*1.7+.3,vUv.y*1.3-uT*.7)));
      float fade=smoothstep(0.,.05,vUv.y)*(1.-smoothstep(.3,1.,vUv.y));vec4 tc=max(tA,tB);diffuseColor.rgb*=tc.rgb;diffuseColor.a*=clamp(tc.a*1.4,0.,1.)*fade;`);};
  addMesh(fo,foamM,false,true);
  // small streams and drains as narrow channels at ground level
  const st=new Acc();
  for(const s of D.streams){for(let i=0;i<s.length-1;i++){const a=s[i],b=s[i+1],L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L<.1)continue;const nx=-(b[1]-a[1])/L*1.2,nz=(b[0]-a[0])/L*1.2;
    const v=(p,sx)=>[p[0]+nx*sx,landH(p[0],p[1])-.25,p[1]+nz*sx];st.quad(v(a,-1),v(b,-1),v(b,1),v(a,1),[0,1,0],wc,[a[0],a[1]],[b[0],b[1]],[b[0],b[1]],[a[0],a[1]]);}}
  addMesh(st,waterMat,false,true);
}

/* ================= quay walls ================= */
{
  // Coursed limestone walls where the river edge meets streets and buildings.
  const acc=new Acc(),nb=new Acc(),REEDS=[];const sc=lin('#9b978c'),cope=lin('#b9b5aa');
  for(const pg of D.river)for(const ring of pg){const r=ringPts(ring);
    // split the edge into ~3 m pieces, classify each as quay or natural bank, then close short gaps
    const seg=[];
    for(let i=0;i<r.length;i++){const a=r[i],b=r[(i+1)%r.length],L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L<.2)continue;
      const steps=Math.ceil(L/3);
      for(let s=0;s<steps;s++){const t0=s/steps,t1=(s+1)/steps,p0=[lerp(a[0],b[0],t0),lerp(a[1],b[1],t0)],p1=[lerp(a[0],b[0],t1),lerp(a[1],b[1],t1)];
        const mx=(p0[0]+p1[0])/2,mz=(p0[1]+p1[1])/2;
        // look a few metres inland: streets, yards and buildings there mean a built quay
        let ix=(p1[1]-p0[1])/(L/steps),iz=-(p1[0]-p0[0])/(L/steps);if(inRiver(mx+ix*1.5,mz+iz*1.5)){ix=-ix;iz=-iz;}
        const lx=mx+ix*3.5,lz=mz+iz*3.5;
        seg.push({p0,p1,mx,mz,len:L/steps,q:samp(urban,lx,lz)>=.14||samp(occupied,lx,lz)>=.5||samp(bldMask,mx+ix*8,mz+iz*8)>.3||!!bridgeH(mx,mz)});}}
    const q0=seg.map(x=>x.q);
    for(let i=0;i<seg.length;i++){let k=false;for(let d=-10;d<=10&&!k;d++)k=q0[(i+d+seg.length)%seg.length];
      // a piece is quay if quay pieces lie on both sides within 30 m
      let lft=false,rgt=false;for(let d=1;d<=10;d++){lft=lft||q0[(i-d+seg.length)%seg.length];rgt=rgt||q0[(i+d)%seg.length];}
      seg[i].q=q0[i]||(lft&&rgt);}
    for(const {p0,p1,mx,mz,len,q} of seg){{
        if(!inDom(mx,mz,5))continue;
        const L=len,steps=1;
        const n=[(p1[1]-p0[1])/len,0,-(p1[0]-p0[0])/len];
        // make n point away from the water
        const tx=mx+n[0]*1.5,tz=mz+n[2]*1.5;if(inRiver(tx,tz)){n[0]=-n[0];n[2]=-n[2];}
        if(!q){  // natural bank: earth slope into the water
          const w=wl(mx,mz),h0=landH(p0[0],p0[1]),h1=landH(p1[0],p1[1]),b0=[p0[0]-n[0]*3.5,p0[1]-n[2]*3.5],b1=[p1[0]-n[0]*3.5,p1[1]-n[2]*3.5];
          const sl=[-n[0]*.5,1,-n[2]*.5];nb.quad([p0[0],h0,p0[1]],[p1[0],h1,p1[1]],[b1[0],w-.8,b1[1]],[b0[0],w-.8,b0[1]],sl,lin('#5f5a47'),[p0[0],p0[1]],[p1[0],p1[1]],[b1[0],b1[1]],[b0[0],b0[1]]);
          // reed beds at the water's edge
          const hm=(h0+h1)/2,ow=3.5*clamp((hm-w)/(hm-w+.8),0,1);
          for(let t=.2;t<1;t+=.35){if(hashi(mx*7|0,mz*7+t*9|0)<.35)continue;const o=ow-.2-hashi(mx*3+t*5|0,mz*3|0)*1.3;
            const x=lerp(p0[0],p1[0],t)-n[0]*o,z=lerp(p0[1],p1[1],t)-n[2]*o;REEDS.push([x,z,lerp(hm,w-.8,o/3.5)]);}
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
  // a reed clump: leaning blades, green at the foot and straw-coloured at the tips
  const rc=new Acc(),rr=rng(19),g0=lin('#4f6036'),g1=lin('#b4a874');
  for(let i=0;i<16;i++){const a=rr()*6.283,d=rr()*.35,h=1.0+rr()*.9,lx=Math.cos(a)*(.15+rr()*.35),lz=Math.sin(a)*(.15+rr()*.35),bx=Math.cos(a)*d,bz=Math.sin(a)*d,wd=.025+rr()*.02;
    const p=[bx-Math.sin(a)*wd,0,bz+Math.cos(a)*wd],q=[bx+Math.sin(a)*wd,0,bz-Math.cos(a)*wd],t=[bx+lx,h,bz+lz];const m=(t[1])/h;
    rc.vert(p,[Math.cos(a),.4,Math.sin(a)],g0);rc.vert(q,[Math.cos(a),.4,Math.sin(a)],g0);rc.vert(t,[Math.cos(a),.4,Math.sin(a)],g1);}
  const rm=new THREE.InstancedMesh(rc.geom(),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.9,side:THREE.DoubleSide}),Math.max(1,REEDS.length));
  const dm=new THREE.Object3D();REEDS.forEach(([x,z,y],i)=>{dm.position.set(x,y-.1,z);dm.rotation.set(0,hashi(i,3)*6.3,0);const s=.8+hashi(i,4)*.5;dm.scale.set(s,s,s);dm.updateMatrix();rm.setMatrixAt(i,dm.matrix);});
  rm.count=REEDS.length;rm.castShadow=true;rm.receiveShadow=true;SC.add(rm);
  window.__COUNTS=Object.assign(window.__COUNTS||{},{reeds:REEDS.length});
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
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 aW;attribute vec4 aI;attribute vec4 aX;varying vec4 vW;varying vec4 vI;varying vec4 vX;varying vec3 vWP;varying vec3 vNw;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvW=aW;vI=aI;vX=aX;vNw=normal;vWP=(modelMatrix*vec4(position,1.)).xyz;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
varying vec4 vW;varying vec4 vI;varying vec4 vX;varying vec3 vWP;varying vec3 vNw;
float fh1(float n){return fract(sin(n*12.9898)*43758.5453);}
float fh2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float fvn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(fh2(i),fh2(i+vec2(1.,0.)),f.x),mix(fh2(i+vec2(0.,1.)),fh2(i+vec2(1.,1.)),f.x),f.y);}
float aas(float e,float x){float w=clamp(fwidth(x)*.75,1e-4,.15);return smoothstep(e-w,e+w,x);}
float rectf(vec2 p,vec2 a,vec2 b){return aas(a.x,p.x)*(1.-aas(b.x,p.x))*aas(a.y,p.y)*(1.-aas(b.y,p.y));}
vec3 doorCol(float h){if(h<.2)return vec3(.42,.05,.04);if(h<.34)return vec3(.04,.09,.22);if(h<.48)return vec3(.04,.15,.08);if(h<.6)return vec3(.025,.025,.03);
  if(h<.7)return vec3(.6,.42,.06);if(h<.82)return vec3(.78,.78,.75);return vec3(.22,.11,.05);}
vec3 fasciaCol(float i){if(i<.5)return vec3(.16,.025,.025);if(i<1.5)return vec3(.015,.035,.1);if(i<2.5)return vec3(.015,.08,.04);if(i<3.5)return vec3(.015,.015,.018);
  if(i<4.5)return vec3(.5,.34,.05);if(i<5.5)return vec3(.72,.7,.62);if(i<6.5)return vec3(.09,.16,.21);return vec3(.3,.05,.08);}
`).replace('#include <color_fragment>',`#include <color_fragment>
float fGl=0.;
{
  vec3 fc=diffuseColor.rgb;
  float u=vW.x,v=vW.y,L=floor(vW.z*100.+.5)/100.,H=floor(vW.w*100.+.5)/100.,st=floor(vI.x+.5),ty=floor(vI.y+.5),sd=floor(vI.z*100.+.5)/100.,dsh=step(63.5,vI.w),wv=floor(vI.w+.5)-64.*dsh,ws=mod(wv,4.),fi=floor(wv/4.+.01);
  vec3 Vw=normalize(cameraPosition-vWP),Nw=normalize(vNw),Tw=vec3(-Nw.z,0.,Nw.x)*vX.x;
  float vz=max(dot(Vw,Nw),.16);vec2 par=vec2(dot(Vw,Tw),Vw.y)/vz;   // lateral shift per metre of depth
  float n1=fvn(vec2(u*.45+sd*41.,v*.45)),n2=fvn(vec2(u,v)*6.+sd*17.);
  fc*=.9+.15*n1+.05*n2;
  // pebble-dash: a coat of small stones thrown into the render, catching the light grain by grain
  if(dsh>.5){vec2 gp=vec2(u,v)*48.;float gw=fwidth(gp.x)+fwidth(gp.y),gk=1.-smoothstep(.5,1.4,gw);
    vec2 gc=floor(gp),gf=fract(gp)-.5;float g1=fh2(gc+sd),g2=fh2(gc*1.7+3.1);
    float peb=1.-smoothstep(.18,.42,length(gf-vec2(g2-.5,g1-.5)*.25));
    fc*=mix(.97,1.+(g1-.5)*.34-.1+peb*(.16+.1*(g2-.5)),gk);
    fc*=mix(1.,.8,step(.94,g2)*gk);}
  float strk=fvn(vec2(u*2.7+sd*9.,v*.12));
  fc*=1.-.1*smoothstep(.55,.9,strk)*smoothstep(H*.25,H,v);
  fc*=mix(.74,1.,smoothstep(0.,1.1,v));
  // splash zone: algae and road dirt in the first half metre, patchy
  fc=mix(fc,vec3(.3,.33,.25)*dot(fc,vec3(.33)),.32*(1.-smoothstep(.05,.7,v))*smoothstep(.3,.75,fvn(vec2(u*1.3+sd*3.,v*2.))));
  // run-off from the eaves and the parapet coping
  fc*=1.-.13*smoothstep(.5,.95,fvn(vec2(u*4.1+sd*13.,v*.09)))*smoothstep(H*.55,H,v);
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
    float qn=vX.z;
    if(ty>1.5&&qn>.72){float blk=floor(v/.3);float qw=mod(blk,2.)<1.?.46:.28;
      float qm=max(1.-aas(qw,u),aas(L-qw,u))*(1.-aas(H-.25,v))*aas(.45,v);
      fc=mix(fc,qn>.86?vec3(.55,.53,.48):vec3(.2,.2,.19),qm*.92);}
    if(ty>2.5&&s<.5){
      vec3 fasc=fasciaCol(fi);float m=.3;
      float sfm=rectf(vec2(u,v),vec2(m,0.),vec2(L-m,gfl-.05));
      float pil=max(1.-aas(m+.38,u),aas(L-m-.38,u));
      vec3 pilc=mod(fi+ws,2.)<.5?fasc*1.4+.03:vec3(.7,.68,.62);   // matched by the solid pilasters in detailWall
      float fz=rectf(vec2(u,v),vec2(m,gfl-.95),vec2(L-m,gfl-.25));
      float corn=rectf(vec2(u,v),vec2(m-.08,gfl-.25),vec2(L-m+.08,gfl-.05));
      float riser=1.-aas(.55,v);
      float gz=rectf(vec2(u,v),vec2(m+.38,.55),vec2(L-m-.38,gfl-1.05));
      float dpos=m+.38+fh1(sd*6.6)*max(0.,L-2.*m-.76-1.1);
      float dr=rectf(vec2(u,v),vec2(dpos,0.),vec2(dpos+1.05,gfl-1.05));
      vec2 sq=vec2(u,v)-par*.16;   // the glazing sits back in the shopfront frame
      float gzIn=rectf(sq,vec2(m+.38,.55),vec2(L-m-.38,gfl-1.05));
      float mul=L>4.?1.45:1.2,mx=abs(fract((sq.x-m)/mul)-.5)*mul,tr=abs(sq.y-(gfl-1.45));
      // the shop behind the glass: a lit box room traced along the view ray (floor, ceiling with light panels,
      // shelved side and back walls, a display at the window)
      vec3 g;{
        float x0=m,x1=L-m,yF=.18,yC=gfl-.6,Dp=4.5+fh1(sd*8.1)*4.;
        vec2 pr=par+vec2(1e-4);
        float tb=Dp,tf=pr.y>0.?(sq.y-yF)/pr.y:1e3,tc=pr.y<0.?(sq.y-yC)/pr.y:1e3,tl=pr.x>0.?(sq.x-x0)/pr.x:1e3,tr=pr.x<0.?(sq.x-x1)/pr.x:1e3;
        float t=min(min(tb,tf),min(tc,min(tl,tr)));t=max(t,0.);vec2 hp=sq-pr*t;
        float kind=fh1(sd*2.3+fi);
        vec3 wallc=mix(vec3(.62,.6,.56),vec3(.55,.5,.44),fh1(sd*3.7));
        float cellW=.5,shelf=.42;
        if(t==tf){vec2 tq=vec2(hp.x,t)/.6;float ck=mod(floor(tq.x)+floor(tq.y),2.);g=mix(vec3(.42,.4,.37),vec3(.36,.35,.33),ck);}
        else if(t==tc){vec2 lq=vec2(hp.x,t)/vec2(1.2,1.5);vec2 lf=abs(fract(lq)-.5);g=vec3(.62,.62,.6)+vec3(1.4,1.38,1.25)*(1.-aas(.2,lf.x))*(1.-aas(.22,lf.y));}
        else{float hx=t==tb?hp.x:t;   // along the wall
          float row=floor((hp.y-.3)/shelf);float pw=.12+.16*fh2(vec2(row,sd));vec2 cc=vec2(floor(hx/pw),row);float ph=fh2(cc+sd);
          vec3 prod=vec3(fh2(cc*1.3+1.),fh2(cc*1.7+2.),fh2(cc*2.1+3.));prod=mix(vec3(dot(prod,vec3(.33))),prod,.45)*.6+.12;
          float py=fract((hp.y-.3)/shelf),px=fract(hx/pw);
          float onShelf=step(.3,hp.y)*step(hp.y,2.15)*step(.12,ph)*step(py,.35+.5*ph)*step(.06,px)*step(px,.96);
          float sl=1.-aas(.035,fract((hp.y-.3)/shelf)*shelf);
          g=wallc;
          g=mix(g,g*.55,step(.3,hp.y)*step(hp.y,2.15)*step(kind,.72));   // the shadowed backs of the shelving bays
          if(kind<.72){g=mix(g,prod*(.8+.3*px),onShelf);g=mix(g,vec3(.78,.78,.76),sl*step(.3,hp.y)*step(hp.y,2.2));}
          else if(kind<.86){g=mix(g,vec3(.25,.27,.3),rectf(vec2(fract(hx/1.6)*1.6,hp.y),vec2(.2,.9),vec2(1.4,1.9))*.6);}   // office: pinboards and screens
          else{g=mix(g,prod,onShelf*step(.55,ph)*.5);}
          g*=.8+.2*smoothstep(0.,1.2,hp.y);}
        g*=mix(1.,.55,smoothstep(1.,Dp,t))*(.72+.28*smoothstep(gfl-1.05,.6,hp.y));
        // the window display: a low platform behind the glass with a few things on it
        float dsp=step(sq.y,.62)*step(.55,sq.y)*step(fh1(sd*9.3),.6);g=mix(g,vec3(.3,.28,.26),dsp);
        g*=.62;}
      float bars=max(1.-aas(.035,mx),1.-aas(.03,tr));
      vec3 c=mix(fasc,mix(pilc*(sq.y>gfl-1.05?.45:.7),mix(g,fasc,bars),gzIn),gz);
      c=mix(c,vec3(.025,.025,.03),dr);
      c=mix(c,pilc,pil);
      c=mix(c,fasc*.6,riser*(1.-pil)*(1.-dr));
      c=mix(c,fasc,fz);c=mix(c,fasc*.5+.04,corn);
      fc=mix(fc,c,sfm);fGl=max(fGl,gz*gzIn*(1.-bars)*(1.-dr)*sfm);
      on=false;
    }
    if(on){
      bool door=ty>1.5&&ty<2.5&&s<.5&&abs(bi-vX.y)<.5;
      if(door){
        float dw=.98,dh=2.2;
        float sr=rectf(vec2(bu,v),vec2(-dw*.5-.16,0.),vec2(dw*.5+.16,dh+.62));
        fc=mix(fc,vec3(.6,.59,.55),sr*step(.5,fh1(sd*3.3)));
        float op=rectf(vec2(bu,v),vec2(-dw*.5,0.),vec2(dw*.5,dh+.5));
        vec2 dq=vec2(bu,v)-par*.22;
        float dIn=rectf(dq,vec2(-dw*.5,-.5),vec2(dw*.5,dh+.5));
        vec3 dc=doorCol(vX.w);
        float pnl=rectf(vec2(abs(dq.x),dq.y),vec2(.09,.25),vec2(dw*.5-.09,1.)) + rectf(vec2(abs(dq.x),dq.y),vec2(.09,1.15),vec2(dw*.5-.09,dh-.12));
        vec3 dd=mix(dc,dc*.7,min(pnl,1.));
        float fan=rectf(dq,vec2(-dw*.5+.05,dh+.06),vec2(dw*.5-.05,dh+.45));
        dd=mix(dd,vec3(.03,.035,.04),fan);
        dd=mix(dd,vec3(.75,.62,.3),rectf(dq,vec2(dw*.5-.2,1.02),vec2(dw*.5-.12,1.08))*(1.-fan));   // brass handle
        dd*=mix(.55,1.,smoothstep(dh+.5,dh+.1,dq.y));
        vec3 rv=fc*(dq.y>dh+.5?.5:.72);
        fc=mix(fc,mix(rv,dd,dIn),op);fGl=max(fGl,fan*dIn*op);
        fc=mix(fc,vec3(.35,.35,.33),rectf(vec2(bu,v),vec2(-dw*.5-.1,-.1),vec2(dw*.5+.1,.13)));
      } else {
        float ww=max(min(bw-.75,s<.5?1.15:1.05),.55);if(ty<1.5)ww=min(ww,.85);
        float sill=s<.5?.92:(s<1.5?.72:.78);
        float wh=s<.5?1.5:(s<1.5?1.62:(s<2.5?1.42:1.2));
        if(ty<1.5)wh=min(wh,1.25);
        wh=min(wh,H-.3-(v-sv)-sill);
        vec2 q=vec2(bu,sv-sill);
        if(wh>.5){
        // painted window surrounds, a Ballina habit: cream on dark fronts, white or stone on pale ones
        vec3 rc=fc;float hs=fh1(sd*5.7+3.);
        float lum=dot(fc,vec3(.3,.59,.11));if(ty>1.5&&(hs>.38||lum<.3)){vec3 sc=lum<.3?vec3(.74,.72,.64):(hs>.72?vec3(.88,.88,.86):fc*.8);
          float band=rectf(q,vec2(-ww*.5-.15,-.02),vec2(ww*.5+.15,wh+.15))*(1.-rectf(q,vec2(-ww*.5,0.),vec2(ww*.5,wh)));
          fc=mix(fc,sc,band);rc=sc;}
        fc=mix(fc,vec3(.42,.42,.39),rectf(q,vec2(-ww*.5-.09,-.12),vec2(ww*.5+.09,0.)));
        fc*=1.-.22*rectf(q,vec2(-ww*.5-.06,-1.5),vec2(ww*.5+.06,-.12))*smoothstep(-1.5,-.12,q.y)*smoothstep(.3,.85,fvn(vec2(q.x*8.+sd*5.+bi*3.,q.y*.45)));   // rain streaks off the sill
        float op=rectf(q,vec2(-ww*.5,0.),vec2(ww*.5,wh));
        vec2 q0=q;q=q-par*.12;
        float inW=rectf(q,vec2(-ww*.5,0.),vec2(ww*.5,wh));
        if(op>0.){
          float hw=fh1(bi*3.1+s*17.+sd*29.);
          vec3 frame=ws<.5?vec3(.82,.82,.8):(fh1(sd*2.9)>.82?vec3(.15,.09,.05):vec3(.78,.78,.74));
          float fr=ws<.5?.075:.055,rev=.07;
          vec2 qq=vec2(q.x+ww*.5,q.y);
          vec3 wc=fc*.45;
          wc=mix(wc,frame,rectf(qq,vec2(rev,rev*.5),vec2(ww-rev*.5,wh-rev)));
          wc*=mix(.6,1.,smoothstep(wh,wh-.3,q.y));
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
          fGl=max(fGl,inG*(1.-bar)*op*inW);
          vec3 rv=rc*(q.y>wh?.5:q.y<0.?.95:(par.x*q0.x>0.?.6:.86));
          fc=mix(fc,mix(rv,wc,inW),op);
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
const METAL=[['#8e9698',3],['#5f6769',2],['#4d5f53',2],['#53606f',1.5],['#b9bab3',1],['#6e4f45',.7]];   // goosewing and merlin grey, juniper green, slate blue, off-white, van dyke brown
const TILE=[['#5d6064',3],['#6e5a4d',2],['#5f4d43',1.5],['#7e5140',1],['#71645a',1],['#4c4f53',2]];
const FASCIA_SRGB=['#6f2b2b','#1c2a4a','#1f4a33','#1e1e20','#b8902e','#dcd8cc','#3d5866','#5e2630'];
const BIG=new Set(['retail','industrial','warehouse','commercial','supermarket','service','hangar','office']);
const CENTRE_ST=new Set(['Pearse Street','Tone Street','Garden Street','Bridge Street','Bury Street','Lord Edward Street','Arran Street','Knox Street','Teeling Street','Abbey Street','Emmet Street','Hill Street',"O'Rahilly Street",'Dillon Terrace','Cathedral Road','Casement Street','Barrett Street','Market Square','Francis Street','King Street','Walsh Street','Kevin Barry Street','Bachelors Walk','Clare Street','Ridgepool Road','Thomas Street','Bridge Street','Church Lane']);
const PLAIN=lin('#b9b6ac');
const COLLIDE=[];   // footprints for the walk mode
const GARDENS=[],DISHES=[],DISHED=new Set(),DRIVE_CARS=[];
const FASCIAS=[];
{
  const W=new Acc({aW:4,aI:4,aX:4}),DT=new Acc(),SF=new Acc(),RF=new Acc(),RT=new Acc(),RM=new Acc(),BB=new Acc(),AE=new Acc(),FL=new Acc(),CH=new Acc(),PT=new Acc(),GT=new Acc();
  const pitch=Math.tan(36*Math.PI/180);
  const sillC=lin('#cfccc3'),pipeC=lin('#202224'),stepC=lin('#a8a59d');
  // mirrors the facade shader's bay layout, so the solid parts line up with the painted openings
  function detailWall(a,c,n,L,H,st,ty,dBay,floorY,ymin,ec,eY,pitched,shop){
    const Lq=Math.round(L*100)/100,Hq=Math.round(H*100)/100,d=[(c[0]-a[0])/L,(c[1]-a[1])/L];
    const at=(u,o)=>[a[0]+d[0]*u+n[0]*o,a[1]+d[1]*u+n[1]*o];
    // shopfront joinery in the round: pilasters with console brackets either side, and (where no named board is hung)
    // a plain fascia board under a moulded cornice, so the front casts its own shadows
    if(shop&&L>2.4){const m=.3,gfl=3.8,fz=lin(FASCIA_SRGB[shop.fi]),pc=(shop.fi+shop.st)%2===0?fz.map(q=>q*1.4+.03):[.7,.68,.62];
      for(const u of[m+.19,L-m-.19]){const p=at(u,.06),q=at(u,.1);
        SF.box(p[0],floorY+(gfl-.95)/2,p[1],.38,gfl-.95,.12,pc,d);
        SF.box(q[0],floorY+gfl-.6,q[1],.3,.7,.2,pc.map(x=>x*.85),d);                                 // console
        SF.box(p[0],floorY+.08,p[1],.44,.16,.16,pc.map(x=>x*.7),d);}                                 // plinth block
      if(!shop.named){const p=at(L/2,.05),q=at(L/2,.12);
        SF.box(p[0],floorY+gfl-.6,p[1],L-2*m-.6,.66,.06,fz,d);
        SF.box(q[0],floorY+gfl-.17,q[1],L-2*m+.1,.16,.26,fz.map(x=>x*.6+.01),d);}}
    const gfl=ty===3?3.8:3.15,uh=2.85,nb=Math.max(1,Math.floor(Lq/2.9+.3)),bw=Lq/nb;
    if(bw>1.3)for(let s=0;s<st;s++){
      if(ty===3&&s===0)continue;
      const vb=s===0?0:gfl+(s-1)*uh;
      for(let b=0;b<nb;b++){const uc=(b+.5)*bw;
        if(ty===2&&s===0&&b===dBay){   // front door: a step or two up to the threshold
          const g=landH(...at(uc,.3)),rise=floorY-g;if(rise>.06){const ns=Math.min(3,Math.ceil(rise/.17));
            for(let k=0;k<ns;k++){const top=g+rise*(k+1)/ns,dep=.32*(ns-k);const p=at(uc,dep/2);DT.box(p[0],(g-.05+top)/2,p[1],1.3,top-g+.05,dep,stepC,d);}}
          continue;}
        const ww=Math.max(Math.min(bw-.75,s<1?1.15:1.05),.55),sill=s<1?.92:s<2?.72:.78;
        let wh=s<1?1.5:s<2?1.62:s<3?1.42:1.2;wh=Math.min(wh,Hq-.3-vb-sill);if(wh<=.5||vb+sill>Hq-.1)continue;
        const p=at(uc,.05);DT.box(p[0],floorY+vb+sill-.05,p[1],ww+.24,.1,.16,sillC,d);
      }}
    if(pitched&&L>3.5){const u=L-.18,p=at(u,.09),g=landH(p[0],p[1]);DT.box(p[0],(g+eY)/2,p[1],.09,eY-g,.09,pipeC,d);
      const sh=at(u,.18);DT.box(sh[0],g+.12,sh[1],.2,.24,.28,pipeC,d);}
  }
  const AED=[.87,-.5],AEC=lin('#55585b');
  function aerial(x,top,z,bi){const mh=1.3+hashi(bi,102)*1.1,y=top+mh,t=[-AED[1],AED[0]];
    AE.box(x,top-.5+mh/2+.25,z,.04,mh+.5,.04,AEC,AED);                                     // mast, clamped to the stack
    AE.box(x+AED[0]*.35,y,z+AED[1]*.35,1.5,.03,.03,AEC,AED);                              // boom
    for(let k=0;k<9;k++){const o=-.3+k*.17,wd=k===0?.5:.34-k*.015;AE.box(x+AED[0]*o,y+.015,z+AED[1]*o,.015,.015,wd,AEC,AED);}   // directors
    AE.box(x-AED[0]*.36,y,z-AED[1]*.36,.02,.42,.5,AEC.map(q=>q*.8),AED);                   // reflector screen
    AE.box(x+t[0]*.03,y-.25,z+t[1]*.03,.02,.5,.02,lin('#1b1b1b'),AED);}                    // downlead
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
    // estate houses: most are pebble-dashed, some left in the natural grey of the stone
    const dash=!centre&&!b.c&&!big&&!shed&&!church&&hashi(bi,95)<.72;
    if(dash&&hashi(bi,96)<.22)wallHex=pick([['#b4b2aa',2],['#a7a59d',2],['#c2bfb5',1],['#9c9a93',1]],hashi(bi,97));
    const wc=lin(wallHex);
    const roofKind=(big||shed&&hashi(bi,33)<.6)?0:(centre||church||h3<.35)?1:2;   // steel, slate, concrete tile
    const roofHex=roofKind===0?pick(METAL,h1):roofKind===1?pick(SLATE,h1):pick(TILE,h1);
    // estate houses carry uPVC fascias, soffits and barge boards (mostly white, some brown) under black or brown gutters
    const upvc=!centre&&!b.c&&!big&&!shed&&!church;const pvcC=hashi(bi,98)<.8?lin('#e9e9e4'):lin('#4e3a2c'),gutC=pvcC[0]>.5||hashi(bi,99)<.5?lin('#1f2123'):lin('#4a3628');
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
      // which way the ring runs: walls face out along it (a centroid test gets concave plans wrong)
      const ori=area(g)>=0?1:-1;
      const flags=part.e||'w'.repeat(n);
      const parapet=part.r===0&&!shed?(big?.5:.65):0;
      for(let i=0;i<n;i++){const a=g[i],c=g[(i+1)%n],L=Math.hypot(c[0]-a[0],c[1]-a[1]);if(L<.05)continue;
        let nx=(c[1]-a[1])/L,nz=-(c[0]-a[0])/L,tS=1;const mx=(a[0]+c[0])/2,mz=(a[1]+c[1])/2;if(ori<0){nx=-nx;nz=-nz;tS=-1;}
        const f=flags[i];let ty=f==='f'?(b.c?3:2):f==='p'?0:1;
        // a second street elevation: town buildings of two storeys or more that turn a corner carry windows on
        // both streets; hotels are windowed all round
        const elev=f!=='p'&&pi===0&&lv>=2&&!big&&!shed&&!church&&(b.k==='hotel'||(f==='w'&&centre&&L>5&&samp(streetMask,mx+nx*4,mz+nz*4)>.5));
        if(elev)ty=2;
        if(big)ty=5;if(shed||church)ty=church?1:0;if(pi>0&&ty>1)ty=1;
        const y0=ymin-.6,y1=eY+parapet;
        const ai=[lv,ty,seed+i*.37+pi*3.1,style+4*fIdx+(dash?64:0)];
        const Lq=Math.round(L*100)/100,nbF=ty<1.5?Math.max(1,Math.floor(Lq/3.8)):Math.max(1,Math.floor(Lq/2.9+.3));
        const dBay=Math.floor(hashi(bi*7+i,pi+61)*nbF*.999);
        const ax4=[tS,dBay,hashi(bi,71),hashi(bi,57)];
        const P=(p,y)=>[p[0],y,p[1]],nn=[nx,0,nz];
        // only the street front carries the paint scheme; rears and gables are plain render
        const ec=f==='f'||elev||big||church||shed?wc:wc.map((q,m)=>lerp(q,PLAIN[m],b.c?.8:.45));
        W.quad(P(a,y0),P(c,y0),P(c,y1),P(a,y1),nn,ec,[0,y0],[L,y0],[L,y1],[0,y1],
          {aW:[0,y0-floorY,L,H],aI:ai,aX:ax4},{aW:[L,y0-floorY,L,H],aI:ai,aX:ax4},{aW:[L,y1-floorY,L,H],aI:ai,aX:ax4},{aW:[0,y1-floorY,L,H],aI:ai,aX:ax4});
        if((ty===2||ty===3)&&lv>0)detailWall(a,c,[nx,nz],L,H,lv,ty,dBay,floorY,ymin,ec,eY,part.r>0,ty===3?{fi:fIdx,st:style,named:!!(f==='f'&&b.sn&&b.c&&pi===0&&L>3)}:null);
        if(ty===2&&pi===0&&!centre&&!b.c&&L>3)GARDENS.push({a,c,n:[nx,nz],L,dBay,nb:nbF,bi,eY,floorY,ec,rc,pvc:upvc?pvcC:null,dash});
        if(pi===0&&!big&&!shed&&!church&&lv>0&&L>3&&(nx*.64+nz*.77)>.35&&hashi(bi,91)<(centre?.12:.22)&&!DISHED.has(bi)){DISHED.add(bi);DISHES.push({a,c,n:[nx,nz],L,y:eY-.75});}
        if(f==='f'&&b.sn&&b.c&&pi===0&&L>3)FASCIAS.push({a,c,n:nn,y:floorY+3.8-.6,L,name:b.sn,fi:fIdx});
        // a retractable canvas awning on some town shopfronts: cassette under the fascia, canvas raked out
        // 1.4 m to a weighted front bar with a valance, 2.2 m clear of the footpath; some striped
        if(ty===3&&f==='f'&&pi===0&&centre&&L>3.2&&hashi(bi,93)<.17&&samp(carMask,mx+nx*1.7,mz+nz*1.7)<.45&&samp(streetMask,mx+nx*1.5,mz+nz*1.5)>.5){
          const d=[(c[0]-a[0])/L,(c[1]-a[1])/L],w=Math.min(L-.9,7.5),u0=(L-w)/2;
          const cv=lin(pick([['#2f5a3a',3],['#6a2026',3],['#22385a',2],['#3a3b3c',2],['#8a6a2e',1]],hashi(bi,94))),cream=lin('#d9d0b6');
          const striped=hashi(bi,95)<.35,Pt=(u,o,y)=>[a[0]+d[0]*u+nx*o,floorY+y,a[1]+d[1]*u+nz*o];
          DT.box(a[0]+d[0]*(u0+w/2)+nx*.13,floorY+2.86,a[1]+d[1]*(u0+w/2)+nz*.13,w,.16,.24,lin('#4a4c4d'),d);
          const ns=striped?Math.max(2,Math.round(w/.32)):1,tn=[nx*.27,.96,nz*.27];
          for(let k=0;k<ns;k++){const ua=u0+w*k/ns,ub=u0+w*(k+1)/ns,col=striped&&k%2?cream:cv;
            for(const sg of[1,-1])DT.quad(Pt(ua,.24,2.8),Pt(ub,.24,2.8),Pt(ub,1.62,2.4),Pt(ua,1.62,2.4),tn.map(q=>q*sg),sg>0?col:col.map(q=>q*1.15),[0,0],[1,0],[1,1],[0,1]);
            for(const sg of[1,-1])DT.quad(Pt(ua,1.62,2.4),Pt(ub,1.62,2.4),Pt(ub,1.62,2.18),Pt(ua,1.62,2.18),[nx*sg,0,nz*sg],col,[0,0],[1,0],[1,1],[0,1]);}
          DT.box(a[0]+d[0]*(u0+w/2)+nx*1.6,floorY+2.4,a[1]+d[1]*(u0+w/2)+nz*1.6,w+.04,.06,.06,lin('#3c3e3f'),d);
          for(const e of[u0+.1,u0+w-.1]){const p0=Pt(e,.2,2.74),p1=Pt(e,1.58,2.42);   // folding arms
            DT.quad(p0,p1,[p1[0],p1[1]-.04,p1[2]],[p0[0],p0[1]-.04,p0[2]],[d[0],0,d[1]],lin('#3c3e3f'),[0,0],[1,0],[1,1],[0,1]);}}
      }
      if(part.r>0&&part.a){
        const RA=roofKind===0?RM:roofKind===1?RF:RT;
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
            RA.quad(e1,e2,r2,r1,nn,rc,[-hl-vg,0],[hl+vg,0],[hl+vg,slopeLen],[-hl-vg,slopeLen]);
            // gutter (on uPVC houses: a white fascia board with a soffit back to the wall, the gutter clipped to its face)
            if(upvc){GT.box(cx+nr[0]*sd*(hw+o+.07),eyO-.1,cz+nr[1]*sd*(hw+o+.07),2*(hl+vg)+.04,.12,.13,gutC,ax);
              BB.box(cx+nr[0]*sd*(hw+o-.015),eyO-.09,cz+nr[1]*sd*(hw+o-.015),2*(hl+vg)+.02,.24,.03,pvcC,ax);
              const s0=W2(-hl-vg,sd*hw,eyO-.2),s1=W2(hl+vg,sd*hw,eyO-.2),s2=W2(hl+vg,sd*(hw+o-.03),eyO-.2),s3=W2(-hl-vg,sd*(hw+o-.03),eyO-.2);
              BB.quad(s0,s1,s2,s3,[0,-1,0],pvcC.map(q=>q*.92),[0,0],[1,0],[1,1],[0,1]);}
            else GT.box(cx+nr[0]*sd*(hw+o),eyO-.08,cz+nr[1]*sd*(hw+o),2*(hl+vg),.16,.16,lin('#26282a'),ax);}
          // barge boards up the verges of the gables
          if(upvc)for(const se of[-1,1])for(const sd of[-1,1]){const l=se*(hl+vg+.015),dn=.24/Math.cos(Math.atan(tp));
            const e=W2(l,sd*(hw+o),eyO+.02),r=W2(l,0,rY+.04),e2=W2(l,sd*(hw+o),eyO+.02-dn),r2=W2(l,0,rY+.04-dn),nn=[ax[0]*se,0,ax[1]*se];
            BB.quad(e,r,r2,e2,nn,pvcC,[0,0],[1,0],[1,1],[0,1]);BB.quad(e,r,r2,e2,nn.map(q=>-q),pvcC.map(q=>q*.85),[0,0],[1,0],[1,1],[0,1]);
            const ei=W2(l-se*.03,sd*(hw+o),eyO+.02-dn),ri=W2(l-se*.03,0,rY+.04-dn);BB.quad(e2,r2,ri,ei,[0,-1,0],pvcC.map(q=>q*.8),[0,0],[1,0],[1,1],[0,1]);}
          // gable walls
          for(const se of[-1,1]){const a=W2(se*hl,-hw,eY),c=W2(se*hl,hw,eY),t=W2(se*hl,0,rY),nn=[ax[0]*se,0,ax[1]*se];
            const ai=[0,4,seed,dash?64:0];W.tri(a,c,t,nn,big||church?wc:wc.map((q,m)=>lerp(q,PLAIN[m],.75)),[0,0],[1,0],[.5,1],{aW:[0,eY-floorY,2*hw,H],aI:ai},{aW:[2*hw,eY-floorY,2*hw,H],aI:ai},{aW:[hw,rY-floorY,2*hw,H],aI:ai});}
          // ridge capping
          for(const sd of[-1,1]){const p1=W2(-hl-vg,0,rY+.06),p2=W2(hl+vg,0,rY+.06),p3=W2(hl+vg,sd*.2,rY-.06),p4=W2(-hl-vg,sd*.2,rY-.06);
            RA.quad(p1,p2,p3,p4,[nr[0]*sd*.5,1,nr[1]*sd*.5],rc.map(q=>q*.7),[0,0],[1,0],[1,.1],[0,.1]);}
          // chimney stacks at the gables (shared where houses adjoin)
          if(!shed&&!big&&!church&&h3>.12){
            for(const se of[-1,1]){if(se>0&&h0<.25)continue;
              const l=se*(hl-.32),cH=.9+h2*.5,top=rY+cH,base=rY-1.2,w=Math.min(1.25,hw*.3);
              const ccol=h0<.25&&!centre?lin('#8a5a46'):wc.map((q,m)=>lerp(q,PLAIN[m],.8));
              CH.box(cx+ax[0]*l,(top+base)/2,cz+ax[1]*l,.62,top-base,w,ccol,ax);
              CH.box(cx+ax[0]*l,top+.05,cz+ax[1]*l,.72,.1,w+.1,lin('#8e8c86'),ax);
              const np=1+Math.floor(h1*3);for(let k=0;k<np;k++){const off=(k-(np-1)/2)*.36;
                PT.box(cx+ax[0]*l+nr[0]*off,top+.33,cz+ax[1]*l+nr[1]*off,.2,.46,.2,h2<.6?lin('#a2583c'):lin('#b9a58a'),ax);}
              // a UHF aerial lashed to the stack, every one in the town turned north-east towards Truskmore
              if(se<0&&hashi(bi,101)<(centre?.18:.38))aerial(cx+ax[0]*l+nr[0]*(w/2+.06),top,cz+ax[1]*l+nr[1]*(w/2+.06),bi);}
          }
        } else {
          const ridge=Math.max(0,hl-hw);
          const K=(sl,sw)=>W2(sl*(hl+o),sw*(hw+o),eyO);const R1=W2(-ridge,0,rY),R2=W2(ridge,0,rY);
          for(const sd of[-1,1]){const nn=[nr[0]*sd*tp,1,nr[1]*sd*tp];const l=Math.hypot(...nn);
            RA.quad(K(-1,sd),K(1,sd),R2,R1,nn.map(q=>q/l),rc,[-hl,0],[hl,0],[ridge,slopeLen],[-ridge,slopeLen]);
            const ne=[ax[0]*sd*tp,1,ax[1]*sd*tp];const le=Math.hypot(...ne);
            RA.tri(K(sd,-1),K(sd,1),sd>0?R2:R1,ne.map(q=>q/le),rc,[-hw,0],[hw,0],[0,slopeLen]);
            GT.box(cx+nr[0]*sd*(hw+o),eyO-.08,cz+nr[1]*sd*(hw+o),2*(hl+o),.16,.16,lin('#26282a'),ax);
            GT.box(cx+ax[0]*sd*(hl+o),eyO-.08,cz+ax[1]*sd*(hl+o),.16,.16,2*(hw+o),lin('#26282a'),ax);}
          if(ridge>0){for(const sd of[-1,1]){const p1=W2(-ridge,0,rY+.06),p2=W2(ridge,0,rY+.06),p3=W2(ridge,sd*.2,rY-.06),p4=W2(-ridge,sd*.2,rY-.06);RA.quad(p1,p2,p3,p4,[nr[0]*sd*.5,1,nr[1]*sd*.5],rc.map(q=>q*.7),[0,0],[1,0],[1,.1],[0,.1]);}}
          if(!shed&&!big&&!church&&h3>.2){const l=ridge>0?(h0-.5)*2*ridge:0,cH=.9+h2*.4,top=rY+cH,base=rY-1.2;
            CH.box(cx+ax[0]*l,(top+base)/2,cz+ax[1]*l,.62,top-base,1.0,wc.map((q,m)=>lerp(q,PLAIN[m],.8)),ax);CH.box(cx+ax[0]*l,top+.05,cz+ax[1]*l,.72,.1,1.1,lin('#8e8c86'),ax);
            PT.box(cx+ax[0]*l,top+.33,cz+ax[1]*l,.2,.46,.2,lin('#a2583c'),ax);}
        }
      } else {
        // flat roof behind a parapet, or a low shed roof
        const top=eY+.04;
        const ring=g.map(p=>[p[0],p[1]]);if(area(ring)<0)ring.reverse();
        // big sheds: low-pitch steel sheeting with ribs running across the long axis; the rest: built-up felt
        {const sheet=big&&hashi(bi,pi+44)<.72;let ax=part.a;
          if(!ax){let bl=0;for(let i=0;i<n;i++){const p=g[i],q=g[(i+1)%n],L=Math.hypot(q[0]-p[0],q[1]-p[1]);if(L>bl){bl=L;ax=[(q[0]-p[0])/L,(q[1]-p[1])/L];}}}
          const col=sheet?lin(pick(METAL,hashi(bi,pi+45))):lin(big?pick([['#9a9c9c',2],['#7d7f7e',2],['#b2b0a8',1],['#6a6b69',1]],hashi(bi,pi+40)):pick([['#6f706e',3],['#858684',2],['#5d5e5c',2],['#9a958a',1]],hashi(bi,pi+40)));
          const uvf=sheet?(p=>[p[0]*ax[0]+p[1]*ax[1],-p[0]*ax[1]+p[1]*ax[0]]):(p=>[p[0],p[1]]);
          for(const t of triangulate([ring])){const v=t.map(p=>[p[0],top,p[1]]);(sheet?RM:FL).tri(v[0],v[1],v[2],[0,1,0],col,uvf(t[0]),uvf(t[1]),uvf(t[2]));}}
        // rooftop plant: vents, extract fans, rooflights
        {const ar=Math.abs(area(ring));const k=big?Math.min(14,Math.floor(ar/250)):ar>40?1+Math.floor(hashi(bi,pi+120)*3):0;
          const ins=(x,z)=>{let o=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const p=ring[i],q=ring[j];if((p[1]>z)!==(q[1]>z)&&x<(q[0]-p[0])*(z-p[1])/(q[1]-p[1])+p[0])o=!o;}return o;};
          let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(const p of ring){x0=Math.min(x0,p[0]);x1=Math.max(x1,p[0]);z0=Math.min(z0,p[1]);z1=Math.max(z1,p[1]);}
          for(let q=0;q<k;q++){const x=lerp(x0,x1,hashi(bi*13+q,pi+130)),z=lerp(z0,z1,hashi(bi*17+q,pi+140));if(!ins(x,z)||!ins(x+1.2,z)||!ins(x-1.2,z)||!ins(x,z+1.2)||!ins(x,z-1.2))continue;
            const kind=hashi(bi+q,pi+150);
            if(kind<.4)CH.box(x,top+.18,z,1.1,.3,1.1,lin('#b7c0c4'),part.a||[1,0]);   // rooflight
            else if(kind<.75){CH.box(x,top+.35,z,1.0,.7,.7,lin('#a9aba8'),part.a||[1,0]);CH.box(x,top+.72,z,.7,.06,.5,lin('#5a5c5c'),part.a||[1,0]);}  // plant unit
            else{CH.box(x,top+.55,z,.3,1.1,.3,lin('#8d8f8e'),part.a||[1,0]);CH.box(x,top+1.12,z,.45,.08,.45,lin('#6f7170'),part.a||[1,0]);}}}  // vent stack
        if(parapet>0){const cc=lin('#bdbab2');
          for(let i=0;i<n;i++){const a=g[i],c=g[(i+1)%n],L=Math.hypot(c[0]-a[0],c[1]-a[1]);if(L<.05)continue;
            let nx=(c[1]-a[1])/L,nz=-(c[0]-a[0])/L;if(ori<0){nx=-nx;nz=-nz;}
            const ia=[a[0]-nx*.25,a[1]-nz*.25],ic=[c[0]-nx*.25,c[1]-nz*.25],yt=eY+parapet;
            W.quad([ia[0],top,ia[1]],[ic[0],top,ic[1]],[ic[0],yt,ic[1]],[ia[0],yt,ia[1]],[-nx,0,-nz],PLAIN.map(q=>q*.85),[0,0],[1,0],[1,1],[0,1],
              {aW:[0,9,L,1],aI:[0,0,seed,0]},{aW:[L,9,L,1],aI:[0,0,seed,0]},{aW:[L,9,L,1],aI:[0,0,seed,0]},{aW:[0,9,L,1],aI:[0,0,seed,0]});
            FL.quad([a[0]+nx*.04,yt+.08,a[1]+nz*.04],[c[0]+nx*.04,yt+.08,c[1]+nz*.04],[ic[0],yt+.08,ic[1]],[ia[0],yt+.08,ia[1]],[0,1,0],cc,[0,0],[1,0],[1,1],[0,1]);
            FL.quad([a[0]+nx*.04,yt,a[1]+nz*.04],[c[0]+nx*.04,yt,c[1]+nz*.04],[c[0]+nx*.04,yt+.08,c[1]+nz*.04],[a[0]+nx*.04,yt+.08,a[1]+nz*.04],[nx,0,nz],cc,[0,0],[1,0],[1,1],[0,1]);}}
      }
    });
  });
  addMesh(W,facadeMaterial());
  addMesh(DT,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.8}));
  addMesh(SF,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.5,envMap:ENV,envMapIntensity:.3}));
  addMesh(RF,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.78,map:tiled(TEX.slate,4),side:THREE.DoubleSide}));
  addMesh(RT,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.88,map:tiled(TEX.ctile,4),side:THREE.DoubleSide}));
  addMesh(BB,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.45}),true,true);
  addMesh(AE,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.5,metalness:.6}),true,false);
  addMesh(FL,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.9,map:tiled(TEX.felt,8)}));
  addMesh(RM,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.55,metalness:.35,envMap:ENV,envMapIntensity:.45,map:tiled(TEX.sheet,4),side:THREE.DoubleSide}));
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
    const cm=new THREE.Mesh(new THREE.BoxGeometry(w+.35,.14,.26),edgeMat);cm.position.set((f.a[0]+f.c[0])/2+f.n[0]*.13,f.y+.38,(f.a[1]+f.c[1])/2+f.n[2]*.13);cm.rotation.y=m.rotation.y;cm.castShadow=true;SC.add(cm);
    // a projecting sign on a wrought bracket at first-floor level
    if(hashi(f.a[0]*10|0,f.a[1]*10|0)<.4){
      const st=canvasTex(256,192,(x,cw,ch)=>{x.fillStyle=bg;x.fillRect(0,0,cw,ch);x.strokeStyle=light?'rgba(40,40,40,.6)':'rgba(230,210,160,.8)';x.lineWidth=6;x.strokeRect(9,9,cw-18,ch-18);
        x.fillStyle=light?'#1d2b22':'#eadfb8';x.textAlign='center';x.textBaseline='middle';const words=f.name.toUpperCase().split(/\s+/);const lines=[];let cur='';
        for(const wd of words){if((cur+' '+wd).trim().length>11&&cur){lines.push(cur);cur=wd;}else cur=(cur+' '+wd).trim();}if(cur)lines.push(cur);
        const fs=Math.min(46,150/Math.max(1,lines.length));x.font=`700 ${fs}px Georgia, serif`;lines.slice(0,3).forEach((l,i)=>{let s=fs;while(x.measureText(l).width>cw-34&&s>14){s-=2;x.font=`700 ${s}px Georgia, serif`;}x.fillText(l,cw/2,ch/2+(i-(Math.min(3,lines.length)-1)/2)*fs*1.05);x.font=`700 ${fs}px Georgia, serif`;});});
      const fm=new THREE.MeshStandardMaterial({map:st,roughness:.55});
      const sg=new THREE.Mesh(new THREE.BoxGeometry(.05,.62,.82),[fm,fm,edgeMat,edgeMat,edgeMat,edgeMat]);
      const u=f.L-.5,d=[(f.c[0]-f.a[0])/f.L,(f.c[1]-f.a[1])/f.L],px=f.a[0]+d[0]*u+f.n[0]*.72,pz=f.a[1]+d[1]*u+f.n[2]*.72;
      sg.position.set(px,f.y+1.55,pz);sg.rotation.y=Math.atan2(f.n[0],f.n[2]);sg.castShadow=true;SC.add(sg);
      const br=new THREE.Mesh(new THREE.BoxGeometry(.035,.035,1.15),edgeMat);br.position.set(f.a[0]+d[0]*u+f.n[0]*.57,f.y+1.9,f.a[1]+d[1]*u+f.n[2]*.57);br.rotation.y=sg.rotation.y;SC.add(br);}
  }
}

/* ================= street name plates ================= */
// Council name plates: bilingual on the town's buildings where a street meets another (Irish above in italic,
// English below in capitals); for the estates, a plate on two posts at each entrance.
{
  const PLATES={'Pearse Street':['Sráid an Phiarsaigh','PEARSE STREET'],'Bridge Street':['Sráid an Droichid','BRIDGE STREET'],'Tone Street':[null,'TONE STREET'],'Greenhills Estate':[null,'GREENHILLS ESTATE'],'Millview Crescent':[null,'MILLVIEW CRESCENT']};
  const texCache={};
  function plateTex(nm){if(texCache[nm])return texCache[nm];const [ga,en]=PLATES[nm];
    return texCache[nm]=canvasTex(512,ga?160:110,(x,w,h)=>{x.fillStyle='#f4f3ee';x.fillRect(0,0,w,h);x.strokeStyle='#141414';x.lineWidth=7;x.strokeRect(9,9,w-18,h-18);
      x.fillStyle='#141414';x.textAlign='center';x.textBaseline='middle';
      const fit=(t,f,y)=>{let fs=parseInt(f);x.font=f;while(x.measureText(t).width>w-60&&fs>16){fs-=2;x.font=f.replace(/\d+px/,fs+'px');}x.fillText(t,w/2,y);};
      if(ga){fit(ga,'italic 500 52px "Helvetica Neue",Arial,sans-serif',h*.33);fit(en,'700 54px "Helvetica Neue",Arial,sans-serif',h*.7);}
      else fit(en,'700 56px "Helvetica Neue",Arial,sans-serif',h/2+2);});}
  const postM=new THREE.MeshStandardMaterial({color:C('#3a3c3d'),roughness:.5,metalness:.5});
  const backM=new THREE.MeshStandardMaterial({color:C('#d9d8d2'),roughness:.6});
  const PLP=[];function plate(nm,x,y,z,nx,nz,posts){PLP.push([nm,Math.round(x),Math.round(z),+nx.toFixed(2),+nz.toFixed(2)]);const t=plateTex(nm),ga=!!PLATES[nm][0],pw=ga?1.25:1.15,ph=ga?.39:.25;
    const m=new THREE.Mesh(new THREE.BoxGeometry(pw,ph,.025),[backM,backM,backM,backM,new THREE.MeshStandardMaterial({map:t,roughness:.5}),backM]);
    m.position.set(x+nx*.03,y,z+nz*.03);m.rotation.y=Math.atan2(nx,nz);m.castShadow=true;SC.add(m);
    if(posts)for(const sd of[-1,1]){const px=x-nx*.03+nz*sd*(pw/2-.08),pz=z-nz*.03-nx*sd*(pw/2-.08),g=landH(px,pz);
      const p=new THREE.Mesh(new THREE.BoxGeometry(.06,y-g+ph/2,.06),postM);p.position.set(px,(g+y+ph/2)/2,pz);p.castShadow=true;SC.add(p);}}
  const J=D.junctions;let nPl=0;
  for(const nm in PLATES){const segs=D.roads.filter(r=>r.n===nm);if(!segs.length)continue;
    const ends=[];for(const r of segs)for(const v of[r.p[0],r.p[r.p.length-1],...r.p])if(J.some(j=>Math.hypot(j[0]-v[0],j[1]-v[1])<.5)&&!ends.some(e=>Math.hypot(e[0]-v[0],e[1]-v[1])<25))ends.push(v);
    for(const v of ends){
      // the road leaving this junction along the named street
      let dir=null;for(const r of segs)for(let i=0;i<r.p.length;i++)if(Math.hypot(r.p[i][0]-v[0],r.p[i][1]-v[1])<.5){const q=r.p[i+1]||r.p[i-1];if(q){const L=Math.hypot(q[0]-v[0],q[1]-v[1]);dir=[(q[0]-v[0])/L,(q[1]-v[1])/L];}}
      if(!dir)continue;const w=segs[0].w;
      if(!CENTRE_ST.has(nm)){   // estate: posts on the verge a few metres into the estate, facing the junction
        if(!D.roads.some(r=>r.n!==nm&&['primary','secondary','tertiary','unclassified','residential'].includes(r.k)&&r.p.some(q=>Math.hypot(q[0]-v[0],q[1]-v[1])<.5)))continue;
        for(const sd of[1,-1]){const off=w/2+1.4,px=v[0]+dir[0]*9-dir[1]*off*sd,pz=v[1]+dir[1]*9+dir[0]*off*sd;
          if(samp(bldMask,px,pz)>.1||samp(carMask,px,pz)>.3)continue;plate(nm,px,landH(px,pz)+.95,pz,-dir[0],-dir[1],true);nPl++;break;}
        continue;}
      // town: on the first building wall facing the street within reach of the corner
      let best=null;
      for(const b of D.buildings){const g=b.p[0].g;if(Math.hypot(g[0][0]-v[0],g[0][1]-v[1])>40)continue;
        for(let i=0;i<g.length;i++){const a=g[i],c=g[(i+1)%g.length],L=Math.hypot(c[0]-a[0],c[1]-a[1]);if(L<3)continue;
          const d=[(c[0]-a[0])/L,(c[1]-a[1])/L],n=[d[1],-d[0]];if(Math.abs(d[0]*dir[0]+d[1]*dir[1])<.85)continue;
          const t=clamp((v[0]-a[0])*d[0]+(v[1]-a[1])*d[1],1,L-1),p=[a[0]+d[0]*t,a[1]+d[1]*t],dd=Math.hypot(p[0]-v[0],p[1]-v[1]);
          if((v[0]-p[0])*n[0]+(v[1]-p[1])*n[1]<0||dd>16)continue;
          if(!best||dd<best.dd)best={dd,p,n,d,t,L,a,shop:!!b.c};}}
      if(best){const u=best.t<best.L/2?Math.min(best.L-.8,best.t+1.4):Math.max(.8,best.t-1.4),x=best.a[0]+best.d[0]*u,z=best.a[1]+best.d[1]*u;
        plate(nm,x+best.n[0]*.02,landH(x,z)+(best.shop?4.1:2.9),z+best.n[1]*.02,best.n[0],best.n[1],false);nPl++;}}}   // above the fascia on a shop
  window.__COUNTS=Object.assign(window.__COUNTS||{},{namePlates:PLP});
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

/* ================= front gardens ================= */
// Estate houses stand behind small front gardens: rendered block walls, low walls with railings or hedges,
// a gate opposite the door with a path up to it, wheelie bins, and often a driveway with the car on it.
{
  const GW=new Acc(),GR=new Acc(),GH=new Acc(),GP=new Acc(),GB=new Acc(),GD=new Acc();
  const hedgeTex=canvasTex(256,256,(x,w,h)=>{x.fillStyle='#24331d';x.fillRect(0,0,w,h);const r=rng(31);
    for(let i=0;i<2600;i++){const l=55+r()*90|0;x.fillStyle=`rgb(${l*.75|0},${l},${l*.5|0})`;x.save();x.translate(r()*w,r()*h);x.rotate(r()*6.3);x.beginPath();x.ellipse(0,0,3+r()*3,1.6+r()*1.4,0,0,7);x.fill();x.restore();}});
  const WALLC=[['#e9e6dd',4],['#d9d5ca',3],['#c9c6bd',2],['#b5b1a6',1.5],['#e3dccb',1.5],['#9c998f',1]].map(([h,w])=>[lin(h),w]);
  const capC=lin('#cfcdc6'),railC=lin('#1c1e1f'),pathC=lin('#bcb7ad'),gravel=lin('#a39d90'),tarD=lin('#6f706f');
  const BINC=[lin('#2f5d35'),lin('#5b3f28'),lin('#2a2b2c'),lin('#2f5d35')];
  const gH=(x,z)=>landH(x,z);
  // a wall or hedge run from p to q, stepped to follow the ground
  function run(p,q,style,col){const L=Math.hypot(q[0]-p[0],q[1]-p[1]);if(L<.25)return;const d=[(q[0]-p[0])/L,(q[1]-p[1])/L];const n=Math.ceil(L/2.4);
    for(let i=0;i<n;i++){const t0=i/n,t1=(i+1)/n,m=[lerp(p[0],q[0],(t0+t1)/2),lerp(p[1],q[1],(t0+t1)/2)],len=L/n+.02;
      const y=Math.min(gH(lerp(p[0],q[0],t0),lerp(p[1],q[1],t0)),gH(lerp(p[0],q[0],t1),lerp(p[1],q[1],t1)))-.08;
      if(style===0){GW.box(m[0],y+.47,m[1],len,.94,.22,col,d);GW.box(m[0],y+.98,m[1],len+.01,.07,.3,capC,d);}
      else if(style===1){GW.box(m[0],y+.27,m[1],len,.54,.24,col,d);GW.box(m[0],y+.58,m[1],len+.01,.06,.3,capC,d);
        GR.box(m[0],y+1.12,m[1],len,.04,.04,railC,d);GR.box(m[0],y+.68,m[1],len,.04,.04,railC,d);
        for(let s=.06;s<len;s+=.13){const sx=m[0]+d[0]*(s-len/2),sz=m[1]+d[1]*(s-len/2);GR.box(sx,y+.88,sz,.022,.6,.022,railC,d);}}
      else{const hh=1+hashi(Math.round(m[0]),Math.round(m[1]))*.35;GH.box(m[0],y+hh/2,m[1],len,hh,.7,[1,1,1],d);}}}
  function pier(p,y,col,d){GW.box(p[0],y+.55,p[1],.42,1.1,.42,col,d);GW.box(p[0],y+1.14,p[1],.5,.08,.5,capC,d);}
  function pave(a,b,wd,col){const L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L<.2)return;const d=[(b[0]-a[0])/L,(b[1]-a[1])/L],n=[-d[1],d[0]];const k=Math.ceil(L/1.5);
    for(let i=0;i<k;i++){const p0=[a[0]+d[0]*L*i/k,a[1]+d[1]*L*i/k],p1=[a[0]+d[0]*L*(i+1)/k,a[1]+d[1]*L*(i+1)/k];
      const v=(p,s)=>[p[0]+n[0]*s*wd/2,gH(p[0]+n[0]*s*wd/2,p[1]+n[1]*s*wd/2)+.05,p[1]+n[1]*s*wd/2];GP.quad(v(p0,-1),v(p1,-1),v(p1,1),v(p0,1),[0,1,0],col,[p0[0],p0[1]],[p1[0],p1[1]],[p1[0],p1[1]],[p0[0],p0[1]]);}}
  const GSTAT={shallow:0,blocked:0,built:0};
  for(const G of GARDENS){
    const {a,c,n,L,bi}=G;const d=[(c[0]-a[0])/L,(c[1]-a[1])/L];const mid=[(a[0]+c[0])/2,(a[1]+c[1])/2];
    // garden depth: walk out from the front wall until the pavement or road
    let gd=0;for(let s=.6;s<14;s+=.4){if(samp(streetMask,mid[0]+n[0]*s,mid[1]+n[1]*s)>.5){gd=s-.25;break;}if(s>2.2&&samp(bldMask,mid[0]+n[0]*s,mid[1]+n[1]*s)>.5)break;}
    if(gd<1.6){GSTAT.shallow++;continue;}
    const at=(u,o)=>[a[0]+d[0]*u+n[0]*o,a[1]+d[1]*u+n[1]*o];
    if(samp(bldMask,...at(.3,gd))>.3||samp(bldMask,...at(L-.3,gd))>.3){GSTAT.blocked++;continue;}GSTAT.built++;
    const h=hashi(bi,81),style=h<.42?0:h<.62?1:h<.86?2:-1;
    const col=pick(WALLC,hashi(Math.round(mid[0]/4),Math.round(mid[1]/4)));
    const ud=(G.dBay+.5)*L/G.nb;
    // driveway on the side away from the door, where the plot is wide and deep enough
    let dr=null;if(gd>5.2&&L>5.4&&hashi(bi,83)<.55){const left=ud>L/2;dr=left?[.15,3.15]:[L-3.15,L-.15];}
    const gaps=[[ud-.55,ud+.55]];if(dr)gaps.push(dr);gaps.sort((p,q)=>p[0]-q[0]);
    if(style>=0){let u0=0;for(const g of gaps){if(g[0]>u0)run(at(u0,gd),at(g[0],gd),style,col);u0=Math.max(u0,g[1]);}if(u0<L)run(at(u0,gd),at(L,gd),style,col);
      // side boundaries between neighbouring gardens
      run(at(0,.15),at(0,gd),style===1?0:style,col);if(hashi(bi,84)<.5)run(at(L,.15),at(L,gd),style===1?0:style,col);
      if(style<2){const y=gH(...at(ud,gd))-.08;pier(at(ud-.62,gd),y,col,d);pier(at(ud+.62,gd),y,col,d);}}
    // path from the gate to the door
    pave(at(ud,gd+.2),at(ud,.3),1.0,pathC);
    if(dr){const um=(dr[0]+dr[1])/2,sur=hashi(bi,85)<.5?gravel:tarD;
      for(let s=0;s<3;s++)pave(at(um-1+s,gd+.3),at(um-1+s,.2),1.02,sur);
      if(hashi(bi,86)<.75)DRIVE_CARS.push([...at(um,Math.min(gd*.5+.6,3.2)),Math.atan2(n[1],-n[0])+(hashi(bi,87)<.5?Math.PI:0)]);}
    // wheelie bins against the front wall, away from the door
    const nb=hashi(bi,88)<.7?1+(hashi(bi,89)<.5?1:0):0;
    for(let k=0;k<nb;k++){const u=ud>L/2?.55+k*.7:L-.55-k*.7;if(dr&&u>dr[0]-.4&&u<dr[1]+.4)continue;const p=at(u,.55),y=gH(p[0],p[1]);const bc=BINC[Math.floor(hashi(bi,90+k)*4)];
      GB.box(p[0],y+.5,p[1],.58,1.0,.7,bc,d);GB.box(p[0],y+1.03,p[1]+0,.62,.06,.76,bc.map(q=>q*.8),d);GB.box(p[0]+n[0]*.4,y+.12,p[1]+n[1]*.4,.62,.2,.08,lin('#111'),d);}
  }
  // Porches: the glazed lean-to porch many estate houses have added over the front door.
  const PG=new Acc(),PF=new Acc(),PR=new Acc();const glassC=lin('#3a4248');
  const DOORC=[['#7a1c18',2],['#1d2d4f',2],['#2a2b2d',2],['#e8e6df',1.5],['#3c5a3e',1],['#6b4a2e',1.5],['#8a8f93',1]].map(([h,w])=>[lin(h),w]);
  // Back gardens: block walls or timber fences to 1.8 m round each plot, a patio off the back door, a rotary clothes line.
  const FN=new Acc(),CL=new Acc(),WS=new Acc();const fenceC=lin('#6b5440'),postC=lin('#a3a097'),lineC=lin('#c9c9c4'),patioC=lin('#b7b2a7');
  const houseMask=raster(x=>{x.fillStyle='#fff';for(const b of D.buildings){if(['shed','garage','garages','greenhouse','hut','roof'].includes(b.k))continue;
    for(const p of b.p){x.beginPath();p.g.forEach((q,i)=>i?x.lineTo(q[0],q[1]):x.moveTo(q[0],q[1]));x.closePath();x.fill();}}});
  const seen=new Set();const key=(p,q)=>{const m=[(p[0]+q[0])/2,(p[1]+q[1])/2];return Math.round(m[0]/.8)+','+Math.round(m[1]/.8);};
  // a boundary from p to q, skipping stretches that cross a house or a road
  function bound(p,q,fence,col){const L=Math.hypot(q[0]-p[0],q[1]-p[1]);if(L<.5)return;const k=key(p,q);if(seen.has(k))return;seen.add(k);
    const d=[(q[0]-p[0])/L,(q[1]-p[1])/L],n=Math.ceil(L/1.83);
    for(let i=0;i<n;i++){const t0=i/n,t1=(i+1)/n,m=[lerp(p[0],q[0],(t0+t1)/2),lerp(p[1],q[1],(t0+t1)/2)],len=L/n;
      if(samp(houseMask,...m)>.25||samp(streetMask,...m)>.4||samp(carMask,...m)>.1)continue;
      const y=Math.min(gH(lerp(p[0],q[0],t0),lerp(p[1],q[1],t0)),gH(lerp(p[0],q[0],t1),lerp(p[1],q[1],t1)))-.06;
      if(fence){FN.box(m[0],y+.95,m[1],len-.1,1.7,.05,fenceC.map(c=>c*(.85+.3*hashi(i,Math.round(m[0])))),d);
        const pe=[lerp(p[0],q[0],t0),lerp(p[1],q[1],t0)];GW.box(pe[0],y+.9,pe[1],.1,1.8,.1,postC,d);GW.box(m[0],y+.13,m[1],len,.26,.05,postC,d);}
      else{GW.box(m[0],y+.9,m[1],len+.01,1.8,.2,col,d);GW.box(m[0],y+1.83,m[1],len+.02,.06,.26,capC,d);}}}
  const GSTAT2={porch:0,rear:0,lines:0};
  for(const G of GARDENS){
    const {a,c,n,L,bi}=G;const d=[(c[0]-a[0])/L,(c[1]-a[1])/L];const at=(u,o)=>[a[0]+d[0]*u+n[0]*o,a[1]+d[1]*u+n[1]*o];
    const ud=(G.dBay+.5)*L/G.nb,mid=[(a[0]+c[0])/2,(a[1]+c[1])/2];
    let gd=0;for(let s=.6;s<14;s+=.4){if(samp(streetMask,mid[0]+n[0]*s,mid[1]+n[1]*s)>.5){gd=s-.25;break;}if(s>2.2&&samp(bldMask,mid[0]+n[0]*s,mid[1]+n[1]*s)>.5)break;}
    // ---- porch
    const pw=Math.min(2.3,L*.5),pd=1.35;
    if(G.pvc&&gd>3.2&&hashi(bi,120)<.42&&ud-pw/2>.15&&ud+pw/2<L-.15){GSTAT2.porch++;
      const fy=G.floorY,g0=Math.min(gH(...at(ud-pw/2,pd)),gH(...at(ud+pw/2,pd)))-.1,dwarf=fy+.75,gl=fy+2.25,top=fy+2.45;
      const box=(u,o,y,su,sy,so,col,acc)=>{const p=at(u,o);(acc||GW).box(p[0],y,p[1],su,sy,so,col,d);};
      const front=pd-.1,dr=hashi(bi,121)<.5?-1:1,du=ud+dr*(pw/2-.62);   // door to one side of the front
      box(ud,pd/2,(g0+fy)/2,pw,fy-g0,pd,G.ec.map(q=>q*.9));                                  // base slab and plinth
      for(const sd of[-1,1]){box(ud+sd*(pw/2-.06),pd/2,(fy+dwarf)/2,.12,dwarf-fy,pd,G.ec);     // side dwarf walls
        box(ud+sd*(pw/2-.06),pd/2,(dwarf+gl)/2,.04,gl-dwarf,pd-.12,glassC,PG);
        for(const o of[.04,pd-.04])box(ud+sd*(pw/2-.06),o,(dwarf+gl)/2,.08,gl-dwarf,.08,G.pvc,PF);}
      const fu0=ud-pw/2+.12,fu1=ud+pw/2-.12,d0=du-.5,d1=du+.5;
      for(const [u0,u1] of [[fu0,d0],[d1,fu1]])if(u1-u0>.1){box((u0+u1)/2,front,(fy+dwarf)/2,u1-u0,dwarf-fy,.12,G.ec);box((u0+u1)/2,front,(dwarf+gl)/2,u1-u0,gl-dwarf,.04,glassC,PG);}
      box(du,front+.02,fy+1.05,.96,2.1,.06,pick(DOORC,hashi(bi,122)),PF);                     // composite door
      box(du,front+.06,fy+1.0,.04,.2,.04,lin('#c8c2b0'),PF);
      box(du,front+.01,fy+1.6,.5,.45,.07,glassC,PG);                                           // door glazing
      for(const u of[fu0,d0,d1,fu1])box(u,front,(dwarf+gl)/2,.07,gl-dwarf,.08,G.pvc,PF);
      box(ud,front,gl+.1,pw,.2,.1,G.pvc,PF);box(ud,pd/2,gl+.1,.1,.2,pd,G.pvc,PF);             // head frame and fascia
      const r0=at(ud-pw/2-.1,0),r1=at(ud+pw/2+.1,0),r2=at(ud+pw/2+.1,pd+.18),r3=at(ud-pw/2-.1,pd+.18),yb=top+.55,yf=top;
      const rn=[n[0]*.4,1,n[1]*.4],rl=Math.hypot(...rn);
      PR.quad([r0[0],yb,r0[1]],[r1[0],yb,r1[1]],[r2[0],yf,r2[1]],[r3[0],yf,r3[1]],rn.map(q=>q/rl),G.rc,[0,0],[pw,0],[pw,pd],[0,pd]);
      box(ud,pd+.17,yf-.06,pw+.24,.12,.12,lin('#1f2123'),PF);}
    // ---- back garden
    const bd=D.buildings[bi];let dep=0;for(const pt of bd.p)for(const q of pt.g)dep=Math.max(dep,-((q[0]-a[0])*n[0]+(q[1]-a[1])*n[1]));
    if(dep<4||dep>14)continue;
    const r0=[mid[0]-n[0]*(dep+.3),mid[1]-n[1]*(dep+.3)];let hit=26,road=false;
    for(let s=1.2;s<26;s+=.5){const px=r0[0]-n[0]*s,pz=r0[1]-n[1]*s;if(samp(streetMask,px,pz)>.5||samp(carMask,px,pz)>.2){hit=s-.5;road=true;break;}if(samp(houseMask,px,pz)>.4){hit=s/2;break;}}
    const lg=Math.min(hit,10+hashi(bi,123)*6);if(lg<3)continue;GSTAT2.rear++;
    const fence=hashi(Math.round(mid[0]/30),Math.round(mid[1]/30)+bi%3)<.35,wcol=pick(WALLC,hashi(bi,124));
    const e0=dep+.05,e1=dep+.3+lg;
    bound(at(0,-e0),at(0,-e1),fence,wcol);bound(at(L,-e0),at(L,-e1),fence,wcol);bound(at(0,-e1),at(L,-e1),fence&&!road,wcol);
    if(hashi(bi,125)<.55)pave(at(L/2,-dep-.05),at(L/2,-dep-Math.min(2.8,lg*.35)),L-.5,patioC);
    // rotary clothes line, some with a wash out
    if(hashi(bi,126)<.55&&lg>5){GSTAT2.lines++;const cu=L*(.3+.4*hashi(bi,127)),p=at(cu,-(dep+lg*.6)),y=gH(...p);const rot=hashi(bi,128)*6.28;
      CL.box(p[0],y+.9,p[1],.045,1.8,.045,postC,[1,0]);
      const arm=k=>[Math.cos(rot+k*1.5708),Math.sin(rot+k*1.5708)];
      for(let k=0;k<4;k++){const v=arm(k);CL.box(p[0]+v[0]*.7,y+1.68,p[1]+v[1]*.7,1.4,.025,.025,postC,v);}
      for(const rr of[.55,.95,1.35]){for(let k=0;k<4;k++){const v0=arm(k),v1=arm(k+1),q0=[p[0]+v0[0]*rr,p[1]+v0[1]*rr],q1=[p[0]+v1[0]*rr,p[1]+v1[1]*rr],ll=Math.hypot(q1[0]-q0[0],q1[1]-q0[1]);
        CL.box((q0[0]+q1[0])/2,y+1.7,(q0[1]+q1[1])/2,ll,.008,.008,lineC,[(q1[0]-q0[0])/ll,(q1[1]-q0[1])/ll]);}}
      if(hashi(bi,129)<.35){const v0=arm(0),v1=arm(1);for(let k=0;k<4;k++){const t=.2+k*.2,q=[p[0]+lerp(v0[0],v1[0],t)*1.35*.75,p[1]+lerp(v0[1],v1[1],t)*1.35*.75],dd=[v1[0]-v0[0],v1[1]-v0[1]],dl=Math.hypot(...dd);
        const cc=lin(['#f2f2ee','#3d5a8a','#b8403a','#e3d36a','#6c8a5a','#2b2b2e'][Math.floor(hashi(bi*5+k,130)*6)]);WS.box(q[0],y+1.4,q[1],.45+hashi(bi,131+k)*.3,.55,.012,cc,[dd[0]/dl,dd[1]/dl]);}}}
  }
  addMesh(PG,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.05,metalness:.2,envMap:ENV,envMapIntensity:.9}),true,false);
  addMesh(PF,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.45}));
  addMesh(PR,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.88,map:tiled(TEX.ctile,4),side:THREE.DoubleSide}));
  addMesh(FN,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.95,map:tiled(TEX.sheet,1.6)}));
  addMesh(CL,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.5,metalness:.5}),true,false);
  addMesh(WS,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.95,side:THREE.DoubleSide}));
  window.__COUNTS=Object.assign(window.__COUNTS||{},{garden2:GSTAT2});
  addMesh(GW,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.95}));
  addMesh(GR,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.5,metalness:.5}),true,false);
  addMesh(GH,new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,map:tiled(hedgeTex,1.6)}));
  addMesh(GP,surfMat(TEX.paving,1.2,0xffffff,.95,4),false,true);
  addMesh(GB,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.6}));
  // satellite dishes on walls that can see the satellites, low in the south-south-east
  const DS=new Acc();const dc=lin('#c9c8c3'),dir=[.64,.42,.77].map(q=>q/Math.hypot(.64,.42,.77));
  for(const s of DISHES){const u=s.L-.7,p=[s.a[0]+(s.c[0]-s.a[0])/s.L*u+s.n[0]*.38,s.a[1]+(s.c[1]-s.a[1])/s.L*u+s.n[1]*.38],y=s.y;
    let t=[dir[2],0,-dir[0]];const tl=Math.hypot(...t);t=t.map(q=>q/tl);const b=[dir[1]*t[2]-dir[2]*t[1],dir[2]*t[0]-dir[0]*t[2],dir[0]*t[1]-dir[1]*t[0]];
    const ctr=[p[0],y,p[1]],R=.32,K=12;for(let k=0;k<K;k++){const a0=k/K*6.283,a1=(k+1)/K*6.283;const e=(a,r,dz)=>[ctr[0]+(t[0]*Math.cos(a)+b[0]*Math.sin(a))*r+dir[0]*dz,ctr[1]+(t[1]*Math.cos(a)+b[1]*Math.sin(a))*r+dir[1]*dz,ctr[2]+(t[2]*Math.cos(a)+b[2]*Math.sin(a))*r+dir[2]*dz];
      DS.tri([ctr[0]-dir[0]*.06,ctr[1]-dir[1]*.06,ctr[2]-dir[2]*.06],e(a0,R,0),e(a1,R,0),dir,dc);DS.tri([ctr[0]-dir[0]*.06,ctr[1]-dir[1]*.06,ctr[2]-dir[2]*.06],e(a0,R,0),e(a1,R,0),dir.map(q=>-q),dc.map(q=>q*.8));}
    DS.box(p[0]-s.n[0]*.19,y-.05,p[1]-s.n[1]*.19,.05,.05,.38,dc,[-s.n[1],s.n[0]]);DS.box(ctr[0]+dir[0]*.3,ctr[1]+dir[1]*.3,ctr[2]+dir[2]*.3,.06,.06,.06,lin('#333'));}
  addMesh(DS,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.5,side:THREE.DoubleSide}));
  window.__COUNTS=Object.assign(window.__COUNTS||{},{gardens:GARDENS.length,gstat:GSTAT,dishes:DISHES.length,driveCars:DRIVE_CARS.length});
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
  // Mapped street trees that land in the carriageway (the OSM centreline and the tree positions disagree by a metre
  // or two) are set back onto the footway behind the kerb, as smaller, crown-lifted street trees with a cast-iron grate.
  const GRATES=new Acc();const grateC=lin('#2e2f2f'),rimC=lin('#8d8a83');
  for(const t of D.trees){let [x,z]=t;
    if(samp(carMask,x,z)>.25){let best=null;
      for(let rd=.5;rd<=7&&!best;rd+=.5)for(let k=0;k<32;k++){const a=k/32*6.283,px=x+Math.cos(a)*rd,pz=z+Math.sin(a)*rd;
        if(samp(carMask,px,pz)<.02&&samp(streetMask,px,pz)>.6&&samp(bldMask,px,pz)<.05){
          // a little further from the kerb, along the same line
          const qx=x+Math.cos(a)*(rd+.7),qz=z+Math.sin(a)*(rd+.7);best=samp(streetMask,qx,qz)>.6&&samp(bldMask,qx,qz)<.05?[qx,qz]:[px,pz];break;}}
      if(best)[x,z]=best;}
    if(samp(streetMask,x,z)>.55&&samp(carMask,x,z)<.1){const y=landH(x,z)+.205;GRATES.box(x,y,z,1.3,.012,1.3,rimC,[1,0]);GRATES.box(x,y+.008,z,1.1,.012,1.1,grateC,[1,0]);
      spots.push([x,z,5.2+r()*1.6,0,.7]);continue;}
    spots.push([x,z,8+r()*7,0]);}
  addMesh(GRATES,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.7,metalness:.4}),false,true);
  for(const t of HEDGE_TREES)spots.push(t);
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
      if(samp(occupied,x,z)>.05||!inDom(x,z,20))continue;
      const kind=hashi(bi,50+k)<.25?1:hashi(bi,50+k)<.6?2:0;spots.push([x,z,kind===2?2.5+r()*2:kind===1?6+r()*6:5+r()*5,kind]);}
  });
  // Foliage: leaf-cluster cards with alpha-tested leaf textures around a branching trunk.
  // Card normals point out from the crown centre so the crown shades as one soft volume.
  function leafTex(seed,needle){
    const rr=rng(seed);
    return canvasTex(256,256,(x,w,h)=>{x.clearRect(0,0,w,h);
      const N=needle?420:230;
      for(let i=0;i<N;i++){
        // leaves gather in a ragged disc, denser towards the middle
        const a=rr()*6.283,d=Math.pow(rr(),.6)*112,px=128+Math.cos(a)*d,py=128+Math.sin(a)*d*.92;
        const l=130+rr()*80|0,g=l+(rr()*20|0),b=l-40-(rr()*30|0);
        x.fillStyle=`rgb(${l-25},${g},${Math.max(0,b)})`;
        x.save();x.translate(px,py);x.rotate(needle?(rr()-.5)*.8+Math.PI/2:rr()*6.283);
        x.beginPath();if(needle)x.ellipse(0,0,11+rr()*6,1.6,0,0,7);else x.ellipse(0,0,7+rr()*6,3.6+rr()*2.6,0,0,7);x.fill();
        // midrib shade
        x.fillStyle='rgba(0,0,0,.18)';x.fillRect(-6,-.5,12,1);x.restore();}
      // a few twigs
      x.strokeStyle='rgba(70,55,40,.9)';x.lineWidth=2;for(let i=0;i<5;i++){const a=rr()*6.283;x.beginPath();x.moveTo(128,128);x.lineTo(128+Math.cos(a)*70,128+Math.sin(a)*70);x.stroke();}
    });
  }
  function treeGeo(seed,kind){
    // unit space: height 1, crown width scaled by the instance
    const rr=rng(seed),P=[],N=[],Cc=[],U=[];
    const card=(cx,cy,cz,s,ox,oy,oz)=>{
      // random orientation, then spin around the outward axis
      const a=rr()*6.283,b=(rr()-.5)*2.2;const ax=[Math.cos(a)*Math.cos(b),Math.sin(b),Math.sin(a)*Math.cos(b)];
      let t=[ax[2],0,-ax[0]];let tl=Math.hypot(...t)||1;t=t.map(q=>q/tl);const bt=[ax[1]*t[2]-ax[2]*t[1],ax[2]*t[0]-ax[0]*t[2],ax[0]*t[1]-ax[1]*t[0]];
      const rot=rr()*6.283,cr=Math.cos(rot),sr=Math.sin(rot);const T=t.map((q,i)=>q*cr+bt[i]*sr),B=t.map((q,i)=>-q*sr+bt[i]*cr);
      let nx=cx-ox,ny=(cy-oy)*.8+.35*Math.abs(cy-oy)+.12,nz=cz-oz;const nl=Math.hypot(nx,ny,nz)||1;nx/=nl;ny/=nl;nz/=nl;
      const rad=Math.hypot(cx-ox,(cy-oy)*.8,cz-oz);
      const sh=clamp(.4+.45*(cy-oy+.3)+.3*rad,.35,.95);
      const v=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>[cx+(T[0]*i+B[0]*j)*s,cy+(T[1]*i+B[1]*j)*s,cz+(T[2]*i+B[2]*j)*s]);
      for(const k of[0,1,2,0,2,3]){P.push(...v[k]);N.push(nx,ny,nz);Cc.push(sh,sh,sh);U.push(k===0||k===3?0:1,k<2?0:1);}
    };
    if(kind===1){ // conifer: drooping whorls up a cone
      const L=26;for(let i=0;i<L;i++){const y=.12+i/L*.86,r=(1-(y-.1)/.9)*.34+.03;const n=Math.max(3,Math.round(r*28));
        for(let k=0;k<n;k++){const a=k/n*6.283+rr();const d=r*(.45+rr()*.5);card(Math.cos(a)*d,y-.02-d*.25,Math.sin(a)*d,r*.55+.03,0,y+.05,0);}}
    } else {
      const shapes=[[.62,.37,.34],[.6,.33,.4],[.66,.38,.3],[.58,.4,.36]];const sp=shapes[seed%shapes.length];
      const cy0=kind===2?.5:sp[0],rx=kind===2?.48:sp[1],ry=kind===2?.45:sp[2];
      const n=kind===2?46:150;
      // a handful of sub-crowns gives the lumpy outline of a real tree
      const lobes=[];const nl=kind===2?3:6+Math.floor(rr()*3);
      for(let i=0;i<nl;i++){const a=rr()*6.283,e=(rr()-.3)*1.1;lobes.push([Math.cos(a)*rx*.5,cy0+e*ry*.5,Math.sin(a)*rx*.5,.55+rr()*.3]);}
      for(let i=0;i<n;i++){const lb=lobes[i%nl];const u=rr()*6.283,w=Math.acos(2*rr()-1),r=Math.pow(rr(),.35)*lb[3];
        const x=lb[0]+Math.sin(w)*Math.cos(u)*r*rx,y=lb[1]+Math.cos(w)*r*ry,z=lb[2]+Math.sin(w)*Math.sin(u)*r*rx;
        if(y<(kind===2?.06:.3))continue;
        card(x,y,z,(kind===2?.2:.115)*(.8+rr()*.5),0,cy0,0);}
    }
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(Cc,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));return g;
  }
  function woodGeo(seed,kind){
    // tapered trunk and a few limbs reaching into the crown (unit space, thin because the crown scale is wide)
    const rr=rng(seed+5),acc=new Acc();const bc=[1,1,1];
    const limb=(x0,y0,z0,x1,y1,z1,r0,r1)=>{const sides=5;const d=[x1-x0,y1-y0,z1-z0],L=Math.hypot(...d);const dn=d.map(q=>q/L);
      let t=Math.abs(dn[1])<.9?[dn[2],0,-dn[0]]:[1,0,0];const tl=Math.hypot(...t);t=t.map(q=>q/tl);const b=[dn[1]*t[2]-dn[2]*t[1],dn[2]*t[0]-dn[0]*t[2],dn[0]*t[1]-dn[1]*t[0]];
      for(let k=0;k<sides;k++){const a0=k/sides*6.283,a1=(k+1)/sides*6.283;const o=(a,r)=>[Math.cos(a)*t[0]*r+Math.sin(a)*b[0]*r,Math.cos(a)*t[1]*r+Math.sin(a)*b[1]*r,Math.cos(a)*t[2]*r+Math.sin(a)*b[2]*r];
        const p0=o(a0,r0),p1=o(a1,r0),p2=o(a1,r1),p3=o(a0,r1),am=(a0+a1)/2,nn=o(am,1);
        acc.quad([x0+p0[0],y0+p0[1],z0+p0[2]],[x0+p1[0],y0+p1[1],z0+p1[2]],[x1+p2[0],y1+p2[1],z1+p2[2]],[x1+p3[0],y1+p3[1],z1+p3[2]],nn,bc,[0,0],[1,0],[1,1],[0,1]);}};
    if(kind===1){limb(0,0,0,0,.95,0,.028,.004);return acc.geom();}
    const fork=kind===2?.05:.34+rr()*.1;limb(0,0,0,0,fork,0,.03,.024);
    const nb=kind===2?3:4+Math.floor(rr()*2);
    for(let i=0;i<nb;i++){const a=i/nb*6.283+rr();const lx=Math.cos(a)*(.12+rr()*.1),lz=Math.sin(a)*(.12+rr()*.1),ly=fork+.25+rr()*.2;
      limb(0,fork-.01,0,lx,ly,lz,.02,.007);limb(lx,ly,lz,lx*1.5,ly+.12,lz*1.5,.007,.003);}
    limb(0,fork-.01,0,0,fork+.4,0,.018,.005);
    return acc.geom();
  }
  const leafMats=[leafTex(5,false),leafTex(9,false),leafTex(13,true)].map(t=>new THREE.MeshLambertMaterial({map:t,vertexColors:true,color:C('#c4cab4'),alphaTest:.42,side:THREE.DoubleSide}));   // Lambert: no glancing sheen off the leaf cards
  const leafDepth=leafMats.map(m=>new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,map:m.map,alphaTest:.42,side:THREE.DoubleSide}));
  const bark=new THREE.MeshStandardMaterial({color:C('#5a5248'),roughness:1});
  const greens=[['#6f8a4a',3],['#7a9550',3],['#5f7a40',2],['#86a05a',2],['#91a35c',1],['#6b8048',2]].map(([h,w])=>[lin(h),w]);
  const conGreens=[[lin('#4a6a42'),1],[lin('#557548'),1],[lin('#3f5c3a'),1]];
  const kinds=[[],[],[]];spots.forEach(s=>kinds[s[3]].push(s));
  const dummy=new THREE.Object3D(),col=new THREE.Color();
  kinds.forEach((list,kind)=>{
    if(!list.length)return;
    const variants=kind===0?4:2;
    for(let v=0;v<variants;v++){
      const sub=list.filter((s,i)=>i%variants===v);if(!sub.length)continue;
      const li=kind===1?2:v%2;
      const cm=new THREE.InstancedMesh(treeGeo(100+v*7+kind*31,kind),leafMats[li],sub.length);cm.customDepthMaterial=leafDepth[li];
      const tm=new THREE.InstancedMesh(woodGeo(100+v*7+kind*31,kind),bark,sub.length);
      sub.forEach((s,i)=>{const [x,z,h]=s,y=landH(x,z),rot=hashi(i,v*13+kind)*6.28;
        const wdt=(s[4]||1)*(kind===1?h*.62:kind===2?h*1.3:h*(.95+hashi(i,v+3)*.4));
        dummy.position.set(x,y-.15,z);dummy.rotation.set(0,rot,0);dummy.scale.set(wdt,h,wdt);dummy.updateMatrix();cm.setMatrixAt(i,dummy.matrix);tm.setMatrixAt(i,dummy.matrix);
        const c=pick(kind===1?conGreens:greens,hashi(i,v+7)),k=.9+hashi(i,v+11)*.2;col.setRGB(c[0]*k,c[1]*k,c[2]*k);cm.setColorAt(i,col);});
      cm.castShadow=true;cm.receiveShadow=true;SC.add(cm);tm.castShadow=true;tm.receiveShadow=true;SC.add(tm);
    }
  });
  window.__COUNTS=Object.assign(window.__COUNTS||{},{trees:spots.length});
}

/* ================= mapped site details (tools/bake_extras.py) ================= */
// Car parks with painted bays, pitches with their sport's markings and goals, the railway into Ballina station,
// graveyards, tanks, playgrounds, and the street furniture recorded in OSM: crossings, signals, signs, benches, bins.
const LOT_CARS=[],XING_PTS=[];
{
  const X=D.x||{pts:{},xways:[],rails:[],fences:[],carparks:[],pitches:[],graves:[],tanks:[],playgrounds:[],platforms:[]};
  const P=X.pts||{};
  const inPoly=(ring,x,z)=>{let o=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const p=ring[i],q=ring[j];if((p[1]>z)!==(q[1]>z)&&x<(q[0]-p[0])*(z-p[1])/(q[1]-p[1])+p[0])o=!o;}return o;};
  // minimum-area rectangle: u is the long axis
  function obb(ring){let best=null;
    for(let i=0;i<ring.length;i++){const a=ring[i],b=ring[(i+1)%ring.length],L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L<.5)continue;
      const u=[(b[0]-a[0])/L,(b[1]-a[1])/L],v=[-u[1],u[0]];let u0=1e9,u1=-1e9,v0=1e9,v1=-1e9;
      for(const p of ring){const s=p[0]*u[0]+p[1]*u[1],t=p[0]*v[0]+p[1]*v[1];u0=Math.min(u0,s);u1=Math.max(u1,s);v0=Math.min(v0,t);v1=Math.max(v1,t);}
      const ar=(u1-u0)*(v1-v0);if(!best||ar<best.ar)best={ar,u,v,u0,u1,v0,v1};}
    if(!best)best={ar:0,u:[1,0],v:[0,1],u0:0,u1:0,v0:0,v1:0};
    let {u,v,u0,u1,v0,v1}=best;if(v1-v0>u1-u0){[u,v]=[v,[-v[0],-v[1]]];[u0,u1,v0,v1]=[v0,v1,-v1,-v0];}
    const cu=(u0+u1)/2,cv=(v0+v1)/2;
    return {u,v,hu:(u1-u0)/2,hv:(v1-v0)/2,c:[u[0]*cu+v[0]*cv,u[1]*cu+v[1]*cv],at(s,t){return [this.c[0]+this.u[0]*s+this.v[0]*t,this.c[1]+this.u[1]*s+this.v[1]*t];}};}
  const CARK=['trunk','primary','secondary','tertiary','unclassified','residential','service','living_street'];
  const CROADS=D.roads.filter(r=>CARK.includes(r.k));
  function nearRoad(x,z,maxd,major){let best=null;
    for(const r of CROADS){if(major&&r.k==='service')continue;for(let i=0;i<r.p.length-1;i++){const a=r.p[i],b=r.p[i+1],dx=b[0]-a[0],dz=b[1]-a[1],l2=dx*dx+dz*dz;if(l2<1e-4)continue;
      const t=clamp(((x-a[0])*dx+(z-a[1])*dz)/l2,0,1),qx=a[0]+dx*t,qz=a[1]+dz*t,d=Math.hypot(qx-x,qz-z);
      if(d<(best?best.dist:maxd)){const l=Math.sqrt(l2);best={dist:d,d:[dx/l,dz/l],w:r.w||6,q:[qx,qz],r};}}}
    return best;}
  const RIVPTS=[];for(const pg of D.river)for(const ring of pg)for(let i=0;i<ring.length;i++){const a=ring[i],b=ring[(i+1)%ring.length],L=Math.hypot(b[0]-a[0],b[1]-a[1]);for(let s=0;s<L;s+=3)RIVPTS.push([lerp(a[0],b[0],s/L),lerp(a[1],b[1],s/L)]);}
  function nearRiver(x,z){let bd=1e9,bp=null;for(const p of RIVPTS){const d=(p[0]-x)**2+(p[1]-z)**2;if(d<bd){bd=d;bp=p;}}return bp?{dist:Math.sqrt(bd),p:bp}:null;}
  // which way a bench or board faces: towards the river when it is close, else towards the road
  function facing(x,z){const rv=nearRiver(x,z);if(rv&&rv.dist<32){const l=rv.dist||1;return [(rv.p[0]-x)/l,(rv.p[1]-z)/l];}
    const rd=nearRoad(x,z,60);if(rd){const l=Math.hypot(rd.q[0]-x,rd.q[1]-z)||1;return [(rd.q[0]-x)/l,(rd.q[1]-z)/l];}return [0,1];}

  const FU=new Acc(),MT=new Acc(),LN=new Acc(),GL=new Acc(),STR=new Acc(),GV=new Acc(),NT=new Acc();   // furniture, metal, ground lines, lit lamps, mowing stripes, graves, nets
  const BEACON_M=new THREE.MeshBasicMaterial({color:C('#ffb21a'),toneMapped:false});
  // a local frame: x along t, y up, z along f (the front)
  function frame(x,z,f,y0){const t=[f[1],-f[0]];const y=y0==null?landH(x,z):y0;
    return {t,f,y,P:(lx,ly,lz)=>[x+t[0]*lx+f[0]*lz,y+ly,z+t[1]*lx+f[1]*lz],
      box(acc,lx,ly,lz,sx,sy,sz,col){const p=this.P(lx,ly,lz);acc.box(p[0],p[1],p[2],sx,sy,sz,col,t);}};}
  function cyl(acc,x,y0,z,r,h,col,seg=12,top=true,r2){r2=r2==null?r:r2;
    for(let k=0;k<seg;k++){const a0=k/seg*6.2832,a1=(k+1)/seg*6.2832,c0=Math.cos(a0),s0=Math.sin(a0),c1=Math.cos(a1),s1=Math.sin(a1);
      acc.quad([x+c0*r,y0,z+s0*r],[x+c1*r,y0,z+s1*r],[x+c1*r2,y0+h,z+s1*r2],[x+c0*r2,y0+h,z+s0*r2],[Math.cos((a0+a1)/2),0,Math.sin((a0+a1)/2)],col,[0,0],[1,0],[1,1],[0,1]);
      if(top)acc.tri([x,y0+h,z],[x+c0*r2,y0+h,z+s0*r2],[x+c1*r2,y0+h,z+s1*r2],[0,1,0],col);}}
  // a flat strip painted on the ground from a to b, following the terrain
  function paint(a,b,wd,col,yo,acc){acc=acc||LN;const L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L<.02)return;const n=Math.max(1,Math.ceil(L/3)),dx=(b[0]-a[0])/L,dz=(b[1]-a[1])/L,nx=-dz*wd/2,nz=dx*wd/2;
    for(let k=0;k<n;k++){const p=[lerp(a[0],b[0],k/n),lerp(a[1],b[1],k/n)],q=[lerp(a[0],b[0],(k+1)/n),lerp(a[1],b[1],(k+1)/n)];
      const V=(s,o)=>[s[0]+nx*o,landH(s[0]+nx*o,s[1]+nz*o)+yo,s[1]+nz*o];acc.quad(V(p,-1),V(q,-1),V(q,1),V(p,1),[0,1,0],col,[0,0],[1,0],[1,1],[0,1]);}}
  function arc(c,r,a0,a1,wd,col,yo){const n=Math.max(6,Math.ceil(Math.abs(a1-a0)*r/2));let last=null;for(let k=0;k<=n;k++){const a=lerp(a0,a1,k/n),p=[c[0]+Math.cos(a)*r,c[1]+Math.sin(a)*r];if(last)paint(last,p,wd,col,yo);last=p;}}
  const white=lin('#ecebe6'),yel=lin('#e0b43a'),black=lin('#141516'),galv=lin('#a3a8aa'),timber=lin('#7a5a3c'),iron=lin('#1d1f20');
  const COUNT={};const cnt=k=>COUNT[k]=(COUNT[k]||0)+1;

  /* ---- car parks: bays laid in rows along the long side, most of them taken ---- */
  for(const ring of X.carparks){
    const o=obb(ring);if(o.hu<4||o.hv<2.4)continue;
    const BW=2.45,BD=4.8,AIS=6.0,end=o.hv-.25,rows=[];
    let pos=-o.hv+.25;
    if(2*o.hv<BD*2+AIS){rows.push([pos,1]);}else{rows.push([pos,1]);pos+=BD;
      while(true){pos+=AIS;if(pos+BD>end)break;rows.push([pos,-1]);pos+=BD;if(pos+BD<=end){rows.push([pos,1]);pos+=BD;}}}
    const busy=samp(urban,o.c[0],o.c[1])>.15?.78:.6;
    rows.forEach(([v0,fs],ri)=>{
      for(let s=-o.hu+.4;s+BW<=o.hu-.4;s+=BW){
        const cs=[o.at(s,v0),o.at(s+BW,v0),o.at(s,v0+BD),o.at(s+BW,v0+BD),o.at(s+BW/2,v0+BD/2)];
        if(!cs.every(p=>inPoly(ring,p[0],p[1])&&samp(bldMask,p[0],p[1])<.2&&!inRiver(p[0],p[1])))continue;
        cnt('bays');
        // bay lines: the two sides, open at the aisle end
        for(const ss of[s,s+BW])paint(o.at(ss,fs>0?v0+.2:v0),o.at(ss,fs>0?v0+BD:v0+BD-.2),.1,white,.09);
        const h=hashi(Math.round(cs[4][0]*7),Math.round(cs[4][1]*7));
        if(h<busy){const nose=hashi(Math.round(cs[4][0]*3),11)<.8?-fs:fs;const dir=[o.v[0]*nose,o.v[1]*nose];
          const jx=(hashi(ri,s*10|0)-.5)*.25;LOT_CARS.push([cs[4][0]+o.u[0]*jx,cs[4][1]+o.u[1]*jx,Math.atan2(-dir[1],dir[0])+(hashi(s*10|0,ri)-.5)*.06]);}
      }});
    // back line along each row's closed end
  }

  /* ---- pitches ---- */
  const chalk=lin('#f2f2ee');
  function goalNet(F,lx,lz,w,h,d){   // posts, crossbar, and a dark net box behind
    F.box(MT,lx-w/2,h/2,lz,.12,h,.12,white);F.box(MT,lx+w/2,h/2,lz,.12,h,.12,white);F.box(MT,lx,h,lz,w+.12,.12,.12,white);}
  X.pitches.forEach(([sport,ring],pi)=>{
    const o=obb(ring),L=2*o.hu,W=2*o.hv,A=(s,t)=>o.at(s,t),yo=.075;
    const line=(s0,t0,s1,t1)=>paint(A(s0,t0),A(s1,t1),.1,chalk,yo);
    const rect=(s0,t0,s1,t1)=>{line(s0,t0,s1,t0);line(s1,t0,s1,t1);line(s1,t1,s0,t1);line(s0,t1,s0,t0);};
    const grass=sport===''||sport==='gaelic_games'||sport==='soccer'||sport==='rugby';
    if(grass&&L>30){   // mowing stripes across the long axis
      const sw=L>80?6:4;for(let s=-o.hu+1,k=0;s<o.hu-1;s+=sw,k++){if(k%2)continue;const s1=Math.min(s+sw,o.hu-1);
        const q=[A(s,-o.hv+1),A(s1,-o.hv+1),A(s1,o.hv-1),A(s,o.hv-1)];
        const n=Math.ceil((W-2)/4);for(let j=0;j<n;j++){const t0=-o.hv+1+j*(W-2)/n,t1=t0+(W-2)/n;
          const v=[A(s,t0),A(s1,t0),A(s1,t1),A(s,t1)].map(p=>[p[0],landH(p[0],p[1])+.062,p[1]]);STR.quad(v[0],v[1],v[2],v[3],[0,1,0],[1,1,1],[0,0],[1,0],[1,1],[0,1]);}}}
    const ends=[-1,1];
    if(sport==='gaelic_games'&&L>60){cnt('gaa');
      const m=1.5,hl=o.hu-m,hw=o.hv-m;rect(-hl,-hw,hl,hw);line(0,-hw,0,hw);
      for(const e of ends){for(const dd of[13,20,45])if(dd<hl-5)line(e*(hl-dd),-hw,e*(hl-dd),hw);
        rect(e*hl,-7,e*(hl-4.5),7);rect(e*hl,-9.5,e*(hl-13),9.5);
        // the arc beyond the 20 m line
        const c=A(e*(hl-20),0),base=Math.atan2(o.u[1]*-e,o.u[0]*-e);arc(c,13,base-Math.PI/2,base+Math.PI/2,.1,chalk,yo);
        // H-shaped posts: 6.5 m apart, crossbar at 2.5 m, uprights well above it
        const gp=A(e*hl,0),F=frame(gp[0],gp[1],[-o.u[0]*e,-o.u[1]*e]);
        for(const sx of[-3.25,3.25]){F.box(MT,sx,5,0,.13,10,.13,white);}
        F.box(MT,0,2.5,0,6.6,.13,.13,white);
        // net behind the goal
        for(const sx of[-3.25,3.25]){F.box(MT,sx,1.25,-1.6,.05,2.5,.05,white);}
        F.box(NT,0,1.25,-1.6,6.5,2.5,.02,lin('#e8e8e4'));}
    } else if(sport==='soccer'&&L>40){cnt('soccer');
      const m=1.5,hl=o.hu-m,hw=o.hv-m,k=Math.min(1,L/100);rect(-hl,-hw,hl,hw);line(0,-hw,0,hw);arc(A(0,0),9.15*k,0,6.2832,.1,chalk,yo);
      for(const e of ends){rect(e*hl,-20.16*k,e*(hl-16.5*k),20.16*k);rect(e*hl,-9.16*k,e*(hl-5.5*k),9.16*k);
        const c=A(e*(hl-11*k),0),base=Math.atan2(o.u[1]*-e,o.u[0]*-e),da=Math.acos(Math.min(1,5.5/9.15));arc(c,9.15*k,base-da,base+da,.1,chalk,yo);
        const gp=A(e*hl,0),F=frame(gp[0],gp[1],[-o.u[0]*e,-o.u[1]*e]),gw=7.32*k,gh=2.44*Math.max(.8,k);
        goalNet(F,0,0,gw,gh);F.box(NT,0,gh/2,-1.5,gw,gh,.02,lin('#e8e8e4'));F.box(NT,0,gh-.02,-.75,gw,.02,1.5,lin('#e8e8e4'));}
    } else if(sport==='tennis'){
      const n=Math.max(1,Math.floor((W+1)/16.5));const sw=W/n;
      for(let c=0;c<n;c++){const t0=-o.hv+sw*(c+.5);cnt('tennis');
        const v=[A(-o.hu+.3,t0-sw/2+.2),A(o.hu-.3,t0-sw/2+.2),A(o.hu-.3,t0+sw/2-.2),A(-o.hu+.3,t0+sw/2-.2)];
        const cl=Math.min(11.885,o.hu-1.5),cw=Math.min(5.485,sw/2-1);
        rect(-cl,t0-cw,cl,t0+cw);line(-cl,t0-cw*.75,cl,t0-cw*.75);line(-cl,t0+cw*.75,cl,t0+cw*.75);
        line(-6.4*cl/11.885,t0-cw*.75,-6.4*cl/11.885,t0+cw*.75);line(6.4*cl/11.885,t0-cw*.75,6.4*cl/11.885,t0+cw*.75);line(-6.4*cl/11.885,t0,6.4*cl/11.885,t0);
        const np=A(0,t0),F=frame(np[0],np[1],o.u);F.box(MT,-cw-.6,.54,0,.08,1.07,.08,iron);F.box(MT,cw+.6,.54,0,.08,1.07,.08,iron);
        F.box(NT,0,.47,0,2*cw+1.2,.88,.02,lin('#202322'));F.box(FU,0,.93,0,2*cw+1.2,.06,.03,white);}
      // chain-link surround
      const F=frame(o.c[0],o.c[1],o.v);
      for(const [a,b] of[[[-1,-1],[1,-1]],[[1,-1],[1,1]],[[1,1],[-1,1]],[[-1,1],[-1,-1]]]){const pa=A(a[0]*o.hu,a[1]*o.hv),pb=A(b[0]*o.hu,b[1]*o.hv),Lf=Math.hypot(pb[0]-pa[0],pb[1]-pa[1]),d=[(pb[0]-pa[0])/Lf,(pb[1]-pa[1])/Lf];
        for(let s=0;s<=Lf;s+=3){const p=[pa[0]+d[0]*s,pa[1]+d[1]*s];MT.box(p[0],landH(p[0],p[1])+1.8,p[1],.07,3.6,.07,lin('#2f3a33'),d);}
        const m=[(pa[0]+pb[0])/2,(pa[1]+pb[1])/2];NT.box(m[0],landH(m[0],m[1])+1.8,m[1],Lf,3.6,.015,lin('#2c3530'),d);}
    } else if(sport==='basketball'){cnt('basketball');
      const hl=Math.min(14,o.hu-.5),hw=Math.min(7.5,o.hv-.5);rect(-hl,-hw,hl,hw);line(0,-hw,0,hw);arc(A(0,0),1.8,0,6.2832,.08,chalk,yo);
      for(const e of ends){rect(e*hl,-2.45,e*(hl-5.8),2.45);const base=Math.atan2(o.u[1]*-e,o.u[0]*-e);arc(A(e*(hl-1.575),0),Math.min(6.75,hw-.3),base-1.35,base+1.35,.08,chalk,yo);
        const gp=A(e*(hl+.6),0),F=frame(gp[0],gp[1],[-o.u[0]*e,-o.u[1]*e]);F.box(MT,0,1.6,0,.14,3.2,.14,lin('#2b4a6b'));F.box(MT,0,3.1,.5,.08,.08,1.0,lin('#2b4a6b'));
        F.box(FU,0,3.3,1.0,1.8,1.05,.04,white);F.box(MT,0,3.05,1.25,.46,.02,.46,lin('#d0562a'));}
    }
  });

  /* ---- graveyards: kerbed plots with white chippings, granite headstones and Celtic crosses ---- */
  for(const ring of X.graves){
    const o=obb(ring);let n=0;
    const STONE=[[lin('#18191b'),4],[lin('#5f6264'),3],[lin('#d9d8d2'),2],[lin('#8b8a83'),2.5],[lin('#3b3f42'),1.5]];
    for(let t=-o.hv+2;t<o.hv-2&&n<2600;t+=3.1)for(let s=-o.hu+1.5;s<o.hu-1.5&&n<2600;s+=1.45){
      const hs=hashi(Math.round(s*10),Math.round(t*10));if(hs<.08)continue;
      const p=o.at(s+(hs-.5)*.15,t);if(!inPoly(ring,p[0],p[1])||samp(bldMask,p[0],p[1])>.1||samp(streetMask,p[0],p[1])>.3)continue;
      n++;const F=frame(p[0],p[1],o.v);const col=pick(STONE,hashi(n,7));const old=col===STONE[3][0];
      const kerb=!old&&hashi(n,3)<.72;
      if(kerb){const kc=hashi(n,5)<.5?lin('#d6d5cf'):lin('#7c7e7f');
        F.box(GV,-.52,.09,-1.0,.1,.18,2.2,kc);F.box(GV,.52,.09,-1.0,.1,.18,2.2,kc);F.box(GV,0,.09,-2.05,1.14,.18,.1,kc);F.box(GV,0,.09,.05,1.14,.18,.1,kc);
        F.box(GV,0,.08,-1.0,.94,.12,2.0,hashi(n,6)<.6?lin('#eeeeea'):hashi(n,6)<.85?lin('#3e4a3c'):lin('#9a958a'));}
      const ty=hashi(n,8);
      if(ty<.16&&!old){   // Celtic cross: shaft, arms and the ring
        F.box(GV,0,.2,0,.7,.4,.35,col);F.box(GV,0,1.1,0,.2,1.5,.14,col);F.box(GV,0,1.45,0,.72,.18,.14,col);
        for(let k=0;k<10;k++){const a=k/10*6.2832;F.box(GV,Math.cos(a)*.24,1.45+Math.sin(a)*.24,0,.11,.11,.12,col);}
      } else {const w=old?.55+hashi(n,9)*.2:.6+hashi(n,9)*.35,h=old?.6+hashi(n,10)*.5:.75+hashi(n,10)*.45;
        F.box(GV,0,.1,0,w+.2,.2,.3,col);F.box(GV,0,.2+h/2,0,w,h,old?.09:.12,col);F.box(GV,0,.2+h+.05,0,w*.72,.1,old?.09:.12,col);
        if(col===STONE[0][0]&&hashi(n,11)<.6)F.box(GV,0,.25+h*.6,.065,w*.6,h*.35,.005,lin('#8c6f2e'));}   // gilt lettering panel
      if(kerb&&hashi(n,12)<.35)F.box(GV,.3,.3,-.25,.16,.22,.16,pick([[lin('#c43a4a'),1],[lin('#e8c84a'),1],[lin('#ffffff'),1],[lin('#7a4fa0'),.6]],hashi(n,13)));   // flowers
    }
    cnt('graves');COUNT.headstones=(COUNT.headstones||0)+n;
  }

  /* ---- railway: Irish gauge (1600 mm) on concrete sleepers and ballast ---- */
  {const ballast=lin('#7d776d'),sleeper=lin('#9e9b94'),rail=lin('#5d5650'),head=lin('#a7a7a6');let ns=0;
    for(const line of X.rails){let acc=0;
      for(let i=0;i<line.length-1;i++){const a=line[i],b=line[i+1],L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L<.05)continue;const d=[(b[0]-a[0])/L,(b[1]-a[1])/L],nn=[-d[1],d[0]];
        paint(a,b,3.6,ballast,.04,FU);
        const ya=landH(a[0],a[1])+.24,yb=landH(b[0],b[1])+.24,yy=s=>lerp(ya,yb,s/L);
        for(let s=(.65-acc%.65)%.65;s<L;s+=.65){const p=[a[0]+d[0]*s,a[1]+d[1]*s];FU.box(p[0],yy(s)-.1,p[1],.26,.18,2.55,sleeper,d);ns++;}
        for(const g of[-.835,.835]){const pa=[a[0]+nn[0]*g,a[1]+nn[1]*g],pb=[b[0]+nn[0]*g,b[1]+nn[1]*g];
          const v=(p,y)=>[p[0],y,p[1]];
          MT.quad(v(pa,ya+.1),v(pb,yb+.1),v([pb[0]+nn[0]*.07,pb[1]+nn[1]*.07],yb+.1),v([pa[0]+nn[0]*.07,pa[1]+nn[1]*.07],ya+.1),[0,1,0],head,[0,0],[1,0],[1,1],[0,1]);
          for(const sd of[0,.07])MT.quad(v([pa[0]+nn[0]*sd,pa[1]+nn[1]*sd],ya-.04),v([pb[0]+nn[0]*sd,pb[1]+nn[1]*sd],yb-.04),v([pb[0]+nn[0]*sd,pb[1]+nn[1]*sd],yb+.1),v([pa[0]+nn[0]*sd,pa[1]+nn[1]*sd],ya+.1),[nn[0]*(sd?1:-1),0,nn[1]*(sd?1:-1)],rail,[0,0],[1,0],[1,1],[0,1]);}
        acc+=L;}}
    COUNT.sleepers=ns;
    for(const p of P.buffer_stop||[]){let bd=1e9,dir=[1,0];for(const line of X.rails)for(let i=0;i<line.length-1;i++){const a=line[i],b=line[i+1];const d=Math.hypot(a[0]-p[0],a[1]-p[1]);if(d<bd){bd=d;const L=Math.hypot(b[0]-a[0],b[1]-a[1])||1;dir=[(b[0]-a[0])/L,(b[1]-a[1])/L];}}
      const F=frame(p[0],p[1],dir,landH(p[0],p[1])+.2);for(const sx of[-.8,.8]){F.box(MT,sx,.55,0,.18,1.1,.18,lin('#2b2b2b'));F.box(MT,sx,.5,-.7,.12,.12,1.5,lin('#2b2b2b'));}
      F.box(FU,0,.85,.1,2.6,.35,.2,lin('#c23a2c'));
      for(const sx of[-.6,.6]){const q=F.P(sx,.85,.3);MT.box(q[0],q[1],q[2],.35,.35,.25,lin('#1a1a1a'),F.t);}}
    // platform: a raised concrete deck with the yellow safety line along its edge
    for(const ring of X.platforms){const top=Math.max(...ring.map(p=>landH(p[0],p[1])))+.92;
      const r=ring.slice();let ar=0;for(let i=0;i<r.length;i++){const p=r[i],q=r[(i+1)%r.length];ar+=p[0]*q[1]-q[0]*p[1];}if(ar<0)r.reverse();
      for(const t of triangulate([r])){const v=t.map(p=>[p[0],top,p[1]]);FU.tri(v[0],v[1],v[2],[0,1,0],lin('#a9a7a1'));}
      for(let i=0;i<r.length;i++){const a=r[i],b=r[(i+1)%r.length],L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L<.05)continue;const n=[(b[1]-a[1])/L,-(b[0]-a[0])/L];
        FU.quad([a[0],landH(a[0],a[1])-.2,a[1]],[b[0],landH(b[0],b[1])-.2,b[1]],[b[0],top,b[1]],[a[0],top,a[1]],[-n[0],0,-n[1]],lin('#8e8b84'),[0,0],[1,0],[1,1],[0,1]);
        if(L>3){const ia=[a[0]-n[0]*.6,a[1]-n[1]*.6],ib=[b[0]-n[0]*.6,b[1]-n[1]*.6],e=[(b[0]-a[0])/L*.2,(b[1]-a[1])/L*.2];
          FU.quad([ia[0]+e[0],top+.01,ia[1]+e[1]],[ib[0]-e[0],top+.01,ib[1]-e[1]],[ib[0]-e[0]+n[0]*.1,top+.01,ib[1]-e[1]+n[1]*.1],[ia[0]+e[0]+n[0]*.1,top+.01,ia[1]+e[1]+n[1]*.1],[0,1,0],yel,[0,0],[1,0],[1,1],[0,1]);}}
      COLLIDE.push(ring);}
  }

  /* ---- storage tanks ---- */
  for(const ring of X.tanks){let cx=0,cz=0,ar=0;for(let i=0;i<ring.length;i++){const p=ring[i],q=ring[(i+1)%ring.length];ar+=p[0]*q[1]-q[0]*p[1];cx+=p[0];cz+=p[1];}cx/=ring.length;cz/=ring.length;
    const r=Math.sqrt(Math.abs(ar/2)/Math.PI);if(r<.8)continue;const h=clamp(r*1.15+3,3,14),y=landH(cx,cz)-.1,c=hashi(cx|0,cz|0)<.5?lin('#d5d8d2'):lin('#a9b4a7');
    cyl(FU,cx,y,cz,r,h,c,24,false);cyl(FU,cx,y+h,cz,r,r*.12,c.map(q=>q*.92),24,true,.25);
    for(let k=0;k<Math.ceil(h/1.4);k++)cyl(MT,cx,y+k*1.4+.7,cz,r+.02,.05,c.map(q=>q*.78),24,false);   // seams
    const F=frame(cx+r+.25,cz,[1,0]);F.box(MT,0,h/2,0,.45,h,.05,iron);cnt('tanks');COLLIDE.push(ring);}

  /* ---- playgrounds: rubber safety surface, swings, a slide tower, spring riders ---- */
  for(const ring of X.playgrounds){const o=obb(ring);
    const r=ring.slice();let ar=0;for(let i=0;i<r.length;i++){const p=r[i],q=r[(i+1)%r.length];ar+=p[0]*q[1]-q[0]*p[1];}if(ar<0)r.reverse();
    drape([[r]],.07,lin('#6d8a56'),3,LN);
    const F=frame(o.c[0],o.c[1],o.v),sw=Math.min(3,o.hu*.5);
    // swings
    F.box(MT,-sw-1.6,1.25,-o.hv*.4-.8,.09,2.5,.09,lin('#2d6b3a'));F.box(MT,-sw-1.6,1.25,-o.hv*.4+.8,.09,2.5,.09,lin('#2d6b3a'));
    F.box(MT,-sw+1.6,1.25,-o.hv*.4-.8,.09,2.5,.09,lin('#2d6b3a'));F.box(MT,-sw+1.6,1.25,-o.hv*.4+.8,.09,2.5,.09,lin('#2d6b3a'));
    F.box(MT,-sw,2.45,-o.hv*.4,3.4,.1,.1,lin('#2d6b3a'));for(const sx of[-.7,.7]){F.box(MT,-sw+sx-.2,1.5,-o.hv*.4,.015,1.8,.015,galv);F.box(MT,-sw+sx+.2,1.5,-o.hv*.4,.015,1.8,.015,galv);F.box(FU,-sw+sx,.55,-o.hv*.4,.45,.05,.18,iron);}
    // slide tower
    F.box(FU,sw,1.0,0,1.4,.1,1.4,lin('#c8432f'));for(const a of[-.65,.65])for(const b of[-.65,.65])F.box(MT,sw+a,.9,b,.08,1.8,.08,lin('#2a5a8a'));
    F.box(FU,sw,1.55,-.7,1.4,1.1,.04,lin('#e3b23c'));
    for(let k=0;k<8;k++)F.box(FU,sw+.7+k*.33,1.0-k*.12,0,.36,.05,.6,lin('#e3b23c'));
    for(let k=0;k<3;k++){const q=F.P(-sw+k*1.6,0,o.hv*.35);cyl(MT,q[0],q[1],q[2],.05,.4,iron,6);FU.box(q[0],q[1]+.6,q[2],.7,.35,.25,[lin('#d24b3e'),lin('#3d8ed1'),lin('#e2c341')][k],F.t);}
    cnt('playgrounds');}

  /* ---- fences: steel palisade ---- */
  for(const line of X.fences)for(let i=0;i<line.length-1;i++){const a=line[i],b=line[i+1],L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L<.1)continue;const d=[(b[0]-a[0])/L,(b[1]-a[1])/L];
    for(let s=0;s<L;s+=.22){const p=[a[0]+d[0]*s,a[1]+d[1]*s],y=landH(p[0],p[1]);MT.box(p[0],y+1.0,p[1],.07,2.0,.025,lin('#2f4436'),d);}
    for(const hh of[.35,1.7]){const m=[(a[0]+b[0])/2,(a[1]+b[1])/2];MT.box(m[0],landH(m[0],m[1])+hh,m[1],L,.06,.05,lin('#2f4436'),d);}}

  /* ---- crossings ---- */
  const amber=lin('#ffb21a'),redL=lin('#ff2a1a'),greenL=lin('#29e07a');
  const beacon=(p,up)=>{const y=landH(p[0],p[1]);for(let k=0;k<8;k++)cyl(FU,p[0],y+k*.33,p[1],.05,.33,k%2?white:black,8,false);cyl(FU,p[0],y+2.64,p[1],.07,.12,black,8);
    const g=new THREE.Mesh(new THREE.SphereGeometry(.21,14,10),BEACON_M);g.position.set(p[0],y+2.95,p[1]);SC.add(g);};
  // a three-aspect signal head on a pole, lit on one aspect
  function signal(p,face,lit){const F=frame(p[0],p[1],face);F.box(MT,0,1.6,0,.11,3.2,.11,lin('#2a2c2d'));
    F.box(FU,0,2.85,.12,.36,1.02,.24,black);F.box(FU,0,2.85,.06,.56,1.22,.03,black);
    for(let k=0;k<3;k++){const q=F.P(0,3.2-k*.34,.25);const col=k===lit?[redL,amber,greenL][k]:[lin('#3a1210'),lin('#3a2a0c'),lin('#0d2a18')][k];(k===lit?GL:FU).box(q[0],q[1],q[2],.2,.2,.03,col,F.t);}
    F.box(FU,0,1.15,.1,.14,.3,.12,lin('#d9c23a'));}   // push-button box
  function crossing(c,d,w,mk,sig){const n=[-d[1],d[0]],hw=w/2;XING_PTS.push(c);
    const at=(s,t)=>[c[0]+d[0]*s+n[0]*t,c[1]+d[1]*s+n[1]*t];
    if(mk==='zebra'||mk==='ladder'){for(let t=-hw+.3;t<hw-.3;t+=1.0)paint(at(-1.5,t+.25),at(1.5,t+.25),.5,white,.13);
      if(mk==='ladder'){paint(at(-1.55,-hw),at(-1.55,hw),.12,white,.13);paint(at(1.55,-hw),at(1.55,hw),.12,white,.13);}}
    if(mk==='lines'||sig){for(const s of[-1.3,1.3])for(let t=-hw+.2;t<hw-.2;t+=.8)paint(at(s,t),at(s,t+.4),.15,white,.13);
      paint(at(-3.2,0),at(-3.2,-hw+.2),.3,white,.13);paint(at(3.2,0),at(3.2,hw-.2),.3,white,.13);}
    if(mk==='zebra'&&!sig){for(const sd of[-1,1]){beacon(at(0,sd*(hw+.6)));
      // zig-zags on both approaches, along each kerb and the centre line
      for(const dir of[-1,1])for(const tt of[-hw+.45,0,hw-.45]){const sg=tt>0?-1:tt<0?1:0;let last=at(dir*2.2,tt);for(let k=1;k<=5;k++){const q=at(dir*(2.2+k*1.9),tt+(k%2?.32:-.32)*(sg||1));paint(last,q,.1,white,.13);last=q;}}}}
    // traffic keeps left: each approach's head stands on its left, before the crossing, facing the oncoming cars
    if(sig){signal(at(-.3,-(hw+.6)),[-d[0],-d[1]],2);signal(at(.3,hw+.6),d,0);cnt('signalXings');}
    cnt('crossings');}
  const XW=[];
  for(const [a,b,mk,sig] of X.xways){if(mk==='no'&&!sig)continue;const L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L<2)continue;const nn=[(b[0]-a[0])/L,(b[1]-a[1])/L];
    const c=[(a[0]+b[0])/2,(a[1]+b[1])/2],rd=nearRoad(c[0],c[1],10);const w=rd?rd.w:Math.min(L,9);let d=[nn[1],-nn[0]];if(rd&&Math.abs(d[0]*rd.d[0]+d[1]*rd.d[1])>.5)d=rd.d;
    XW.push(c);crossing(c,d,w,mk,sig);}
  for(const [x,z,[mk,sig]] of P.crossing||[]){if((mk==='no'||!mk)&&!sig)continue;if(XW.some(c=>Math.hypot(c[0]-x,c[1]-z)<4))continue;
    const rd=nearRoad(x,z,8);if(!rd)continue;crossing(rd.q,rd.d,rd.w,mk,sig);}
  // signals at junctions: a pole on each approach
  for(const [x,z] of P.traffic_signals||[]){if(XW.some(c=>Math.hypot(c[0]-x,c[1]-z)<10))continue;const rd=nearRoad(x,z,10,true);if(!rd)continue;
    const n=[-rd.d[1],rd.d[0]],hw=rd.w/2+.7;signal([rd.q[0]-n[0]*hw-rd.d[0]*3,rd.q[1]-n[1]*hw-rd.d[1]*3],[-rd.d[0],-rd.d[1]],0);signal([rd.q[0]+n[0]*hw+rd.d[0]*3,rd.q[1]+n[1]*hw+rd.d[1]*3],rd.d,2);cnt('signals');}
  // mini-roundabouts: a white painted dome
  for(const [x,z] of P.mini_roundabout||[]){const y=landH(x,z);cyl(LN,x,y+.08,z,2,.05,white,20,true,1.8);cnt('miniRb');}

  /* ---- regulatory signs: STOP and the bilingual GÉILL SLÍ / YIELD ---- */
  const signTex={};
  signTex.stop=canvasTex(256,256,(x,w,h)=>{x.fillStyle='#fff';x.fillRect(0,0,w,h);x.save();x.translate(w/2,h/2);x.rotate(Math.PI/8);
    x.beginPath();for(let k=0;k<8;k++){const a=k/8*Math.PI*2;x.lineTo(Math.cos(a)*126,Math.sin(a)*126);}x.closePath();x.fillStyle='#fff';x.fill();
    x.beginPath();for(let k=0;k<8;k++){const a=k/8*Math.PI*2;x.lineTo(Math.cos(a)*116,Math.sin(a)*116);}x.closePath();x.fillStyle='#c8102e';x.fill();x.restore();
    x.fillStyle='#fff';x.font='700 76px Arial, Helvetica, sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText('STOP',w/2,h/2+4);});
  signTex.yield=canvasTex(256,256,(x,w,h)=>{x.fillStyle='#fff';x.fillRect(0,0,w,h);
    const tri=(r)=>{x.beginPath();x.moveTo(w/2-r*.866,h/2-r*.5);x.lineTo(w/2+r*.866,h/2-r*.5);x.lineTo(w/2,h/2+r);x.closePath();};
    // drawn to the CircleGeometry's UV layout: apex down at v=0, top edge at v=.75
    tri(128);x.fillStyle='#c8102e';x.fill();tri(96);x.fillStyle='#fff';x.fill();
    x.fillStyle='#111';x.textAlign='center';x.textBaseline='middle';x.font='700 22px Arial, Helvetica, sans-serif';x.fillText('GÉILL SLÍ',w/2,101);x.font='700 27px Arial, Helvetica, sans-serif';x.fillText('YIELD',w/2,131);});
  for(const k in signTex)signTex[k].wrapS=signTex[k].wrapT=THREE.ClampToEdgeWrapping;
  const SIGN_GEO={stop:new THREE.CircleGeometry(.38,8,Math.PI/8),yield:new THREE.CircleGeometry(.52,3,-Math.PI/2)};
  // CircleGeometry UVs span the unit square around its centre, which is how the canvases are drawn
  const backM=new THREE.MeshStandardMaterial({color:C('#8c9092'),roughness:.5,metalness:.5,side:THREE.BackSide});
  function sign(kind,x,z){let bj=null,bd=30;for(const j of D.junctions){const d=Math.hypot(j[0]-x,j[1]-z);if(d<bd&&d>.5){bd=d;bj=j;}}
    const rd=nearRoad(x,z,12);if(!rd)return;let v=bj?[(bj[0]-x)/bd,(bj[1]-z)/bd]:rd.d;
    if(Math.abs(v[0]*rd.d[0]+v[1]*rd.d[1])>.5)v=(v[0]*rd.d[0]+v[1]*rd.d[1]>0)?rd.d:[-rd.d[0],-rd.d[1]];
    const left=[v[1],-v[0]],hw=rd.w/2,px=rd.q[0]+left[0]*(hw+.7),pz=rd.q[1]+left[1]*(hw+.7),y=landH(px,pz);
    cyl(MT,px,y,pz,.038,2.3,galv,8);
    const face=new THREE.Mesh(SIGN_GEO[kind],new THREE.MeshStandardMaterial({map:signTex[kind],roughness:.45,envMap:ENV,envMapIntensity:.3}));
    face.position.set(px-v[0]*.05,y+2.05,pz-v[1]*.05);face.rotation.y=Math.atan2(-v[0],-v[1]);face.castShadow=true;SC.add(face);
    const back=new THREE.Mesh(SIGN_GEO[kind],backM);back.position.copy(face.position);back.rotation.copy(face.rotation);back.translateZ(-.012);SC.add(back);
    // stop line or the yield's double broken line, across the approach lane
    const at=(s,t)=>[rd.q[0]+v[0]*s+left[0]*t,rd.q[1]+v[1]*s+left[1]*t];
    if(kind==='stop')paint(at(0,0),at(0,hw-.2),.3,white,.13);
    else for(const s of[0,.5])for(let t=0;t<hw-.3;t+=.9)paint(at(s,t),at(s,t+.5),.2,white,.13);
    cnt(kind);}
  for(const [x,z] of P.stop||[])sign('stop',x,z);
  for(const [x,z] of P.give_way||[])sign('yield',x,z);

  /* ---- one-way town streets: arrows painted in the running lane, No Entry signs at the far end ---- */
  {const neTex=canvasTex(256,256,(x,w,h)=>{x.fillStyle='#8c9092';x.fillRect(0,0,w,h);x.beginPath();x.arc(w/2,h/2,127,0,6.2832);x.fillStyle='#fff';x.fill();
      x.beginPath();x.arc(w/2,h/2,121,0,6.2832);x.fillStyle='#c8102e';x.fill();x.fillStyle='#fff';x.fillRect(w/2-88,h/2-21,176,42);});
    neTex.wrapS=neTex.wrapT=THREE.ClampToEdgeWrapping;
    const neGeo=new THREE.CircleGeometry(.36,28),neMat=new THREE.MeshStandardMaterial({map:neTex,roughness:.45,envMap:ENV,envMapIntensity:.3});
    const nearJn=(x,z,r)=>D.junctions.some(j=>Math.hypot(j[0]-x,j[1]-z)<r),NE=[];
    for(const r of D.roads){if(!r.o||r.b||!CENTRE_ST.has(r.n))continue;const len=PARKING.len(r);if(len<40)continue;
      const sd=PARKING.side(r),off=sd===1?-1.05:sd===-1?1.05:0;
      for(let t=14;t<len-10;t+=30){const [x,z,dx,dz]=PARKING.at(r,t);if(nearJn(x,z,r.w+6))continue;
        const V=(u,v)=>{const px=x+dx*u-dz*(off+v),pz=z+dz*u+dx*(off+v);return [px,landH(px,pz)+.118,pz];};
        LN.quad(V(-2.8,-.09),V(.5,-.09),V(.5,.09),V(-2.8,.09),[0,1,0],white,[0,0],[1,0],[1,1],[0,1]);
        LN.tri(V(.5,-.44),V(2.3,0),V(.5,.44),[0,1,0],white);cnt('oneWayArrow');}
      const e=r.p[r.p.length-1];if(!nearJn(e[0],e[1],3))continue;
      const [x,z,dx,dz]=PARKING.at(r,len-4.5);
      for(const s2 of[-1,1]){const px=x-dz*s2*(r.w/2+.6),pz=z+dx*s2*(r.w/2+.6);if(samp(bldMask,px,pz)>.2)continue;
        if(NE.some(q=>Math.hypot(q[0]-px,q[1]-pz)<5))continue;NE.push([px,pz]);const y=landH(px,pz);
        cyl(MT,px,y,pz,.038,2.4,galv,8);
        const face=new THREE.Mesh(neGeo,neMat);face.position.set(px+dx*.05,y+2.1,pz+dz*.05);face.rotation.y=Math.atan2(dx,dz);face.castShadow=true;SC.add(face);
        const back=new THREE.Mesh(neGeo,backM);back.position.copy(face.position);back.rotation.copy(face.rotation);back.translateZ(-.012);SC.add(back);cnt('noEntry');}}}

  /* ---- litter bins along the town's shopping streets: black, with a gold band, at the kerb ---- */
  {const gold=lin('#b8913a');
    for(const r of D.roads){if(r.b||!CENTRE_ST.has(r.n)||!['primary','secondary','tertiary','unclassified'].includes(r.k))continue;const len=PARKING.len(r);
      for(let t=18,k=0;t<len-8;t+=48,k++){const [x,z,dx,dz]=PARKING.at(r,t),s2=(k+(r.id|0))%2?1:-1;
        let px=0,pz=0,okb=false;for(const o of[.6,.85,1.1,1.4]){px=x-dz*s2*(r.w/2+o);pz=z+dx*s2*(r.w/2+o);
          if(samp(streetMask,px,pz)>.5&&samp(carMask,px,pz)<.45&&samp(bldMask,px,pz)<.3&&samp(bldMask,px-dz*s2*.5,pz+dx*s2*.5)<.6){okb=true;break;}}
        if(!okb){cnt('binMiss');continue;}
        if(D.junctions.some(j=>Math.hypot(j[0]-px,j[1]-pz)<r.w+3))continue;
        const y=landH(px,pz);cyl(MT,px,y,pz,.25,.92,black,14,false,.27);cyl(MT,px,y+.68,pz,.275,.07,gold,14,false);
        cyl(MT,px,y+.92,pz,.29,.05,black,14,true);cyl(MT,px,y+.97,pz,.2,.05,black,12,true,.08);
        const f=[dx*s2,dz*s2];MT.box(px-dz*s2*.27,y+.8,pz+dx*s2*.27,.2,.08,.02,lin('#0c0c0c'),[dx,dz]);   // the slot
        cnt('litterBin');}}}

  /* ---- sandwich boards outside some of the named shops ---- */
  {const board=lin('#22282a'),chalk=lin('#d9d7cf');
    for(const f of FASCIAS){if(hashi(f.a[0]*7|0,f.a[1]*7|0)>.45)continue;
      const d=[(f.c[0]-f.a[0])/f.L,(f.c[1]-f.a[1])/f.L],n=[f.n[0],f.n[2]],u=f.L*(.25+.5*hashi(f.a[0]*3|0,f.a[1]*3|0));
      const cx=f.a[0]+d[0]*u+n[0]*1.15,cz=f.a[1]+d[1]*u+n[1]*1.15;
      if(samp(streetMask,cx,cz)<.5||samp(carMask,cx,cz)>.02||samp(carMask,cx+n[0]*.8,cz+n[1]*.8)>.05)continue;
      const y=landH(cx,cz),Q=(a,o,h)=>[cx+d[0]*a+n[0]*o,y+h,cz+d[1]*a+n[1]*o];
      for(const s2 of[-1,1]){const nn=[d[0]*s2*.98,.2,d[1]*s2*.98];
        FU.quad(Q(s2*.25,-.3,0),Q(s2*.25,.3,0),Q(s2*.04,.3,.95),Q(s2*.04,-.3,.95),nn,timber,[0,0],[1,0],[1,1],[0,1]);
        const L2=(t,hh,o0,o1)=>{const k=1-hh/.95,aa=s2*(.04+.21*(1-hh/.95))+s2*.008;FU.quad(Q(aa,o0,hh),Q(aa,o1,hh),Q(aa,o1,hh+t),Q(aa,o0,hh+t),nn,chalk,[0,0],[1,0],[1,1],[0,1]);};
        FU.quad(Q(s2*.237,-.25,.08),Q(s2*.237,.25,.08),Q(s2*.05,.25,.88),Q(s2*.05,-.25,.88),nn,board,[0,0],[1,0],[1,1],[0,1]);
        L2(.05,.72,-.2,.18);L2(.03,.6,-.17,.12);L2(.03,.5,-.2,.05);L2(.03,.4,-.12,.2);}
      cnt('aBoard');}}

  /* ---- benches, bins, tables, bike stands, life rings, boards ---- */
  for(const [x,z] of P.bench||[]){const F=frame(x,z,facing(x,z));
    for(const sx of[-.78,.78]){F.box(MT,sx,.22,0,.07,.44,.5,iron);F.box(MT,sx,.62,-.24,.07,.55,.07,iron);F.box(MT,sx,.62,.18,.07,.05,.45,iron);}
    for(let k=0;k<3;k++)F.box(FU,0,.45,-.17+k*.15,1.8,.04,.11,timber);for(let k=0;k<2;k++)F.box(FU,0,.62+k*.17,-.26,1.8,.11,.035,timber);cnt('bench');}
  for(const [x,z] of P.picnic_table||[]){const F=frame(x,z,facing(x,z));
    F.box(FU,0,.74,0,1.8,.05,.78,timber);for(const sz of[-.62,.62])F.box(FU,0,.45,sz,1.8,.05,.28,timber);
    for(const sx of[-.7,.7]){F.box(FU,sx,.37,-.25,.08,.74,.08,timber);F.box(FU,sx,.37,.25,.08,.74,.08,timber);F.box(FU,sx,.42,0,.08,.06,1.55,timber);}cnt('picnic');}
  for(const [x,z] of P.waste_basket||[]){const y=landH(x,z);cyl(FU,x,y,z,.28,.95,lin('#1e2a22'),12,true,.3);cyl(MT,x,y+.78,z,.305,.05,lin('#b89a4a'),12,false);cnt('bin');}
  for(const [x,z] of P.bollard||[]){const y=landH(x,z);cyl(FU,x,y,z,.1,.85,iron,10,true,.08);cyl(MT,x,y+.7,z,.11,.05,lin('#b89a4a'),10,false);cnt('bollard');}
  for(const [x,z] of P.bicycle_parking||[]){const F=frame(x,z,facing(x,z));for(let k=-1;k<=1;k++){const sx=k*.9;F.box(MT,sx,.4,-.35,.05,.8,.05,galv);F.box(MT,sx,.4,.35,.05,.8,.05,galv);F.box(MT,sx,.82,0,.05,.05,.75,galv);}cnt('bikes');}
  for(const [x,z] of P.life_ring||[]){const f=facing(x,z),F=frame(x,z,f);
    F.box(FU,0,.8,0,.1,1.6,.1,lin('#b02a22'));F.box(FU,0,1.25,.07,.86,.86,.06,lin('#b02a22'));F.box(FU,0,1.25,.11,.76,.76,.02,lin('#e9e6dc'));
    for(let k=0;k<14;k++){const a=k/14*6.2832;F.box(FU,Math.cos(a)*.27,1.25+Math.sin(a)*.27,.14,.13,.13,.08,lin('#f26a1b'));}cnt('lifeRing');}
  for(const [x,z] of P.info_board||[]){const F=frame(x,z,facing(x,z));for(const sx of[-.55,.55])F.box(FU,sx,.75,0,.1,1.5,.1,lin('#3b2f25'));
    F.box(FU,0,1.25,.06,1.3,.9,.05,lin('#2e4a3c'));F.box(FU,0,1.25,.09,1.15,.75,.01,lin('#cfc8a8'));cnt('board');}
  for(const [x,z] of P.bus_stop||[]){const y=landH(x,z);cyl(MT,x,y,z,.04,2.8,galv,8);const rd=nearRoad(x,z,15);const d=rd?rd.d:[1,0];
    const F=frame(x,z,[-d[1],d[0]]);F.box(FU,.3,2.55,0,.62,.42,.03,lin('#c8102e'));F.box(FU,.3,2.55,.02,.4,.12,.005,white);F.box(FU,0,1.5,.06,.3,.45,.06,lin('#cfd2d0'));cnt('busStop');}
  for(const [x,z] of P.charging_station||[]){const F=frame(x,z,facing(x,z));F.box(FU,0,.8,0,.45,1.6,.3,lin('#e9ece8'));F.box(FU,0,1.2,.16,.35,.35,.02,lin('#2a7a4a'));cnt('charger');}
  for(const [x,z] of P.recycling||[]){const F=frame(x,z,facing(x,z));for(let k=-1;k<=1;k++){const q=F.P(k*1.7,0,0);cyl(FU,q[0],q[1],q[2],.78,1.2,lin('#2f6b3c'),14,false,.6);cyl(FU,q[0],q[1]+1.2,q[2],.6,.25,lin('#2f6b3c'),14,true,.2);}cnt('bottleBank');}
  for(const [x,z] of P.memorial||[]){const F=frame(x,z,facing(x,z));F.box(FU,0,.15,0,1.6,.3,1.2,lin('#8f8d86'));F.box(FU,0,.95,0,.9,1.3,.5,lin('#6d6f70'));F.box(FU,0,1.0,.26,.6,.5,.01,lin('#a88a4a'));cnt('memorial');}
  for(const [x,z] of P.wayside_shrine||[]){const F=frame(x,z,facing(x,z));F.box(FU,0,.9,0,1.3,1.8,.7,lin('#9b978c'));F.box(FU,0,1.0,.2,.8,1.1,.35,lin('#3a3a38'));
    const q=F.P(0,.5,.2);cyl(FU,q[0],q[1],q[2],.14,.5,lin('#f2f1ec'),10,false,.12);cyl(FU,q[0],q[1]+.5,q[2],.12,.12,lin('#7fa6d4'),10,true,.08);cyl(FU,q[0],q[1]+.62,q[2],.07,.12,lin('#f0dcc8'),8,true,.06);cnt('shrine');}
  for(const [x,z] of P.fountain||[]){const y=landH(x,z);cyl(FU,x,y,z,1.6,.5,lin('#a7a397'),24,false);cyl(FU,x,y+.45,z,1.6,.06,lin('#a7a397'),24,true,1.35);cyl(FU,x,y,z,.25,1.3,lin('#8f8b80'),10,true,.15);
    const wtr=new THREE.Mesh(new THREE.CircleGeometry(1.36,24),waterMat);wtr.rotation.x=-Math.PI/2;wtr.position.set(x,y+.4,z);SC.add(wtr);cnt('fountain');}

  addMesh(FU,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.7}));
  addMesh(MT,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.45,metalness:.55,envMap:ENV,envMapIntensity:.5}));
  addMesh(GV,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.35,envMap:ENV,envMapIntensity:.45}));
  addMesh(LN,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.75,polygonOffset:true,polygonOffsetFactor:-6,polygonOffsetUnits:-12}),false,true);
  addMesh(STR,withAO(new THREE.MeshStandardMaterial({vertexColors:true,map:tiled(TEX.grass,5),color:C('#86a05a'),roughness:1,transparent:true,opacity:.55,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4}),.45),false,true);
  addMesh(GL,new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false}),false,false);
  addMesh(NT,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.8,transparent:true,opacity:.32,depthWrite:false,side:THREE.DoubleSide}),false,false);
  window.__COUNTS=Object.assign(window.__COUNTS||{},{details:COUNT,lotCars:LOT_CARS.length});
}

/* ================= street lamps and parked cars ================= */
{
  const J=D.junctions;const jg={};for(const j of J){const k=Math.floor(j[0]/20)+','+Math.floor(j[1]/20);(jg[k]=jg[k]||[]).push(j);}
  const nearJ=(x,z,r)=>{const gx=Math.floor(x/20),gz=Math.floor(z/20);for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){const l=jg[(gx+a)+','+(gz+b)];if(l)for(const j of l)if(Math.hypot(j[0]-x,j[1]-z)<r)return true;}return false;};
  const inBld=(x,z)=>samp(bldMask,x,z)>.3||!inDom(x,z,20);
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
      if(PARKING.side(rd)){if(i===0)for(const sd of[-1,1]){if(!PARKING.has(rd,sd))continue;
        for(let k=0;k<PARKING.nb(rd);k++){if(!PARKING.ok(rd,k)||r()>.74)continue;const q=PARKING.at(rd,3+(k+.5)*5.6+(r()-.5)*.5),o=rd.w/2-1.05,cx=q[0]-q[3]*o*sd,cz=q[1]+q[2]*o*sd;
          if(!inBld(cx,cz)&&!inRiver(cx,cz)&&!bridgeH(cx,cz))cars.push([cx,cz,Math.atan2(-q[3],q[2])+(sd>0?Math.PI:0)]);}}}
      else if(rd.k==='residential'&&!CENTRE_ST.has(rd.n)&&samp(urban,(a[0]+b[0])/2,(a[1]+b[1])/2)>.12){
        for(const sd of[-1,1]){let s=2+r()*3;while(s<L-2.5){const x=a[0]+d[0]*s,z=a[1]+d[1]*s,o=rd.w/2-1.05;const cx=x+n[0]*o*sd,cz=z+n[1]*o*sd;
          const p=.22;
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
  // Cars: a lofted body with smooth normals, separate glass, lamps, plates and wheels.
  // Two shapes: a family hatchback and a taller crossover. +x is the front.
  function makeCar(o){
    const L=o.len/2,belt=x=>lerp(o.beltR,o.beltF,(x+L)/(2*L))-.06*Math.pow(Math.max(0,(x-o.ws0)/(L-o.ws0)),1.6),
      wid=x=>o.w*(1-Math.pow(Math.max(0,(Math.abs(x)-(L-.5))/.56),2.2)*.32),
      roof=x=>x>o.ws0?belt(x)+.04:x>o.ws1?lerp(o.roof,belt(o.ws0)+.04,smooth(o.ws1,o.ws0,x)):x>o.rw0?o.roof-.03*(o.ws1-x):lerp(belt(o.rw1)+.06,o.roof-.03*(o.ws1-o.rw0),smooth(o.rw1,o.rw0,x)),
      bot=x=>.3+.05*Math.pow(Math.abs(x)/L,4);
    const xs=[];for(let k=0;k<=30;k++)xs.push(-L+2*L*(.5-.5*Math.cos(Math.PI*k/30)));xs.push(o.bp0,o.bp1);xs.sort((a,b)=>a-b);
    const P=[],Cl=[],bodyI=[],glassI=[],shellI=[];const ringN=10;
    const glassSide=x=>x<o.ws0-.04&&x>o.side1&&!(x>o.bp0&&x<o.bp1),glassTop=x=>(x<o.ws0&&x>o.ws1+.02)||(x<o.rw0-.02&&x>o.rw1);
    for(const x of xs){const w=wid(x),b=belt(x),r=Math.max(roof(x),b+.04),y0=bot(x),green=r-b>.12;
      const ring=[[y0-.02,0],[y0,w*.9],[y0+.12,w],[b-.18,w*1.01],[b-.02,w*.985],[b+.01,w*.96],[r,green?w*.74:w*.8],[r+.025,w*.55],[r+.035,w*.28],[r+.04,0]];
      ring.forEach(([y,z],k)=>{P.push(x,y,z);
        const c=k===0?.1:1;
        Cl.push(c,c,c);});}
    const S=xs.length,idx=(i,k)=>i*ringN+k;
    for(let i=0;i<S-1;i++){const xm=(xs[i]+xs[i+1])/2;
      for(let k=0;k<ringN-1;k++){const q=[idx(i,k),idx(i+1,k),idx(i+1,k+1),idx(i,k+1)];
        const g=(k===5&&glassSide(xm))||(k>=6&&glassTop(xm));(g?glassI:bodyI).push(q[0],q[1],q[2],q[0],q[2],q[3]);if(k>0)shellI.push(q[0],q[1],q[2],q[0],q[2],q[3]);}}
    // end caps
    const capV=[];const normI=shellI;
    for(const e of[0,S-1]){const ci=P.length/3;let cy=0;for(let k=0;k<ringN;k++)cy+=P[idx(e,k)*3+1]/ringN;P.push(xs[e]+(e?.03:-.03),cy,0);Cl.push(1,1,1);capV.push([ci,e?1:-1]);
      const d0=P.length/3;for(let k=0;k<ringN;k++){const j=idx(e,k);P.push(P[j*3],P[j*3+1],P[j*3+2]);Cl.push(Cl[j*3],Cl[j*3+1],Cl[j*3+2]);capV.push([d0+k,e?1:-1]);}
      for(let k=0;k<ringN-1;k++)e?bodyI.push(ci,d0+k+1,d0+k):bodyI.push(ci,d0+k,d0+k+1);}
    // mirror to the other side
    const n0=P.length/3;for(let i=0;i<n0;i++){P.push(P[i*3],P[i*3+1],-P[i*3+2]);Cl.push(Cl[i*3],Cl[i*3+1],Cl[i*3+2]);}
    const mir=a=>{const m=[];for(let i=0;i<a.length;i+=3)m.push(a[i]+n0,a[i+2]+n0,a[i+1]+n0);return a.concat(m);};
    const base=new THREE.BufferGeometry();base.setAttribute('position',new THREE.Float32BufferAttribute(P,3));base.setAttribute('color',new THREE.Float32BufferAttribute(Cl,3));
    // smooth normals from the shell only (not the underside or end caps), then flat ends
    base.setIndex(mir(normI));base.computeVertexNormals();
    const nA=base.attributes.normal;for(const [v,sx] of capV)for(const vv of[v,v+n0]){nA.setXYZ(vv,sx*.96,.28,0);}
    // make every face wind outwards (the mirror flips winding)
    const body=base.clone();body.setIndex(mir(bodyI));const glass=base.clone();glass.setIndex(mir(glassI));
    // lamps, plates, mirrors, wheels: not paint-coloured
    const pa=new Acc();const lampC=lin('#d9dddc'),tailC=lin('#8a1414'),plateC=lin('#ecebe4'),blk=lin('#161718'),rimC=lin('#9da1a4');
    for(const sd of[-1,1]){pa.box(L-.06,belt(L-.06)-.08,sd*wid(L-.06)*.66,.16,.1,.3,lampC);pa.box(-L+.08,belt(-L+.08)-.08,sd*wid(-L+.08)*.72,.2,.15,.22,tailC);
      pa.box(o.ws0-.12,belt(o.ws0)+.07,sd*(wid(o.ws0)+.07),.12,.1,.12,blk);}
    pa.box(L-.06,.5,0,.15,.11,.52,plateC);pa.box(-L+.06,.55,0,.15,.11,.52,plateC);
    for(const fx of[-o.wb,o.wb])for(const sd of[-1,1]){const zc=sd*(o.w-.13);
      for(let k=0;k<10;k++){const a0=k/10*6.283,a1=(k+1)/10*6.283;const p=(a,r,z)=>[fx+Math.cos(a)*r,.31+Math.sin(a)*r,z];
        pa.quad(p(a0,.31,zc-.1),p(a1,.31,zc-.1),p(a1,.31,zc+.1),p(a0,.31,zc+.1),[Math.cos((a0+a1)/2),Math.sin((a0+a1)/2),0],blk,[0,0],[1,0],[1,1],[0,1]);
        const zo=zc+sd*.1;pa.tri([fx,.31,zo+sd*.005],p(a0,.31,zo),p(a1,.31,zo),[0,0,sd],blk);pa.tri([fx,.31,zo+sd*.01],p(a0,.2,zo+sd*.006),p(a1,.2,zo+sd*.006),[0,0,sd],rimC);}}
    return {body,glass,parts:pa.geom()};
  }
  // ESB poles: creosoted timber poles along roads outside the centre, with sagging lines and service drops to the houses.
  {
    const poles=[],wires=[];const rp=rng(808);
    const GN=GARDENS.map(g=>[(g.a[0]+g.c[0])/2,(g.a[1]+g.c[1])/2,g.eY,g.n]);
    for(const rd of D.roads){
      if(!['tertiary','unclassified','residential','secondary'].includes(rd.k)||rd.b||CENTRE_ST.has(rd.n))continue;
      const side=hashi(rd.id?rd.id.length*7+rd.p.length:rd.p.length,3)<.5?1:-1;let along=0,next=10+rp()*20,prev=null;
      for(let i=0;i<rd.p.length-1;i++){const a=rd.p[i],b=rd.p[i+1],L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L<.1)continue;const d=[(b[0]-a[0])/L,(b[1]-a[1])/L],n=[-d[1],d[0]];
        for(let s=0;s<L;s+=1){if(along+s<next)continue;next=along+s+38+rp()*10;
          const o=rd.w/2+1.1,x=a[0]+d[0]*s+n[0]*o*side,z=a[1]+d[1]*s+n[1]*o*side;
          if(inBld(x,z)||inRiver(x,z)||samp(urban,x,z)<.02||nearJ(x,z,6)){prev=null;continue;}
          const y=landH(x,z),top=y+8.6,p={x,z,y,top,d};poles.push([x,z,Math.atan2(d[0],d[1])]);
          if(prev&&Math.hypot(prev.x-x,prev.z-z)<60)for(const k of[-.65,0,.65])wires.push([[prev.x+prev.d[1]*k,prev.top-.15,prev.z-prev.d[0]*k],[x+d[1]*k,top-.15,z-d[0]*k],.45]);
          // service drops to the nearest few houses on either side
          let drops=0;for(const g of GN){const dd=Math.hypot(g[0]-x,g[1]-z);if(dd<22&&drops<3&&hashi(Math.round(g[0]),Math.round(g[1]))<.6){wires.push([[x,top-.9,z],[g[0]+g[3][0]*.05,g[2]-.35,g[1]+g[3][1]*.05],.25]);drops++;}}
          prev=p;}
        along+=L;}
    }
    const pa=new Acc();const wood=lin('#4f4438');
    for(let k=0;k<7;k++){const a0=k/7*6.283,a1=(k+1)/7*6.283;const P=(a,r,y)=>[Math.cos(a)*r,y,Math.sin(a)*r];
      pa.quad(P(a0,.15,-.5),P(a1,.15,-.5),P(a1,.1,8.6),P(a0,.1,8.6),[Math.cos((a0+a1)/2),0,Math.sin((a0+a1)/2)],wood,[0,0],[1,0],[1,1],[0,1]);}
    pa.box(0,8.42,0,1.7,.1,.1,lin('#55493c'));for(const k of[-.65,0,.65])pa.box(k,8.5,0,.07,.12,.07,lin('#7b7f7c'));
    pa.box(0,7.7,.12,.36,.5,.3,lin('#6c7173'));   // pole-top transformer box on some poles is too much; a small junction box
    const pm=new THREE.InstancedMesh(pa.geom(),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.95}),poles.length);
    poles.forEach(([x,z,r],i)=>{dummy.position.set(x,landH(x,z),z);dummy.rotation.set(0,r,0);dummy.updateMatrix();pm.setMatrixAt(i,dummy.matrix);});
    pm.castShadow=true;SC.add(pm);
    const wp=[];for(const [a,b,sag] of wires){const N=10;let last=a;for(let k=1;k<=N;k++){const t=k/N,p=[lerp(a[0],b[0],t),lerp(a[1],b[1],t)-sag*4*t*(1-t)*Math.hypot(b[0]-a[0],b[2]-a[2])/30,lerp(a[2],b[2],t)];wp.push(...last,...p);last=p;}}
    const wg=new THREE.BufferGeometry();wg.setAttribute('position',new THREE.Float32BufferAttribute(wp,3));
    SC.add(new THREE.LineSegments(wg,new THREE.LineBasicMaterial({color:C('#1e1f20'),transparent:true,opacity:.75})));
    window.__COUNTS=Object.assign(window.__COUNTS||{},{poles:poles.length,wires:wires.length});
  }
  for(const dc of DRIVE_CARS)cars.push(dc);
  for(const lc of LOT_CARS)cars.push(lc);
  // nobody parks on a crossing or its zig-zags
  for(let i=cars.length-1;i>=0;i--)if(XING_PTS.some(p=>Math.hypot(p[0]-cars[i][0],p[1]-cars[i][1])<13))cars.splice(i,1);
  const CAR_TYPES=[makeCar({len:4.2,w:.88,beltF:.86,beltR:1.0,roof:1.45,ws0:.85,ws1:-.1,rw0:-1.5,rw1:-2.02,side1:-1.45,bp0:-.62,bp1:-.5,wb:1.3}),
                   makeCar({len:4.45,w:.92,beltF:.98,beltR:1.1,roof:1.66,ws0:.95,ws1:.05,rw0:-1.7,rw1:-2.16,side1:-1.62,bp0:-.55,bp1:-.42,wb:1.36})];
  const carCols=[['#e8e8e6',4],['#1c1d20',3],['#8c9196',3],['#b9bcbf',3],['#5b1f22',1],['#22324f',1.4],['#3c4c44',.6],['#8a1d1f',.8],['#d6d2c4',.6],['#40464c',1.5]].map(([h,w])=>[lin(h),w]);
  const paint=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.3,metalness:.1,envMap:ENV,envMapIntensity:.55});
  const glassM=new THREE.MeshStandardMaterial({color:C('#0b0e10'),roughness:.08,envMap:ENV,envMapIntensity:.62});
  const partM=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.5,metalness:.2,envMap:ENV,envMapIntensity:.4});
  const col=new THREE.Color();
  CAR_TYPES.forEach((T,ti)=>{
    const mine=cars.filter((c,i)=>(hashi(i,9)<.72?0:1)===ti);if(!mine.length)return;
    const bm=new THREE.InstancedMesh(T.body,paint,mine.length),gm=new THREE.InstancedMesh(T.glass,glassM,mine.length),pm=new THREE.InstancedMesh(T.parts,partM,mine.length);
    mine.forEach(([x,z,th],i)=>{const y=landH(x,z)+.02;dummy.position.set(x,y,z);dummy.rotation.set(0,th,0);const sc=.95+hashi(i*3+ti,3)*.1;dummy.scale.set(sc,.97+hashi(i,4)*.06,1);dummy.updateMatrix();
      bm.setMatrixAt(i,dummy.matrix);gm.setMatrixAt(i,dummy.matrix);pm.setMatrixAt(i,dummy.matrix);const c=pick(carCols,hashi(i*5+ti,5));col.setRGB(c[0],c[1],c[2]);bm.setColorAt(i,col);});
    for(const m of[bm,gm,pm]){m.castShadow=true;m.receiveShadow=true;SC.add(m);}
  });
  window.__COUNTS=Object.assign(window.__COUNTS||{},{lamps:lamps.length,cars:cars.length});window.__CARS=cars;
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
  // in the running lane, clear of any parking bays on one kerb
  const yaw=Math.atan2(-(b[0]-a[0]),-(b[1]-a[1]));
  {const sd=PARKING?PARKING.side(best):0,L=Math.hypot(b[0]-a[0],b[1]-a[1])||1;if(sd===1||sd===-1)a=[a[0]+(b[1]-a[1])/L*sd*1.05,a[1]-(b[0]-a[0])/L*sd*1.05];}
  let x=a[0],z=a[1];for(let k=0;k<60&&blockedR(x,z);k++){x=a[0]+(Math.random()-.5)*k*.4;z=a[1]+(Math.random()-.5)*k*.4;}
  return {x,z,yaw};}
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
  ORB.x=clamp(ORB.x+fx*f+rx*r,DX0+20,DX1-20);ORB.z=clamp(ORB.z+fz*f+rz*r,DZ0+20,DZ1-20);ORB.y=landH(ORB.x,ORB.z);}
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

/* ================= post: ambient occlusion and grade ================= */
// The scene renders into a multisampled target with a depth texture. A half-resolution pass estimates
// ambient occlusion from the depth (the darkening in corners, under eaves, beneath cars and along kerbs),
// and the final pass blends it in with a depth-aware upsample, then a light grade and vignette.
const POST=(()=>{
  if(!R.capabilities.isWebGL2||/[?&]nopost/.test(location.search))return null;
  try{
    const sz=new THREE.Vector2();R.getDrawingBufferSize(sz);
    const flt=!!R.extensions.get('EXT_color_buffer_float');
    const dt=new THREE.DepthTexture(sz.x,sz.y);dt.type=THREE.UnsignedIntType;
    const rt=new THREE.WebGLMultisampleRenderTarget(sz.x,sz.y,{type:flt?THREE.HalfFloatType:THREE.UnsignedByteType,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter});
    rt.samples=4;rt.depthTexture=dt;
    const art=new THREE.WebGLRenderTarget(Math.ceil(sz.x/2),Math.ceil(sz.y/2),{minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,depthBuffer:false});
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
    const qc=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
    const VS=`varying vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`;
    const DEPTH=`uniform sampler2D tD;uniform float cn,cf;uniform vec2 Pj;
      float vz(vec2 uv){float d=texture2D(tD,uv).x;return 2.*cn*cf/((cf+cn)-(d*2.-1.)*(cf-cn));}
      vec3 vp(vec2 uv,float z){return vec3((uv*2.-1.)*z/Pj,-z);}`;
    const aoM=new THREE.ShaderMaterial({depthTest:false,depthWrite:false,
      uniforms:{tD:{value:dt},cn:{value:cam.near},cf:{value:cam.far},Pj:{value:new THREE.Vector2()},res:{value:new THREE.Vector2(sz.x,sz.y)},rad:{value:2.2}},
      vertexShader:VS,fragmentShader:DEPTH+`varying vec2 vUv;uniform vec2 res;uniform float rad;
      void main(){float d0=texture2D(tD,vUv).x;if(d0>.99999){gl_FragColor=vec4(1.);return;}
        float z=vz(vUv);vec3 P=vp(vUv,z);vec2 px=1./res;
        // normal from the nearer of each pair of neighbours, so edges don't smear
        vec3 pr=vp(vUv+vec2(px.x,0.),vz(vUv+vec2(px.x,0.)))-P,pl=P-vp(vUv-vec2(px.x,0.),vz(vUv-vec2(px.x,0.)));
        vec3 pu=vp(vUv+vec2(0.,px.y),vz(vUv+vec2(0.,px.y)))-P,pd=P-vp(vUv-vec2(0.,px.y),vz(vUv-vec2(0.,px.y)));
        vec3 N=normalize(cross(abs(pr.z)<abs(pl.z)?pr:pl,abs(pu.z)<abs(pd.z)?pu:pd));
        float R=rad*(1.+z*.004),sr=clamp(R*Pj.y/z*.5*res.y,2.,90.);
        float ang=fract(sin(dot(floor(gl_FragCoord.xy),vec2(12.9898,78.233)))*43758.5453)*6.2832,sum=0.;
        for(int i=0;i<14;i++){float a=(float(i)+.5)/14.;float th=ang+a*6.2832*3.7;vec2 o=vec2(cos(th),sin(th))*sr*a/res;
          vec2 su=vUv+o;float sz=vz(su);vec3 v=vp(su,sz)-P;float vv=dot(v,v),vn=dot(v,N);
          sum+=max(vn-.012*z*.02-.02,0.)/(vv+.05)*smoothstep(R*R*4.,R*R*.5,vv);}
        float ao=pow(1.-clamp(sum*3.4/14.,0.,1.),1.3);ao=mix(1.,ao,smoothstep(700.,220.,z));
        gl_FragColor=vec4(ao,ao,ao,1.);}`});
    const cmM=new THREE.ShaderMaterial({depthTest:false,depthWrite:false,
      uniforms:{tC:{value:rt.texture},tA:{value:art.texture},tD:{value:dt},cn:{value:cam.near},cf:{value:cam.far},Pj:{value:new THREE.Vector2()},ares:{value:new THREE.Vector2(art.width,art.height)},k:{value:/aodebug/.test(location.search)?-1:.9}},
      vertexShader:VS,fragmentShader:DEPTH+`varying vec2 vUv;uniform sampler2D tC,tA;uniform vec2 ares;uniform float k;
      vec3 srgb(vec3 c){c=max(c,0.);return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));}
      void main(){vec3 c=texture2D(tC,vUv).rgb;float z=vz(vUv),ws=0.,a=0.;
        for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 u=vUv+vec2(float(i),float(j))/ares;float zs=vz(u);
          float w=exp(-abs(zs-z)/(z*.015+.05))*(i==0&&j==0?2.:1.);a+=texture2D(tA,u).r*w;ws+=w;}
        a=ws>0.?a/ws:1.;
        c*=mix(1.,a,k);
        if(k<0.)c=vec3(a*.6);
        float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,1.06);   // a touch more colour
        vec2 q=vUv-.5;c*=1.-.22*pow(clamp(length(q*vec2(1.,.8))*1.35,0.,1.),2.6);
        vec3 o=srgb(c);o+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.;
        gl_FragColor=vec4(o,1.);}`});
    const aoQ=new THREE.Mesh(g,aoM),cmQ=new THREE.Mesh(g,cmM);aoQ.frustumCulled=cmQ.frustumCulled=false;
    const aoS=new THREE.Scene(),cmS=new THREE.Scene();aoS.add(aoQ);cmS.add(cmQ);
    return {
      resize(){R.getDrawingBufferSize(sz);rt.setSize(sz.x,sz.y);art.setSize(Math.ceil(sz.x/2),Math.ceil(sz.y/2));aoM.uniforms.res.value.set(art.width,art.height);cmM.uniforms.ares.value.set(art.width,art.height);},
      render(){const pm=cam.projectionMatrix.elements;
        for(const m of[aoM,cmM]){m.uniforms.Pj.value.set(pm[0],pm[5]);m.uniforms.cn.value=cam.near;m.uniforms.cf.value=cam.far;}
        aoM.uniforms.res.value.set(art.width,art.height);
        R.setRenderTarget(rt);R.render(SC,cam);
        R.setRenderTarget(art);R.render(aoS,qc);
        R.setRenderTarget(null);R.render(cmS,qc);}
    };
  }catch(e){console.warn('post disabled',e);return null;}
})();
addEventListener('resize',()=>{if(POST)POST.resize();});
function renderFrame(){if(POST)POST.render();else R.render(SC,cam);}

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
  FOAM_T.value=now*.00035;
  // compass: north is -z
  const fw=cam.getWorldDirection(new THREE.Vector3());
  $('needle').setAttribute('transform',`rotate(${Math.atan2(-fw.x,-fw.z)*180/Math.PI})`);
  if((whereT-=dt)<0){whereT=.5;const n=mode==='walk'?nearestStreet(WALK.x,WALK.z):null;const w=$('where');if(n){w.textContent=n;w.style.opacity=1;}else w.style.opacity=0;}
  renderFrame();
  requestAnimationFrame(frame);
}
applyCam();updateShadow();
$('loading').remove();
window.__VIEW={R,SC,cam,POST,renderFrame,ORB,WALK,setMode,startWalk,flyTo,landH,groundH,BRIDGES,applyCam,updateShadow,get mode(){return mode;},set mode(v){mode=v;}};
requestAnimationFrame(frame);
window.__READY=1;
};

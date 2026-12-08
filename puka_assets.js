/* ============================================================================
   PÚKA ASSET PACK v1.0 — Ballina streets, quays & riverside
   A drop-in prop & creature library for "PÚKA — Mischief on the Moy"
   (Puka_Ballina_Cathedral_Integrated_v3_Roads_Riverside.html)

   ---------------------------------------------------------------------------
   HOW TO USE IN THE GAME (3 steps)
   ---------------------------------------------------------------------------
   1. Add one <script> tag AFTER the game's main <script> (so the game's
      globals already exist):

         <script src="puka_assets.js"></script>

   2. Wire the build + the frame update. The static geometry must be pushed
      into the town batches BEFORE they are built, so add one step to STEPS
      (just before the 'Lighting the lamps…' step):

         ['Furnishing the streets…',()=>{ PukaAssets.applyLayout('all'); }],

      and add the frame update inside stepGame(dt) (or your loop):

         PukaAssets.update(dt);

      (PukaAssets.update is harmless when called during photo mode etc. —
       animations freeze with the game if you gate it yourself.)

   3. That's it. Geometry lands in TB/GB/LP, colliders in COLL via col(),
      map pins via mapRect(), dusk-lit sprites in lampSprites, spud anchors
      via spudSpots, and rideable currachs register in rides[].

   What gets wired automatically when the game is detected:
     • colliders          col(x,y,z,x,y,z,tag)        — tags: 'bollard','bin'…
     • map pins           mapRect(x1,z1,x2,z2,color)  — shown on M-map
     • dusk glow sprites  sprite() + lampSprites      — dim with light presets
     • lamp light pools   LP circles                  — fade with preset lamp
     • golden spuds       spudSpots.push([x,y,z])     — ONLY when you pass
                                                        {spud:true} (keeps the
                                                        12-spud task intact)
     • rides              rides.push(...)             — currach is rideable,
                                                        kind 'currach'
     • mischief scoring   addScore(...) on creature scatter + creel topple
     • particles/sfx      feathers / sparkles / sfx   — guarded, no crash if
                                                        absent
   Nothing in the pack modifies game globals beyond those documented pushes.

   ---------------------------------------------------------------------------
   API
   ---------------------------------------------------------------------------
   PukaAssets.build(id, x, z, opts)
        Build one asset. opts: {ry, spud, variant, ride, interactive, o…}
        Returns a record {id,def,x,z,ry,group?,update?,…} or null.

   PukaAssets.bollardRun(x1,z1,x2,z2,spacing,opts)
        Chain-linked cast-iron bollard run between two points.

   PukaAssets.scatter(ids, region, count, opts)
        Rejection-sample placements inside region {x1,z1,x2,z2} (or 'map').
        opts: {avoidColliders:true, rejectWater:true, footpath:false,
               ry:'random'} — footpath:true snaps each prop onto a random
        street footpath band (uses STREET_SURFACES heights when present).

   PukaAssets.applyLayout(filter)
        Place the curated 116-prop layout across 9 districts:
        'emmet' 'promenade' 'pearse' 'cathedral' 'market' 'park'
        'west-green' 'belleek' 'ridge'  |  'all' (default)
        filter may also be a function(entry)=>boolean.

   PukaAssets.update(dt)
        Animations (flags, bunting, currach bob, heron, cat, swing seats,
        creel physics) + mischief interactions (dash-scatter creatures,
        topple creels) when the game's player P is present.

   PukaAssets.CATALOG           asset metadata (name, ga, blurb, footprint,
                                height, collider tag, spud anchor, snippet)
   PukaAssets.LAYOUT            raw curated layout data
   PukaAssets.records           every placed instance
   PukaAssets.reset()           remove everything the pack added (dev tool)
   PukaAssets.flush()           standalone mode only: returns a THREE.Group of
                                the batched meshes (used by the preview page)

   Standalone use (no game globals): the pack builds its own internal
   batches/materials; call PukaAssets.flush() to get a Group, then
   PukaAssets.update(dt) each frame. GY defaults to 2.4 (configure via
   PukaAssets.configure({GY})).
   ============================================================================ */
window.PukaAssets=(function(){
'use strict';

/* ================= configuration & state ================= */
const CFG={GY:2.4,seed:20261209,interactive:true};
function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
function makeRng(str){let h=1779033703^CFG.seed;for(let i=0;i<str.length;i++){h=Math.imul(h^str.charCodeAt(i),3432918353);h=h<<13|h>>>19;}return mulberry32(h>>>0);}
const rr2=(r,a,b)=>a+r()*(b-a);
const clamp=(v,a,b)=>v<a?a:v>b?b:v;

/* ================= host (game) detection =================
   The game declares its helpers with top-level const/function, which live in
   the shared global lexical environment of classic scripts — so we resolve
   them by name through (direct) eval with silent failure.                 */
const GAME_IDS=['TB','GB','LP','SC','COLL','mapRects','lampSprites','spudSpots','rides',
  'STREET_SURFACES','QUAY_WALKS','GY','HW','col','mapRect','sprite','signTex','addSign',
  'addScore','taskTick','sfx','feathers','sparkles','splashes','floater','toast','P','S',
  'groundYAt','evaluateStreetSurface','TEX_GLOW'];
let _hostCache=null,_hostChecked=false;
function host(){
  if(_hostChecked)return _hostCache;
  _hostChecked=true;
  if(typeof THREE==='undefined')return _hostCache=null;
  const h={};
  const bridge=(typeof window!=='undefined')?window.__PUKA_HOST:null;
  if(bridge){
    for(const n of GAME_IDS){
      if(!(n in bridge))continue;
      Object.defineProperty(h,n,{get:()=>bridge[n],enumerable:true,configurable:true});
    }
  }else{
    for(const n of GAME_IDS){try{h[n]=eval(n);}catch(e){/* not declared */}}
  }
  // require the essentials before treating this as the game environment
  _hostCache=(h.TB&&h.SC&&h.col)?h:null;
  return _hostCache;
}

/* ================= standalone fallbacks ================= */
function softTex(inner,outer){
  const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d');
  const g=x.createRadialGradient(32,32,2,32,32,30);g.addColorStop(0,inner);g.addColorStop(1,outer);
  x.fillStyle=g;x.fillRect(0,0,64,64);return new THREE.CanvasTexture(c);
}
let TEX_GLOW_LOCAL=null;
function glowTexLocal(){
  if(!TEX_GLOW_LOCAL)TEX_GLOW_LOCAL=softTex('rgba(255,255,255,1)','rgba(255,255,255,0)');
  return TEX_GLOW_LOCAL;
}

/* Minimal re-implementation of the game's vertex-colour Batch (same array
   layout, so flushed geometry is indistinguishable from the game's own). */
function ABatch(){this.p=[];this.n=[];this.c=[];this.i=[];this.v=0;}
ABatch.prototype.geom=function(g,m,col){
  const pos=g.attributes.position,nor=g.attributes.normal,idx=g.index;
  const nm=new THREE.Matrix3().getNormalMatrix(m),v=new THREE.Vector3(),nn=new THREE.Vector3(),c=new THREE.Color(col);
  for(let k=0;k<pos.count;k++){v.fromBufferAttribute(pos,k).applyMatrix4(m);this.p.push(v.x,v.y,v.z);
    nn.fromBufferAttribute(nor,k).applyMatrix3(nm).normalize();this.n.push(nn.x,nn.y,nn.z);this.c.push(c.r,c.g,c.b);}
  if(idx)for(let k=0;k<idx.count;k++)this.i.push(idx.getX(k)+this.v);
  else for(let k=0;k<pos.count;k++)this.i.push(k+this.v);
  this.v+=pos.count;
};
ABatch.prototype.push=function(g,x,y,z,col,ry,rz,rx,sx,sy,sz){
  ry=ry||0;rz=rz||0;rx=rx||0;sx=sx==null?1:sx;sy=sy==null?1:sy;sz=sz==null?1:sz;
  const m=new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz)),new THREE.Vector3(sx,sy,sz));
  this.geom(g,m,col);g.dispose();
};
ABatch.prototype.box=function(w,h,d,x,y,z,col,ry,rz,rx){this.push(new THREE.BoxGeometry(w,h,d),x,y,z,col,ry,rz,rx);};
ABatch.prototype.cyl=function(rt,rb,h,seg,x,y,z,col,ry){this.push(new THREE.CylinderGeometry(rt,rb,h,seg),x,y,z,col,ry||0);};
ABatch.prototype.cone=function(r,h,seg,x,y,z,col,ry){this.push(new THREE.ConeGeometry(r,h,seg),x,y,z,col,ry||0);};
ABatch.prototype.plane=function(w,h,x,y,z,col,ry,rx){this.push(new THREE.PlaneGeometry(w,h),x,y,z,col,ry||0,0,rx||0);};
ABatch.prototype.circle=function(r,x,y,z,col,seg){this.push(new THREE.CircleGeometry(r,seg||14),x,y,z,col,0,0,-Math.PI/2);};
ABatch.prototype.prism=function(w,h,d,x,y,z,col,ry){
  const hw=w/2,hd=d/2;
  const v=[[-hw,0,-hd],[hw,0,-hd],[0,h,-hd],[-hw,0,hd],[hw,0,hd],[0,h,hd]];
  const tris=[[0,2,1],[3,4,5],[0,1,4],[0,4,3],[1,2,5],[1,5,4],[2,0,3],[2,3,5]];
  const pos=[];tris.forEach(t=>t.forEach(i=>pos.push(...v[i])));
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('normal',new THREE.Float32BufferAttribute(new Float32Array(pos.length),3));g.computeVertexNormals();
  this.push(g,x,y,z,col,ry||0);
};
ABatch.prototype.build=function(mat){
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));
  g.setAttribute('normal',new THREE.Float32BufferAttribute(this.n,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(this.c,3));
  g.setIndex(this.i);
  const m=new THREE.Mesh(g,mat);m.frustumCulled=false;return m;
};

/* internal (standalone) batches, colliders, pins */
const _TB=new ABatch(),_GB=new ABatch(),_LP=new ABatch();
const _COLL=[],_PINS=[],_GLOWS=[],_SPUDS=[];
let _standGroup=null;
const records=[],creatures=[],creels=[],flagAnims=[],buntings=[],seats=[],currachs=[];

/* ================= write helpers (route to game or fallback) ================= */
function ctxFor(){
  const h=host();
  const GYv=(h&&h.GY!=null)?h.GY:CFG.GY;
  if(h){
    return{h,game:true,TB:h.TB,GB:h.GB,LP:h.LP,GY:GYv,HW:h.HW||27.5,
      col:(a,b,c,d,e,f,tag)=>h.col(a,b,c,d,e,f,tag),
      mapRect:(a,b,c,d2,cl)=>{if(h.mapRect)h.mapRect(a,b,c,d2,cl);},
      SC:h.SC,
      spr(x,y,z,color,scale,op){
        if(h.sprite&&h.TEX_GLOW){const s=h.sprite(h.TEX_GLOW,color,scale,op==null?0.8:op);s.position.set(x,y,z);h.SC.add(s);if(h.lampSprites)h.lampSprites.push(s);return s;}
        return null;
      }};
  }
  return{h:null,game:false,TB:_TB,GB:_GB,LP:_LP,GY:GYv,HW:27.5,
    col(a,b,c,d,e,f,tag){_COLL.push({x1:Math.min(a,d),y1:Math.min(b,e),z1:Math.min(c,f),x2:Math.max(a,d),y2:Math.max(b,e),z2:Math.max(c,f),tag:tag||''});},
    mapRect(a,b,c,d2,cl){_PINS.push({x1:a,z1:b,x2:c,z2:d2,c:cl});},
    SC:null,
    spr(x,y,z,color,scale,op){
      const m=new THREE.SpriteMaterial({map:glowTexLocal(),color,transparent:true,opacity:op==null?0.8:op,depthWrite:false,blending:THREE.AdditiveBlending});
      const s=new THREE.Sprite(m);s.scale.set(scale,scale,1);s.position.set(x,y,z);
      root().add(s);_GLOWS.push(s);return s;
    }};
}
function root(){if(!_standGroup)_standGroup=new THREE.Group();return _standGroup;}
function sceneAdd(ctx,o){if(ctx.game&&ctx.SC)ctx.SC.add(o);else root().add(o);}
function groundAt(ctx,x,z){
  if(ctx.game&&ctx.h.groundYAt){try{const y=ctx.h.groundYAt(x,z);if(y!=null&&y>-1)return y;}catch(e){}}
  return ctx.GY;
}

/* ================= palette (matches the game's tonal families) ============ */
const C={
  iron:'#1c2620',iron2:'#2a342c',cast:'#20261f',
  wood:'#5a4a3a',woodLight:'#8a6a4a',woodPale:'#a88a5a',
  stoneLime:'#8a8478',stoneLight:'#9a9488',stonePale:'#b8b0a0',
  postGreen:'#1e5a3a',kioskGreen:'#2e5a44',kioskGlass:'#3a4a54',
  rope:'#b8a06a',buoy:'#e8641f',buoyRed:'#ff5a48',
  wicker:'#a8843e',wickerDark:'#8a6a3a',
  tar:'#14181c',canvas:'#26323a',
  heronGrey:'#8a9aa8',heronPale:'#b8c4cc',
  catBlack:'#2e2a28',catTabby:'#8a6a4a',
  gorseGreen:'#3a5a30',gorseGold:'#e8c832',
  hay:'#d8b95a',haySide:'#b89840',
  netWhite:'#e8e4d8',
  mayoGreen:'#2a7a3a',mayoRed:'#c8382a',
  awnA:'#c84a3a',awnB:'#f3e9d6'
};

/* ================= canvas textures ================= */
function canvasTex(w,h,draw){
  const c=document.createElement('canvas');c.width=w;c.height=h;
  draw(c.getContext('2d'),w,h);
  const t=new THREE.CanvasTexture(c);try{t.encoding=THREE.sRGBEncoding;}catch(e){}
  return t;
}
const TEX={};
function lazyTex(name,make){return function(){if(!TEX[name])TEX[name]=make();return TEX[name];};}
const texChecker=lazyTex('checker',()=>canvasTex(64,64,(x)=>{for(let i=0;i<8;i++)for(let j=0;j<8;j++){x.fillStyle=(i+j)%2?'#c84a3a':'#f3e9d6';x.fillRect(i*8,j*8,8,8);}}));
const texStripes=lazyTex('stripes',()=>canvasTex(64,64,(x)=>{for(let i=0;i<8;i++){x.fillStyle=i%2?'#e8e0d0':'#3a6a8a';x.fillRect(i*8,0,8,64);}}));
const texAwning=lazyTex('awning',()=>canvasTex(64,64,(x)=>{for(let i=0;i<8;i++){x.fillStyle=i%2?'#c84a3a':'#f3e9d6';x.fillRect(i*8,0,8,64);}}));
const texHay=lazyTex('hay',()=>canvasTex(64,64,(x)=>{x.fillStyle='#d8b95a';x.fillRect(0,0,64,64);x.strokeStyle='#a8843e';x.lineWidth=2;for(let i=-2;i<9;i++){x.beginPath();x.moveTo(i*9,0);x.lineTo(i*9+12,64);x.stroke();}}));
const texNet=lazyTex('net',()=>canvasTex(64,64,(x)=>{x.clearRect(0,0,64,64);x.strokeStyle='rgba(232,228,216,.9)';x.lineWidth=3;for(let i=0;i<=8;i++){x.beginPath();x.moveTo(i*8,0);x.lineTo(i*8,64);x.stroke();x.beginPath();x.moveTo(0,i*8);x.lineTo(64,i*8);x.stroke();}}));
const texPanel=lazyTex('panel',()=>canvasTex(256,256,(x)=>{
  x.fillStyle='#e8e0cc';x.fillRect(0,0,256,256);
  x.strokeStyle='#2a3a30';x.lineWidth=8;x.strokeRect(4,4,248,248);
  x.fillStyle='#2a3a30';x.font='700 26px "Space Grotesk",Arial';x.textAlign='center';
  x.fillText('BÉAL AN ÁTHA',128,52);
  x.fillStyle='#123a40';x.fillRect(28,72,200,86);
  x.fillStyle='#2a5a66';for(let i=0;i<7;i++){x.beginPath();x.ellipse(36+i*32,100+(i%2)*26,13,5,-.5,0,7);x.fill();}
  x.fillStyle='#8fe34a';x.fillRect(28,158,200,6);
  x.fillStyle='#5a4a3a';x.font='500 15px "Space Grotesk",Arial';
  x.fillText('the Moy salmon river',128,190);
  x.font='italic 500 13px Georgia,serif';x.fillStyle='#7a6a4a';
  x.fillText('an Muaidh · Ballina · Co. Mayo',128,216);
}));
function arrowTex(text,pointRight){
  return canvasTex(256,64,(x)=>{
    x.fillStyle='#2a3a30';x.fillRect(0,0,256,64);
    x.strokeStyle='#f3e9d6';x.lineWidth=3;x.strokeRect(3,3,250,58);
    if(pointRight){x.beginPath();x.moveTo(210,12);x.lineTo(248,32);x.lineTo(210,52);x.closePath();x.fillStyle='#f5b83d';x.fill();}
    else{x.beginPath();x.moveTo(46,12);x.lineTo(8,32);x.lineTo(46,52);x.closePath();x.fillStyle='#f5b83d';x.fill();}
    x.fillStyle='#f3e9d6';x.font='700 21px "Space Grotesk",Arial';x.textAlign='center';x.textBaseline='middle';
    x.fillText(text,128,34,170);
  });
}

/* rotated-offset helper: local (lx,lz) about placement (x,z) with yaw ry */
function ro(ry,lx,lz){const s=Math.sin(ry),c=Math.cos(ry);return{x:lx*c+lz*s,z:-lx*s+lz*c};}

/* ================= shared dynamic-group helpers ================= */
const _matCache={};
function sm(color){ // cached MeshStandardMaterial, matching game look
  const k=color;if(_matCache[k])return _matCache[k];
  return _matCache[k]=new THREE.MeshStandardMaterial({color:new THREE.Color(color),flatShading:true,roughness:0.9});
}
function dmesh(parent,geo,mat,x,y,z,rx,ry,rz){
  const m=new THREE.Mesh(geo,mat);m.position.set(x||0,y||0,z||0);
  if(rx)m.rotation.x=rx;if(ry)m.rotation.y=ry;if(rz)m.rotation.z=rz;
  m.castShadow=true;parent.add(m);return m;
}
function dbox(parent,w,h,d,x,y,z,color,ry,rz,rx){return dmesh(parent,new THREE.BoxGeometry(w,h,d),sm(color),x,y,z,rx||0,ry||0,rz||0);}
function dcyl(parent,rt,rb,h,seg,x,y,z,color,ry){return dmesh(parent,new THREE.CylinderGeometry(rt,rb,h,seg),sm(color),x,y,z,0,ry||0,0);}
function dcone(parent,r,h,seg,x,y,z,color,ry){return dmesh(parent,new THREE.ConeGeometry(r,h,seg),sm(color),x,y,z,0,ry||0,0);}

/* =========================== ASSET BUILDERS ==============================
   Every builder receives (ctx, x, z, ry, o, rng, out) where:
     ctx — routing object (game batches or internal ones)
     x,z — world placement, ry — yaw, o — user options
     rng — seeded random (reproducible per asset+position)
     out — record fields to fill: {spud:[x,y,z]|null, foot, h, collTag}
   Static geometry goes to ctx.TB / ctx.GB / ctx.LP exactly like the game. */

function bBollard(ctx,x,z,ry,o,rng,out){
  const GY=groundAt(ctx,x,z);
  const k=o.iron?C.iron2:C.cast;
  ctx.TB.cyl(0.17,0.2,0.12,8,x,GY+0.06,z,'#2a2a24');
  ctx.TB.cyl(0.13,0.15,0.9,8,x,GY+0.45+0.06,z,k);
  ctx.TB.push(new THREE.SphereGeometry(0.13,8,6),x,GY+0.96+0.06,z,k);
  ctx.TB.cyl(0.132,0.132,0.08,8,x,GY+0.66,z,'#8a8478'); // pale reflect band
  out.h=1.06;out.foot=[0.5,0.5];out.collTag='bollard';
  ctx.col(x-0.2,GY,z-0.2,x+0.2,GY+1.0,z+0.2,'bollard');
  ctx.mapRect(x-0.25,z-0.25,x+0.25,z+0.25,'#2a342c');
}

/* sagged chain between two points (static, into TB) */
function chainRun(ctx,x1,z1,x2,z2,y1,y2){
  const dx=x2-x1,dz=z2-z1,len=Math.hypot(dx,dz),ang=Math.atan2(dx,dz);
  const n=Math.max(3,Math.round(len/0.42));
  for(let i=0;i<=n;i++){
    const t=i/n,sag=Math.sin(t*Math.PI)*0.16*(len>6?0.5:0.3);
    ctx.TB.box(0.055,0.05,0.09,x1+dx*t,y1-sag,z1+dz*t,'#3a3a34',ang);
  }
}

function bHeritageLamp(ctx,x,z,ry,o,rng,out){
  const GY=groundAt(ctx,x,z);
  const P=(lx,lz)=>{const r=ro(ry,lx,lz);return[x+r.x,z+r.z];};
  // fluted cast-iron column with a swan-neck bracket + hanging lantern.
  // Arm segments are boxes long in local X: rz pitches the arm tip up/down,
  // then ry yaws the whole segment — Euler R = Rx·Ry·Rz applies rz first.
  ctx.TB.cyl(0.22,0.28,0.14,8,x,GY+0.07,z,'#1c2620');
  ctx.TB.cyl(0.09,0.13,3.5,8,x,GY+1.85,z,C.cast);
  for(let i=0;i<5;i++)ctx.TB.cyl(0.135,0.135,0.05,8,x,GY+0.5+i*0.62,z,'#2a342c'); // flutes
  const arm=(len,offX,offY,tilt)=>{
    const[wx,wz]=P(offX+len/2*Math.cos(tilt),0);
    ctx.TB.box(len,0.08,0.08,wx,GY+offY+len/2*Math.sin(tilt),wz,C.cast,ry,tilt);
    return[offX+len*Math.cos(tilt),offY+len*Math.sin(tilt)];
  };
  let ax=0,ay=3.7;
  [ax,ay]=arm(0.62,ax,ay,0.5); // out and up
  [ax,ay]=arm(0.5,ax,ay,-0.95); // curling back down
  // hanging lantern below the bracket tip
  const lx=P(ax,0)[0],lz=P(ax,0)[1],ly=GY+ay-0.3;
  ctx.TB.cyl(0.04,0.04,0.28,5,lx,ly+0.36,lz,'#1c2620');
  ctx.TB.box(0.34,0.42,0.34,lx,ly,lz,C.cast);
  ctx.TB.prism(0.42,0.22,0.42,lx,ly+0.21,lz,'#2a342c');
  ctx.GB.box(0.24,0.3,0.24,lx,ly-0.02,lz,'#ffcf6e');
  ctx.GB.box(0.27,0.04,0.27,lx,ly+0.16,lz,'#ffcf6e');
  ctx.TB.push(new THREE.SphereGeometry(0.06,6,5),lx,ly+0.55,lz,'#1c2620');
  ctx.LP.circle(3.2,lx,GY+0.03,lz,'#5a4a20');
  ctx.spr(lx,ly+0.05,lz,0xffb85a,3.2,0.8);
  out.h=4.4;out.foot=[2.6,0.7];out.collTag='lamp';
  ctx.col(x-0.18,GY,z-0.18,x+0.18,GY+3.6,z+0.18,'lamp');
  ctx.mapRect(x-0.3,z-0.3,x+0.3,z+0.3,'#c8a860');
}

function bQuayBench(ctx,x,z,ry,o,rng,out){
  const GY=groundAt(ctx,x,z);
  // cast-iron ends + hardwood slats; local facing is +z (ry rotates)
  const P=(lx,lz)=>{const r=ro(ry,lx,lz);return[x+r.x,z+r.z];};
  const slat=(ly,lz,w,h,d)=>{const[a,b]=P(0,lz);ctx.TB.box(w,h,d,a,GY+ly,b,C.wood,ry);};
  // seat: three slats side by side
  slat(0.46,-0.14,1.9,0.07,0.15);slat(0.46,0.02,1.9,0.07,0.15);slat(0.46,0.18,1.9,0.07,0.15);
  // back: three slats stepping up
  slat(0.58,-0.30,1.9,0.1,0.045);slat(0.72,-0.30,1.9,0.1,0.045);slat(0.86,-0.30,1.9,0.1,0.045);
  // iron ends: leg frame, back post and arm
  [-0.82,0.82].forEach(lx=>{
    const[a,b]=P(lx,0);
    ctx.TB.box(0.07,0.42,0.52,a,GY+0.22,b,C.cast,ry);
    ctx.TB.box(0.07,0.34,0.07,a,GY+0.65,b-0.27,C.cast,ry);
    ctx.TB.box(0.07,0.06,0.34,a,GY+0.8,b-0.14,C.cast,ry); // arm
    ctx.TB.cyl(0.06,0.06,0.36,6,a,GY+0.18,b-0.32,C.cast); // front foot
  });
  out.h=0.86;out.foot=[2.0,0.9];out.collTag='bench';
  const[c1,d1]=P(-0.95,-0.34),[c2,d2]=P(0.95,0.34);
  ctx.col(c1,GY,d1,c2,GY+0.62,d2,'bench');
  ctx.mapRect(c1,d1,c2,d2,'#8a6a4a');
}

function bBikeRack(ctx,x,z,ry,o,rng,out){
  const GY=groundAt(ctx,x,z);
  const P=(lx,lz)=>{const r=ro(ry,lx,lz);return[x+r.x,z+r.z];};
  for(let k=0;k<3;k++){
    const lx=-1.1+k*1.1,[a,b]=P(lx,0);
    // inverted-U: two posts + crossbar
    ctx.TB.cyl(0.045,0.045,0.8,6,a,GY+0.4,b-0.3,C.iron);
    ctx.TB.cyl(0.045,0.045,0.8,6,a,GY+0.4,b+0.3,C.iron);
    const[cb1,cb2]=P(lx,0);ctx.TB.box(0.09,0.09,0.66,cb1,GY+0.8,cb2,C.iron,ry);
  }
  // one propped bike on the middle hoop
  if(o.bike!==false){
    const[a,b]=P(0,0),g=new THREE.Group();
    dbox(g,1.15,0.07,0.07,0,0.62,0,C.iron);          // frame top tube
    dbox(g,0.07,0.5,0.07,0,0.4,0.5,C.iron);
    dbox(g,0.07,0.32,0.07,0,0.42,-0.48,C.iron);
    dbox(g,0.5,0.06,0.06,-0.28,0.44,0.24,C.iron);
    dbox(g,0.4,0.06,0.06,0.3,0.47,0.2,C.iron);
    const wheel=new THREE.TorusGeometry(0.31,0.035,5,14);
    dmesh(g,wheel,sm(C.iron),0,0.31,0.52);
    dmesh(g,wheel,sm(C.iron),0,0.31,-0.5);
    dbox(g,0.09,0.09,0.3,0,0.78,0.62,C.iron);        // saddle-ish
    dbox(g,0.36,0.05,0.05,0,0.84,0.3,C.iron);        // bars
    g.position.set(a,groundAt(ctx,a,b),b);g.rotation.y=ry+rr2(rng,-0.3,0.3);
    g.rotation.z=rr2(rng,0.05,0.14);
    sceneAdd(ctx,g);
  }
  out.h=1.0;out.foot=[2.6,1.4];out.collTag='rack';
  const[c1,d1]=P(-1.35,-0.5),[c2,d2]=P(1.35,0.5);
  ctx.col(c1,GY,d1,c2,GY+0.85,d2,'rack');
  ctx.mapRect(c1,d1,c2,d2,'#6a6a5e');
}

function bPostbox(ctx,x,z,ry,o,rng,out){
  const GY=groundAt(ctx,x,z);
  const P=(lx,lz)=>{const r=ro(ry,lx,lz);return[x+r.x,z+r.z];};
  const[a,b]=P(0,0);
  ctx.TB.cyl(0.30,0.33,1.5,10,a,GY+0.75,b,C.postGreen);
  ctx.TB.cyl(0.31,0.31,0.12,10,a,GY+1.53,b,'#164a30');
  ctx.TB.push(new THREE.SphereGeometry(0.30,10,6),a,GY+1.6,b,C.postGreen);
  ctx.TB.push(new THREE.SphereGeometry(0.09,6,5),a,GY+1.92,b,'#164a30'); // finial
  // aperture plate faces +z locally
  const[ap,az]=P(0,0.33);
  ctx.TB.box(0.34,0.09,0.03,ap,GY+1.12,az,'#164a30',ry);
  ctx.TB.box(0.3,0.05,0.02,ap,GY+1.12,az+0.015,'#0a0a08',ry);
  // small maker plate
  const[mp,mz]=P(0,0.32);
  ctx.TB.box(0.16,0.12,0.02,mp,GY+1.32,mz,'#3a6a52',ry);
  if(o.spud){const[sx,sz]=P(0,0);out.spud=[sx,GY+2.05,sz];}
  out.h=1.95;out.foot=[0.75,0.75];out.collTag='postbox';
  ctx.col(a-0.36,GY,b-0.36,a+0.36,GY+1.85,b+0.36,'postbox');
  ctx.mapRect(a-0.4,b-0.4,a+0.4,b+0.4,C.postGreen);
}

function bPhoneKiosk(ctx,x,z,ry,o,rng,out){
  const GY=groundAt(ctx,x,z);
  const P=(lx,lz)=>{const r=ro(ry,lx,lz);return[x+r.x,z+r.z];};
  const[a,b]=P(0,0),h=2.45;
  ctx.TB.box(1.1,0.12,1.1,a,GY+0.06,b,'#164a30');
  ctx.TB.box(0.98,h,0.98,a,GY+h/2+0.1,b,C.kioskGreen);
  // glazed sides (lit at dusk like the town windows)
  const[gp,gz]=P(0,0.5);ctx.GB.plane(0.72,1.5,gp,GY+1.35,gz,'#ffcf6e',ry);
  const[gp2,gz2]=P(0,-0.5);ctx.GB.plane(0.72,1.5,gp2,GY+1.35,gz2,'#2a3a44',ry+Math.PI);
  const[gp3,gz3]=P(0.5,0);ctx.GB.plane(0.72,1.5,gp3,GY+1.35,gz3,'#ffcf6e',ry-Math.PI/2);
  const[gp4,gz4]=P(-0.5,0);ctx.GB.plane(0.72,1.5,gp4,GY+1.35,gz4,'#ffcf6e',ry+Math.PI/2);
  // crowns + door frame
  ctx.TB.box(1.12,0.3,1.12,a,GY+h+0.22,b,'#164a30');
  ctx.TB.prism(1.2,0.34,1.2,a,GY+h+0.36,b,'#3a6a52');
  const[dp,dz]=P(0,0.5);ctx.TB.box(0.62,1.7,0.05,dp,GY+1.0,dz,'#164a30',ry);
  const[hp,hz]=P(0,0.53);ctx.TB.box(0.44,0.28,0.03,hp,GY+2.05,hz,'#3a6a52',ry);
  const[c1,d1]=P(-0.62,-0.62),[c2,d2]=P(0.62,0.62);
  out.h=2.9;out.foot=[1.4,1.4];out.collTag='kiosk';
  ctx.col(c1,GY,d1,c2,GY+h+0.3,d2,'kiosk');
  ctx.mapRect(c1,d1,c2,d2,C.kioskGreen);
}

function bFingerpost(ctx,x,z,ry,o,rng,out){
  const GY=groundAt(ctx,x,z);
  const P=(lx,lz)=>{const r=ro(ry,lx,lz);return[x+r.x,z+r.z];};
  const[a,b]=P(0,0);
  ctx.TB.cyl(0.09,0.11,3.4,7,a,GY+1.7,b,C.iron);
  ctx.TB.cyl(0.12,0.12,0.1,7,a,GY+0.05,b,C.iron);
  ctx.TB.push(new THREE.SphereGeometry(0.11,7,5),a,GY+3.5,b,'#2a342c');
  const boards=(o.boards&&o.boards.length?o.boards:[
    ['CATHEDRAL',true,-70],['RIDGE POOL',false,-40],['BELLEEK WOODS',true,-10]
  ]).slice(0,3);
  boards.forEach((bd,i)=>{
    const ang=ry+bd[2]*Math.PI/180;
    const t=arrowTex(bd[0],bd[1]);
    const m=new THREE.Mesh(new THREE.PlaneGeometry(1.5,0.375),
      new THREE.MeshBasicMaterial({map:t,toneMapped:false,side:THREE.DoubleSide}));
    m.position.set(a+Math.sin(ang)*0.76,GY+2.9-i*0.5,b+Math.cos(ang)*0.76);m.rotation.y=ang;
    sceneAdd(ctx,m);
    const back=m.clone();back.rotation.y=ang+Math.PI;back.position.x-=Math.sin(ang)*0.01;back.position.z-=Math.cos(ang)*0.01;back.material=m.material;
    sceneAdd(ctx,back);
  });
  out.h=3.55;out.foot=[0.5,0.5];out.collTag='fingerpost';
  ctx.col(a-0.15,GY,b-0.15,a+0.15,GY+3.4,b+0.15,'fingerpost');
  ctx.mapRect(a-0.25,b-0.25,a+0.25,b+0.25,'#b8b0a0');
}

function bInfoPanel(ctx,x,z,ry,o,rng,out){
  const GY=groundAt(ctx,x,z);
  const P=(lx,lz)=>{const r=ro(ry,lx,lz);return[x+r.x,z+r.z];};
  const[p1a,p1b]=P(-0.72,0),[p2a,p2b]=P(0.72,0);
  ctx.TB.cyl(0.05,0.05,1.1,6,p1a,GY+0.55,p1b,C.iron);
  ctx.TB.cyl(0.05,0.05,1.4,6,p2a,GY+0.7,p2b,C.iron);
  const[bx,bz]=P(0,-0.06);
  // board tilted back 12° — group carries yaw, child carries tilt
  const g=new THREE.Group();g.position.set(bx,GY+1.42,bz);g.rotation.y=ry;
  const board=new THREE.Mesh(new THREE.PlaneGeometry(1.66,1.16),
    new THREE.MeshBasicMaterial({map:texPanel(),toneMapped:false}));
  board.rotation.x=-0.2;g.add(board);
  const back=new THREE.Mesh(new THREE.BoxGeometry(1.7,1.2,0.05),sm('#5a4a3a'));
  back.position.z=0.045;back.rotation.x=-0.2;g.add(back);
  sceneAdd(ctx,g);
  const[c1,d1]=P(-0.9,-0.3),[c2,d2]=P(0.9,0.3);
  out.h=1.9;out.foot=[2.0,0.7];out.collTag='panel';
  ctx.col(c1,GY,d1,c2,GY+1.5,d2,'panel');
  ctx.mapRect(c1,d1,c2,d2,'#8a8478');
}

function bLitterBin(ctx,x,z,ry,o,rng,out){
  const GY=groundAt(ctx,x,z);
  ctx.TB.cyl(0.32,0.27,0.85,9,x,GY+0.43,z,o.green?C.postGreen:'#3a4a42');
  ctx.TB.cyl(0.36,0.33,0.1,9,x,GY+0.88,z,'#2a342c');
  ctx.TB.push(new THREE.SphereGeometry(0.33,9,5),x,GY+0.94,z,'#2a342c');
  ctx.TB.box(0.3,0.14,0.06,x,GY+0.62,z+0.3,'#141a16',ry); // aperture faces +z
  ctx.TB.cyl(0.3,0.3,0.05,9,x,GY+0.03,z,'#2a2a24');
  out.h=1.2;out.foot=[0.75,0.75];out.collTag='bin';
  ctx.col(x-0.33,GY,z-0.33,x+0.33,GY+1.0,z+0.33,'bin');
  ctx.mapRect(x-0.35,z-0.35,x+0.35,z+0.35,'#5a6a5e');
}

function bMooringPost(ctx,x,z,ry,o,rng,out){
  const GY=groundAt(ctx,x,z);
  // squat iron mooring bollard (double-horn) with a coiled rope
  ctx.TB.cyl(0.2,0.24,0.14,8,x,GY+0.07,z,'#242a22');
  ctx.TB.cyl(0.13,0.16,0.34,8,x,GY+0.25,z,'#242a22');
  ctx.TB.box(0.1,0.1,0.3,x-0.14,GY+0.44,z,'#242a22');
  ctx.TB.box(0.1,0.1,0.3,x+0.14,GY+0.44,z,'#242a22');
  for(let i=0;i<3;i++)ctx.TB.cyl(0.22+i*0.045,0.22+i*0.045,0.05,8,x,GY+0.08+i*0.05,z+0.18,C.rope);
  out.h=0.55;out.foot=[0.6,0.6];out.collTag='mooring';
  ctx.col(x-0.26,GY,z-0.26,x+0.26,GY+0.5,z+0.26,'mooring');
  ctx.mapRect(x-0.3,z-0.3,x+0.3,z+0.3,'#3a4a42');
}

function bLifebuoy(ctx,x,z,ry,o,rng,out){
  const GY=groundAt(ctx,x,z);
  const P=(lx,lz)=>{const r=ro(ry,lx,lz);return[x+r.x,z+r.z];};
  const[a,b]=P(0,0);
  ctx.TB.cyl(0.06,0.08,1.3,7,a,GY+0.65,b,'#e8e4d8');
  ctx.TB.cyl(0.1,0.1,0.1,7,a,GY+1.34,b,'#e8e4d8');
  // orange ring torus on the pole
  const ring=new THREE.Mesh(new THREE.TorusGeometry(0.26,0.055,7,16),sm(C.buoyRed));
  const[rpx,rpz]=P(0,0.16);
  ring.position.set(rpx,GY+1.05,rpz);ring.rotation.x=0;ring.rotation.y=ry;
  sceneAdd(ctx,ring);
  // little hook box
  ctx.TB.box(0.08,0.2,0.08,a,GY+1.22,b,'#e8e4d8',ry);
  out.h=1.45;out.foot=[0.6,0.6];out.collTag='lifebuoy';
  ctx.col(a-0.12,GY,b-0.12,a+0.12,GY+1.3,b+0.12,'lifebuoy');
  ctx.mapRect(a-0.2,b-0.2,a+0.2,b+0.2,C.buoyRed);
}

function bDeckChair(ctx,x,z,ry,o,rng,out){
  const GY=groundAt(ctx,x,z);
  const P=(lx,lz)=>{const r=ro(ry,lx,lz);return[x+r.x,z+r.z];};
  const shade=['#3a6a8a','#c84a3a','#2a6a5a'][o.variant!=null?o.variant:(rng()*3|0)];
  // frame: two side rails + seat canvas tilted, back canvas
  [[-0.32],[0.32]].forEach(([lx])=>{
    const[a,b]=P(lx,0);
    ctx.TB.box(0.05,0.05,1.0,a,GY+0.32,b,C.woodLight,ry);
    ctx.TB.box(0.05,0.05,0.62,a,GY+0.52,b+0.18,C.woodLight,ry,0,0.4);
  });
  const c1z=P(-0.32,-0.34),c2z=P(0.32,0.34);
  const[c1x,c1zz]=c1z,[c2x,c2zz]=c2z;
  // canvas seat + back (striped) — group carries yaw, children carry tilt
  const tex=texStripes();
  const g=new THREE.Group();g.position.set(x,GY,z);g.rotation.y=ry;
  const seat=new THREE.Mesh(new THREE.PlaneGeometry(0.6,1.0),new THREE.MeshStandardMaterial({map:tex,side:THREE.DoubleSide,roughness:1}));
  seat.position.set(0,0.4,-0.02);seat.rotation.x=-Math.PI/2+0.12;g.add(seat);
  const back=new THREE.Mesh(new THREE.PlaneGeometry(0.6,0.72),seat.material);
  back.position.set(0,0.68,0.44);back.rotation.x=-0.55;g.add(back);
  sceneAdd(ctx,g);
  out.h=0.95;out.foot=[0.75,1.1];out.collTag='chair';
  ctx.col(c1x,GY,c1zz-0.1,c2x,GY+0.75,c2zz+0.1,'chair');
  ctx.mapRect(c1x,c1zz-0.1,c2x,c2zz+0.1,shade);
}

function bAnglerRest(ctx,x,z,ry,o,rng,out){
  const GY=groundAt(ctx,x,z);
  const P=(lx,lz)=>{const r=ro(ry,lx,lz);return[x+r.x,z+r.z];};
  // two rods resting on fork sticks, tips high; a keep-net bucket
  for(let k=0;k<2;k++){
    const lx=-0.4+k*0.8;
    const[fa,fb]=P(lx,0.35),[ta,tb]=P(lx+rr2(rng,-0.15,0.15),-1.3);
    ctx.TB.cyl(0.03,0.035,0.5,5,fa,GY+0.25,fb,'#8a8478');      // fork stick
    const dx=ta-fa,dz=tb-fb,len=Math.hypot(dx,dz);
    // rod as two segments with a gentle bend (rz pitches the long-z box, ry yaws)
    ctx.TB.box(0.035,0.035,len*0.6,(fa*0.7+ta*0.3),GY+0.8,(fb*0.7+tb*0.3),k?'#3a2a20':'#4a3a2c',Math.atan2(dx,dz),0,0.42);
    ctx.TB.box(0.03,0.03,len*0.6,(fa*0.3+ta*0.7),GY+1.5,(fb*0.3+tb*0.7),k?'#3a2a20':'#4a3a2c',Math.atan2(dx,dz),0,0.62);
    // reel
    const[ra,rb]=P(lx+0.12,0.28);
    ctx.TB.cyl(0.07,0.07,0.05,7,ra,GY+0.52,rb,'#b8a06a',Math.PI/2);
  }
  const[na,nb]=P(0.55,0.1);
  ctx.TB.cyl(0.22,0.18,0.4,7,na,GY+0.2,nb,'#2e6a6a'); // keep-net bucket
  ctx.TB.circle(0.2,na,GY+0.42,nb,'#1a4a4a',8);
  out.h=2.1;out.foot=[2.2,1.8];out.collTag='angler';
  const[c1,d1]=P(-0.9,-0.4),[c2,d2]=P(0.9,0.6);
  ctx.col(c1,GY,d1,c2,GY+0.5,d2,'angler');
  ctx.mapRect(c1,d1,c2,d2,'#6a6a5e');
}

function bPicnicTable(ctx,x,z,ry,o,rng,out){
  const GY=groundAt(ctx,x,z);
  const P=(lx,lz)=>{const r=ro(ry,lx,lz);return[x+r.x,z+r.z];};
  const top=new THREE.Mesh(new THREE.BoxGeometry(1.9,0.08,0.9),sm(C.wood));
  const[tx,tz]=P(0,0);top.position.set(tx,GY+0.78,tz);top.rotation.y=ry;top.castShadow=true;
  sceneAdd(ctx,top);
  [[-1.55],[1.55]].forEach(([lz])=>{
    const[bx,bz]=P(0,lz/2);
    const seat=new THREE.Mesh(new THREE.BoxGeometry(1.9,0.06,0.28),sm(C.wood));
    seat.position.set(bx,GY+0.46,bz);seat.rotation.y=ry;seat.castShadow=true;sceneAdd(ctx,seat);
  });
  [[-0.75,-0.55],[0.75,-0.55],[-0.75,0.55],[0.75,0.55]].forEach(([lx,lz])=>{
    const[a,b]=P(lx,lz);
    ctx.TB.cyl(0.07,0.07,0.78,6,a,GY+0.39,b,C.wood); // legs
  });
  // A-frame braces
  [[-0.62,0],[0.62,0]].forEach(([lx])=>{
    const[a,b]=P(lx,0);
    ctx.TB.box(0.09,0.08,1.9,a,GY+0.62,b,C.woodLight,ry+Math.PI/2);
  });
  out.h=0.82;out.foot=[2.0,3.4];out.collTag='picnic';
  const[c1,d1]=P(-1.0,-1.7),[c2,d2]=P(1.0,1.7);
  ctx.col(c1,GY,d1,c2,GY+0.85,d2,'picnic');
  ctx.mapRect(c1,d1,c2,d2,'#8a6a4a');
}

function bGaaGoal(ctx,x,z,ry,o,rng,out){
  const GY=groundAt(ctx,x,z);
  const P=(lx,lz)=>{const r=ro(ry,lx,lz);return[x+r.x,z+r.z];};
  const W=6.5,H=2.5,postH=3.6;
  [[-W/2],[W/2]].forEach(([lx])=>{
    const[a,b]=P(lx,0);
    ctx.TB.cyl(0.09,0.1,postH,7,a,GY+postH/2,b,'#e8e4d8');
    ctx.TB.cyl(0.12,0.12,0.06,7,a,GY+postH+0.03,b,mayRed(C));
  });
  const[cb1,cb2]=P(0,0);
  ctx.TB.box(0.15,0.15,W,cb1,GY+H,cb2,C.netWhite,ry);
  // net: back + sides + roof planes — group carries yaw, children carry pitch
  const netMat=new THREE.MeshBasicMaterial({map:texNet(),transparent:true,side:THREE.DoubleSide,depthWrite:false,opacity:0.85});
  const mk=(w,h,lx,ly,lz,pitch,yaw)=>{
    const[a,b]=P(lx,lz);
    const g=new THREE.Group();g.position.set(a,GY+ly,b);g.rotation.y=ry;
    const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),netMat);
    if(pitch)m.rotation.x=pitch;if(yaw)m.rotation.y=yaw;g.add(m);sceneAdd(ctx,g);
  };
  mk(W,H,0,H/2,1.6,0,0);               // back net
  mk(1.6,H,-W/2,H/2,0.8,0,Math.PI/2);  // left side net
  mk(1.6,H,W/2,H/2,0.8,0,Math.PI/2);   // right side net
  mk(W,1.6,0,H+0.8,0.8,-Math.PI/2,0);  // roof net
  out.h=3.7;out.foot=[6.8,2.0];out.collTag='goal';
  const[c1,d1]=P(-W/2-0.2,-1.7),[c2,d2]=P(W/2+0.2,0.2);
  ctx.col(c1,GY,d1,c2,GY+H,d2,'goal');
  ctx.mapRect(c1,d1,c2,d2,'#e8e4d8');
}
function mayRed(pal){return pal.mayoRed;}

function bHayBale(ctx,x,z,ry,o,rng,out){
  const GY=groundAt(ctx,x,z);
  const g=new THREE.Group();
  const mat=new THREE.MeshStandardMaterial({map:texHay(),flatShading:true,roughness:1});
  const bale=new THREE.Mesh(new THREE.CylinderGeometry(0.75,0.75,1.2,12),mat);
  bale.rotation.z=Math.PI/2;bale.position.y=0.75;
  bale.castShadow=true;g.add(bale);
  const end=new THREE.Mesh(new THREE.CircleGeometry(0.74,12),sm(C.haySide));
  end.position.x=0.61;end.rotation.y=Math.PI/2;g.add(end);
  const end2=end.clone();end2.position.x=-0.61;end2.rotation.y=-Math.PI/2;g.add(end2);
  g.position.set(x,GY,z);g.rotation.y=ry;
  sceneAdd(ctx,g);
  if(o.spud)out.spud=[x,GY+1.85,z];
  out.h=1.5;out.foot=[1.6,1.6];out.collTag='bale';
  ctx.col(x-0.85,GY,z-0.85,x+0.85,GY+1.5,z+0.85,'bale');
  ctx.mapRect(x-0.9,z-0.9,x+0.9,z+0.9,C.hay);
}

function bGorse(ctx,x,z,ry,o,rng,out){
  const GY=groundAt(ctx,x,z);
  const s=o.scale||rr2(rng,0.8,1.35);
  const n=2+(rng()*2|0);
  for(let i=0;i<n;i++){
    const dx=rr2(rng,-0.5,0.5)*s,dz=rr2(rng,-0.5,0.5)*s,r=(0.55+rng()*0.45)*s;
    ctx.TB.push(new THREE.IcosahedronGeometry(r,0),x+dx,GY+r*0.75,z+dz,C.gorseGreen,rr2(rng,0,6.3));
  }
  // golden blossoms
  for(let i=0;i<7;i++){
    const dx=rr2(rng,-0.7,0.7)*s,dz=rr2(rng,-0.7,0.7)*s;
    ctx.TB.push(new THREE.SphereGeometry(0.07,5,4),x+dx,GY+rr2(rng,0.5,1.0)*s,z+dz,C.gorseGold);
  }
  out.h=1.4*s;out.foot=[1.6*s,1.6*s];out.collTag=null;
  ctx.mapRect(x-0.9*s,z-0.9*s,x+0.9*s,z+0.9*s,'#6a8a3a');
}

function bFairyRing(ctx,x,z,ry,o,rng,out){
  const GY=groundAt(ctx,x,z);
  const n=o.sparse?5:8,r0=o.radius||1.3;
  for(let k=0;k<n;k++){
    const a=k/n*Math.PI*2+rr2(rng,-0.2,0.2);
    const mx=x+Math.cos(a)*r0*rr2(rng,0.85,1.15),mz=z+Math.sin(a)*r0*rr2(rng,0.85,1.15);
    const hgt=rr2(rng,0.35,0.6),cc=[['#c8506a','#e8dcc8'],['#d89030','#e8dcc8'],['#b06be0','#e8dcc8']][k%3];
    ctx.TB.cyl(0.1,0.14,hgt,6,mx,GY+hgt/2,mz,cc[1]);
    ctx.TB.cone(0.24,0.3,7,mx,GY+hgt+0.13,mz,cc[0]);
  }
  // tiny fairy door on a stone
  const da=rr2(rng,0,6.3),ddx=x+Math.cos(da)*r0*1.25,ddz=z+Math.sin(da)*r0*1.25;
  ctx.TB.box(0.5,0.4,0.45,ddx,GY+0.2,ddz,'#7a746a');
  ctx.TB.box(0.26,0.32,0.05,ddx,GY+0.26,ddz+0.22,'#8a6a3a');
  ctx.TB.push(new THREE.SphereGeometry(0.035,5,4),ddx+0.08,GY+0.26,ddz+0.26,C.gorseGold);
  ctx.spr(x,GY+0.7,z,0x8fe34a,2.0,0.45);
  ctx.LP.circle(1.2,x,GY+0.04,z,'#3a5a20');
  out.h=0.9;out.foot=[2.8,2.8];out.collTag=null;
  ctx.mapRect(x-r0-0.3,z-r0-0.3,x+r0+0.3,z+r0+0.3,'#b06be0');
}

function bIceCreamCart(ctx,x,z,ry,o,rng,out){
  const GY=groundAt(ctx,x,z);
  const P=(lx,lz)=>{const r=ro(ry,lx,lz);return[x+r.x,z+r.z];};
  const g=new THREE.Group();
  const[bx,bz]=P(0,0);
  // body
  dbox(g,1.6,1.0,0.9,0,1.15,0,'#e8e0d0');
  dbox(g,1.62,0.12,0.92,0,1.7,0,'#c85040');
  dbox(g,1.0,0.5,0.06,0,1.1,0.47,'#2a3a30'); // serving hatch
  dbox(g,1.1,0.05,0.5,0,1.32,0.3,'#e8e0d0'); // counter
  // wheels (cart stands still)
  [[-0.62,0.42],[0.62,0.42],[-0.62,-0.42],[0.62,-0.42]].forEach(([wx,wz])=>{
    dmesh(g,new THREE.CylinderGeometry(0.3,0.3,0.12,10),sm('#5a1a14'),wx,0.3,wz,Math.PI/2,0,0);
  });
  // striped awning on poles
  const awn=new THREE.Mesh(new THREE.PlaneGeometry(2.0,1.1),new THREE.MeshStandardMaterial({map:texAwning(),side:THREE.DoubleSide,roughness:1}));
  awn.position.set(0,2.25,0.18);awn.rotation.x=-0.5;g.add(awn);
  dbox(g,0.06,1.3,0.06,-0.85,1.95,0.4,'#5a4a3a');
  dbox(g,0.06,1.3,0.06,0.85,1.95,0.4,'#5a4a3a');
  // cones on the counter
  for(let i=0;i<3;i++)dcone(g,0.09,0.24,6,-0.3+i*0.3,1.48,0.28,'#d8a860');
  // little bell
  dcyl(g,0.05,0.05,0.1,6,0.62,1.95,0.44,C.gold||'#f5b83d');
  g.position.set(bx,groundAt(ctx,bx,bz),bz);g.rotation.y=ry;
  sceneAdd(ctx,g);
  if(o.spud){const[sx,sz]=P(0,0.18);out.spud=[sx,GY+2.75,sz];}
  out.h=2.8;out.foot=[2.0,1.3];out.collTag='cart';
  const[c1,d1]=P(-1.0,-0.55),[c2,d2]=P(1.0,0.55);
  ctx.col(c1,GY,d1,c2,GY+1.8,d2,'cart');
  ctx.mapRect(c1,d1,c2,d2,'#c85040');
}

function bLightPole(ctx,x,z,ry,o,rng,out){
  const GY=groundAt(ctx,x,z);
  const P=(lx,lz)=>{const r=ro(ry,lx,lz);return[x+r.x,z+r.z];};
  const[a,b]=P(0,0);
  ctx.TB.cyl(0.07,0.1,4.6,7,a,GY+2.3,b,C.cast);
  // T crossbar
  ctx.TB.box(2.2,0.09,0.09,a,GY+4.62,b,C.cast,ry);
  // two sagging bulb strings off the crossbar
  [[1.0],[-1.0]].forEach(([side])=>{
    for(let i=0;i<5;i++){
      const t=i/4;
      const lx=side*(1.0-t*0.9),sag=Math.sin(t*Math.PI)*0.35;
      const[wx,wz]=P(lx,0);
      ctx.GB.push(new THREE.SphereGeometry(0.07,6,5),wx,GY+4.5-sag,wz,'#ffcf6e');
      if(i%2===0)ctx.spr(wx,GY+4.5-sag,wz,0xffb85a,0.9,0.5);
    }
  });
  ctx.LP.circle(2.6,a,GY+0.03,b,'#5a4a20');
  out.h=4.8;out.foot=[0.4,0.4];out.collTag='lamp';
  ctx.col(a-0.14,GY,b-0.14,a+0.14,GY+4.6,b+0.14,'lamp');
  ctx.mapRect(a-0.25,b-0.25,a+0.25,b+0.25,'#c8a860');
}

/* ---------------- dynamic: currach (rideable) ---------------- */
function bCurrach(ctx,x,z,ry,o,rng,out){
  const g=new THREE.Group();
  // tarred-canvas hull with upturned bow & stern
  dbox(g,1.15,0.5,3.2,0,0.35,0,C.tar);
  const bow=dmesh(g,new THREE.ConeGeometry(0.58,1.3,4),sm(C.tar),0,0.55,2.0,Math.PI/2,Math.PI/4,0.35);
  const stern=dmesh(g,new THREE.ConeGeometry(0.58,1.1,4),sm(C.tar),0,0.5,-1.95,-Math.PI/2,Math.PI/4,-0.35);
  // gunwale rail + thwarts
  dbox(g,1.3,0.09,3.6,0,0.62,0,C.wood);
  dbox(g,1.05,0.07,0.38,0,0.62,0.55,C.woodLight);
  dbox(g,1.05,0.07,0.38,0,0.62,-0.7,C.woodLight);
  // oars laid across
  dbox(g,0.06,0.06,2.6,-0.3,0.68,0.4,'#8a8478',0.2,0,0.03);
  dbox(g,0.06,0.06,2.6,0.28,0.68,-0.3,'#8a8478',-0.15,0,-0.03);
  // rope coil on the bow
  dcyl(g,0.16,0.16,0.05,8,0.3,0.68,1.1,C.rope);
  dcyl(g,0.11,0.11,0.05,8,0.3,0.71,1.1,C.rope);
  const waterY=o.waterY!=null?o.waterY:0.32;
  g.position.set(x,waterY,z);g.rotation.y=ry;
  sceneAdd(ctx,g);
  const rec={g,x0:x,z0:z,waterY,ph:rr2(rng,0,9)};
  currachs.push(rec);
  // register as a rideable mover in the game
  if(ctx.game&&ctx.h.rides&&o.ride!==false){
    const V=THREE.Vector3;
    const ride={name:'Currach',g,blob:null,
      path:[[x-2.0,z+0.6],[x+2.0,z-0.6]],seg:0,t:0,dir:1,speed:0.45,dwell:1.2,
      half:[0.85,2.5],roof:0.66,pos:new V(x,waterY,z),prev:new V(x,waterY,z),delta:new V(),
      kind:'currach',water:true,horn:()=>{const hh=host();if(hh&&hh.sfx&&hh.sfx.horn)hh.sfx.horn();}};
    ctx.h.rides.push(ride);rec.ride=ride;
  }
  if(o.spud){const p=ro(ry,0,1.6);out.spud=[x+p.x,waterY+1.05,z+p.z];}
  out.h=1.1;out.foot=[2.6,5.0];out.collTag='currach(ride)';
  ctx.mapRect(x-2.4,z-1.2,x+2.4,z+1.2,C.tar);
}

/* ---------------- dynamic: creel stack (toppleable) ---------------- */
function bCreelStack(ctx,x,z,ry,o,rng,out){
  const n=o.count||4+(rng()*2|0);
  const stack={toppled:false,crates:[],x,z};
  const geo=new THREE.BoxGeometry(0.62,0.55,0.62);
  for(let k=0;k<n;k++){
    const m=new THREE.Mesh(geo,sm(k%2?C.wicker:C.wickerDark));
    const row=k%2,lvl=Math.floor(k/2);
    const ox=(row?0.4:-0.4),px=x+ox+rr2(rng,-0.06,0.06),pz=z+rr2(rng,-0.1,0.1),py=groundAt(ctx,x,z)+0.28+lvl*0.56;
    m.position.set(px,py,pz);m.rotation.y=rr2(rng,-0.12,0.12);
    m.castShadow=true;sceneAdd(ctx,m);
    const cr={m,x0:px,y0:py,z0:pz,vel:new THREE.Vector3(),ang:0,angV:0,active:false,half:0.33,stack};
    stack.crates.push(cr);creels.push(cr);
  }
  out.h=0.28+Math.ceil(n/2)*0.56;out.foot=[1.6,1.2];out.collTag=null;
  ctx.mapRect(x-0.9,z-0.7,x+0.9,z+0.7,C.wicker);
}

/* ---------------- dynamic: bunting run ---------------- */
function bBunting(ctx,x,z,ry,o,rng,out){
  const len=o.len||14;
  const P=(lx,lz)=>{const r=ro(ry,lx,lz);return[x+r.x,z+r.z];};
  const g=new THREE.Group();
  const[px,pz]=P(0,0);
  g.position.set(px,groundAt(ctx,px,pz),pz);g.rotation.y=ry;
  // end poles
  dbox(g,0.12,4.0,0.12,0,2.0,0,'#5a4a3a');
  dbox(g,0.12,4.0,0.12,0,2.0,len,'#5a4a3a');
  dcone(g,0.1,0.3,4,0,4.15,0,'#c85040');dcone(g,0.1,0.3,4,0,4.15,len,'#2a6a5a');
  // catenary: sagged sample points
  const nSeg=Math.max(10,Math.round(len/0.5));
  const pts=[];
  for(let i=0;i<=nSeg;i++){
    const t=i/nSeg;
    pts.push([0,3.8-Math.sin(t*Math.PI)*0.55,t*len]);
  }
  // visible string: short boxes along the sag
  const stringMat=sm('#3a3a34');
  for(let i=1;i<pts.length;i++){
    const a=pts[i-1],b=pts[i];
    const dy=b[1]-a[1],dz=b[2]-a[2],L=Math.hypot(dy,dz);
    const m=new THREE.Mesh(new THREE.BoxGeometry(0.05,0.05,L*1.02),stringMat);
    m.position.set((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2);
    m.rotation.x=-Math.atan2(dy,dz); // pitch in the y-z sag plane
    g.add(m);
  }
  // triangular pennant flags, hung from their top edge so flutter pivots there
  const cols=['#f5b83d','#ff5a48','#2e8f8a','#b06be0','#8fe34a'];
  const flagGeo=new THREE.PlaneGeometry(0.46,0.34);
  flagGeo.translate(0,-0.17,0); // pivot at the top edge
  const flags=[];
  let fi=0;
  for(let i=1;i<pts.length-1;i+=2){
    const p=pts[i];
    const f=new THREE.Mesh(flagGeo,
      new THREE.MeshStandardMaterial({color:cols[(i>>1)%cols.length],side:THREE.DoubleSide,flatShading:true,roughness:1}));
    f.position.set(p[0],p[1]+0.02,p[2]);
    f.rotation.y=(fi%2?0.42:-0.42); // angled alternately so the run reads from any view
    g.add(f);flags.push(f);fi++;
  }
  sceneAdd(ctx,g);
  buntings.push({g,flags,ph:rr2(rng,0,9)});
  out.h=4.3;out.foot=[0.6,len+0.6];out.collTag='bunting pole';
  const[c1,d1]=P(-0.15,-0.15),[c2,d2]=P(0.15,len+0.15);
  ctx.col(c1,groundAt(ctx,c1,d1),d1,c2,groundAt(ctx,c1,d1)+4.0,d2,'bunting');
  ctx.mapRect(c1,d1,c2,d2,'#f5b83d');
}

/* ---------------- dynamic: festival flag ---------------- */
function bFestivalFlag(ctx,x,z,ry,o,rng,out){
  const g=new THREE.Group();
  const pole=dcyl(g,0.05,0.07,4.2,6,0,2.1,0,C.iron);
  const col=o.color||(rng()<0.5?C.mayoRed:C.mayoGreen);
  const pen=new THREE.Mesh(new THREE.PlaneGeometry(1.05,0.4),
    new THREE.MeshStandardMaterial({color:col,side:THREE.DoubleSide,flatShading:true,roughness:1}));
  pen.position.set(0.55,3.9,0);g.add(pen);
  g.position.set(x,groundAt(ctx,x,z),z);g.rotation.y=ry;
  sceneAdd(ctx,g);
  flagAnims.push({m:pen,g,base:0,ph:rr2(rng,0,9)});
  out.h=4.3;out.foot=[0.4,0.4];out.collTag='flagpole';
  ctx.col(x-0.1,groundAt(ctx,x,z),z-0.1,x+0.1,groundAt(ctx,x,z)+4.2,z+0.1,'flagpole');
  ctx.mapRect(x-0.15,z-0.15,x+0.15,z+0.15,col);
}

/* ---------------- dynamic: swing set ---------------- */
function bSwingSet(ctx,x,z,ry,o,rng,out){
  const g=new THREE.Group();
  const GY=groundAt(ctx,x,z);
  // A-frame legs + top bar
  [[-1.4],[1.4]].forEach(([lx])=>{
    dbox(g,0.1,2.6,0.1,lx*0.55,1.3,-0.9,C.mayoGreen,0,0,0.42);
    dbox(g,0.1,2.6,0.1,lx*0.55,1.3,0.9,C.mayoGreen,0,0,-0.42);
    dbox(g,0.08,0.5,0.08,lx*0.27,0.3,0,C.mayoGreen);
  });
  dbox(g,3.4,0.12,0.12,0,2.55,0,C.mayoGreen);
  dbox(g,3.4,0.06,0.06,0,2.44,0,'#e8e4d8');
  // two seats on chain pivots
  const pendulums=[];
  [-0.85,0.85].forEach((sx,i)=>{
    const piv=new THREE.Group();piv.position.set(sx,2.5,0);g.add(piv);
    dbox(piv,0.03,1.7,0.03,-0.24,0.85,0,'#9a9488');
    dbox(piv,0.03,1.7,0.03,0.24,0.85,0,'#9a9488');
    dbox(piv,0.62,0.06,0.3,0,0.0,0,C.woodLight);
    pendulums.push(piv);seats.push({g:piv,ph:i*2.1+rr2(rng,0,3)});
  });
  g.position.set(x,GY,z);g.rotation.y=ry;
  sceneAdd(ctx,g);
  out.h=2.7;out.foot=[3.6,2.2];out.collTag='swing';
  const p=ro(ry,-1.8,-1.1),q=ro(ry,1.8,1.1);
  ctx.col(x+p.x,GY,z+p.z,x+q.x,GY+2.0,z+q.z,'swing');
  ctx.mapRect(x+p.x,z+p.z,x+q.x,z+q.z,C.mayoGreen);
}

/* ---------------- creatures: heron ---------------- */
function bHeron(ctx,x,z,ry,o,rng,out){
  const g=new THREE.Group();
  const body=dmesh(g,new THREE.SphereGeometry(0.26,8,6),sm(C.heronGrey),0,1.02,0);
  body.scale.set(0.8,0.75,1.5);
  const neck=new THREE.Group();neck.position.set(0,1.1,0.3);g.add(neck);
  dbox(neck,0.07,0.62,0.07,0,0.31,0.06,C.heronGrey,0,0,-0.22);
  const headG=new THREE.Group();headG.position.set(0,0.62,0.16);neck.add(headG);
  dmesh(headG,new THREE.SphereGeometry(0.09,7,5),sm(C.heronPale),0,0,0);
  dcone(headG,0.035,0.34,4,0,0.0,0.2,'#d8a838',Math.PI/2);
  const crest=dmesh(headG,new THREE.ConeGeometry(0.04,0.22,4),sm(C.heronGrey),0,0.06,-0.12,-2.4);
  // folded wings + legs
  dbox(g,0.1,0.34,0.7,-0.2,1.08,-0.1,C.heronGrey,0,0,0.35);
  dbox(g,0.1,0.34,0.7,0.2,1.08,-0.1,C.heronGrey,0,0,-0.35);
  dcyl(g,0.018,0.018,0.66,4,-0.09,0.35,0.05,'#c8a048');dcyl(g,0.018,0.018,0.66,4,0.09,0.35,0.05,'#c8a048');
  // flight wings (hidden until startled)
  const wingGeo=new THREE.PlaneGeometry(0.95,0.4);
  const wL=new THREE.Mesh(wingGeo,new THREE.MeshStandardMaterial({color:0xb8c4cc,side:THREE.DoubleSide,flatShading:true}));
  const wR=wL.clone();
  wL.position.set(-0.5,1.15,0);wL.rotation.z=0.4;wR.position.set(0.5,1.15,0);wR.rotation.z=-0.4;
  wL.visible=wR.visible=false;g.add(wL,wR);
  const y0=o.waterY!=null?o.waterY:groundAt(ctx,x,z);
  g.position.set(x,y0,z);g.rotation.y=ry;
  sceneAdd(ctx,g);
  creatures.push({kind:'heron',g,neck,headG,wL,wR,x0:x,z0:z,y0,ph:rr2(rng,0,9),flee:0,fx:0,fz:1,fly:0,active:true});
  out.h=1.6;out.foot=[0.6,0.9];out.collTag=null;
  ctx.mapRect(x-0.4,z-0.4,x+0.4,z+0.4,'#8a9aa8');
}

/* ---------------- creatures: cat ---------------- */
function bCat(ctx,x,z,ry,o,rng,out){
  const g=new THREE.Group();
  const col=o.color||(rng()<0.5?C.catBlack:C.catTabby);
  const body=dmesh(g,new THREE.SphereGeometry(0.22,7,5),sm(col),0,0.26,0);body.scale.set(0.85,0.85,1.15);
  const head=dmesh(g,new THREE.SphereGeometry(0.13,7,5),sm(col),0,0.48,0.18);
  dcone(g,0.05,0.14,4,-0.07,0.62,0.16,col,0,0,0.3);
  dcone(g,0.05,0.14,4,0.07,0.62,0.16,col,0,0,-0.3);
  // eyes (green glint like the púka's)
  const eyeM=new THREE.MeshBasicMaterial({color:0x8fe34a,toneMapped:false});
  const eG=new THREE.SphereGeometry(0.02,5,4);
  const e1=new THREE.Mesh(eG,eyeM);e1.position.set(-0.05,0.5,0.29);g.add(e1);
  const e2=new THREE.Mesh(eG,eyeM);e2.position.set(0.05,0.5,0.29);g.add(e2);
  const tail=dmesh(g,new THREE.CylinderGeometry(0.02,0.03,0.5,5),sm(col),0,0.34,-0.26,-1.1);
  tail.rotation.x=-1.15; // curled up at rest
  const y0=groundAt(ctx,x,z);
  g.position.set(x,y0,z);g.rotation.y=ry;
  sceneAdd(ctx,g);
  creatures.push({kind:'cat',g,tail,head,x0:x,z0:z,y0,ph:rr2(rng,0,9),flee:0,fx:0,fz:1,active:true});
  out.h=0.62;out.foot=[0.5,0.8];out.collTag=null;
  ctx.mapRect(x-0.3,z-0.3,x+0.3,z+0.3,'#8a6a4a');
}

/* ================= CATALOG (metadata for gallery & docs) ================= */
const CATALOG={
  bollard:{name:'Cast-iron bollard',ga:'Post Cosáin',cat:'Streetscape',blurb:'Quayside cast-iron bollard with a pale reflect band. Chain runs come free via bollardRun().',foot:'0.5 × 0.5 m',h:'1.06 m',coll:'bollard',snippet:"PukaAssets.build('bollard', -30.1, -96);"},
  heritageLamp:{name:'Heritage swan-neck lamp',ga:'Lampa Sráide',cat:'Streetscape',blurb:'Fluted cast-iron column with a swan-neck bracket and hanging lantern. Glows with the dusk preset like the town lamps.',foot:'2.6 × 0.7 m (arm reach)',h:'4.4 m',coll:'lamp',snippet:"PukaAssets.build('heritageLamp', -37.5, -85);"},
  quayBench:{name:'Quay bench',ga:'Binse',cat:'Streetscape',blurb:'Cast-iron ends with hardwood slats and armrests — the classic Irish riverside bench.',foot:'2.0 × 0.9 m',h:'0.86 m',coll:'bench',snippet:"PukaAssets.build('quayBench', -33.5, -95, {ry: Math.PI/2}); // face the river"},
  bikeRack:{name:'Bike rack + bike',ga:'Stand Rothar',cat:'Streetscape',blurb:'Three inverted-U stands with one propped bicycle. Pass {bike:false} for empty stands.',foot:'2.6 × 1.4 m',h:'1.0 m',coll:'rack',snippet:"PukaAssets.build('bikeRack', 49.9, -40);"},
  postbox:{name:'An Post pillar box',ga:'Bosca Poist',cat:'Streetscape',blurb:'Green pillar box, aperture to local +z. Spud-capable: pass {spud:true} to anchor a golden spud on its cap.',foot:'0.75 × 0.75 m',h:'1.95 m',coll:'postbox',spud:true,snippet:"PukaAssets.build('postbox', 50.6, -16, {ry:-Math.PI/2, spud:true});"},
  phoneKiosk:{name:'Telephone kiosk',ga:'Fón Poiblí',cat:'Streetscape',blurb:'Green kiosk with dusk-lit glazing — an old street companion. Unbranded by design, like the game shopfronts.',foot:'1.4 × 1.4 m',h:'2.9 m',coll:'kiosk',snippet:"PukaAssets.build('phoneKiosk', -44, -8, {ry: Math.PI/2});"},
  fingerpost:{name:'Village fingerpost',ga:'Comharthaí Bealaigh',cat:'Streetscape',blurb:'Three-arrow direction post with real local destinations. Customise with {boards:[["NAME",right?,deg],…]}.',foot:'0.5 × 0.5 m',h:'3.55 m',coll:'fingerpost',snippet:"PukaAssets.build('fingerpost', 49.3, 34, {ry:-Math.PI/2});"},
  infoPanel:{name:'Heritage interpretive panel',ga:'Clár Eolais',cat:'Streetscape',blurb:'Two-post interpretive board with a stylised Moy panel. Angle it with ry to face the footpath.',foot:'2.0 × 0.7 m',h:'1.9 m',coll:'panel',snippet:"PukaAssets.build('infoPanel', -36.5, -88, {ry:-Math.PI/2});"},
  litterBin:{name:'Litter bin',ga:'Bosca Bruscair',cat:'Streetscape',blurb:'Council-style lidded bin. {green:true} paints it An Post green.',foot:'0.75 × 0.75 m',h:'1.2 m',coll:'bin',snippet:"PukaAssets.build('litterBin', -34.5, -58);"},
  currach:{name:'Moored currach',ga:'Curach',cat:'Riverside',blurb:'Tarred-canvas currach with thwarts and oars. RIDEABLE: registers as a mover (kind "currach"); spud-capable at the bow.',foot:'2.6 × 5.0 m',h:'1.1 m (hull)',coll:'ride',spud:true,snippet:"PukaAssets.build('currach', -24, -36, {ry: 0.35});"},
  creelStack:{name:'Creel stack',ga:'Ciseoga',cat:'Riverside',blurb:'Stacked salmon creels. Dash into them to topple — same physics feel as the fish crates, +25 mischief.',foot:'1.6 × 1.2 m',h:'~1.4 m',coll:'—',snippet:"PukaAssets.build('creelStack', -37, -118);"},
  mooringPost:{name:'Mooring bollard',ga:'Post Ceangail',cat:'Riverside',blurb:'Squat double-horn iron bollard with a coiled rope — for the quay edge by the steps.',foot:'0.6 × 0.6 m',h:'0.55 m',coll:'mooring',snippet:"PukaAssets.build('mooringPost', -29.3, -34);"},
  lifebuoy:{name:'Lifebuoy station',ga:'Fáinne Tarrthála',cat:'Riverside',blurb:'White post with an orange ring — pairs with the existing quay railings.',foot:'0.6 × 0.6 m',h:'1.45 m',coll:'lifebuoy',snippet:"PukaAssets.build('lifebuoy', -29.7, -44);"},
  deckChair:{name:'Deck chair',ga:'Cathaoir Trá',cat:'Riverside',blurb:'Striped canvas deck chair for the sunny quay. {variant:0|1|2} picks the stripe colour.',foot:'0.75 × 1.1 m',h:'0.95 m',coll:'chair',snippet:"PukaAssets.build('deckChair', -36, -15, {variant: 1});"},
  anglerRest:{name:'Angler\u2019s rod rest',ga:'Iascaire',cat:'Riverside',blurb:'Two bent rods on fork sticks and a keep-net bucket — for the Ridge Pool banks.',foot:'2.2 × 1.8 m',h:'2.1 m',coll:'angler',snippet:"PukaAssets.build('anglerRest', -34.5, -96, {ry: Math.PI/2});"},
  picnicTable:{name:'Picnic table',ga:'Bord Picnic',cat:'Park & nature',blurb:'A-frame timber table — park and green furniture.',foot:'2.0 × 3.4 m',h:'0.82 m',coll:'picnic',snippet:"PukaAssets.build('picnicTable', 118, 178);"},
  swingSet:{name:'Swing set',ga:'Luascán',cat:'Park & nature',blurb:'Two-seat swing with gently swaying chains. Mayo green.',foot:'3.6 × 2.2 m',h:'2.7 m',coll:'swing',snippet:"PukaAssets.build('swingSet', 128, 200);"},
  gaaGoal:{name:'GAA goal',ga:'Cúl',cat:'Park & nature',blurb:'6.5 m goal with crossbar and mesh net. Red post caps — up Mayo.',foot:'6.8 × 2.0 m',h:'3.7 m',coll:'goal',snippet:"PukaAssets.build('gaaGoal', 148, 224);"},
  hayBale:{name:'Round hay bale',ga:'Móta Féir',cat:'Park & nature',blurb:'Rolled hay bale for the rural edges and the Belleek approach. Spud-capable on top.',foot:'1.6 × 1.6 m',h:'1.5 m',coll:'bale',spud:true,snippet:"PukaAssets.build('hayBale', 113, 158, {spud:true});"},
  gorse:{name:'Gorse bush',ga:'Aiteann',cat:'Park & nature',blurb:'Evergreen gorse sprinkled with yellow blossom. No collider — walk-through scrub.',foot:'~1.6 × 1.6 m',h:'~1.2 m',coll:'—',snippet:"PukaAssets.build('gorse', 112, 166);"},
  fairyRing:{name:'Fairy ring',ga:'Fáinne na Sí',cat:'Park & nature',blurb:'A quiet ring of mushrooms with a tiny door-stone and a green glow — kin to the Belleek glade.',foot:'2.8 × 2.8 m',h:'0.9 m',coll:'—',snippet:"PukaAssets.build('fairyRing', 128, 212);"},
  iceCreamCart:{name:'Ice-cream cart',ga:'Cairt Uachtar Reoite',cat:'Market & festival',blurb:'Unbranded cart with striped awning and cones on the counter. Spud-capable on the awning ridge.',foot:'2.0 × 1.3 m',h:'2.8 m',coll:'cart',spud:true,snippet:"PukaAssets.build('iceCreamCart', 98, 72, {ry: Math.PI/4});"},
  bunting:{name:'Bunting run',ga:'Bratacha',cat:'Market & festival',blurb:'Festival bunting strung between two poles, fluttering in the breeze. {len} sets the span.',foot:'0.6 × len m',h:'4.3 m',coll:'bunting',snippet:"PukaAssets.build('bunting', 82, 50, {ry: Math.PI/2, len: 30});"},
  festivalFlag:{name:'Festival flag',ga:'Bratach',cat:'Market & festival',blurb:'Tall pole with a fluttering pennant in Mayo red or green. {color:"#hex"} to override.',foot:'0.4 × 0.4 m',h:'4.3 m',coll:'flagpole',snippet:"PukaAssets.build('festivalFlag', 80, 46);"},
  lightPole:{name:'Festoon light pole',ga:'Lampa Féile',cat:'Market & festival',blurb:'T-bar market light pole with two sagging bulb strings. Bulbs glow and fade with the dusk preset.',foot:'2.6 × 0.4 m',h:'4.8 m',coll:'lamp',snippet:"PukaAssets.build('lightPole', 86, 58);"},
  heron:{name:'Grey heron',ga:'Corr Éisc',cat:'Creatures',blurb:'Stands the shallows, swaying. Dash past to startle it — it takes flight (+25 mischief) and returns later.',foot:'0.6 × 0.9 m',h:'1.6 m',coll:'—',snippet:"PukaAssets.build('heron', 22, -95, {ry: 0.5, waterY: 0.35});"},
  cat:{name:'Street cat',ga:'Cat',cat:'Creatures',blurb:'Sits by the quay flicking its tail. Dash past to send it trotting off (+20 mischief). Returns to a nearby spot.',foot:'0.5 × 0.8 m',h:'0.62 m',coll:'—',snippet:"PukaAssets.build('cat', -35.5, 55);"}
};

const BUILDERS={bollard:bBollard,heritageLamp:bHeritageLamp,quayBench:bQuayBench,bikeRack:bBikeRack,postbox:bPostbox,
  phoneKiosk:bPhoneKiosk,fingerpost:bFingerpost,infoPanel:bInfoPanel,litterBin:bLitterBin,
  currach:bCurrach,creelStack:bCreelStack,mooringPost:bMooringPost,lifebuoy:bLifebuoy,deckChair:bDeckChair,anglerRest:bAnglerRest,
  picnicTable:bPicnicTable,swingSet:bSwingSet,gaaGoal:bGaaGoal,hayBale:bHayBale,gorse:bGorse,fairyRing:bFairyRing,
  iceCreamCart:bIceCreamCart,bunting:bBunting,festivalFlag:bFestivalFlag,lightPole:bLightPole,heron:bHeron,cat:bCat};

/* ================= dispatcher ================= */
function _build(id,x,z,opts){
  const b=BUILDERS[id];
  if(!b){console.warn('[PukaAssets] unknown asset id:',id);return null;}
  const o=Object.assign({},opts||{});
  const ry=o.ry||0;delete o.ry;
  const ctx=ctxFor();
  const rng=makeRng(id+'|'+(x||0).toFixed(1)+'|'+(z||0).toFixed(1));
  const out={foot:[1,1],h:1,collTag:null,spud:null};
  const rec={id,x,z,ry,opts:o,def:CATALOG[id]||null};
  b(ctx,x,z,ry,o,rng,out,rec);
  rec.foot=out.foot;rec.h=out.h;rec.collTag=out.collTag;rec.spud=out.spud;
  if(out.spud){
    if(ctx.game&&ctx.h.spudSpots){ctx.h.spudSpots.push(out.spud);rec.spudPlaced=true;}
    else rec.spudPlaced=false; // standalone: anchor recorded, preview can show it
  }
  records.push(rec);
  return rec;
}

function _bollardRun(x1,z1,x2,z2,spacing,opts){
  spacing=spacing||12;
  const d=Math.hypot(x2-x1,z2-z1),n=Math.max(2,Math.round(d/spacing)+1),out=[];
  for(let i=0;i<n;i++){
    const t=n===1?0:i/(n-1);
    out.push(_build('bollard',x1+(x2-x1)*t,z1+(z2-z1)*t,opts));
  }
  const ctx=ctxFor();
  const y1=groundAt(ctx,x1,z1)+0.9,y2=groundAt(ctx,x2,z2)+0.9;
  for(let i=1;i<n;i++){
    const t0=(i-1)/(n-1),t1=i/(n-1);
    chainRun(ctx,x1+(x2-x1)*t0,z1+(z2-z1)*t0,x1+(x2-x1)*t1,z1+(z2-z1)*t1,y1,y2);
  }
  return out;
}

/* ================= scatter ================= */
function _scatter(ids,region,count,opts){
  opts=opts||{};
  const ctx=ctxFor();
  const reg=region==='map'?{x1:-150,z1:-630,x2:170,z2:290}:(region||{x1:-40,z1:-230,x2:40,z2:240});
  const colliders=(ctx.game&&ctx.h.COLL)?ctx.h.COLL:_COLL;
  const streets=(ctx.game&&ctx.h.STREET_SURFACES)?ctx.h.STREET_SURFACES:null;
  const list=Array.isArray(ids)?ids:[ids];
  const placed=[];let tries=0;
  const grow=opts.grow!=null?opts.grow:0.6;
  const insideAny=(x,z,r)=>{
    for(const b of colliders){if(x>b.x1-r&&x<b.x2+r&&z>b.z1-r&&z<b.z2+r)return true;}
    for(const rec of records){if(Math.hypot(x-rec.x,z-rec.z)<(opts.spacing||2.2))return true;}
    return false;
  };
  while(placed.length<count&&tries<count*60){
    tries++;
    let x,z,ok=true;
    if(opts.footpath&&streets&&streets.length){
      const st=streets[(Math.random()*streets.length)|0];
      const span=st.end-st.start;
      if(span<8)continue;
      const along=st.start+2+Math.random()*(span-4);
      const side=Math.random()<0.5?-1:1;
      const bandMin=(st.laneHalf||2.75)+0.5,bandMax=(st.half||5)-0.6;
      if(bandMax<=bandMin)continue;
      const off=side*(bandMin+Math.random()*(bandMax-bandMin));
      if(st.axis==='z'){x=st.centre+off;z=along;}else{x=along;z=st.centre+off;}
      if(x<reg.x1||x>reg.x2||z<reg.z1||z>reg.z2)continue;
    }else{
      x=reg.x1+Math.random()*(reg.x2-reg.x1);
      z=reg.z1+Math.random()*(reg.z2-reg.z1);
      if(opts.rejectWater!==false&&Math.abs(x)<ctx.HW+1.4)continue;
    }
    if(opts.avoidColliders!==false&&insideAny(x,z,grow))continue;
    const id=list[placed.length%list.length];
    const ry=opts.ry==='random'?Math.random()*Math.PI*2:(opts.ry||0);
    const rec=_build(id,x,z,{ry});
    if(rec)placed.push(rec);
  }
  return placed;
}

/* ================= curated layout =================
   Districts: emmet (west quay) · promenade (cathedral-side riverside) ·
   pearse · cathedral · market · park · west-green · belleek · ridge      */
const LAYOUT=[
  /* ---- Emmet Street quay (west riverside) ---- */
  {d:'emmet',run:[-30.1,-96,-30.1,-80,7],spacing:7},
  {d:'emmet',run:[-30.1,-66,-30.1,-34,10],spacing:10},
  {d:'emmet',run:[-30.1,-20,-30.1,220,45],spacing:45},
  {d:'emmet',id:'heritageLamp',x:-37.5,z:-85},
  {d:'emmet',id:'heritageLamp',x:-37.5,z:-160},
  {d:'emmet',id:'quayBench',x:-33.5,z:-95,ry:Math.PI/2},
  {d:'emmet',id:'quayBench',x:-33.5,z:-15,ry:Math.PI/2},
  {d:'emmet',id:'quayBench',x:-33.5,z:115,ry:Math.PI/2},
  {d:'emmet',id:'quayBench',x:-33.5,z:175,ry:Math.PI/2},
  {d:'emmet',id:'infoPanel',x:-36.5,z:-88,ry:-Math.PI/2},
  {d:'emmet',id:'infoPanel',x:-38,z:-162,ry:-Math.PI/2},
  {d:'emmet',id:'litterBin',x:-34.5,z:-58},
  {d:'emmet',id:'litterBin',x:-34.5,z:92},
  {d:'emmet',id:'lifebuoy',x:-29.7,z:-44},
  {d:'emmet',id:'lifebuoy',x:-29.7,z:130},
  {d:'emmet',id:'mooringPost',x:-29.3,z:-34},
  {d:'emmet',id:'mooringPost',x:-29.3,z:-172},
  {d:'emmet',id:'deckChair',x:-36,z:-15,o:{variant:0}},
  {d:'emmet',id:'deckChair',x:-35.2,z:-14.2,o:{variant:1}},
  {d:'emmet',id:'deckChair',x:-36,z:-13.4,o:{variant:2}},
  {d:'emmet',id:'deckChair',x:-35.6,z:146,o:{variant:1}},
  {d:'emmet',id:'currach',x:-24,z:-36,ry:0.35},
  {d:'emmet',id:'anglerRest',x:-34.5,z:-98,ry:Math.PI/2},
  {d:'emmet',id:'creelStack',x:-37,z:-118},
  {d:'emmet',id:'phoneKiosk',x:-44,z:-8,ry:Math.PI/2},
  {d:'emmet',id:'cat',x:-35.5,z:55},

  /* ---- Cathedral-side riverside promenade ---- */
  {d:'promenade',run:[30.0,-60,30.0,200,52],spacing:52},
  {d:'promenade',id:'quayBench',x:32.6,z:-40,ry:-Math.PI/2},
  {d:'promenade',id:'quayBench',x:32.6,z:20,ry:-Math.PI/2},
  {d:'promenade',id:'quayBench',x:32.6,z:120,ry:-Math.PI/2},
  {d:'promenade',id:'quayBench',x:32.6,z:190,ry:-Math.PI/2},
  {d:'promenade',id:'infoPanel',x:34.2,z:-100,ry:-Math.PI/2},
  {d:'promenade',id:'lifebuoy',x:29.7,z:-50},
  {d:'promenade',id:'mooringPost',x:29.1,z:60},
  {d:'promenade',id:'litterBin',x:33.8,z:-10},
  {d:'promenade',id:'litterBin',x:33.8,z:110},
  {d:'promenade',id:'heron',x:22,z:-95,ry:0.5,o:{waterY:0.35}},
  {d:'promenade',id:'deckChair',x:32.6,z:-140,o:{variant:0}},
  {d:'promenade',id:'deckChair',x:33.3,z:-139,o:{variant:2}},
  {d:'promenade',id:'currach',x:23,z:-142,ry:-0.25},
  {d:'promenade',id:'creelStack',x:32,z:-125},

  /* ---- Pearse Street ---- */
  {d:'pearse',id:'bikeRack',x:49.9,z:-40},
  {d:'pearse',id:'bikeRack',x:64.2,z:62},
  {d:'pearse',id:'postbox',x:50.6,z:-16,ry:-Math.PI/2},
  {d:'pearse',id:'phoneKiosk',x:64.6,z:142,ry:Math.PI},
  {d:'pearse',id:'fingerpost',x:49.3,z:34,ry:-Math.PI/2},
  {d:'pearse',id:'litterBin',x:49.7,z:72},
  {d:'pearse',id:'litterBin',x:64.3,z:-56},

  /* ---- Cathedral Road & forecourt ---- */
  {d:'cathedral',run:[42.6,-188,42.6,-116,24],spacing:24},
  {d:'cathedral',id:'infoPanel',x:43,z:-114,ry:Math.PI/2},
  {d:'cathedral',id:'quayBench',x:43.2,z:-150,ry:Math.PI/2},
  {d:'cathedral',id:'litterBin',x:41,z:-120},
  {d:'cathedral',id:'fingerpost',x:44.5,z:-110,ry:Math.PI/2,o:{boards:[["ST MUREDACH'S",true,-60],['RIDGE POOL',false,-140],['TOWN CENTRE',false,10]]}},

  /* ---- Market square ---- */
  {d:'market',id:'iceCreamCart',x:98,z:72,ry:Math.PI/4},
  {d:'market',id:'bunting',x:82,z:50,ry:Math.PI/2,o:{len:30}},
  {d:'market',id:'bunting',x:82,z:112,ry:Math.PI/2,o:{len:30}},
  {d:'market',id:'festivalFlag',x:80,z:46},
  {d:'market',id:'festivalFlag',x:118,z:46},
  {d:'market',id:'lightPole',x:86,z:58},
  {d:'market',id:'lightPole',x:112,z:58},
  {d:'market',id:'picnicTable',x:90,z:92},
  {d:'market',id:'picnicTable',x:108,z:92,ry:Math.PI/2},
  {d:'market',id:'litterBin',x:96,z:66},
  {d:'market',id:'litterBin',x:80,z:90},

  /* ---- East park / green ---- */
  {d:'park',id:'swingSet',x:128,z:200},
  {d:'park',id:'gaaGoal',x:148,z:224},
  {d:'park',id:'picnicTable',x:118,z:178},
  {d:'park',id:'picnicTable',x:140,z:236,ry:Math.PI/2},
  {d:'park',id:'hayBale',x:113,z:158},
  {d:'park',id:'hayBale',x:117,z:232},
  {d:'park',id:'gorse',x:112,z:166},
  {d:'park',id:'gorse',x:155,z:240},
  {d:'park',id:'gorse',x:146,z:155},
  {d:'park',id:'fairyRing',x:128,z:212},
  {d:'park',id:'quayBench',x:132,z:190},
  {d:'park',id:'cat',x:125,z:170},

  /* ---- West green & pond ---- */
  {d:'west-green',id:'gorse',x:-108,z:58},
  {d:'west-green',id:'gorse',x:-82,z:132},
  {d:'west-green',id:'gorse',x:-108,z:120},
  {d:'west-green',id:'picnicTable',x:-98,z:70,ry:Math.PI/2},
  {d:'west-green',id:'cat',x:-84,z:74,ry:-0.6},
  {d:'west-green',id:'hayBale',x:-96,z:124},
  {d:'west-green',id:'deckChair',x:-92,z:84,o:{variant:1}},

  /* ---- Belleek approach & fairy trail ---- */
  {d:'belleek',id:'hayBale',x:26,z:-310},
  {d:'belleek',id:'hayBale',x:38,z:-362},
  {d:'belleek',id:'gorse',x:26,z:-350},
  {d:'belleek',id:'gorse',x:40,z:-300},
  {d:'belleek',id:'gorse',x:30,z:-560},
  {d:'belleek',id:'fairyRing',x:44,z:-338},
  {d:'belleek',id:'fairyRing',x:52,z:-324},
  {d:'belleek',id:'infoPanel',x:35,z:-278,ry:Math.PI},
  {d:'belleek',id:'quayBench',x:41,z:-330,ry:Math.PI/2},
  {d:'belleek',id:'festivalFlag',x:36,z:-540},

  /* ---- Ridge Pool weir banks (v5: weir is at z≈-245) ---- */
  {d:'ridge',id:'anglerRest',x:-34.5,z:-215,ry:Math.PI/2},
  {d:'ridge',id:'anglerRest',x:32.5,z:-215,ry:-Math.PI/2},
  {d:'ridge',id:'deckChair',x:-36,z:-226,o:{variant:0}},
  {d:'ridge',id:'deckChair',x:-36,z:-220,o:{variant:1}},
  {d:'ridge',id:'litterBin',x:-34.8,z:-222}
];

function _applyLayout(filter){
  const f=typeof filter==='function'?filter:(filter&&filter!=='all'?e=>e.d===filter:()=>true);
  const summary={};
  LAYOUT.forEach(e=>{
    if(!f(e))return;
    if(e.run){
      _bollardRun(e.run[0],e.run[1],e.run[2],e.run[3],e.spacing||e.run[4]||12);
      summary['bollard']=(summary['bollard']||0)+Math.max(2,Math.round(Math.hypot(e.run[2]-e.run[0],e.run[3]-e.run[1])/(e.spacing||e.run[4]||12))+1);
    }else{
      const o=Object.assign({},e.o||{});if(e.ry!=null)o.ry=e.ry;
      const rec=_build(e.id,e.x,e.z,o);
      if(rec)summary[e.id]=(summary[e.id]||0)+1;
    }
  });
  return summary;
}

/* ================= frame update ================= */
let _T=0;
function _update(dt){
  _T+=dt;
  const h=host();
  /* bunting flutter */
  buntings.forEach(b=>b.flags.forEach((f,i)=>{f.rotation.x=Math.sin(_T*2.4+b.ph+i*0.7)*0.4;}));
  /* festival pennants */
  flagAnims.forEach(f=>{f.m.rotation.y=Math.sin(_T*2.6+f.ph)*0.35;f.m.scale.x=0.8+Math.sin(_T*3.4+f.ph)*0.2;});
  /* swing sway */
  seats.forEach(s=>{s.g.rotation.x=Math.sin(_T*1.1+s.ph)*0.07;});
  /* currach bob (standalone only — in-game the ride loop handles it) */
  if(!h)currachs.forEach(c=>{c.g.position.y=c.waterY+Math.sin(_T*1.2+c.ph)*0.05;c.g.rotation.z=Math.sin(_T*0.9+c.ph)*0.03;});
  /* creel physics (mirrors the game's crate solver) */
  for(let i=0;i<creels.length;i++){
    const cr=creels[i];if(!cr.active)continue;
    cr.vel.y-=18*dt;
    cr.m.position.x+=cr.vel.x*dt;cr.m.position.y+=cr.vel.y*dt;cr.m.position.z+=cr.vel.z*dt;
    cr.ang+=cr.angV*dt;cr.m.rotation.x=cr.ang;cr.m.rotation.z=cr.ang*0.7;
    const inWater=Math.abs(cr.m.position.x)<27.5;
    const gy=inWater?0.35:groundAt(ctxFor(),cr.m.position.x,cr.m.position.z);
    if(cr.m.position.y-cr.half<gy){
      cr.m.position.y=gy+cr.half;
      if(h&&h.sfx&&Math.abs(cr.vel.y)>1.5)h.sfx.thud();
      cr.vel.y*=-0.32;cr.vel.x*=0.68;cr.vel.z*=0.68;cr.angV*=0.6;
      if(cr.vel.lengthSq()<0.12){cr.active=false;cr.vel.set(0,0,0);}
    }
  }
  /* creatures */
  creatures.forEach(c=>{
    c.ph+=dt;
    if(c.flee>0){
      c.flee-=dt;
      if(c.kind==='heron'){
        c.g.position.x+=c.fx*4.4*dt;c.g.position.z+=c.fz*4.4*dt;
        c.g.position.y+=1.9*dt;
        c.g.rotation.y=Math.atan2(c.fx,c.fz);
        const flap=Math.sin(_T*14)*0.7;
        c.wL.rotation.z=0.3+flap;c.wR.rotation.z=-0.3-flap;
        if(c.flee<=0){ // settle back at home
          c.g.position.set(c.x0,c.y0,c.z0);c.g.rotation.y=0;
          c.wL.visible=c.wR.visible=false;c.fly=0;
        }
      }else{ // cat
        c.g.position.x+=c.fx*3.2*dt;c.g.position.z+=c.fz*3.2*dt;
        c.g.position.y=c.y0+Math.abs(Math.sin(_T*9))*0.12;
        c.g.rotation.y=Math.atan2(c.fx,c.fz);
        c.tail.rotation.x=-1.15+Math.sin(_T*10)*0.25;
        if(c.flee<=0){c.g.position.y=c.y0;c.tail.rotation.x=-1.15;}
      }
    }else{
      if(c.kind==='heron'){
        c.neck.rotation.z=-0.22+Math.sin(c.ph*0.7)*0.12;
        c.headG.rotation.x=Math.sin(c.ph*0.5)*0.18;
        c.g.position.y=c.y0+Math.sin(c.ph*1.3)*0.02;
      }else{
        c.tail.rotation.x=-1.15+Math.sin(c.ph*1.6)*0.28;
        c.head.rotation.z=Math.sin(c.ph*0.8)*0.12;
      }
    }
  });
  /* mischief interactions (game only) */
  if(h&&h.P&&CFG.interactive){
    const P=h.P,spd=P.speed||0;
    const px=P.pos.x,pz=P.pos.z,py=P.pos.y;
    if(spd>8.5){
      creatures.forEach(c=>{
        if(c.flee>0||spd<8.5)return;
        if(Math.hypot(px-c.g.position.x,pz-c.g.position.z)<3.2&&Math.abs(py-c.g.position.y)<2.6){
          const dx=c.g.position.x-px,dz=c.g.position.z-pz,m=Math.hypot(dx,dz)||1;
          c.fx=dx/m;c.fz=dz/m;c.flee=c.kind==='heron'?6:2.2;
          if(c.kind==='heron'){c.wL.visible=c.wR.visible=true;}
          if(h.addScore)h.addScore(c.kind==='heron'?25:20,c.g.position,c.kind==='heron'?'HERON STARTLED':'CAT CHASED','#6db3d8');
          if(h.sfx){if(c.kind==='heron'&&h.sfx.chirp)h.sfx.chirp();else if(h.sfx.quack)h.sfx.quack();}
          if(h.feathers)h.feathers.burst(c.g.position.x,c.g.position.y+0.5,c.g.position.z,8,2,3,new THREE.Color(0xe8e0d0));
        }
      });
      /* creel topple */
      const seen=new Set();
      creels.forEach(cr=>{
        if(cr.active||seen.has(cr.stack))return;
        if(Math.hypot(px-cr.stack.x,pz-cr.stack.z)<1.7&&Math.abs(py-(cr.stack.crates[0].y0||py))<2.5){
          seen.add(cr.stack);
          const dir=new THREE.Vector3(px?cr.stack.x-px:1,0,cr.stack.z-pz||0.4).normalize();
          if(h.addScore)h.addScore(25,cr.m.position,'CREELS TOPPLED','#6db3d8');
          cr.stack.crates.forEach(cc=>{
            cc.active=true;
            cc.vel.set(dir.x*(2.5+Math.random()*2.5)+(Math.random()-0.5)*3,2+Math.random()*2.5,dir.z*(2.5+Math.random()*2.5)+(Math.random()-0.5)*3);
            cc.angV=(Math.random()-0.5)*10;
          });
          if(h.sfx){h.sfx.thud();setTimeout(()=>{if(h.sfx)h.sfx.thud();},140);}
        }
      });
    }
  }
}

/* demo trigger for the preview gallery */
function _poke(id){
  const c=creatures.filter(c=>c.flee<=0&&(!id||c.kind===id)).pop();
  if(!c)return false;
  c.fx=Math.random()*2-1;c.fz=Math.random()*2-1;
  const m=Math.hypot(c.fx,c.fz)||1;c.fx/=m;c.fz/=m;
  c.flee=c.kind==='heron'?6:2.2;
  if(c.kind==='heron')c.wL.visible=c.wR.visible=true;
  return true;
}

/* ================= flush / reset ================= */
let _flushed=false;
function _flush(){
  if(host())return null;
  if(!_flushed){
    const townMat=new THREE.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:0.92,metalness:0});
    const winMat=new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false});
    const lampPoolMat=new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:0.4,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false});
    const g=root();
    const tm=_TB.build(townMat);tm.castShadow=true;tm.receiveShadow=true;
    const wm=_GB.build(winMat);
    const lm=_LP.build(lampPoolMat);
    g.add(tm,wm,lm);
    _flushed=true;
  }
  return root();
}
function _reset(){
  const r=root();
  while(r.children.length)r.remove(r.children[0]);
  _TB.p=[];_TB.n=[];_TB.c=[];_TB.i=[];_TB.v=0;
  _GB.p=[];_GB.n=[];_GB.c=[];_GB.i=[];_GB.v=0;
  _LP.p=[];_LP.n=[];_LP.c=[];_LP.i=[];_LP.v=0;
  records.length=0;creatures.length=0;creels.length=0;flagAnims.length=0;
  buntings.length=0;seats.length=0;currachs.length=0;_GLOWS.length=0;_PINS.length=0;_COLL.length=0;
  _flushed=false;
}

return{
  version:'1.0',
  configure(o){Object.assign(CFG,o||{});},
  build:_build,
  bollardRun:_bollardRun,
  scatter:_scatter,
  applyLayout:_applyLayout,
  update:_update,
  poke:_poke,
  reset:_reset,
  flush:_flush,
  records,creatures,
  get CATALOG(){return CATALOG;},
  get LAYOUT(){return LAYOUT;},
  get colliders(){return host()?(host().COLL||[]):_COLL;},
  get inGame(){return !!host();},
  get state(){return {creatures:creatures.length,creels:creels.length,flags:flagAnims.length,buntings:buntings.length,seats:seats.length,currachs:currachs.length,records:records.length};}
};
})();


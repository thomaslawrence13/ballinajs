// St Muredach's Cathedral (1827-92), Ballina. Local frame: west front faces +z,
// nave and chancel run towards -z. Returns a group; the caller places it.
function buildCathedral(R){
  // Metric reconstruction informed by the NIAH description. The caller turns
  // it so the west front faces the river, on the OSM footprint's axis.
  const root=new THREE.Group();
  root.name='St Muredach’s Cathedral — cruciform metric model';

  let seed=31204113;
  const rand=()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return (seed>>>0)/4294967296;};
  function makeTexture(w,h,draw){
    const c=document.createElement('canvas');c.width=w;c.height=h;
    draw(c.getContext('2d'),w,h);
    const t=new THREE.CanvasTexture(c);
    t.encoding=THREE.sRGBEncoding;t.wrapS=t.wrapT=THREE.RepeatWrapping;
    t.anisotropy=Math.min(8,R.capabilities.getMaxAnisotropy());
    return t;
  }
  const ashlarTex=makeTexture(1024,512,(ctx,w,h)=>{
    ctx.fillStyle='#777a78';ctx.fillRect(0,0,w,h);
    const rowH=54;
    for(let y=0,row=0;y<h;y+=rowH,row++){
      let x=-(row%2)*52;
      while(x<w){
        const bw=76+rand()*105,bh=rowH-5;
        const light=46+rand()*13;
        const hue=38+rand()*8;
        ctx.fillStyle=`hsl(${hue},${5+rand()*5}%,${light}%)`;
        ctx.fillRect(x+2,y+2,bw-4,bh-3);
        ctx.fillStyle='rgba(244,239,225,.13)';
        ctx.fillRect(x+3,y+3,bw-6,1.8);
        ctx.fillStyle='rgba(30,29,26,.17)';
        ctx.fillRect(x+2,y+bh-1,bw-4,2);
        // Light sparrow-pecked stipple: irregular shallow marks, not brick-like dots.
        for(let k=0;k<34;k++){
          const px=x+4+rand()*(bw-8),py=y+4+rand()*(bh-7);
          const r=.25+rand()*1.25,alpha=.035+rand()*.10;
          ctx.fillStyle=rand()>.5?`rgba(20,23,22,${alpha})`:`rgba(245,242,230,${alpha})`;
          ctx.beginPath();ctx.ellipse(px,py,r,r*(.35+rand()*.6),rand(),0,Math.PI*2);ctx.fill();
        }
        x+=bw;
      }
    }
    // A very fine, low-contrast mineral grain over the blocks.
    for(let i=0;i<6200;i++){
      const a=.025+rand()*.05;
      ctx.fillStyle=rand()>.5?`rgba(25,27,26,${a})`:`rgba(244,240,229,${a})`;
      ctx.fillRect(rand()*w,rand()*h,.5+rand()*1.6,.5+rand()*1.6);
    }
  });
  const dressTex=makeTexture(512,512,(ctx,w,h)=>{
    ctx.fillStyle='#b9b2a4';ctx.fillRect(0,0,w,h);
    const rows=7,rh=h/rows;
    for(let r=0;r<rows;r++){
      let x=-(r%2)*65;
      while(x<w){
        const bw=120+rand()*90,light=64+rand()*10;
        ctx.fillStyle=`hsl(${38+rand()*6},${7+rand()*5}%,${light}%)`;
        ctx.fillRect(x+2,r*rh+2,bw-4,rh-4);
        ctx.strokeStyle='rgba(69,62,52,.35)';ctx.lineWidth=1.5;
        ctx.strokeRect(x+2,r*rh+2,bw-4,rh-4);
        ctx.fillStyle='rgba(255,250,238,.18)';ctx.fillRect(x+4,r*rh+4,bw-8,2);
        x+=bw;
      }
    }
  });
  const slateTex=makeTexture(512,512,(ctx,w,h)=>{
    ctx.fillStyle='#303942';ctx.fillRect(0,0,w,h);
    const tw=34,th=18;
    for(let r=0;r<Math.ceil(h/th);r++){
      const off=(r%2)*tw/2;
      for(let x=-tw;x<w+tw;x+=tw){
        const light=24+rand()*10;
        ctx.fillStyle=`hsl(${207+rand()*7},${9+rand()*8}%,${light}%)`;
        ctx.beginPath();
        ctx.moveTo(x+off+1,r*th+1);ctx.lineTo(x+off+tw-1,r*th+1);
        ctx.lineTo(x+off+tw-3,r*th+th-2);ctx.lineTo(x+off+3,r*th+th-2);
        ctx.closePath();ctx.fill();
        ctx.strokeStyle='rgba(7,12,17,.72)';ctx.lineWidth=1;ctx.stroke();
        ctx.strokeStyle='rgba(203,210,212,.09)';ctx.beginPath();
        ctx.moveTo(x+off+3,r*th+2);ctx.lineTo(x+off+tw-3,r*th+2);ctx.stroke();
      }
    }
  });
  const bumpTex=makeTexture(256,256,(ctx,w,h)=>{
    const im=ctx.createImageData(w,h);
    for(let i=0;i<im.data.length;i+=4){
      const v=112+Math.floor(rand()*54);
      im.data[i]=v;im.data[i+1]=v;im.data[i+2]=v;im.data[i+3]=255;
    }
    ctx.putImageData(im,0,0);
  });
  bumpTex.encoding=THREE.LinearEncoding;
  const doorTex=makeTexture(256,512,(ctx,w,h)=>{
    ctx.fillStyle='#762d2a';ctx.fillRect(0,0,w,h);
    for(let c=0;c<2;c++){
      const x=c*w/2;
      ctx.fillStyle='#9a302c';ctx.fillRect(x+5,4,w/2-10,h-8);
      for(let r=0;r<4;r++){
        const py=15+r*119;
        ctx.fillStyle='#812823';ctx.fillRect(x+14,py,w/2-28,96);
        ctx.strokeStyle='rgba(224,160,127,.56)';ctx.lineWidth=3;
        ctx.strokeRect(x+17,py+3,w/2-34,90);
        ctx.strokeStyle='rgba(39,13,12,.8)';ctx.lineWidth=2;
        ctx.strokeRect(x+14,py,w/2-28,96);
      }
    }
    ctx.fillStyle='rgba(28,10,9,.55)';ctx.fillRect(w/2-2,0,4,h);
  });
  const clockTex=makeTexture(256,256,(ctx,w,h)=>{
    ctx.clearRect(0,0,w,h);
    ctx.fillStyle='#b9b09e';ctx.beginPath();ctx.arc(128,128,126,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#e7e0cf';ctx.beginPath();ctx.arc(128,128,113,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle='#4b453a';ctx.lineWidth=4;ctx.beginPath();ctx.arc(128,128,113,0,Math.PI*2);ctx.stroke();
    ctx.fillStyle='#3b352b';ctx.font='600 22px Georgia,serif';ctx.textAlign='center';ctx.textBaseline='middle';
    const nums=['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI'];
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6-Math.PI/2;
      ctx.fillText(nums[i],128+Math.cos(a)*87,128+Math.sin(a)*87);
    }
    ctx.strokeStyle='#3b352b';ctx.lineCap='round';ctx.lineWidth=7;
    ctx.beginPath();ctx.moveTo(128,128);ctx.lineTo(91,91);ctx.stroke();
    ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(128,128);ctx.lineTo(177,82);ctx.stroke();
    ctx.fillStyle='#842e2c';ctx.beginPath();ctx.arc(128,128,7,0,Math.PI*2);ctx.fill();
  });

  const stoneMat=new THREE.MeshStandardMaterial({map:ashlarTex,bumpMap:bumpTex,bumpScale:.045,color:0xe4ddcf,roughness:.96,metalness:0});
  const dressMat=new THREE.MeshStandardMaterial({map:dressTex,bumpMap:bumpTex,bumpScale:.018,color:0xf0e8d8,roughness:.91,metalness:0});
  const slateMat=new THREE.MeshStandardMaterial({map:slateTex,bumpMap:bumpTex,bumpScale:.024,color:0xd9dce0,roughness:.88,metalness:.02});
  const glassMat=new THREE.MeshStandardMaterial({color:0x26343e,roughness:.28,metalness:.18,emissive:0x542a18,emissiveIntensity:.07});
  const doorMat=new THREE.MeshStandardMaterial({map:doorTex,roughness:.84,metalness:.015});
  const woodMat=new THREE.MeshStandardMaterial({color:0x30271f,roughness:.93});
  const bronzeMat=new THREE.MeshStandardMaterial({color:0x70552c,roughness:.36,metalness:.8});
  const giltMat=new THREE.MeshStandardMaterial({color:0xd4b36c,roughness:.34,metalness:.78,emissive:0x49320f,emissiveIntensity:.14});
  const darkMat=new THREE.MeshStandardMaterial({color:0x22282b,roughness:.82});
  const ironMat=new THREE.MeshStandardMaterial({color:0x353b3d,roughness:.68,metalness:.45});
  const meshList=[];
  function add(geo,mat,x=0,y=0,z=0,part='stone',ry=0,cast=true){
    const m=new THREE.Mesh(geo,mat);
    m.position.set(x,y,z);m.rotation.y=ry||0;
    m.castShadow=cast;m.receiveShadow=true;m.userData.cathedralPart=part;
    root.add(m);meshList.push(m);return m;
  }
  const box=(w,h,d,x,y,z,mat,part,ry=0)=>add(new THREE.BoxGeometry(w,h,d),mat,x,y,z,part,ry);
  function pathLancet(w,h,PathClass){
    const ys=h-.866*w,p=new (PathClass||THREE.Shape)();
    p.moveTo(-w/2,0);p.lineTo(-w/2,ys);
    p.absarc(w/2,ys,w,Math.PI,Math.PI*2/3,true);
    p.absarc(-w/2,ys,w,Math.PI/3,0,true);
    p.lineTo(w/2,0);p.lineTo(-w/2,0);return p;
  }
  function placeNormal(mesh,normal,amount){mesh.position.addScaledVector(normal,amount);return mesh;}
  function addWindow(x,y,z,w,h,lights=1,ry=0,part='window'){
    const normal=new THREE.Vector3(Math.sin(ry),0,Math.cos(ry));
    const outer=pathLancet(w+.34,h+.38,THREE.Shape);
    outer.holes.push(pathLancet(w,h,THREE.Path));
    const frameGeo=new THREE.ExtrudeGeometry(outer,{depth:.28,bevelEnabled:true,bevelSegments:1,steps:1,bevelSize:.025,bevelThickness:.025,curveSegments:12});
    frameGeo.translate(0,-.16,0);
    add(frameGeo,dressMat,x,y,z,part,ry);
    // Outer hood moulding: a second, slightly proud limestone arch.
    const hoodShape=pathLancet(w+.66,h+.66,THREE.Shape);
    hoodShape.holes.push(pathLancet(w+.38,h+.38,THREE.Path));
    const hoodGeo=new THREE.ExtrudeGeometry(hoodShape,{depth:.18,bevelEnabled:false,curveSegments:12});
    hoodGeo.translate(0,-.14,-.035);
    placeNormal(add(hoodGeo,dressMat,x,y,z,part,ry),normal,-.045);
    const glassGeo=new THREE.ShapeGeometry(pathLancet(w,h,THREE.Shape),14);
    placeNormal(add(glassGeo,glassMat,x,y,z,part,ry,false),normal,.17);
    // Sill, label stops and recessed side shafts.
    placeNormal(box(w+.58,.18,.32,x,y-.12,z,dressMat,part,ry),normal,.07);
    for(const side of[-1,1]){
      const sx=side*(w/2+.22);
      placeNormal(box(.22,.28,.24,x+Math.cos(ry)*sx,y+h-.38,z-Math.sin(ry)*sx,dressMat,part,ry),normal,.08);
      const shaft=add(new THREE.CylinderGeometry(.075,.09,Math.max(1.0,h*.72),8),dressMat,
        x+Math.cos(ry)*side*(w/2+.11),y+h*.35,z-Math.sin(ry)*side*(w/2+.11),part,ry);
      placeNormal(shaft,normal,.12);
      placeNormal(box(.23,.18,.25,x+Math.cos(ry)*side*(w/2+.11),y+h*.73,z-Math.sin(ry)*side*(w/2+.11),dressMat,part,ry),normal,.12);
    }
    // Fine mullions and a transom divide the glazing into lights.
    for(let i=1;i<lights;i++){
      const off=-w/2+i*w/lights;
      const mull=box(.075,h*.82,.14,x+Math.cos(ry)*off,y+h*.40,z-Math.sin(ry)*off,dressMat,part,ry);
      placeNormal(mull,normal,.2);
    }
    const trans=box(w*.92,.085,.14,x,y+h*.49,z,dressMat,part,ry);
    placeNormal(trans,normal,.2);
    // Small cusped tracery in the head of taller openings.
    if(h>3.8&&w>1.5){
      const rr=Math.min(.42,w*.115);
      const ring=add(new THREE.TorusGeometry(rr,.055,6,18),dressMat,x,y+h*.76,z,part,ry);
      placeNormal(ring,normal,.22);
      if(lights>=3){
        for(const ox of[-rr*.72,rr*.72]){
          const trefoil=add(new THREE.TorusGeometry(rr*.48,.038,5,14),dressMat,
            x+Math.cos(ry)*ox,y+h*.76,z-Math.sin(ry)*ox,part,ry);
          placeNormal(trefoil,normal,.225);
        }
      }
      const apex=box(.07,h*.18,.12,x,y+h*.86,z,dressMat,part,ry);
      placeNormal(apex,normal,.2);
    }
    return {frame:outer,glass:glassGeo};
  }
  function roofPrism(w,h,len){
    const sh=new THREE.Shape();sh.moveTo(-w/2,0);sh.lineTo(w/2,0);sh.lineTo(0,h);sh.closePath();
    const g=new THREE.ExtrudeGeometry(sh,{depth:len,bevelEnabled:false,curveSegments:2});
    g.translate(0,0,-len/2);return g;
  }
  function lancetDoor(w,h,x,y,z,ry=0){
    const normal=new THREE.Vector3(Math.sin(ry),0,Math.cos(ry));
    // Three recessed orders create depth around the double-leaf opening.
    for(const k of[0,1,2]){
      const ww=w+.45+k*.28,hh=h+.38+k*.3;
      const outer=pathLancet(ww,hh,THREE.Shape);
      outer.holes.push(pathLancet(ww-.22,hh-.18,THREE.Path));
      const ringGeo=new THREE.ExtrudeGeometry(outer,{depth:.22,bevelEnabled:false,curveSegments:12});
      ringGeo.translate(0,-.12,0);
      placeNormal(add(ringGeo,dressMat,x,y,z, 'westdoor',ry),normal,k*.09);
    }
    const dg=new THREE.ShapeGeometry(pathLancet(w,h,THREE.Shape),14);
    placeNormal(add(dg,doorMat,x,y,z,'westdoor',ry,false),normal,.34);
    const seam=box(.055,h*.82,.035,x,y+h*.40,z,ironMat,'westdoor',ry);placeNormal(seam,normal,.37);
    for(const side of[-1,1]){
      for(let r=0;r<3;r++){
        const p=box(.07,.07,.045,x+Math.cos(ry)*side*(w*.28),y+.48+r*h*.24,z-Math.sin(ry)*side*(w*.28),ironMat,'westdoor',ry);
        placeNormal(p,normal,.38);
      }
      const handle=add(new THREE.TorusGeometry(.10,.025,6,12),bronzeMat,
        x+Math.cos(ry)*side*(w*.34),y+1.65,z-Math.sin(ry)*side*(w*.34),'westdoor',ry);
      placeNormal(handle,normal,.39);
    }
  }
  function cross(x,y,z,s,mat,part,ry=0){
    box(.14*s,1.5*s,.14*s,x,y+.75*s,z,mat,part,ry);
    box(.85*s,.14*s,.14*s,x,y+1.1*s,z,mat,part,ry);
    add(new THREE.SphereGeometry(.16*s,10,8),mat,x,y,z,part);
  }
  function buttress(x,z,h,w=.95,d=.9,part='nave',ry=0){
    box(w,h*.53,d,x,h*.265,z,stoneMat,part,ry);
    box(w*.82,h*.27,d*.82,x,h*.53+h*.135,z,stoneMat,part,ry);
    box(w*.64,h*.13,d*.64,x,h*.73,z,dressMat,part,ry);
    // NIAH documents obelisk-topped pinnacles embellishing the roofline: a
    // tapered square shaft finished with a small pyramidian, not a bare cone.
    const pw=Math.max(w,d)*.58;
    add(new THREE.CylinderGeometry(pw*.42,pw*.64,.60,4),dressMat,x,h*.79+.30,z,part,Math.PI/4);
    const cap=add(new THREE.ConeGeometry(pw*.42,.26,4),dressMat,x,h*.79+.60+.13,z,part,Math.PI/4);
    for(let k=0;k<4;k++){
      const a=k*Math.PI/2+Math.PI/4;
      add(new THREE.SphereGeometry(.055,6,5),dressMat,x+Math.cos(a)*w*.22,h*.84+.56,z+Math.sin(a)*d*.22,part);
    }
    return cap;
  }
  function clockFace(x,y,z,ry){
    const normal=new THREE.Vector3(Math.sin(ry),0,Math.cos(ry));
    const ring=add(new THREE.TorusGeometry(1.18,.12,8,36),dressMat,x,y,z,'clock',ry);
    placeNormal(ring,normal,.06);
    const dial=add(new THREE.CircleGeometry(1.08,48),new THREE.MeshStandardMaterial({map:clockTex,roughness:.75}),x,y,z,'clock',ry,false);
    placeNormal(dial,normal,.12);
    for(let i=0;i<4;i++){
      const a=i*Math.PI/2;
      const boss=add(new THREE.SphereGeometry(.09,8,6),dressMat,
        x+Math.cos(ry)*Math.sin(a)*1.25,y+Math.cos(a)*1.25,z-Math.sin(ry)*Math.sin(a)*1.25,'clock',ry);
      placeNormal(boss,normal,.13);
    }
  }
  function gableCross(x,y,z,part,ry=0){cross(x,y,z,.72,dressMat,part,ry);}

  // WEST TOWER — three-stage limestone mass, clasping buttresses and battlemented parapet.
  box(8.4,23.1,8.4,0,11.55,4.2,stoneMat,'tower');
  [8.35,15.45,22.55].forEach((yy,i)=>box(8.85,.30,8.85,0,yy,4.2,dressMat,'tower'));
  for(const sx of[-1,1])for(const sz of[-1,1]){
    const bx=sx*4.22,bz=4.2+sz*4.22;
    box(1.25,8.1,1.25,bx,4.05,bz,stoneMat,'tower');
    box(1.08,7.8,1.08,bx,12,bz,stoneMat,'tower');
    box(.88,7.0,.88,bx,19.4,bz,dressMat,'tower');
    add(new THREE.CylinderGeometry(.34,.54,1.2,4),dressMat,bx,23.85,bz,'tower',Math.PI/4);
    add(new THREE.ConeGeometry(.34,.30,4),dressMat,bx,24.60,bz,'tower',Math.PI/4);
  }
  // Battlemented parapet with raised merlons and pinnacle caps.
  box(8.75,.7,.42,0,23.35,8.42,dressMat,'tower');
  box(8.75,.7,.42,0,23.35,-.02,dressMat,'tower');
  box(.42,.7,8.45,4.2,23.35,4.2,dressMat,'tower');
  box(.42,.7,8.45,-4.2,23.35,4.2,dressMat,'tower');
  for(let i=0;i<5;i++){
    const p=-3.3+i*1.65;
    box(.62,.85,.58,p,23.95,8.42,dressMat,'tower');
    box(.62,.85,.58,p,23.95,-.02,dressMat,'tower');
    box(.58,.85,.62,4.2,23.95,4.2+p,dressMat,'tower');
    box(.58,.85,.62,-4.2,23.95,4.2+p,dressMat,'tower');
  }
  // West entrance, three stone orders, red double doors and stepped threshold.
  lancetDoor(2.35,4.45,0,0,8.43,0);
  box(3.8,.22,1.2,0,.11,9.12,dressMat,'steps');
  for(let i=0;i<3;i++)box(3.4-i*.38,.18,1.08,0,.09-i*.025,9.6+i*.88,dressMat,'steps');
  const plaqueTex=makeTexture(128,96,(ctx,w,h)=>{
    ctx.fillStyle='#c9c0ab';ctx.fillRect(0,0,w,h);
    ctx.strokeStyle='#817767';ctx.lineWidth=5;ctx.strokeRect(5,5,w-10,h-10);
    ctx.fillStyle='#514a3f';ctx.font='600 34px Georgia,serif';ctx.textAlign='center';
    ctx.fillText('1827',w/2,50);ctx.font='11px Georgia,serif';ctx.fillText('CATHEDRAL',w/2,73);
  });
  add(new THREE.BoxGeometry(1.5,1.0,.14),new THREE.MeshStandardMaterial({map:plaqueTex,roughness:.88}),0,6.35,8.48,'plaque');
  root.userData.mirrorTex=[plaqueTex,clockTex]; // read correctly when the close is mirrored to the east bank
  addWindow(0,7.0,8.44,3.15,5.1,3,0,'tower');
  // Clocks on the principal elevations, with the original west face retained.
  clockFace(0,15.2,8.46,0);
  clockFace(4.25,15.2,4.2,Math.PI/2);
  clockFace(-4.25,15.2,4.2,-Math.PI/2);
  // Belfry openings: dark recesses, paired lancets and timber louvres.
  for(const face of[0,Math.PI/2,-Math.PI/2,Math.PI]){
    const nx=Math.sin(face),nz=Math.cos(face),cx=nx*4.23,cz=4.2+nz*4.23;
    const offsets=face===0||face===Math.PI?[-.82,.82]:[-.82,.82];
    offsets.forEach(off=>{
      const wx=face===0||face===Math.PI?off:cx;
      const wz=face===0||face===Math.PI?cz:4.2+off;
      addWindow(wx,17.2,wz,1.12,3.35,1,face,'belfry');
      for(let k=0;k<5;k++){
        const slat=box(1.00,.105,.18,wx,17.55+k*.48,wz,darkMat,'belfry',face);
        slat.position.addScaledVector(new THREE.Vector3(nx,0,nz),.30);
      }
    });
  }
  // A cast bronze tenor bell, headstock and clapper behind the west louvres.
  const bellProfile=[[.02,0],[.34,.06],[.48,.26],[.55,.65],[.66,1.0],[.78,1.2],[.76,1.32],[.02,1.32]].map(p=>new THREE.Vector2(p[0],p[1]));
  const bellGeo=new THREE.LatheGeometry(bellProfile,20);bellGeo.translate(0,-1.34,0);
  add(new THREE.BoxGeometry(.8,.3,.7),woodMat,0,21.25,7.52,'belfry');
  add(bellGeo,bronzeMat,0,21.0,7.52,'belfry');
  box(.09,.75,.09,0,20.25,7.52,woodMat,'belfry');

  // BROACH TRANSITION AND OCTAGONAL SPIRE — overall tower/spire height about 185 ft.
  for(const sx of[-1,1])for(const sz of[-1,1]){
    add(new THREE.ConeGeometry(1.55,3.3,4),stoneMat,sx*2.85,24.55,4.2+sz*2.85,'spire',Math.PI/4);
  }
  const spireBase=24.0,spireHeight=30.5;
  add(new THREE.ConeGeometry(3.9,spireHeight,8,8),stoneMat,0,spireBase+spireHeight/2,4.2,'spire',Math.PI/8);
  // Eight subtle arrises follow the octagonal profile.
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4+Math.PI/8;
    const start=new THREE.Vector3(Math.sin(a)*3.78,spireBase+1.0,4.2+Math.cos(a)*3.78);
    const end=new THREE.Vector3(Math.sin(a)*.16,spireBase+spireHeight-1.0,4.2+Math.cos(a)*.16);
    const dir=end.clone().sub(start),len=dir.length();
    const rib=add(new THREE.CylinderGeometry(.035,.075,len,5),dressMat,0,0,0,'spire');
    rib.position.copy(start.clone().add(end).multiplyScalar(.5));
    rib.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),dir.normalize());
  }
  // Four small lucarnes sit low on the spire, not halfway up its silhouette.
  for(let i=0;i<4;i++){
    const a=i*Math.PI/2,rr=3.0,lx=Math.sin(a)*rr,lz=4.2+Math.cos(a)*rr;
    const dormer=new THREE.Group();root.add(dormer);
    const body=new THREE.Mesh(new THREE.BoxGeometry(.82,1.35,.72),stoneMat);
    body.position.set(lx,29.3,lz);body.rotation.y=a;body.castShadow=true;body.receiveShadow=true;body.userData.cathedralPart='spire';dormer.add(body);meshList.push(body);
    const roof=add(roofPrism(1.05,.62,.86),slateMat,lx,29.95,lz,'spire',a);
    addWindow(lx,28.75,lz,.43,.82,1,a,'spire');
  }
  add(new THREE.SphereGeometry(.24,10,8),giltMat,0,54.55,4.2,'spire');
  cross(0,54.55,4.2,1.05,giltMat,'spire');
  // A small weathering band at the base of the spire.
  add(new THREE.TorusGeometry(3.45,.12,8,8),dressMat,0,24.0,4.2,'spire').rotation.x=Math.PI/2;

  // NAVE — four principal bays, double-height centre vessel and lower aisles.
  box(.55,6.6,36,-8.2,3.3,-18,stoneMat,'nave');
  box(.55,6.6,36,8.2,3.3,-18,stoneMat,'nave');
  box(9.3,4.4,36,0,8.9,-18,stoneMat,'nave');
  box(16.9,6.6,.55,0,3.3,.27,stoneMat,'nave');
  box(9.3,4.4,.55,0,8.9,.27,stoneMat,'nave');
  add(roofPrism(9.65,3.2,.62),stoneMat,0,11.1,.27,'nave');
  add(roofPrism(9.65,3.2,36.65),slateMat,0,11.1,-18,'nave');
  // Aisle lean-to roofs with correct fall from clerestory wall to eaves.
  const aisleShape=new THREE.Shape();
  aisleShape.moveTo(0,2.65);aisleShape.lineTo(4.35,0);aisleShape.lineTo(0,0);aisleShape.closePath();
  const aisleGeo=new THREE.ExtrudeGeometry(aisleShape,{depth:36.65,bevelEnabled:false});
  aisleGeo.translate(0,0,-18.325);
  add(aisleGeo,slateMat,4.2,6.72,-18,'nave');
  const leftAisle=add(aisleGeo.clone(),slateMat,-4.2,6.72,-18,'nave');leftAisle.scale.x=-1;
  box(.34,.22,36.65,0,14.25,-18,dressMat,'nave');
  // Roof ridge caps, eaves and verge stones.
  box(.42,.24,36.8,0,14.34,-18,dressMat,'nave');
  for(const side of[-1,1]){
    box(.22,.30,36.8,side*8.48,6.72,-18,dressMat,'nave');
    box(.22,.30,36.8,side*4.22,11.12,-18,dressMat,'nave');
  }
  // Four bay rhythms, with stepped pinnacled buttresses at the divisions.
  for(let b=0;b<=4;b++){
    const z=-b*9,x=8.52;
    for(const side of[-1,1]){
      buttress(side*x,z,6.8,.95,.9,'nave');
      buttress(side*4.82,z,4.4,.72,.72,'nave');
    }
  }
  for(let b=0;b<4;b++){
    const z=-b*9-4.5;
    for(const side of[-1,1]){
      addWindow(side*8.5,1.75,z,1.62,3.55,2,side*Math.PI/2,'nave');
      addWindow(side*4.72,9.05,z,1.00,2.05,2,side*Math.PI/2,'nave');
    }
  }
  // Strong west-front lancets and a stone cross above the nave gable.
  for(const side of[-1,1])addWindow(side*6.15,2.0,.57,1.55,4.6,2,0,'nave');
  gableCross(0,14.35,.3,'nave');

  // TRANSEPTS — one projecting bay on each side creates the documented cruciform plan.
  const trZ=-33.0;
  for(const side of[-1,1]){
    const cx=side*12.35;
    box(8.1,8.8,8.1,cx,4.4,trZ,stoneMat,'transept');
    add(roofPrism(9.1,3.15,8.5),slateMat,cx,8.8,trZ,'transept',side*Math.PI/2);
    add(roofPrism(9.1,3.15,.62),stoneMat,side*16.45,8.8,trZ,'transept',side*Math.PI/2);
    addWindow(side*16.5,1.25,trZ,4.35,6.25,5,side*Math.PI/2,'transept');
    buttress(side*16.0,trZ-4.05,8.4,1.0,1.0,'transept');
    buttress(side*16.0,trZ+4.05,8.4,1.0,1.0,'transept');
    // Smaller side openings and a stone cross at the gable apex.
    addWindow(side*12.35,2.0,trZ-4.1,1.25,3.2,2,Math.PI,'transept');
    addWindow(side*12.35,2.0,trZ+4.1,1.25,3.2,2,0,'transept');
    gableCross(side*16.55,12.05,trZ,'transept',side*Math.PI/2);
    box(8.6,.22,.24,side*12.35,12.0,trZ,dressMat,'transept');
  }

  // CHANCEL — single-bay east arm with an elaborate five-light east window.
  box(11.7,8.2,9.2,0,4.1,-40.45,stoneMat,'chancel');
  add(roofPrism(12.1,3.75,9.7),slateMat,0,8.2,-40.45,'chancel');
  add(roofPrism(12.1,3.75,.58),stoneMat,0,8.2,-45.05,'chancel');
  box(.32,.23,9.8,0,12.02,-40.45,dressMat,'chancel');
  gableCross(0,12.0,-45.0,'chancel');
  addWindow(0,1.45,-45.34,4.8,6.15,5,Math.PI,'eastwindow');
  for(const side of[-1,1]){
    addWindow(side*5.88,2.0,-38.5,1.28,3.65,2,side*Math.PI/2,'chancel');
    addWindow(side*5.88,2.0,-42.45,1.28,3.65,2,side*Math.PI/2,'chancel');
  }

  // FLANKING CHAPELS — lower single-bay volumes either side of the chancel.
  for(const side of[-1,1]){
    const cx=side*8.7;
    box(5.4,6.25,9.0,cx,3.125,-40.45,stoneMat,'chapel');
    add(roofPrism(5.8,2.35,9.4),slateMat,cx,6.25,-40.45,'chapel');
    add(roofPrism(5.8,2.35,.52),stoneMat,cx,6.25,-45.0,'chapel');
    addWindow(side*11.42,1.35,-40.45,1.3,3.6,2,side*Math.PI/2,'chapel');
    addWindow(cx,1.45,-45.28,2.2,3.8,2,Math.PI,'chapel');
    buttress(side*11.25,-36.0,5.9,.7,.7,'chapel');
    buttress(side*11.25,-44.8,5.9,.7,.7,'chapel');
    gableCross(cx,8.65,-45.0,'chapel');
  }

  // SOUTH PORCH: gabled side entrance, limestone plinth and red door.
  box(3.4,4.5,3.9,9.95,2.25,-15.5,stoneMat,'porch');
  add(roofPrism(4.0,1.7,4.2),slateMat,9.95,4.5,-15.5,'porch');
  add(roofPrism(4.0,1.7,.45),stoneMat,9.95,4.5,-17.55,'porch');
  gableCross(9.95,6.2,-17.55,'porch');
  lancetDoor(1.5,3.1,11.68,0,-15.5,Math.PI/2);

  // Continuous plinth courses, visible foundation offsets and drainage ledges.
  box(9.0,.42,9.0,0,.21,4.2,dressMat,'foundation');
  box(17.25,.36,36.4,0,.18,-18,stoneMat,'foundation');
  box(12.0,.38,9.5,0,.19,-40.45,dressMat,'foundation');
  for(const side of[-1,1]){
    box(5.7,.34,9.3,side*8.7,.17,-40.45,dressMat,'foundation');
    box(8.25,.34,8.3,side*12.35,.17,trZ,dressMat,'foundation');
  }
  return root;
}

function startGame(){
"use strict";
/* ============ utilities ============ */
const $ = id => document.getElementById(id);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const lerp=(a,b,t)=>a+(b-a)*t;
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
function mulberry32(seed){let a=seed>>>0;return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
let rng = mulberry32(1);
const rand=(a,b)=>a+rng()*(b-a);
const pick=arr=>arr[Math.floor(rng()*arr.length)];

/* value noise */
let noiseSeed=1;
function hash2(x,y){let h=Math.sin(x*127.1+y*311.7+noiseSeed*74.7)*43758.5453;return h-Math.floor(h);}
function vnoise(x,y){
  const xi=Math.floor(x), yi=Math.floor(y), xf=x-xi, yf=y-yi;
  const u=xf*xf*(3-2*xf), v=yf*yf*(3-2*yf);
  return lerp(lerp(hash2(xi,yi),hash2(xi+1,yi),u), lerp(hash2(xi,yi+1),hash2(xi+1,yi+1),u), v);
}
function fbm(x,y){return vnoise(x,y)*0.6+vnoise(x*2.3,y*2.3)*0.28+vnoise(x*5.1,y*5.1)*0.12;}

/* ============ game state ============ */
const STAGES=[
  {name:"テント",       need:6,  w:5,   d:4,   floors:1},
  {name:"小屋",         need:10, w:6.4, d:4.6, floors:1},
  {name:"平屋のおうち", need:14, w:8.4, d:5.2, floors:1},
  {name:"広い平屋",     need:18, w:10.4,d:5.4, floors:1},
  {name:"二階建て",     need:24, w:10.4,d:5.4, floors:2},
  {name:"お屋敷",       need:32, w:12.4,d:5.8, floors:2},
  {name:"お城",         need:999,w:13.4,d:6.2, floors:2},
];
const CHAR_TYPES=[
  {id:"rabbit", name:"ウサギ",   kind:"animal", body:0xf6e3ec, face:0xfff6f9, accent:0xf2a7c3, dress:0xf28bb4, ear:"long"},
  {id:"bear",   name:"クマ",     kind:"animal", body:0xb07a4f, face:0xe8c39a, accent:0x8a5a36, dress:0x5b8dd9, ear:"round"},
  {id:"cat",    name:"ネコ",     kind:"animal", body:0xf2b25c, face:0xffe3ba, accent:0xd98a3a, dress:0x7fc96b, ear:"point"},
  {id:"dog",    name:"イヌ",     kind:"animal", body:0xe8dcc8, face:0xfffaf0, accent:0xa97c50, dress:0xe2604f, ear:"floppy"},
  {id:"fox",    name:"キツネ",   kind:"animal", body:0xe87f3f, face:0xfff1e0, accent:0xb85a26, dress:0x3f9d8f, ear:"point"},
  {id:"panda",  name:"パンダ",   kind:"animal", body:0xf5f5f5, face:0xffffff, accent:0x3a3a42, dress:0xf5c542, ear:"round"},
  {id:"girl",   name:"女の子",   kind:"human",  body:0xffd9c2, face:0xffe4d0, accent:0x6b4226, dress:0xf28bb4, ear:"hair", hair:0x6b4226},
  {id:"boy",    name:"男の子",   kind:"human",  body:0xffd9c2, face:0xffe4d0, accent:0x2e2a33, dress:0x4f9dd9, ear:"hair", hair:0x2e2a33},
  {id:"mother", name:"お母さん", kind:"human",  body:0xffd9c2, face:0xffe4d0, accent:0x8a4a2b, dress:0x9b7ed9, ear:"bun",  hair:0x8a4a2b},
  {id:"grandpa",name:"おじいちゃん",kind:"human",body:0xf2cfae, face:0xf7dcbc, accent:0xd9d9d9, dress:0x6b8f71, ear:"hair", hair:0xd9d9d9},
];
const PET_TYPES=[
  {id:"petdog", name:"犬", body:0xd9a05b, accent:0xa97c50},
  {id:"petcat", name:"猫", body:0x9aa3b2, accent:0x6e7787},
];
const FURN=[
  {id:"bed",   name:"ベッド",     icon:"🛏", cost:60, w:1.1, d:2.0},
  {id:"table", name:"食卓と椅子", icon:"🍽", cost:50, w:1.7, d:1.1},
  {id:"bath",  name:"お風呂",     icon:"🛁", cost:70, w:1.8, d:1.0},
  {id:"sofa",  name:"ソファ",     icon:"🛋", cost:45, w:1.9, d:0.9},
  {id:"shelf", name:"本棚",       icon:"📚", cost:40, w:1.4, d:0.5},
  {id:"lamp",  name:"ランプ",     icon:"💡", cost:25, w:0.5, d:0.5},
  {id:"rug",   name:"ラグ",       icon:"🟠", cost:20, w:2.0, d:1.4},
  {id:"plant", name:"観葉植物",   icon:"🪴", cost:25, w:0.6, d:0.6},
];
const FAMILY_COST=150, PET_COST=80;

let G = {
  mode:"place",            // place | play
  view:"out",              // out | in
  seed: Math.floor(Math.random()*1e9),
  home:null,               // {x,z}
  stage:0, progress:0,
  points:140,
  timeMin: 8*60, day:1, speed:1, paused:false,
  residents:[], pets:[], furniture:[],
  nextFid:1,
  watchAcc:0, soundOn:true,
};

/* ============ three setup ============ */
const canvas=$("scene");
const IS_SMALL_SCREEN=Math.min(innerWidth,innerHeight)<=520;
const PIXEL_RATIO_CAP=IS_SMALL_SCREEN?1.75:2;
const SHADOW_SIZE=IS_SMALL_SCREEN?1024:2048;
let renderer=null, rendererLowEnd=false;
{
  const attempts=[
    {canvas, antialias:true, powerPreference:"high-performance"},
    {canvas, antialias:false},
    {canvas, antialias:false, failIfMajorPerformanceCaveat:false},
  ];
  let lastErr=null;
  for(let i=0;i<attempts.length;i++){
    try{ renderer=new THREE.WebGLRenderer(attempts[i]); rendererLowEnd=i>0; break; }
    catch(e){ lastErr=e; renderer=null; }
  }
  if(!renderer){
    if(window.__showBootProblem) window.__showBootProblem("この端末では3D描画を開始できませんでした。もう一度読み込んでみてください");
    throw lastErr||new Error("WebGL unavailable");
  }
}
renderer.setPixelRatio(Math.min(devicePixelRatio||1, rendererLowEnd?1.25:PIXEL_RATIO_CAP));
renderer.shadowMap.enabled=!rendererLowEnd;
renderer.shadowMap.type=THREE.PCFShadowMap;
canvas.addEventListener("webglcontextlost",e=>{
  e.preventDefault();
  if(window.__showBootProblem) window.__showBootProblem("描画が止まってしまいました。もう一度読み込んでください");
});
canvas.addEventListener("webglcontextrestored",()=>{
  resize();
  const bar=$("toolbar"); if(bar) bar.innerHTML="";
  refreshToolbar();
});
if(THREE.SRGBColorSpace!==undefined) renderer.outputColorSpace=THREE.SRGBColorSpace;
else if(THREE.sRGBEncoding!==undefined) renderer.outputEncoding=THREE.sRGBEncoding;
renderer.toneMapping=THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.12;
const scene=new THREE.Scene();
scene.fog=new THREE.Fog(0xcfeef7, 120, 293);
const inScene=new THREE.Scene();
inScene.background=new THREE.Color(0x2e2438);
const camera=new THREE.PerspectiveCamera(46, 1, 0.1, 800);
function resize(){
  renderer.setPixelRatio(Math.min(devicePixelRatio||1, rendererLowEnd?1.25:PIXEL_RATIO_CAP));
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect=innerWidth/innerHeight;
  camera.fov=camera.aspect<0.75?60:(camera.aspect<1?54:46);
  camera.updateProjectionMatrix();
}
addEventListener("resize", resize); resize();

const hemi=new THREE.HemisphereLight(0xcfe8ff, 0x8a9a6a, 0.85); scene.add(hemi);
const sun=new THREE.DirectionalLight(0xfff2d8, 1.25);
sun.castShadow=true;
sun.shadow.mapSize.set(SHADOW_SIZE,SHADOW_SIZE);
sun.shadow.camera.left=-73; sun.shadow.camera.right=73;
sun.shadow.camera.top=73; sun.shadow.camera.bottom=-73;
sun.shadow.camera.far=293; sun.shadow.bias=-0.0006;
scene.add(sun); scene.add(sun.target);
const inHemi=new THREE.HemisphereLight(0xfff4e0, 0x8a6a55, 0.95); inScene.add(inHemi);
const inSun=new THREE.DirectionalLight(0xffe8c8, 0.75);
inSun.position.set(6,12,14); inSun.castShadow=true;
inSun.shadow.mapSize.set(SHADOW_SIZE,SHADOW_SIZE);
inSun.shadow.camera.left=-12; inSun.shadow.camera.right=12;
inSun.shadow.camera.top=14; inSun.shadow.camera.bottom=-4;
inScene.add(inSun);

const matCache={};
function mat(color, rough){
  const k=color+"_"+(rough||0.9);
  if(!matCache[k]) matCache[k]=new THREE.MeshStandardMaterial({color, roughness:rough||0.9, metalness:0});
  return matCache[k];
}
function box(w,h,d,color,x,y,z,parent){
  const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d), mat(color));
  m.position.set(x||0,y||0,z||0); m.castShadow=true; m.receiveShadow=true;
  if(parent) parent.add(m); return m;
}
function cyl(rt,rb,h,color,x,y,z,parent,seg){
  const m=new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,seg||14), mat(color));
  m.position.set(x||0,y||0,z||0); m.castShadow=true; m.receiveShadow=true;
  if(parent) parent.add(m); return m;
}
function sph(r,color,x,y,z,parent,sx,sy,sz){
  const m=new THREE.Mesh(new THREE.SphereGeometry(r,18,14), mat(color));
  m.position.set(x||0,y||0,z||0); m.castShadow=true; m.receiveShadow=true;
  if(sx) m.scale.set(sx,sy,sz);
  if(parent) parent.add(m); return m;
}
function cone(r,h,color,x,y,z,parent,seg){
  const m=new THREE.Mesh(new THREE.ConeGeometry(r,h,seg||14), mat(color));
  m.position.set(x||0,y||0,z||0); m.castShadow=true; m.receiveShadow=true;
  if(parent) parent.add(m); return m;
}

/* ============ island generation (NEON terrain-gen) ============ */
let island=null;
const CELL=0.62;              // world units per terrain cell (uniform scale)
const GRID=256;               // terrain grid (256x256)
function gridToWorld(gx,gy){ return {x:(gx-(GRID-1)/2)*CELL, z:(gy-(GRID-1)/2)*CELL}; }
function worldToGrid(x,z){ return {gx:x/CELL+(GRID-1)/2, gy:z/CELL+(GRID-1)/2}; }
function sampleMap(map,x,z){
  const {gx,gy}=worldToGrid(x,z);
  const x0=clamp(Math.floor(gx),0,GRID-2), y0=clamp(Math.floor(gy),0,GRID-2);
  const fx=clamp(gx-x0,0,1), fy=clamp(gy-y0,0,1);
  const i=y0*GRID+x0;
  return lerp(lerp(map[i],map[i+1],fx), lerp(map[i+GRID],map[i+GRID+1],fx), fy);
}
function heightAt(x,z){
  if(!island||!island.data) return 0;
  const d=Math.hypot(x,z);
  const h=sampleMap(island.data.heightMap,x,z)*CELL;
  // outside the grid: sink to sea floor
  const sinkR=GRID*CELL*0.49;
  return d>sinkR ? lerp(h,-3.2,smooth(sinkR,sinkR+19,d)) : h;
}
function waterTypeAt(x,z){
  if(!island||!island.data) return 0;
  const {gx,gy}=worldToGrid(x,z);
  const ix=Math.round(gx), iy=Math.round(gy);
  if(ix<0||iy<0||ix>=GRID||iy>=GRID) return 1;
  return island.data.waterTypeMap[iy*GRID+ix];
}
function waterLevelAt(x,z){
  if(!island||!island.data) return 0;
  return sampleMap(island.data.waterLevelMap,x,z)*CELL;
}
function slopeAt(x,z){
  const e=0.9;
  return Math.max(Math.abs(heightAt(x+e,z)-heightAt(x-e,z)),Math.abs(heightAt(x,z+e)-heightAt(x,z-e)))/(2*e);
}
const CANDIDATE_LABELS={lakeside:"湖のほとり",riverside:"川のほとり",coastal:"海のそば",meadow:"草原"};
function buildIsland(seed){
  if(island){ scene.remove(island.group); }
  rng=mulberry32(seed); noiseSeed=seed%997;
  const data=TerrainGen.generateTerrain(seed,{width:GRID,height:GRID});
  island={data, group:new THREE.Group(), markers:[]};
  scene.add(island.group);
  const grp=island.group;

  // terrain mesh from heightMap
  const SEG=200, SIZE=GRID*CELL;
  const geo=new THREE.PlaneGeometry(SIZE,SIZE,SEG,SEG);
  geo.rotateX(-Math.PI/2);
  const pos=geo.attributes.position;
  const colors=new Float32Array(pos.count*3);
  const cSand=new THREE.Color(0xf2dfae), cGrass1=new THREE.Color(0x77c25e),
        cGrass2=new THREE.Color(0x4da653), cForest=new THREE.Color(0x3d8f4f),
        cRock=new THREE.Color(0x9a8d80), cSnow=new THREE.Color(0xffffff),
        cBed=new THREE.Color(0xcdbb8a), cMeadow=new THREE.Color(0xa8d86a),
        cRiverBed=new THREE.Color(0xb8a888);
  const tmp=new THREE.Color();
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i), z=pos.getZ(i);
    const h=heightAt(x,z);
    pos.setY(i,h);
    const sl=slopeAt(x,z);
    const wt=waterTypeAt(x,z);
    const n=fbm(x*0.09+40,z*0.09+40);
    if(wt===2||wt===3) tmp.copy(cRiverBed);
    else if(h<0.14) tmp.copy(cBed);
    else if(h<0.62) tmp.copy(cSand);
    else{
      tmp.copy(cGrass1).lerp(cGrass2, clamp(n*1.4-0.2,0,1));
      if(n>0.62) tmp.lerp(cForest,(n-0.62)*1.6);
      if(n<0.34) tmp.lerp(cMeadow,(0.34-n)*1.5);
    }
    if(wt===0 && sl>0.55) tmp.lerp(cRock, clamp((sl-0.55)*1.6,0,0.9));
    if(h>8.8) tmp.lerp(cRock, clamp((h-8.8)/2.4,0,0.75));
    if(h>11.6) tmp.lerp(cSnow, clamp((h-11.6)/1.8,0,1));
    const v=0.94+hash2(x*3.1,z*3.1)*0.1;
    colors[i*3]=tmp.r*v; colors[i*3+1]=tmp.g*v; colors[i*3+2]=tmp.b*v;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(colors,3));
  geo.computeVertexNormals();
  const terrain=new THREE.Mesh(geo, new THREE.MeshStandardMaterial({vertexColors:true, roughness:1}));
  terrain.receiveShadow=true; terrain.name="terrain";
  grp.add(terrain); island.terrain=terrain;

  // sea
  const sea=new THREE.Mesh(new THREE.CircleGeometry(507,48),
    new THREE.MeshStandardMaterial({color:0x2f9ec4, roughness:0.35, metalness:0.05, transparent:true, opacity:0.92}));
  sea.rotation.x=-Math.PI/2; sea.position.y=0.02; sea.receiveShadow=true;
  grp.add(sea); island.sea=sea;
  const foam=new THREE.Mesh(new THREE.RingGeometry(58,63.3,64),
    new THREE.MeshBasicMaterial({color:0xffffff, transparent:true, opacity:0.24, side:THREE.DoubleSide}));
  foam.rotation.x=-Math.PI/2; foam.position.y=0.07; grp.add(foam); island.foam=foam;

  // lake + river water surface from waterLevelMap / waterTypeMap
  {
    const verts=[], idx=[];
    let vi=0;
    for(let gy=0;gy<GRID-1;gy++)for(let gx=0;gx<GRID-1;gx++){
      const i=gy*GRID+gx;
      const wt=data.waterTypeMap[i];
      if(wt!==2&&wt!==3) continue;
      const corners=[[gx,gy],[gx+1,gy],[gx,gy+1],[gx+1,gy+1]];
      corners.forEach(([cx,cy])=>{
        const w=gridToWorld(cx,cy);
        verts.push(w.x, data.waterLevelMap[cy*GRID+cx]*CELL+0.015, w.z);
      });
      idx.push(vi,vi+2,vi+1, vi+1,vi+2,vi+3);
      vi+=4;
    }
    const wgeo=new THREE.BufferGeometry();
    wgeo.setAttribute("position", new THREE.Float32BufferAttribute(verts,3));
    wgeo.setIndex(idx); wgeo.computeVertexNormals();
    const waterMesh=new THREE.Mesh(wgeo, new THREE.MeshStandardMaterial({
      color:0x35a3d8, roughness:0.16, transparent:true, opacity:0.9, side:THREE.DoubleSide}));
    waterMesh.receiveShadow=true;
    grp.add(waterMesh);
  }

  // flat-candidate markers (tent placement guide)
  island.candidates=data.flatCandidates.map(c=>{
    const w=gridToWorld(c.x,c.y);
    return {x:w.x, z:w.z, tag:c.tag, score:c.score, label:CANDIDATE_LABELS[c.tag]||"平地"};
  });
  const markerGroup=new THREE.Group(); grp.add(markerGroup);
  island.markerGroup=markerGroup;
  island.candidates.forEach((c,i)=>{
    const g=new THREE.Group();
    const y=heightAt(c.x,c.z);
    g.position.set(c.x,y+0.1,c.z);
    const markerScale=IS_SMALL_SCREEN?1.5:1;
    const ring=new THREE.Mesh(new THREE.RingGeometry(1.55,1.85,36),
      new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0.9,side:THREE.DoubleSide,depthWrite:false}));
    ring.rotation.x=-Math.PI/2; ring.scale.setScalar(markerScale); g.add(ring);
    const dot=new THREE.Mesh(new THREE.CircleGeometry(0.32,20),
      new THREE.MeshBasicMaterial({color:0xf5c542,transparent:true,opacity:0.95,depthWrite:false}));
    dot.rotation.x=-Math.PI/2; dot.position.y=0.02; dot.scale.setScalar(markerScale); g.add(dot);
    // label sprite
    const cv=document.createElement("canvas"); cv.width=320; cv.height=96;
    const ctx=cv.getContext("2d");
    ctx.fillStyle="rgba(255,252,246,0.94)";
    ctx.strokeStyle="rgba(200,160,110,0.9)"; ctx.lineWidth=5;
    const bx=36,by=14,bw=248,bh=62,br=30;
    ctx.beginPath();
    ctx.moveTo(bx+br,by); ctx.arcTo(bx+bw,by,bx+bw,by+bh,br); ctx.arcTo(bx+bw,by+bh,bx,by+bh,br);
    ctx.arcTo(bx,by+bh,bx,by,br); ctx.arcTo(bx,by,bx+bw,by,br); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle="#7a5a3a"; ctx.font="900 38px 'Zen Maru Gothic',sans-serif";
    ctx.textAlign="center"; ctx.textBaseline="middle";
    ctx.fillText(c.label,160,47);
    const tex=new THREE.CanvasTexture(cv);
    const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,depthWrite:false}));
    sp.scale.set(4.6*markerScale,1.38*markerScale,1); sp.position.y=2.6*markerScale;
    g.add(sp);
    markerGroup.add(g);
    island.markers.push({g,ring,phase:i*1.1});
  });

  // trees (instanced)
  const treeSpots=[], pineSpots=[], sakuraSpots=[];
  let tries=0;
  while(treeSpots.length+pinesCount(pineSpots)+sakuraSpots.length<370 && tries<7000){
    tries++;
    const a=rand(0,Math.PI*2), rr=Math.sqrt(rng())*60;
    const x=Math.cos(a)*rr, z=Math.sin(a)*rr;
    const h=heightAt(x,z);
    if(h<0.6||h>10.5) continue;
    if(waterTypeAt(x,z)!==0) continue;
    if(slopeAt(x,z)>0.62) continue;
    const forest=fbm(x*0.06+80,z*0.06+80);
    if(forest<0.42 && rng()>0.25) continue;
    if(G.home && Math.hypot(x-G.home.x,z-G.home.z)<6.5) continue;
    if(h>5.2) pineSpots.push({x,z,h,s:rand(0.8,1.35)});
    else if(rng()<0.1) sakuraSpots.push({x,z,h,s:rand(0.85,1.2)});
    else treeSpots.push({x,z,h,s:rand(0.8,1.4)});
  }
  function pinesCount(a){return a.length;}
  island.treeSpots=treeSpots.concat(pineSpots);
  const dummy=new THREE.Object3D();
  function instanced(geoI, material, spots, fn){
    if(!spots.length) return;
    const im=new THREE.InstancedMesh(geoI, material, spots.length);
    spots.forEach((s,i)=>{ fn(s,dummy); dummy.updateMatrix(); im.setMatrixAt(i,dummy.matrix); });
    im.castShadow=true; im.receiveShadow=true; grp.add(im); return im;
  }
  const allTrees=treeSpots.concat(sakuraSpots).concat(pineSpots);
  // remember tree meshes so trees around a chosen tent spot can be felled
  island.treeMeshes=[];
  function treeInstanced(geoI, material, spots, fn){
    const im=instanced(geoI, material, spots, fn);
    if(im) island.treeMeshes.push({mesh:im, spots});
    return im;
  }
  treeInstanced(new THREE.CylinderGeometry(0.14,0.22,1.1,7), mat(0x8a5a36), allTrees,
    (s,d)=>{d.position.set(s.x,s.h+0.5*s.s,s.z); d.scale.setScalar(s.s); d.rotation.set(0,hash2(s.x,s.z)*6.28,0);});
  treeInstanced(new THREE.SphereGeometry(1.05,12,10), mat(0x4da653), treeSpots,
    (s,d)=>{d.position.set(s.x,s.h+1.75*s.s,s.z); d.scale.set(s.s,s.s*0.92,s.s); d.rotation.set(0,hash2(s.z,s.x)*6.28,0);});
  treeInstanced(new THREE.SphereGeometry(0.72,10,8), mat(0x65b95e), treeSpots,
    (s,d)=>{d.position.set(s.x+0.55*s.s,s.h+1.25*s.s,s.z+0.3*s.s); d.scale.setScalar(s.s); d.rotation.set(0,0,0);});
  treeInstanced(new THREE.SphereGeometry(1.1,12,10), mat(0xf6b8d0), sakuraSpots,
    (s,d)=>{d.position.set(s.x,s.h+1.8*s.s,s.z); d.scale.set(s.s,s.s*0.85,s.s); d.rotation.set(0,0,0);});
  treeInstanced(new THREE.ConeGeometry(0.95,2.6,9), mat(0x2f7d4f), pineSpots,
    (s,d)=>{d.position.set(s.x,s.h+2.0*s.s,s.z); d.scale.setScalar(s.s); d.rotation.set(0,hash2(s.x,s.z)*6.28,0);});
  treeInstanced(new THREE.ConeGeometry(0.65,1.7,9), mat(0x37915c), pineSpots,
    (s,d)=>{d.position.set(s.x,s.h+3.1*s.s,s.z); d.scale.setScalar(s.s); d.rotation.set(0,0,0);});
  // apples on some round trees
  const appleSpots=[];
  treeSpots.forEach(s=>{ if(rng()<0.35) for(let i=0;i<4;i++)
    appleSpots.push({x:s.x+rand(-0.8,0.8)*s.s, y:s.h+rand(1.2,2.2)*s.s, z:s.z+rand(-0.8,0.8)*s.s}); });
  treeInstanced(new THREE.SphereGeometry(0.13,8,7), mat(0xe2604f), appleSpots,
    (s,d)=>{d.position.set(s.x,s.y,s.z); d.scale.setScalar(1); d.rotation.set(0,0,0);});

  // flowers & grass & rocks
  const flowerSpots=[], grassSpots=[], rockSpots=[];
  tries=0;
  while(flowerSpots.length<460 && tries<5300){
    tries++;
    const a=rand(0,Math.PI*2), rr=Math.sqrt(rng())*55;
    const x=Math.cos(a)*rr, z=Math.sin(a)*rr, h=heightAt(x,z);
    if(h<0.55||h>6||slopeAt(x,z)>0.5||waterTypeAt(x,z)!==0) continue;
    flowerSpots.push({x,z,h,c:pick([0xf28bb4,0xffffff,0xf5c542,0xb79ced,0xff8a75])});
  }
  tries=0;
  while(grassSpots.length<750 && tries<7000){
    tries++;
    const a=rand(0,Math.PI*2), rr=Math.sqrt(rng())*56;
    const x=Math.cos(a)*rr, z=Math.sin(a)*rr, h=heightAt(x,z);
    if(h<0.5||h>8||slopeAt(x,z)>0.6||waterTypeAt(x,z)!==0) continue;
    grassSpots.push({x,z,h,s:rand(0.7,1.5)});
  }
  tries=0;
  while(rockSpots.length<82 && tries<3600){
    tries++;
    const a=rand(0,Math.PI*2), rr=Math.sqrt(rng())*57;
    const x=Math.cos(a)*rr, z=Math.sin(a)*rr, h=heightAt(x,z);
    if(h<-0.4) continue;
    rockSpots.push({x,z,h,s:rand(0.3,1.15)});
  }
  const flowerIM=new THREE.InstancedMesh(new THREE.SphereGeometry(0.14,8,7),
    new THREE.MeshStandardMaterial({roughness:0.8}), Math.max(1,flowerSpots.length));
  flowerSpots.forEach((s,i)=>{
    dummy.position.set(s.x,s.h+0.24,s.z); dummy.scale.set(1,0.75,1); dummy.rotation.set(0,0,0);
    dummy.updateMatrix(); flowerIM.setMatrixAt(i,dummy.matrix);
    flowerIM.setColorAt(i,new THREE.Color(s.c));
  });
  grp.add(flowerIM);
  instanced(new THREE.ConeGeometry(0.17,0.5,6), mat(0x5cb56a), grassSpots,
    (s,d)=>{d.position.set(s.x,s.h+0.22*s.s,s.z); d.scale.setScalar(s.s); d.rotation.set(rand(-0.15,0.15),0,rand(-0.15,0.15));});
  instanced(new THREE.DodecahedronGeometry(0.55,0), mat(0xa79a8a), rockSpots,
    (s,d)=>{d.position.set(s.x,s.h+0.18*s.s,s.z); d.scale.set(s.s,s.s*0.75,s.s); d.rotation.set(hash2(s.x,s.z)*3,hash2(s.z,s.x)*3,0);});

  // clouds
  island.clouds=[];
  for(let i=0;i<9;i++){
    const c=new THREE.Group();
    const cm=new THREE.MeshStandardMaterial({color:0xffffff, roughness:1, transparent:true, opacity:0.92});
    const n=3+Math.floor(rand(0,3));
    for(let j=0;j<n;j++){
      const m=new THREE.Mesh(new THREE.SphereGeometry(rand(1.6,3.2),12,10), cm);
      m.position.set(j*rand(1.8,2.6)-n, rand(-0.4,0.5), rand(-1,1));
      m.scale.y=0.55; c.add(m);
    }
    const a=rand(0,Math.PI*2), rr=rand(24,96);
    c.position.set(Math.cos(a)*rr, rand(24,36), Math.sin(a)*rr);
    grp.add(c); island.clouds.push(c);
  }
  // stars + moon + sun ball
  const starGeo=new THREE.BufferGeometry();
  const sp=new Float32Array(420*3);
  for(let i=0;i<420;i++){
    const a=rand(0,Math.PI*2), e=rand(0.12,1.4), R=253;
    sp[i*3]=Math.cos(a)*Math.cos(e)*R; sp[i*3+1]=Math.sin(e)*R; sp[i*3+2]=Math.sin(a)*Math.cos(e)*R;
  }
  starGeo.setAttribute("position", new THREE.BufferAttribute(sp,3));
  island.stars=new THREE.Points(starGeo, new THREE.PointsMaterial({color:0xffffff,size:1.6,transparent:true,opacity:0,sizeAttenuation:false}));
  grp.add(island.stars);
  island.moon=sph(5,0xf6efce,0,0,0,grp); island.moon.material=new THREE.MeshBasicMaterial({color:0xf6efce});
  island.moon.castShadow=false;
  island.sunBall=sph(6,0xffdf8a,0,0,0,grp); island.sunBall.material=new THREE.MeshBasicMaterial({color:0xffdf8a});
  island.sunBall.castShadow=false;
}

/* ============ characters ============ */
function buildChibi(type){
  const g=new THREE.Group();
  const inner=new THREE.Group(); g.add(inner);
  const dress=type.dress, skin=type.kind==="human"?0xffd9c2:type.body;
  // body (dress cone-ish)
  const body=cyl(0.21,0.34,0.52,dress,0,0.42,0,inner,14);
  sph(0.24,dress,0,0.66,0,inner,1,0.75,1);
  // collar
  const collar=new THREE.Mesh(new THREE.TorusGeometry(0.16,0.055,8,18), mat(0xffffff));
  collar.position.y=0.74; collar.rotation.x=Math.PI/2; collar.castShadow=true; inner.add(collar);
  // feet
  const footL=sph(0.11,0x6b4e33,-0.14,0.07,0.1,inner,1,0.6,1.35);
  const footR=sph(0.11,0x6b4e33, 0.14,0.07,0.1,inner,1,0.6,1.35);
  // arms
  function arm(side){
    const pivot=new THREE.Group(); pivot.position.set(0.26*side,0.66,0); inner.add(pivot);
    const a=cyl(0.075,0.065,0.36,dress,0.05*side,-0.15,0,pivot,10);
    a.rotation.z=0.35*side;
    sph(0.085,skin,0.13*side,-0.33,0,pivot);
    return pivot;
  }
  const armL=arm(-1), armR=arm(1);
  // head
  const headG=new THREE.Group(); headG.position.y=1.02; inner.add(headG);
  sph(0.34,type.face,0,0,0,headG,1,0.94,0.96);
  // muzzle for animals
  if(type.kind==="animal"){
    sph(0.16,0xffffff,0,-0.1,0.27,headG,1.15,0.75,0.8);
    sph(0.055,type.id==="panda"?0x3a3a42:0x8a4a3c,0,-0.04,0.42,headG,1.2,0.8,0.8);
  }
  // eyes
  const eyeMat=new THREE.MeshBasicMaterial({color:0x33302e});
  [-1,1].forEach(s=>{
    const e=new THREE.Mesh(new THREE.SphereGeometry(0.045,10,8), eyeMat);
    e.position.set(0.13*s,0.03,0.31); e.scale.set(0.8,1.25,0.6); headG.add(e);
    const hl=new THREE.Mesh(new THREE.SphereGeometry(0.016,8,6), new THREE.MeshBasicMaterial({color:0xffffff}));
    hl.position.set(0.13*s+0.015,0.06,0.345); headG.add(hl);
    // cheek
    const ch=sph(0.07,0xf6a8b8,0.21*s,-0.09,0.26,headG,1,0.7,0.45);
    ch.material=new THREE.MeshStandardMaterial({color:0xf6a8b8,roughness:1,transparent:true,opacity:0.75});
    ch.castShadow=false;
  });
  if(type.kind==="human"){
    sph(0.035,0xd96a6a,0,-0.13,0.325,headG,1.5,0.6,0.5); // mouth
  }
  // ears / hair
  if(type.ear==="long"){
    [-1,1].forEach(s=>{
      const e=sph(0.11,type.body,0.15*s,0.52,-0.02,headG,0.75,2.5,0.5);
      e.rotation.z=-0.14*s;
      const ei=sph(0.065,0xf6b8d0,0.15*s,0.52,0.045,headG,0.7,2.3,0.35);
      ei.rotation.z=-0.14*s;
    });
  }else if(type.ear==="round"){
    [-1,1].forEach(s=>{
      sph(0.13,type.accent,0.24*s,0.26,-0.02,headG);
      sph(0.07,type.face,0.24*s,0.26,0.07,headG,1,1,0.5);
    });
    if(type.id==="panda"){ // eye patches
      [-1,1].forEach(s=>{ const p=sph(0.1,0x3a3a42,0.14*s,0.04,0.27,headG,0.85,1.2,0.5); p.rotation.z=0.3*s; });
      // re-add eyes on top
      [-1,1].forEach(s=>{
        const e=new THREE.Mesh(new THREE.SphereGeometry(0.04,10,8), new THREE.MeshBasicMaterial({color:0xffffff}));
        e.position.set(0.13*s,0.05,0.335); headG.add(e);
      });
    }
  }else if(type.ear==="point"){
    [-1,1].forEach(s=>{
      const e=cone(0.13,0.3,type.body,0.2*s,0.36,-0.02,headG,10);
      e.rotation.z=-0.18*s;
      const ei=cone(0.07,0.18,0xf6b8d0,0.2*s,0.34,0.05,headG,10);
      ei.rotation.z=-0.18*s;
    });
  }else if(type.ear==="floppy"){
    [-1,1].forEach(s=>{
      const e=sph(0.12,type.accent,0.32*s,0.08,-0.02,headG,0.55,1.7,0.8);
      e.rotation.z=0.22*s;
    });
  }else{ // hair / bun
    const hair=sph(0.365,type.hair,0,0.09,-0.045,headG,1,0.92,1);
    // face opening: overlay face-colored sphere slightly forward-low
    sph(0.325,type.face,0,-0.045,0.055,headG,0.94,0.9,0.94);
    [-1,1].forEach(s=>{
      const e=new THREE.Mesh(new THREE.SphereGeometry(0.045,10,8), eyeMat);
      e.position.set(0.13*s,0.0,0.345); e.scale.set(0.8,1.25,0.6); headG.add(e);
      const ch=sph(0.07,0xf6a8b8,0.21*s,-0.12,0.29,headG,1,0.7,0.45);
      ch.material=new THREE.MeshStandardMaterial({color:0xf6a8b8,roughness:1,transparent:true,opacity:0.75});
      ch.castShadow=false;
    });
    sph(0.035,0xd96a6a,0,-0.16,0.355,headG,1.5,0.6,0.5);
    if(type.id==="girl"){
      [-1,1].forEach(s=>{
        sph(0.13,type.hair,0.34*s,-0.18,-0.05,headG,0.7,1.6,0.7); // twin tails
        sph(0.07,0xf28bb4,0.3*s,0.14,0.05,headG); // ribbon
      });
    }
    if(type.ear==="bun"){
      sph(0.15,type.hair,0,0.42,-0.08,headG);
      sph(0.34,type.hair,0,-0.16,-0.17,headG,0.95,1.05,0.6); // back hair
    }
    if(type.id==="grandpa"){
      const beard=cone(0.17,0.42,0xf2f2f2,0,-0.36,0.2,headG,12);
      beard.rotation.x=0.25;
      [-1,1].forEach(s=>{ const b=box(0.13,0.035,0.03,0xf2f2f2,0.13*s,0.1,0.35,headG); b.rotation.z=0.15*s; });
    }
  }
  // tail
  if(type.kind==="animal"){
    if(type.id==="fox"){
      const t=cone(0.17,0.62,type.body,0,0.42,-0.42,inner,10);
      t.rotation.x=-0.9;
      const tip=cone(0.11,0.28,0xffffff,0,0.62,-0.62,inner,10); tip.rotation.x=-0.9;
    }else if(type.id==="rabbit"||type.id==="bear"||type.id==="panda"){
      sph(0.13,0xffffff,0,0.34,-0.32,inner);
    }else{
      const t=cyl(0.045,0.06,0.42,type.accent,0,0.5,-0.36,inner,8);
      t.rotation.x=0.8;
    }
  }
  g.userData={inner,armL,armR,headG,footL,footR};
  return g;
}
function buildPet(type){
  const g=new THREE.Group(); const inner=new THREE.Group(); g.add(inner);
  sph(0.3,type.body,0,0.36,0,inner,0.85,0.8,1.25);
  sph(0.24,type.body,0,0.52,0.42,inner);
  sph(0.12,0xffffff,0,0.44,0.6,inner,1,0.75,0.9);
  sph(0.045,0x33302e,0,0.5,0.71,inner);
  [-1,1].forEach(s=>{
    const e=new THREE.Mesh(new THREE.SphereGeometry(0.035,8,7), new THREE.MeshBasicMaterial({color:0x33302e}));
    e.position.set(0.1*s,0.58,0.62); inner.add(e);
    if(type.id==="petdog"){
      const ear=sph(0.1,type.accent,0.2*s,0.55,0.36,inner,0.5,1.5,0.8); ear.rotation.z=0.25*s;
    }else{
      cone(0.09,0.2,type.body,0.14*s,0.74,0.4,inner,8);
    }
    cyl(0.055,0.05,0.3,type.body,0.15*s,0.15,0.24,inner,8);
    cyl(0.055,0.05,0.3,type.body,0.15*s,0.15,-0.26,inner,8);
  });
  const tail=cyl(0.035,0.05,0.4,type.accent,0,0.52,-0.45,inner,8);
  tail.rotation.x=type.id==="petcat"?-0.5:0.9;
  // collar
  const col=new THREE.Mesh(new THREE.TorusGeometry(0.19,0.04,8,16), mat(0xe2604f));
  col.position.set(0,0.5,0.38); col.rotation.x=1.2; inner.add(col);
  g.userData={inner,tail};
  g.scale.setScalar(0.85);
  return g;
}
function buildBeast(){
  const g=new THREE.Group(); const inner=new THREE.Group(); g.add(inner);
  const dark=0x3d3a4a;
  sph(0.55,dark,0,0.72,0,inner,0.9,0.85,1.45);
  sph(0.4,dark,0,0.95,0.85,inner,0.95,0.9,1.05);
  const snout=box(0.42,0.3,0.55,0x2e2b3a,0,0.82,1.3,inner);
  sph(0.09,0x1c1a24,0,0.92,1.6,inner);
  [-1,1].forEach(s=>{
    const eye=new THREE.Mesh(new THREE.SphereGeometry(0.06,8,7),
      new THREE.MeshBasicMaterial({color:0xffcf4d}));
    eye.position.set(0.17*s,1.06,1.2); inner.add(eye);
    const ear=cone(0.14,0.42,dark,0.24*s,1.38,0.72,inner,8); ear.rotation.z=-0.2*s;
    // fangs
    const fang=cone(0.045,0.2,0xffffff,0.13*s,0.6,1.48,inner,6); fang.rotation.x=Math.PI;
    cyl(0.1,0.085,0.62,dark,0.28*s,0.31,0.45,inner,8);
    cyl(0.1,0.085,0.62,dark,0.28*s,0.31,-0.5,inner,8);
  });
  // back spikes
  for(let i=0;i<4;i++){ const sp=cone(0.13,0.4,0x2e2b3a,0,1.22,0.45-i*0.36,inner,7); sp.rotation.x=-0.35; }
  const tail=cyl(0.06,0.1,0.9,dark,0,0.85,-0.95,inner,8); tail.rotation.x=1.0;
  g.userData={inner,tail};
  return g;
}
/* speech bubble sprite */
function makeBubble(){
  const cv=document.createElement("canvas"); cv.width=256; cv.height=128;
  const tex=new THREE.CanvasTexture(cv);
  const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:tex, transparent:true, depthWrite:false}));
  sp.scale.set(1.5,0.75,1); sp.position.y=1.95; sp.visible=false;
  sp.userData={cv,tex,text:""};
  return sp;
}
function setBubble(sp,text){
  if(sp.userData.text===text) return;
  sp.userData.text=text;
  if(!text){ sp.visible=false; return; }
  const {cv,tex}=sp.userData; const ctx=cv.getContext("2d");
  ctx.clearRect(0,0,256,128);
  ctx.fillStyle="rgba(255,252,246,0.95)";
  ctx.strokeStyle="rgba(200,160,110,0.9)"; ctx.lineWidth=5;
  const x=28,y=14,w=200,h=74,r=34;
  ctx.beginPath();
  ctx.moveTo(x+r,y); ctx.arcTo(x+w,y,x+w,y+h,r); ctx.arcTo(x+w,y+h,x,y+h,r);
  ctx.arcTo(x,y+h,x,y,r); ctx.arcTo(x,y,x+w,y,r); ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(112,86); ctx.lineTo(128,112); ctx.lineTo(144,86); ctx.closePath();
  ctx.fill();
  ctx.fillStyle="#7a5a3a"; ctx.font="900 40px 'Zen Maru Gothic',sans-serif";
  ctx.textAlign="center"; ctx.textBaseline="middle";
  ctx.fillText(text,128,52);
  tex.needsUpdate=true; sp.visible=true;
}

/* ============ house exterior ============ */
let houseGroup=null, windowMats=[], homeLamp=null;
function roofPrism(w,h,d,color,x,y,z,parent){
  // triangular prism via extruded shape
  const shape=new THREE.Shape();
  shape.moveTo(-w/2,0); shape.lineTo(w/2,0); shape.lineTo(0,h); shape.closePath();
  const geo=new THREE.ExtrudeGeometry(shape,{depth:d,bevelEnabled:false});
  geo.translate(0,0,-d/2);
  const m=new THREE.Mesh(geo, mat(color));
  m.position.set(x,y,z); m.castShadow=true; m.receiveShadow=true;
  parent.add(m); return m;
}
function addWindow(parent,x,y,z,ry,scale){
  const g=new THREE.Group(); g.position.set(x,y,z); g.rotation.y=ry||0;
  g.scale.setScalar(scale||1);
  box(0.72,0.86,0.08,0xffffff,0,0,0,g);
  const wm=new THREE.MeshStandardMaterial({color:0xbfe3f2, roughness:0.25, emissive:0xffc46b, emissiveIntensity:0});
  const glass=new THREE.Mesh(new THREE.BoxGeometry(0.58,0.72,0.1), wm);
  glass.position.z=0.01; g.add(glass); windowMats.push(wm);
  box(0.06,0.72,0.11,0xffffff,0,0,0.02,g);
  box(0.58,0.06,0.11,0xffffff,0,0,0.02,g);
  // flower box
  box(0.8,0.16,0.24,0xa97c50,0,-0.52,0.1,g);
  [-0.26,0,0.26].forEach((fx,i)=>{
    sph(0.11,[0xf28bb4,0xf5c542,0xff8a75][i%3],fx,-0.38,0.12,g,1,0.8,1);
  });
  parent.add(g); return g;
}
function addDoor(parent,x,y,z,ry,color){
  const g=new THREE.Group(); g.position.set(x,y,z); g.rotation.y=ry||0;
  box(0.94,1.62,0.1,0xffffff,0,0.81,0,g);
  const d=box(0.8,1.5,0.12,color||0xc96f4a,0,0.75,0.02,g);
  // arch top
  const arch=cyl(0.4,0.4,0.12,color||0xc96f4a,0,1.5,0.02,g,18);
  arch.rotation.x=Math.PI/2;
  const archF=cyl(0.47,0.47,0.09,0xffffff,0,1.5,0,g,18); archF.rotation.x=Math.PI/2;
  sph(0.06,0xf5c542,0.27,0.78,0.12,g);
  const wm=new THREE.MeshStandardMaterial({color:0xbfe3f2,roughness:0.25,emissive:0xffc46b,emissiveIntensity:0});
  const win=new THREE.Mesh(new THREE.CircleGeometry(0.17,16), wm);
  win.position.set(0,1.28,0.09); g.add(win); windowMats.push(wm);
  parent.add(g); return g;
}
function buildHouse(){
  if(houseGroup) scene.remove(houseGroup);
  windowMats=[];
  houseGroup=new THREE.Group();
  const {x,z}=G.home;
  const baseY=heightAt(x,z);
  houseGroup.position.set(x,baseY,z);
  houseGroup.rotation.y=G.home.ry||0;
  scene.add(houseGroup);
  const st=G.stage;
  const W=STAGES[st].w*0.62, D=STAGES[st].d*0.72; // exterior scale
  const wallC=[0,0xd9b98a,0xfff3dd,0xffe9d2,0xfff3dd,0xf7e8ff,0xf2ead8][st];
  const roofC=[0,0x8a6a4a,0xd96a4f,0xc95f6e,0xd96a4f,0x7a6ab0,0x5b7fb8][st];

  // foundation + garden (all stages)
  cyl(Math.max(W,D)*0.78,Math.max(W,D)*0.86,0.35,0xe8dcc0,0,0.05,0,houseGroup,26).receiveShadow=true;
  // path stones to front (+z)
  for(let i=0;i<5;i++){
    const s=cyl(0.42,0.46,0.09,0xd9cdb4,(i%2?0.22:-0.22),0.16,D/2+0.7+i*0.78,houseGroup,10);
    s.scale.z=0.8;
  }
  // fence arc
  const fenceR=Math.max(W,D)*0.95+1.6;
  for(let i=0;i<26;i++){
    const a=(i/26)*Math.PI*2;
    if(Math.abs(((a-Math.PI/2+Math.PI*3)%(Math.PI*2))-Math.PI)<0.24) continue; // gate gap front
    const fx=Math.cos(a)*fenceR, fz=Math.sin(a)*fenceR;
    const fy=heightAt(x+fx*Math.cos(-(G.home.ry||0))-fz*Math.sin(-(G.home.ry||0)),
                      z+fx*Math.sin(-(G.home.ry||0))+fz*Math.cos(-(G.home.ry||0)))-baseY;
    const p=box(0.09,0.62,0.05,0xffffff,fx,fy+0.31,fz,houseGroup);
    p.rotation.y=-a+Math.PI/2;
    cone(0.07,0.14,0xffffff,fx,fy+0.69,fz,houseGroup,4).rotation.y=-a;
  }
  // flower beds + mailbox + lamp post + garden plots
  [[-W/2-0.9,D/2+0.4],[W/2+0.9,D/2+0.4]].forEach(([fx,fz])=>{
    box(1.5,0.22,0.7,0x8a5a36,fx,0.28,fz,houseGroup);
    for(let i=0;i<6;i++)
      sph(0.13,[0xf28bb4,0xf5c542,0xff8a75,0xffffff][i%4],fx-0.6+i*0.24,0.48,fz+(i%2?0.14:-0.14),houseGroup,1,0.8,1);
  });
  const mb=new THREE.Group(); mb.position.set(1.5,0.2,D/2+2.6); houseGroup.add(mb);
  cyl(0.05,0.05,0.85,0x8a5a36,0,0.42,0,mb,8);
  box(0.52,0.36,0.36,0xe2604f,0,0.98,0,mb);
  cyl(0.18,0.18,0.52,0xe2604f,0,1.16,0,mb,12).rotation.z=Math.PI/2;
  box(0.05,0.3,0.05,0xf5c542,0.3,1.2,0,mb);
  const lampPost=new THREE.Group(); lampPost.position.set(-1.6,0.2,D/2+2.4); houseGroup.add(lampPost);
  cyl(0.045,0.06,1.5,0x5a6a5a,0,0.75,0,lampPost,8);
  const lampMat=new THREE.MeshStandardMaterial({color:0xfff2c8,emissive:0xffc46b,emissiveIntensity:0.15});
  const lampBall=new THREE.Mesh(new THREE.SphereGeometry(0.19,14,12), lampMat);
  lampBall.position.y=1.62; lampPost.add(lampBall);
  homeLamp=new THREE.PointLight(0xffc46b,0,11); homeLamp.position.y=1.7; lampPost.add(homeLamp);
  windowMats.push(lampMat);
  // vegetable garden (work spot visual)
  const garden=new THREE.Group(); garden.position.set(W/2+2.6,0.22,0.4); houseGroup.add(garden);
  box(2.4,0.18,1.7,0x7a5230,0,0,0,garden);
  for(let i=0;i<4;i++)for(let j=0;j<3;j++){
    sph(0.17,j%2?0x65b95e:0x8fce6e,-0.85+i*0.57,0.2,-0.5+j*0.5,garden,1,0.75,1);
  }
  // wood pile
  const pile=new THREE.Group(); pile.position.set(-W/2-2.2,0.2,-0.6); houseGroup.add(pile);
  [[0,0.16,0],[0.42,0.16,0.1],[-0.42,0.16,-0.05],[0.2,0.44,0],[-0.2,0.44,0.08]].forEach(([lx,ly,lz])=>{
    const log=cyl(0.15,0.15,1.0,0xa97c50,lx,ly,lz,pile,10); log.rotation.x=Math.PI/2;
  });
  // clothesline
  const cl=new THREE.Group(); cl.position.set(-W/2-2.4,0.2,2.2); cl.rotation.y=0.5; houseGroup.add(cl);
  [-1.1,1.1].forEach(cx=>cyl(0.04,0.04,1.5,0x8a5a36,cx,0.75,0,cl,8));
  const line=cyl(0.015,0.015,2.2,0xffffff,0,1.48,0,cl,6); line.rotation.z=Math.PI/2;
  [[-0.65,0xf28bb4],[0,0xffffff],[0.65,0x8ecae6]].forEach(([cx,cc])=>{
    box(0.55,0.62,0.03,cc,cx,1.14,0,cl);
  });

  if(st===0){
    // tent
    const tent=new THREE.Group(); tent.position.y=0.22; houseGroup.add(tent);
    const shape=new THREE.Shape();
    shape.moveTo(-1.7,0); shape.lineTo(1.7,0); shape.lineTo(0,2.1); shape.closePath();
    const geo=new THREE.ExtrudeGeometry(shape,{depth:2.6,bevelEnabled:false});
    geo.translate(0,0,-1.3);
    const tm=new THREE.Mesh(geo, mat(0xf2a65a)); tm.castShadow=true; tm.receiveShadow=true; tent.add(tm);
    // stripes
    [-0.85,0.85].forEach(sx=>{
      const stripe=box(0.16,2.45,2.64,0xfff3dd,sx,1.02,0,tent);
      stripe.rotation.z=sx>0?0.68:-0.68;
    });
    // opening
    const open=new THREE.Mesh(new THREE.CircleGeometry(0.62,3), mat(0x6b4e33));
    open.position.set(0,0.62,1.32); open.rotation.z=Math.PI; tent.add(open);
    cyl(0.04,0.04,2.5,0x8a5a36,0,1.05,1.45,tent,8);
    cone(0.3,0.55,0xe2604f,0.3,2.35,0,tent,4).rotation.z=-Math.PI/2; // flag
    cyl(0.03,0.03,0.8,0x8a5a36,0,2.2,0,tent,6);
    // campfire
    const fire=new THREE.Group(); fire.position.set(2.3,0.22,2.2); houseGroup.add(fire);
    for(let i=0;i<7;i++){ const a=i/7*6.28; sph(0.17,0xa79a8a,Math.cos(a)*0.5,0.1,Math.sin(a)*0.5,fire,1,0.7,1); }
    cone(0.3,0.7,0xf58a3c,0,0.42,0,fire,9);
    cone(0.18,0.5,0xf5c542,0,0.45,0,fire,9);
    const fl=new THREE.PointLight(0xff9a4d,0.7,8); fl.position.y=0.8; fire.add(fl);
    houseGroup.userData.fire=fire;
    return;
  }
  const floors=STAGES[st].floors;
  const floorH=1.85;
  const bodyH=floorH*floors+(st>=5?0.35:0);
  // main body
  box(W,bodyH,D,wallC,0,0.22+bodyH/2,0,houseGroup);
  // timber framing for hut / accents
  if(st===1){
    [[-W/2+0.09],[W/2-0.09]].forEach(([tx])=>box(0.18,bodyH,0.1,0x8a5a36,tx,0.22+bodyH/2,D/2+0.02,houseGroup));
    box(W,0.18,0.1,0x8a5a36,0,0.22+bodyH-0.1,D/2+0.02,houseGroup);
  }
  if(floors===2) box(W+0.16,0.16,D+0.16,0xffffff,0,0.22+floorH,0,houseGroup);
  // roof
  const roofH=st>=6?1.5:1.35;
  roofPrism(W+0.9,roofH,D+0.8,roofC,0,0.22+bodyH,0,houseGroup);
  // gable triangles (wall color) front/back
  [D/2-0.02,-D/2+0.02].forEach(gz=>{
    const shape=new THREE.Shape();
    shape.moveTo(-W/2,0); shape.lineTo(W/2,0); shape.lineTo(0,roofH*0.92); shape.closePath();
    const gm=new THREE.Mesh(new THREE.ShapeGeometry(shape), mat(wallC));
    gm.position.set(0,0.22+bodyH,gz); if(gz<0) gm.rotation.y=Math.PI;
    houseGroup.add(gm);
  });
  // chimney + smoke anchor
  if(st>=2){
    box(0.5,1.1,0.5,0xc98a7a,W*0.3,0.22+bodyH+roofH*0.62,0,houseGroup);
    box(0.66,0.16,0.66,0xa97c6a,W*0.3,0.22+bodyH+roofH*0.62+0.6,0,houseGroup);
    houseGroup.userData.chimney=new THREE.Vector3(W*0.3,0.22+bodyH+roofH*0.62+0.75,0);
  }
  // door + windows front
  addDoor(houseGroup,0,0.22,D/2+0.03,0, st>=6?0x7a4a8a:0xc96f4a);
  const winXs = W>5.4?[-W/2+1.0,-1.55,1.55,W/2-1.0]:[-W/2+0.95,W/2-0.95];
  winXs.forEach(wx=>{ if(Math.abs(wx)>0.9) addWindow(houseGroup,wx,1.35,D/2+0.04,0,1); });
  if(floors===2){
    winXs.forEach(wx=>addWindow(houseGroup,wx,0.22+floorH+1.05,D/2+0.04,0,0.92));
    addWindow(houseGroup,0,0.22+bodyH+roofH*0.38,D/2+0.06,0,0.7);
    // balcony
    box(2.2,0.12,0.8,0xffffff,0,0.22+floorH+0.12,D/2+0.42,houseGroup);
    for(let i=0;i<7;i++) box(0.06,0.5,0.06,0xffffff,-0.95+i*0.32,0.22+floorH+0.42,D/2+0.78,houseGroup);
    box(2.2,0.07,0.07,0xffffff,0,0.22+floorH+0.68,D/2+0.78,houseGroup);
  }
  // side windows
  addWindow(houseGroup,W/2+0.04,1.35,0,Math.PI/2,0.9);
  addWindow(houseGroup,-W/2-0.04,1.35,0,-Math.PI/2,0.9);
  if(floors===2){
    addWindow(houseGroup,W/2+0.04,0.22+floorH+1.05,0,Math.PI/2,0.85);
    addWindow(houseGroup,-W/2-0.04,0.22+floorH+1.05,0,-Math.PI/2,0.85);
  }
  // porch for house+
  if(st>=2 && st<6){
    box(2.4,0.14,1.0,0xd9b98a,0,0.3,D/2+0.55,houseGroup);
    const pr=box(2.7,0.09,1.25,roofC,0,2.15,D/2+0.6,houseGroup); pr.rotation.x=0.28;
    [-1.15,1.15].forEach(px=>cyl(0.06,0.06,1.85,0xffffff,px,1.2,D/2+1.05,houseGroup,8));
  }
  // mansion extras: side wings
  if(st===5){
    [-1,1].forEach(s=>{
      box(1.7,bodyH*0.72,D*0.9,0xf3e2f5,s*(W/2+0.8),0.22+bodyH*0.36,0,houseGroup);
      roofPrism(2.2,0.95,D*0.9+0.6,roofC,s*(W/2+0.8),0.22+bodyH*0.72,0,houseGroup);
      addWindow(houseGroup,s*(W/2+0.8),1.3,D*0.45+0.04,0,0.85);
    });
  }
  // castle towers
  if(st===6){
    [-1,1].forEach(s=>{
      const tx=s*(W/2+0.55);
      cyl(1.05,1.2,bodyH+1.5,0xe8ddc8,tx,0.22+(bodyH+1.5)/2,0,houseGroup,16);
      cone(1.45,1.9,roofC,tx,0.22+bodyH+1.5+0.95,0,houseGroup,16);
      sph(0.14,0xf5c542,tx,0.22+bodyH+3.55,0,houseGroup);
      const flag=box(0.72,0.4,0.03,0xf28bb4,tx+0.38,0.22+bodyH+3.3,0,houseGroup);
      addWindow(houseGroup,tx,2.6,1.08,0,0.7);
      addWindow(houseGroup,tx,4.4,1.02,0,0.7);
      // battlements
      for(let i=0;i<8;i++){ const a=i/8*6.28;
        box(0.3,0.4,0.18,0xe8ddc8,tx+Math.cos(a)*1.02,0.22+bodyH+1.62,Math.sin(a)*1.02,houseGroup); }
    });
    for(let i=0;i<7;i++) box(0.42,0.45,0.2,0xf2ead8,-W/2+0.6+i*(W-1.2)/6,0.22+bodyH+0.1,D/2-0.1,houseGroup);
  }
  houseGroup.traverse(o=>{ o.userData.house=true; });
}
function doorWorldPos(){
  const st=G.stage, D=STAGES[st].d*0.72;
  const ry=G.home.ry||0;
  const lx=0, lz=D/2+1.5;
  return { x:G.home.x+lx*Math.cos(ry)+lz*Math.sin(ry),
           z:G.home.z-lx*Math.sin(ry)+lz*Math.cos(ry) };
}
function homeLocalToWorld(lx,lz){
  const ry=G.home.ry||0;
  return { x:G.home.x+lx*Math.cos(ry)+lz*Math.sin(ry),
           z:G.home.z-lx*Math.sin(ry)+lz*Math.cos(ry) };
}

/* ============ interior (dollhouse cutaway) ============ */
let inGroup=null, inFloors=[], inWindowMats=[], furnGroup=null, lampLights=[];
const FLOOR_H=3.15;
function interiorDims(){ const s=STAGES[G.stage]; return {w:s.w, d:s.d, floors:s.floors}; }
function buildInterior(){
  if(inGroup) inScene.remove(inGroup);
  inGroup=new THREE.Group(); inScene.add(inGroup);
  inFloors=[]; inWindowMats=[]; lampLights=[];
  const {w,d,floors}=interiorDims();
  const wallPalette=[[0xf2a65a,0xf7c489],[0xe8d3ae,0xf2e3c4],[0xfdeeda,0xf7dcc0],[0xfdeeda,0xd8ecc8],[0xfdeeda,0xd6e6f7],[0xf6e8f7,0xe3d4f2],[0xf2ead8,0xdcd2f0]][G.stage];
  const floorC=0xc99a68;
  // ground slab under house
  const slab=cyl(Math.max(w,d)*0.78,Math.max(w,d)*0.86,0.5,0x6a9a58,0,-0.55,0,inGroup,30);
  slab.receiveShadow=true;
  for(let f=0;f<floors;f++){
    const y=f*FLOOR_H;
    const wallC=wallPalette[f%wallPalette.length];
    // floor planks
    const floor=new THREE.Group(); floor.position.y=y; inGroup.add(floor);
    const plankN=Math.floor(d/0.62);
    for(let i=0;i<plankN;i++){
      const p=box(w,0.14,0.6, i%2?floorC:0xd8ab76, 0,-0.07,-d/2+0.31+i*0.62, floor);
      p.castShadow=false;
    }
    const hit=new THREE.Mesh(new THREE.BoxGeometry(w,0.1,d),
      new THREE.MeshBasicMaterial({visible:false}));
    hit.position.y=0.02; hit.userData.floor=f; floor.add(hit); inFloors.push(hit);
    // rug area tint center? no - user furniture only
    // back wall
    const back=box(w,FLOOR_H,0.18,wallC,0,y+FLOOR_H/2,-d/2-0.09,inGroup);
    back.castShadow=false;
    // wainscot strip
    box(w,0.75,0.05,0xffffff,0,y+0.38,-d/2+0.03,inGroup).castShadow=false;
    box(w,0.09,0.06,0xd9b98a,0,y+0.78,-d/2+0.03,inGroup).castShadow=false;
    // wallpaper dots
    for(let i=0;i<Math.floor(w*1.6);i++){
      const dot=new THREE.Mesh(new THREE.CircleGeometry(0.055,10),
        new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0.35}));
      dot.position.set(-w/2+0.5+i*0.62, y+1.35+((i%3)*0.62), -d/2+0.015);
      inGroup.add(dot);
    }
    // side walls (partial depth so cutaway reads)
    [-1,1].forEach(s=>{
      const sw=box(0.18,FLOOR_H,d,wallC,s*(w/2+0.09),y+FLOOR_H/2,0,inGroup);
      sw.castShadow=false;
    });
    // ceiling / roof rim
    if(f===floors-1){
      const roofC=[0xf2a65a,0x8a6a4a,0xd96a4f,0xc95f6e,0xd96a4f,0x7a6ab0,0x5b7fb8][G.stage];
      // sloped roof panels front/back (front one short, cutaway)
      const backPanel=box(w+0.7,0.14,Math.hypot(d/2,1.5),roofC,0,y+FLOOR_H+0.72,-d/4,inGroup);
      backPanel.rotation.x=Math.atan2(1.5,d/2);
      const frontPanel=box(w+0.7,0.14,1.1,roofC,0,y+FLOOR_H+1.28,d/2-0.35,inGroup);
      frontPanel.rotation.x=-Math.atan2(1.5,d/2);
      box(w+0.75,0.18,0.3,roofC,0,y+FLOOR_H+1.52,0,inGroup);
      // gable ends
      [-1,1].forEach(s=>{
        const shape=new THREE.Shape();
        shape.moveTo(-d/2,0); shape.lineTo(d/2,0); shape.lineTo(0,1.5); shape.closePath();
        const gm=new THREE.Mesh(new THREE.ShapeGeometry(shape), mat(wallC));
        gm.position.set(s*(w/2+0.09),y+FLOOR_H,0); gm.rotation.y=s>0?-Math.PI/2:Math.PI/2;
        inGroup.add(gm);
      });
    }else{
      box(w+0.36,0.16,d+0.36,0xffffff,0,y+FLOOR_H-0.02,0,inGroup).castShadow=false;
    }
    // windows on back wall
    const winCount=w>9?3:2;
    for(let i=0;i<winCount;i++){
      const wx=(i-(winCount-1)/2)*(w/(winCount+0.4));
      const wg=new THREE.Group(); wg.position.set(wx,y+1.95,-d/2+0.04); inGroup.add(wg);
      box(1.06,1.3,0.07,0xffffff,0,0,0,wg);
      const wm=new THREE.MeshStandardMaterial({color:0xbfe3f2,roughness:0.2,emissive:0x8ecae6,emissiveIntensity:0.35});
      const glass=new THREE.Mesh(new THREE.BoxGeometry(0.9,1.14,0.08),wm);
      glass.position.z=0.01; wg.add(glass); inWindowMats.push(wm);
      box(0.07,1.14,0.09,0xffffff,0,0,0.02,wg);
      box(0.9,0.07,0.09,0xffffff,0,0,0.02,wg);
      // curtains
      [-1,1].forEach(s=>{
        const cur=box(0.3,1.42,0.06,0xf6b8d0,s*0.62,0.02,0.08,wg);
        cur.rotation.z=0.06*s;
      });
      cyl(0.035,0.035,1.7,0xa97c50,0,0.78,0.09,wg,8).rotation.z=Math.PI/2;
    }
    // picture frames between windows (fixed decor on wall, not furniture)
    if(f===0 && G.stage>=2){
      const px=w/2-0.85;
      box(0.72,0.9,0.06,0xa97c50,px,y+2.0,-d/2+0.05,inGroup);
      box(0.58,0.76,0.07,0xbfe3f2,px,y+2.0,-d/2+0.05,inGroup);
      cone(0.2,0.4,0x4da653,px-0.1,y+1.88,-d/2+0.1,inGroup,8);
      sph(0.11,0xf5c542,px+0.16,y+2.24,-d/2+0.1,inGroup);
    }
  }
  // door (front-left of ground floor, on back? put on left side wall visual + mat)
  const doorG=new THREE.Group();
  doorG.position.set(-w/2+0.85,0,-d/2+0.06); inGroup.add(doorG);
  box(1.0,2.15,0.08,0xffffff,0,1.07,0,doorG);
  box(0.86,2.02,0.1,0xc96f4a,0,1.01,0.02,doorG);
  sph(0.06,0xf5c542,0.3,1.0,0.1,doorG);
  box(1.2,0.05,0.7,0xe2604f,-w/2+0.85,0.03,-d/2+0.75,inGroup).castShadow=false; // welcome mat
  // stairs
  if(floors===2){
    const stairX=w/2-0.85;
    for(let i=0;i<9;i++){
      box(1.3,0.16,0.52,0xd8ab76,stairX,0.18+i*(FLOOR_H/9),d/2-0.6-i*0.42,inGroup);
    }
    const rail=cyl(0.04,0.04,4.6,0xa97c50,stairX-0.72,FLOOR_H/2+0.75,0.2,inGroup,8);
    rail.rotation.x=Math.atan2(FLOOR_H,3.8);
  }
  // tent interior extras: bunting
  if(G.stage===0){
    for(let i=0;i<7;i++){
      const bx=-w/2+0.6+i*(w-1.2)/6;
      const flag=cone(0.17,0.34,[0xf28bb4,0xf5c542,0x8ecae6,0x8fce6e][i%4],bx,FLOOR_H-0.55-Math.sin(i/6*Math.PI)*0.25,-d/2+0.35,inGroup,3);
      flag.rotation.x=Math.PI;
    }
  }
  furnGroup=new THREE.Group(); inGroup.add(furnGroup);
  rebuildFurnitureMeshes();
}
const FURN_COLORS={bed:0xf28bb4,table:0xa97c50,bath:0xffffff,sofa:0x7fb8a4,shelf:0xa97c50,lamp:0xf5c542,rug:0xe88ca0,plant:0x4da653};
function buildFurnitureMesh(f){
  const g=new THREE.Group();
  const id=f.type;
  if(id==="bed"){
    box(1.1,0.32,2.0,0xa97c50,0,0.22,0,g);
    box(1.1,0.85,0.12,0xa97c50,0,0.62,-0.98,g);
    box(1.0,0.2,1.88,0xffffff,0,0.47,0,g);
    box(1.02,0.13,1.25,0xf28bb4,0,0.56,0.3,g);
    box(1.02,0.06,0.24,0xf6b8d0,0,0.6,-0.28,g);
    const pillow=box(0.66,0.16,0.42,0xfff6f9,0,0.6,-0.68,g); pillow.rotation.x=-0.15;
    sph(0.14,0xf5c542,0.28,0.66,0.55,g,1,0.85,1); // plush
    sph(0.05,0x33302e,0.23,0.7,0.67,g); sph(0.05,0x33302e,0.33,0.7,0.67,g);
  }else if(id==="table"){
    cyl(0.78,0.78,0.09,0xd8ab76,0,0.78,0,g,22);
    cyl(0.09,0.13,0.74,0xa97c50,0,0.38,0,g,10);
    const cloth=cyl(0.6,0.66,0.16,0xffffff,0,0.76,0,g,22);
    [-0.42,0.42].forEach(px=>{
      cyl(0.2,0.16,0.05,0xffffff,px,0.86,0,g,14);
      sph(0.11,0xf2a65a,px,0.92,0,g,1,0.6,1);
    });
    cyl(0.07,0.09,0.22,0x8ecae6,0,0.95,0,g,10);
    sph(0.11,0xf28bb4,0,1.14,0,g);
    // chairs
    [-1,1].forEach(s=>{
      const ch=new THREE.Group(); ch.position.set(1.05*s,0,0); ch.rotation.y=s>0?-Math.PI/2:Math.PI/2; g.add(ch);
      box(0.52,0.08,0.5,0xa97c50,0,0.46,0,ch);
      box(0.52,0.62,0.08,0xa97c50,0,0.82,-0.22,ch);
      [[-0.2,-0.18],[0.2,-0.18],[-0.2,0.18],[0.2,0.18]].forEach(([lx,lz])=>
        cyl(0.035,0.035,0.46,0x8a5a36,lx,0.23,lz,ch,8));
      box(0.46,0.07,0.44,0xe2604f,0,0.53,0,ch);
    });
  }else if(id==="bath"){
    const tub=cyl(0.62,0.5,0.72,0xffffff,0,0.44,0,g,20);
    tub.scale.set(1.45,1,0.85);
    const rim=new THREE.Mesh(new THREE.TorusGeometry(0.6,0.07,10,26), mat(0xf6b8d0));
    rim.position.y=0.82; rim.rotation.x=Math.PI/2; rim.scale.set(1.45,0.85,1);
    rim.castShadow=true; g.add(rim);
    const water=cyl(0.55,0.55,0.06,0x8ecae6,0,0.78,0,g,20);
    water.scale.set(1.42,1,0.82);
    water.material=new THREE.MeshStandardMaterial({color:0x8ecae6,roughness:0.15,transparent:true,opacity:0.9});
    [[-0.6,-0.3],[0.6,-0.3],[-0.6,0.3],[0.6,0.3]].forEach(([lx,lz])=>
      sph(0.09,0xf5c542,lx,0.08,lz,g));
    // faucet
    cyl(0.045,0.045,0.55,0xb8c4cc,-0.82,1.05,0,g,8);
    const sp=cyl(0.04,0.04,0.4,0xb8c4cc,-0.64,1.3,0,g,8); sp.rotation.z=Math.PI/2;
    // bubbles + duck
    [[-0.4,0.15],[0.1,-0.2],[0.45,0.18],[-0.05,0.28]].forEach(([bx,bz])=>
      sph(0.13,0xffffff,bx,0.88,bz,g,1,0.7,1));
    sph(0.13,0xf5c542,0.55,0.9,-0.15,g,1,0.85,1.15);
    sph(0.09,0xf5c542,0.55,1.04,-0.05,g);
    cone(0.05,0.12,0xf58a3c,0.55,1.02,0.06,g,8).rotation.x=Math.PI/2;
  }else if(id==="sofa"){
    box(1.9,0.5,0.9,0x7fb8a4,0,0.42,0,g);
    box(1.9,0.75,0.24,0x6da892,0,0.85,-0.36,g);
    [-1,1].forEach(s=>box(0.28,0.62,0.9,0x6da892,0.86*s,0.62,0,g));
    [-0.45,0.45].forEach(cx=>box(0.78,0.18,0.72,0x93c9b4,cx,0.72,0.04,g));
    const c1=box(0.42,0.42,0.14,0xf5c542,-0.55,0.92,-0.18,g); c1.rotation.z=0.15;
    const c2=box(0.42,0.42,0.14,0xf28bb4,0.55,0.92,-0.18,g); c2.rotation.z=-0.12;
    [[-0.8,-0.32],[0.8,-0.32],[-0.8,0.32],[0.8,0.32]].forEach(([lx,lz])=>
      cyl(0.045,0.045,0.2,0x8a5a36,lx,0.1,lz,g,8));
  }else if(id==="shelf"){
    box(1.4,2.0,0.42,0xa97c50,0,1.0,0,g);
    const bookCols=[0xe2604f,0x4f9dd9,0xf5c542,0x65b95e,0x9b7ed9,0xf28bb4,0x3f9d8f];
    for(let sh=0;sh<3;sh++){
      box(1.24,0.07,0.36,0x8a5a36,0,0.42+sh*0.6,0.05,g);
      let bx=-0.55;
      while(bx<0.5){
        const bw=0.09+((bx*37+sh*13)%1+1)%1*0.06;
        const bh=0.36+(((bx*53+sh*7)%1)+1)%1*0.14;
        box(bw,bh,0.26,bookCols[Math.abs(Math.floor(bx*10+sh*3))%bookCols.length],
            bx+bw/2,0.46+sh*0.6+bh/2,0.06,g);
        bx+=bw+0.015;
      }
    }
    sph(0.14,0xf28bb4,-0.45,2.14,0,g);
    cyl(0.09,0.07,0.16,0xe2604f,0.45,2.08,0,g,10);
    sph(0.13,0x65b95e,0.45,2.26,0,g);
  }else if(id==="lamp"){
    cyl(0.2,0.24,0.07,0xa97c50,0,0.04,0,g,14);
    cyl(0.035,0.035,1.35,0x8a5a36,0,0.74,0,g,8);
    const shadeMat=new THREE.MeshStandardMaterial({color:0xffdf9e,roughness:0.9,emissive:0xffc46b,emissiveIntensity:0.25,side:THREE.DoubleSide});
    const shade=new THREE.Mesh(new THREE.CylinderGeometry(0.2,0.32,0.42,16,1,true), shadeMat);
    shade.position.y=1.58; shade.castShadow=true; g.add(shade);
    const bulb=new THREE.Mesh(new THREE.SphereGeometry(0.11,12,10),
      new THREE.MeshBasicMaterial({color:0xfff2c8}));
    bulb.position.y=1.5; g.add(bulb);
    const pl=new THREE.PointLight(0xffc46b,0,7.5);
    pl.position.y=1.55; g.add(pl);
    lampLights.push({light:pl, shadeMat});
  }else if(id==="rug"){
    const rug=cyl(1.0,1.0,0.045,0xe88ca0,0,0.025,0,g,28);
    rug.scale.set(1,1,0.72); rug.castShadow=false;
    const inner=cyl(0.72,0.72,0.05,0xf6c8d4,0,0.03,0,g,28);
    inner.scale.set(1,1,0.72); inner.castShadow=false;
    const center=cyl(0.38,0.38,0.055,0xfff3dd,0,0.035,0,g,24);
    center.scale.set(1,1,0.72); center.castShadow=false;
    for(let i=0;i<8;i++){ const a=i/8*6.28;
      sph(0.07,0xffffff,Math.cos(a)*0.86,0.06,Math.sin(a)*0.62,g,1,0.4,1).castShadow=false; }
  }else if(id==="plant"){
    cyl(0.26,0.19,0.42,0xc96f4a,0,0.21,0,g,14);
    cyl(0.28,0.28,0.09,0xb85a3a,0,0.44,0,g,14);
    cyl(0.035,0.05,0.55,0x6b8f4e,0,0.72,0,g,8);
    sph(0.34,0x4da653,0,1.18,0,g,1,0.9,1);
    sph(0.25,0x65b95e,0.24,0.98,0.1,g);
    sph(0.25,0x3d8f4f,-0.24,1.0,-0.08,g);
    sph(0.2,0x8fce6e,0.05,1.42,-0.05,g);
  }
  g.position.set(f.x, (f.floor||0)*FLOOR_H, f.z);
  g.rotation.y=f.rot||0;
  g.traverse(o=>{ o.userData.fid=f.id; });
  return g;
}
function rebuildFurnitureMeshes(){
  if(!furnGroup) return;
  lampLights=lampLights.filter(l=>false);
  while(furnGroup.children.length) furnGroup.remove(furnGroup.children[0]);
  G.furniture.forEach(f=>furnGroup.add(buildFurnitureMesh(f)));
}
function furnDef(type){ return FURN.find(f=>f.id===type); }
function clampFurniturePos(type,x,z,floor){
  const {w,d}=interiorDims(); const def=furnDef(type);
  return {
    x:clamp(x,-w/2+def.w/2+0.08,w/2-def.w/2-0.08),
    z:clamp(z,-d/2+def.d/2+0.08,d/2-def.d/2-0.15),
  };
}

/* ============ residents & life simulation ============ */
function addResident(typeId, spawnPos){
  const type=CHAR_TYPES.find(t=>t.id===typeId);
  const mesh=buildChibi(type);
  const bubble=makeBubble(); mesh.add(bubble);
  const r={
    type, mesh, bubble,
    indoors:false, floor:0,
    x:spawnPos?spawnPos.x:G.home.x+2, z:spawnPos?spawnPos.z:G.home.z+2.5,
    y:0, ry:0, queue:[], mode:"idle", act:null, actTimer:0, workTimer:0,
    offset:Math.floor(rand(-25,26)), claim:null, downUntil:-1,
    phase:rand(0,6.28), lateTonight:false, decidedDay:-1,
    pose:"stand", poseY:0,
  };
  G.residents.push(r);
  return r;
}
function addPet(typeId){
  const type=PET_TYPES.find(t=>t.id===typeId);
  const mesh=buildPet(type);
  const p={type,mesh,indoors:false,floor:0,
    x:G.home.x+rand(-3,3), z:G.home.z+rand(2,5), ry:0,
    tx:0,tz:0,timer:rand(1,4),phase:rand(0,6.28),moving:false,poseY:0};
  p.tx=p.x; p.tz=p.z;
  G.pets.push(p);
  return p;
}
function hourNow(){ return G.timeMin/60; }
function desiredActivity(r){
  if(r.downDay!==undefined && (G.day<r.downDay || (G.day===r.downDay && G.timeMin<6*60))) return "down";
  const t=(G.timeMin+r.offset+1440)%1440;
  if(t<6*60) return "sleep";
  if(t<7*60) return "breakfast";
  if(t<12*60) return "work";
  if(t<13*60) return "lunch";
  if(t<(r.lateTonight?21*60+25:17*60+30)) return "work";
  if(t<19*60) return "dinner";
  if(t<20*60) return hasFurn("bath")?"bath":"relax";
  if(t<21*60) return "relax";
  return "sleep";
}
function hasFurn(type){ return G.furniture.some(f=>f.type===type); }
function freeFurn(type,r){
  return G.furniture.find(f=>f.type===type &&
    !G.residents.some(o=>o!==r && o.claim===f.id));
}
function indoorDoor(){ const {w,d}=interiorDims(); return {x:-w/2+0.85, z:-d/2+0.9, floor:0}; }
function stairPos(floor){ const {w,d}=interiorDims();
  return floor===0?{x:w/2-0.85,z:d/2-0.9,floor:0}:{x:w/2-0.85,z:-d/2+1.1,floor:1}; }
function pathIndoors(r, tx, tz, tfloor){
  const q=[];
  if(!r.indoors){
    const door=doorWorldPos();
    q.push({zone:"out",x:door.x,z:door.z});
    q.push({zone:"in",...indoorDoor(), teleport:true});
  }
  const curFloor=r.indoors?r.floor:0;
  if(tfloor!==curFloor){
    q.push({zone:"in",...stairPos(curFloor)});
    q.push({zone:"in",...stairPos(tfloor), stair:true});
  }
  q.push({zone:"in",x:tx,z:tz,floor:tfloor});
  return q;
}
function pathOutdoors(r, tx, tz){
  const q=[];
  if(r.indoors){
    if(r.floor!==0){
      q.push({zone:"in",...stairPos(1)});
      q.push({zone:"in",...stairPos(0), stair:true});
    }
    q.push({zone:"in",...indoorDoor()});
    const door=doorWorldPos();
    q.push({zone:"out",x:door.x,z:door.z,teleport:true});
  }
  q.push({zone:"out",x:tx,z:tz});
  return q;
}
function startActivity(r, act){
  r.act=act; r.mode="move"; r.pose="stand"; r.poseY=0; r.claim=null;
  const {w,d,floors}=interiorDims();
  if(act==="work"){
    // work spots: garden, wood pile, flower beds, around house
    const spots=[[STAGES[G.stage].w*0.31+2.6,0.4],[-STAGES[G.stage].w*0.31-2.2,-0.6],
      [-2.5,STAGES[G.stage].d*0.36+1.6],[2.8,STAGES[G.stage].d*0.36+1.8],
      [rand(-5,5),rand(3.5,6.5)],[rand(-6,6),rand(-4,1)]];
    const s=pick(spots);
    const wp=homeLocalToWorld(s[0]+rand(-0.5,0.5), s[1]+rand(-0.5,0.5));
    // keep on land
    if(heightAt(wp.x,wp.z)<0.25||waterTypeAt(wp.x,wp.z)!==0){ const dp=doorWorldPos(); wp.x=dp.x+rand(-2,2); wp.z=dp.z+rand(0.5,2.5); }
    r.queue=pathOutdoors(r,wp.x,wp.z);
    setBubble(r.bubble,"");
  }else if(act==="sleep"||act==="down"){
    const bed=freeFurn("bed",r);
    if(bed){ r.claim=bed.id; r.queue=pathIndoors(r,bed.x,bed.z,bed.floor); r.sleepOn="bed"; }
    else{
      const fx=rand(-w/2+1.6,w/2-1.6), fz=rand(-d/2+1.2,d/2-1.2);
      r.queue=pathIndoors(r,fx,fz,0); r.sleepOn="floor";
    }
    setBubble(r.bubble,"Zzz");
  }else if(act==="breakfast"||act==="lunch"||act==="dinner"){
    const table=freeFurn("table",r);
    if(table){
      r.claim=table.id;
      const side=G.residents.indexOf(r)%2?1:-1;
      const off=rotateOff(1.05*side,0,table.rot||0);
      r.queue=pathIndoors(r,table.x+off.x,table.z+off.z,table.floor);
      r.faceTarget={x:table.x,z:table.z}; r.sitOn="chair";
    }else{
      const fx=rand(-w/2+1.8,w/2-1.8), fz=rand(-0.5,d/2-1.2);
      r.queue=pathIndoors(r,fx,fz,0); r.sitOn="floor";
    }
    setBubble(r.bubble,"もぐもぐ");
  }else if(act==="bath"){
    const bath=freeFurn("bath",r);
    if(bath){ r.claim=bath.id; r.queue=pathIndoors(r,bath.x,bath.z,bath.floor); }
    else r.queue=pathIndoors(r,rand(-2,2),0,0);
    setBubble(r.bubble,"♪");
  }else{ // relax
    const sofa=freeFurn("sofa",r), shelf=freeFurn("shelf",r), rug=freeFurn("rug",r);
    const choice=[sofa,shelf,rug].filter(Boolean);
    if(choice.length){
      const f=pick(choice); r.claim=f.id;
      if(f.type==="sofa"){
        const off=rotateOff(rand(-0.45,0.45),0.05,f.rot||0);
        r.queue=pathIndoors(r,f.x+off.x,f.z+off.z,f.floor); r.sitOn="sofa";
        r.faceTarget={x:f.x+off.x*2, z:f.z+2};
      }else if(f.type==="shelf"){
        const off=rotateOff(0,0.75,f.rot||0);
        r.queue=pathIndoors(r,f.x+off.x,f.z+off.z,f.floor); r.sitOn="stand";
        r.faceTarget={x:f.x,z:f.z};
      }else{
        r.queue=pathIndoors(r,f.x+rand(-0.4,0.4),f.z+rand(-0.3,0.3),f.floor); r.sitOn="floor";
      }
    }else{
      r.queue=pathIndoors(r,rand(-w/2+1.6,w/2-1.6),rand(-d/2+1.2,d/2-1.2),0);
      r.sitOn="floor";
    }
    setBubble(r.bubble,"♪");
  }
  r.actTimer=0;
}
function rotateOff(x,z,rot){
  return {x:x*Math.cos(rot)+z*Math.sin(rot), z:-x*Math.sin(rot)+z*Math.cos(rot)};
}
function arriveActivity(r){
  r.mode="act"; r.actTimer=0;
  if(r.act==="sleep"||r.act==="down"){
    r.pose="lie"; r.poseY=r.sleepOn==="bed"?0.62:0.12;
    if(r.sleepOn==="bed"){
      const bed=G.furniture.find(f=>f.id===r.claim);
      if(bed) r.ry=(bed.rot||0)+Math.PI;
    }
  }else if(r.act==="bath"){
    r.pose="sit"; r.poseY=0.55;
  }else if(r.act==="breakfast"||r.act==="lunch"||r.act==="dinner"){
    r.pose="sit"; r.poseY=r.sitOn==="chair"?0.52:0.05;
    if(r.faceTarget) r.ry=Math.atan2(r.faceTarget.x-r.x, r.faceTarget.z-r.z);
  }else if(r.act==="relax"){
    r.pose=r.sitOn==="stand"?"stand":"sit";
    r.poseY=r.sitOn==="sofa"?0.78:0.05;
    if(r.faceTarget) r.ry=Math.atan2(r.faceTarget.x-r.x, r.faceTarget.z-r.z);
  }else if(r.act==="work"){
    r.pose="work"; r.workTimer=0;
    r.ry=Math.atan2(G.home.x-r.x, G.home.z-r.z)+rand(-0.7,0.7);
  }
}
function gainWork(r){
  G.points+=5;
  toastPoints(r,"+5");
  if(G.stage<STAGES.length-1){
    G.progress++;
    if(G.progress>=STAGES[G.stage].need){
      G.stage++; G.progress=0;
      buildHouse(); buildInterior();
      toast("おうちが「"+STAGES[G.stage].name+"」になった！");
      chime([523,659,784,1046]);
      burstHearts();
      // residents re-decide so paths use new interior
      G.residents.forEach(o=>{ o.act=null; o.queue=[]; o.mode="idle"; });
    }else{
      updateHUD();
    }
  }
  updateHUD(); saveSoon();
}
let decideAcc=0;
function updateResidents(dt){
  decideAcc+=dt;
  const doDecide=decideAcc>0.4;
  if(doDecide) decideAcc=0;
  G.residents.forEach(r=>{
    if(r.decidedDay!==G.day && hourNow()>5 && hourNow()<12){
      r.decidedDay=G.day;
      r.lateTonight=rng()<0.3;
    }
    if(doDecide && G.mode==="play"){
      const want=desiredActivity(r);
      if(want!==r.act && r.mode!=="move") startActivity(r,want);
      else if(want!==r.act && r.mode==="move" && r.actTimer>20) startActivity(r,want);
    }
    r.actTimer+=dt;
    if(r.mode==="move"){
      const target=r.queue[0];
      if(!target){ arriveActivity(r); }
      else{
        if(target.teleport){
          r.indoors=target.zone==="in";
          r.x=target.x; r.z=target.z; r.floor=target.floor||0;
          r.queue.shift();
        }else{
          const dx=target.x-r.x, dz=target.z-r.z;
          const dist=Math.hypot(dx,dz);
          const speed=2.35;
          if(dist<0.14){
            if(target.floor!==undefined) r.floor=target.floor;
            r.queue.shift();
            if(!r.queue.length) arriveActivity(r);
          }else{
            r.x+=dx/dist*speed*dt; r.z+=dz/dist*speed*dt;
            const targetRy=Math.atan2(dx,dz);
            r.ry=lerpAngle(r.ry,targetRy,Math.min(1,dt*10));
            r.walkPhase=(r.walkPhase||0)+dt*9;
            if(target.stair && target.floor!==undefined){
              // interpolate floor height while crossing
              const from=target.floor===1?0:1;
              r.floorFloat=lerp(from,target.floor,clamp(1-dist/3.4,0,1));
            }
          }
        }
      }
    }else if(r.mode==="act"){
      if(r.act==="work"){
        r.workTimer+=dt;
        if(r.workTimer>6){
          r.workTimer=0; gainWork(r);
          startActivity(r,"work"); // move to next spot
        }
      }
    }else if(r.mode==="idle"){
      if(G.mode==="play") startActivity(r,desiredActivity(r));
    }
    // position mesh
    const walking=r.mode==="move";
    let baseY;
    if(r.indoors){
      const fl=r.floorFloat!==undefined&&walking?r.floorFloat:r.floor;
      baseY=fl*FLOOR_H;
      if(!walking) r.floorFloat=r.floor;
    }else{
      baseY=heightAt(r.x,r.z);
    }
    const bob=walking?Math.abs(Math.sin(r.walkPhase||0))*0.09:Math.sin(perfNow*1.6+r.phase)*0.02;
    r.mesh.position.set(r.x, baseY+(r.mode==="act"?r.poseY:0)+bob, r.z);
    r.mesh.rotation.y=r.ry;
    const u=r.mesh.userData;
    const t=perfNow;
    if(r.mode==="act"&&r.pose==="lie"){
      u.inner.rotation.x=lerp(u.inner.rotation.x,-Math.PI/2+0.12,dt*5);
      u.inner.position.y=lerp(u.inner.position.y,0.32,dt*5);
      u.armL.rotation.x=0.2; u.armR.rotation.x=0.2;
      const br=1+Math.sin(t*1.4+r.phase)*0.03;
      u.inner.scale.set(1,br,1);
    }else if(r.mode==="act"&&r.pose==="sit"){
      u.inner.rotation.x=lerp(u.inner.rotation.x,0.08,dt*5);
      u.inner.position.y=lerp(u.inner.position.y,-0.34,dt*5);
      u.inner.scale.set(1,1,1);
      const eat=(r.act==="breakfast"||r.act==="lunch"||r.act==="dinner");
      u.armR.rotation.x=eat?(-0.9+Math.sin(t*4.2+r.phase)*0.45):-0.35;
      u.armL.rotation.x=-0.35;
      u.headG.rotation.x=eat?0.18+Math.sin(t*4.2+r.phase)*0.08:Math.sin(t*0.9+r.phase)*0.06;
    }else if(r.mode==="act"&&r.pose==="work"){
      u.inner.rotation.x=lerp(u.inner.rotation.x,0.32+Math.sin(t*5.2+r.phase)*0.16,dt*8);
      u.inner.position.y=lerp(u.inner.position.y,0,dt*5);
      u.inner.scale.set(1,1,1);
      u.armL.rotation.x=-1.1+Math.sin(t*5.2+r.phase)*0.7;
      u.armR.rotation.x=-1.1+Math.sin(t*5.2+r.phase+0.5)*0.7;
      if(Math.random()<dt*2.2) spawnSparkle(r);
    }else if(walking){
      u.inner.rotation.x=lerp(u.inner.rotation.x,0.07,dt*6);
      u.inner.position.y=lerp(u.inner.position.y,0,dt*6);
      u.inner.scale.set(1,1,1);
      const sw=Math.sin(r.walkPhase||0)*0.65;
      u.armL.rotation.x=sw; u.armR.rotation.x=-sw;
      u.headG.rotation.x=0;
    }else{
      u.inner.rotation.x=lerp(u.inner.rotation.x,0,dt*5);
      u.inner.position.y=lerp(u.inner.position.y,0,dt*5);
      u.inner.scale.set(1,1,1);
      u.armL.rotation.x=Math.sin(t*1.6+r.phase)*0.12;
      u.armR.rotation.x=-Math.sin(t*1.6+r.phase)*0.12;
      u.headG.rotation.y=Math.sin(t*0.6+r.phase)*0.25;
    }
    // scene membership by view
    const wantScene=(G.view==="in"&&r.indoors)?inScene:(!r.indoors&&G.view==="out")?scene:null;
    if(wantScene && r.mesh.parent!==wantScene) wantScene.add(r.mesh);
    if(!wantScene && r.mesh.parent) r.mesh.parent.remove(r.mesh);
  });
}
function lerpAngle(a,b,t){
  let d=(b-a)%(Math.PI*2);
  if(d>Math.PI)d-=Math.PI*2; if(d<-Math.PI)d+=Math.PI*2;
  return a+d*t;
}
function updatePets(dt){
  const night=hourNow()>=20.5||hourNow()<6;
  G.pets.forEach(p=>{
    p.timer-=dt;
    if(p.timer<=0){
      p.timer=rand(2.5,6);
      if(night && !p.indoors){
        p.indoors=true;
        const {w,d}=interiorDims();
        p.x=rand(-w/2+1.2,w/2-1.2); p.z=rand(-d/2+1,d/2-1); p.floor=0;
        p.tx=p.x; p.tz=p.z;
      }else if(!night && p.indoors && rng()<0.7){
        p.indoors=false;
        const dp=doorWorldPos(); p.x=dp.x; p.z=dp.z;
        p.tx=p.x+rand(-4,4); p.tz=p.z+rand(1,5);
      }else if(p.indoors){
        const {w,d}=interiorDims();
        p.tx=clamp(p.x+rand(-2.5,2.5),-w/2+0.7,w/2-0.7);
        p.tz=clamp(p.z+rand(-1.6,1.6),-d/2+0.6,d/2-0.6);
        if(night){ p.tx=p.x; p.tz=p.z; }
      }else{
        const wp=homeLocalToWorld(rand(-6.5,6.5),rand(-2,7));
        if(heightAt(wp.x,wp.z)>0.3&&waterTypeAt(wp.x,wp.z)===0){ p.tx=wp.x; p.tz=wp.z; }
      }
    }
    const dx=p.tx-p.x, dz=p.tz-p.z, dist=Math.hypot(dx,dz);
    p.moving=dist>0.15;
    if(p.moving){
      const sp=p.indoors?1.5:2.6;
      p.x+=dx/dist*sp*dt; p.z+=dz/dist*sp*dt;
      p.ry=lerpAngle(p.ry,Math.atan2(dx,dz),Math.min(1,dt*8));
      p.walkPhase=(p.walkPhase||0)+dt*13;
    }
    const baseY=p.indoors?p.floor*FLOOR_H:heightAt(p.x,p.z);
    const bob=p.moving?Math.abs(Math.sin(p.walkPhase||0))*0.06:0;
    p.mesh.position.set(p.x,baseY+bob,p.z);
    p.mesh.rotation.y=p.ry;
    const u=p.mesh.userData;
    u.tail.rotation.z=Math.sin(perfNow*7+p.phase)*(p.moving?0.5:0.3);
    u.inner.rotation.x=(night&&p.indoors&&!p.moving)?0.12:0;
    u.inner.position.y=(night&&p.indoors&&!p.moving)?-0.16:0;
    const wantScene=(G.view==="in"&&p.indoors)?inScene:(!p.indoors&&G.view==="out")?scene:null;
    if(wantScene && p.mesh.parent!==wantScene) wantScene.add(p.mesh);
    if(!wantScene && p.mesh.parent) p.mesh.parent.remove(p.mesh);
  });
}
/* beast */
let beast=null;
function updateBeast(dt){
  const h=hourNow();
  const nightTime=h>=21.2||h<5.4;
  if(nightTime && !beast && G.mode==="play" && G.residents.length){
    const spots=island.treeSpots.filter(s=>Math.hypot(s.x-G.home.x,s.z-G.home.z)>16);
    const s=spots.length?pick(spots):{x:G.home.x+22,z:G.home.z};
    beast={mesh:buildBeast(),x:s.x,z:s.z,ry:0,state:"prowl",timer:0,phase:rand(0,6)};
    scene.add(beast.mesh);
    if(G.view==="out") toast("森から猛獣がやってきた…");
    growl();
  }
  if(!beast) return;
  if(!nightTime){
    // flee to forest then despawn
    beast.state="flee";
  }
  const prey=G.residents.find(r=>!r.indoors && r.act!=="down");
  let tx,tz,sp=2.0;
  if(beast.state==="flee"){
    const a=Math.atan2(beast.z-G.home.z,beast.x-G.home.x);
    tx=G.home.x+Math.cos(a)*34; tz=G.home.z+Math.sin(a)*34; sp=4.2;
    if(Math.hypot(beast.x-G.home.x,beast.z-G.home.z)>32){
      scene.remove(beast.mesh); beast=null; return;
    }
  }else if(prey && h>=21){
    tx=prey.x; tz=prey.z; sp=3.1;
    if(Math.hypot(beast.x-prey.x,beast.z-prey.z)<0.95){
      // caught! respawn at home, down till morning
      prey.indoors=true; prey.floor=0; prey.floorFloat=0;
      const {w,d}=interiorDims();
      prey.x=rand(-1.5,1.5); prey.z=0;
      prey.downDay=G.day+ (h<6?0:1); prey.downUntil=6*60;
      prey.act=null; prey.queue=[]; prey.mode="idle"; prey.claim=null;
      toast(prey.type.name+"が猛獣にやられた！おうちで休んでいます");
      chime([392,330,262]);
      beast.state="flee";
    }
  }else{
    // prowl around house
    beast.timer-=dt;
    if(beast.timer<=0 || beast.tx===undefined){
      beast.timer=rand(3,6);
      const a=rand(0,Math.PI*2), rr=rand(8,13);
      beast.tx=G.home.x+Math.cos(a)*rr; beast.tz=G.home.z+Math.sin(a)*rr;
      if(heightAt(beast.tx,beast.tz)<0.25){ beast.tx=G.home.x+9; beast.tz=G.home.z+6; }
    }
    tx=beast.tx; tz=beast.tz; sp=1.9;
  }
  const dx=tx-beast.x, dz=tz-beast.z, dist=Math.hypot(dx,dz);
  if(dist>0.2){
    beast.x+=dx/dist*sp*dt; beast.z+=dz/dist*sp*dt;
    beast.ry=lerpAngle(beast.ry,Math.atan2(dx,dz),Math.min(1,dt*5));
    beast.walkPhase=(beast.walkPhase||0)+dt*8;
  }
  beast.mesh.position.set(beast.x,heightAt(beast.x,beast.z)+Math.abs(Math.sin(beast.walkPhase||0))*0.07,beast.z);
  beast.mesh.rotation.y=beast.ry;
  beast.mesh.visible=G.view==="out";
}
/* sparkles & hearts */
let particles=[];
function spawnSparkle(r){
  if(G.view!=="out"||r.indoors) return;
  const m=new THREE.Mesh(new THREE.OctahedronGeometry(0.09),
    new THREE.MeshBasicMaterial({color:0xffe9a3,transparent:true,opacity:0.95}));
  m.position.set(r.x+rand(-0.4,0.4),heightAt(r.x,r.z)+rand(0.6,1.4),r.z+rand(-0.4,0.4));
  scene.add(m);
  particles.push({m,life:0.9,vy:0.9,scene});
}
function burstHearts(){
  for(let i=0;i<16;i++){
    const m=new THREE.Mesh(new THREE.OctahedronGeometry(0.14),
      new THREE.MeshBasicMaterial({color:[0xf28bb4,0xf5c542,0x8fce6e][i%3],transparent:true,opacity:0.95}));
    const a=rand(0,6.28);
    m.position.set(G.home.x+Math.cos(a)*rand(1,3.4),heightAt(G.home.x,G.home.z)+rand(1,3.4),G.home.z+Math.sin(a)*rand(1,3.4));
    scene.add(m);
    particles.push({m,life:rand(1.2,2),vy:1.1,scene});
  }
}
function updateParticles(dt){
  particles=particles.filter(p=>{
    p.life-=dt;
    p.m.position.y+=p.vy*dt;
    p.m.rotation.y+=dt*4; p.m.rotation.x+=dt*2.4;
    p.m.material.opacity=clamp(p.life,0,1)*0.95;
    if(p.life<=0){ p.scene.remove(p.m); return false; }
    return true;
  });
}

/* ============ camera & input ============ */
function fitIslandDist(){
  const aspect=innerWidth/innerHeight;
  if(aspect>=1) return 99;
  const t=Math.tan(camera.fov*Math.PI/360);
  return clamp(45.3/(t*aspect),123,273);
}
const cam={theta:0.7, phi:(innerWidth<innerHeight?0.98:0.92), dist:fitIslandDist(), tx:0, ty:3, tz:0,
           inTheta:0, inPhi:1.12, inDist:17};
addEventListener("resize",()=>{ if(G.mode==="place"&&!camAnim) cam.dist=fitIslandDist(); });
let camAnim=null;
function animateCam(to,dur){
  camAnim={from:{theta:cam.theta,phi:cam.phi,dist:cam.dist,tx:cam.tx,ty:cam.ty,tz:cam.tz},
           to, t:0, dur:dur||1.4};
}
function updateCamera(dt){
  if(camAnim){
    camAnim.t+=dt/camAnim.dur;
    const k=smooth(0,1,clamp(camAnim.t,0,1));
    ["theta","phi","dist","tx","ty","tz"].forEach(key=>{
      if(camAnim.to[key]!==undefined) cam[key]=lerp(camAnim.from[key],camAnim.to[key],k);
    });
    if(camAnim.t>=1) camAnim=null;
  }
  if(G.view==="in"){
    const {w,floors}=interiorDims();
    const cy=floors===2?FLOOR_H*0.95:1.35;
    const th=cam.inTheta, ph=cam.inPhi, dist=cam.inDist;
    camera.position.set(
      Math.sin(ph)*Math.sin(th)*dist,
      cy+Math.cos(ph)*dist,
      Math.sin(ph)*Math.cos(th)*dist);
    camera.lookAt(0,cy,0);
  }else{
    const th=cam.theta, ph=cam.phi, dist=cam.dist;
    scene.fog.near=clamp(dist*1.35,107,307);
    scene.fog.far=clamp(dist*3,293,640);
    camera.position.set(
      cam.tx+Math.sin(ph)*Math.sin(th)*dist,
      cam.ty+Math.cos(ph)*dist,
      cam.tz+Math.sin(ph)*Math.cos(th)*dist);
    camera.lookAt(cam.tx,cam.ty,cam.tz);
  }
}
const raycaster=new THREE.Raycaster();
const pointerNDC=new THREE.Vector2();
function raycastAt(cx,cy,objects){
  pointerNDC.set((cx/innerWidth)*2-1, -(cy/innerHeight)*2+1);
  raycaster.setFromCamera(pointerNDC,camera);
  const hits=raycaster.intersectObjects(objects,true);
  return hits.length?hits[0]:null;
}
/* tent ghost */
let ghost=null, ghostPos=null, ghostValid=false, ghostProblem=null;
function makeGhost(){
  if(ghost) scene.remove(ghost);
  ghost=new THREE.Group();
  const shape=new THREE.Shape();
  shape.moveTo(-1.7,0); shape.lineTo(1.7,0); shape.lineTo(0,2.1); shape.closePath();
  const geo=new THREE.ExtrudeGeometry(shape,{depth:2.6,bevelEnabled:false});
  geo.translate(0,0,-1.3);
  const tm=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({
    color:0xf2a65a,transparent:true,opacity:0.75,emissive:0xf2a65a,emissiveIntensity:0.25}));
  ghost.add(tm);
  const ring=new THREE.Mesh(new THREE.RingGeometry(2.7,3.05,36),
    new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0.85,side:THREE.DoubleSide}));
  ring.rotation.x=-Math.PI/2; ring.position.y=0.08; ghost.add(ring);
  ghost.userData={tm,ring};
  ghost.visible=false;
  scene.add(ghost);
}
/* Tent placement is free anywhere except: on water (sea/river/lake),
   within EDGE_MARGIN of the map edge (room for the house to grow),
   and on a steep slope. Trees are felled, so they never block a spot.
   The flat-candidate markers are only recommendations. */
const MAP_HALF=(GRID-1)/2*CELL;
const EDGE_MARGIN=11;
const STEEP_SLOPE=0.8;
function waterProblemAt(x,z){
  const wt=waterTypeAt(x,z);
  if(wt===1) return "海の上には置けないよ";
  if(wt===2) return "川の上には置けないよ";
  if(wt===3) return "湖の上には置けないよ";
  return null;
}
function tentPlacementProblem(x,z){
  // tapped point itself in water
  const centreWater=waterProblemAt(x,z);
  if(centreWater) return centreWater;
  if(heightAt(x,z)<=0.05) return "水の上には置けないよ";
  // too close to the map edge for the house to grow
  if(Math.max(Math.abs(x),Math.abs(z))>MAP_HALF-EDGE_MARGIN)
    return "マップの端に近すぎるよ。家が広がる場所を空けてね";
  // tent footprint overlapping water
  const pts=[[1.4,0],[-1.4,0],[0,1.4],[0,-1.4],[1,1],[1,-1],[-1,1],[-1,-1]];
  for(const [dx,dz] of pts){
    const p=waterProblemAt(x+dx,z+dz);
    if(p) return p;
  }
  if(slopeAt(x,z)>=STEEP_SLOPE) return "急な斜面には置けないよ";
  return null;
}
function clearTreesNear(x,z,radius){
  if(!island || !island.treeMeshes) return;
  const d=new THREE.Object3D();
  d.position.set(0,-20,0); d.scale.setScalar(0); d.rotation.set(0,0,0);
  d.updateMatrix();
  island.treeMeshes.forEach(({mesh,spots})=>{
    let changed=false;
    spots.forEach((s,i)=>{
      if(Math.hypot(s.x-x,s.z-z)<radius){ mesh.setMatrixAt(i,d.matrix); changed=true; }
    });
    if(changed) mesh.instanceMatrix.needsUpdate=true;
  });
}
function updateGhost(x,z){
  ghostPos={x,z};
  ghostProblem=tentPlacementProblem(x,z);
  ghostValid=!ghostProblem;
  ghost.visible=true;
  ghost.position.set(x,heightAt(x,z)+0.05,z);
  ghost.rotation.y=Math.atan2(-x,-z)+Math.PI; // face outward-ish
  const c=ghostValid?0x8fce6e:0xe2604f;
  ghost.userData.ring.material.color.setHex(c);
  ghost.userData.tm.material.emissive.setHex(ghostValid?0xf2a65a:0xe2604f);
  refreshToolbar();
}
/* pointer handling */
const pointers=new Map();
let dragMoved=0, downTime=0, pinchDist=0, lastPX=0, lastPY=0;
canvas.addEventListener("pointerdown",e=>{
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pointers.size===1){ dragMoved=0; downTime=performance.now(); lastPX=e.clientX; lastPY=e.clientY; }
  if(pointers.size===2){
    const pts=[...pointers.values()];
    pinchDist=Math.hypot(pts[0].x-pts[1].x,pts[0].y-pts[1].y);
    dragMoved=999;
  }
});
canvas.addEventListener("pointermove",e=>{
  if(!pointers.has(e.pointerId)){
    // hover (mouse, no button)
    if(e.pointerType==="mouse" && G.mode==="place" && island){
      const hit=raycastAt(e.clientX,e.clientY,[island.terrain,island.sea].filter(Boolean));
      if(hit) updateGhost(hit.point.x,hit.point.z);
    }
    return;
  }
  const prev=pointers.get(e.pointerId);
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pointers.size===2){
    const pts=[...pointers.values()];
    const d=Math.hypot(pts[0].x-pts[1].x,pts[0].y-pts[1].y);
    if(pinchDist>0){
      const ratio=pinchDist/d;
      if(G.view==="in") cam.inDist=clamp(cam.inDist*ratio,8,36);
      else cam.dist=clamp(cam.dist*ratio,10,300);
    }
    pinchDist=d;
    return;
  }
  const dx=e.clientX-lastPX, dy=e.clientY-lastPY;
  lastPX=e.clientX; lastPY=e.clientY;
  dragMoved+=Math.abs(dx)+Math.abs(dy);
  if(dragMoved>7){
    camAnim=null;
    if(G.view==="in"){
      cam.inTheta=clamp(cam.inTheta-dx*0.005,-0.85,0.85);
      cam.inPhi=clamp(cam.inPhi-dy*0.004,0.62,1.42);
    }else{
      cam.theta-=dx*0.006;
      cam.phi=clamp(cam.phi-dy*0.005,0.28,1.38);
    }
  }
});
canvas.addEventListener("pointerup",e=>{
  const wasTap=pointers.size===1 && dragMoved<=7 && performance.now()-downTime<600;
  pointers.delete(e.pointerId);
  if(wasTap) handleTap(e.clientX,e.clientY);
});
canvas.addEventListener("pointercancel",e=>pointers.delete(e.pointerId));
canvas.addEventListener("wheel",e=>{
  e.preventDefault();
  const f=e.deltaY>0?1.1:0.9;
  if(G.view==="in") cam.inDist=clamp(cam.inDist*f,8,36);
  else cam.dist=clamp(cam.dist*f,10,300);
},{passive:false});

let placingFurn=null;   // furniture type being placed
let selectedFid=null;   // selected placed furniture
let movingFid=null;
function handleTap(cx,cy){
  initAudio();
  if(G.mode==="place"){
    const hit=raycastAt(cx,cy,[island.terrain,island.sea].filter(Boolean));
    if(hit){
      updateGhost(hit.point.x,hit.point.z);
      if(ghostProblem) toast(ghostProblem,3400);
      else $("toast").classList.remove("show");
    }
    return;
  }
  if(G.view==="out"){
    if(houseGroup){
      const hit=raycastAt(cx,cy,[houseGroup]);
      if(hit){ enterHouse(); return; }
    }
    return;
  }
  // interior
  if(placingFurn||movingFid){
    const hit=raycastAt(cx,cy,inFloors);
    if(hit){
      const floor=hit.object.userData.floor;
      if(placingFurn) placeFurniture(placingFurn,hit.point.x,hit.point.z,floor);
      else moveFurniture(movingFid,hit.point.x,hit.point.z,floor);
    }
    return;
  }
  if(furnGroup && furnGroup.children.length){
    const hit=raycastAt(cx,cy,[furnGroup]);
    if(hit && hit.object.userData.fid!==undefined){
      selectFurniture(hit.object.userData.fid);
      return;
    }
  }
  selectFurniture(null);
}

/* ============ UI ============ */
let toastTimer=null;
function toast(msg,ms){
  const el=$("toast"); el.textContent=msg; el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>el.classList.remove("show"),ms||2800);
}
function toastPoints(r,txt){ /* small feedback via HUD pulse */
  const el=$("pointsPill");
  el.style.transform="scale(1.12)";
  setTimeout(()=>el.style.transform="",160);
}
function setHint(msg){
  const el=$("hint");
  el.textContent=msg||"";
  el.style.opacity=msg?"1":"0";
}
function updateHUD(){
  $("pointsVal").textContent=G.points;
  const h=Math.floor(G.timeMin/60), m=Math.floor(G.timeMin%60);
  $("clockVal").textContent=h+":"+String(m).padStart(2,"0");
  $("phaseVal").textContent=h<5?"深夜":h<8?"朝":h<11?"午前":h<14?"昼":h<17?"午後":h<19?"夕方":h<22?"夜":"深夜";
  $("stageVal").textContent=STAGES[G.stage].name+(G.stage<STAGES.length-1?"":"（完成）");
  const need=STAGES[G.stage].need;
  $("progBar").style.width=(G.stage>=STAGES.length-1?100:clamp(G.progress/need*100,0,100))+"%";
  $("speedBtn").textContent=G.paused?"▶":"×"+G.speed;
}
function refreshToolbar(){
  const bar=$("toolbar"); bar.innerHTML="";
  const add=(label,cls,fn,disabled)=>{
    const b=document.createElement("button");
    b.className="toolbtn "+(cls||""); b.innerHTML=label; b.disabled=!!disabled;
    b.onclick=()=>{ initAudio(); fn(); };
    bar.appendChild(b); return b;
  };
  if(G.mode==="place"){
    add("🎲 別の島にする","",()=>{
      G.seed=Math.floor(Math.random()*1e9);
      buildIslandRetry(G.seed); makeGhost(); ghostPos=null; ghostProblem=null; ghostValid=false;
      refreshToolbar();
      toast("新しい島ができた！");
    });
    add(ghostPos?(ghostValid?"⛺ ここに決める":"ここには置けない…"):"⛺ 置く場所をタップ",
        "primary",confirmTent, !ghostPos||!ghostValid);
    setHint(ghostProblem ||
      "ドラッグで回して、好きな場所をタップ（丸い印はおすすめの平地）");
    return;
  }
  if(G.view==="out"){
    add("🏠 おうちの中へ","primary",enterHouse);
    add("👨‍👩‍👧 家族を迎える","",()=>openCharSelect("family"));
    add("🐾 ペット","",()=>openCharSelect("pet"));
    add("最初から","",confirmReset);
    setHint("");
  }else{
    add("🌳 そとへ出る","green",exitHouse);
    add("🛋 家具を置く","primary",openFurnPanel);
    add("👨‍👩‍👧 家族を迎える","",()=>openCharSelect("family"));
    setHint(placingFurn?"置きたい場所をタップしてね":movingFid?"移動先をタップしてね":"家具をタップすると移動・撤去できるよ");
  }
}
function confirmTent(){
  if(!ghostPos||!ghostValid) return;
  G.home={x:ghostPos.x,z:ghostPos.z,ry:Math.atan2(-ghostPos.x,-ghostPos.z)+Math.PI};
  try{
    if(ghost){ scene.remove(ghost); ghost=null; }
    if(island.markerGroup) island.markerGroup.visible=false;
    clearTreesNear(G.home.x,G.home.z,6.5); // fell trees around the tent
    buildHouse(); buildInterior();
  }catch(e){
    console.error(e);
    G.home=null;
    if(island.markerGroup) island.markerGroup.visible=true;
    makeGhost();
    if(ghostPos) updateGhost(ghostPos.x,ghostPos.z);
    toast("うまくいかなかった…もう一度ためしてね");
    return;
  }
  openCharSelect("first");
}
function enterHouse(){
  G.view="in"; placingFurn=null; selectFurniture(null);
  $("furnPanel").classList.remove("open");
  const {w,floors}=interiorDims();
  const fitW=(w/2+0.9)/(Math.tan(camera.fov*Math.PI/360)*camera.aspect);
  cam.inDist=clamp(Math.max(w*1.55+(floors-1)*4,fitW),13,36); cam.inTheta=0; cam.inPhi=1.1;
  refreshToolbar();
  toast(STAGES[G.stage].name+"の中");
}
function exitHouse(){
  G.view="out"; placingFurn=null; movingFid=null; selectFurniture(null);
  $("furnPanel").classList.remove("open");
  refreshToolbar();
}
/* character portraits (SVG) */
function portraitSVG(type){
  const hex=c=>"#"+c.toString(16).padStart(6,"0");
  const face=hex(type.face), body=hex(type.body), acc=hex(type.accent), dress=hex(type.dress);
  let ears="";
  if(type.ear==="long") ears=`<ellipse cx="38" cy="18" rx="8" ry="24" fill="${body}"/><ellipse cx="62" cy="18" rx="8" ry="24" fill="${body}"/><ellipse cx="38" cy="20" rx="4" ry="17" fill="#f6b8d0"/><ellipse cx="62" cy="20" rx="4" ry="17" fill="#f6b8d0"/>`;
  else if(type.ear==="round") ears=`<circle cx="28" cy="30" r="11" fill="${acc}"/><circle cx="72" cy="30" r="11" fill="${acc}"/>`;
  else if(type.ear==="point") ears=`<path d="M28 38 L34 12 L48 30 Z" fill="${body}"/><path d="M72 38 L66 12 L52 30 Z" fill="${body}"/>`;
  else if(type.ear==="floppy") ears=`<ellipse cx="22" cy="52" rx="8" ry="18" fill="${acc}"/><ellipse cx="78" cy="52" rx="8" ry="18" fill="${acc}"/>`;
  let hair="";
  if(type.kind==="human"){
    const hc=hex(type.hair);
    hair=`<path d="M20 52 A30 30 0 0 1 80 52 L80 40 A30 26 0 0 0 20 40 Z" fill="${hc}"/>`;
    if(type.id==="girl") hair+=`<ellipse cx="16" cy="66" rx="8" ry="18" fill="${hc}"/><ellipse cx="84" cy="66" rx="8" ry="18" fill="${hc}"/><circle cx="24" cy="34" r="6" fill="#f28bb4"/><circle cx="76" cy="34" r="6" fill="#f28bb4"/>`;
    if(type.ear==="bun") hair+=`<circle cx="50" cy="16" r="11" fill="${hc}"/>`;
    if(type.id==="grandpa") hair+=`<path d="M36 74 L64 74 L50 98 Z" fill="#f2f2f2"/>`;
  }
  const muzzle=type.kind==="animal"
    ?`<ellipse cx="50" cy="66" rx="14" ry="10" fill="#ffffff"/><ellipse cx="50" cy="61" rx="4.5" ry="3.4" fill="#8a4a3c"/>`
    :`<ellipse cx="50" cy="68" rx="4" ry="2.6" fill="#d96a6a"/>`;
  const patches=type.id==="panda"
    ?`<ellipse cx="38" cy="52" rx="8" ry="11" fill="#3a3a42" transform="rotate(-18 38 52)"/><ellipse cx="62" cy="52" rx="8" ry="11" fill="#3a3a42" transform="rotate(18 62 52)"/>`:"";
  return `<svg viewBox="0 0 100 100">${ears}
    <path d="M32 100 L40 80 L60 80 L68 100 Z" fill="${dress}"/>
    <circle cx="50" cy="52" r="30" fill="${face}"/>${patches}${hair}
    <circle cx="39" cy="53" r="3.6" fill="#33302e"/><circle cx="61" cy="53" r="3.6" fill="#33302e"/>
    <circle cx="40.4" cy="51.6" r="1.3" fill="#fff"/><circle cx="62.4" cy="51.6" r="1.3" fill="#fff"/>
    <ellipse cx="31" cy="63" rx="6" ry="4" fill="#f6a8b8" opacity="0.8"/>
    <ellipse cx="69" cy="63" rx="6" ry="4" fill="#f6a8b8" opacity="0.8"/>${muzzle}</svg>`;
}
function petPortraitSVG(type){
  const hex=c=>"#"+c.toString(16).padStart(6,"0");
  const body=hex(type.body), acc=hex(type.accent);
  const ears=type.id==="petdog"
    ?`<ellipse cx="24" cy="50" rx="9" ry="19" fill="${acc}"/><ellipse cx="76" cy="50" rx="9" ry="19" fill="${acc}"/>`
    :`<path d="M28 40 L34 14 L48 32 Z" fill="${body}"/><path d="M72 40 L66 14 L52 32 Z" fill="${body}"/>`;
  return `<svg viewBox="0 0 100 100">${ears}
    <circle cx="50" cy="54" r="29" fill="${body}"/>
    <ellipse cx="50" cy="67" rx="13" ry="9.5" fill="#ffffff"/>
    <ellipse cx="50" cy="62" rx="4.2" ry="3.2" fill="#33302e"/>
    <circle cx="39" cy="53" r="3.6" fill="#33302e"/><circle cx="61" cy="53" r="3.6" fill="#33302e"/>
    <ellipse cx="31" cy="63" rx="6" ry="4" fill="#f6a8b8" opacity="0.7"/>
    <ellipse cx="69" cy="63" rx="6" ry="4" fill="#f6a8b8" opacity="0.7"/>
    <path d="M28 88 Q50 98 72 88 L72 96 Q50 106 28 96 Z" fill="#e2604f"/></svg>`;
}
function openModal(html){
  $("modal").innerHTML=html;
  $("modalBack").classList.add("open");
}
function closeModal(){ $("modalBack").classList.remove("open"); }
$("modalBack").addEventListener("click",e=>{
  if(e.target===$("modalBack") && G.mode==="play") closeModal();
});
function openCharSelect(kind){
  let title,sub,cards="";
  if(kind==="first"){
    title="最初の家族をえらんでね";
    sub="テントのそばにやってきます。あとから家族も増やせます";
    cards=CHAR_TYPES.map(t=>
      `<button class="charCard" data-id="${t.id}">${portraitSVG(t)}<span class="nm">${t.name}</span></button>`).join("");
  }else if(kind==="family"){
    title="家族を迎える";
    sub="ポイント "+FAMILY_COST+" で新しい家族がやってきます（所持 "+G.points+"）";
    cards=CHAR_TYPES.map(t=>
      `<button class="charCard" data-id="${t.id}" ${G.points<FAMILY_COST?"disabled":""}>${portraitSVG(t)}<span class="nm">${t.name}</span><span class="cost"><span class="coin" style="width:13px;height:13px"></span>${FAMILY_COST}</span></button>`).join("");
  }else{
    title="ペットを迎える";
    sub="ポイント "+PET_COST+" でペットがやってきます（所持 "+G.points+"）";
    cards=PET_TYPES.map(t=>
      `<button class="charCard" data-id="${t.id}" ${G.points<PET_COST?"disabled":""}>${petPortraitSVG(t)}<span class="nm">${t.name}</span><span class="cost"><span class="coin" style="width:13px;height:13px"></span>${PET_COST}</span></button>`).join("");
  }
  openModal(`<h2>${title}</h2><div class="sub">${sub}</div>
    <div class="charGrid">${cards}</div>
    ${kind==="first"?"":'<button class="modalClose" id="modalCloseBtn">やめる</button>'}`);
  document.querySelectorAll(".charCard").forEach(card=>{
    card.onclick=()=>{
      initAudio();
      const id=card.dataset.id;
      if(kind==="first") startGame(id);
      else if(kind==="family"){
        if(G.points<FAMILY_COST) return;
        G.points-=FAMILY_COST;
        const dp=doorWorldPos();
        const r=addResident(id,{x:dp.x+rand(-1,1),z:dp.z+1});
        r.act=null;
        closeModal(); updateHUD(); saveSoon();
        toast(r.type.name+"が家族になった！"); chime([659,784,988]);
        burstHearts();
      }else{
        if(G.points<PET_COST) return;
        G.points-=PET_COST;
        const p=addPet(id);
        closeModal(); updateHUD(); saveSoon();
        toast(p.type.name+"を迎えた！"); chime([784,988]);
      }
    };
  });
  const cb=$("modalCloseBtn"); if(cb) cb.onclick=closeModal;
}
function startGame(firstTypeId){
  closeModal();
  G.mode="play"; G.timeMin=8*60; G.day=1;
  $("titleCard").classList.add("hidden");
  $("clockPill").classList.remove("hidden");
  $("housePill").classList.remove("hidden");
  $("speedBtn").classList.remove("hidden");
  const dp=doorWorldPos();
  const r=addResident(firstTypeId,{x:dp.x,z:dp.z+0.8});
  r.ry=Math.atan2(G.home.x-r.x,G.home.z-r.z);
  animateCam({tx:G.home.x,ty:heightAt(G.home.x,G.home.z)+1.6,tz:G.home.z,dist:24,phi:1.02},1.8);
  refreshToolbar(); updateHUD(); saveSoon();
  toast(r.type.name+"との暮らしが始まった！",3400);
  chime([523,659,784]);
}
function confirmReset(){
  openModal(`<h2>最初からやり直す？</h2>
    <div class="sub">今の島とおうち、家族は消えてしまいます</div>
    <div style="display:flex;gap:10px;justify-content:center">
      <button class="toolbtn" id="resetNo">やめる</button>
      <button class="toolbtn primary" id="resetYes">最初から</button>
    </div>`);
  $("resetNo").onclick=closeModal;
  $("resetYes").onclick=()=>{
    suppressAutoSave=true;
    clearTimeout(saveTimer);
    try{ localStorage.removeItem(SAVE_KEY); }catch(e){}
    location.reload();
  };
}
/* furniture UI */
function openFurnPanel(){
  placingFurn=null; movingFid=null; selectFurniture(null);
  const grid=$("furnGrid"); grid.innerHTML="";
  FURN.forEach(f=>{
    const b=document.createElement("button");
    b.className="furnBtn"; b.disabled=G.points<f.cost;
    b.innerHTML=`<span class="fi">${f.icon}</span><span class="fn">${f.name}</span>
      <span class="fc"><span class="coin" style="width:11px;height:11px"></span>${f.cost}</span>`;
    b.onclick=()=>{
      initAudio();
      placingFurn=f.id;
      document.querySelectorAll(".furnBtn").forEach(x=>x.classList.remove("sel"));
      b.classList.add("sel");
      $("furnPanel").classList.remove("open");
      refreshToolbar();
      toast(f.name+"を置く場所をタップ");
    };
    grid.appendChild(b);
  });
  $("furnPanel").classList.add("open");
}
$("furnClose").onclick=()=>$("furnPanel").classList.remove("open");
function placeFurniture(type,x,z,floor){
  const def=furnDef(type);
  if(G.points<def.cost){ toast("ポイントが足りない…"); placingFurn=null; refreshToolbar(); return; }
  const pos=clampFurniturePos(type,x,z,floor);
  G.points-=def.cost;
  G.furniture.push({id:G.nextFid++,type,x:pos.x,z:pos.z,floor,rot:0});
  rebuildFurnitureMeshes();
  placingFurn=null;
  updateHUD(); refreshToolbar(); saveSoon();
  chime([784,988]);
  toast(def.name+"を置いた！");
  // residents may now use it
  G.residents.forEach(r=>{ if(r.mode==="act") r.actTimer=999; });
}
function moveFurniture(fid,x,z,floor){
  const f=G.furniture.find(o=>o.id===fid);
  if(!f){ movingFid=null; return; }
  const pos=clampFurniturePos(f.type,x,z,floor);
  f.x=pos.x; f.z=pos.z; f.floor=floor;
  rebuildFurnitureMeshes();
  movingFid=null;
  refreshToolbar(); saveSoon();
  toast("移動した！");
}
function selectFurniture(fid){
  selectedFid=fid;
  const bar=$("selBar");
  if(fid===null||fid===undefined){ bar.classList.remove("open"); bar.innerHTML=""; return; }
  const f=G.furniture.find(o=>o.id===fid);
  if(!f){ bar.classList.remove("open"); return; }
  const def=furnDef(f.type);
  bar.innerHTML=`<span>${def.icon} ${def.name}</span>`;
  const mk=(label,cls,fn)=>{
    const b=document.createElement("button");
    b.className="smallbtn "+(cls||""); b.textContent=label; b.onclick=fn; bar.appendChild(b);
  };
  mk("移動","",()=>{ movingFid=fid; selectFurniture(null); refreshToolbar(); toast("移動先をタップ"); });
  mk("回す","",()=>{
    f.rot=((f.rot||0)+Math.PI/4)%(Math.PI*2);
    rebuildFurnitureMeshes(); saveSoon();
  });
  mk("しまう","danger",()=>{
    G.furniture=G.furniture.filter(o=>o.id!==fid);
    G.points+=Math.floor(def.cost/2);
    G.residents.forEach(r=>{ if(r.claim===fid){ r.claim=null; r.act=null; r.mode="idle"; } });
    rebuildFurnitureMeshes();
    selectFurniture(null); updateHUD(); saveSoon();
    toast(def.name+"をしまった（+"+Math.floor(def.cost/2)+"）");
  });
  mk("✕","",()=>selectFurniture(null));
  bar.classList.add("open");
}
$("speedBtn").onclick=()=>{
  initAudio();
  if(G.paused){ G.paused=false; G.speed=1; }
  else if(G.speed===1) G.speed=2;
  else if(G.speed===2) G.speed=4;
  else { G.paused=true; }
  updateHUD();
};
$("soundBtn").onclick=()=>{
  G.soundOn=!G.soundOn;
  $("soundBtn").textContent=G.soundOn?"♪":"✕";
  if(G.soundOn) initAudio();
};

/* ============ sky / day-night ============ */
const SKY_KEYS=[
  {h:0,   sky:0x141c38, fog:0x1a2444, sun:0.06, hemi:0.32, sunC:0x8fb4e8},
  {h:4.5, sky:0x1c2a52, fog:0x24335c, sun:0.08, hemi:0.36, sunC:0x8fb4e8},
  {h:6,   sky:0xf7b98a, fog:0xf2c49b, sun:0.75, hemi:0.62, sunC:0xffb37a},
  {h:8,   sky:0xa8dcf2, fog:0xcfeef7, sun:1.25, hemi:0.88, sunC:0xfff2d8},
  {h:15,  sky:0x9fd8f0, fog:0xc8ecf5, sun:1.3,  hemi:0.9,  sunC:0xfff6e0},
  {h:17.5,sky:0xf7c489, fog:0xf2cf9f, sun:0.95, hemi:0.72, sunC:0xffc98a},
  {h:19,  sky:0xe87f6e, fog:0xd98a7a, sun:0.45, hemi:0.5,  sunC:0xff9a6a},
  {h:20.5,sky:0x2a3464, fog:0x323e6e, sun:0.1,  hemi:0.38, sunC:0x8fb4e8},
  {h:24,  sky:0x141c38, fog:0x1a2444, sun:0.06, hemi:0.32, sunC:0x8fb4e8},
];
const _c1=new THREE.Color(), _c2=new THREE.Color();
function skyLerpColor(a,b,t,target){
  _c1.setHex(a); _c2.setHex(b);
  target.copy(_c1).lerp(_c2,t);
}
let smokeAcc=0, smokePuffs=[];
function updateSky(dt){
  const h=hourNow();
  let i=0;
  while(i<SKY_KEYS.length-2 && SKY_KEYS[i+1].h<=h) i++;
  const a=SKY_KEYS[i], b=SKY_KEYS[i+1];
  const t=clamp((h-a.h)/Math.max(0.001,b.h-a.h),0,1);
  if(!scene.background) scene.background=new THREE.Color();
  skyLerpColor(a.sky,b.sky,t,scene.background);
  skyLerpColor(a.fog,b.fog,t,scene.fog.color);
  sun.intensity=lerp(a.sun,b.sun,t);
  hemi.intensity=lerp(a.hemi,b.hemi,t);
  skyLerpColor(a.sunC,b.sunC,t,sun.color);
  // sun path
  const sunAng=((h-6)/12)*Math.PI; // 6h east -> 18h west
  const sunElev=Math.sin(sunAng);
  const cx=G.home?G.home.x:0, cz=G.home?G.home.z:0;
  sun.position.set(cx+Math.cos(sunAng)*70, Math.max(6,sunElev*75), cz+34);
  sun.target.position.set(cx,0,cz);
  const night=smooth(0.12,-0.08,sunElev);
  if(island){
    island.stars.material.opacity=night*0.95;
    const moonAng=((h<12?h+24:h)-18)/12*Math.PI;
    island.moon.position.set(Math.cos(moonAng)*220,Math.max(14,Math.sin(moonAng)*173),-93);
    island.moon.visible=night>0.15;
    island.sunBall.position.set(Math.cos(sunAng)*233,sunElev*187,80);
    island.sunBall.visible=sunElev>-0.06;
    island.clouds.forEach((c,idx)=>{
      c.position.x+=dt*(0.55+idx*0.05);
      if(c.position.x>95) c.position.x=-95;
      c.children.forEach(m=>{ m.material.opacity=0.92-night*0.45; });
    });
    island.sea.position.y=0.02+Math.sin(perfNow*0.7)*0.045;
    island.foam.material.opacity=0.2+Math.sin(perfNow*0.9)*0.09;
    island.foam.scale.setScalar(1+Math.sin(perfNow*0.45)*0.012);
  }
  // windows glow at night / evening
  const glow=smooth(17.8,19.2,h)+smooth(6.8,5.6,h);
  const g=clamp(glow,0,1);
  windowMats.forEach(m=>{ m.emissiveIntensity=g*1.15; });
  if(homeLamp) homeLamp.intensity=g*1.15;
  inWindowMats.forEach(m=>{
    skyLerpColor(0x8ecae6,0x1c2a52,g,m.emissive);
    m.emissiveIntensity=lerp(0.4,0.9,g);
    skyLerpColor(0xbfe3f2,0x24335c,g,m.color);
  });
  inHemi.intensity=lerp(0.95,0.62,g);
  inSun.intensity=lerp(0.75,0.22,g);
  inScene.background.setHex(g>0.5?0x241c33:0x3a4a66).lerp(new THREE.Color(0x2e2438),0.4);
  lampLights.forEach(l=>{
    l.light.intensity=0.25+g*0.95;
    l.shadeMat.emissiveIntensity=0.25+g*0.85;
  });
  // chimney smoke (daytime cooking hours)
  if(G.home && houseGroup && houseGroup.userData.chimney && G.view==="out"){
    const cooking=(h>6&&h<8)||(h>11.5&&h<13.5)||(h>17.5&&h<20);
    smokeAcc+=dt;
    if(cooking && smokeAcc>0.55){
      smokeAcc=0;
      const local=houseGroup.userData.chimney.clone();
      const wp=houseGroup.localToWorld(local);
      const puff=new THREE.Mesh(new THREE.SphereGeometry(0.22,10,8),
        new THREE.MeshStandardMaterial({color:0xffffff,transparent:true,opacity:0.55,roughness:1}));
      puff.position.copy(wp); scene.add(puff);
      smokePuffs.push({m:puff,life:3.2});
    }
  }
  smokePuffs=smokePuffs.filter(p=>{
    p.life-=dt;
    p.m.position.y+=dt*0.85; p.m.position.x+=dt*0.35;
    const s=1+(3.2-p.life)*0.55; p.m.scale.setScalar(s);
    p.m.material.opacity=clamp(p.life/3.2,0,1)*0.5;
    if(p.life<=0){ scene.remove(p.m); return false; }
    return true;
  });
  // campfire flicker
  if(houseGroup && houseGroup.userData.fire){
    houseGroup.userData.fire.children.forEach((c,idx)=>{
      if(c.isPointLight) c.intensity=0.55+Math.sin(perfNow*11)*0.18+g*0.5;
    });
  }
}
/* ============ audio (tiny synth) ============ */
let audioCtx=null;
function initAudio(){
  if(audioCtx||!G.soundOn) return;
  try{ audioCtx=new (window.AudioContext||window.webkitAudioContext)(); }catch(e){}
  if(audioCtx && audioCtx.state==="suspended") audioCtx.resume();
}
function tone(freq,dur,delay,type,vol){
  if(!audioCtx||!G.soundOn) return;
  const t0=audioCtx.currentTime+(delay||0);
  const o=audioCtx.createOscillator(), gn=audioCtx.createGain();
  o.type=type||"sine"; o.frequency.value=freq;
  gn.gain.setValueAtTime(0,t0);
  gn.gain.linearRampToValueAtTime(vol||0.08,t0+0.02);
  gn.gain.exponentialRampToValueAtTime(0.0001,t0+dur);
  o.connect(gn); gn.connect(audioCtx.destination);
  o.start(t0); o.stop(t0+dur+0.05);
}
function chime(notes){ notes.forEach((n,i)=>tone(n,0.5,i*0.11,"sine",0.07)); }
function growl(){ tone(82,0.9,0,"sawtooth",0.05); tone(65,1.1,0.15,"sawtooth",0.045); }
let birdAcc=0;
function ambientSounds(dt){
  if(!audioCtx||!G.soundOn||G.mode!=="play") return;
  birdAcc-=dt;
  if(birdAcc<=0){
    birdAcc=rand(4,11);
    const h=hourNow();
    if(h>5.5&&h<18.5&&G.view==="out"){
      const base=rand(2100,3200);
      tone(base,0.14,0,"sine",0.018);
      tone(base*1.25,0.12,0.16,"sine",0.016);
      if(rng()<0.5) tone(base*0.9,0.16,0.34,"sine",0.014);
    }else if(h>=19.5||h<4.5){
      tone(4200,0.08,0,"sine",0.008);
      tone(4200,0.08,0.14,"sine",0.008);
      tone(4200,0.08,0.28,"sine",0.008);
    }
  }
}
/* ============ save / load ============ */
const SAVE_KEY="ningiyou-no-ouchi-save-v2";
const SAVE_OPTS={
  charIds:CHAR_TYPES.map(t=>t.id),
  petIds:PET_TYPES.map(t=>t.id),
  furnIds:FURN.map(f=>f.id),
  stageCount:STAGES.length,
  stageFloors:STAGES.map(s=>s.floors),
};
let saveTimer=null;
let suppressAutoSave=false; // リセット/インポート直後の離脱時保存を抑止
let storageOk=null;        // null=未確認 true=使える false=使えない
let saveWarned=false;      // 保存不可の案内は一度だけ
let corruptSaveRaw=null;   // 読めなかった既存セーブ（上書き前に退避する）

function serializeSave(){
  return {
    seed:G.seed, home:G.home, stage:G.stage, progress:G.progress,
    points:G.points, timeMin:G.timeMin, day:G.day, nextFid:G.nextFid,
    residents:G.residents.map(r=>r.type.id),
    pets:G.pets.map(p=>p.type.id),
    furniture:G.furniture,
  };
}
function setSaveStatus(text,warn){
  const el=$("saveStatus"); if(!el) return;
  if(!text){ el.classList.add("hidden"); return; }
  el.textContent=text;
  el.classList.remove("hidden");
  el.classList.toggle("warn",!!warn);
}
function saveClockText(){
  const d=new Date();
  return "保存済み "+d.getHours()+":"+String(d.getMinutes()).padStart(2,"0");
}
function warnStorageOnce(){
  setSaveStatus("⚠ 保存できません（タップで対処）",true);
  if(saveWarned) return;
  saveWarned=true;
  toast("このブラウザでは保存できません。💾から書き出して保管するか、通常のブラウザで開いてください",6000);
}
/* localStorageが本当に書けるか小さなプローブで確認する */
function probeStorage(){
  try{
    const k=SAVE_KEY+"-probe";
    localStorage.setItem(k,"1");
    const ok=localStorage.getItem(k)==="1";
    localStorage.removeItem(k);
    storageOk=ok;
  }catch(e){ storageOk=false; }
  if(!storageOk) warnStorageOnce();
  return storageOk;
}
function requestPersistentStorage(){
  try{
    if(navigator.storage && navigator.storage.persist)
      navigator.storage.persist().catch(()=>{});
  }catch(e){}
}
function saveSoon(){
  if(suppressAutoSave||G.mode!=="play") return;
  clearTimeout(saveTimer);
  saveTimer=setTimeout(saveNow,700);
}
function saveNow(){
  if(suppressAutoSave||G.mode!=="play"||!G.home) return false;
  try{
    if(corruptSaveRaw){
      /* 読めなかった旧セーブは消さずに退避してから上書きする */
      try{ localStorage.setItem(SAVE_KEY+"-backup",corruptSaveRaw); }catch(e){}
      corruptSaveRaw=null;
    }
    localStorage.setItem(SAVE_KEY,JSON.stringify(serializeSave()));
    storageOk=true;
    setSaveStatus(saveClockText(),false);
    return true;
  }catch(e){
    storageOk=false;
    warnStorageOnce();
    return false;
  }
}
function loadSave(){
  let raw=null;
  try{ raw=localStorage.getItem(SAVE_KEY); }
  catch(e){ storageOk=false; warnStorageOnce(); return null; }
  if(!raw) return null;
  const r=UchiteriaSave.parseSaveText(raw,SAVE_OPTS);
  if(!r.ok){
    corruptSaveRaw=raw;
    setTimeout(()=>toast("前のセーブが読めませんでした（"+r.error+"）。💾から読み込み直すこともできます",6000),900);
    return null;
  }
  return r.data;
}
/* 書き出し対象: プレイ中は現在の状態、開始前は保存済みデータ */
function currentSaveText(){
  if(G.mode==="play"&&G.home) return JSON.stringify(serializeSave());
  try{
    const raw=localStorage.getItem(SAVE_KEY);
    if(raw && UchiteriaSave.parseSaveText(raw,SAVE_OPTS).ok) return raw;
  }catch(e){}
  return null;
}
function openSavePanel(){
  const has=currentSaveText()!==null;
  const statusLine = storageOk===false
    ? '<div class="saveNote warn">⚠ このブラウザでは自動保存ができません。アプリ内ブラウザやプライベートモードでは保存が残らないことがあります。SafariやChromeなど通常のブラウザで開くか、下の書き出しでデータを保管してください。</div>'
    : '<div class="saveNote">自動保存されています（このブラウザの中）。ブラウザや端末を変えるとき、消えてしまうのが心配なときは、書き出して保管しておくと引き継げます。</div>';
  openModal(`<h2>💾 セーブ</h2>
    <div class="sub">${has?"書き出し／読み込み":"まだセーブがありません。読み込みだけできます"}</div>
    ${statusLine}
    <div class="saveBtnRow">
      <button class="toolbtn primary" id="saveCopyBtn" ${has?"":"disabled"}>コピーする</button>
      <button class="toolbtn" id="saveDownloadBtn" ${has?"":"disabled"}>ファイルに保存</button>
    </div>
    <textarea id="saveText" placeholder="書き出したデータがここに出ます。読み込むときは、ここに貼り付けてください" spellcheck="false"></textarea>
    <div class="saveBtnRow">
      <button class="toolbtn green" id="saveImportBtn">貼り付けたデータを読み込む</button>
      <button class="toolbtn" id="saveFileBtn">ファイルから読み込む</button>
      <input type="file" id="saveFileInput" accept=".json,application/json,text/plain" class="hidden">
    </div>
    <div class="saveMsg" id="saveMsg"></div>
    <button class="modalClose" id="modalCloseBtn">とじる</button>`);
  const msg=(text,ok)=>{
    const el=$("saveMsg"); el.textContent=text;
    el.className="saveMsg "+(ok?"ok":"err");
  };
  $("modalCloseBtn").onclick=closeModal;
  $("saveCopyBtn").onclick=async()=>{
    const text=currentSaveText();
    if(!text){ msg("書き出すセーブがありません",false); return; }
    const ta=$("saveText"); ta.value=text;
    let copied=false;
    try{
      if(navigator.clipboard && navigator.clipboard.writeText){
        await navigator.clipboard.writeText(text); copied=true;
      }
    }catch(e){}
    if(!copied){
      ta.focus(); ta.select();
      try{ copied=document.execCommand("copy"); }catch(e){}
    }
    if(copied) msg("コピーしました。メモなどに貼って保管してください",true);
    else { ta.focus(); ta.select(); msg("コピーできませんでした。下の文字列を長押しで全選択してコピーしてください",false); }
  };
  $("saveDownloadBtn").onclick=()=>{
    const text=currentSaveText();
    if(!text){ msg("書き出すセーブがありません",false); return; }
    $("saveText").value=text;
    try{
      const d=new Date();
      const pad=n=>String(n).padStart(2,"0");
      const name="uchiteria-save-"+d.getFullYear()+pad(d.getMonth()+1)+pad(d.getDate())+
        "-"+pad(d.getHours())+pad(d.getMinutes())+".json";
      const blob=new Blob([text],{type:"application/json"});
      const url=URL.createObjectURL(blob);
      const a=document.createElement("a");
      a.href=url; a.download=name;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(()=>URL.revokeObjectURL(url),4000);
      msg("ファイルを保存しました",true);
    }catch(e){
      msg("ファイル保存ができませんでした。コピーする方を使ってください",false);
    }
  };
  const tryImport=text=>{
    const r=UchiteriaSave.parseSaveText(text,SAVE_OPTS);
    if(!r.ok){ msg("読み込めません: "+r.error,false); return; }
    const d=r.data;
    const stageName=STAGES[d.stage||0]?STAGES[d.stage||0].name:"";
    openModal(`<h2>このデータを読み込む？</h2>
      <div class="sub">${d.day||1}日目・${stageName}・家族${d.residents.length}人${d.pets&&d.pets.length?"・ペット"+d.pets.length+"匹":""}</div>
      <div class="saveNote">今の島とおうちは、このデータに置き換わります。</div>
      <div style="display:flex;gap:10px;justify-content:center">
        <button class="toolbtn" id="importNo">やめる</button>
        <button class="toolbtn primary" id="importYes">読み込む</button>
      </div>
      <div class="saveMsg" id="saveMsg"></div>`);
    $("importNo").onclick=openSavePanel;
    $("importYes").onclick=()=>{
      clearTimeout(saveTimer);
      try{
        localStorage.setItem(SAVE_KEY,JSON.stringify(d));
      }catch(e){
        storageOk=false;
        const el=$("saveMsg");
        el.textContent="このブラウザでは保存できないため読み込めません。通常のブラウザで開いてください";
        el.className="saveMsg err";
        return;
      }
      suppressAutoSave=true;
      location.reload();
    };
  };
  $("saveImportBtn").onclick=()=>tryImport($("saveText").value);
  $("saveFileBtn").onclick=()=>$("saveFileInput").click();
  $("saveFileInput").onchange=e=>{
    const file=e.target.files&&e.target.files[0];
    e.target.value="";
    if(!file) return;
    const reader=new FileReader();
    reader.onload=()=>tryImport(String(reader.result||""));
    reader.onerror=()=>msg("ファイルを読めませんでした",false);
    reader.readAsText(file);
  };
}
$("saveBtn").onclick=()=>{ initAudio(); openSavePanel(); };
$("saveStatus").onclick=()=>{ if(storageOk===false) openSavePanel(); };
/* ページを離れる直前にも保存して、直近の状態を残す */
document.addEventListener("visibilitychange",()=>{
  if(document.visibilityState==="hidden") saveNow();
});
window.addEventListener("pagehide",()=>saveNow());
/* ============ main loop ============ */
let perfNow=0, lastT=performance.now(), hudAcc=0, autosaveAcc=0;
function tick(){
  requestAnimationFrame(tick);
  const now=performance.now();
  const rawDt=(now-lastT)/1000;
  let dt=Math.min(0.05,rawDt);
  lastT=now;
  perfNow+=dt;
  const simDt=G.mode==="play"&&!G.paused?dt*G.speed:0;
  if(simDt>0){
    // 1 day = 240s at x1 -> 6 game-min per real sec
    G.timeMin+=simDt*6;
    if(G.timeMin>=1440){ G.timeMin-=1440; G.day++; toast(G.day+"日目"); }
    // watching points
    G.watchAcc+=simDt;
    if(G.watchAcc>=2.2){
      G.watchAcc=0; G.points+=1; updateHUD();
    }
    updateResidents(simDt);
    updatePets(simDt);
    updateBeast(simDt);
    ambientSounds(simDt);
    autosaveAcc+=simDt;
    if(autosaveAcc>14){ autosaveAcc=0; saveNow(); }
  }else{
    // still animate idle poses slightly during placement pause
    updateParticles(dt);
  }
  updateParticles(dt);
  if(island && island.markerGroup && island.markerGroup.visible){
    island.markers.forEach(m=>{
      const s=1+Math.sin(perfNow*2.4+m.phase)*0.14;
      m.ring.scale.set(s,s,1);
      m.ring.material.opacity=0.65+Math.sin(perfNow*2.4+m.phase)*0.3;
    });
  }
  updateSky(dt);
  updateCamera(Math.min(rawDt,0.5));
  hudAcc+=dt;
  if(hudAcc>0.5){ hudAcc=0; if(G.mode==="play") updateHUD(); }
  renderer.render(G.view==="in"?inScene:scene,camera);
}
/* ============ init ============ */
function buildIslandRetry(seed){
  let lastErr=null;
  for(let i=0;i<3;i++){
    try{ buildIsland(seed); G.seed=seed; return; }
    catch(e){ console.error(e); lastErr=e; seed=Math.floor(Math.random()*1e9); }
  }
  throw lastErr;
}
let loopStarted=false;
function startLoopOnce(){
  if(loopStarted) return;
  loopStarted=true;
  window.__gameStarted=true;
  tick();
}
function firstRender(){
  startLoopOnce();
}
function initFresh(){
  G.mode="place"; G.view="out"; G.home=null;
  buildIslandRetry(G.seed);
  makeGhost();
  if(island.candidates && island.candidates.length){
    const best=island.candidates.slice().sort((a,b)=>b.score-a.score)[0];
    updateGhost(best.x,best.z);
  }
  cam.tx=0; cam.ty=3; cam.tz=0; cam.dist=fitIslandDist();
  firstRender();
  refreshToolbar(); updateHUD();
}
function init(){
  probeStorage();
  requestPersistentStorage();
  const save=loadSave();
  if(save && storageOk) setSaveStatus("保存済み（前回の続き）",false);
  try{
    if(save && save.home && save.residents && save.residents.length){
      G.seed=save.seed; G.home=save.home; G.stage=save.stage||0;
      G.progress=save.progress||0; G.points=save.points!=null?save.points:140;
      G.timeMin=save.timeMin!=null?save.timeMin:8*60;
      G.day=Math.max(1,Math.floor(save.day||1));
      const maxFl=STAGES[G.stage].floors-1;
      const usedFids=new Set();
      let maxFid=0;
      G.furniture=(save.furniture||[]).map(f=>{
        let id=(typeof f.id==="number"&&isFinite(f.id)&&f.id>=1&&!usedFids.has(f.id))?f.id:null;
        if(id!==null){ usedFids.add(id); if(id>maxFid) maxFid=id; }
        return {
          id, type:f.type, x:f.x, z:f.z,
          floor:(f.floor===1&&maxFl>=1)?1:0,
          rot:f.rot||0,
        };
      });
      G.nextFid=Math.max(Math.floor(save.nextFid||1), maxFid+1);
      G.furniture.forEach(f=>{ if(f.id===null) f.id=G.nextFid++; });
      buildIsland(G.seed);
      if(island.markerGroup) island.markerGroup.visible=false;
      buildHouse(); buildInterior();
      G.mode="play";
      $("titleCard").classList.add("hidden");
      $("clockPill").classList.remove("hidden");
      $("housePill").classList.remove("hidden");
      $("speedBtn").classList.remove("hidden");
      const dp=doorWorldPos();
      save.residents.forEach(id=>{
        addResident(id,{x:dp.x+rand(-1.5,1.5),z:dp.z+rand(0.5,2.5)});
      });
      (save.pets||[]).forEach(id=>addPet(id));
      cam.tx=G.home.x; cam.tz=G.home.z;
      cam.ty=heightAt(G.home.x,G.home.z)+1.6; cam.dist=25; cam.phi=1.0;
      firstRender();
      refreshToolbar(); updateHUD();
      setTimeout(()=>toast("おかえりなさい！"+G.day+"日目"),600);
    }else{
      initFresh();
    }
  }catch(e){
    console.error(e);
    try{
      G.seed=Math.floor(Math.random()*1e9);
      G.residents=[]; G.pets=[]; G.furniture=[]; G.stage=0; G.progress=0;
      $("titleCard").classList.remove("hidden");
      $("clockPill").classList.add("hidden");
      $("housePill").classList.add("hidden");
      $("speedBtn").classList.add("hidden");
      initFresh();
    }catch(e2){
      console.error(e2);
      if(window.__showBootProblem) window.__showBootProblem("島を作れませんでした。もう一度読み込んでみてください");
    }
  }
}
init();
}
(function bootGame(){
  function ready(){ return typeof THREE!=="undefined" && typeof TerrainGen!=="undefined" && typeof UchiteriaSave!=="undefined"; }
  function load(src){
    return new Promise((resolve,reject)=>{
      const s=document.createElement("script");
      s.src=src; s.onload=resolve; s.onerror=reject;
      document.head.appendChild(s);
    });
  }
  function fail(){
    if(window.__showBootProblem) window.__showBootProblem("読み込みで問題が起きました。もう一度読み込んでみてください");
  }
  function run(){
    try{ startGame(); }catch(e){ console.error(e); if(!window.__gameStarted) fail(); }
  }
  function schedule(){
    requestAnimationFrame(()=>setTimeout(run,0));
  }
  if(ready()){
    if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",schedule);
    else schedule();
    return;
  }
  const hint=document.getElementById("hint");
  if(hint) hint.textContent="島を読み込んでいます…";
  load("vendor/three.min.js")
    .then(()=>load("src/terrain-gen.js"))
    .then(()=>load("src/save-util.js"))
    .then(()=>{ if(!ready()) throw new Error("assets missing"); schedule(); })
    .catch(e=>{ console.error(e); if(!window.__gameStarted) fail(); });
})();

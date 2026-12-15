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

/* ============ game state & definitions ============ */
const STAGES = UchiteriaHouse.STAGES;
const getAtriumConfig = UchiteriaHouse.getAtriumConfig;
const floorBaseY = UchiteriaHouse.floorBaseY;
const floorHeightAt = UchiteriaHouse.floorHeightAt;
const totalInteriorHeight = UchiteriaHouse.totalInteriorHeight;
const getRoomPartitions = UchiteriaHouse.getRoomPartitions;
const getStairPoints = UchiteriaHouse.getStairPoints;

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
  {id:"bed",   name:"ベッド",     icon:"🛏", cost:60, w:1.15, d:2.05},
  {id:"table", name:"食卓と椅子", icon:"🍽", cost:50, w:2.3,  d:1.5},
  {id:"bath",  name:"お風呂",     icon:"🛁", cost:70, w:1.85, d:1.05},
  {id:"sofa",  name:"ソファ",     icon:"🛋", cost:45, w:1.95, d:0.95},
  {id:"shelf", name:"本棚",       icon:"📚", cost:40, w:1.45, d:0.5},
  {id:"lamp",  name:"ランプ",     icon:"💡", cost:25, w:0.55, d:0.55},
  {id:"rug",   name:"ラグ",       icon:"🟠", cost:20, w:2.0,  d:1.45},
  {id:"plant", name:"観葉植物",   icon:"🪴", cost:25, w:0.65, d:0.65},
];
const FAMILY_COST=150, PET_COST=80;
const FURN_GRID=0.25;

let G = {
  mode:"place",            // place | play
  view:"out",              // out | in
  seed: Math.floor(Math.random()*1e9),
  home:null,               // {x,z,ry}
  stage:0, progress:0,
  points:140,
  timeMin: 8*60, day:1, speed:1, paused:false,
  residents:[], pets:[], furniture:[],
  nextFid:1,
  watchAcc:0, soundOn:true,
};

/* ============ three setup & Tier 1 graphics kit ============ */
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
renderer.shadowMap.type=(!rendererLowEnd && THREE.PCFSoftShadowMap)?THREE.PCFSoftShadowMap:THREE.PCFShadowMap;
canvas.addEventListener("webglcontextlost",e=>{
  e.preventDefault();
  if(window.__showBootProblem) window.__showBootProblem("描画が止まってしまいました。もう一度読み込んでください");
});
canvas.addEventListener("webglcontextrestored",()=>{
  resize();
  const bar=$("toolbar"); if(bar) bar.innerHTML="";
  refreshToolbar();
  refreshInControls();
});
if(THREE.SRGBColorSpace!==undefined) renderer.outputColorSpace=THREE.SRGBColorSpace;
else if(THREE.sRGBEncoding!==undefined) renderer.outputEncoding=THREE.sRGBEncoding;
renderer.toneMapping=THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.08;

const gfx = UchiteriaGfx.createGfxKit(THREE, renderer, { lowEnd: rendererLowEnd });

const scene=new THREE.Scene();
scene.fog=new THREE.Fog(0xcfeef7, 120, 310);
if(gfx.envMap) scene.environment=gfx.envMap;

const inScene=new THREE.Scene();
inScene.background=new THREE.Color(0x282135);
if(gfx.envMap) inScene.environment=gfx.envMap;

const skyDome = gfx.createSkyDome();
scene.add(skyDome.mesh);
const seaWater = gfx.createSeaMaterial();
const freshWater = gfx.createFreshWaterMaterial();

const camera=new THREE.PerspectiveCamera(46, 1, 0.1, 900);
function resize(){
  renderer.setPixelRatio(Math.min(devicePixelRatio||1, rendererLowEnd?1.25:PIXEL_RATIO_CAP));
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect=innerWidth/innerHeight;
  camera.fov=camera.aspect<0.75?58:(camera.aspect<1?52:46);
  camera.updateProjectionMatrix();
}
addEventListener("resize", resize); resize();

const hemi=new THREE.HemisphereLight(0xd4ecff, 0x829968, 0.78); scene.add(hemi);
const sun=new THREE.DirectionalLight(0xfff2d8, 1.32);
sun.castShadow=true;
sun.shadow.mapSize.set(SHADOW_SIZE,SHADOW_SIZE);
sun.shadow.camera.left=-48; sun.shadow.camera.right=48;
sun.shadow.camera.top=48; sun.shadow.camera.bottom=-48;
sun.shadow.camera.near=5;
sun.shadow.camera.far=260;
sun.shadow.bias=-0.0005;
sun.shadow.normalBias=0.04;
scene.add(sun); scene.add(sun.target);

const inHemi=new THREE.HemisphereLight(0xfff5e4, 0x7a5e4d, 0.88); inScene.add(inHemi);
const inSun=new THREE.DirectionalLight(0xffe9cc, 0.82);
inSun.position.set(8, 18, 20); inSun.castShadow=true;
inSun.shadow.mapSize.set(SHADOW_SIZE,SHADOW_SIZE);
inSun.shadow.camera.left=-18; inSun.shadow.camera.right=18;
inSun.shadow.camera.top=18; inSun.shadow.camera.bottom=-6;
inSun.shadow.camera.near=2; inSun.shadow.camera.far=90;
inSun.shadow.bias=-0.0004;
inSun.shadow.normalBias=0.03;
inScene.add(inSun); inScene.add(inSun.target);

const matCache={};
function mat(color, rough){
  const r=rough!==undefined?rough:0.86;
  const k=color+"_"+r;
  if(!matCache[k]) matCache[k]=new THREE.MeshStandardMaterial({color, roughness:r, metalness:0});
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
  const m=new THREE.Mesh(new THREE.SphereGeometry(r,16,12), mat(color));
  m.position.set(x||0,y||0,z||0); m.castShadow=true; m.receiveShadow=true;
  if(sx) m.scale.set(sx,sy,sz);
  if(parent) parent.add(m); return m;
}
function cone(r,h,color,x,y,z,parent,seg){
  const m=new THREE.Mesh(new THREE.ConeGeometry(r,h,seg||14), mat(color));
  m.position.set(x||0,y||0,z||0); m.castShadow=true; m.receiveShadow=true;
  if(parent) parent.add(m); return m;
}

const houseBuilder = UchiteriaHouse.createBuilder(THREE, gfx, { mat, box, cyl, sph, cone });

/* ============ island generation & deterministic terraforming ============ */
let island=null;
const CELL=0.62;
const GRID=256;
function gridToWorld(gx,gy){ return {x:(gx-(GRID-1)/2)*CELL, z:(gy-(GRID-1)/2)*CELL}; }
function worldToGrid(x,z){ return {gx:x/CELL+(GRID-1)/2, gy:z/CELL+(GRID-1)/2}; }
function sampleMap(map,x,z){
  const {gx,gy}=worldToGrid(x,z);
  const x0=clamp(Math.floor(gx),0,GRID-2), y0=clamp(Math.floor(gy),0,GRID-2);
  const fx=clamp(gx-x0,0,1), fy=clamp(gy-y0,0,1);
  const i=y0*GRID+x0;
  return lerp(lerp(map[i],map[i+1],fx), lerp(map[i+GRID],map[i+GRID+1],fx), fy);
}
function heightFromMap(map,x,z){
  const d=Math.hypot(x,z);
  const h=sampleMap(map,x,z)*CELL;
  const sinkR=GRID*CELL*0.49;
  return d>sinkR ? lerp(h,-3.2,smooth(sinkR,sinkR+19,d)) : h;
}
function heightAt(x,z){
  if(!island||!island.data) return 0;
  return heightFromMap(island.data.heightMap,x,z);
}
function baseHeightAt(x,z){
  if(!island||!island.baseData) return 0;
  return heightFromMap(island.baseData.heightMap,x,z);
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

const TERRAIN_SEG=200;
const cSand=new THREE.Color(0xf2dfae), cGrass1=new THREE.Color(0x78c45e),
      cGrass2=new THREE.Color(0x4ea654), cForest=new THREE.Color(0x3c8d4d),
      cRock=new THREE.Color(0x9a8d80), cSnow=new THREE.Color(0xffffff),
      cBed=new THREE.Color(0xcdbb8a), cMeadow=new THREE.Color(0xa6d868),
      cRiverBed=new THREE.Color(0xb8a888);
const _tmpCol=new THREE.Color();

function updateTerrainGeometry(){
  if(!island||!island.terrain) return;
  const geo=island.terrain.geometry;
  const pos=geo.attributes.position;
  let colAttr=geo.attributes.color;
  if(!colAttr){
    colAttr=new THREE.BufferAttribute(new Float32Array(pos.count*3),3);
    geo.setAttribute("color",colAttr);
  }
  const colors=colAttr.array;
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i), z=pos.getZ(i);
    const h=heightAt(x,z);
    pos.setY(i,h);
    const sl=slopeAt(x,z);
    const wt=waterTypeAt(x,z);
    const n=fbm(x*0.09+40,z*0.09+40);
    if(wt===2||wt===3) _tmpCol.copy(cRiverBed);
    else if(h<0.14) _tmpCol.copy(cBed);
    else if(h<0.62) _tmpCol.copy(cSand);
    else{
      _tmpCol.copy(cGrass1).lerp(cGrass2, clamp(n*1.4-0.2,0,1));
      if(n>0.62) _tmpCol.lerp(cForest,(n-0.62)*1.6);
      if(n<0.34) _tmpCol.lerp(cMeadow,(0.34-n)*1.5);
    }
    if(wt===0 && sl>0.55) _tmpCol.lerp(cRock, clamp((sl-0.55)*1.6,0,0.9));
    if(h>8.8) _tmpCol.lerp(cRock, clamp((h-8.8)/2.4,0,0.75));
    if(h>11.6) _tmpCol.lerp(cSnow, clamp((h-11.6)/1.8,0,1));
    const v=0.95+hash2(x*3.1,z*3.1)*0.08;
    colors[i*3]=_tmpCol.r*v; colors[i*3+1]=_tmpCol.g*v; colors[i*3+2]=_tmpCol.b*v;
  }
  pos.needsUpdate=true;
  colAttr.needsUpdate=true;
  geo.computeVertexNormals();
}

function rebuildFreshWaterMesh(){
  if(!island) return;
  if(island.waterMesh){
    island.group.remove(island.waterMesh);
    island.waterMesh.geometry.dispose();
    island.waterMesh=null;
  }
  const data=island.data;
  const verts=[], idx=[];
  let vi=0;
  for(let gy=0;gy<GRID-1;gy++)for(let gx=0;gx<GRID-1;gx++){
    const i=gy*GRID+gx;
    const wt=data.waterTypeMap[i];
    if(wt!==2&&wt!==3) continue;
    const corners=[[gx,gy],[gx+1,gy],[gx,gy+1],[gx+1,gy+1]];
    for (var k = 0; k < 4; k++) {
      const cx = corners[k][0], cy = corners[k][1];
      const w = gridToWorld(cx, cy);
      const ci = cy * GRID + cx;
      const cwt = data.waterTypeMap[ci];
      // Use neighbor water level only when neighbor is also water; prevents mountain terrain spikes!
      const wl = (cwt === 2 || cwt === 3) ? data.waterLevelMap[ci] : data.waterLevelMap[i];
      verts.push(w.x, wl * CELL + 0.03, w.z);
    }
    idx.push(vi,vi+2,vi+1, vi+1,vi+2,vi+3);
    vi+=4;
  }
  if(!verts.length) return;
  const wgeo=new THREE.BufferGeometry();
  wgeo.setAttribute("position", new THREE.Float32BufferAttribute(verts,3));
  wgeo.setIndex(idx);
  wgeo.computeVertexNormals();
  const waterMesh=new THREE.Mesh(wgeo, freshWater.material);
  waterMesh.renderOrder=2;
  island.group.add(waterMesh);
  island.waterMesh=waterMesh;
}

/* 家の成長に合わせて決定論的に整地・伐採・海の埋め立て・川の迂回/お堀化を実行 */
function applySiteTerraforming(){
  if(!island||!island.baseData) return;
  const base=island.baseData, cur=island.data;
  cur.heightMap.set(base.heightMap);
  cur.waterTypeMap.set(base.waterTypeMap);
  cur.waterLevelMap.set(base.waterLevelMap);
  island.hasMoat=false;

  if(G.home){
    const st=STAGES[G.stage]||STAGES[0];
    const hx=G.home.x, hz=G.home.z;
    const siteR=st.siteR;
    const targetH=Math.max(1.08, baseHeightAt(hx,hz));
    const targetGridH=targetH/CELL;
    const blendW=G.stage>=6?4.2:5.2;
    const outerR=siteR+blendW;
    const moatInR=siteR+1.1;
    const moatOutR=siteR+3.1;

    // 1. Check if any river cells intersect the expanded estate footprint
    let riverCells=0, riverWaterSum=0;
    const {gx:cgx, gy:cgy}=worldToGrid(hx,hz);
    const cellSpan=Math.ceil((outerR+3.5)/CELL);
    const xMin=Math.max(1, Math.floor(cgx-cellSpan));
    const xMax=Math.min(GRID-2, Math.ceil(cgx+cellSpan));
    const yMin=Math.max(1, Math.floor(cgy-cellSpan));
    const yMax=Math.min(GRID-2, Math.ceil(cgy+cellSpan));

    for(let gy=yMin;gy<=yMax;gy++)for(let gx=xMin;gx<=xMax;gx++){
      const w=gridToWorld(gx,gy);
      const r=Math.hypot(w.x-hx, w.z-hz);
      const idx=gy*GRID+gx;
      if(r<=siteR+1.2 && base.waterTypeMap[idx]===2){
        riverCells++;
        riverWaterSum+=base.waterLevelMap[idx];
      }
    }
    const hadRiver=riverCells>0;
    const moatWaterGrid=hadRiver
      ? Math.max(0.25, Math.min(targetGridH-0.45, riverWaterSum/riverCells))
      : Math.max(0.25, targetGridH-0.55);

    // 2. Flatten site, reclaim sea/lake, and divert river around perimeter (or form castle moat!)
    for(let gy=yMin;gy<=yMax;gy++)for(let gx=xMin;gx<=xMax;gx++){
      const w=gridToWorld(gx,gy);
      const r=Math.hypot(w.x-hx, w.z-hz);
      if(r>outerR+2.5) continue;
      const idx=gy*GRID+gx;
      if(r<=siteR+0.55){
        // Reclaim sea/lake/river inside estate footprint and flatten cleanly
        cur.heightMap[idx]=targetGridH;
        cur.waterTypeMap[idx]=0;
      }else if(hadRiver && r>=moatInR && r<=moatOutR && base.waterTypeMap[idx]!==1){
        // Diverted river channel / castle moat wrapping around the site
        const mid=(moatInR+moatOutR)*0.5;
        const half=(moatOutR-moatInR)*0.5;
        const tChan=clamp(1-Math.abs(r-mid)/half,0,1);
        const chanBed=moatWaterGrid-0.85*tChan;
        cur.heightMap[idx]=Math.min(cur.heightMap[idx], chanBed);
        cur.waterTypeMap[idx]=2;
        cur.waterLevelMap[idx]=moatWaterGrid;
      }else if(r<=outerR){
        // Smooth embankment blending into surrounding terrain (and reclaimed shore slope)
        const k=smooth(siteR+0.55, outerR, r);
        const origH=base.heightMap[idx];
        const blended=lerp(targetGridH, origH, k);
        cur.heightMap[idx]=blended;
        if(blended>0.12/CELL && base.waterTypeMap[idx]===1){
          cur.waterTypeMap[idx]=0; // reclaimed shoreline above sea level
        }
      }
    }
    island.hasMoat=hadRiver && G.stage>=8;
  }

  updateTerrainGeometry();
  rebuildFreshWaterMesh();
  refreshIslandProps();
}

function refreshIslandProps(){
  if(!island||!island.propBatches) return;
  const hideR=G.home?(STAGES[G.stage].siteR+1.65):0;
  const dummy=new THREE.Object3D();
  const hideMat=new THREE.Matrix4().makeScale(0,0,0);
  island.propBatches.forEach(batch=>{
    const {mesh, spots, placeFn}=batch;
    for(let i=0;i<spots.length;i++){
      const s=spots[i];
      if(G.home && Math.hypot(s.x-G.home.x, s.z-G.home.z)<hideR){
        mesh.setMatrixAt(i, hideMat);
      }else{
        const h=heightAt(s.x,s.z);
        if(h<0.35 || waterTypeAt(s.x,s.z)!==0){
          mesh.setMatrixAt(i, hideMat);
        }else{
          placeFn(s, h, dummy);
          dummy.updateMatrix();
          mesh.setMatrixAt(i, dummy.matrix);
        }
      }
    }
    mesh.instanceMatrix.needsUpdate=true;
  });
}

function buildIsland(seed){
  if(island){ scene.remove(island.group); }
  rng=mulberry32(seed); noiseSeed=seed%997;
  const raw=TerrainGen.generateTerrain(seed,{width:GRID,height:GRID});
  const baseData={
    heightMap: new Float32Array(raw.heightMap),
    waterTypeMap: new Uint8Array(raw.waterTypeMap),
    waterLevelMap: new Float32Array(raw.waterLevelMap),
  };
  const data={
    width: raw.width, height: raw.height,
    heightMap: new Float32Array(raw.heightMap),
    waterTypeMap: new Uint8Array(raw.waterTypeMap),
    waterLevelMap: new Float32Array(raw.waterLevelMap),
    flatCandidates: raw.flatCandidates,
  };
  island={data, baseData, group:new THREE.Group(), markers:[], propBatches:[], hasMoat:false};
  scene.add(island.group);
  const grp=island.group;

  // Terrain mesh with micro-detail texture + vertex colors
  const SIZE=GRID*CELL;
  const geo=new THREE.PlaneGeometry(SIZE,SIZE,TERRAIN_SEG,TERRAIN_SEG);
  geo.rotateX(-Math.PI/2);
  const terrainTex=gfx.textures.grassDetail.clone();
  terrainTex.repeat.set(34,34);
  terrainTex.needsUpdate=true;
  const terrain=new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
    vertexColors:true, map:terrainTex, roughness:0.95, metalness:0
  }));
  terrain.receiveShadow=true; terrain.name="terrain";
  grp.add(terrain); island.terrain=terrain;

  // Animated sea plane (Tier 1 shader)
  const seaGeo=new THREE.CircleGeometry(460, 64);
  seaGeo.rotateX(-Math.PI/2);
  const sea=new THREE.Mesh(seaGeo, seaWater.material);
  sea.position.y=0.04;
  sea.renderOrder=1;
  grp.add(sea); island.sea=sea;

  // Flat-candidate markers (recommend spots with plenty of room for future castle)
  island.candidates=data.flatCandidates.map(c=>{
    const w=gridToWorld(c.x,c.y);
    return {x:w.x, z:w.z, tag:c.tag, score:c.score, label:CANDIDATE_LABELS[c.tag]||"平地"};
  });
  const markerGroup=new THREE.Group(); grp.add(markerGroup);
  island.markerGroup=markerGroup;
  island.candidates.forEach((c,i)=>{
    const g=new THREE.Group();
    const y=heightFromMap(data.heightMap,c.x,c.z);
    g.position.set(c.x,y+0.12,c.z);
    const markerScale=IS_SMALL_SCREEN?1.5:1;
    const ring=new THREE.Mesh(new THREE.RingGeometry(1.55,1.88,36),
      new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0.9,side:THREE.DoubleSide,depthWrite:false}));
    ring.rotation.x=-Math.PI/2; ring.scale.setScalar(markerScale); g.add(ring);
    const dot=new THREE.Mesh(new THREE.CircleGeometry(0.34,20),
      new THREE.MeshBasicMaterial({color:0xf5c542,transparent:true,opacity:0.95,depthWrite:false}));
    dot.rotation.x=-Math.PI/2; dot.position.y=0.02; dot.scale.setScalar(markerScale); g.add(dot);
    const cv=document.createElement("canvas"); cv.width=320; cv.height=96;
    const ctx2=cv.getContext("2d");
    ctx2.fillStyle="rgba(255,252,246,0.95)";
    ctx2.strokeStyle="rgba(200,160,110,0.92)"; ctx2.lineWidth=5;
    const bx=36,by=14,bw=248,bh=62,br=30;
    ctx2.beginPath();
    ctx2.moveTo(bx+br,by); ctx2.arcTo(bx+bw,by,bx+bw,by+bh,br); ctx2.arcTo(bx+bw,by+bh,bx,by+bh,br);
    ctx2.arcTo(bx,by+bh,bx,by,br); ctx2.arcTo(bx,by,bx+bw,by,br); ctx2.closePath();
    ctx2.fill(); ctx2.stroke();
    ctx2.fillStyle="#7a5a3a"; ctx2.font="900 38px 'Zen Maru Gothic',sans-serif";
    ctx2.textAlign="center"; ctx2.textBaseline="middle";
    ctx2.fillText(c.label,160,47);
    const tex=new THREE.CanvasTexture(cv);
    const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,depthWrite:false}));
    sp.scale.set(4.6*markerScale,1.38*markerScale,1); sp.position.y=2.6*markerScale;
    g.add(sp);
    markerGroup.add(g);
    island.markers.push({g,ring,phase:i*1.1});
  });

  // Trees, flowers, grass, rocks (instanced & dynamically clearable as estate expands)
  const treeSpots=[], pineSpots=[], sakuraSpots=[];
  let tries=0;
  while(treeSpots.length+pineSpots.length+sakuraSpots.length<380 && tries<7200){
    tries++;
    const a=rand(0,Math.PI*2), rr=Math.sqrt(rng())*60;
    const x=Math.cos(a)*rr, z=Math.sin(a)*rr;
    const h=heightFromMap(data.heightMap,x,z);
    if(h<0.65||h>10.5) continue;
    if(waterTypeAt(x,z)!==0) continue;
    if(slopeAt(x,z)>0.62) continue;
    const forest=fbm(x*0.06+80,z*0.06+80);
    if(forest<0.42 && rng()>0.25) continue;
    if(h>5.2) pineSpots.push({x,z,s:rand(0.82,1.35)});
    else if(rng()<0.11) sakuraSpots.push({x,z,s:rand(0.85,1.22)});
    else treeSpots.push({x,z,s:rand(0.82,1.42)});
  }
  island.treeSpots=treeSpots.concat(pineSpots);

  function addPropBatch(geoI, material, spots, placeFn, colorFn){
    if(!spots.length) return null;
    const im=new THREE.InstancedMesh(geoI, material, spots.length);
    if(colorFn){
      const c=new THREE.Color();
      spots.forEach((s,i)=>{ c.setHex(colorFn(s,i)); im.setColorAt(i,c); });
    }
    im.castShadow=true; im.receiveShadow=true;
    grp.add(im);
    island.propBatches.push({mesh:im, spots, placeFn});
    return im;
  }

  const allTrees=treeSpots.concat(sakuraSpots).concat(pineSpots);
  addPropBatch(new THREE.CylinderGeometry(0.14,0.22,1.1,7), mat(0x835533,0.92), allTrees,
    (s,h,d)=>{d.position.set(s.x,h+0.5*s.s,s.z); d.scale.setScalar(s.s); d.rotation.set(0,hash2(s.x,s.z)*6.28,0);});
  addPropBatch(new THREE.SphereGeometry(1.05,12,10), mat(0x4ba452,0.88), treeSpots,
    (s,h,d)=>{d.position.set(s.x,h+1.75*s.s,s.z); d.scale.set(s.s,s.s*0.92,s.s); d.rotation.set(0,hash2(s.z,s.x)*6.28,0);});
  addPropBatch(new THREE.SphereGeometry(0.72,10,8), mat(0x64ba5e,0.88), treeSpots,
    (s,h,d)=>{d.position.set(s.x+0.55*s.s,h+1.25*s.s,s.z+0.3*s.s); d.scale.setScalar(s.s); d.rotation.set(0,0,0);});
  addPropBatch(new THREE.SphereGeometry(1.1,12,10), mat(0xf6b8d0,0.86), sakuraSpots,
    (s,h,d)=>{d.position.set(s.x,h+1.8*s.s,s.z); d.scale.set(s.s,s.s*0.85,s.s); d.rotation.set(0,0,0);});
  addPropBatch(new THREE.ConeGeometry(0.95,2.6,9), mat(0x2d7b4c,0.88), pineSpots,
    (s,h,d)=>{d.position.set(s.x,h+2.0*s.s,s.z); d.scale.setScalar(s.s); d.rotation.set(0,hash2(s.x,s.z)*6.28,0);});
  addPropBatch(new THREE.ConeGeometry(0.65,1.7,9), mat(0x368f5a,0.88), pineSpots,
    (s,h,d)=>{d.position.set(s.x,h+3.1*s.s,s.z); d.scale.setScalar(s.s); d.rotation.set(0,0,0);});

  const appleSpots=[];
  treeSpots.forEach(s=>{ if(rng()<0.35) for(let i=0;i<4;i++)
    appleSpots.push({x:s.x+rand(-0.8,0.8)*s.s, dy:rand(1.2,2.2)*s.s, z:s.z+rand(-0.8,0.8)*s.s}); });
  addPropBatch(new THREE.SphereGeometry(0.13,8,7), mat(0xe25648,0.55), appleSpots,
    (s,h,d)=>{d.position.set(s.x,h+s.dy,s.z); d.scale.setScalar(1); d.rotation.set(0,0,0);});

  const flowerSpots=[], grassSpots=[], rockSpots=[];
  tries=0;
  while(flowerSpots.length<440 && tries<5200){
    tries++;
    const a=rand(0,Math.PI*2), rr=Math.sqrt(rng())*56;
    const x=Math.cos(a)*rr, z=Math.sin(a)*rr, h=heightFromMap(data.heightMap,x,z);
    if(h<0.55||h>6||slopeAt(x,z)>0.5||waterTypeAt(x,z)!==0) continue;
    flowerSpots.push({x,z,c:pick([0xf28bb4,0xffffff,0xf5c542,0xb79ced,0xff8a75])});
  }
  tries=0;
  while(grassSpots.length<720 && tries<6800){
    tries++;
    const a=rand(0,Math.PI*2), rr=Math.sqrt(rng())*57;
    const x=Math.cos(a)*rr, z=Math.sin(a)*rr, h=heightFromMap(data.heightMap,x,z);
    if(h<0.5||h>8||slopeAt(x,z)>0.6||waterTypeAt(x,z)!==0) continue;
    grassSpots.push({x,z,s:rand(0.7,1.45),rx:rand(-0.14,0.14),rz:rand(-0.14,0.14)});
  }
  tries=0;
  while(rockSpots.length<84 && tries<3600){
    tries++;
    const a=rand(0,Math.PI*2), rr=Math.sqrt(rng())*57;
    const x=Math.cos(a)*rr, z=Math.sin(a)*rr, h=heightFromMap(data.heightMap,x,z);
    if(h<-0.4) continue;
    rockSpots.push({x,z,s:rand(0.3,1.15)});
  }
  addPropBatch(new THREE.SphereGeometry(0.14,8,7), new THREE.MeshStandardMaterial({roughness:0.75}), flowerSpots,
    (s,h,d)=>{d.position.set(s.x,h+0.22,s.z); d.scale.set(1,0.75,1); d.rotation.set(0,0,0);}, s=>s.c);
  addPropBatch(new THREE.ConeGeometry(0.17,0.48,6), mat(0x5cb56a,0.9), grassSpots,
    (s,h,d)=>{d.position.set(s.x,h+0.21*s.s,s.z); d.scale.setScalar(s.s); d.rotation.set(s.rx,0,s.rz);});
  addPropBatch(new THREE.DodecahedronGeometry(0.55,0), mat(0xa69989,0.92), rockSpots,
    (s,h,d)=>{d.position.set(s.x,h+0.18*s.s,s.z); d.scale.set(s.s,s.s*0.75,s.s); d.rotation.set(hash2(s.x,s.z)*3,hash2(s.z,s.x)*3,0);});

  // Clouds
  island.clouds=[];
  for(let i=0;i<10;i++){
    const c=new THREE.Group();
    const cm=new THREE.MeshStandardMaterial({color:0xffffff, roughness:0.95, transparent:true, opacity:0.9});
    const n=3+Math.floor(rand(0,3));
    for(let j=0;j<n;j++){
      const m=new THREE.Mesh(new THREE.SphereGeometry(rand(1.7,3.3),12,10), cm);
      m.position.set(j*rand(1.8,2.6)-n, rand(-0.4,0.5), rand(-1,1));
      m.scale.y=0.52; c.add(m);
    }
    const a=rand(0,Math.PI*2), rr=rand(24,105);
    c.position.set(Math.cos(a)*rr, rand(26,40), Math.sin(a)*rr);
    grp.add(c); island.clouds.push(c);
  }
  // Stars + Moon + Sun ball
  const starGeo=new THREE.BufferGeometry();
  const sp=new Float32Array(460*3);
  for(let i=0;i<460;i++){
    const a=rand(0,Math.PI*2), e=rand(0.12,1.45), R=280;
    sp[i*3]=Math.cos(a)*Math.cos(e)*R; sp[i*3+1]=Math.sin(e)*R; sp[i*3+2]=Math.sin(a)*Math.cos(e)*R;
  }
  starGeo.setAttribute("position", new THREE.BufferAttribute(sp,3));
  island.stars=new THREE.Points(starGeo, new THREE.PointsMaterial({color:0xffffff,size:1.7,transparent:true,opacity:0,sizeAttenuation:false}));
  grp.add(island.stars);
  island.moon=sph(5.2,0xf6efce,0,0,0,grp); island.moon.material=new THREE.MeshBasicMaterial({color:0xf6efce,fog:false});
  island.moon.castShadow=false;
  island.sunBall=sph(6.2,0xffe49c,0,0,0,grp); island.sunBall.material=new THREE.MeshBasicMaterial({color:0xffe49c,fog:false});
  island.sunBall.castShadow=false;

  applySiteTerraforming();
}

/* ============ characters & pets ============ */
function buildChibi(type){
  const g=new THREE.Group();
  const inner=new THREE.Group(); g.add(inner);
  gfx.addContactShadow(g, 0.85, 0.85, 0.02);
  const dress=type.dress, skin=type.kind==="human"?0xffd9c2:type.body;
  cyl(0.21,0.34,0.52,dress,0,0.42,0,inner,14);
  sph(0.24,dress,0,0.66,0,inner,1,0.75,1);
  const collar=new THREE.Mesh(new THREE.TorusGeometry(0.16,0.055,8,18), mat(0xffffff,0.75));
  collar.position.y=0.74; collar.rotation.x=Math.PI/2; collar.castShadow=true; inner.add(collar);
  const footL=sph(0.11,0x6b4e33,-0.14,0.07,0.1,inner,1,0.6,1.35);
  const footR=sph(0.11,0x6b4e33, 0.14,0.07,0.1,inner,1,0.6,1.35);
  function arm(side){
    const pivot=new THREE.Group(); pivot.position.set(0.26*side,0.66,0); inner.add(pivot);
    const a=cyl(0.075,0.065,0.36,dress,0.05*side,-0.15,0,pivot,10);
    a.rotation.z=0.35*side;
    sph(0.085,skin,0.13*side,-0.33,0,pivot);
    return pivot;
  }
  const armL=arm(-1), armR=arm(1);
  const headG=new THREE.Group(); headG.position.y=1.02; inner.add(headG);
  sph(0.34,type.face,0,0,0,headG,1,0.94,0.96);
  if(type.kind==="animal"){
    sph(0.16,0xffffff,0,-0.1,0.27,headG,1.15,0.75,0.8);
    sph(0.055,type.id==="panda"?0x3a3a42:0x8a4a3c,0,-0.04,0.42,headG,1.2,0.8,0.8);
  }
  const eyeMat=new THREE.MeshBasicMaterial({color:0x33302e});
  [-1,1].forEach(s=>{
    const e=new THREE.Mesh(new THREE.SphereGeometry(0.045,10,8), eyeMat);
    e.position.set(0.13*s,0.03,0.31); e.scale.set(0.8,1.25,0.6); headG.add(e);
    const hl=new THREE.Mesh(new THREE.SphereGeometry(0.016,8,6), new THREE.MeshBasicMaterial({color:0xffffff}));
    hl.position.set(0.13*s+0.015,0.06,0.345); headG.add(hl);
    const ch=sph(0.07,0xf6a8b8,0.21*s,-0.09,0.26,headG,1,0.7,0.45);
    ch.material=new THREE.MeshStandardMaterial({color:0xf6a8b8,roughness:1,transparent:true,opacity:0.75});
    ch.castShadow=false;
  });
  if(type.kind==="human"){
    sph(0.035,0xd96a6a,0,-0.13,0.325,headG,1.5,0.6,0.5);
  }
  if(type.ear==="long"){
    [-1,1].forEach(s=>{
      const e=sph(0.11,type.body,0.15*s,0.52,-0.02,headG,0.75,2.5,0.5); e.rotation.z=-0.14*s;
      const ei=sph(0.065,0xf6b8d0,0.15*s,0.52,0.045,headG,0.7,2.3,0.35); ei.rotation.z=-0.14*s;
    });
  }else if(type.ear==="round"){
    [-1,1].forEach(s=>{
      sph(0.13,type.accent,0.24*s,0.26,-0.02,headG);
      sph(0.07,type.face,0.24*s,0.26,0.07,headG,1,1,0.5);
    });
    if(type.id==="panda"){
      [-1,1].forEach(s=>{ const p=sph(0.1,0x3a3a42,0.14*s,0.04,0.27,headG,0.85,1.2,0.5); p.rotation.z=0.3*s; });
      [-1,1].forEach(s=>{
        const e=new THREE.Mesh(new THREE.SphereGeometry(0.04,10,8), new THREE.MeshBasicMaterial({color:0xffffff}));
        e.position.set(0.13*s,0.05,0.335); headG.add(e);
      });
    }
  }else if(type.ear==="point"){
    [-1,1].forEach(s=>{
      const e=cone(0.13,0.3,type.body,0.2*s,0.36,-0.02,headG,10); e.rotation.z=-0.18*s;
      const ei=cone(0.07,0.18,0xf6b8d0,0.2*s,0.34,0.05,headG,10); ei.rotation.z=-0.18*s;
    });
  }else if(type.ear==="floppy"){
    [-1,1].forEach(s=>{
      const e=sph(0.12,type.accent,0.32*s,0.08,-0.02,headG,0.55,1.7,0.8); e.rotation.z=0.22*s;
    });
  }else{
    sph(0.365,type.hair,0,0.09,-0.045,headG,1,0.92,1);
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
        sph(0.13,type.hair,0.34*s,-0.18,-0.05,headG,0.7,1.6,0.7);
        sph(0.07,0xf28bb4,0.3*s,0.14,0.05,headG);
      });
    }
    if(type.ear==="bun"){
      sph(0.15,type.hair,0,0.42,-0.08,headG);
      sph(0.34,type.hair,0,-0.16,-0.17,headG,0.95,1.05,0.6);
    }
    if(type.id==="grandpa"){
      const beard=cone(0.17,0.42,0xf2f2f2,0,-0.36,0.2,headG,12); beard.rotation.x=0.25;
      [-1,1].forEach(s=>{ const b=box(0.13,0.035,0.03,0xf2f2f2,0.13*s,0.1,0.35,headG); b.rotation.z=0.15*s; });
    }
  }
  if(type.kind==="animal"){
    if(type.id==="fox"){
      const t=cone(0.17,0.62,type.body,0,0.42,-0.42,inner,10); t.rotation.x=-0.9;
      const tip=cone(0.11,0.28,0xffffff,0,0.62,-0.62,inner,10); tip.rotation.x=-0.9;
    }else if(type.id==="rabbit"||type.id==="bear"||type.id==="panda"){
      sph(0.13,0xffffff,0,0.34,-0.32,inner);
    }else{
      const t=cyl(0.045,0.06,0.42,type.accent,0,0.5,-0.36,inner,8); t.rotation.x=0.8;
    }
  }
  g.userData={inner,armL,armR,headG,footL,footR};
  return g;
}
function buildPet(type){
  const g=new THREE.Group(); const inner=new THREE.Group(); g.add(inner);
  gfx.addContactShadow(g, 0.72, 0.85, 0.02);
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
  const col=new THREE.Mesh(new THREE.TorusGeometry(0.19,0.04,8,16), mat(0xe2604f));
  col.position.set(0,0.5,0.38); col.rotation.x=1.2; inner.add(col);
  g.userData={inner,tail};
  g.scale.setScalar(0.85);
  return g;
}
function buildBeast(){
  const g=new THREE.Group(); const inner=new THREE.Group(); g.add(inner);
  gfx.addContactShadow(g, 1.3, 1.8, 0.02);
  const dark=0x3d3a4a;
  sph(0.55,dark,0,0.72,0,inner,0.9,0.85,1.45);
  sph(0.4,dark,0,0.95,0.85,inner,0.95,0.9,1.05);
  box(0.42,0.3,0.55,0x2e2b3a,0,0.82,1.3,inner);
  sph(0.09,0x1c1a24,0,0.92,1.6,inner);
  [-1,1].forEach(s=>{
    const eye=new THREE.Mesh(new THREE.SphereGeometry(0.06,8,7), new THREE.MeshBasicMaterial({color:0xffcf4d}));
    eye.position.set(0.17*s,1.06,1.2); inner.add(eye);
    const ear=cone(0.14,0.42,dark,0.24*s,1.38,0.72,inner,8); ear.rotation.z=-0.2*s;
    const fang=cone(0.045,0.2,0xffffff,0.13*s,0.6,1.48,inner,6); fang.rotation.x=Math.PI;
    cyl(0.1,0.085,0.62,dark,0.28*s,0.31,0.45,inner,8);
    cyl(0.1,0.085,0.62,dark,0.28*s,0.31,-0.5,inner,8);
  });
  for(let i=0;i<4;i++){ const sp=cone(0.13,0.4,0x2e2b3a,0,1.22,0.45-i*0.36,inner,7); sp.rotation.x=-0.35; }
  const tail=cyl(0.06,0.1,0.9,dark,0,0.85,-0.95,inner,8); tail.rotation.x=1.0;
  g.userData={inner,tail};
  return g;
}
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

/* ============ house exterior & interior orchestration ============ */
let houseGroup=null, windowMats=[], homeLamps=[], houseFountains=[];
let inGroup=null, inFloors=[], inWindowMats=[], inCeilingLights=[], furnGroup=null, lampLights=[];
let gridOverlay=null, furnGhostGroup=null, snapGuideLine=null;

function buildHouse(){
  if(houseGroup) scene.remove(houseGroup);
  applySiteTerraforming();
  const baseY=heightAt(G.home.x, G.home.z);
  const res=houseBuilder.buildHouseExterior({
    stage: G.stage,
    x: G.home.x,
    z: G.home.z,
    ry: G.home.ry||0,
    baseY,
    hasMoat: island && island.hasMoat,
    freshWaterMat: freshWater.material
  });
  houseGroup=res.group;
  windowMats=res.windowMats;
  homeLamps=res.lamps||[];
  houseFountains=res.fountains||[];
  scene.add(houseGroup);
}

function doorWorldPos(){
  const st=STAGES[G.stage]||STAGES[0];
  const lz=st.extZOff+st.extD/2+1.6;
  return homeLocalToWorld(0, lz);
}
function homeLocalToWorld(lx,lz){
  const ry=G.home.ry||0;
  return { x:G.home.x+lx*Math.cos(ry)+lz*Math.sin(ry),
           z:G.home.z-lx*Math.sin(ry)+lz*Math.cos(ry) };
}
function interiorDims(){
  const s=STAGES[G.stage]||STAGES[0];
  return {w:s.w, d:s.d, floors:s.floors, totalH:totalInteriorHeight(G.stage)};
}

function buildInterior(){
  if(inGroup) inScene.remove(inGroup);
  const res=houseBuilder.buildHouseInterior({ stage: G.stage });
  inGroup=res.group;
  inFloors=res.floors;
  inWindowMats=res.windowMats;
  inCeilingLights=res.ceilingLights||[];
  inScene.add(inGroup);

  // Dynamically size interior shadow camera to match house/castle scale!
  const {w, d, totalH}=interiorDims();
  const halfW=Math.max(12, w*0.58+2);
  const halfH=Math.max(10, totalH*0.65+3);
  inSun.position.set(w*0.35+6, totalH+12, d*1.4+14);
  inSun.target.position.set(0, totalH*0.45, 0);
  inSun.shadow.camera.left=-halfW; inSun.shadow.camera.right=halfW;
  inSun.shadow.camera.top=halfH; inSun.shadow.camera.bottom=-halfH;
  inSun.shadow.camera.far=Math.max(100, w+totalH+55);
  inSun.shadow.camera.updateProjectionMatrix();

  // Build snap grid overlay (shown only during furniture place/move mode)
  buildGridOverlay();

  furnGroup=new THREE.Group();
  inGroup.add(furnGroup);
  rebuildFurnitureMeshes();
  refreshInControls();
}

function buildGridOverlay(){
  if(gridOverlay && gridOverlay.parent) gridOverlay.parent.remove(gridOverlay);
  gridOverlay=new THREE.Group();
  const {w, d, floors}=interiorDims();
  const atr=getAtriumConfig(G.stage);
  const step=0.5; // crisp 0.5 visual grid (snapping supports finer 0.25)
  const lineMat=new THREE.LineBasicMaterial({color:0xfff4d6, transparent:true, opacity:0.26});
  const majorMat=new THREE.LineBasicMaterial({color:0xffd27a, transparent:true, opacity:0.42});
  for(let f=0;f<floors;f++){
    const y=floorBaseY(G.stage, f)+0.032;
    const cutout=!!(atr && f>=1 && f<=atr.topFloor);
    const ptsMinor=[], ptsMajor=[];
    const xStart=Math.ceil((-w/2)/step)*step;
    for(let x=xStart; x<=w/2+0.001; x+=step){
      const arr=(Math.abs(x%1)<0.01)?ptsMajor:ptsMinor;
      if(cutout && Math.abs(x)<atr.halfW-0.02){
        arr.push(x,y,-d/2, x,y,-d/2+atr.galleryD);
      }else{
        arr.push(x,y,-d/2, x,y,d/2);
      }
    }
    const zStart=Math.ceil((-d/2)/step)*step;
    for(let z=zStart; z<=d/2+0.001; z+=step){
      const arr=(Math.abs(z%1)<0.01)?ptsMajor:ptsMinor;
      if(cutout && z>-d/2+atr.galleryD+0.02){
        arr.push(-w/2,y,z, -atr.halfW,y,z);
        arr.push(atr.halfW,y,z, w/2,y,z);
      }else{
        arr.push(-w/2,y,z, w/2,y,z);
      }
    }
    if(ptsMinor.length){
      const g1=new THREE.BufferGeometry();
      g1.setAttribute("position", new THREE.Float32BufferAttribute(ptsMinor,3));
      gridOverlay.add(new THREE.LineSegments(g1, lineMat));
    }
    if(ptsMajor.length){
      const g2=new THREE.BufferGeometry();
      g2.setAttribute("position", new THREE.Float32BufferAttribute(ptsMajor,3));
      gridOverlay.add(new THREE.LineSegments(g2, majorMat));
    }
  }
  gridOverlay.visible=false;
  inGroup.add(gridOverlay);

  // Snap alignment highlight line
  const sgGeo=new THREE.BufferGeometry();
  sgGeo.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(24),3));
  snapGuideLine=new THREE.LineSegments(sgGeo, new THREE.LineBasicMaterial({color:0xffc94d, transparent:true, opacity:0.95}));
  snapGuideLine.visible=false;
  inGroup.add(snapGuideLine);
}

function rebuildFurnitureMeshes(){
  if(!furnGroup) return;
  lampLights=[];
  while(furnGroup.children.length) furnGroup.remove(furnGroup.children[0]);
  G.furniture.forEach(f=>{
    furnGroup.add(houseBuilder.buildFurnitureMesh(f, G.stage, lampLights));
  });
}

/* ============ furniture fine grid & magnet snapping ============ */
let furnSnapOn=true;
function furnDef(type){ return FURN.find(f=>f.id===type); }
function effFurnDims(def, rot){
  const a=Math.abs(Math.sin(rot||0));
  if(a>0.5) return {w:def.d, d:def.w};
  return {w:def.w, d:def.d};
}
function clampFurniturePos(type, x, z, floor, rot){
  const {w,d}=interiorDims();
  const dim=effFurnDims(furnDef(type), rot);
  const pad=0.04;
  let cx=clamp(x, -w/2+dim.w/2+pad, w/2-dim.w/2-pad);
  let cz=clamp(z, -d/2+dim.d/2+pad, d/2-dim.d/2-0.12);
  // Prevent placing furniture floating over the open multi-story atrium cutout!
  const atr=getAtriumConfig(G.stage);
  if(atr && (floor||0)>=1 && (floor||0)<=atr.topFloor){
    const railPad=0.22;
    const holeHalfX=atr.halfW+railPad;
    const holeMinZ=-d/2+atr.galleryD-railPad;
    const overlapsX=Math.abs(cx) < holeHalfX + dim.w/2;
    const overlapsZ=(cz + dim.d/2) > holeMinZ;
    if(overlapsX && overlapsZ){
      const leftSafe = -holeHalfX - dim.w/2;
      const rightSafe = holeHalfX + dim.w/2;
      const backSafe = holeMinZ - dim.d/2;
      const cands=[];
      if(leftSafe >= -w/2+dim.w/2+pad) cands.push({x:leftSafe, z:cz, dist:Math.abs(cx-leftSafe)});
      if(rightSafe <= w/2-dim.w/2-pad) cands.push({x:rightSafe, z:cz, dist:Math.abs(cx-rightSafe)});
      if(backSafe >= -d/2+dim.d/2+pad) cands.push({x:cx, z:backSafe, dist:Math.abs(cz-backSafe)});
      if(cands.length){
        cands.sort((a,b)=>a.dist-b.dist);
        cx=cands[0].x; cz=cands[0].z;
      }
    }
  }
  return { x:cx, z:cz };
}
function snapFurniturePos(type, rawX, rawZ, floor, rot, excludeFid){
  const def=furnDef(type);
  const dim=effFurnDims(def, rot);
  const {w,d}=interiorDims();
  const base=clampFurniturePos(type, rawX, rawZ, floor, rot);
  let x=base.x, z=base.z;
  let snappedX=false, snappedZ=false;
  const guides=[];

  if(!furnSnapOn){
    return {x, z, snappedX:false, snappedZ:false, guides};
  }

  const wallTol=0.45, pad=0.04;
  const minX=-w/2+dim.w/2+pad, maxX=w/2-dim.w/2-pad;
  const minZ=-d/2+dim.d/2+pad, maxZ=d/2-dim.d/2-0.12;

  // 1. Magnet snap against neighboring furniture on the same floor (side-by-side & flush alignment!)
  const adjTol=0.58;
  const alignTol=0.45;
  let bestDx=adjTol, bestX=null, bestXGuide=null, bestAlignZDist=alignTol, bestAlignZ=null, bestZFromXGuide=null;
  let bestDz=adjTol, bestZ=null, bestZGuide=null, bestAlignXDist=alignTol, bestAlignX=null, bestXFromZGuide=null;

  G.furniture.forEach(o=>{
    if(o.id===excludeFid || (o.floor||0)!==floor) return;
    const od=effFurnDims(furnDef(o.type), o.rot||0);

    // Horizontal side-by-side contact (e.g., two beds flush next to each other!)
    if(Math.abs(z-o.z) < (dim.d+od.d)*0.5 + 0.85){
      const leftPos=o.x - (od.w+dim.w)*0.5;
      const rightPos=o.x + (od.w+dim.w)*0.5;
      [leftPos, rightPos].forEach((candX, idxSide)=>{
        const dist=Math.abs(x-candX);
        if(dist<bestDx && candX>=minX-0.01 && candX<=maxX+0.01){
          bestDx=dist; bestX=candX;
          const seamX=idxSide===0 ? (o.x-od.w*0.5) : (o.x+od.w*0.5);
          bestXGuide={x1:seamX, z1:Math.min(z-dim.d/2, o.z-od.d/2)-0.25, x2:seamX, z2:Math.max(z+dim.d/2, o.z+od.d/2)+0.25};
          // Also check flush Z alignment (back edge, center, front edge)
          const zCands=[
            {val:o.z - od.d/2 + dim.d/2, lineZ:o.z - od.d/2},
            {val:o.z,                    lineZ:o.z},
            {val:o.z + od.d/2 - dim.d/2, lineZ:o.z + od.d/2},
          ];
          zCands.forEach(zc=>{
            const dz=Math.abs(z-zc.val);
            if(dz<bestAlignZDist && zc.val>=minZ-0.01 && zc.val<=maxZ+0.01){
              bestAlignZDist=dz; bestAlignZ=zc.val;
              bestZFromXGuide={x1:Math.min(candX-dim.w/2,o.x-od.w/2)-0.2, z1:zc.lineZ, x2:Math.max(candX+dim.w/2,o.x+od.w/2)+0.2, z2:zc.lineZ};
            }
          });
        }
      });
    }

    // Front-to-back contact
    if(Math.abs(x-o.x) < (dim.w+od.w)*0.5 + 0.85){
      const backPos=o.z - (od.d+dim.d)*0.5;
      const frontPos=o.z + (od.d+dim.d)*0.5;
      [backPos, frontPos].forEach((candZ, idxSide)=>{
        const dist=Math.abs(z-candZ);
        if(dist<bestDz && candZ>=minZ-0.01 && candZ<=maxZ+0.01){
          bestDz=dist; bestZ=candZ;
          const seamZ=idxSide===0 ? (o.z-od.d/2) : (o.z+od.d/2);
          bestZGuide={x1:Math.min(x-dim.w/2, o.x-od.w/2)-0.25, z1:seamZ, x2:Math.max(x+dim.w/2, o.x+od.w/2)+0.25, z2:seamZ};
          const xCands=[
            {val:o.x - od.w/2 + dim.w/2, lineX:o.x - od.w/2},
            {val:o.x,                    lineX:o.x},
            {val:o.x + od.w/2 - dim.w/2, lineX:o.x + od.w/2},
          ];
          xCands.forEach(xc=>{
            const dx=Math.abs(x-xc.val);
            if(dx<bestAlignXDist && xc.val>=minX-0.01 && xc.val<=maxX+0.01){
              bestAlignXDist=dx; bestAlignX=xc.val;
              bestXFromZGuide={x1:xc.lineX, z1:Math.min(candZ-dim.d/2,o.z-od.d/2)-0.2, x2:xc.lineX, z2:Math.max(candZ+dim.d/2,o.z+od.d/2)+0.2};
            }
          });
        }
      });
    }
  });

  if(bestX!==null){
    x=bestX; snappedX=true;
    if(bestXGuide) guides.push(bestXGuide);
    if(bestAlignZ!==null){
      z=bestAlignZ; snappedZ=true;
      if(bestZFromXGuide) guides.push(bestZFromXGuide);
    }
  }
  if(!snappedZ && bestZ!==null){
    z=bestZ; snappedZ=true;
    if(bestZGuide) guides.push(bestZGuide);
    if(!snappedX && bestAlignX!==null){
      x=bestAlignX; snappedX=true;
      if(bestXFromZGuide) guides.push(bestXFromZGuide);
    }
  }

  // 2. Partition wall magnet (for back half of interior where partition walls sit)
  const partEndZ=-d/2+d*0.54+0.12;
  if(!snappedX && z-dim.d/2 < partEndZ){
    const parts=getRoomPartitions(G.stage, floor);
    parts.forEach(px=>{
      const halfWall=0.18;
      const leftWall=px-halfWall-dim.w/2-0.02;
      const rightWall=px+halfWall+dim.w/2+0.02;
      if(Math.abs(x-px) < halfWall+dim.w/2+0.35){
        if(x<px && leftWall>=minX){ x=leftWall; snappedX=true; }
        else if(x>=px && rightWall<=maxX){ x=rightWall; snappedX=true; }
      }
    });
  }

  // 3. Outer wall magnet
  if(!snappedX){
    if(Math.abs(x-minX)<wallTol){ x=minX; snappedX=true; }
    else if(Math.abs(x-maxX)<wallTol){ x=maxX; snappedX=true; }
  }
  if(!snappedZ){
    if(Math.abs(z-minZ)<wallTol){ z=minZ; snappedZ=true; }
    else if(Math.abs(z-maxZ)<wallTol){ z=maxZ; snappedZ=true; }
  }

  // 4. Fine grid snap (0.25) on any axis not already magnet-snapped
  if(!snappedX) x=Math.round(x/FURN_GRID)*FURN_GRID;
  if(!snappedZ) z=Math.round(z/FURN_GRID)*FURN_GRID;

  const finalC=clampFurniturePos(type, x, z, floor, rot);
  return { x:finalC.x, z:finalC.z, snappedX, snappedZ, guides };
}

function updateFurniturePreview(type, rawX, rawZ, floor, rot, excludeFid){
  if(!inGroup || !type){ hideFurniturePreview(); return; }
  const sn=snapFurniturePos(type, rawX, rawZ, floor, rot, excludeFid);
  const dim=effFurnDims(furnDef(type), rot);
  if(!furnGhostGroup){
    furnGhostGroup=new THREE.Group();
    const boxM=new THREE.Mesh(new THREE.BoxGeometry(1,0.9,1),
      new THREE.MeshBasicMaterial({color:0xffb35c, transparent:true, opacity:0.35, depthWrite:false}));
    boxM.position.y=0.45;
    const edgeM=new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1,0.9,1)),
      new THREE.LineBasicMaterial({color:0xffd875}));
    edgeM.position.y=0.45;
    furnGhostGroup.add(boxM); furnGhostGroup.add(edgeM);
    furnGhostGroup.userData={boxM, edgeM};
  }
  if(furnGhostGroup.parent!==inGroup) inGroup.add(furnGhostGroup);
  furnGhostGroup.scale.set(dim.w, 1, dim.d);
  furnGhostGroup.position.set(sn.x, floorBaseY(G.stage, floor)+0.02, sn.z);
  furnGhostGroup.visible=true;

  if(snapGuideLine){
    if(sn.guides.length){
      const arr=snapGuideLine.geometry.attributes.position.array;
      const gy=floorBaseY(G.stage, floor)+0.05;
      let idx=0;
      for(let i=0;i<Math.min(2,sn.guides.length);i++){
        const gd=sn.guides[i];
        arr[idx++]=gd.x1; arr[idx++]=gy; arr[idx++]=gd.z1;
        arr[idx++]=gd.x2; arr[idx++]=gy; arr[idx++]=gd.z2;
      }
      while(idx<24) arr[idx++]=0;
      snapGuideLine.geometry.attributes.position.needsUpdate=true;
      snapGuideLine.visible=true;
    }else{
      snapGuideLine.visible=false;
    }
  }
}
function hideFurniturePreview(){
  if(furnGhostGroup) furnGhostGroup.visible=false;
  if(snapGuideLine) snapGuideLine.visible=false;
}

/* ============ residents & 3-floor life simulation ============ */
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
  const dp=doorWorldPos();
  const p={type,mesh,indoors:false,floor:0,
    x:dp.x+rand(-2,2), z:dp.z+rand(1,4), ry:0,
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
function indoorDoor(){
  const {w,d}=interiorDims();
  const atr=getAtriumConfig(G.stage);
  const dx=atr?(-w/2+2.1):(-w/2+1.05);
  return {x:dx, z:-d/2+1.05, floor:0};
}
function appendSameFloorWalk(q, fromX, toX, toZ, floor){
  const {d}=interiorDims();
  const atr=getAtriumConfig(G.stage);
  if(atr && floor>=1 && floor<=atr.topFloor){
    // Cross multi-story atrium via the back gallery balcony so residents never walk on air!
    const needCross = (fromX < -atr.halfW+0.5 && toX > -atr.halfW+0.5) ||
                      (fromX > atr.halfW-0.5 && toX < atr.halfW-0.5) ||
                      (Math.abs(fromX) < atr.halfW && Math.abs(toX) >= atr.halfW);
    const galZ = -d/2 + atr.galleryD*0.55;
    if(needCross){
      q.push({zone:"in", x:fromX, z:galZ, floor});
      q.push({zone:"in", x:toX, z:galZ, floor});
      return;
    }
  }
  if(Math.abs(fromX-toX)>3.2){
    q.push({zone:"in", x:toX, z:Math.max(toZ, d*0.24), floor});
  }
}
function appendFloorSteps(q, fromFloor, toFloor, curX){
  let f=fromFloor;
  let xNow=curX;
  while(f!==toFloor){
    const nextF=f<toFloor?f+1:f-1;
    const pts=getStairPoints(G.stage, f, nextF);
    const startPt=f<nextF?pts.low:pts.high;
    const endPt=f<nextF?pts.high:pts.low;
    appendSameFloorWalk(q, xNow, startPt.x, startPt.z, f);
    q.push({zone:"in", x:startPt.x, z:startPt.z, floor:f});
    q.push({zone:"in", x:endPt.x, z:endPt.z, floor:nextF, stair:true, fromFloor:f});
    xNow=endPt.x;
    f=nextF;
  }
  return xNow;
}
function pathIndoors(r, tx, tz, tfloor){
  const q=[];
  const maxFl=STAGES[G.stage].floors-1;
  const targetF=clamp(tfloor||0, 0, maxFl);
  let startX=r.indoors?r.x:indoorDoor().x;
  if(!r.indoors){
    const door=doorWorldPos();
    q.push({zone:"out",x:door.x,z:door.z});
    q.push({zone:"in",...indoorDoor(), teleport:true});
  }
  const curFloor=r.indoors?clamp(r.floor||0,0,maxFl):0;
  if(targetF!==curFloor) startX=appendFloorSteps(q, curFloor, targetF, startX);
  appendSameFloorWalk(q, startX, tx, tz, targetF);
  q.push({zone:"in",x:tx,z:tz,floor:targetF});
  return q;
}
function pathOutdoors(r, tx, tz){
  const q=[];
  if(r.indoors){
    const curFloor=r.floor||0;
    let xNow=r.x;
    if(curFloor!==0) xNow=appendFloorSteps(q, curFloor, 0, xNow);
    const idoor=indoorDoor();
    appendSameFloorWalk(q, xNow, idoor.x, idoor.z, 0);
    q.push({zone:"in",...idoor});
    const door=doorWorldPos();
    q.push({zone:"out",x:door.x,z:door.z,teleport:true});
  }
  q.push({zone:"out",x:tx,z:tz});
  return q;
}
function startActivity(r, act){
  r.act=act; r.mode="move"; r.pose="stand"; r.poseY=0; r.claim=null;
  const {w,d}=interiorDims();
  if(act==="work"){
    const st=STAGES[G.stage];
    let spots;
    if(G.stage>=8){
      // Castle work spots: rose gardens, fountain plaza, long approach, gatehouse!
      spots=[[-7.6,4.0],[7.6,4.0],[-7.6,9.5],[7.6,9.5],[-2.6,7.6],[2.6,7.6],[0,14.5],[-3.5,1.5],[3.5,1.5]];
    }else if(G.stage>=6){
      // Mansion work spots: courtyard fountain, flower hedges, avenue
      spots=[[-3.5,3.5],[3.5,3.5],[-5.5,6.0],[5.5,6.0],[0,9.5],[rand(-4,4),rand(2,8)]];
    }else{
      spots=[[st.extW/2+1.9,st.extZOff+0.4],[-st.extW/2-1.7,st.extZOff-0.4],
        [-2.4,st.extZOff+st.extD/2+1.8],[2.6,st.extZOff+st.extD/2+1.8],
        [rand(-st.siteR*0.6,st.siteR*0.6), rand(1.5,st.gateZ-0.8)]];
    }
    const s=pick(spots);
    const wp=homeLocalToWorld(s[0]+rand(-0.5,0.5), s[1]+rand(-0.5,0.5));
    if(heightAt(wp.x,wp.z)<0.3||waterTypeAt(wp.x,wp.z)!==0){ const dp=doorWorldPos(); wp.x=dp.x+rand(-2,2); wp.z=dp.z+rand(0.5,2.5); }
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
      const off=rotateOff(1.02*side,0,table.rot||0);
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
  }else{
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
      else if(want!==r.act && r.mode==="move" && r.actTimer>24) startActivity(r,want);
    }
    r.actTimer+=dt;
    if(r.mode==="move"){
      const target=r.queue[0];
      if(!target){ arriveActivity(r); }
      else{
        if(target.teleport){
          r.indoors=target.zone==="in";
          r.x=target.x; r.z=target.z; r.floor=target.floor||0;
          r.stairY=undefined;
          r.queue.shift();
        }else{
          const dx=target.x-r.x, dz=target.z-r.z;
          const dist=Math.hypot(dx,dz);
          const speed=G.stage>=7?3.1:2.45;
          if(dist<0.16){
            if(target.floor!==undefined) r.floor=target.floor;
            r.stairY=undefined;
            r.queue.shift();
            if(!r.queue.length) arriveActivity(r);
          }else{
            r.x+=dx/dist*speed*dt; r.z+=dz/dist*speed*dt;
            const targetRy=Math.atan2(dx,dz);
            r.ry=lerpAngle(r.ry,targetRy,Math.min(1,dt*10));
            r.walkPhase=(r.walkPhase||0)+dt*9;
            if(target.stair && target.fromFloor!==undefined && target.floor!==undefined){
              const y0=floorBaseY(G.stage, target.fromFloor);
              const y1=floorBaseY(G.stage, target.floor);
              r.stairY=lerp(y0, y1, clamp(1-dist/3.8, 0, 1));
            }
          }
        }
      }
    }else if(r.mode==="act"){
      if(r.act==="work"){
        r.workTimer+=dt;
        if(r.workTimer>6){
          r.workTimer=0; gainWork(r);
          startActivity(r,"work");
        }
      }
    }else if(r.mode==="idle"){
      if(G.mode==="play") startActivity(r,desiredActivity(r));
    }
    const walking=r.mode==="move";
    let baseY;
    if(r.indoors){
      baseY=(r.stairY!==undefined && walking)?r.stairY:floorBaseY(G.stage, r.floor||0);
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
  const st=STAGES[G.stage];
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
        p.tx=clamp(p.x+rand(-3.2,3.2),-w/2+0.7,w/2-0.7);
        p.tz=clamp(p.z+rand(-2.0,2.0),-d/2+0.6,d/2-0.6);
        if(night){ p.tx=p.x; p.tz=p.z; }
      }else{
        const roam=Math.max(6.5, st.siteR*0.75);
        const wp=homeLocalToWorld(rand(-roam,roam), rand(-2, st.gateZ-1));
        if(heightAt(wp.x,wp.z)>0.3&&waterTypeAt(wp.x,wp.z)===0){ p.tx=wp.x; p.tz=wp.z; }
      }
    }
    const dx=p.tx-p.x, dz=p.tz-p.z, dist=Math.hypot(dx,dz);
    p.moving=dist>0.15;
    if(p.moving){
      const sp=p.indoors?1.6:2.6;
      p.x+=dx/dist*sp*dt; p.z+=dz/dist*sp*dt;
      p.ry=lerpAngle(p.ry,Math.atan2(dx,dz),Math.min(1,dt*8));
      p.walkPhase=(p.walkPhase||0)+dt*13;
    }
    const baseY=p.indoors?floorBaseY(G.stage,p.floor||0):heightAt(p.x,p.z);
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

/* beast (never enters moats, rivers, lakes, sea, or walled/fenced grounds!) */
let beast=null;
function beastSafeOuterRadius(){
  const siteR=STAGES[G.stage].siteR;
  if(island && island.hasMoat) return siteR+4.2; // stay strictly outside moat + bank
  if(G.stage>=2) return siteR+1.3;               // stay outside fences / block walls / stone walls
  return 0;                                      // tent & cabin have no enclosure yet
}
function beastCellBlocked(x,z,ignoreEnclosure){
  if(heightAt(x,z)<0.32) return true;
  if(waterTypeAt(x,z)!==0) return true;
  // Also check 0.75-unit margin around water so beast never dips toes into moat/river
  if(waterTypeAt(x+0.75,z)!==0 || waterTypeAt(x-0.75,z)!==0 ||
     waterTypeAt(x,z+0.75)!==0 || waterTypeAt(x,z-0.75)!==0) return true;
  if(!ignoreEnclosure && G.home){
    const minR=beastSafeOuterRadius();
    if(minR>0 && Math.hypot(x-G.home.x, z-G.home.z)<minR) return true;
  }
  return false;
}
function pickBeastLandTarget(minR, maxR){
  for(let tries=0; tries<28; tries++){
    const a=rand(0,Math.PI*2), rr=rand(minR, maxR);
    const x=G.home.x+Math.cos(a)*rr, z=G.home.z+Math.sin(a)*rr;
    if(!beastCellBlocked(x,z,false)) return {x,z};
  }
  return null;
}
function updateBeast(dt){
  const h=hourNow();
  const nightTime=h>=21.2||h<5.4;
  const siteR=STAGES[G.stage].siteR;
  const outerMin=Math.max(siteR+5.4, beastSafeOuterRadius()+1.5);
  if(nightTime && !beast && G.mode==="play" && G.residents.length){
    const spots=island.treeSpots.filter(s=>
      Math.hypot(s.x-G.home.x,s.z-G.home.z)>outerMin+2 && !beastCellBlocked(s.x,s.z,false));
    const s=spots.length?pick(spots):pickBeastLandTarget(outerMin+2, outerMin+12);
    if(s){
      beast={mesh:buildBeast(),x:s.x,z:s.z,ry:0,state:"prowl",timer:0,phase:rand(0,6)};
      scene.add(beast.mesh);
      if(G.view==="out") toast("森から猛獣がやってきた…");
      growl();
    }
  }
  if(!beast) return;
  if(!nightTime) beast.state="flee";
  // If stage grew or moat appeared under beast, push it safely outside
  if(beastCellBlocked(beast.x, beast.z, false)){
    const safe=pickBeastLandTarget(outerMin+1, outerMin+10);
    if(safe){ beast.x=safe.x; beast.z=safe.z; }
    else { scene.remove(beast.mesh); beast=null; return; }
  }
  // Only chase outdoor residents who are reachable outside the moat/enclosure
  const prey=G.residents.find(r=>!r.indoors && r.act!=="down" && !beastCellBlocked(r.x, r.z, G.stage<2));
  let tx,tz,sp=2.0;
  if(beast.state==="flee"){
    const a=Math.atan2(beast.z-G.home.z,beast.x-G.home.x);
    tx=G.home.x+Math.cos(a)*(outerMin+18); tz=G.home.z+Math.sin(a)*(outerMin+18); sp=4.2;
    if(Math.hypot(beast.x-G.home.x,beast.z-G.home.z)>outerMin+14){
      scene.remove(beast.mesh); beast=null; return;
    }
  }else if(prey && h>=21){
    tx=prey.x; tz=prey.z; sp=3.1;
    if(Math.hypot(beast.x-prey.x,beast.z-prey.z)<0.95){
      prey.indoors=true; prey.floor=0; prey.stairY=undefined;
      prey.x=rand(-1.5,1.5); prey.z=0;
      prey.downDay=G.day+(h<6?0:1); prey.downUntil=6*60;
      prey.act=null; prey.queue=[]; prey.mode="idle"; prey.claim=null;
      toast(prey.type.name+"が猛獣にやられた！おうちで休んでいます");
      chime([392,330,262]);
      beast.state="flee";
    }
  }else{
    beast.timer-=dt;
    if(beast.timer<=0 || beast.tx===undefined || beastCellBlocked(beast.tx,beast.tz,false)){
      beast.timer=rand(3.5,6.5);
      const pt=pickBeastLandTarget(outerMin, outerMin+9);
      if(pt){ beast.tx=pt.x; beast.tz=pt.z; }
    }
    tx=beast.tx!==undefined?beast.tx:beast.x;
    tz=beast.tz!==undefined?beast.tz:beast.z;
    sp=1.9;
  }
  const dx=tx-beast.x, dz=tz-beast.z, dist=Math.hypot(dx,dz);
  if(dist>0.2){
    const step=sp*dt;
    const baseAng=Math.atan2(dx,dz);
    // Try direct step, then steer around moat/water/walls if blocked
    const angles=[0, 0.75, -0.75, 1.45, -1.45];
    let moved=false;
    for(let i=0;i<angles.length;i++){
      const ang=baseAng+angles[i];
      const nx=beast.x+Math.sin(ang)*step;
      const nz=beast.z+Math.cos(ang)*step;
      const blocked=beast.state==="flee"
        ? (waterTypeAt(nx,nz)!==0 || heightAt(nx,nz)<0.25)
        : beastCellBlocked(nx,nz,false);
      if(!blocked){
        beast.x=nx; beast.z=nz;
        beast.ry=lerpAngle(beast.ry, ang, Math.min(1,dt*5));
        beast.walkPhase=(beast.walkPhase||0)+dt*8;
        moved=true;
        break;
      }
    }
    if(!moved){
      if(beast.state==="flee"){ scene.remove(beast.mesh); beast=null; return; }
      beast.timer=0; // pick a new clear target next frame
    }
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
  const span=STAGES[G.stage].extW*0.45+1.5;
  for(let i=0;i<20;i++){
    const m=new THREE.Mesh(new THREE.OctahedronGeometry(0.16),
      new THREE.MeshBasicMaterial({color:[0xf28bb4,0xf5c542,0x8fce6e][i%3],transparent:true,opacity:0.95}));
    const a=rand(0,6.28);
    m.position.set(G.home.x+Math.cos(a)*rand(1,span),heightAt(G.home.x,G.home.z)+rand(1.5,5.5),G.home.z+Math.sin(a)*rand(1,span));
    scene.add(m);
    particles.push({m,life:rand(1.2,2.2),vy:1.3,scene});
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

/* ============ camera (with interior scroll/pan & floor focus) ============ */
function fitIslandDist(){
  const aspect=innerWidth/innerHeight;
  if(aspect>=1) return 102;
  const t=Math.tan(camera.fov*Math.PI/360);
  return clamp(46/(t*aspect),125,275);
}
const cam={
  theta:0.7, phi:(innerWidth<innerHeight?0.98:0.92), dist:fitIslandDist(), tx:0, ty:3, tz:0,
  inTheta:0, inPhi:1.15, inDist:18, inPanX:0, inPanY:1.5, inDragMode:"pan", inFocusFloor:"all"
};
addEventListener("resize",()=>{ if(G.mode==="place"&&!camAnim) cam.dist=fitIslandDist(); });
let camAnim=null;
function animateCam(to,dur){
  camAnim={
    from:{theta:cam.theta,phi:cam.phi,dist:cam.dist,tx:cam.tx,ty:cam.ty,tz:cam.tz,
          inTheta:cam.inTheta,inPhi:cam.inPhi,inDist:cam.inDist,inPanX:cam.inPanX,inPanY:cam.inPanY},
    to, t:0, dur:dur||1.1
  };
}
function focusInteriorFloor(mode){
  cam.inFocusFloor=mode;
  const {w, totalH}=interiorDims();
  const tanHalf=Math.tan(camera.fov*Math.PI/360);
  if(mode==="all"){
    const fitW=(w*0.54+2.5)/(tanHalf*camera.aspect);
    const fitH=(totalH*0.65+3.2)/tanHalf;
    const dist=clamp(Math.max(fitW, fitH, 13), 12, 108);
    animateCam({inPanX:0, inPanY:totalH*0.48, inDist:dist, inTheta:0, inPhi:1.43}, 0.55);
  }else{
    const f=Number(mode)||0;
    const fh=floorHeightAt(G.stage, f);
    const fy=floorBaseY(G.stage, f) + fh*0.48;
    const roomZoom=clamp(Math.max(fh*2.8, Math.min(w*0.55, 26)), 11, 28);
    animateCam({inPanY:fy, inDist:roomZoom, inPhi:1.38}, 0.45);
  }
  refreshInControls();
}
function updateCamera(dt){
  if(camAnim){
    camAnim.t+=dt/camAnim.dur;
    const k=smooth(0,1,clamp(camAnim.t,0,1));
    ["theta","phi","dist","tx","ty","tz","inTheta","inPhi","inDist","inPanX","inPanY"].forEach(key=>{
      if(camAnim.to[key]!==undefined) cam[key]=lerp(camAnim.from[key],camAnim.to[key],k);
    });
    if(camAnim.t>=1) camAnim=null;
  }
  if(G.view==="in"){
    const {w, totalH}=interiorDims();
    cam.inPanX=clamp(cam.inPanX, -w*0.52, w*0.52);
    cam.inPanY=clamp(cam.inPanY, 0.8, Math.max(2.5, totalH+1.2));
    const th=cam.inTheta, ph=cam.inPhi, dist=cam.inDist;
    camera.position.set(
      cam.inPanX + Math.sin(ph)*Math.sin(th)*dist,
      cam.inPanY + Math.cos(ph)*dist,
      Math.sin(ph)*Math.cos(th)*dist);
    camera.lookAt(cam.inPanX, cam.inPanY, 0);
  }else{
    const th=cam.theta, ph=cam.phi, dist=cam.dist;
    scene.fog.near=clamp(dist*1.35,107,320);
    scene.fog.far=clamp(dist*3.1,295,680);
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

/* ============ tent placement (accounts for future castle expansion!) ============ */
let ghost=null, ghostPos=null, ghostValid=false, ghostProblem=null;
// Once the player clicks/taps a valid spot, the ghost is locked there.
// Without this, mouse hover keeps dragging the ghost along, so moving
// the mouse down to the confirm button crosses sea/invalid ground and
// disables the button before it can be clicked (touch has no hover,
// which is why this only broke mouse placement).
let ghostLocked=false;
let lastPlaceToolbarKey="";
function makeGhost(){
  if(ghost) scene.remove(ghost);
  ghost=new THREE.Group();
  const shape=new THREE.Shape();
  shape.moveTo(-1.7,0); shape.lineTo(1.7,0); shape.lineTo(0,2.1); shape.closePath();
  const geo=new THREE.ExtrudeGeometry(shape,{depth:2.6,bevelEnabled:false});
  geo.translate(0,0,-1.3);
  const tm=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({
    color:0xf2a65a,transparent:true,opacity:0.78,emissive:0xf2a65a,emissiveIntensity:0.25}));
  ghost.add(tm);
  // Inner tent footprint ring
  const ring=new THREE.Mesh(new THREE.RingGeometry(2.7,3.1,36),
    new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0.9,side:THREE.DoubleSide,depthWrite:false}));
  ring.rotation.x=-Math.PI/2; ring.position.y=0.1; ghost.add(ring);
  // Outer future castle guide ring (shows players how wide the castle grounds will grow!)
  const maxR=STAGES[STAGES.length-1].siteR;
  const castleRing=new THREE.Mesh(new THREE.RingGeometry(maxR-0.45, maxR, 56),
    new THREE.MeshBasicMaterial({color:0xfff6d4,transparent:true,opacity:0.35,side:THREE.DoubleSide,depthWrite:false}));
  castleRing.rotation.x=-Math.PI/2; castleRing.position.y=0.18; ghost.add(castleRing);
  ghost.userData={tm,ring,castleRing};
  ghost.visible=false;
  scene.add(ghost);
}

const MAP_HALF=(GRID-1)/2*CELL;
const EDGE_MARGIN=22.5; // Room for full castle grounds (siteR=22)
const STEEP_SLOPE=0.72;
function waterProblemAt(x,z){
  const wt=waterTypeAt(x,z);
  if(wt===1) return "海の上には置けないよ";
  if(wt===2) return "川の上には置けないよ";
  if(wt===3) return "湖の上には置けないよ";
  return null;
}
function tentPlacementProblem(x,z){
  const centreWater=waterProblemAt(x,z);
  if(centreWater) return centreWater;
  const h=heightAt(x,z);
  if(h<=0.12) return "水の上には置けないよ";
  if(h>8.8) return "山のてっぺんは狭すぎるよ。もう少し低い場所をえらんでね";
  if(Math.max(Math.abs(x),Math.abs(z))>MAP_HALF-EDGE_MARGIN)
    return "マップの端に近すぎるよ。将来お城まで広がる場所を空けてね";
  const pts=[[1.8,0],[-1.8,0],[0,1.8],[0,-1.8],[1.3,1.3],[1.3,-1.3],[-1.3,1.3],[-1.3,-1.3]];
  for(const [dx,dz] of pts){
    const p=waterProblemAt(x+dx,z+dz);
    if(p) return p;
  }
  if(slopeAt(x,z)>=STEEP_SLOPE) return "急な斜面には置けないよ";
  return null;
}
function updateGhost(x,z){
  ghostPos={x,z};
  ghostProblem=tentPlacementProblem(x,z);
  ghostValid=!ghostProblem;
  ghost.visible=true;
  ghost.position.set(x,heightAt(x,z)+0.05,z);
  ghost.rotation.y=Math.atan2(-x,-z)+Math.PI;
  const c=ghostValid?0x8fce6e:0xe2604f;
  ghost.userData.ring.material.color.setHex(c);
  ghost.userData.castleRing.material.color.setHex(ghostValid?0xfff3c4:0xe2604f);
  ghost.userData.tm.material.emissive.setHex(ghostValid?0xf2a65a:0xe2604f);
  // Hover fires this on every pointermove; rebuilding the toolbar DOM
  // each time is wasteful and can replace the confirm button under the
  // cursor. Only refresh when the toolbar-visible state changes.
  const key=G.mode+"|"+ghostValid+"|"+ghostProblem+"|"+ghostLocked;
  if(key!==lastPlaceToolbarKey){ lastPlaceToolbarKey=key; refreshToolbar(); }
}

/* ============ pointer handling (pan/scroll + orbit + pinch + furniture preview) ============ */
const pointers=new Map();
let downTime=0, pinchDist=0, lastPX=0, lastPY=0, dragButton=0;
let downX=0, downY=0, downType="touch", dragStarted=false, tapCancelled=false;
// Tap/click is judged by displacement from the press point, not by the
// accumulated path length: a real mouse click jitters a few px back and
// forth, which used to exceed the old path-length budget and get treated
// as a camera drag instead of a click.
const tapSlop=()=>downType==="mouse"?12:10;
canvas.addEventListener("contextmenu",e=>e.preventDefault());
canvas.addEventListener("pointerdown",e=>{
  try{ canvas.setPointerCapture(e.pointerId); }catch(_){ /* inactive pointer */ }
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pointers.size===1){
    // Event timestamps, not handler time: a slow frame between down/up
    // handler runs must not turn a quick tap into a "long press".
    downTime=e.timeStamp; lastPX=downX=e.clientX; lastPY=downY=e.clientY;
    dragButton=e.button||0; downType=e.pointerType||"touch";
    dragStarted=false; tapCancelled=dragButton!==0;
  }
  if(pointers.size===2){
    const pts=[...pointers.values()];
    pinchDist=Math.hypot(pts[0].x-pts[1].x,pts[0].y-pts[1].y);
    tapCancelled=true;
  }
});
canvas.addEventListener("pointermove",e=>{
  if(!pointers.has(e.pointerId)){
    if(e.pointerType==="mouse"){
      if(G.mode==="place" && island && !ghostLocked){
        const hit=raycastAt(e.clientX,e.clientY,[island.terrain,island.sea].filter(Boolean));
        if(hit) updateGhost(hit.point.x,hit.point.z);
      }else if(G.view==="in" && (placingFurn||movingFid)){
        const hit=raycastAt(e.clientX,e.clientY,inFloors);
        if(hit){
          const fObj=movingFid?G.furniture.find(o=>o.id===movingFid):null;
          const type=placingFurn||(fObj&&fObj.type);
          const rot=fObj?(fObj.rot||0):0;
          updateFurniturePreview(type, hit.point.x, hit.point.z, hit.object.userData.floor, rot, movingFid);
        }else{
          hideFurniturePreview();
        }
      }
    }
    return;
  }
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pointers.size===2){
    const pts=[...pointers.values()];
    const d=Math.hypot(pts[0].x-pts[1].x,pts[0].y-pts[1].y);
    if(pinchDist>0){
      const ratio=pinchDist/d;
      if(G.view==="in") cam.inDist=clamp(cam.inDist*ratio, 6, 112);
      else cam.dist=clamp(cam.dist*ratio, 10, 300);
    }
    pinchDist=d;
    return;
  }
  const dx=e.clientX-lastPX, dy=e.clientY-lastPY;
  lastPX=e.clientX; lastPY=e.clientY;
  if(Math.hypot(e.clientX-downX,e.clientY-downY)>tapSlop()) dragStarted=true;
  if(dragStarted){
    camAnim=null;
    if(G.view==="in"){
      const doOrbit = (cam.inDragMode==="orbit") || dragButton===2;
      if(doOrbit){
        cam.inTheta=clamp(cam.inTheta-dx*0.005, -0.88, 0.88);
        cam.inPhi=clamp(cam.inPhi-dy*0.004, 0.58, 1.44);
      }else{
        // Natural dollhouse scroll (pan left/right across wide castle & up/down across 3 floors!)
        const panScale=cam.inDist*0.0018;
        cam.inPanX-=dx*panScale;
        cam.inPanY+=dy*panScale;
      }
    }else{
      cam.theta-=dx*0.006;
      cam.phi=clamp(cam.phi-dy*0.005, 0.26, 1.38);
    }
  }
});
canvas.addEventListener("pointerup",e=>{
  // A mouse click counts however long the button was held; only touch
  // keeps a duration limit so long-press stays distinct from tap.
  const maxMs=downType==="mouse"?Infinity:600;
  const wasTap=pointers.size===1 && !tapCancelled && !dragStarted &&
    Math.hypot(e.clientX-downX,e.clientY-downY)<=tapSlop() &&
    e.timeStamp-downTime<maxMs;
  pointers.delete(e.pointerId);
  if(wasTap) handleTap(e.clientX,e.clientY);
});
canvas.addEventListener("pointercancel",e=>pointers.delete(e.pointerId));
canvas.addEventListener("wheel",e=>{
  e.preventDefault();
  const f=e.deltaY>0?1.1:0.9;
  if(G.view==="in") cam.inDist=clamp(cam.inDist*f, 6, 112);
  else cam.dist=clamp(cam.dist*f, 10, 300);
},{passive:false});

let placingFurn=null;
let selectedFid=null;
let movingFid=null;
function syncGridOverlay(){
  const show=G.view==="in" && !!(placingFurn||movingFid);
  if(gridOverlay) gridOverlay.visible=show;
  if(!show) hideFurniturePreview();
  refreshInControls();
}
function handleTap(cx,cy){
  initAudio();
  if(G.mode==="place"){
    const hit=raycastAt(cx,cy,[island.terrain,island.sea].filter(Boolean));
    if(hit){
      // Click/tap fixes the candidate spot; hover no longer moves it.
      ghostLocked=!tentPlacementProblem(hit.point.x,hit.point.z);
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
function toastPoints(){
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
function refreshInControls(){
  const boxEl=$("inControls");
  if(!boxEl) return;
  if(G.mode!=="play" || G.view!=="in"){
    boxEl.classList.add("hidden");
    boxEl.innerHTML="";
    return;
  }
  boxEl.classList.remove("hidden");
  boxEl.innerHTML="";
  const floors=STAGES[G.stage].floors;
  if(floors>=2){
    const grp=document.createElement("div"); grp.className="inGroup";
    const modes=[{id:"all",label:"全体"}];
    for(let f=0;f<floors;f++) modes.push({id:String(f),label:(f+1)+"F"});
    modes.forEach(m=>{
      const b=document.createElement("button");
      b.className="inBtn"+(String(cam.inFocusFloor)===m.id?" active":"");
      b.textContent=m.label;
      b.onclick=()=>{ initAudio(); focusInteriorFloor(m.id); };
      grp.appendChild(b);
    });
    boxEl.appendChild(grp);
  }
  // Scroll vs Orbit drag mode toggle + Snap toggle
  const grp2=document.createElement("div"); grp2.className="inGroup";
  const bPan=document.createElement("button");
  bPan.className="inBtn"+(cam.inDragMode==="pan"?" active":"");
  bPan.textContent="スクロール";
  bPan.onclick=()=>{ cam.inDragMode="pan"; refreshInControls(); };
  const bOrb=document.createElement("button");
  bOrb.className="inBtn"+(cam.inDragMode==="orbit"?" active":"");
  bOrb.textContent="角度回転";
  bOrb.onclick=()=>{ cam.inDragMode="orbit"; refreshInControls(); };
  grp2.appendChild(bPan); grp2.appendChild(bOrb);
  boxEl.appendChild(grp2);

  if(placingFurn||movingFid){
    const grp3=document.createElement("div"); grp3.className="inGroup";
    const bSnap=document.createElement("button");
    bSnap.className="inBtn"+(furnSnapOn?" snapOn":"");
    bSnap.textContent=furnSnapOn?"吸着 ON":"吸着 OFF";
    bSnap.onclick=()=>{ furnSnapOn=!furnSnapOn; refreshInControls(); toast(furnSnapOn?"グリッド・マグネット吸着 ON":"自由配置モード"); };
    grp3.appendChild(bSnap);
    boxEl.appendChild(grp3);
  }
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
      buildIslandRetry(G.seed); makeGhost(); ghostPos=null; ghostProblem=null; ghostValid=false; ghostLocked=false; lastPlaceToolbarKey="";
      refreshToolbar();
      toast("新しい島ができた！");
    });
    add(ghostPos?(ghostValid?"⛺ ここに決める":"ここには置けない…"):"⛺ 置く場所をタップ",
        "primary",confirmTent, !ghostPos||!ghostValid);
    setHint(ghostProblem || (ghostLocked
      ? "この場所でよければ「⛺ ここに決める」を押してね（別の場所をクリック／タップで変更）"
      : "好きな場所をクリック／タップ（外側の薄い輪は将来のお城の広さ目安）"));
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
    setHint(placingFurn
      ?"置きたい場所をタップ（隣の家具や壁にピタッと吸着します）"
      :movingFid?"移動先をタップしてね"
      :"ドラッグでスクロール・家具タップで移動や回転ができます");
  }
}
function confirmTent(){
  if(!ghostPos||!ghostValid) return;
  G.home={x:ghostPos.x,z:ghostPos.z,ry:Math.atan2(-ghostPos.x,-ghostPos.z)+Math.PI};
  try{
    if(ghost){ scene.remove(ghost); ghost=null; }
    if(island.markerGroup) island.markerGroup.visible=false;
    buildHouse(); buildInterior();
  }catch(e){
    console.error(e);
    G.home=null;
    if(island.markerGroup) island.markerGroup.visible=true;
    makeGhost();
    ghostLocked=!!ghostPos;
    if(ghostPos) updateGhost(ghostPos.x,ghostPos.z);
    toast("うまくいかなかった…もう一度ためしてね");
    return;
  }
  openCharSelect("first");
}
function enterHouse(){
  G.view="in"; placingFurn=null; movingFid=null; selectFurniture(null);
  $("furnPanel").classList.remove("open");
  cam.inTheta=0; cam.inPhi=1.43; cam.inPanX=0;
  const {w, totalH}=interiorDims();
  cam.inPanY=totalH*0.48;
  const tanHalf=Math.tan(camera.fov*Math.PI/360);
  const fitW=(w*0.54+2.5)/(tanHalf*camera.aspect);
  const fitH=(totalH*0.65+3.2)/tanHalf;
  cam.inDist=clamp(Math.max(fitW, fitH, 13), 12, 108);
  cam.inFocusFloor="all";
  syncGridOverlay();
  refreshToolbar();
  toast(STAGES[G.stage].name+"の中（全"+STAGES[G.stage].floors+"階）");
}
function exitHouse(){
  G.view="out"; placingFurn=null; movingFid=null; selectFurniture(null);
  $("furnPanel").classList.remove("open");
  syncGridOverlay();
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
      if(kind==="first") beginLife(id);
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
function beginLife(firstTypeId){
  closeModal();
  G.mode="play"; G.timeMin=8*60; G.day=1;
  $("titleCard").classList.add("hidden");
  $("clockPill").classList.remove("hidden");
  $("housePill").classList.remove("hidden");
  $("speedBtn").classList.remove("hidden");
  const dp=doorWorldPos();
  const r=addResident(firstTypeId,{x:dp.x,z:dp.z+0.8});
  r.ry=Math.atan2(G.home.x-r.x,G.home.z-r.z);
  animateCam({tx:G.home.x,ty:heightAt(G.home.x,G.home.z)+1.8,tz:G.home.z,dist:25,phi:1.02},1.7);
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
      syncGridOverlay();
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
  if(G.points<def.cost){ toast("ポイントが足りない…"); placingFurn=null; syncGridOverlay(); refreshToolbar(); return; }
  const sn=snapFurniturePos(type, x, z, floor, 0, null);
  G.points-=def.cost;
  G.furniture.push({id:G.nextFid++,type,x:sn.x,z:sn.z,floor,rot:0});
  rebuildFurnitureMeshes();
  placingFurn=null;
  syncGridOverlay();
  updateHUD(); refreshToolbar(); saveSoon();
  chime(sn.guides.length?[784,1046]:[784,988]);
  toast(def.name+"を置いた！"+(sn.guides.length?"（ピタッと吸着）":""));
  G.residents.forEach(r=>{ if(r.mode==="act") r.actTimer=999; });
}
function moveFurniture(fid,x,z,floor){
  const f=G.furniture.find(o=>o.id===fid);
  if(!f){ movingFid=null; syncGridOverlay(); return; }
  const sn=snapFurniturePos(f.type, x, z, floor, f.rot||0, fid);
  f.x=sn.x; f.z=sn.z; f.floor=floor;
  rebuildFurnitureMeshes();
  movingFid=null;
  syncGridOverlay();
  refreshToolbar(); saveSoon();
  toast("移動した！"+(sn.guides.length?"（ピタッと吸着）":""));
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
  mk("移動","",()=>{ movingFid=fid; selectFurniture(null); syncGridOverlay(); refreshToolbar(); toast("移動先をタップ"); });
  mk("90°回す","",()=>{
    const curStep=Math.round((f.rot||0)/(Math.PI/2));
    f.rot=((curStep+1)%4)*(Math.PI/2);
    const sn=snapFurniturePos(f.type, f.x, f.z, f.floor||0, f.rot, f.id);
    f.x=sn.x; f.z=sn.z;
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

/* ============ sky / water / day-night ============ */
const SKY_KEYS=[
  {h:0,   top:0x0b1026, mid:0x141d3c, hor:0x1c284d, fog:0x1a2444, sun:0.06, hemi:0.32, sunC:0x8fb4e8, glow:0.06},
  {h:4.5, top:0x131d3f, mid:0x1f2f5c, hor:0x2b3e6d, fog:0x24335c, sun:0.08, hemi:0.36, sunC:0x8fb4e8, glow:0.12},
  {h:6,   top:0x5e7cb0, mid:0xe09f82, hor:0xfcd1a2, fog:0xf2c49b, sun:0.82, hemi:0.65, sunC:0xffb37a, glow:0.68},
  {h:8,   top:0x4ea6df, mid:0x9bd7f2, hor:0xdcf3fa, fog:0xcfeef7, sun:1.3,  hemi:0.86, sunC:0xfff2d8, glow:0.42},
  {h:15,  top:0x459ed9, mid:0x94d3f0, hor:0xd8f1f8, fog:0xc8ecf5, sun:1.35, hemi:0.88, sunC:0xfff6e0, glow:0.44},
  {h:17.5,top:0x5c80b4, mid:0xecae86, hor:0xfbd4a4, fog:0xf2cf9f, sun:1.0,  hemi:0.74, sunC:0xffc98a, glow:0.72},
  {h:19,  top:0x343f70, mid:0xc46d68, hor:0xeb9279, fog:0xd98a7a, sun:0.46, hemi:0.52, sunC:0xff9a6a, glow:0.55},
  {h:20.5,top:0x151e42, mid:0x242f5e, hor:0x323e6e, fog:0x323e6e, sun:0.1,  hemi:0.38, sunC:0x8fb4e8, glow:0.1},
  {h:24,  top:0x0b1026, mid:0x141d3c, hor:0x1c284d, fog:0x1a2444, sun:0.06, hemi:0.32, sunC:0x8fb4e8, glow:0.06},
];
const _c1=new THREE.Color(), _c2=new THREE.Color(), _sunDir=new THREE.Vector3();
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

  skyLerpColor(a.top, b.top, t, skyDome.uniforms.uTopColor.value);
  skyLerpColor(a.mid, b.mid, t, skyDome.uniforms.uMidColor.value);
  skyLerpColor(a.hor, b.hor, t, skyDome.uniforms.uHorizonColor.value);
  skyLerpColor(a.fog, b.fog, t, scene.fog.color);
  skyDome.uniforms.uSunGlow.value=lerp(a.glow, b.glow, t);

  sun.intensity=lerp(a.sun,b.sun,t);
  hemi.intensity=lerp(a.hemi,b.hemi,t);
  skyLerpColor(a.sunC,b.sunC,t,sun.color);
  skyDome.uniforms.uSunColor.value.copy(sun.color);

  const sunAng=((h-6)/12)*Math.PI;
  const sunElev=Math.sin(sunAng);
  const cx=G.home?G.home.x:0, cz=G.home?G.home.z:0;
  sun.position.set(cx+Math.cos(sunAng)*76, Math.max(8,sunElev*80), cz+38);
  sun.target.position.set(cx,0,cz);
  // Dynamically tighten shadow frustum around home / camera view so shadows stay crisp even on mobile!
  const shHalf=G.mode==="play"?clamp(Math.max(STAGES[G.stage].siteR+8, cam.dist*0.65), 24, 72):68;
  if(Math.abs(sun.shadow.camera.right-shHalf)>1.5){
    sun.shadow.camera.left=-shHalf; sun.shadow.camera.right=shHalf;
    sun.shadow.camera.top=shHalf; sun.shadow.camera.bottom=-shHalf;
    sun.shadow.camera.updateProjectionMatrix();
  }

  _sunDir.set(Math.cos(sunAng)*230, Math.max(-20, sunElev*185), 80).normalize();
  skyDome.uniforms.uSunDir.value.copy(_sunDir);

  const night=smooth(0.12,-0.08,sunElev);
  // Update animated water shaders
  seaWater.uniforms.uTime.value=perfNow;
  seaWater.uniforms.uSunDir.value.copy(_sunDir);
  seaWater.uniforms.uSunColor.value.copy(sun.color);
  seaWater.uniforms.uFogColor.value.copy(scene.fog.color);
  seaWater.uniforms.uFogNear.value=scene.fog.near;
  seaWater.uniforms.uFogFar.value=scene.fog.far;
  seaWater.uniforms.uNight.value=night;

  freshWater.uniforms.uTime.value=perfNow;
  freshWater.uniforms.uSunDir.value.copy(_sunDir);
  freshWater.uniforms.uSunColor.value.copy(sun.color);
  freshWater.uniforms.uFogColor.value.copy(scene.fog.color);
  freshWater.uniforms.uFogNear.value=scene.fog.near;
  freshWater.uniforms.uFogFar.value=scene.fog.far;
  freshWater.uniforms.uNight.value=night;

  if(island){
    island.stars.material.opacity=night*0.95;
    const moonAng=((h<12?h+24:h)-18)/12*Math.PI;
    island.moon.position.set(Math.cos(moonAng)*235,Math.max(16,Math.sin(moonAng)*185),-96);
    island.moon.visible=night>0.15;
    island.sunBall.position.set(Math.cos(sunAng)*245,sunElev*195,84);
    island.sunBall.visible=sunElev>-0.06;
    island.clouds.forEach((c,idx)=>{
      c.position.x+=dt*(0.55+idx*0.05);
      if(c.position.x>105) c.position.x=-105;
      c.children.forEach(m=>{ m.material.opacity=0.9-night*0.45; });
    });
  }

  // Animate fountain sprays gently
  houseFountains.forEach(f=>{
    const sp=f.userData.fountainSpray;
    if(sp){
      const p=1+Math.sin(perfNow*6.5)*0.12;
      sp.scale.set(1, p, 1);
    }
  });

  // Night lighting for exterior & interior
  const glow=smooth(17.8,19.2,h)+smooth(6.8,5.6,h);
  const g=clamp(glow,0,1);
  windowMats.forEach(m=>{ m.emissiveIntensity=g*1.2; });
  homeLamps.forEach(pl=>{ if(pl) pl.intensity=g*1.35; });
  inWindowMats.forEach(m=>{
    skyLerpColor(0x8ecae6,0x1c2a52,g,m.emissive);
    m.emissiveIntensity=lerp(0.38,0.85,g);
    skyLerpColor(0xbfe3f2,0x24335c,g,m.color);
  });
  inHemi.intensity=lerp(0.92,0.58,g);
  inSun.intensity=lerp(0.82,0.28,g);
  inScene.background.setHex(g>0.5?0x20192e:0x364662).lerp(new THREE.Color(0x282135),0.4);
  inCeilingLights.forEach(c=>{
    if(c.light) c.light.intensity=0.35+g*0.95;
    if(c.bulbMat) c.bulbMat.emissiveIntensity=0.4+g*0.95;
  });
  lampLights.forEach(l=>{
    if(l.light) l.light.intensity=0.25+g*1.0;
    if(l.shadeMat) l.shadeMat.emissiveIntensity=0.25+g*0.9;
  });

  if(G.home && houseGroup && houseGroup.userData.chimney && G.view==="out"){
    const cooking=(h>6&&h<8)||(h>11.5&&h<13.5)||(h>17.5&&h<20);
    smokeAcc+=dt;
    if(cooking && smokeAcc>0.55){
      smokeAcc=0;
      const local=houseGroup.userData.chimney.clone();
      const wp=houseGroup.localToWorld(local);
      const puff=new THREE.Mesh(new THREE.SphereGeometry(0.24,10,8),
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
  if(houseGroup && houseGroup.userData.fire){
    houseGroup.userData.fire.children.forEach(c=>{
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

/* ============ save / load (10-stage + legacy migration + 3F support) ============ */
const SAVE_KEY="ningiyou-no-ouchi-save-v2";
const SAVE_OPTS={
  charIds:CHAR_TYPES.map(t=>t.id),
  petIds:PET_TYPES.map(t=>t.id),
  furnIds:FURN.map(f=>f.id),
  stageCount:STAGES.length,
  stageFloors:STAGES.map(s=>s.floors),
};
let saveTimer=null;
let suppressAutoSave=false;
let storageOk=null;
let saveWarned=false;
let corruptSaveRaw=null;

function serializeSave(){
  return {
    stageVersion: UchiteriaSave.CURRENT_STAGE_VERSION,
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
      try{ localStorage.setItem(SAVE_KEY,JSON.stringify(d)); }
      catch(e){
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
    G.timeMin+=simDt*6;
    if(G.timeMin>=1440){ G.timeMin-=1440; G.day++; toast(G.day+"日目"); }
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
function initFresh(){
  G.mode="place"; G.view="out"; G.home=null;
  ghostLocked=false; lastPlaceToolbarKey="";
  buildIslandRetry(G.seed);
  makeGhost();
  if(island.candidates && island.candidates.length){
    const valid=island.candidates.filter(c=>!tentPlacementProblem(c.x,c.z)).sort((a,b)=>b.score-a.score);
    const best=valid[0]||island.candidates.slice().sort((a,b)=>b.score-a.score)[0];
    if(best) updateGhost(best.x,best.z);
  }
  cam.tx=0; cam.ty=3; cam.tz=0; cam.dist=fitIslandDist();
  startLoopOnce();
  refreshToolbar(); refreshInControls(); updateHUD();
}
function init(){
  probeStorage();
  requestPersistentStorage();
  const save=loadSave();
  if(save && storageOk) setSaveStatus("保存済み（前回の続き）",false);
  try{
    if(save && save.home && save.residents && save.residents.length){
      G.seed=save.seed; G.home=save.home; G.stage=clamp(save.stage||0, 0, STAGES.length-1);
      G.progress=save.progress||0; G.points=save.points!=null?save.points:140;
      G.timeMin=save.timeMin!=null?save.timeMin:8*60;
      G.day=Math.max(1,Math.floor(save.day||1));
      const maxFl=STAGES[G.stage].floors-1;
      const usedFids=new Set();
      let maxFid=0;
      G.furniture=(save.furniture||[]).map(f=>{
        let id=(typeof f.id==="number"&&isFinite(f.id)&&f.id>=1&&!usedFids.has(f.id))?f.id:null;
        if(id!==null){ usedFids.add(id); if(id>maxFid) maxFid=id; }
        const fl=clamp(Math.floor(f.floor||0), 0, maxFl);
        const cl=clampFurniturePos(f.type, f.x, f.z, fl, f.rot||0);
        return { id, type:f.type, x:cl.x, z:cl.z, floor:fl, rot:f.rot||0 };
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
      const initDist=clamp(STAGES[G.stage].siteR*2.35, 24, 58);
      cam.tx=G.home.x; cam.tz=G.home.z;
      cam.ty=heightAt(G.home.x,G.home.z)+2.0; cam.dist=initDist; cam.phi=1.0;
      startLoopOnce();
      refreshToolbar(); refreshInControls(); updateHUD();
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
  function ready(){
    return typeof THREE!=="undefined" && typeof TerrainGen!=="undefined" &&
      typeof UchiteriaSave!=="undefined" && typeof UchiteriaGfx!=="undefined" &&
      typeof UchiteriaHouse!=="undefined";
  }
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
    .then(()=>load("src/graphics-kit.js"))
    .then(()=>load("src/house-builder.js"))
    .then(()=>{ if(!ready()) throw new Error("assets missing"); schedule(); })
    .catch(e=>{ console.error(e); if(!window.__gameStarted) fail(); });
})();

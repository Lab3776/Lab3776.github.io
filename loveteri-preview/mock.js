const $ = s => document.querySelector(s);
const icon = name => '<svg aria-hidden="true"><use href="#'+name+'"/></svg>';
const canvas = $('#world'), ctx = canvas.getContext('2d');
const hud = $('#hud'), menu = $('#menu'), panel = $('#panel'), bar = $('#bar');
const sources = ['garden.webp','room.webp','items.webp',
  'garden-wide.webp','room-wide.webp'];
const images = sources.map(src => Object.assign(new Image(), {src}));
const sheet = images[2];
const crops = [
  [34,73,262,220],[367,52,213,244],[643,54,250,242],[957,52,270,245],
  [60,333,207,274],[343,329,250,280],[716,331,135,272],[970,346,242,257],
  [33,683,248,217],[332,655,278,249],[685,627,191,280],[976,650,230,254],
  [68,934,196,305],[366,921,206,318],[659,924,238,315],[1003,993,184,195]
];
const names = ['瑠璃のソファ','桜の椅子','お茶の卓','空色のベッド','栗の本棚','白い暖炉','月のランプ','あじさい','白いベンチ','庭のテーブル','小鳥のかご','桃色のバラ','空色','桜色','若草色'];
const sizes = [210,142,145,235,140,182,79,98,174,182,84,92,143,143,162,85];
const tabs = [
  ['sofa','家具',[0,1,2,3,4,5,6]],
  ['leaf','花と庭',[7,8,9,10,11]],
  ['hanger','着せ替え',[12,13,14]]
];
const item = (id,x,y) => ({id,x,y});
const rooms = [
  [],
  [item(4,117,458),item(6,212,440),item(0,333,503),item(11,434,556),
   item(1,107,629),item(2,239,595)]
];
let inside = false, dress = 12, person, pending, preview, ready = false;
let viewScale, offsetX, offsetY;
let wide=false, horizontal=1, vertical=1;
function thumb(id) {
  const t = document.createElement('canvas');
  t.width = crops[id][2]; t.height = crops[id][3];
  t.getContext('2d').drawImage(sheet,...crops[id],0,0,t.width,t.height);
  return t;
}
function sprite({id,x,y},scale=1) {
  const w = sizes[id]*scale, h = w*crops[id][3]/crops[id][2];
  ctx.save();
  ctx.translate(x,y);
  ctx.scale(w,w*.24);
  const shade = ctx.createRadialGradient(0,-.3,0,0,-.3,.55);
  shade.addColorStop(0,'rgba(78,46,41,.38)');
  shade.addColorStop(1,'rgba(93,49,24,0)');
  ctx.fillStyle = shade;
  ctx.fillRect(-.6,-1,1.2,1.5);
  ctx.restore();
  ctx.drawImage(sheet,...crops[id],x-w/2,y-h,w,h);
  return {x,y,w,h};
}
// Keep the same objects in the room and in the small cutaway seen from the garden.
function cutaway({id,x,y}) {
  if(wide)return item(id,388+x*.87+(y-555)*.16,165+(y-400)*.29+(x-120)*.15);
  return item(id,91+x*.63,292+(y-400)*.285+(x-120)*.085);
}
// All placements use the same logical coordinates, even during rotation.
function project({id,x,y}) {
  if(!wide)return item(id,x,y);
  if(inside)return item(id,500+(x-250)*horizontal+(y-600)*.19,13+y*vertical);
  return item(id,422+(x-233)*horizontal,302+(y-500)*vertical);
}
function slots() {
  const result = [];
  for(let row=0;row<13;row++) {
    const y = inside ? 470+row*34 : 500+row*31;
    for(let x=inside?66:48; x<466; x+=inside?126:114) {
      const cx=x+(row%2)*(inside?63:57);
      if(inside ? cx>448 : y>701 || cx<130 && y<656 || cx>368 && y<618 || cx>428) continue;
      if (rooms[+inside].some(o=> Math.abs(o.x-cx)<45 && Math.abs(o.y-y)<30)) continue;
      result.push({x:cx,y});
    }
  }
  return result;
}
function grid() {
  for(const slot of slots()) {
    const {x,y}=project(slot);
    const w=(inside?62:56)*horizontal, h=(inside?33:30)*vertical;
    ctx.beginPath();
    const skew=wide && inside ? .19*33 : 0;
    ctx.moveTo(x-w,y);ctx.lineTo(x-skew,y-h);ctx.lineTo(x+w,y);ctx.lineTo(x+skew,y+h);ctx.closePath();
    ctx.fillStyle = preview?.x===slot.x && preview?.y===slot.y ? '#ec83acb0':'#fffde646';
    ctx.strokeStyle = '#fffef0ed';ctx.lineWidth=2;
    ctx.fill();ctx.stroke();
  }
}
function draw() {
  if (!ready) return;
  const w=canvas.width,h=canvas.height;
  // Crop only the edges. A shorter phone keeps the roof and gate in view.
  const bg=images[(wide?3:0)+Number(inside)];
  const sceneWidth=wide?1000:500;
  const sceneHeight=wide?1000*bg.naturalHeight/bg.naturalWidth:1000;
  viewScale=Math.max(w/sceneWidth,h/sceneHeight);
  offsetX=(w-sceneWidth*viewScale)/2;
  offsetY=(h-sceneHeight*viewScale)*(inside ? .64 : wide ? .34 : .24);
  horizontal=wide ? (inside ? 1.55*w/(sceneWidth*viewScale) : 1.15) : 1;
  vertical=wide ? (inside ? .46 : .56) : 1;
  if(!panel.hidden && !wide) {
    const floor=(inside ? 780 : 640)*viewScale;
    const limit=h*(1-panel.offsetHeight/canvas.clientHeight);
    offsetY=Math.max(h-1000*viewScale, Math.min(offsetY,limit-floor));
  }
  ctx.setTransform(viewScale,0,0,viewScale,offsetX,offsetY);
  ctx.imageSmoothingQuality='high';
  ctx.drawImage(bg,0,0,sceneWidth,sceneHeight);
  if(!inside) rooms[1].map(cutaway).sort((a,b)=>a.y-b.y).forEach(o=>sprite(o,wide ? .59 : .52));
  if(pending!=null) grid();
  const girl=inside?(wide ? item(dress,272,831) : item(dress,332,763)):item(dress,233,606);
  const cat=inside?item(15,177,775):item(15,326,631);
  const objects=[...rooms[+inside],girl,cat];
  if(preview) objects.push(preview);
  objects.sort((a,b)=>a.y-b.y).forEach(o=>{
    const size=inside ? 1 : (o===girl || o===cat ? .75 : .72);
    const bounds=sprite(project(o),wide ? size*(inside ? .78 : .85) : size);
    if(o===girl) person=bounds;
  });
}
function resize(){
  wide=matchMedia('(orientation: landscape)').matches;
  canvas.width=wide?1920:1000;
  canvas.height=Math.round(canvas.width*canvas.clientHeight/canvas.clientWidth);
  draw();
}
function closeTools() {
  panel.hidden=menu.hidden=bar.hidden=true;
  bar.replaceChildren();
  hud.hidden=false; preview=pending=null; draw();
}
function visit() {
  inside=!inside;
  $('#sign').classList.toggle('inside',inside);
  $('#sign').setAttribute('aria-label',inside?'お庭へ':'家に入る');
  $('#place').innerHTML=inside?icon('back')+'お庭へ':'すみれの家';
  $('[data-do="house"] span').textContent=inside?'お庭へ':'家に入る';
  closeTools();
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
    canvas.animate([{opacity:.65,transform:'scale(1.045)'},{opacity:1,transform:'none'}],{duration:250});
}
function catalog(tab=0) {
  closeTools();
  $('#tabs').replaceChildren(); $('#cards').replaceChildren();
  tabs.forEach(([symbol,label],i)=>{
    const btn=document.createElement('button');
    btn.innerHTML=icon(symbol)+label;
    btn.classList.toggle('current',tab===i);
    btn.setAttribute('aria-pressed',tab===i);
    btn.onclick=()=>catalog(i);
    $('#tabs').append(btn);
  });
  for(const id of tabs[tab][2]){
    const card=document.createElement('button');
    card.className='card'+(dress===id?' on':'');
    card.append(thumb(id),names[id]);
    card.onclick=()=>{
      closeTools();
      if(tab===2){dress=id;draw();return;}
      pending=id; hud.hidden=true; draw(); placeBar();
    };
    $('#cards').append(card);
  }
  panel.hidden=false;
  $('#cards').scrollTo(0,0);
  draw();
}
function placeBar(){
  bar.hidden=false;
  bar.innerHTML='<button aria-label="キャンセル">'+icon('cross')+'</button><span>置きたい場所をタップ</span>';
  bar.prepend(thumb(pending));
  bar.querySelector('button').onclick=closeTools;
  if(!preview)return;
  bar.querySelector('span').textContent='位置を調整';
  const ok=document.createElement('button');
  ok.className='ok';ok.innerHTML=icon('check')+'決定';
  ok.onclick=()=>{rooms[+inside].push(preview);closeTools();};
  bar.append(ok);
}
function tap(px,py){
  const x=(px*canvas.width/canvas.clientWidth-offsetX)/viewScale;
  const y=(py*canvas.height/canvas.clientHeight-offsetY)/viewScale;
  if(pending!=null) {
    const dist=o=>{
      const point=project(o);
      return Math.hypot((point.x-x)/horizontal,(point.y-y)*1.6/vertical);
    };
    const spot=slots().sort((a,b)=>dist(a)-dist(b))[0];
    if(!spot || dist(spot)>87)return;
    preview=item(pending,spot.x,spot.y);draw();placeBar();return;
  }
  if(hud.hidden || !menu.hidden || !panel.hidden){closeTools();return;}
  if(Math.abs(x-person.x)<person.w*.55 && y>person.y-person.h && y<person.y+5)catalog(2);
  else if(!inside && (wide ? x>245 && x<960 && y<255+(x-235)*.135 : y>78 && y<456))visit();
}
function gesture(target, action) {
  let start;
  target.addEventListener('pointerdown',e=>{
    if(!e.isPrimary)return;
    start=e;target.setPointerCapture(e.pointerId);
  });
  target.addEventListener('pointercancel',()=>start=null);
  target.addEventListener('pointerup',e=>{
    if(!start || !e.isPrimary)return;
    action(e.clientX-start.clientX,e.clientY-start.clientY,e);
    start=null;
  });
}
gesture(canvas,(dx,dy,e)=>{
  if(!ready)return;
  if(wide && dx < -45 && !hud.hidden && Math.abs(dy)<-dx)catalog();
  else if(dy < -45 && !hud.hidden && Math.abs(dx)<-dy)catalog();
  else if(dy>45 && !panel.hidden)closeTools();
  else if(Math.hypot(dx,dy)<18)tap(e.offsetX,e.offsetY);
});
gesture($('#grip'),(_,dy)=>{if(dy>24)closeTools();});
$('#grip').onclick=$('.close').onclick=closeTools;
$('#cards').addEventListener('wheel',e=>{
  if(!wide && Math.abs(e.deltaY)>Math.abs(e.deltaX))$('#cards').scrollLeft+=e.deltaY;
});
$('#sign').onclick=visit;
$('#decorate').onclick=()=>panel.hidden?catalog():closeTools();
$('#menuBtn').onclick=()=>{
  const open=menu.hidden;closeTools();menu.hidden=!open;
};
$('[data-do="house"]').onclick=visit;
$('[data-do="outfit"]').onclick=()=>catalog(2);
$('[data-do="hide"]').onclick=()=>{closeTools();hud.hidden=true;};
$('[data-do="camera"]').onclick=()=>{
  closeTools();
  const link=document.createElement('a');
  link.download='らぶてり.png';link.href=canvas.toDataURL();link.click();
};
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeTools();});
hud.hidden=true;
Promise.all(images.map(img=>img.decode())).then(()=>{
  ready=true;$('.bloom').append(thumb(11));hud.hidden=false;
  resize();new ResizeObserver(resize).observe(canvas);
}).catch(()=>{
  $('#toast').textContent='画像を読み込めませんでした';$('#toast').hidden=false;
});

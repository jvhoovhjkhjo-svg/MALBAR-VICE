import {buildRoadGraph,planRoute,project,distance,routeLength} from './gpsRouting.js';
const bounds={x0:-760,x1:2040,z0:-1920,z1:1920};
export function installNavigation(wasm){
 const world=JSON.parse(wasm.map_world());let graph=buildRoadGraph(world.roads,world.buildings);
 const full=document.getElementById('mapcanvas'),mini=document.getElementById('minimap');
 const screen=document.getElementById('map-screen'),card=screen.querySelector('.map-card');
 screen.querySelector('.map-help').textContent='Click an icon or location to navigate · M to close';
 screen.querySelector('.brand').textContent='KOZHIKODE · GPS';
 const tools=document.createElement('div');tools.id='map-tools';tools.innerHTML='<button id="gps-home">⌂ Home</button><button id="gps-mission">★ Mission</button><button id="gps-clear">Clear waypoint</button><button id="gps-close">Close map ✕</button><span id="map-route-status"></span>';
 card.insertBefore(tools,full);
 const list=document.createElement('div');list.id='map-locations';card.append(list);
 const hud=document.createElement('div');hud.id='gps-readout';hud.hidden=true;document.body.append(hud);
 const street=document.createElement('div');street.id='gps-street';document.getElementById('hud').append(street);
 const paragonSign=world.placements.find(p=>p.kind==='paragon_facade');
 const paragonPoint=paragonSign?[(paragonSign.bounds[0]+paragonSign.bounds[3])/2,(paragonSign.bounds[2]+paragonSign.bounds[5])/2]:[30,60];
 const byName=name=>world.places.find(p=>p[0]===name)?.slice(1);
 const foodNames=new Set(['Rahmath Hotel','Sagar Restaurant',"Zain's Hotel",'Bombay Hotel','Adaminte Chayakada','Sankaran Halwa','Top Form']);
 const addedLandmarks=new Map([
  ['EMS Corporation Stadium','stadium'],['Kozhikode Planetarium','planet'],['Pazhassiraja Museum','museum'],
  ['Beach Lighthouse','beacon'],['Kappad Gama Monument','monument'],['Hill Viewpoint','mountain'],
  ['Thusharagiri Falls','waterfall'],['Kadalundi Bird Sanctuary','bird']
 ]);
 const styleFor=name=>{
  if(foodNames.has(name))return ['food','#ffd36b','Food'];
  if(addedLandmarks.has(name))return [addedLandmarks.get(name),name==='EMS Corporation Stadium'?'#b6ff67':'#82dfed','New landmarks'];
  if(/Beach|Port/.test(name))return [/Port/.test(name)?'anchor':'wave','#45dfff','City'];
  if(/Stand|Station|Palayam/.test(name))return ['bus','#ff8598','City'];
  if(/Mall|Street|Theruvu/.test(name))return ['shop','#ffb96e','City'];
  if(/Temple|Mosque/.test(name))return ['monument','#d7b5fc','City'];
  return ['park','#72d7b3','City'];
 };
 // Use EVERY authoritative Rust world place, so future additions are not silently absent.
 const places=world.places.filter(p=>Array.isArray(p)&&typeof p[0]==='string'&&Number.isFinite(p[1])&&Number.isFinite(p[2]));
 const pois=[{name:'Home / Safehouse',type:'house',color:'#44e392',p:Array.from(world.home),category:'City'},
  ...places.map(([name,x,z])=>{const[type,color,category]=styleFor(name);return{name,type,color,p:[x,z],category}}),
  {name:'Hotel Paragon',type:'food',color:'#ffd36b',p:paragonPoint,category:'Food'},
  {name:'Kallai Timber Yard',type:'timber',color:'#bb8c66',p:[-238,-610],category:'City'},
  {name:'UL CyberPark / Mavoor Road',type:'tech',color:'#bb95ff',p:[730,540],category:'City'},
  {name:'Thamarassery Churam',type:'mountain',color:'#bac6d3',p:[845,846],category:'City'}
 ].filter((poi,i,all)=>all.findIndex(p=>p.name===poi.name)===i);
 // Marker positions remain on the actual landmark. Only the route endpoint is safety-adjusted.
 let query='',category='All';
 const panel=document.createElement('div');panel.id='map-poi-controls';
 panel.innerHTML='<label for="map-poi-search">FIND A PLACE</label><input id="map-poi-search" type="search" autocomplete="off" placeholder="Search stadium, falls, hotel…"><select id="map-poi-category" aria-label="Filter map places"><option>All</option><option>New landmarks</option><option>Food</option><option>City</option></select><small id="map-poi-count" aria-live="polite"></small>';
 list.append(panel);const entries=document.createElement('div');entries.id='map-poi-entries';list.append(entries);
 const visiblePois=()=>pois.filter(p=>(category==='All'||p.category===category)&&p.name.toLowerCase().includes(query));
 const search=panel.querySelector('input'),select=panel.querySelector('select');
 search.oninput=()=>{query=search.value.trim().toLowerCase();renderList();draw()};
 select.onchange=()=>{category=select.value;renderList();draw()};
 for(const kind of ['keydown','keyup'])panel.addEventListener(kind,e=>e.stopPropagation());
 panel.addEventListener('focusin',()=>{wasm.multiplayer_input_blocked?.(true);window.__mobileControls?.clear()});
 panel.addEventListener('focusout',()=>setTimeout(()=>{if(!panel.contains(document.activeElement))wasm.multiplayer_input_blocked?.(false)},0));
 let zoomSpan=220,smoothedYaw=null;let state=null,custom=null,route={points:[],distance:Infinity,status:'idle'},lastPlan=0,lastStart=null,lastTarget=null,arrival=false;
 const debug={world,pois,graph,get telemetry(){return{zoomSpan,heading:smoothedYaw,speed:state?.speed||0,headingUp:true}},get route(){return route},get waypoint(){return custom},get state(){return state},setWaypoint,fullXY,visiblePois,refresh(){state=JSON.parse(wasm.navigation_state());updateRoute(performance.now(),true);draw()}};window.__gps=debug;
 function setWaypoint(p,name='Custom waypoint'){
  custom={p:wasm.safe_map_point(...p),name};lastTarget=null;lastPlan=0;arrival=false;updateRoute(performance.now(),true);draw();
 }
 function renderList(){
  entries.replaceChildren();const visible=visiblePois().slice().sort((a,b)=>{
   if(a.name==='EMS Corporation Stadium')return -1;if(b.name==='EMS Corporation Stadium')return 1;
   return (a.category==='New landmarks'?-1:0)-(b.category==='New landmarks'?-1:0)||a.name.localeCompare(b.name);
  });
  panel.querySelector('#map-poi-count').textContent=visible.length+' / '+pois.length+' places';
  for(const poi of visible){const b=document.createElement('button');b.type='button';b.dataset.poi=poi.name;b.textContent=(poi.name==='EMS Corporation Stadium'?'⚽ ':'')+poi.name;b.style.setProperty('--poi',poi.color);b.setAttribute('aria-pressed',String(custom?.name===poi.name));b.onclick=e=>{e.stopPropagation();setWaypoint(poi.p,poi.name);renderList()};entries.append(b)}
  if(!visible.length){const empty=document.createElement('p');empty.textContent='No matching places';entries.append(empty)}
 }
 renderList();
 tools.querySelector('#gps-home').onclick=e=>{e.stopPropagation();setWaypoint(pois[0].p,'Home')};
 tools.querySelector('#gps-mission').onclick=e=>{e.stopPropagation();custom=null;lastTarget=null;updateRoute(performance.now(),true);draw();};
 tools.querySelector('#gps-clear').onclick=e=>{e.stopPropagation();custom=null;lastTarget=null;route={points:[],distance:Infinity,status:'idle'};draw();};
 const closeMap=e=>{e?.preventDefault();e?.stopPropagation();search.blur();select.blur();wasm.multiplayer_input_blocked?.(false);window.__mobileControls?.clear();wasm.map_close();};
 tools.querySelector('#gps-close').onclick=closeMap;
 // A dedicated header button remains reachable even on short landscape screens.
 const closeButton=document.createElement('button');closeButton.id='map-close-touch';closeButton.type='button';closeButton.textContent='✕ CLOSE';closeButton.setAttribute('aria-label','Close map');screen.querySelector('.map-head').append(closeButton);closeButton.onclick=closeMap;
 screen.addEventListener('keydown',e=>{if(e.key==='Escape')closeMap(e)});
 screen.addEventListener('click',e=>{if(e.target===screen)wasm.map_close();});
 full.addEventListener('click',e=>{e.stopPropagation();const r=full.getBoundingClientRect(),x=(e.clientX-r.left)*full.width/r.width,y=(e.clientY-r.top)*full.height/r.height;let found=null,best=18*full.width/r.width;for(const poi of visiblePois()){const q=fullXY(poi.p),d=Math.hypot(q[0]-x,q[1]-y);if(d<best){best=d;found=poi;}}
  const mission=state?.target;if(mission){const q=fullXY(mission);if(Math.hypot(q[0]-x,q[1]-y)<24){setWaypoint(mission,'Active mission');return;}}
  if(found){setWaypoint(found.p,found.name);renderList()}else setWaypoint(fullWorld([x,y]));
 });
 const scale=Math.min(full.width/(bounds.x1-bounds.x0),full.height/(bounds.z1-bounds.z0));
 const offset=[(full.width-(bounds.x1-bounds.x0)*scale)/2,(full.height-(bounds.z1-bounds.z0)*scale)/2];
 function fullXY(p){return [offset[0]+(p[0]-bounds.x0)*scale,offset[1]+(p[1]-bounds.z0)*scale]}
 function fullWorld(p){return [(p[0]-offset[0])/scale+bounds.x0,(p[1]-offset[1])/scale+bounds.z0]}
 function target(){return custom|| (state?.target?{p:state.target,name:world.missions.find(m=>Math.hypot(m[1]-state.target[0],m[2]-state.target[1])<.2)?.[0]||'Destination'}:null)}
 function updateRoute(now,force=false){if(!state)return;const t=target();if(!t){route={points:[],distance:Infinity,status:'idle'};return;}const start=[state.x,state.z],key=t.p.join(',');
  const near=distance(start,t.p)<=25;
  if(near){route={points:[start,t.p],distance:distance(start,t.p),status:'ready'};lastStart=start;lastTarget=key;lastPlan=now;}
  else if(arrival||force||key!==lastTarget||(!lastStart||distance(start,lastStart)>5)&&now-lastPlan>700){route=planRoute(graph,start,t.p);lastStart=start;lastTarget=key;lastPlan=now;}
  arrival=near;
 }
 function path(ctx,points,xy,color,width){if(points.length<2)return;ctx.beginPath();points.forEach((p,i)=>{const q=xy(p);i?ctx.lineTo(...q):ctx.moveTo(...q)});ctx.strokeStyle='#07151b';ctx.lineWidth=width+4;ctx.lineJoin='round';ctx.lineCap='round';ctx.stroke();ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();}
 function glyph(ctx,type,x,y,s,color){ctx.save();ctx.translate(x,y);ctx.scale(s/12,s/12);ctx.fillStyle=color;ctx.strokeStyle='#06171e';ctx.lineWidth=1.2;ctx.beginPath();ctx.arc(0,0,12,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.strokeStyle='#112937';ctx.fillStyle='#112937';ctx.lineWidth=1.8;ctx.lineCap='round';ctx.lineJoin='round';const line=(pts,fill=false)=>{ctx.beginPath();pts.forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));if(fill){ctx.closePath();ctx.fill()}else ctx.stroke()};
  switch(type){case'house':line([[-7,-1],[0,-7],[7,-1]]);ctx.strokeRect(-5,-1,10,8);ctx.fillRect(-1,2,2,5);break;
   case'star':{const p=[];for(let i=0;i<10;i++){let a=-Math.PI/2+i*Math.PI/5,r=i%2?3:8;p.push([Math.cos(a)*r,Math.sin(a)*r])}line(p,true);break}
   case'wave':for(let y=-4;y<=5;y+=5){ctx.beginPath();ctx.moveTo(-8,y);ctx.bezierCurveTo(-4,y-6,0,y+6,4,y);ctx.bezierCurveTo(6,y-3,7,y-2,8,y);ctx.stroke()}break;
   case'park':ctx.fillRect(-1,0,2,7);line([[-6,2],[0,-7],[6,2]],true);break;
   case'shop':ctx.strokeRect(-6,-2,12,9);line([[-7,-2],[-5,-7],[5,-7],[7,-2],[-7,-2]]);ctx.fillRect(-2,2,4,5);break;
   case'food':line([[-5,-7],[-5,7]]);line([[-8,-7],[-8,-2],[-2,-2],[-2,-7]]);line([[5,-7],[5,7]]);ctx.beginPath();ctx.ellipse(5,-4,2,4,0,0,Math.PI*2);ctx.stroke();break;
   case'anchor':ctx.beginPath();ctx.arc(0,-6,2,0,Math.PI*2);ctx.stroke();line([[0,-4],[0,7]]);line([[-7,0],[-6,5],[0,8],[6,5],[7,0]]);line([[-4,-1],[4,-1]]);break;
   case'timber':for(let y=-5;y<=5;y+=5){ctx.strokeRect(-7,y-1,14,3);ctx.beginPath();ctx.arc(-5,y+.5,1,0,Math.PI*2);ctx.stroke()}break;
   case'bus':ctx.strokeRect(-6,-7,12,13);ctx.strokeRect(-4,-5,8,5);ctx.fillRect(-5,6,3,2);ctx.fillRect(2,6,3,2);break;
   case'beacon':line([[-4,8],[-2,-4],[2,-4],[4,8],[-4,8]]);ctx.strokeRect(-3,-7,6,3);line([[-8,-7],[-5,-5]]);line([[8,-7],[5,-5]]);break;
   case'tech':ctx.strokeRect(-5,-5,10,10);for(let i=-3;i<=3;i+=3){line([[i,-8],[i,-5]]);line([[i,5],[i,8]]);line([[-8,i],[-5,i]]);line([[5,i],[8,i]])}break;
   case'stadium':ctx.beginPath();ctx.ellipse(0,0,9,6,0,0,Math.PI*2);ctx.stroke();ctx.strokeRect(-5,-4,10,8);line([[0,-4],[0,4]]);ctx.beginPath();ctx.arc(0,0,2,0,Math.PI*2);ctx.stroke();break;
   case'planet':ctx.beginPath();ctx.arc(0,0,5,0,Math.PI*2);ctx.stroke();ctx.beginPath();ctx.ellipse(0,0,10,3,-.5,0,Math.PI*2);ctx.stroke();break;
   case'museum':line([[-8,-2],[0,-8],[8,-2],[-8,-2]]);line([[-8,7],[8,7]]);for(const x of[-5,0,5])line([[x,-1],[x,6]]);break;
   case'waterfall':line([[-8,-6],[2,-6],[2,5],[7,5]]);for(const x of[-4,0,4])line([[x,-3],[x,8]]);break;
   case'bird':ctx.beginPath();ctx.moveTo(-9,0);ctx.quadraticCurveTo(-5,-7,0,0);ctx.quadraticCurveTo(5,-7,9,0);ctx.stroke();break;
   case'monument':line([[-6,8],[6,8],[4,5],[2,5],[2,-5],[0,-9],[-2,-5],[-2,5],[-4,5],[-6,8]]);break;
   case'mountain':line([[-9,7],[-2,-7],[3,1],[6,-3],[10,7],[-9,7]]);break;
   default:ctx.fillRect(-3,-3,6,6);
  }ctx.restore();
 }
 function arrow(ctx,p,yaw,size){ctx.save();ctx.translate(...p);ctx.rotate(-yaw);ctx.beginPath();ctx.moveTo(0,-size);ctx.lineTo(size*.7,size*.8);ctx.lineTo(0,size*.35);ctx.lineTo(-size*.7,size*.8);ctx.closePath();ctx.fillStyle='#b1f4ff';ctx.strokeStyle='#07151b';ctx.lineWidth=2;ctx.fill();ctx.stroke();ctx.restore();}
 function base(ctx,xy,s,miniView=false){const w=ctx.canvas.width,h=ctx.canvas.height;ctx.fillStyle='#17272d';ctx.fillRect(0,0,w,h);const sea=xy([-660,0])[0];ctx.fillStyle='#153d59';ctx.fillRect(0,0,Math.max(0,sea),h);ctx.fillStyle='#827b5e';ctx.fillRect(sea,0,100*s,h);
  ctx.fillStyle='#263b40';for(const [x,z,hx,hz]of world.buildings){const q=xy([x-hx,z-hz]);if(q[0]>w||q[1]>h||q[0]+hx*2*s<0||q[1]+hz*2*s<0)continue;ctx.fillRect(q[0],q[1],hx*2*s,hz*2*s);}
  ctx.lineCap='butt';for(const r of world.roads){const a=xy(r.slice(0,2)),b=xy(r.slice(2,4));ctx.strokeStyle=r[5]==='SM Street'?'#967850':'#5e737a';ctx.lineWidth=Math.max(2,r[4]*s);ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.stroke();}
 }
 function routePoints(){if(!route.points.length||!state)return[];return [[state.x,state.z],...route.points.slice(1)]}
 function turnCue(points){if(points.length<3)return{icon:'↑',text:'Continue',distance:0};let along=0;for(let i=1;i<points.length-1;i++){along+=distance(points[i-1],points[i]);if(along<12)continue;const a=points[Math.max(0,i-2)],b=points[i],c=points[Math.min(points.length-1,i+2)],u=[b[0]-a[0],b[1]-a[1]],v=[c[0]-b[0],c[1]-b[1]],angle=Math.atan2(u[0]*v[1]-u[1]*v[0],u[0]*v[0]+u[1]*v[1]);if(Math.abs(angle)>.53)return{icon:Math.abs(angle)>2.5?'↶':angle>0?'↱':'↰',text:Math.abs(angle)>2.5?'Turn around':angle>0?'Turn right':'Turn left',distance:along};if(along>250)break;}return{icon:'↑',text:'Continue straight',distance:0};}
 function draw(){if(!state)return;const color=custom?'#f574b9':'#7fffd2',t=target(),live=routePoints(),d=routeLength(live);hud.hidden=!state.started||!t;
  const status=!t?'Choose a destination':arrival?'Arrived':route.status==='unreachable'?'No connected route — move to a road':`${d>=500?(d/1000).toFixed(1)+' km':Math.round(d)+' m'}`;
  const cue=turnCue(live),speed=Math.max(0,state.speed||0),eta=Math.max(1,Math.ceil(d/Math.max(4,speed||7)/60));
  hud.replaceChildren();if(t){const icon=document.createElement('strong');icon.className='nav-turn';icon.textContent=arrival?'✓':cue.icon;const detail=document.createElement('span');detail.className='nav-detail';const line=document.createElement('b');line.textContent=arrival?'Destination reached':route.status==='unreachable'?'Finding connected road':`${cue.text}${cue.distance>0?' · '+Math.round(cue.distance)+' m':''}`;const sub=document.createElement('small');sub.textContent=`${t.name} · ${status}${!arrival&&route.status==='ready'?' · ~'+eta+' min':''}`;detail.append(line,sub);hud.append(icon,detail);}
  document.body.classList.toggle('is-driving',!!state.driving);tools.querySelector('#map-route-status').textContent=t?`${t.name} · ${status}`:status;
  const road=world.roads.reduce((best,r)=>{const q=project([state.x,state.z],r),d=distance(q,[state.x,state.z]);return !best||d<best.d?{d,r}:best},null);street.textContent=road?.r[5]||'Kozhikode';document.getElementById('place-name').textContent='';
  const ctx=mini.getContext('2d'),cx=mini.width/2,cy=mini.height*.61;
  const desired=state.driving?250+Math.min(35,speed)*9:190;zoomSpan+=(desired-zoomSpan)*.12;
  if(smoothedYaw===null)smoothedYaw=state.yaw;smoothedYaw+=Math.atan2(Math.sin(state.yaw-smoothedYaw),Math.cos(state.yaw-smoothedYaw))*.24;
  const s=mini.width/zoomSpan,yaw=smoothedYaw,xy=p=>[cx+(p[0]-state.x)*s,cy+(p[1]-state.z)*s],rotXY=p=>{const x=(p[0]-state.x)*s,z=(p[1]-state.z)*s;return[cx+x*Math.cos(yaw)-z*Math.sin(yaw),cy+x*Math.sin(yaw)+z*Math.cos(yaw)]};
  ctx.fillStyle='#122327';ctx.fillRect(0,0,mini.width,mini.height);ctx.save();ctx.translate(cx,cy);ctx.rotate(yaw);ctx.translate(-cx,-cy);base(ctx,xy,s,true);ctx.shadowColor=color;ctx.shadowBlur=10;path(ctx,live,xy,color,5);ctx.restore();
  for(const poi of visiblePois()){const q=rotXY(poi.p);if(q[0]>16&&q[0]<mini.width-16&&q[1]>18&&q[1]<mini.height-18)glyph(ctx,poi.type,...q,10,poi.color);}
  const dest=custom?.p||state.target;if(dest){const q=rotXY(dest),dx=q[0]-cx,dy=q[1]-cy,k=Math.min(1,mini.width*.39/Math.max(1,Math.hypot(dx,dy)));glyph(ctx,custom?'pin':'star',cx+dx*k,cy+dy*k,12,color);}
  ctx.save();ctx.translate(cx,cy);ctx.rotate(-state.yaw+yaw);ctx.fillStyle='#80e8ff22';ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,65,-Math.PI*.70,-Math.PI*.30);ctx.closePath();ctx.fill();ctx.restore();arrow(ctx,[cx,cy],state.yaw-yaw,13);
  ctx.fillStyle='#f7fbff';ctx.font='700 17px system-ui';const nx=cx+Math.sin(yaw)*(mini.width*.40),ny=cy-Math.cos(yaw)*(mini.height*.46);ctx.fillText('N',Math.max(12,Math.min(mini.width-24,nx-5)),Math.max(20,Math.min(mini.height-12,ny)));
  ctx.fillStyle='#0a171dd9';ctx.fillRect(0,mini.height-28,mini.width,28);ctx.fillStyle='#dffaf1';ctx.font='600 14px system-ui';ctx.fillText(state.driving?`${Math.round(speed*3.6)} KM/H`:'ON FOOT',12,mini.height-10);ctx.textAlign='right';ctx.fillStyle=color;ctx.fillText(t?status:'FREE ROAM',mini.width-12,mini.height-10);ctx.textAlign='left';
  if(!state.mapOpen)return;
  const map=full.getContext('2d');base(map,fullXY,scale);path(map,live,fullXY,color,6);
  const labels=[],ordered=visiblePois().slice().sort((a,b)=>(a.name===custom?.name?-3:a.name==='EMS Corporation Stadium'?-2:a.category==='New landmarks'?-1:0)-(b.name===custom?.name?-3:b.name==='EMS Corporation Stadium'?-2:b.category==='New landmarks'?-1:0));
  for(const poi of ordered){const q=fullXY(poi.p);glyph(map,poi.type,...q,poi.name==='EMS Corporation Stadium'?17:12,poi.color);}
  map.font='600 13px system-ui';
  for(const poi of ordered){const q=fullXY(poi.p),width=Math.min(238,map.measureText(poi.name).width+10),height=19;let box=null;
   const candidates=[];for(let dy of[0,-22,22,-44,44,-66,66,-88,88])for(const side of[1,-1])candidates.push([q[0]+(side===1?20:-width-20),q[1]-8+dy,width,height]);
   box=candidates.find(([x,y,w,h])=>x>=8&&y>=8&&x+w<full.width-8&&y+h<full.height-8&&!labels.some(([a,b,c,d])=>x<a+c+4&&x+w+4>a&&y<b+d+2&&y+h+2>b));
   if(!box)continue;labels.push(box);const[x,y,w,h]=box;map.beginPath();map.moveTo(...q);map.lineTo(Math.max(x,Math.min(x+w,q[0])),y+h/2);map.strokeStyle=poi.color+'88';map.lineWidth=1;map.stroke();map.fillStyle='#102126df';map.fillRect(x,y,w,h);map.fillStyle=poi.name==='EMS Corporation Stadium'?'#d8ffb0':'#f1f8fa';map.fillText(poi.name,x+4,y+14,w-7);
  }
  if(state.target){const p=fullXY(state.target),pulse=18+Math.sin(performance.now()/220)*2;glyph(map,'star',...p,pulse,'#ffe277');}
  if(custom)glyph(map,'pin',...fullXY(custom.p),17,'#ff77c7');arrow(map,fullXY([state.x,state.z]),state.yaw,15);
 }
 let worldRefresh;
 window.addEventListener('mv-scene-changed',()=>{clearTimeout(worldRefresh);worldRefresh=setTimeout(()=>{const fresh=JSON.parse(wasm.map_world());world.roads=fresh.roads;world.buildings=fresh.buildings;graph=buildRoadGraph(world.roads,world.buildings);debug.graph=graph;window.__adminRoads=world.roads;lastTarget=null;lastStart=null;},180);});
 let last=0;function tick(now){if(now-last>90){last=now;state=JSON.parse(wasm.navigation_state());updateRoute(now);draw();}requestAnimationFrame(tick);}requestAnimationFrame(tick);
 return debug;
}

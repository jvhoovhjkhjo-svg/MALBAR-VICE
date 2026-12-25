// Routing uses the Rust world's authoritative road centerlines/widths, not a second grid.
export const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
export function project(p,r){const dx=r[2]-r[0],dz=r[3]-r[1],t=Math.max(0,Math.min(1,((p[0]-r[0])*dx+(p[1]-r[1])*dz)/(dx*dx+dz*dz)));return [r[0]+dx*t,r[1]+dz*t];}
export function segmentClear(a,b,buildings,pad=.8){
 for(const [x,z,hx,hz]of buildings){let lo=0,hi=1;const min=[x-hx-pad,z-hz-pad],max=[x+hx+pad,z+hz+pad];let hit=true;for(let j=0;j<2;j++){const d=b[j]-a[j];if(Math.abs(d)<1e-7){if(a[j]<min[j]||a[j]>max[j]){hit=false;break;}}else{let u=(min[j]-a[j])/d,v=(max[j]-a[j])/d;if(u>v)[u,v]=[v,u];lo=Math.max(lo,u);hi=Math.min(hi,v);if(lo>hi){hit=false;break;}}}if(hit)return false;}return true;
}
export function buildRoadGraph(roads,buildings=[]){
 const points=[],adj=[],ids=new Map(),onRoad=roads.map(()=>[]);
 function node(p){const k=p.map(x=>x.toFixed(3)).join(',');if(ids.has(k))return ids.get(k);const id=points.length;ids.set(k,id);points.push(p);adj.push([]);return id;}
 roads.forEach((r,i)=>{onRoad[i].push(node([r[0],r[1]]),node([r[2],r[3]]));});
 for(let i=0;i<roads.length;i++)for(let j=i+1;j<roads.length;j++){
  const a=roads[i],b=roads[j],ax=a[2]-a[0],az=a[3]-a[1],bx=b[2]-b[0],bz=b[3]-b[1],den=ax*bz-az*bx;
  if(Math.abs(den)<1e-9)continue;
  const dx=b[0]-a[0],dz=b[1]-a[1],t=(dx*bz-dz*bx)/den,u=(dx*az-dz*ax)/den;
  if(t>=-1e-5&&t<=1.00001&&u>=-1e-5&&u<=1.00001){const id=node([a[0]+ax*t,a[1]+az*t]);onRoad[i].push(id);onRoad[j].push(id);}

 }
 function edge(a,b){const d=distance(points[a],points[b]);if(d>.001&&segmentClear(points[a],points[b],buildings)){adj[a].push([b,d]);adj[b].push([a,d]);}}
 onRoad.forEach((list,i)=>{const r=roads[i],dx=r[2]-r[0],dz=r[3]-r[1];list.sort((a,b)=>(points[a][0]-points[b][0])*dx+(points[a][1]-points[b][1])*dz);for(let j=1;j<list.length;j++)edge(list[j-1],list[j]);});
 return {points,adj,onRoad,roads,buildings};
}
// Local visibility detour for endpoints behind compound walls or shop corners.
// The street graph remains authoritative; this only joins an endpoint to a street.
function localConnector(a,b,buildings){
 const pad=.3,extra=28,minX=Math.min(a[0],b[0])-extra,maxX=Math.max(a[0],b[0])+extra,minZ=Math.min(a[1],b[1])-extra,maxZ=Math.max(a[1],b[1])+extra;
 const near=buildings.filter(([x,z,hx,hz])=>x+hx>=minX&&x-hx<=maxX&&z+hz>=minZ&&z-hz<=maxZ);
 if(segmentClear(a,b,near,pad))return [a,b];
 const pts=[a,b];for(const[x,z,hx,hz]of near)for(const sx of[-1,1])for(const sz of[-1,1]){const p=[x+sx*(hx+pad+.06),z+sz*(hz+pad+.06)];if(p[0]<minX||p[0]>maxX||p[1]<minZ||p[1]>maxZ)continue;if(segmentClear(p,p,near,pad))pts.push(p);}
 const cost=pts.map(()=>Infinity),prev=pts.map(()=>-1),done=new Set();cost[0]=0;
 for(let step=0;step<pts.length;step++){let u=-1;for(let i=0;i<pts.length;i++)if(!done.has(i)&&(u<0||cost[i]<cost[u]))u=i;if(u<0||!Number.isFinite(cost[u])||u===1)break;done.add(u);for(let v=0;v<pts.length;v++){if(done.has(v))continue;const alt=cost[u]+distance(pts[u],pts[v]);if(alt>=cost[v]||!segmentClear(pts[u],pts[v],near,pad))continue;cost[v]=alt;prev[v]=u;}}
 if(!Number.isFinite(cost[1]))return null;const result=[];for(let i=1;i!==-1;i=prev[i])result.push(pts[i]);return result.reverse();
}
export function planRoute(graph,start,end){
 const {roads,buildings}=graph,points=graph.points.slice(),adj=graph.adj.map(a=>a.slice());
 function attach(p){const id=points.length;points.push(p);adj.push([]);
  const candidates=roads.map((r,i)=>({i,q:project(p,r)})).sort((a,b)=>distance(p,a.q)-distance(p,b.q));let attached=0;
  for(const {i,q}of candidates){if(!segmentClear(p,q,buildings,.25))continue;
   const nodes=graph.onRoad[i].slice().sort((a,b)=>distance(points[a],q)-distance(points[b],q));let connections=0;
   for(const n of nodes){if(!segmentClear(q,points[n],buildings,.6))continue;const cost=distance(p,q)+distance(q,points[n]);const via=points.length;points.push(q);adj.push([[id,distance(p,q)],[n,distance(q,points[n])]]);adj[id].push([via,distance(p,q)]);adj[n].push([via,distance(q,points[n])]);if(++connections>=2)break;}
   if(connections&&++attached>=3)break;
  }
  if(!attached){for(const{i,q}of candidates.slice(0,8)){const path=localConnector(p,q,buildings);if(!path)continue;const nodes=graph.onRoad[i].slice().sort((a,b)=>distance(points[a],q)-distance(points[b],q));const n=nodes.find(n=>segmentClear(q,points[n],buildings,.3));if(n===undefined)continue;let previous=id;for(const part of path.slice(1)){const next=points.length;points.push(part);adj.push([]);const d=distance(points[previous],part);adj[previous].push([next,d]);adj[next].push([previous,d]);previous=next;}const d=distance(q,points[n]);adj[previous].push([n,d]);adj[n].push([previous,d]);break;}}
  return id;
 }
 const s=attach(start),t=attach(end),cost=Array(points.length).fill(Infinity),prev=Array(points.length).fill(-1),done=new Set();cost[s]=0;
 for(let step=0;step<points.length;step++){let u=-1;for(let i=0;i<points.length;i++)if(!done.has(i)&&(u<0||cost[i]<cost[u]))u=i;if(u<0||!Number.isFinite(cost[u])||u===t)break;done.add(u);for(const [v,w]of adj[u])if(cost[u]+w<cost[v]){cost[v]=cost[u]+w;prev[v]=u;}}
 if(!Number.isFinite(cost[t]))return {points:[],distance:Infinity,status:'unreachable'};
 const route=[];for(let u=t;u!==-1;u=prev[u])route.push(points[u]);route.reverse();const clean=route.filter((p,i)=>!i||distance(p,route[i-1])>.1);
 return {points:clean,distance:cost[t],status:'ready'};
}
export function routeLength(points){return points.reduce((s,p,i)=>s+(i?distance(points[i-1],p):0),0);}

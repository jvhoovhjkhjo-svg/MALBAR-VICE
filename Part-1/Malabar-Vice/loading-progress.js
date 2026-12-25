// Bounded download scheduling, versioned on-device cache and honest byte progress.
const byPath=new Map(),jobs=new Map(),fallback=new Map(),queue=[];
let active=0,cache=null,manifest=null,downloaded=0,total=0,network=0,cacheBytes=0,scheduled=false;
const $=id=>document.getElementById(id);
const paint=()=>{scheduled=false;const pct=total?Math.min(100,Math.floor(downloaded/total*100)):0;const bar=$('boot-progress');if(bar){bar.style.width=total?pct+'%':'12%';bar.parentElement.setAttribute('aria-valuenow',String(pct));bar.parentElement.classList.toggle('indeterminate',!total)}if($('boot-percent'))$('boot-percent').textContent=total?pct+'%':'…';if($('boot-bytes'))$('boot-bytes').textContent=total?`${(downloaded/1e6).toFixed(1)} / ${(total/1e6).toFixed(1)} MB${cacheBytes?' · cached '+(cacheBytes/1e6).toFixed(1)+' MB':''}`:'Preparing asset list';};
function update(){if(!scheduled){scheduled=true;setTimeout(paint,60)}}
export function setStage(text){if($('loading'))$('loading').textContent=text;}
export const yieldToBrowser=()=>new Promise(r=>setTimeout(r,0));
async function retrieve(entry){
 const url=new URL(entry.url,location.href);let cached=cache?await cache.match(url):null;
 if(cached){downloaded+=entry.bytes;cacheBytes+=entry.bytes;update();return;}
 const response=await fetch(url,{cache:'default'});if(!response.ok)throw Error(`Missing asset (${response.status}): ${entry.url}`);
 const chunks=[];let bytes=0;const reader=response.body?.getReader();
 if(reader){for(;;){const{done,value}=await reader.read();if(done)break;chunks.push(value);bytes+=value.byteLength;downloaded+=value.byteLength;network+=value.byteLength;update();}}
 else{const data=new Uint8Array(await response.arrayBuffer());chunks.push(data);bytes=data.length;downloaded+=bytes;network+=bytes;update();}
 // Manifest sizes are the stored body sizes. Compressed files must not have Content-Encoding:gzip.
 const blob=new Blob(chunks,{type:response.headers.get('Content-Type')||'application/octet-stream'});
 if(bytes!==entry.bytes)throw Error('Asset size mismatch; refresh the page or check hosting compression: '+entry.url);
 const stored=new Response(blob,{headers:{'Content-Type':blob.type}});
 if(cache){try{await cache.put(url,stored);return;}catch{ /* quota/private mode: hold only until consumed */ }}
 fallback.set(entry.url,blob);
}
function pump(){while(active<3&&queue.length){const job=queue.shift();active++;retrieve(job.entry).then(job.resolve,job.reject).finally(()=>{active--;pump()})}}
function ensure(entry,priority=false){let job=jobs.get(entry.url);if(!job){let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});promise.catch(()=>{});job={entry,promise,resolve,reject};jobs.set(entry.url,job);if(priority)queue.unshift(job);else queue.push(job);pump();}else if(priority){const index=queue.indexOf(job);if(index>=0){queue.splice(index,1);queue.unshift(job)}}return job.promise;}
export async function beginLoading(){
 window.__bootMetrics={started:performance.now(),networkBytes:0,cacheBytes:0};
 try{const response=await fetch('./boot-assets.json',{cache:'no-store'});if(!response.ok)throw Error('No release manifest');manifest=await response.json();if(!Array.isArray(manifest.assets))throw Error('Invalid manifest');for(const entry of manifest.assets){byPath.set(new URL(entry.source,location.href).pathname,entry);total+=entry.bytes;}
  try{cache=await caches.open('malabar-assets-'+manifest.version)}catch{}
  // On browsers without disk caching, do not preload an entire scene into JS memory.
  if(cache)for(const entry of manifest.assets)ensure(entry);
 }catch{manifest=null;setStage('Preparing engine…');}update();
}
export async function assetFetch(input,options){
 const url=new URL(input,document.baseURI),entry=byPath.get(url.pathname);
 if(!entry)return fetch(input,options);
 await ensure(entry,true);const rawUrl=new URL(entry.url,location.href);let response;
 const blob=fallback.get(entry.url);if(blob){response=new Response(blob,{headers:{'Content-Type':blob.type}});fallback.delete(entry.url)}else if(cache)response=await cache.match(rawUrl);
 if(!response){response=await fetch(rawUrl);if(!response.ok)throw Error('Asset unavailable: '+entry.url);}
 if(entry.gzip){if(typeof DecompressionStream==='undefined')throw Error('Please update your browser: streaming decompression is required.');return new Response(response.body.pipeThrough(new DecompressionStream('gzip')),{headers:{'Content-Type':entry.source.endsWith('.wasm')?'application/wasm':'application/octet-stream'}})}return response;
}
export function finishLoading(){fallback.clear();setStage('Ready — welcome to Kozhikode');const metrics=window.__bootMetrics||{};Object.assign(metrics,{ready:performance.now(),networkBytes:network,cacheBytes,totalBytes:total});window.__bootMetrics=metrics;if($('boot-screen'))$('boot-screen').hidden=true;}
export function failLoading(error){setStage('Could not load: '+error.message);if($('boot-retry'))$('boot-retry').hidden=false;if($('boot-tip'))$('boot-tip').textContent='Check your connection, then retry. Your save has not been changed.';}
window.addEventListener('DOMContentLoaded',()=>{$('boot-retry')?.addEventListener('click',()=>location.reload())});

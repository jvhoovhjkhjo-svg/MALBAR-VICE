import {assetFetch} from './asset-fetch.js';
export async function loadJeep(wasm){try{
 const b=new URL('./assets/police/',import.meta.url);
 const [meta,buf]=await Promise.all([assetFetch(new URL('jeep.json',b)).then(r=>r.json()),assetFetch(new URL('jeep.bin',b)).then(r=>r.arrayBuffer())]);
 const get=p=>new Float32Array(buf.slice(p.offset,p.offset+p.length));
 wasm.upload_jeep(get(meta.parts.find(p=>p.name==='body')));
 for(const w of meta.parts)if(w.name!=='body')wasm.upload_vehicle_wheel(13,get(w),new Float32Array(w.hub),w.radius,w.front);
}catch(e){console.error('Jeep loading failed',e)}}

import {uploadVehicleMaterials} from './vehicle-materials.js?v=1';
import {assetFetch} from './asset-fetch.js';
// Offline-prepared supplied GLB, uploaded into the existing Rust/WebGL renderer.
export async function loadBus(wasm){
 try{
 const base=new URL('./assets/bus/',import.meta.url);
 const responses=await Promise.all(['ksrtc-axle-v1.json','ksrtc-axle-v1.bin','ksrtc-texture.png'].map(f=>assetFetch(new URL(f,base))));
 if(responses.some(r=>!r.ok))throw Error('KSRTC asset missing');
 const [meta,buffer,bitmap]=await Promise.all([responses[0].json(),responses[1].arrayBuffer(),responses[2].blob().then(b=>createImageBitmap(b))]);
 const c=document.createElement('canvas');c.width=c.height=Math.max(bitmap.width,bitmap.height);const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(bitmap,0,0,c.width,c.height);bitmap.close();ctx.fillStyle='#fff';ctx.fillRect(0,0,Math.ceil(c.width*.025),Math.ceil(c.height*.025));
 wasm.upload_bus(new Float32Array(buffer,0,meta.bodyByteLength/4),ctx.getImageData(0,0,c.width,c.height).data,c.width);
 for(const w of meta.wheels){const data=new Float32Array(buffer,w.byteOffset,w.byteLength/4).slice();for(let i=0;i<data.length;i+=11)for(let k=0;k<3;k++)data[i+k]+=w.hub[k];wasm.upload_vehicle_wheel(11,data,new Float32Array(w.hub),w.radius,w.front);}
 uploadVehicleMaterials(wasm,11,ctx.getImageData(0,0,c.width,c.height).data,c.width);
 return {...meta,loaded:true};
 }catch(error){console.error('KSRTC loading failed:',error);return{loaded:false,error:String(error)}}
}

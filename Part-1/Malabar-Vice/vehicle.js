import {uploadVehicleMaterials} from './vehicle-materials.js?v=1';
import {assetFetch} from './asset-fetch.js';
// One shared material atlas; ten independently measured and oriented passenger models.
export async function loadVehicle(wasm){
 try{
 const base=new URL('./assets/vehicle/',import.meta.url),responses=await Promise.all(['fleet-axle-v2.json','passenger-cars-axle-v2.bin','passenger-textures-axle-v2.png'].map(f=>assetFetch(new URL(f,base))));
 if(responses.some(r=>!r.ok))throw Error('Passenger fleet asset missing');
 const [meta,buffer,bitmap]=await Promise.all([responses[0].json(),responses[1].arrayBuffer(),responses[2].blob().then(b=>createImageBitmap(b,{premultiplyAlpha:'none',colorSpaceConversion:'none'}))]);
 const canvas=document.createElement('canvas');canvas.width=canvas.height=bitmap.width;const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(bitmap,0,0);bitmap.close();const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data;
 for(const v of meta.variants){
  const all=new Float32Array(buffer,v.byteOffset,v.byteLength/4);
  wasm.upload_vehicle(all.subarray(0,(v.bodyVertices??v.vertices)*11),v.index===0?pixels:new Uint8Array(),canvas.width);
  for(const w of v.wheels||[])wasm.upload_vehicle_wheel(v.index,all.subarray(w.start*11,(w.start+w.count)*11),new Float32Array(w.hub),w.radius,w.front);
 }
 uploadVehicleMaterials(wasm,0,pixels,canvas.width);
 return {...meta,loaded:true};
 }catch(error){console.warn('Passenger models unavailable; retaining built-in vehicles.',error);return {loaded:false,error:String(error)};}
}

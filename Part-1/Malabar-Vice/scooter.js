import {uploadVehicleMaterials} from './vehicle-materials.js?v=1';
import {assetFetch} from './asset-fetch.js';
export async function loadScooter(wasm){
 const base='./assets/scooter/';const [meta,buffer,blob]=await Promise.all([assetFetch(base+'vespa.json').then(r=>r.json()),assetFetch(base+'vespa-axle-v1.bin').then(r=>r.arrayBuffer()),assetFetch(base+'vespa.png').then(r=>r.blob())]);
 const im=await createImageBitmap(blob,{premultiplyAlpha:'none',colorSpaceConversion:'none'});const c=document.createElement('canvas');c.width=c.height=1024;const ctx=c.getContext('2d');ctx.drawImage(im,0,0);im.close();
 for(let i=0;i<meta.parts.length;i++){const p=meta.parts[i],vertices=new Float32Array(buffer,p.byteOffset,p.byteLength/4);if(i===0)wasm.upload_scooter(vertices,ctx.getImageData(0,0,1024,1024).data,1024);else wasm.upload_vehicle_wheel(10,vertices,new Float32Array(p.hub),p.radius,p.front);}
 uploadVehicleMaterials(wasm,10,ctx.getImageData(0,0,1024,1024).data,1024);
 const rider=await assetFetch(base+'rider-v2.bin').then(r=>r.arrayBuffer());wasm.upload_scooter_rider(new Float32Array(rider));
 return {...meta,loaded:true,riderPose:'scooter-specific'};
}

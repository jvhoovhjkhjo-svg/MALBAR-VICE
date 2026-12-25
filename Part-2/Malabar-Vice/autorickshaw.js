import {uploadVehicleMaterials} from './vehicle-materials.js?v=1';
import {assetFetch} from './asset-fetch.js';
// Partition the supplied mesh without deleting, simplifying or changing any vertex attributes.
export function splitAutoWheels(vertices,parts){
 if(vertices.length%33||parts.triangleCount!==vertices.length/33||!Array.isArray(parts.wheels)||parts.wheels.length!==3)throw Error('Auto wheel descriptor mismatch');
 const tags=new Uint8Array(parts.triangleCount),counts=[0,0,0,0];
 parts.wheels.forEach((w,i)=>{for(const [start,n]of w.triangles){if(!Number.isInteger(start)||!Number.isInteger(n)||start<0||n<1||start+n>tags.length)throw Error('Invalid auto wheel range');for(let j=start;j<start+n;j++){if(tags[j])throw Error('Duplicate auto triangle');tags[j]=i+1;}}});
 for(const t of tags)counts[t]++;const arrays=counts.map(n=>new Float32Array(n*33)),offset=[0,0,0,0];for(let i=0;i<tags.length;i++){const t=tags[i];arrays[t].set(vertices.subarray(i*33,i*33+33),offset[t]);offset[t]+=33;}return {body:arrays[0],wheels:arrays.slice(1),triangles:counts};
}
export async function loadAutorickshaw(wasm){
 const base='./assets/autorickshaw/';const [buffer,bitmap,parts]=await Promise.all([assetFetch(base+'auto.bin').then(r=>{if(!r.ok)throw Error('Auto geometry');return r.arrayBuffer()}),assetFetch(base+'auto.png').then(r=>r.blob()).then(b=>createImageBitmap(b,{premultiplyAlpha:'none',colorSpaceConversion:'none'})),assetFetch(base+'wheel-parts.json').then(r=>{if(!r.ok)throw Error('Auto wheel descriptor');return r.json()})]);
 const c=document.createElement('canvas');c.width=c.height=bitmap.width;const ctx=c.getContext('2d');ctx.drawImage(bitmap,0,0);bitmap.close();const split=splitAutoWheels(new Float32Array(buffer),parts);wasm.upload_autorickshaw(split.body,ctx.getImageData(0,0,c.width,c.height).data,c.width);
 split.wheels.forEach((v,i)=>{const p=parts.wheels[i];wasm.upload_vehicle_wheel(12,v,new Float32Array(p.hub),p.radius,p.front)});
 uploadVehicleMaterials(wasm,12,ctx.getImageData(0,0,c.width,c.height).data,c.width);
 return {loaded:true,source:'User supplied autorickshaw_3d_model_free.glb',animatedWheels:3,triangleCounts:split.triangles};
}

import {assetFetch} from './asset-fetch.js';
// Original City Pack 8, converted offline into material batches. Existing Rust engine.
export async function loadCityPack(wasm){
 const base=new URL('./assets/city-pack/',import.meta.url);
 const response=await assetFetch(new URL('manifest.json',base));if(!response.ok)throw Error('City pack manifest');const manifest=await response.json();
 const slots=wasm.city_pack_slots(),used=new Set();for(let i=0;i<slots.length;i+=7)used.add(slots[i]);
 const pieces=manifest.pieces.filter(p=>used.has(p.id)),materials=[...new Set(pieces.map(p=>p.material))],layers=new Map();
 const [geometryResponse,imageResponse]=await Promise.all(['geometry.bin','textures.jpg'].map(f=>assetFetch(new URL(f,base))));if(!geometryResponse.ok||!imageResponse.ok)throw Error('City pack bundle missing');
 const [geometry,image]=await Promise.all([geometryResponse.arrayBuffer(),imageResponse.blob().then(b=>createImageBitmap(b,{premultiplyAlpha:'none',colorSpaceConversion:'none'}))]);
 const c=document.createElement('canvas');c.width=c.height=256;const ctx=c.getContext('2d',{willReadFrequently:true});
 for(const id of materials){ctx.clearRect(0,0,256,256);ctx.drawImage(image,id%10*256,Math.floor(id/10)*256,256,256,0,0,256,256);layers.set(id,wasm.upload_pack_texture(ctx.getImageData(0,0,256,256).data,256));}image.close();
 for(const p of pieces)wasm.upload_pack_piece(new Float32Array(geometry,p.byteOffset,p.byteLength/4),layers.get(p.material),p.id);
 return {plots:slots.length/7,sourceGroups:used.size,batches:pieces.length,textures:materials.length,source:'city_pack_8.glb',groundY:0};
}

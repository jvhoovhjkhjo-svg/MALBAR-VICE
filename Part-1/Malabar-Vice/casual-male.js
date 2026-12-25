import {assetFetch} from './asset-fetch.js';
export async function loadCasualMale(wasm){
 const root=new URL('./assets/casual-male/',import.meta.url),get=async f=>{const r=await assetFetch(new URL(f,root));if(!r.ok)throw Error('Casual Male missing '+f);return r};
 const [manifest,vertices,skin,frames,jump,rider,autoPose,albedo]=await Promise.all([get('manifest.json').then(r=>r.json()),...['vertices.bin','skin.bin','frames.bin','jump.bin','scooter.bin','auto-pose.bin'].map(f=>get(f).then(r=>r.arrayBuffer()).then(b=>new Float32Array(b))),get('albedo.png').then(r=>r.blob()).then(b=>createImageBitmap(b,{premultiplyAlpha:'none',colorSpaceConversion:'none'}))]);
 const c=document.createElement('canvas');c.width=c.height=albedo.width;const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(albedo,0,0);wasm.replace_player(vertices,ctx.getImageData(0,0,c.width,c.height).data,c.width,skin,frames);albedo.close();wasm.casual_male_setup(jump);wasm.upload_scooter_rider(rider);wasm.upload_auto_pose(autoPose);
 // No old-character bone palettes or procedural clothing are applied to this model.
 window.showWardrobe=open=>{document.getElementById('wardrobe').classList.toggle('hidden',!open);if(open){document.getElementById('ward-cash').textContent='CASUAL MALE';document.querySelector('.ward-note').textContent='Original included outfit · animated CGTrader model';document.getElementById('ward-tabs').innerHTML='';document.getElementById('ward-options').innerHTML='<p>Original outfit equipped. This model does not include interchangeable outfits.</p>';document.getElementById('ward-msg').textContent='Idle / Walk / Run / Jump / Sit from the original FBX';wasm.qa_render();}};
 window.__casualMale={ready:true,...manifest};return window.__casualMale;
}

import {assetFetch} from './asset-fetch.js';
// GPU skinning in the preserved Rust/WebGL renderer, not a separate Three.js scene.
export async function loadCharacters(wasm){
 const base=new URL('./assets/characters/',import.meta.url);
 const [manifestResponse,bufferResponse,playerResponse,npcResponse]=await Promise.all(['manifest.json','characters.bin','player.png','npc-textures.png'].map(f=>assetFetch(new URL(f+'?v=cali-hero-original-1',base))));
 if([manifestResponse,bufferResponse,playerResponse,npcResponse].some(r=>!r.ok))throw Error('Character bundle missing');
 const [manifest,buffer,player,npcs]=await Promise.all([manifestResponse.json(),bufferResponse.arrayBuffer(),playerResponse.blob().then(b=>createImageBitmap(b,{premultiplyAlpha:'none',colorSpaceConversion:'none'})),npcResponse.blob().then(b=>createImageBitmap(b,{premultiplyAlpha:'none',colorSpaceConversion:'none'}))]);

 const c=document.createElement('canvas');
 for(let i=0;i<manifest.length;i++){
  const loading=document.getElementById('loading');if(loading)loading.textContent=`Loading citizens ${i+1} / ${manifest.length}…`;
  const item=manifest[i],size=i?512:player.width;c.width=c.height=size;const ctx=c.getContext('2d',{willReadFrequently:true});
  if(i)ctx.drawImage(npcs,(i-1)%4*512,Math.floor((i-1)/4)*512,512,512,0,0,512,512);else ctx.drawImage(player,0,0);
  const view=ext=>new Float32Array(buffer,item.buffers[ext][0],item.buffers[ext][1]/4);wasm.upload_character(view('bin'),ctx.getImageData(0,0,size,size).data,size,view('skin'),view('rig'));
  await new Promise(resolve=>setTimeout(resolve,0));
 }
 const punch=await assetFetch(new URL('player-punch-v1.bin',base)).then(r=>{if(!r.ok)throw Error('Punch animation missing');return r.arrayBuffer()});wasm.upload_punch_pose(new Float32Array(punch));
 const talk=await assetFetch(new URL('talking-v1.bin',base)).then(r=>{if(!r.ok)throw Error('Talk animation missing');return r.arrayBuffer()});wasm.upload_talk_poses(new Float32Array(talk));
 player.close();npcs.close();return {models:wasm.character_status(),player:manifest[0].name,npcVariants:manifest.length-1,playerHeight:2.15,npcHeightRange:[2.0,2.15],animation:'16-joint GPU skinning; grounded Idle/Walk/Run, Drive; per-actor 0.15s blend smoothing'};
}

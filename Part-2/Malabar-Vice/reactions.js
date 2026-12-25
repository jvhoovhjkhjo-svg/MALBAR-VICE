// One compact bubble, one generated Malayalam performance. No duplicate toast or synth.
export function installReactions(){
 document.getElementById('reaction-toast')?.remove();const bubble=document.getElementById('speech');
 const status={available:false,language:'ml-IN',source:'bundled AI-generated audio',played:0,last:null,error:null,clips:0,muted:false,speechCooldown:5,perNpcCooldown:8};window.__reactionVoice=status;window.__reactionSpeaking=false;
 const clips=new Map();let current=null,last=-Infinity;
 const ready=fetch('./assets/audio/reactions/short-dialogues.json',{cache:'no-store'}).then(r=>{if(!r.ok)throw Error('Dialogue manifest unavailable');return r.json()}).then(rows=>{for(const r of rows){const audio=new Audio(new URL(r.url,document.baseURI));audio.preload='auto';audio.volume=.85;clips.set(r.text,{...r,audio});}status.available=true;status.clips=rows.length;return rows;}).catch(e=>{status.error=String(e);return []});
 status.ready=ready;status.setMuted=value=>{status.muted=!!value;if(current)current.muted=status.muted;};
 window.__stopReactionAudio=()=>{if(current){current.pause();current.currentTime=0;}window.__reactionSpeaking=false;};
 function release(){window.__reactionSpeaking=false;}
 async function react(){const text=bubble.textContent.trim(),now=performance.now();if(!bubble.classList.contains('show')||!text||now-last<5000||window.__reactionSpeaking)return;const clip=clips.get(text);if(!clip)return;
  last=now;window.__reactionSpeaking=true;status.last={text,kind:clip.kind,url:clip.url,time:now};current=clip.audio;current.currentTime=0;current.muted=status.muted;current.onended=release;current.onerror=()=>{status.error='Audio load failed';release();};
  try{await current.play();status.played++;status.error=null;}catch(e){status.error=String(e);release();}
 }
 new MutationObserver(react).observe(bubble,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});
 document.getElementById('play-btn')?.addEventListener('click',()=>{const first=clips.values().next().value?.audio;if(first){first.muted=true;first.play()?.then(()=>{first.pause();first.currentTime=0;first.muted=status.muted;}).catch(()=>{});}});
 const mute=document.createElement('button');mute.id='dialogue-mute';mute.type='button';mute.textContent='VOICE ON';mute.title='Toggle Malayalam reaction dialogue';mute.setAttribute('aria-pressed','false');mute.onclick=()=>{status.setMuted(!status.muted);mute.textContent=status.muted?'VOICE OFF':'VOICE ON';mute.setAttribute('aria-pressed',String(status.muted));};document.body.append(mute);
}

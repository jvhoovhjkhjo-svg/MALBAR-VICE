import {resolveConversation} from './StoryConversations.js?v=character-context-3';
import {createMissionManager} from './MissionManager.js?v=character-context-3';
export async function installDialogue(wasm){
 const manager=await createMissionManager(wasm),style=document.createElement('style');
 style.textContent=`#story-card{box-sizing:border-box;position:fixed;left:22px;top:24%;width:min(330px,42vw);padding:21px;border:1px solid #cfaa5b55;border-radius:16px;background:#10171aeb;color:#f5eddb;z-index:65;box-shadow:0 12px 50px #0007;font-family:system-ui}#story-card[hidden],#story-talk[hidden],.story-tag[hidden],#story-bubble[hidden]{display:none!important}#story-card h2{margin:4px 0 6px;font-size:23px}#story-role{color:#d7b971;font-size:10px;letter-spacing:2px}#story-objective{font-size:12px;color:#bbb9ad;line-height:1.6;margin:12px 0}#story-card button{display:block;text-align:left;width:100%;padding:12px;margin:7px 0;border:1px solid #ffffff18;border-radius:8px;background:#ffffff06;color:#eee8da;cursor:pointer;font:13px system-ui}#story-card button:hover,#story-card button:focus{background:#d6ab452b;border-color:#deb964;color:#ffdf91;outline:none}#story-card button b{color:#e8c675;padding-right:9px}#story-talk{position:fixed;left:50%;bottom:115px;transform:translateX(-50%);border:1px solid #dabc69;background:#121b20e8;color:#f2d38d;border-radius:8px;padding:12px 20px;z-index:64;cursor:pointer;font:600 14px system-ui}.story-tag{position:fixed;transform:translate(-50%,-100%);pointer-events:none;color:#ffe09b;background:#10171bd4;border:1px solid #cfaa5b55;border-radius:5px;padding:5px 8px;font:600 11px system-ui;white-space:nowrap;z-index:42}.story-tag small{display:block;color:#b3b6b2;font-size:8px;letter-spacing:1px;margin-top:3px}#story-bubble{position:fixed;max-width:290px;transform:translate(-50%,-125%);background:#f5eddb;color:#1a2428;border-radius:12px;padding:12px 15px;z-index:66;font:500 14px/1.6 system-ui;box-shadow:0 6px 25px #0005;pointer-events:none}#story-bubble:after{content:'';position:absolute;bottom:-8px;left:50%;border-width:8px 7px 0;border-style:solid;border-color:#f5eddb transparent transparent}#story-voice-note{font:10px/1.5 system-ui;color:#9caaa9}@media(max-width:650px){#story-card{left:10px;top:20%;padding:12px;width:42vw}#story-card h2{font-size:18px}#story-card button{font-size:11px;padding:9px}#story-bubble{max-width:190px;font-size:12px}}`;
 document.head.append(style);
 const card=document.createElement('section');card.id='story-card';card.hidden=true;card.innerHTML='<div id="story-role"></div><h2 id="story-name"></h2><p id="story-objective"></p><div id="story-choices"></div><p id="story-voice-note">Malayalam dialogue · 1–4 to choose · Esc to leave</p>';document.body.append(card);
 const bubble=document.createElement('div');bubble.id='story-bubble';bubble.hidden=true;document.body.append(bubble);
 const prompt=document.createElement('button');prompt.id='story-talk';prompt.hidden=true;document.body.append(prompt);
 const tags=manager.config.characters.map(c=>{const e=document.createElement('div');e.className='story-tag';e.hidden=true;e.innerHTML=`E · ${c.name}<small>${c.role}</small>`;document.body.append(e);return e});
 let state=null,near=null,active=-1,current=null,token=0,bubbleUntil=0,closing=null,conversation=null;
 const voice={played:0,last:null,error:null};window.__storyVoice=voice;
 function stopAudio(){token++;if(current){current.pause();current.currentTime=0;current=null;}window.speechSynthesis?.cancel?.();window.__reactionSpeaking=false;window.__stopReactionAudio?.();}
 function speak(entry){stopAudio();clearTimeout(closing);const {text,audio:key}=entry;bubble.textContent=text;bubble.hidden=false;bubbleUntil=performance.now()+Math.max(7500,text.length*45);window.__reactionSpeaking=true;const mine=token;
  if(!key){voice.last=null;voice.error=null;voice.unrecorded=true;window.__reactionSpeaking=false;document.getElementById('story-voice-note').textContent='Text dialogue · this line has no bundled voice yet';return;}
  voice.unrecorded=false;document.getElementById('story-voice-note').textContent=`Malayalam ${conversation?.character.gender||''} voice · 1–4 to choose`;
  current=new Audio(new URL(`./assets/audio/story/${key}.mp3`,document.baseURI));current.onloadedmetadata=()=>{if(mine===token)bubbleUntil=performance.now()+Math.max(7500,current.duration*1000+800);};current.volume=.88;current.muted=!!window.__reactionVoice?.muted;current.onended=()=>{if(mine===token)window.__reactionSpeaking=false;};current.onerror=()=>{if(mine===token){voice.error=`Voice clip unavailable: ${key}`;window.__reactionSpeaking=false;}};
  current.play().then(()=>{if(mine===token){voice.played++;voice.last=key;voice.error=null}}).catch(e=>{if(mine===token){voice.error=String(e);window.__reactionSpeaking=false}});
 }
 function close(){stopAudio();clearTimeout(closing);wasm.story_close();active=-1;card.hidden=true;bubble.hidden=true;prompt.hidden=true;}
 function renderChoices(){
  conversation=resolveConversation(manager.dialogueBank,manager.config,state,active);
  const choices=document.getElementById('story-choices');choices.replaceChildren();
  [conversation.primary.label,...conversation.secondary.map(c=>c.label),'Sheri, pinne kaanam'].forEach((label,i)=>{const b=document.createElement('button');const n=document.createElement('b');n.textContent=i+1;b.append(n,document.createTextNode(label));b.onclick=()=>choose(i+1);choices.append(b)});
  document.getElementById('story-objective').textContent=state.actComplete?'Act I complete · Freeroam':state.pending?'Mission complete · close conversation for the next chapter':state.objective;
 }
 function choose(n){if(active<0||n<1||n>4)return;
  if(n===4){speak(conversation.exit);card.hidden=true;closing=setTimeout(close,6000);return;}
  const previous=conversation;
  if(n===1){if(previous.primary.canAccept)manager.accept(active);speak(previous.primary.reply);state=manager.state();renderChoices();return;}
  speak(previous.secondary[n-2].reply);
 }
 function open(id){if(!wasm.story_open(id))return false;active=id;state=manager.state();const c=manager.config.characters[id];card.hidden=false;prompt.hidden=true;document.getElementById('speech').classList.remove('show');document.getElementById('story-name').textContent=c.name;document.getElementById('story-role').textContent=c.role;renderChoices();speak(conversation.greeting);return true;}
 prompt.onclick=()=>near&&open(near.id);
 window.addEventListener('keydown',e=>{if(e.target.matches?.('input,textarea,select'))return;if(active>=0){e.stopImmediatePropagation();e.preventDefault();if(e.code==='Escape'||e.code==='KeyE')close();else if(/^Digit[1-4]$/.test(e.code)&&!e.repeat)choose(+e.code.slice(-1));return;}if(e.code==='KeyE'&&!e.repeat&&near){if(open(near.id)){e.stopImmediatePropagation();e.preventDefault();}}},true);
 function refresh(){state=manager.state();if(active>=0&&state.open!==active){active=-1;card.hidden=true;bubble.hidden=true;stopAudio();}near=state.canTalk&&state.started?state.cast.filter(c=>c.alive&&c.distance<=3).sort((a,b)=>a.distance-b.distance)[0]:null;prompt.hidden=active>=0||!near;if(near)prompt.textContent=`E · Talk to ${near.name}`;
 for(const c of state.cast){const e=tags[c.id];e.hidden=!state.started||!c.alive||c.distance>35||!c.screen||active>=0;if(!e.hidden){e.style.left=`${c.screen[0]}px`;e.style.top=`${c.screen[1]}px`;}}
 if(active>=0){if(conversation?.signature!==`${active}:${state.mission}:${state.step}:${!!state.pending}:${!!state.actComplete}`&&!card.hidden)renderChoices();const c=state.cast[active];if(c.screen){bubble.style.left=`${Math.max(innerWidth*.5,Math.min(innerWidth-150,c.screen[0]))}px`;bubble.style.top=`${Math.max(180,Math.min(innerHeight-140,c.screen[1]-15))}px`;}bubble.hidden=performance.now()>bubbleUntil;}}
 let last=0;function tick(t){if(t-last>80){last=t;refresh();}requestAnimationFrame(tick)}requestAnimationFrame(tick);
 const debug={manager,refresh,open,close,choose,voice,get conversation(){return conversation},get state(){return state},get active(){return active}};window.__dialogue=debug;return debug;
}

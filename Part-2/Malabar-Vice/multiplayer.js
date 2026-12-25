// Host-star WebRTC: the signaling server carries membership/SDP/ICE only.
// Guest rooms are not anti-cheat authoritative. Missions/saves never leave this client.
export class PublicRoom {
 constructor({name='Driver',onChange=()=>{},onChat=()=>{},onWorld=()=>{}}={}) {
  this.name=name.slice(0,18);this.onChange=onChange;this.onChat=onChat;this.onWorld=onWorld;
  this.id=null;this.host=null;this.room=null;this.members=[];this.links=new Map();this.states=new Map();this.chatTimes=new Map();this.phase='offline';this.local=[];this.closed=true;this.generation=0;this.seq=0;this.lastWorldSeq=-1;
 }
 get isHost(){return !!this.id&&this.id===this.host}
 status(){return {phase:this.phase,id:this.id,host:this.host,room:this.room,members:this.members,connected:!this.id?0:this.isHost?1+[...this.links.values()].filter(l=>l.state?.readyState==='open'&&l.chat?.readyState==='open').length:(this.links.get(this.host)?.state?.readyState==='open'&&this.links.get(this.host)?.chat?.readyState==='open'?this.members.length:1),transport:'WebRTC host-star'};}
 changed(){this.onChange(this.status())}
 async join(action=this.action||'host',code=this.code||''){
  this.action=action;this.code=String(code).trim().toUpperCase();
  this.leave();this.closed=false;const generation=this.generation;this.phase='connecting';this.changed();
  const base=new URL(window.MALABAR_SIGNAL_URL||location.origin);this.base=base;
  try{const r=await fetch(new URL('/net-config',base),{signal:AbortSignal.timeout(6000)});if(!r.ok)throw Error('config');this.ice=await r.json();}catch{this.ice={iceServers:[{urls:'stun:stun.l.google.com:19302'}]};}
  if(this.closed||generation!==this.generation)return;
  const url=new URL('/signal',base);url.protocol=url.protocol==='https:'?'wss:':'ws:';
  const ws=this.ws=new WebSocket(url);
  ws.onopen=()=>ws.send(JSON.stringify({type:'join',name:this.name,action:this.action,code:this.code}));
  ws.onmessage=e=>{if(this.ws!==ws)return;try{const m=JSON.parse(e.data);if(m.type==='error'){this.leave();this.phase=m.message||'Room unavailable';this.changed();return;}if(m.type==='welcome'){this.id=m.id;this.action='join';this.code=m.room;this.updateRoster(m)}else if(m.type==='roster')this.updateRoster(m);else if(m.type==='signal')this.signal(m.from,m.data).catch(()=>this.fail(m.from));}catch{}};
  ws.onerror=()=>{this.phase='signaling unavailable';this.changed()};
  ws.onclose=()=>{if(this.closed||this.ws!==ws)return;this.phase='disconnected — reconnecting';this.closeLinks();this.members=[];this.host=null;this.states.clear();this.onWorld([]);this.changed();clearTimeout(this.retry);this.retry=setTimeout(()=>{if(!this.closed)this.join()},2500)};
  this.timer=setInterval(()=>this.tick(),80);
 }
 updateRoster(m){
  if(!Array.isArray(m.peers)||m.peers.length>10)return;
  const previous=this.host;this.host=m.host;this.room=m.room;this.members=m.peers;
  if(previous&&previous!==this.host){this.closeLinks();this.states.clear();this.lastWorldSeq=-1;this.onWorld([]);}
  for(const id of this.links.keys())if(!this.members.some(p=>p.id===id))this.removeLink(id);
  if(this.isHost){for(const member of this.members)if(member.id!==this.id&&!this.links.has(member.id))this.createLink(member.id,true);}
  this.phase=this.isHost?'online':(this.links.get(this.host)?.state?.readyState==='open'?'online':'connecting peers');this.changed();
 }
 sendSignal(id,data){if(this.ws?.readyState===1)this.ws.send(JSON.stringify({type:'signal',to:id,data}))}
 createLink(id,offer){
  const pc=new RTCPeerConnection(this.ice),link={pc,pending:[],seq:-1};this.links.set(id,link);
  pc.onicecandidate=e=>{if(e.candidate)this.sendSignal(id,{candidate:e.candidate.toJSON()})};
  pc.onconnectionstatechange=()=>{if(this.links.get(id)!==link)return;if(['failed','closed'].includes(pc.connectionState))this.fail(id);else this.changed()};
  pc.ondatachannel=e=>this.attach(id,link,e.channel);
  if(offer){this.attach(id,link,pc.createDataChannel('state',{ordered:false,maxRetransmits:0}));this.attach(id,link,pc.createDataChannel('chat',{ordered:true}));pc.createOffer().then(d=>pc.setLocalDescription(d)).then(()=>this.sendSignal(id,{description:pc.localDescription.toJSON()})).catch(()=>this.fail(id));}
  return link;
 }
 attach(id,link,ch){
  if(!['state','chat'].includes(ch.label)){ch.close();return}link[ch.label]=ch;
  ch.onopen=()=>{this.phase='online';this.changed()};ch.onclose=()=>this.changed();
  ch.onmessage=e=>{if(typeof e.data!=='string'||e.data.length>16000||this.links.get(id)!==link)return;try{this.receive(id,ch.label,JSON.parse(e.data))}catch{}};
 }
 async signal(id,data){
  if(!this.members.some(m=>m.id===id)||(!this.isHost&&id!==this.host))return;
  let link=this.links.get(id);if(!link){if(!data.description||data.description.type!=='offer')return;link=this.createLink(id,false)}
  const {pc}=link;if(data.description){const type=data.description.type;if(type!=='offer'&&type!=='answer')return;await pc.setRemoteDescription(data.description);for(const candidate of link.pending.splice(0))await pc.addIceCandidate(candidate);if(type==='offer'){await pc.setLocalDescription(await pc.createAnswer());this.sendSignal(id,{description:pc.localDescription.toJSON()})}}
  if(data.candidate){if(pc.remoteDescription)await pc.addIceCandidate(data.candidate);else if(link.pending.length<64)link.pending.push(data.candidate)}
 }
 validState(s){return Array.isArray(s)&&s.length===14&&s.every(Number.isFinite)&&Math.abs(s[0])<=20000&&Math.abs(s[1])<=2000&&Math.abs(s[2])<=20000&&Math.abs(s[3])<10000&&Math.abs(s[4])<200&&Number.isInteger(s[5])&&s[5]>=-1&&s[5]<=3&&s[6]>=0&&s[6]<=9&&Math.abs(s[7])<10000&&Math.abs(s[8])<1e9&&Math.abs(s[9])<10&&Math.abs(s[10])<1e9&&s[13]>=-1&&s[13]<=1}
 receive(id,channel,m){
  if(!m||typeof m!=='object')return;
  if(channel==='state'){
   if(this.isHost&&m.t==='s'&&this.validState(m.s)&&Number.isSafeInteger(m.q)){const link=this.links.get(id);if(m.q<=link.seq)return;link.seq=m.q;this.states.set(id,{s:m.s,at:performance.now()})}
   else if(!this.isHost&&id===this.host&&m.t==='w'&&Array.isArray(m.rows)&&m.rows.length<=10&&Number.isSafeInteger(m.q)&&m.q>this.lastWorldSeq){this.lastWorldSeq=m.q;const seen=new Set();const rows=m.rows.filter(r=>{if(!Array.isArray(r)||r.length!==2||seen.has(r[0])||!this.members.some(p=>p.id===r[0])||!this.validState(r[1]))return false;seen.add(r[0]);return r[0]!==this.id});this.onWorld(rows.map(([pid,s])=>({id:pid,slot:this.members.find(p=>p.id===pid).slot,s})));}
  }else if(channel==='chat'){
   if(this.isHost&&m.t==='say')this.publishChat(id,m.text);
   else if(!this.isHost&&id===this.host&&m.t==='chat'&&typeof m.text==='string'&&m.text.length<=180){const member=this.members.find(p=>p.id===m.id);if(member)this.onChat({id:member.id,name:member.name,text:m.text})}
  }
 }
 send(ch,msg){if(ch?.readyState==='open'&&ch.bufferedAmount<65536){try{ch.send(JSON.stringify(msg));return true}catch{}}return false}
 tick(){
  if(this.closed||!this.id||!this.host)return;const now=performance.now();
  if(this.isHost){
   const rows=[];if(this.validState(this.local))rows.push([this.id,this.local]);for(const[id,v]of this.states)if(now-v.at<3000&&this.members.some(p=>p.id===id))rows.push([id,v.s]);
   const packet={t:'w',q:++this.seq,rows};for(const l of this.links.values())this.send(l.state,packet);
   this.onWorld(rows.filter(([id])=>id!==this.id).map(([id,s])=>({id,slot:this.members.find(p=>p.id===id).slot,s})));
  }else if(this.validState(this.local))this.send(this.links.get(this.host)?.state,{t:'s',q:++this.seq,s:this.local});
 }
 chat(text){text=String(text).replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,180);if(!text)return false;if(this.isHost)return this.publishChat(this.id,text);return this.send(this.links.get(this.host)?.chat,{t:'say',text})}
 publishChat(id,text){
  if(typeof text!=='string')return false;const now=performance.now(),last=this.chatTimes.get(id)??-Infinity;if(now-last<900)return false;const member=this.members.find(p=>p.id===id);if(!member)return false;text=text.replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,180);if(!text)return false;this.chatTimes.set(id,now);this.onChat({id,name:member.name,text});for(const l of this.links.values())this.send(l.chat,{t:'chat',id,text});return true;
 }
 fail(id){if(!this.links.has(id))return;this.removeLink(id);if(!this.isHost)this.onWorld([]);this.phase='peer connection failed — TURN may be needed';this.changed();if(this.isHost&&!this.closed){setTimeout(()=>{if(!this.closed&&this.isHost&&this.members.some(p=>p.id===id)&&!this.links.has(id))this.createLink(id,true)},3000)}}
 removeLink(id){const l=this.links.get(id);this.links.delete(id);this.states.delete(id);if(l){l.pc.onconnectionstatechange=null;l.pc.close()}}
 closeLinks(){for(const id of [...this.links.keys()])this.removeLink(id)}
 leave(){this.closed=true;this.generation++;clearInterval(this.timer);clearTimeout(this.retry);if(this.ws){this.ws.onclose=null;this.ws.close();this.ws=null}this.closeLinks();this.states.clear();this.chatTimes.clear();this.id=null;this.host=null;this.room=null;this.members=[];this.lastWorldSeq=-1;this.phase='offline';this.onWorld([]);this.changed()}
}

export function installMultiplayer(wasm){
 const ui=document.createElement('section');ui.id='mp-ui';ui.innerHTML=`<div id="mp-top"><button id="mp-room-button" title="Open phone">◉ OFFLINE · 0/10</button><button id="mp-chat-toggle" hidden aria-expanded="false">CHAT ▾</button></div><div id="mp-chat" hidden><ol id="mp-messages" aria-live="polite"></ol><form id="mp-chat-form"><input id="mp-chat-input" maxlength="180" autocomplete="off" placeholder="Room chat…" aria-label="Room message"><button type="submit">SEND</button></form></div><button id="mp-phone-button" aria-label="Open phone">▣ PHONE</button><div id="mp-phone" hidden><div class="mp-handset"><div class="mp-phone-top"><span id="mp-time"></span><span>MALABAR 5G ▰</span><button id="mp-close" aria-label="Close phone">✕</button></div><div class="mp-phone-brand">vice<span>phone</span></div><div class="mp-phone-tabs"><button data-app="room">◉<small>ONLINE</small></button><button data-app="missions">⚑<small>MISSIONS</small></button><button data-app="chat">☏<small>MESSAGES</small></button><button data-app="help">?<small>INFO</small></button></div><main id="mp-app"></main><div class="mp-home-bar"></div></div></div>`;document.body.append(ui);
 const $=s=>ui.querySelector(s),messages=[];let state,app='room',phone=false,name=localStorage.getItem('malabar.playerName')||'Driver',lastChat=-Infinity;
 const message=m=>{messages.push(m);if(messages.length>80)messages.shift();const li=document.createElement('li'),b=document.createElement('b'),span=document.createElement('span');b.textContent=m.name+': ';span.textContent=m.text;li.append(b,span);$('#mp-messages').append(li);while($('#mp-messages').children.length>80)$('#mp-messages').firstChild.remove();$('#mp-messages').scrollTop=99999;if(phone&&app==='chat')renderApp()};
 const net=new PublicRoom({name,onChange:s=>{state=s;$('#mp-room-button').textContent=s.room?`◉ ${s.room} · ${s.members.length}/10`:'◉ OFFLINE · 0/10';$('#mp-room-button').dataset.online=String(s.phase==='online');const online=!!s.id&&s.phase==='online';$('#mp-chat-toggle').hidden=!online;$('#mp-chat-input').disabled=!online;ui.classList.toggle('mp-online',online);if(!online){$('#mp-chat').hidden=true;messages.length=0;$('#mp-messages').replaceChildren();$('#mp-chat-input').blur();}$('#mp-chat-input').placeholder=online?'Room chat…':'Join a room to chat';if(phone&&app==='room')renderApp()},onChat:message,onWorld:rows=>{wasm.multiplayer_peers(new Float32Array(rows.flatMap(r=>[r.slot,...r.s])));window.__remotePlayers=rows}});
 function block(){const focused=ui.contains(document.activeElement)&&['INPUT','TEXTAREA'].includes(document.activeElement.tagName);wasm.multiplayer_input_blocked(phone||focused);if(phone||focused)window.__mobileControls?.clear()}
 function openPhone(value){phone=value;$('#mp-phone').hidden=!value;document.body.classList.toggle('mp-modal',value);if(value){document.exitPointerLock?.();window.__mobileControls?.clear();renderApp()}else document.activeElement?.blur();block()}
 function renderApp(){const host=$('#mp-app');host.replaceChildren();const h=document.createElement('h2');h.textContent={room:'Host / Join room',missions:'Your missions',chat:'Room messages',help:'Connection info'}[app];host.append(h);
  if(app==='room'){
   const desc=document.createElement('p');desc.textContent='10 drivers · shared free roam · your own missions';host.append(desc);
   const label=document.createElement('label');label.textContent='DRIVER NAME';const input=document.createElement('input');input.id='mp-name';input.maxLength=18;input.value=name;input.disabled=!!net.id;label.append(input);host.append(label);
   const connect=(action,code='')=>{name=input.value.replace(/[^\p{L}\p{N} ._-]/gu,'').trim().slice(0,18)||'Driver';try{localStorage.setItem('malabar.playerName',name)}catch{}net.name=name;net.join(action,code)};
   if(net.closed){const hostButton=document.createElement('button');hostButton.id='mp-host-room';hostButton.className='mp-primary';hostButton.textContent='HOST NEW ROOM';hostButton.onclick=()=>connect('host');host.append(hostButton);const code=document.createElement('input');code.id='mp-room-code';code.maxLength=6;code.autocomplete='off';code.placeholder='6-character room code';code.setAttribute('aria-label','Room code');code.value=net.code||'';host.append(code);const joinButton=document.createElement('button');joinButton.id='mp-join-code';joinButton.className='mp-primary';joinButton.textContent='JOIN WITH CODE';joinButton.onclick=()=>{if(!/^[A-Z2-9]{6}$/i.test(code.value.trim())){code.setCustomValidity('Enter the six-character room code');code.reportValidity();return;}connect('join',code.value)};code.oninput=()=>code.setCustomValidity('');host.append(joinButton);}else{const roomCode=document.createElement('p');roomCode.id='mp-share-code';roomCode.textContent=net.room?'ROOM CODE: '+net.room:'Connecting…';host.append(roomCode);const leave=document.createElement('button');leave.className='mp-primary';leave.textContent='LEAVE → SINGLE PLAYER';leave.onclick=()=>net.leave();host.append(leave);}
   const status=document.createElement('p');status.className='mp-connection';status.textContent=state?`${state.phase} · ${state.room||'no room'}${state.id===state.host?' · HOST':''}`:'Offline';host.append(status);
   const list=document.createElement('ul');list.className='mp-roster';for(const p of state?.members||[]){const li=document.createElement('li');li.textContent=`${p.id===net.id?'YOU · ':''}${p.name}${p.id===net.host?'  ♛':''}`;list.append(li)}host.append(list);
  }else if(app==='missions'){
   const title=document.createElement('h3');title.textContent=document.querySelector('#mission-title')?.textContent||'Your story';const task=document.createElement('p');task.textContent=document.querySelector('#objective')?.textContent||'Enter the city to start';const note=document.createElement('p');note.textContent='Progress, money, wanted level and saves stay on your device. Joining a room does not change your missions.';host.append(title,task,note);
  }else if(app==='chat'&&(!net.id||state?.phase!=='online')){const p=document.createElement('p');p.textContent='Chat is available only inside an online room. Host a room or join with its code.';host.append(p);
  }else if(app==='chat'){
   const list=document.createElement('div');list.className='mp-phone-messages';for(const m of messages.slice(-30)){const line=document.createElement('p');line.textContent=`${m.name}: ${m.text}`;list.append(line)}const button=document.createElement('button');button.className='mp-primary';button.textContent='WRITE IN ROOM CHAT';button.onclick=()=>{openPhone(false);$('#mp-chat').hidden=false;$('#mp-chat-input').focus()};host.append(list,button);
  }else{const p=document.createElement('p');p.textContent='WebRTC host-star • 12.5 updates/sec. Signaling finds players; gameplay and chat use data channels. A new host is selected when the current host leaves. Some mobile networks require a TURN relay.';const note=document.createElement('p');note.textContent='Prototype: nearby remote players and their driven vehicles are visible. NPC traffic and vehicle pools are local; remote vehicles have no shared collisions, passengers or trading. Guest chat is public, not private messaging. No accounts or anti-cheat.';host.append(p,note)}
 }
 $('#mp-phone-button').onclick=()=>openPhone(!phone);$('#mp-room-button').onclick=()=>openPhone(true);$('#mp-close').onclick=()=>openPhone(false);
 for(const b of ui.querySelectorAll('[data-app]'))b.onclick=()=>{app=b.dataset.app;renderApp()};
 $('#mp-chat-toggle').onclick=()=>{if(!net.id||state?.phase!=='online')return;const box=$('#mp-chat');box.hidden=!box.hidden;$('#mp-chat-toggle').setAttribute('aria-expanded',String(!box.hidden));if(box.hidden)document.activeElement?.blur()};
 $('#mp-chat-form').onsubmit=e=>{e.preventDefault();const input=$('#mp-chat-input');if(performance.now()-lastChat<1000)return;if(net.chat(input.value)){lastChat=performance.now();input.value=''}else message({name:'SYSTEM',text:'Not connected. Open PHONE → JOIN PUBLIC ROOM.'})};
 ui.addEventListener('keydown',e=>{e.stopPropagation();if(e.code==='Escape'){openPhone(false);document.activeElement?.blur()}if(e.code==='Enter'&&e.target.id==='mp-chat-input')e.stopPropagation()});ui.addEventListener('keyup',e=>e.stopPropagation());ui.addEventListener('focusin',block);ui.addEventListener('focusout',()=>setTimeout(block,0));
 window.addEventListener('keydown',e=>{if(e.code==='KeyP'&&!e.repeat&&!['INPUT','TEXTAREA'].includes(document.activeElement?.tagName)){e.preventDefault();openPhone(!phone)}});
 const timer=setInterval(()=>{try{net.local=Array.from(wasm.multiplayer_snapshot());$('#mp-time').textContent=new Date().toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}catch{}},80);
 window.addEventListener('pagehide',()=>{clearInterval(timer);net.leave()},{once:true});
 $('#mp-chat-toggle').hidden=true;$('#mp-chat-input').disabled=true;
 window.__multiplayer={net,openPhone,status:()=>net.status(),messages};message({name:'SYSTEM',text:'P / PHONE → Host or join with code. Missions stay separate.'});return net;
}

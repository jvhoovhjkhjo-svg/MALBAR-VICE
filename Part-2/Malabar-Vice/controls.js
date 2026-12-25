// Pointer controls work without keyboard focus, pointer lock, or fullscreen.
export function installControls(wasm){
 const root=document.createElement('nav');root.id='game-controls';root.setAttribute('aria-label','Game controls');
 root.innerHTML=`<div class="move-pad"><button data-hold="KeyW" class="up" aria-label="Move forward">▲</button><button data-hold="KeyA" class="left" aria-label="Move left">◀</button><button data-hold="KeyS" class="down" aria-label="Move backward">▼</button><button data-hold="KeyD" class="right" aria-label="Move right">▶</button></div><div class="action-pad"><button data-action="Punch" aria-label="Punch">👊</button><button data-action="KeyV" id="camera-button">VIEW</button><button data-action="KeyE">USE</button><button data-action="KeyF">VEHICLE</button><button data-action="Space">JUMP</button><button data-hold="ShiftLeft">RUN</button><button data-action="KeyM">MAP</button></div><div class="look-hint">Drag the scene to look · WASD / arrows to move</div>`;
 document.body.append(root);
 const stick=document.createElement('div');stick.id='touch-stick';stick.setAttribute('role','group');stick.setAttribute('aria-label','Movement and steering joystick');stick.innerHTML='<span></span>';root.append(stick);
 const extra=document.createElement('div');extra.innerHTML='<button class="drive-only" data-hold="KeyS" aria-label="Brake or reverse">BRAKE</button><button class="drive-only" data-hold="KeyW" aria-label="Accelerate">GAS</button><button class="drive-only" data-action="KeyH" aria-label="Horn">HORN</button><button data-action="Escape" aria-label="Pause game">PAUSE</button>';root.querySelector('.action-pad').append(...extra.children);
 root.querySelector('[data-action="Punch"]').classList.add('foot-only');root.querySelector('[data-hold="ShiftLeft"]').classList.add('foot-only');const jump=root.querySelector('[data-action="Space"]');jump.classList.add('foot-only');delete jump.dataset.action;jump.dataset.hold='Space';
 const handbrake=document.createElement('button');handbrake.className='drive-only';handbrake.dataset.hold='Space';handbrake.textContent='HANDBRAKE';root.querySelector('.action-pad').append(handbrake);

 const steering=document.createElement('div');steering.id='drive-steering';steering.className='drive-only';steering.innerHTML='<button data-hold="KeyA" aria-label="Steer left">◀</button><span>STEER</span><button data-hold="KeyD" aria-label="Steer right">▶</button>';root.append(steering);
 const toggle=document.createElement('button');toggle.id='touch-controls-toggle';toggle.type='button';toggle.textContent='⌨';toggle.title='Show or hide touch controls';toggle.setAttribute('aria-label','Toggle touch controls');toggle.setAttribute('aria-pressed','false');document.body.append(toggle);
 toggle.onclick=()=>{const mobile=matchMedia('(pointer:coarse),(max-width:700px)').matches;const show=mobile?document.body.classList.contains('hide-touch-controls'):!document.body.classList.contains('show-touch-controls');document.body.classList.toggle('show-touch-controls',show);document.body.classList.toggle('hide-touch-controls',!show);toggle.setAttribute('aria-pressed',String(show));};
 const held=new Map(),stickKeys=new Set(),activeKeys=new Set();
 const updateKeys=()=>{const next=new Set([...held.values(),...stickKeys]);for(const k of activeKeys)if(!next.has(k))wasm.input_key(k,false);for(const k of next)if(!activeKeys.has(k))wasm.input_key(k,true);activeKeys.clear();for(const k of next)activeKeys.add(k);};
 let stickPointer=null;const knob=stick.querySelector('span');function moveStick(e){if(stickPointer!==e.pointerId)return;const r=stick.getBoundingClientRect(),max=r.width*.34,dx=e.clientX-r.left-r.width/2,dy=e.clientY-r.top-r.height/2,len=Math.hypot(dx,dy),f=Math.min(1,max/Math.max(1,len)),x=dx*f,y=dy*f;knob.style.transform=`translate(${x}px,${y}px)`;stickKeys.clear();if(y< -max*.23)stickKeys.add('KeyW');if(y>max*.23)stickKeys.add('KeyS');if(x< -max*.30)stickKeys.add('KeyA');if(x>max*.30)stickKeys.add('KeyD');updateKeys();}
 const resetStick=()=>{stickPointer=null;stickKeys.clear();knob.style.transform='';updateKeys();};
 stick.addEventListener('pointerdown',e=>{if(stickPointer!==null)return;e.preventDefault();e.stopPropagation();stickPointer=e.pointerId;stick.setPointerCapture(e.pointerId);moveStick(e)});stick.addEventListener('pointermove',moveStick);for(const type of ['pointerup','pointercancel','lostpointercapture'])stick.addEventListener(type,e=>{if(e.pointerId===stickPointer)resetStick()});

 for(const b of root.querySelectorAll('button')){
  b.addEventListener('pointerdown',e=>{
   e.preventDefault();e.stopPropagation();b.setPointerCapture(e.pointerId);
   if(b.dataset.hold){held.set(e.pointerId,b.dataset.hold);updateKeys();b.classList.add('pressed');}
   else wasm.input_action(b.dataset.action);
  });
  const release=e=>{const code=held.get(e.pointerId);if(code){held.delete(e.pointerId);updateKeys();}b.classList.remove('pressed');};
  b.addEventListener('pointerup',release);b.addEventListener('pointercancel',release);b.addEventListener('lostpointercapture',release);
  b.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();});
 }
 const canvas=document.getElementById('game');let touch;
 canvas.tabIndex=0;canvas.style.outline='none';
 const focusGame=()=>canvas.focus({preventScroll:true});
 canvas.addEventListener('pointerdown',focusGame);
 for(const id of ['play-btn','resume-btn'])document.getElementById(id)?.addEventListener('click',()=>setTimeout(focusGame,0));

 canvas.addEventListener('pointerdown',e=>{if(e.pointerType!=='mouse'){e.preventDefault();touch={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);}});
 canvas.addEventListener('pointermove',e=>{if(touch?.id===e.pointerId){wasm.input_look(e.clientX-touch.x,e.clientY-touch.y);touch.x=e.clientX;touch.y=e.clientY;}});
 const finish=e=>{if(touch?.id===e.pointerId)touch=null;};canvas.addEventListener('pointerup',finish);canvas.addEventListener('pointercancel',finish);canvas.addEventListener('lostpointercapture',finish);
 const clear=()=>{held.clear();resetStick();activeKeys.clear();touch=null;wasm.input_clear();root.querySelectorAll('.pressed').forEach(e=>e.classList.remove('pressed'));};
 window.addEventListener('blur',clear);window.addEventListener('orientationchange',clear);document.addEventListener('visibilitychange',()=>{if(document.hidden)clear();});
 const aliases={ArrowUp:'KeyW',ArrowLeft:'KeyA',ArrowDown:'KeyS',ArrowRight:'KeyD',ShiftRight:'ShiftLeft'};
 const byKey={w:'KeyW',a:'KeyA',s:'KeyS',d:'KeyD',shift:'ShiftLeft',' ':'Space'};
 for(const type of ['keydown','keyup'])window.addEventListener(type,e=>{
   if(/INPUT|TEXTAREA|SELECT/.test(e.target?.tagName))return;
   const code=aliases[e.code]||(['KeyW','KeyA','KeyS','KeyD','ShiftLeft','Space'].includes(e.code)?e.code:byKey[e.key?.toLowerCase()]);
   if(code&&!e.ctrlKey&&!e.metaKey){e.preventDefault();wasm.input_key(code,type==='keydown');}
 },true);
 window.__mobileControls={clear,held:()=>[...activeKeys],stick:()=>[...stickKeys]};
 document.getElementById('controls-hint').textContent='WASD / arrows · Shift run · Space jump / handbrake · V camera · F / Enter vehicle · M map · H horn';
 // Match existing menu states; never put movement controls over start/pause/map.
 const sync=()=>{root.hidden=['start-screen','pause-screen','map-screen','wardrobe'].some(id=>{const e=document.getElementById(id);return e&&!e.classList.contains('hidden');});if(root.hidden)clear();};
 const observer=new MutationObserver(sync);for(const id of ['start-screen','pause-screen','map-screen','wardrobe'])observer.observe(document.getElementById(id),{attributes:true,attributeFilter:['class']});sync();
}

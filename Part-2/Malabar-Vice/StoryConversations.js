// Pure context resolver, shared by production UI and 30-chapter regression tests.
export function resolveConversation(bank,campaign,state,id){
 const character=bank.characters[id],chapter=bank.missions[state.mission],mission=campaign.missions[state.mission];
 const currentContact=state.actor===id,ownsChapter=chapter.giver===id,currentActor=campaign.characters[state.actor];
 let primary={label:chapter.question,reply:chapter.reply,canAccept:currentContact&&!state.actComplete&&!state.pending};
 if(state.actComplete){primary={label:'Act I kazhinju · naattile visheshangal?',reply:character.progress,canAccept:false};}
 else if(state.pending){primary={label:'Ee joli kazhinju · adutha sandesham?',reply:chapter.completion,canAccept:false};}
 else if(state.mission===5&&state.step===2&&id===5){primary={label:'Sir, pusthakathile thelivu ithaanu',reply:bank.inspectorFinal,canAccept:true};}
 else if(!currentContact){
  if(ownsChapter){primary={label:`Progress · ${mission.steps[state.step]?.label||mission.name}`,reply:character.progress,canAccept:false};}
  else{const next=currentActor?.name||campaign.characters[chapter.giver].name;primary={label:`${next}-ne kaananam alle?`,reply:{text:`ഈ കാര്യത്തിൽ ${next} ആണ് നിന്നെ സഹായിക്കുക. ആദ്യം അവിടെ പോയി സംസാരിക്കൂ.`,audio:null},canAccept:false};}
 }
 else if(state.step>0){primary.label=chapter.steps[state.step];primary.reply=state.mission===2&&id===3?bank.standReturn:character.progress;}
 const missionTopics=(currentContact||ownsChapter)&&!state.actComplete;
 const secondary=character.gender==='female'?character.banter:missionTopics?chapter.topics.map((label,i)=>({label,reply:chapter.topicReplies[i]})):character.banter;
 return{character,chapter,primary,secondary,greeting:character.greeting,exit:character.exit,signature:`${id}:${state.mission}:${state.step}:${!!state.pending}:${!!state.actComplete}`};
}

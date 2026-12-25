// Read-only campaign UI. Rust remains authoritative for progress, rewards and saves.
export async function createMissionManager(wasm){
 const response=await fetch('./assets/story/campaign.json');if(!response.ok)throw Error('Story campaign unavailable');
 const config=await response.json();
 const bankResponse=await fetch('./assets/story/dialogue-bank.json?v=character-context-3');if(!bankResponse.ok)throw Error('Dialogue bank unavailable');const dialogueBank=await bankResponse.json();
 return {config,dialogueBank,state:()=>JSON.parse(wasm.story_state()),accept:id=>wasm.story_accept(id),getMission:i=>config.missions[i]};
}

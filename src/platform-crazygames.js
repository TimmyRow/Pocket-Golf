// Only the opt-in rewarded build imports this adapter.
let sdk,active=false,available=false,pending=false,nextOffer=0;
export async function initPlatform(onMute){
  let timer;
  try{
    const candidate=window.CrazyGames?.SDK;
    if(!candidate)return;
    await Promise.race([candidate.init(),new Promise((_,reject)=>{
      timer=setTimeout(()=>reject(new Error('SDK timeout')),5000);
    })]);
    if(candidate.environment!=='crazygames')return;
    sdk=candidate;
    const settings=value=>onMute(!!value?.muteAudio);
    settings(sdk.game.settings);
    sdk.game.addSettingsChangeListener?.(settings);
    if(typeof sdk.ad?.requestAd==='function'){
      Promise.resolve(sdk.ad.hasAdblock()).then(blocked=>{available=blocked===false;}).catch(()=>{});
    }
  }catch{
    // Keep putting available if the portal or SDK is inaccessible.
  }finally{clearTimeout(timer);}
}
export function gameplay(on){
  if(!sdk||on===active)return;
  active=on;
  try{sdk.game[on?'gameplayStart':'gameplayStop']();}catch{}
}
export function loadingFinished(){}
export async function commercial(){}
export const rewards={
  canOffer:()=>available&&!pending&&Date.now()>=nextOffer,
  request(){
    if(!rewards.canOffer())return Promise.resolve(false);
    pending=true;
    return new Promise(resolve=>{
      let closed=false;
      const finish=earned=>{
        if(closed)return;
        closed=true;clearTimeout(timer);pending=false;
        nextOffer=Date.now()+(earned?180000:30000);
        resolve(earned);
      };
      let timer=setTimeout(()=>finish(false),20000);
      try{
        const result=sdk.ad.requestAd('rewarded',{
          adStarted:()=>{
            if(closed)return;
            clearTimeout(timer);timer=setTimeout(()=>finish(false),180000);
          },
          adFinished:()=>finish(true),
          adError:()=>finish(false)
        });
        result?.catch?.(()=>finish(false));
      }catch{finish(false);}
    });
  }
};

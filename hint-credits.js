'use strict';
// Mission confirmation from the web follows the same hint ledger as Android.
async function missionHintWrites(a,questId){
 const month=monthOf(dayNow()),season=dataOf(await api(a.s,'seasons/'+month));
 if(season.hintsEnabled===false)return [];
 const hints=season.hints??(season.skills||[]).map(sk=>({id:sk.id,text:sk.hint,skill:sk.id}));if(!hints.length)return [];
 const ledgerPath=a.root+'/game/hint_'+month,old=await api(a.s,ledgerPath),previous=dataOf(old),credits=(previous.credits||0)+1;
 let cursor=previous.cursor||0;const writes=[];
 if(credits%(season.hintEvery||1)===0){
  const discovered=await listDocs(a.s,a.root+'/discoveries'),found=new Set(discovered.filter(d=>dataOf(d).month===month).map(d=>dataOf(d).skill));
  while(cursor<hints.length){
   const h=hints[cursor++];if(h.skill&&found.has(h.skill))continue;
   const path=a.root+'/hints/'+month+'_'+h.id,existing=await api(a.s,path);
   if(!existing.fields)writes.push(writeDoc(a.s,path,{month,hint:h.id,text:h.text,skill:h.skill||'',read:false,quest:questId},existing,null,['at']));
   break;
  }
 }
 writes.push(writeDoc(a.s,ledgerPath,{credits,cursor},old));return writes;
}

async function reviewPetChange(approve){
 const a=activeProfile,p=dataOf(a.pet);
 check(p.request!==undefined,'O pedido mudou. Recarregue.');
 check(confirm(approve?'Autorizar a troca única de espécie? Todo o progresso será preservado.':'Recusar o pedido de troca?'),'Cancelado.');
 const next={...p};delete next.request;
 if(approve){check(!p.changes&&Number.isInteger(p.request)&&p.request!==p.species&&p.request>=0&&p.request<6+game.animals.length,'Troca indisponível.');next.species=p.request;next.changes=1;}
 await commit(a.s,[writeDoc(a.s,a.root+'/game/pet',next,a.pet)]);note(approve?'Troca autorizada.':'Pedido recusado.');await profileManager(a.i);
}

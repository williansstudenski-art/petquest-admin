'use strict';
const approvedSummerItems=new Set(["bow", "cap", "crown", "item_ball", "food", "energy_food", "item_escova_carinho", "item_almofada_fofinha", "item_esponja_banho", "item_chapeu_tropical", "item_oculos_sol", "item_colar_conchas", "item_balde_praia", "item_agua_coco", "item_medal_sol", "item_prancha_mares"]);
// Approved, local content: stage a merge, never publish or reset a profile automatically.
async function summerLoad(){
 const w=seasonWork;check(w&&w.month==='2027-01'&&w.s===session,'Abra janeiro de 2027.');
 seasonRemember();
 if(seasonChanged()&&!confirm('Mesclar o pacote aprovado? As entradas desses itens e a configuração de janeiro serão atualizadas no rascunho. Os demais itens e configurações serão preservados.'))return;
 const response=await fetch('conteudo/2027-01/pacote.json',{cache:'no-store'});check(response.ok,'Pacote de janeiro indisponível. Copie a pasta conteudo junto com o painel.');
 const bundle=await response.json();check(bundle.month===w.month,'Mês do pacote inválido.');
 const next=clone(game),allowed=['labels','prices','images','itemMeta','placements'];
 check(Object.keys(bundle.catalogPatch).every(k=>allowed.includes(k)),'Campo desconhecido no pacote.');
 for(const key of allowed)Object.assign(next[key],clone(bundle.catalogPatch[key]||{}));
 validate(next);
 const previous=game;game=next;
 try{validateSeason(bundle.season,w.month);const {id,...data}=bundle.journey;journeyValidate(id,data);}finally{game=previous;}
 const {id,...data}=bundle.journey;
 if(journeyWork?.s===w.s){const edited=journeyWork.rows.find(x=>x.id===id),saved=journeyWork.original.find(x=>x.id===id);check(!edited||JSON.stringify(edited.data)===JSON.stringify(saved?.data),'Há alterações dessa coleção na Jornada. Exporte ou publique esse rascunho antes de carregar o pacote.');}
 const doc=w.s?await api(w.s,'journey/'+id):{};
 check(!doc.fields||dataOf(doc).kind==='collection'&&dataOf(doc).metric==='owned','O ID da coleção já está em uso por outra conquista.');
 check(seasonWork===w&&session===w.s,'A conexão ou a temporada mudou. Reabra janeiro.');
 game=next;w.data=clone(bundle.season);w.pendingJourney={id,data,doc};
 seasonHome();note('Pacote carregado no rascunho. Revise itens, encaixes e publicação.');
}
document.addEventListener('click',async event=>{
 const button=event.target.closest('[data-summer]');if(!button||button.disabled||busy)return;
 button.disabled=true;
 try{
  check(!familyOnly(),'Esta área exige uma conta de administrador.');
  if(button.dataset.summer==='open'){
   $('#season-pick').value='2027-01';await seasonOpenMonth();
  }
  await summerLoad();
 }catch(error){note(error.message);}finally{button.disabled=false;}
});

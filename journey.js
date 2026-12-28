'use strict';
// Admin 1.6: versioned declarations, earned proofs and an owner-only clean start.
let journeyActive=false,journeyWork=null,journeyLoading=false,journeyError='';
const journeyMetrics=['owned','level','care','careDays','missions','discoveries','minigames','collection','birthday','anniversary'];
const journeyMetricNames=['Itens adquiridos','Nível do pet','Quantidade de cuidados','Dias com cuidados','Missões concluídas','Descobertas','Etapas dos minijogos (máximo 18)','Coleção conquistada (ID)','Aniversário da criança','Aniversário de chegada do pet'];
const journeyKinds=['collection','medal','event'];
const journeyKindNames=['Coleção','Medalha','Celebração'];
const jb=(label,op,id='')=>'<button type=button data-journey="'+op+'" data-id="'+esc(id)+'">'+esc(label)+'</button>';
function journeyDefault(id,title,kind,metric,target,extra={}){return {id,title,kind,metric,target,items:[],reference:'',month:'',secret:false,enabled:true,coins:10,xp:10,item:'',message:'Que bom construir esta aventura com você!',image:'',...extra};}
const journeySamples=()=>[
 journeyDefault('primeiro_visual','Meu primeiro visual','collection','owned',1,{items:['bow','cap']}),
 journeyDefault('sete_dias','Uma semana de carinho','medal','careDays',7),
 journeyDefault('primeiras_missoes','Missões em equipe','medal','missions',5),
 journeyDefault('curioso','Curiosidade premiada','medal','discoveries',1,{secret:true}),
 journeyDefault('jogador','Novos desafios','medal','minigames',2),
 journeyDefault('primeira_colecao','Colecionador','medal','collection',1,{reference:'primeiro_visual'}),
 journeyDefault('nivel_cinco','Chegamos ao nível 5!','event','level',5),
 journeyDefault('aniversario','Feliz aniversário!','event','birthday',1,{coins:25,message:'Hoje é seu dia! Que venham muitas aventuras felizes!'}),
 journeyDefault('aniversario_pet','Um ano de amizade','event','anniversary',1,{message:'Mais um ano de histórias para guardar juntinhos!'})
];
function journeyValidate(id,d){
 check(/^[a-z][a-z0-9_]{0,31}$/.test(id),'Use um ID com letras minúsculas, números e sublinhado, até 32 caracteres.');
 check(Object.keys(d).sort().join(',')==='coins,enabled,image,item,items,kind,message,metric,month,reference,secret,target,title,xp','Campos da conquista inválidos.');
 check(str(d.title,60)&&journeyKinds.includes(d.kind)&&journeyMetrics.includes(d.metric),'Confira nome, tipo e meta.');
 check(int(d.target,1,d.metric==='level'?100:1000000)&&int(d.coins,0,999)&&int(d.xp,0,999),'Confira a meta e os ganhos.');
 check(typeof d.enabled==='boolean'&&typeof d.secret==='boolean','Confira os campos de publicação.');
 check(Array.isArray(d.items)&&d.items.length<=12&&new Set(d.items).size===d.items.length&&d.items.every(x=>/^[a-z][a-z0-9_]{0,31}$/.test(x)),'Escolha até 12 itens diferentes.');
 check(d.metric!=='owned'||d.items.length,'Selecione os itens da coleção.');
 check(d.kind!=='collection'||d.metric==='owned','Coleções usam a meta de itens adquiridos.');
 check(typeof d.reference==='string'&&(!d.reference||/^[a-z][a-z0-9_]{0,31}$/.test(d.reference)),'ID de referência inválido.');
 check(d.metric!=='collection'||d.reference&&d.reference!==id,'Informe o ID de outra coleção.');
 check(typeof d.month==='string'&&(!d.month||/^\d{4}-(0[1-9]|1[0-2])$/.test(d.month)),'Mês inválido.');
 check(!['birthday','anniversary'].includes(d.metric)||!d.month,'Aniversários são anuais, sem mês de temporada.');
 check(typeof d.message==='string'&&d.message.length<=180&&typeof d.image==='string'&&d.image.length<=150000&&(!d.image||/^[A-Za-z0-9+/]+=*$/.test(d.image)),'Confira mensagem e imagem.');
 check(typeof d.item==='string'&&(!d.item||Object.hasOwn(game.labels,d.item)&&!['food','energy_food'].includes(d.item)&&!game.itemMeta[d.item]?.consumable),'O presente deve ser um item permanente do catálogo.');
}
function journeyDirty(){return journeyWork&&journeyWork.s===session&&JSON.stringify(journeyWork.rows)!==JSON.stringify(journeyWork.original);}
async function journeyOpen(){
 journeyActive=true;seasonActive=false;
 if(!journeyWork||journeyWork.s!==session){
  const s=session;journeyLoading=true;journeyError='';journeyRender();
  try{const docs=s?await listDocs(s,'journey'):[];check(s===session,'A conexão mudou.');const rows=docs.map(doc=>({id:docId(doc),data:dataOf(doc),doc}));journeyWork={s,rows,original:clone(rows)};}catch(e){journeyError=e.message;journeyWork=null;}finally{journeyLoading=false;}
 }
 journeyRender();
}
function journeyRender(){
 if(!journeyActive)return;
 $('nav').querySelectorAll('button').forEach(x=>x.classList.toggle('on',x.dataset.journey==='open'));
 $('header').innerHTML='<div class=row><span class="badge '+(session?'live':'')+'">'+(session?'● '+esc(session.project):'Demonstração local')+'</span><small>Jornada · '+(journeyDirty()?'rascunho':'sem alterações pendentes')+'</small></div>';
 if(journeyLoading){$('article').innerHTML='<h1>Jornada</h1><p>Carregando…</p>';return;}
 if(journeyError){$('article').innerHTML='<h1>Jornada</h1><div class=card role=alert><h2>Não foi possível carregar as conquistas</h2><p>'+esc(journeyError)+'</p><p>Se aparecer PERMISSION_DENIED, confira se as regras Firestore desta versão foram publicadas no mesmo projeto Firebase. Depois, entre novamente e tente carregar.</p>'+jb('Tentar novamente','open')+'</div>';return;}
 const w=journeyWork;if(!w)return;
 $('article').innerHTML='<h1>Coleções, medalhas e celebrações</h1><p class=sub>Programe metas, surpresas e presentes. Cada presente é recebido uma única vez por perfil; aniversários podem ser recebidos uma vez por ano.</p><div class=row>'+jb('+ Criar','edit')+jb('Carregar sugestões','samples')+jb('Exportar rascunho','export')+jb(session?'Revisar e publicar':'Revisar e exportar','review')+'</div>'+
 '<p>Itens e imagens vêm do catálogo. Coleções sazonais usam o mês informado. Retire uma conquista de circulação desmarcando “Ativa”; as conquistas antigas continuam na linha do tempo.</p>'+
 w.rows.map(row=>'<section class="card row spread"><img width=60 height=60 alt="" src="visual/'+(row.data.kind==='collection'?'pq73_collections':row.data.kind==='medal'?'pq73_collection_complete':'pq73_celebrate_prize')+'.png"><div><strong>'+esc(row.data.title)+'</strong><small>'+esc(journeyKindNames[journeyKinds.indexOf(row.data.kind)])+' · '+esc(row.id)+' · '+(row.data.enabled?'ativa':'retirada')+(row.data.month?' · '+esc(row.data.month):'')+'</small><small>'+row.data.coins+' moedas · '+row.data.xp+' XP</small></div>'+jb('Editar','edit',row.id)+'</section>').join('')+
 (!w.rows.length?'<div class=card>Nenhuma conquista configurada. Crie uma ou carregue sugestões no rascunho.</div>':'')+
 '<div class=card><h2>Início dos testes reais</h2><p>Limpe o progresso do perfil escolhido e revise os produtos criados para teste. Este recurso requer a conta titular da família.</p>'+jb('Preparar início do zero','reset-open')+'</div><div id=journey-error role=alert></div>';
}
function journeyEdit(id){
 const row=journeyWork.rows.find(x=>x.id===id),o=row?clone(row.data):journeyDefault('','','collection','owned',1);delete o.id;
 const permanent=Object.keys(game.labels).filter(k=>!['food','energy_food'].includes(k)&&!game.itemMeta[k]?.consumable);
 let html=input('Identificador permanente','je-id',id||'','text',row?'readonly':'')+input('Nome','je-title',o.title)+options('Tipo','je-kind',journeyKinds,journeyKindNames,o.kind)+options('Meta','je-metric',journeyMetrics,journeyMetricNames,o.metric)+
 input('Quantidade para alcançar','je-target',o.target,'number')+input('ID da coleção necessária (para meta Coleção)','je-reference',o.reference)+
 '<fieldset><legend>Itens necessários</legend>'+permanent.map(k=>tick('je-item-'+k,game.labels[k],o.items.includes(k))).join('')+'</fieldset>'+
 input('Temporada (opcional)','je-month',o.month,'month')+input('Moedas','je-coins',o.coins,'number')+input('XP','je-xp',o.xp,'number')+
 options('Item de presente','je-gift',['',...permanent],['Nenhum',...permanent.map(k=>game.labels[k])],o.item)+area('Mensagem','je-message',o.message)+file('Imagem da conquista (opcional)','je-image')+tick('je-clear-image','Remover imagem atual',false)+tick('je-secret','Conquista secreta',o.secret)+tick('je-enabled','Ativa',o.enabled);
 modal('Configurar conquista',html,'Guardar no rascunho',async()=>{
  const key=val('je-id'),data={...o,title:val('je-title'),kind:val('je-kind'),metric:val('je-metric'),target:num('je-target'),reference:val('je-reference'),items:permanent.filter(k=>$('#je-item-'+k).checked),month:val('je-month'),coins:num('je-coins'),xp:num('je-xp'),item:val('je-gift'),message:val('je-message'),secret:$('#je-secret').checked,enabled:$('#je-enabled').checked};
  if($('#je-clear-image').checked)data.image='';
  const f=$('#je-image').files[0];if(f){check(f.size<=5000000,'Imagem muito grande.');const img=await createImageBitmap(f);const canvas=document.createElement('canvas');canvas.width=Math.min(256,img.width);canvas.height=Math.max(1,Math.round(img.height*canvas.width/img.width));check(canvas.height<=384,'Use uma imagem quadrada ou horizontal.');canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);data.image=canvas.toDataURL('image/png').split(',')[1];img.close();}
  journeyValidate(key,data);check(!row||!row.doc||data.kind===row.data.kind&&data.metric===row.data.metric,'Tipo e meta publicados são permanentes. Crie outro ID para uma conquista diferente.');
  check(row||!journeyWork.rows.some(x=>x.id===key),'Este ID já existe.');
  if(row)row.data=data;else journeyWork.rows.push({id:key,data,doc:null});
 });
}
function journeyReview(){
 const w=journeyWork;check(w&&w.s===session,'Reabra a jornada.');
 for(const x of w.rows)journeyValidate(x.id,x.data);
 const changed=w.rows.filter(x=>JSON.stringify(x.data)!==JSON.stringify(w.original.find(y=>y.id===x.id)?.data));check(changed.length,'Nenhuma mudança no rascunho.');
 const ids=new Set(w.rows.map(x=>x.id));for(const x of w.rows)if(x.data.metric==='collection')check(ids.has(x.data.reference)&&w.rows.find(y=>y.id===x.data.reference).data.kind==='collection','A coleção necessária não existe: '+x.data.reference);
 check(changed.length<=100,'Publique no máximo 100 alterações por vez.');
 modal('Revisar jornada','<p>'+(session?'Publicar no projeto '+esc(session.project)+'.':'Demonstração: será exportado um JSON.')+'</p>'+changed.map(x=>'<div class=card><strong>'+esc(x.data.title)+'</strong><small>'+esc(x.id)+' · '+(x.data.enabled?'ativa':'retirada')+' · '+x.data.coins+' moedas · '+x.data.xp+' XP</small></div>').join(''),'Confirmar',async()=>{
  if(w.s){const result=await commit(w.s,changed.map(x=>writeDoc(w.s,'journey/'+x.id,x.data,x.doc)));changed.forEach((x,i)=>x.doc={name:'projects/'+w.s.project+'/databases/(default)/documents/journey/'+x.id,updateTime:result.writeResults[i].updateTime});}
  else journeyExport();
  w.original=clone(w.rows);note(w.s?'Jornada publicada.':'Rascunho exportado.');
 });
}
function journeyExport(){const a=document.createElement('a');a.download='PetQuest-0.7.3-jornada.json';const u=URL.createObjectURL(new Blob([JSON.stringify(journeyWork.rows.map(x=>({id:x.id,...x.data})),null,2)],{type:'application/json'}));a.href=u;a.click();setTimeout(()=>URL.revokeObjectURL(u),3000);}
let resetWork=null;
async function resetOpen(){
 const s=session;check(s,'Conecte o Firebase para preparar a limpeza dos dados reais.');
 const docs=await listDocs(s,'families/'+s.uid+'/profiles');check(session===s,'Reconecte.');
 check(docs.length,'Nenhum perfil encontrado na conta titular.');
 resetWork={s,docs};modal('Preparar início do zero',options('Perfil','reset-profile',docs.map(docId),docs.map(x=>dataOf(x).name),docs.find(x=>dataOf(x).name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()==='josue')?docId(docs.find(x=>dataOf(x).name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()==='josue')):docId(docs[0]))+'<p>O próximo passo mostra os registros e os produtos para revisão.</p>','Preparar revisão',async()=>{const id=val('reset-profile');setTimeout(()=>resetReview(id).catch(e=>modal('Não foi possível preparar a limpeza','<p>O perfil não foi zerado. A preparação foi interrompida antes da confirmação.</p><p>'+esc(e.message)+'</p><p>Confira se as regras desta versão foram publicadas no mesmo projeto Firebase.</p>','Fechar',()=>{})),0);});
}
const resetSections=['quests','milestones','game','album','discoveries','arcadeClaims','hints','inventory','careHistory','achievements'];
async function resetLinked(s,collection,child){
 const tok=await s.auth.currentUser.getIdToken();check(s===session,'Reconecte.');
 const body={structuredQuery:{from:[{collectionId:collection}],where:{compositeFilter:{op:'AND',filters:[['owner',s.uid],['child',child]].map(([fieldPath,stringValue])=>({fieldFilter:{field:{fieldPath},op:'EQUAL',value:{stringValue}}}))}}}};
 const resp=await fetch('https://firestore.googleapis.com/v1/projects/'+s.project+'/databases/(default)/documents:runQuery',{method:'POST',headers:{Authorization:'Bearer '+tok,'Content-Type':'application/json'},body:JSON.stringify(body)});check(resp.ok,'Não foi possível listar os vínculos.');return (await resp.json()).filter(x=>x.document).map(x=>x.document);
}
async function resetReview(id){
 const w=resetWork,s=w.s;check(s===session,'Reconecte.');const doc=w.docs.find(x=>docId(x)===id);check(doc,'Perfil inválido.');const root=pathOf(doc),name=dataOf(doc).name;
 const [groups,links,invites,catalog]=await Promise.all([Promise.all(resetSections.map(k=>listDocs(s,root+'/'+k))),resetLinked(s,'deviceLinks',id),resetLinked(s,'invites',id),api(s,'public/game')]);
 w.doc=doc;w.root=root;w.groups=groups;w.links=links;w.invites=invites;w.catalog=catalog;
 const live=normalize(dataOf(catalog));w.live=live;
 const custom=Object.keys(live.labels).filter(k=>!Object.hasOwn(defaults.labels,k)&&!approvedSummerItems.has(k));
 modal('Começar '+name+' do zero','<p>Remove pet, nível, XP, moedas, todos os itens, missões, prêmios e pagamentos, fases e contagens dos minijogos, conclusões pendentes, conquistas, fotos e histórico. Os celulares serão desvinculados para uma instalação e vinculação novas. O nome e a conta dos responsáveis permanecem.</p><ul>'+resetSections.map((k,i)=>'<li>'+esc(k)+': '+groups[i].length+'</li>').join('')+'<li>Celulares: '+links.length+' · convites: '+invites.length+'</li></ul>'+
 '<fieldset><legend>Produtos personalizados para retirar do catálogo</legend><p>Marque somente os produtos criados para teste. Os produtos padrão e os itens aprovados do verão são preservados e não aparecem nesta lista. As referências a esses itens serão retiradas das temporadas e conquistas.</p>'+custom.map(k=>tick('reset-item-'+k,live.labels[k]+' ('+k+')',false)).join('')+(!custom.length?'<p>Nenhum produto personalizado encontrado.</p>':'')+'</fieldset>'+input('Digite o nome do perfil para confirmar','reset-name','')+'<p>Esta limpeza é definitiva e não acontece ao simplesmente instalar o APK.</p>','Zerar tudo e retirar itens selecionados',async()=>{
  check(val('reset-name')===name,'Digite o nome exatamente como aparece.');
  w.selected=custom.filter(k=>$('#reset-item-'+k).checked);await resetExecute(w);
 });
}
function resetErase(s,doc){return {delete:doc.name,currentDocument:doc.updateTime?{updateTime:doc.updateTime}:{exists:true}};}
async function resetExecute(w){
 const s=w.s;check(s===session,'Reconecte.');
 check(w.selected.every(id=>!Object.hasOwn(defaults.labels,id)&&!approvedSummerItems.has(id)),'Os itens padrão e aprovados do verão são preservados.');
 let phase='conferir o perfil',frozenState=false;
 try{
 const current=await api(s,w.root),d=dataOf(current);check(d.name===dataOf(w.doc).name&&(!d.deleting||d.deleting===2),'O perfil mudou ou está sendo excluído.');
 frozenState=d.deleting===2;
 // Avoid changing an already empty profile after an Android reset.
 if(!d.deleting&&!w.selected.length){
  phase='conferir se o perfil já está vazio';
  const [groups,links,invites]=await Promise.all([Promise.all(resetSections.map(k=>listDocs(s,w.root+'/'+k))),resetLinked(s,'deviceLinks',docId(w.doc)),resetLinked(s,'invites',docId(w.doc))]);
  if(groups.every(docs=>!docs.length)&&!links.length&&!invites.length){resetWork=null;journeyWork=null;note('O perfil já está vazio e sem aparelhos vinculados. Nenhuma alteração foi necessária.');return;}
 }
 phase='marcar o reinício do perfil';
 if(!d.deleting)await commit(s,[writeDoc(s,w.root,{deleting:2},current,['deleting'])]);
 frozenState=true;
 for(const kind of ['deviceLinks','invites']){
  phase=kind==='deviceLinks'?'desvincular os aparelhos':'retirar os convites';
  const docs=await resetLinked(s,kind,docId(w.doc));for(let i=0;i<docs.length;i+=100)await commit(s,docs.slice(i,i+100).map(x=>resetErase(s,x)));
 }
 for(const kind of resetSections){
  phase='limpar a seção '+kind;
  let docs;do{docs=await listDocs(s,w.root+'/'+kind);for(let i=0;i<docs.length;i+=100)await commit(s,docs.slice(i,i+100).map(x=>resetErase(s,x)));}while(docs.length);
 }
 if(w.selected.length){
  phase='atualizar os produtos de teste e suas referências';
  const catalog=clone(w.live);for(const k of w.selected)for(const field of ['labels','prices','images','placements','itemMeta'])delete catalog[field]?.[k];validate(catalog);
  const seasons=await listDocs(s,'seasons'),journey=await listDocs(s,'journey');const writes=[];
  for(const doc of seasons){const v=dataOf(doc),before=JSON.stringify(v);v.skills=(v.skills||[]).filter(sk=>!(sk.items||[]).some(x=>w.selected.includes(x)));v.boosts=(v.boosts||[]).filter(b=>!w.selected.includes(b.item));if(v.hints)v.hints=v.hints.filter(h=>!h.skill||v.skills.some(sk=>sk.id===h.skill));if(v.arcade)for(const g of v.arcade.games||[])if(w.selected.includes(g.reward))g.reward='';if(JSON.stringify(v)!==before)writes.push(writeDoc(s,pathOf(doc),v,doc));}
  for(const doc of journey){const v=dataOf(doc);if((v.items||[]).some(x=>w.selected.includes(x))||w.selected.includes(v.item)){v.enabled=false;writes.push(writeDoc(s,pathOf(doc),v,doc));}}
  writes.push(writeDoc(s,'public/game',catalog,w.catalog));check(writes.length<=450,'Muitas referências. A limpeza do perfil foi concluída; revise as referências do catálogo separadamente.');
  const result=await commit(s,writes);game=normalize(catalog);baseline.game=clone(game);times.game=result.writeResults.at(-1).updateTime;
 }

 // Verify while child writes are still frozen, then remove only the reset marker.
 phase='verificar a limpeza';
 for(const section of resetSections)check(!(await listDocs(s,w.root+'/'+section)).length,'Ainda há registros em '+section+'.');
 for(const kind of ['deviceLinks','invites'])check(!(await resetLinked(s,kind,docId(w.doc))).length,'Ainda há vínculos em '+kind+'.');
 phase='concluir o reinício preservando o cadastro';
 const frozen=await api(s,w.root);check(dataOf(frozen).deleting===2,'O estado do reinício mudou. Reabra a revisão.');
 await commit(s,[writeDoc(s,w.root,{},frozen,['deleting'])]);
 frozenState=false;
 note('Perfil zerado, celulares desvinculados e '+w.selected.length+' produtos retirados. Instale e vincule o celular novamente.');
 resetWork=null;journeyWork=null;
 }catch(error){
  throw Error('Falha ao '+phase+'. '+error.message+(frozenState?' O reinício está em andamento e pode ter removido dados. Reabra a revisão para retomar; não é necessário criar outro perfil.':' Nenhuma etapa posterior foi executada.'));
 }
}
const journeyDrawPrevious=draw;
draw=function(){journeyDrawPrevious();if(familyOnly()){journeyActive=false;return;}$('nav').insertAdjacentHTML('beforeend',jb('Jornada','open'));if(journeyActive)journeyRender();};
document.addEventListener('click',e=>{const x=e.target.closest('[data-op]');if(x&&(x.dataset.op.startsWith('tab:')||['season','leave','forget'].includes(x.dataset.op)))journeyActive=false;},true);
document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-journey]');if(!b||b.disabled||busy||dlg.open)return;b.disabled=true;
 try{
  check(!familyOnly(),'Esta área exige uma conta de administrador.');
  const op=b.dataset.journey,id=b.dataset.id;
  if(op==='open')await journeyOpen();else if(op==='edit')journeyEdit(id);else if(op==='review')journeyReview();else if(op==='export')journeyExport();else if(op==='reset-open')await resetOpen();
  else if(op==='samples'){for(const sample of journeySamples())if(!journeyWork.rows.some(x=>x.id===sample.id)){const {id,...data}=sample;journeyWork.rows.push({id,data,doc:null});}journeyRender();}
 }catch(e){const out=$('#journey-error');if(out)out.textContent=e.message;else note(e.message);}finally{b.disabled=false;}
});
const journeyBeforeUnload=window.onbeforeunload;window.onbeforeunload=e=>{if(journeyDirty()){e.preventDefault();e.returnValue='';}else journeyBeforeUnload?.(e);};
draw();

'use strict';
// Admin 1.5.1 — focused season workspace; published schema remains unchanged.
let seasonWork=null,seasonActive=false,seasonSection='';
const seasonActions=['','play','love','rest','clean','feed','energyMeal'];
const seasonStats=['','happy','energy','hygiene','satiety'];
const seasonPersonalities=['', 'Brincalhão','Carinhoso','Aventureiro','Curioso','Sonolento','Estiloso'];
const sb=(label,op,i='',style='')=>'<button type="button" class="'+style+'" data-season="'+op+'" data-index="'+esc(i)+'">'+esc(label)+'</button>';
const options=(label,id,values,labels,chosen)=>'<label><span id="'+id+'-label">'+esc(label)+'</span><select id="'+id+'" aria-labelledby="'+id+'-label">'+values.map((v,i)=>'<option value="'+esc(v)+'" '+(v===chosen?'selected':'')+'>'+esc(labels[i])+'</option>').join('')+'</select></label>';
const tick=(id,label,on)=>'<label class="row"><input type="checkbox" style="width:auto" id="'+id+'" '+(on?'checked':'')+'>'+esc(label)+'</label>';
const itemOptions=()=>['',...Object.keys(game.labels)];
const itemNames=()=>['Nenhum',...Object.values(game.labels)];
const seasonMonth=()=>monthOf(dayNow());
const monthLabel=m=>new Date(m+'-02T12:00:00').toLocaleDateString('pt-BR',{month:'long',year:'numeric'});
function seasonChanged(){return !!seasonWork&&(JSON.stringify(seasonWork.data)!==JSON.stringify(seasonWork.original)||diff('game').length>0||!!seasonWork.pendingJourney);}
function seasonRemember(){
 if(!seasonWork||!$('#season-title'))return;
 seasonWork.data.title=val('season-title');
 if($('#season-hints')){seasonWork.data.hintsEnabled=$('#season-hints').checked;seasonWork.data.hintEvery=num('season-every');}
}
function seasonShell(){
 $('nav').querySelectorAll('button').forEach(el=>el.classList.toggle('on',el.dataset.op==='season'));
 $('header').innerHTML='<div class=row><span class="badge '+(session?'live':'')+'">'+(session?'● '+esc(session.project):'Demonstração local')+'</span><small>Temporadas</small></div><div class=row>'+b(session?'Sair':'Conectar Firebase',session?'leave':'tab:7')+'</div>';
}
async function seasonEditor(){
 seasonActive=true;seasonSection='';
 if(seasonWork&&seasonWork.s===session){seasonHome();return;}
 seasonWork=null;seasonShell();
 $('article').innerHTML='<h1>📅 Temporadas</h1><p class=sub>Organize os itens, descobertas e jogos de cada mês.</p><div class="card season-picker">'+input('Mês da temporada','season-pick',seasonMonth(),'month')+sb('Abrir mês','open-month','','primary')+'<p>Escolha um mês para editar uma temporada existente ou começar uma nova.</p><button type=button data-summer=open>Abrir pacote de verão · janeiro/2027</button><small>Carrega os itens, efeitos e combinações aprovados em um rascunho para revisão.</small><div id=season-error role=alert></div></div>';
}
async function seasonOpenMonth(){
 const month=val('season-pick');check(/^\d{4}-(0[1-9]|1[0-2])$/.test(month),'Escolha o mês.');
 seasonRemember();
 if(seasonWork?.s===session&&seasonWork.month===month){seasonHome();return;}
 if(seasonWork&&seasonChanged()&&!confirm('Trocar de mês e descartar as alterações da temporada atual? Exporte o rascunho antes se quiser guardá-lo.'))return;
 const s=session,doc=s?await api(s,'seasons/'+month):{};check(s===session,'A conexão mudou. Reabra a temporada.');if(!seasonActive)return;
 const raw=doc.fields?dataOf(doc):{title:'Temporada '+month,skills:[],boosts:[]};
 raw.skills??=[];raw.boosts??=[];
 // Match the existing authoring rules for game rewards.
 for(const g of raw.arcade?.games||[])g.goal=Math.max(10,g.goal);
 raw.hints??=raw.skills.map(sk=>({id:sk.id,skill:sk.id,text:sk.hint}));
 raw.hintsEnabled??=true;raw.hintEvery??=1;
 seasonWork={month,s,doc,data:clone(raw),original:clone(raw)};seasonActive=true;seasonSection='';seasonHome();
}
const seasonSections=[
 ['items','📦','Itens e efeitos','Crie itens, defina a compra e ajuste o visual.'],
 ['skills','✨','Descobertas e combinações','Escolha as condições e o bônus de cada descoberta.'],
 ['hints','💡','Dicas','Escreva as dicas e defina quando serão liberadas.'],
 ['boosts','🎁','Bônus dos acessórios','Benefícios temporários enquanto um acessório está equipado.'],
 ['arcade','🎮','Minijogos e presentes','Configure jogos, metas e recompensas.']
];
function seasonItems(){
 const d=seasonWork.data,used=new Set([...(d.skills||[]).flatMap(s=>s.items||[]),...(d.boosts||[]).map(b=>b.item),...(d.arcade?.games||[]).map(g=>g.reward)]);
 return Object.keys(game.labels).filter(id=>game.itemMeta[id]?.season===seasonWork.month||used.has(id)||(!game.itemMeta[id]?.season&&game.itemMeta[id]?.action));
}
function seasonEffects(m){return Object.entries(m.effects||{}).filter(([,v])=>v>0).map(([k,v])=>({happy:'Felicidade',energy:'Energia',hygiene:'Higiene',satiety:'Saciedade',xp:'XP'}[k]||k)+' +'+v).join(' · ');}

function seasonEntry(title,description,actions){return '<div class="season-entry"><div><strong>'+esc(title)+'</strong><small>'+esc(description)+'</small></div><div class="row season-entry-actions">'+actions+'</div></div>';}
function seasonHome(){
 const w=seasonWork;check(w&&w.s===session,'Reabra a temporada.');seasonActive=true;const d=w.data;
 seasonShell();
 const counts={items:seasonItems().length,skills:d.skills.length,hints:d.hints.length,boosts:d.boosts.length,arcade:d.arcade?.games?.length||0};
 let html='<div class="row spread"><div><h1>📅 Temporadas</h1><p class=sub>Um assunto de cada vez, do conteúdo à publicação.</p></div><span id=season-status class=badge>'+seasonStatus()+'</span></div>';
 html+='<section class="card season-overview"><div class=row>'+input('Mês','season-pick',w.month,'month')+sb('Abrir mês','open-month')+'</div>'+input('Nome da temporada','season-title',d.title)+'<small>Período: '+esc(monthLabel(w.month))+'. Descobertas e bônus temporários valem durante esse mês; os itens adquiridos continuam no perfil.</small></section>';
 if(w.month==='2027-01')html+='<section class="card"><img class="summer-banner" src="conteudo/2027-01/banner-verao.png" alt="Praia e verão, identidade da Aventura de Verão"><h2>Aventura de Verão</h2><p>Pacote aprovado: itens fixos, itens de janeiro, sete descobertas, dicas, dois minijogos e a coleção de seis itens.</p><button type=button data-summer=load>Carregar pacote aprovado de janeiro</button><small>Mescla o conteúdo no rascunho. A publicação será feita na revisão abaixo.</small></section>';
 html+='<div class=season-grid>'+seasonSections.map(([key,icon,title,help])=>'<button class="season-tile '+(key===seasonSection?'selected':'')+'" type=button data-season="section" data-index="'+key+'" aria-expanded="'+(key===seasonSection)+'" aria-controls=season-content><span class=season-tile-icon aria-hidden=true>'+icon+'</span><strong>'+title+'</strong><small>'+help+'</small><span class=badge>'+counts[key]+' '+(counts[key]===1?'cadastrado':'cadastrados')+'</span></button>').join('')+'</div>';
 html+='<section id=season-content>';
 if(seasonSection){const def=seasonSections.find(x=>x[0]===seasonSection);html+='<div class="card season-detail"><h2>'+def[1]+' '+def[2]+'</h2><p>'+def[3]+'</p>'+seasonContent(seasonSection,d)+'</div>';}
 else html+='<p class=season-empty>Escolha um cartão acima para começar.</p>';
 html+='</section><section class="card season-publish"><div><h2>Publicação</h2><p>As alterações só chegam ao aplicativo depois de publicar. A publicação inclui a temporada e as mudanças pendentes do catálogo geral.</p><small>O rascunho fica nesta aba enquanto ela estiver aberta. Exporte uma cópia para guardá-lo antes de sair.</small></div><div class=row>'+sb('Exportar rascunho','export')+sb(session?'Revisar e publicar':'Revisar e exportar','review','','primary')+'</div></section><div id=season-error role=alert></div>';
 $('article').innerHTML=html;
 $('#season-title').oninput=()=>{seasonRemember();seasonUpdateStatus();};
 if($('#season-hints'))$('#season-hints').onchange=()=>{seasonRemember();seasonUpdateStatus();};
 if($('#season-every'))$('#season-every').oninput=()=>{seasonRemember();seasonUpdateStatus();};
}
function seasonStatus(){return seasonChanged()?'Alterações não publicadas':seasonWork.doc.fields?'Sem alterações pendentes':'Nova temporada · não publicada';}
function seasonUpdateStatus(){if($('#season-status'))$('#season-status').textContent=seasonStatus();}
function seasonContent(key,d){
 let h='';
 if(key==='items'){
  h+=sb('+ Criar item','item',-1,'primary');
  for(const id of seasonItems()){
   const m=game.itemMeta[id]||{},action=m.action,price=game.prices[id]||0;
   const use=action?(m.consumable?'Consumível':'Reutilizável'):'Acessório para vestir';
   h+=seasonEntry(game.labels[id],use+' · '+(m.season?'Temporada '+m.season:'Permanente')+' · '+(m.exclusive?'Exclusivo de conquista':price?price+' moedas':'Fora da loja')+(seasonEffects(m)?' · '+seasonEffects(m):''),sb('Editar item','item',id));
  }
  if(!seasonItems().length)h+='<p class=season-empty>Nenhum item carregado neste mês. Para janeiro/2027, use Carregar pacote aprovado de janeiro.</p>';
 }
 if(key==='skills'){
  h+='<p>As condições escolhidas precisam ocorrer juntas. Até 8 descobertas por temporada.</p>'+sb('+ Criar descoberta','skill',-1,'primary');
  d.skills.forEach((v,i)=>h+=seasonEntry(v.title,v.items.map(id=>game.labels[id]||id).join(' + ')||'Sem combinação de itens',sb('Editar','skill',i)+sb('Remover','remove-skill',i)));
  if(!d.skills.length)h+='<p class=season-empty>Nenhuma descoberta cadastrada.</p>';
 }
 if(key==='hints'){
  h+=tick('season-hints','Liberar dicas gratuitas',d.hintsEnabled)+input('Missões confirmadas para liberar cada dica','season-every',d.hintEvery,'number','min="1" max="20"')+'<p>As dicas não lidas acumulam. A criança toca na lâmpada sobre o pet para ler. Dicas vinculadas a descobertas já realizadas são ocultadas.</p>'+sb('+ Criar dica','hint',-1,'primary');
  d.hints.forEach((v,i)=>h+=seasonEntry((i+1)+'. '+v.text,d.skills.find(x=>x.id===v.skill)?.title||'Sem descoberta vinculada',sb('Editar','hint',i)+(i?sb('↑ Subir','up-hint',i):'')+(i<d.hints.length-1?sb('↓ Descer','down-hint',i):'')+sb('Remover','remove-hint',i)));
  if(!d.hints.length)h+='<p class=season-empty>Nenhuma dica cadastrada. Até 24 dicas por temporada.</p>';
 }
 if(key==='boosts'){
  h+='<p>O bônus vale apenas enquanto o acessório estiver equipado e durante o mês desta temporada. Até 8 bônus.</p>'+sb('+ Criar bônus','boost',-1,'primary');
  d.boosts.forEach((v,i)=>h+=seasonEntry(game.labels[v.item]||v.item,({happy:'Felicidade',energy:'Energia',hygiene:'Higiene',satiety:'Saciedade'}[v.stat]||v.stat)+' +'+v.amount+' pontos',sb('Editar','boost',i)+sb('Remover','remove-boost',i)));
  if(!d.boosts.length)h+='<p class=season-empty>Nenhum bônus de acessório cadastrado.</p>';
 }
 if(key==='arcade'){
  h+='<p>Três vitórias completam um nível. Até um nível por dia em cada jogo. O presente definido nesta temporada é entregue automaticamente após 10 a 31 dias concluídos, conforme a meta.</p>'+sb('+ Adicionar minijogo','arcade',-1,'primary');
  (d.arcade?.games||[]).forEach((v,i)=>h+=seasonEntry(v.title,v.goal+' dias concluídos · '+(game.labels[v.reward]||'Sem presente')+' · '+v.coins+' moedas / '+v.xp+' XP por dia',(v.id==='search'?sb('Editar palavras','words',i,'primary'):'')+sb('Editar jogo','arcade',i)+sb('Remover','remove-arcade',i)));
  if(!d.arcade?.games?.length)h+='<p class=season-empty>Nenhum minijogo cadastrado.</p>';
  h+='<details class=season-technical><summary>Manutenção de jogos antigos</summary><p>Use apenas para atualizar os jogos antigos de dezembro de 2026 ou janeiro de 2027 para dez níveis. A operação altera os jogos já publicados, separadamente deste rascunho.</p>'+b('Atualizar jogos para 10 níveis','season-v2')+'</details>';
 }
 return h;
}
function seasonBack(){setTimeout(()=>{if(seasonActive)seasonHome();},0);}
function seasonExport(){
 seasonRemember();const a=document.createElement('a');a.download='PetQuest-temporada-'+seasonWork.month+'.json';
 a.href=URL.createObjectURL(new Blob([JSON.stringify({month:seasonWork.month,season:seasonWork.data,catalog:game,...(seasonWork.pendingJourney?{journey:[{id:seasonWork.pendingJourney.id,...seasonWork.pendingJourney.data}]}:{})},null,2)],{type:'application/json'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
}
function seasonReview(){
 seasonRemember();const w=seasonWork;check(w&&w.s===session,'Reabra a temporada.');validate(game);validateSeason(w.data,w.month);
 const d=w.data,old=w.original;
 if(w.pendingJourney)journeyValidate(w.pendingJourney.id,w.pendingJourney.data);
 const parts=[['Nome',d.title,old.title],['Descobertas',d.skills,old.skills],['Dicas',d.hints,old.hints],['Distribuição de dicas',{enabled:d.hintsEnabled,every:d.hintEvery},{enabled:old.hintsEnabled,every:old.hintEvery}],['Bônus dos acessórios',d.boosts,old.boosts],['Minijogos',d.arcade,old.arcade]];
 const changes=parts.filter(x=>JSON.stringify(x[1])!==JSON.stringify(x[2])).map(x=>x[0]);
 const cat=diff('game');
 let h='<p><strong>'+esc(d.title)+'</strong> · '+esc(monthLabel(w.month))+'</p><ul><li>'+d.skills.length+' descobertas</li><li>'+d.hints.length+' dicas · '+(d.hintsEnabled?'uma a cada '+d.hintEvery+' missões confirmadas':'distribuição desativada')+'</li><li>'+d.boosts.length+' bônus de acessórios</li><li>'+(d.arcade?.games?.length||0)+' minijogos</li></ul>';
 if(w.pendingJourney)h+='<p>Coleção Aventura de Verão: seis itens, celebração única, sem moedas, XP ou tempo de tela adicional.</p>';
 h+='<h3>Alterações desta publicação</h3><p>'+esc(changes.length?changes.join(', '):w.doc.fields?'Sem mudanças na configuração da temporada.':'Criação da temporada.')+'</p>';
 if(cat.length){
  const names={itemMeta:'Regras dos itens',placements:'Encaixes',labels:'Nomes',prices:'Preços',images:'Imagens',animals:'Pets',ideas:'Missões',prizes:'Prêmios',bonus:'XP da comida',words:'Palavras dos jogos',phrases:'Frases',searchOffset:'Dificuldade do caça-palavras',sequenceOffset:'Dificuldade da sequência'};
  h+='<p class=steps>O catálogo geral também será publicado: '+esc(cat.map(k=>names[k]||k).join(', '))+'. Isso inclui alterações feitas em outras áreas do painel.</p>';
 }
 h+='<p class=steps>'+(w.s?'Ao publicar, o conteúdo será enviado a '+esc(w.s.project)+' para todos os perfis. Os jogos serão verificados. Referências antigas serão atualizadas somente para arquivos reconhecidos deste pacote.':'Demonstração: será baixado um arquivo com o rascunho. Nenhum conteúdo será publicado.')+'</p>';
 modal('Revisar temporada',h,w.s?'Publicar temporada e catálogo':'Exportar rascunho',async()=>{
  check(seasonWork===w&&session===w.s,'A conexão ou a temporada mudou. Reabra a revisão.');
  if(!w.s){seasonExport();note('Rascunho exportado.');return;}
  const verified=clone(d);
  for(const g of verified.arcade?.games||[])g.sha256=await verifySeasonGame(g,true);
  check(seasonWork===w&&session===w.s,'Reabra a temporada.');
  const catOld=times.game?{updateTime:times.game}:null;
  const writes=[writeDoc(w.s,'public/game',game,catOld),writeDoc(w.s,'seasons/'+w.month,verified,w.doc)];
  if(w.pendingJourney)writes.push(writeDoc(w.s,'journey/'+w.pendingJourney.id,w.pendingJourney.data,w.pendingJourney.doc));
  const result=await commit(w.s,writes);
  times.game=result.writeResults[0].updateTime;baseline.game=clone(game);
  w.data=verified;w.doc={fields:encode(verified).mapValue.fields,updateTime:result.writeResults[1].updateTime};w.original=clone(verified);
  if(w.pendingJourney){
   const x=w.pendingJourney;x.doc={name:'projects/'+w.s.project+'/databases/(default)/documents/journey/'+x.id,updateTime:result.writeResults[2].updateTime};
   if(journeyWork?.s===w.s)for(const list of [journeyWork.rows,journeyWork.original]){const i=list.findIndex(y=>y.id===x.id);if(i<0)list.push(clone(x));else list[i]=clone(x);}
   w.pendingJourney=null;
  }
  note('Temporada, catálogo e coleção publicados.');
 });
}
function seasonSkill(i){
 const list=seasonWork.data.skills,old=list[i];
 const v=old||{id:'habilidade_'+crypto.randomUUID().slice(0,8),title:'',hint:'',personality:'',stat:'',threshold:0,action:'',items:[],firstDay:false,percent:10};
 let html=input('Nome da descoberta','sk-title',v.title)+input('Dica inicial','sk-hint',v.hint)+options('Personalidade','sk-personality',seasonPersonalities,['Qualquer',...seasonPersonalities.slice(1)],v.personality)+options('Interação antes da missão','sk-action',seasonActions,['Qualquer','Brincar','Carinho','Descansar','Limpar','Alimentar','Lanche energético'],v.action)+options('Indicador mínimo','sk-stat',seasonStats,['Nenhum','Felicidade','Energia','Higiene','Saciedade'],v.stat)+input('Valor mínimo (%)','sk-threshold',v.threshold,'number','min="0" max="100"');
 for(let k=0;k<3;k++)html+=options('Item necessário '+(k+1),'sk-item'+k,itemOptions(),itemNames(),v.items[k]||'');
 html+='<details class=season-technical><summary>Detalhes técnicos</summary>'+input('Identificador permanente','sk-id',v.id,'text',old?'readonly':'')+'</details>';
  html+=tick('sk-first','Somente no primeiro dia equipado',v.firstDay)+input('Bônus de XP da missão (%)','sk-percent',v.percent,'number','min="1" max="20"')+'<p>As condições escolhidas devem ocorrer juntas. Aplica o maior bônus válido, com teto total de 20 XP por dia.</p>';
 modal(old?'Editar descoberta':'Criar descoberta',html,'Guardar no rascunho',()=>{
  const next={id:val('sk-id'),title:val('sk-title'),hint:val('sk-hint'),personality:val('sk-personality'),action:val('sk-action'),stat:val('sk-stat'),threshold:num('sk-threshold'),percent:num('sk-percent'),items:[0,1,2].map(k=>val('sk-item'+k)).filter(Boolean),firstDay:$('#sk-first').checked};
  check(new Set(next.items).size===next.items.length,'Escolha itens diferentes.');
  const data=clone(seasonWork.data);data.skills[i<0?data.skills.length:i]=next;validateSeason(data,seasonWork.month);seasonWork.data=data;seasonBack();
 });
}
function seasonHint(i){
 const list=seasonWork.data.hints,old=list[i],v=old||{id:'dica_'+crypto.randomUUID().slice(0,8),text:'',skill:''};
 const skills=seasonWork.data.skills;
 modal(old?'Editar dica':'Criar dica',area('Texto mostrado no balão (até 160 caracteres)','hint-text',v.text)+options('Ocultar quando esta habilidade for descoberta','hint-skill',['',...skills.map(x=>x.id)],['Nenhuma',...skills.map(x=>x.title)],v.skill)+'<details class=season-technical><summary>Detalhes técnicos</summary>'+input('Identificador permanente','hint-id',v.id,'text',old?'readonly':'')+'</details>','Guardar no rascunho',()=>{
  const next={id:val('hint-id'),text:val('hint-text'),skill:val('hint-skill')};
  const data=clone(seasonWork.data);data.hints[i<0?data.hints.length:i]=next;validateSeason(data,seasonWork.month);seasonWork.data=data;seasonBack();
 });
}
function seasonBoost(i){
 const list=seasonWork.data.boosts,v=list[i]||{item:'',stat:'happy',amount:10};
 modal('Bônus enquanto equipado',options('Acessório equipado','boost-item',itemOptions().filter(id=>!game.itemMeta[id]?.action&&id!=='item_ball'&&id!=='food'&&id!=='energy_food'),itemOptions().filter(id=>!game.itemMeta[id]?.action&&id!=='item_ball'&&id!=='food'&&id!=='energy_food').map(id=>game.labels[id]||'Escolha um acessório'),v.item)+options('Indicador','boost-stat',seasonStats.slice(1),['Felicidade','Energia','Higiene','Saciedade'],v.stat)+input('Aumento em pontos (1 a 30)','boost-amount',v.amount,'number','min="1" max="30"'),'Guardar no rascunho',()=>{
  const data=clone(seasonWork.data);data.boosts[i<0?data.boosts.length:i]={item:val('boost-item'),stat:val('boost-stat'),amount:num('boost-amount')};validateSeason(data,seasonWork.month);seasonWork.data=data;seasonBack();
 });
}
function seasonItem(key){
 const fresh=key==='-1',id=fresh?'item_'+crypto.randomUUID().slice(0,12).replace('-',''):key,m=game.itemMeta[id]||{},e=m.effects||{};
 let html='<h3>Identificação</h3>'+input('Nome do item','si-name',game.labels[id]||'')+options('Disponibilidade','si-season',['',seasonWork.month],['Permanente','Temporada '+seasonWork.month],fresh?seasonWork.month:m.season||'')+file('Imagem do item')+(game.images[id]?'<div class=tiny>'+picture(id)+'</div>':'');
 html+='<h3>Como conquistar</h3><div class=row>'+input('Preço em moedas (0 = fora da loja)','si-price',game.prices[id]??30,'number','min="0" max="99999"')+options('Raridade','si-rarity',['Comum','Incomum','Raro','Épico','Lendário'],['Comum','Incomum','Raro','Épico','Lendário'],m.rarity||'Comum')+'</div>'+tick('si-exclusive','Exclusivo de conquista — não vender na loja',!!m.exclusive);
 html+='<h3>Como usar</h3>'+options('Tipo de item','si-kind',['style','action'],['Acessório para vestir','Item de interação'],m.action?'action':'style');
 html+='<div id=si-style><p>Permanece no armário e pode ser vestido. Configure benefícios na área Bônus dos acessórios.</p>'+(fresh?'<small>Guarde o item no rascunho para ajustar o encaixe visual.</small>':sb('Ajustar encaixe visual','fit-item',id))+'</div>';
 html+='<div id=si-interaction>'+options('Interação','si-action',seasonActions.slice(1),['Brincar','Carinho','Descansar','Banho','Alimentar','Lanche energético'],m.action||'play')+tick('si-consumable','Consumir uma porção ao usar',!!m.consumable)+'<h3>Efeitos ao usar</h3><p>Aumento em pontos, limitado a 100 em cada indicador.</p><div class=season-fields>';
 for(const [k,label] of [['happy','Felicidade'],['energy','Energia'],['hygiene','Higiene'],['satiety','Saciedade']])html+=input(label+' (0 a 30)','si-'+k,e[k]||0,'number','min="0" max="30"');
 html+='</div><div id=si-xp-group>'+input('XP por porção (0 a 100)','si-xp',e.xp||0,'number','min="0" max="100"')+'</div><small id=si-repeat>Itens reutilizáveis não concedem XP a cada uso.</small></div>';
 html+='<details class=season-technical><summary>Detalhes técnicos</summary>'+input('Identificador permanente','si-id',id,'text','readonly')+'</details><p>A disponibilidade determina se a venda é permanente ou limitada ao mês escolhido. Quem adquirir o item poderá continuar usando-o.</p>';
 modal(fresh?'Criar item da temporada':'Editar item da temporada',html,'Guardar no rascunho',()=>seasonSaveItem(id,m));
 const visibility=()=>{const action=val('si-kind')==='action';$('#si-style').hidden=action;$('#si-interaction').hidden=!action;$('#si-xp-group').hidden=!$('#si-consumable').checked;$('#si-repeat').hidden=$('#si-consumable').checked;};
 $('#si-kind').onchange=visibility;$('#si-consumable').onchange=visibility;visibility();
 if($('#si-exclusive'))$('#si-exclusive').onchange=()=>{$('#si-price').disabled=$('#si-exclusive').checked;};
 $('#si-price').disabled=$('#si-exclusive').checked;
}
async function seasonSaveItem(id,m){
 const img=await image(),next=clone(game);next.labels[id]=val('si-name');next.prices[id]=$('#si-exclusive').checked?0:num('si-price');if(img)next.images[id]=img;
 check(next.images[id]||Object.hasOwn(defaults.labels,id),'Escolha uma imagem.');
 const month=seasonWork.month,date=new Date(month+'-01T00:00:00Z');date.setUTCMonth(date.getUTCMonth()+1);
 const meta={...m,rarity:val('si-rarity'),exclusive:$('#si-exclusive').checked};
 if(val('si-season'))Object.assign(meta,{season:month,releaseDay:dayOf(month+'-01'),endDay:Math.floor(date.getTime()/86400000)});
 else{delete meta.season;delete meta.releaseDay;delete meta.endDay;}
 if(val('si-kind')==='action'){
  meta.action=val('si-action');meta.consumable=$('#si-consumable').checked;
  meta.effects=Object.fromEntries(['happy','energy','hygiene','satiety'].map(k=>[k,num('si-'+k)]));meta.effects.xp=meta.consumable?num('si-xp'):0;
 }else{delete meta.action;delete meta.consumable;delete meta.effects;}
 if(baseline.game.labels[id])check((baseline.game.itemMeta[id]?.action||'')===(meta.action||'')&&!!baseline.game.itemMeta[id]?.consumable===!!meta.consumable,'Preserve o tipo e o consumo de um item já publicado; crie outro item para mudar.');
 next.itemMeta[id]=meta;validate(next);game=next;seasonBack();
}
async function seasonArcade(i){
 const games=seasonWork.data.arcade?.games||[],old=games[i],month=seasonWork.month;
 const v=old||{id:(games.some(g=>g.id==='search')?'sequence':'search'),title:'',path:'arcade/'+month+'/novo.html',sha256:'',release:month+'-01',goal:10,reward:'',coins:5,xp:5};
 let html=input('Nome do minijogo','sa-title',v.title)+input('Data de liberação','sa-release',v.release,'date');
 html+='<h3>Metas e recompensas</h3>'+input('Dias concluídos para ganhar o presente','sa-goal',Math.max(10,v.goal),'number','min="10" max="31"')+options('Presente ao cumprir a meta','sa-reward',itemOptions().filter(id=>!id||game.itemMeta[id]?.exclusive),itemOptions().filter(id=>!id||game.itemMeta[id]?.exclusive).map(id=>game.labels[id]||'Sem presente'),v.reward)+'<div class=row>'+input('Moedas por dia concluído','sa-coins',v.coins||0,'number','min="0" max="50"')+input('XP por dia concluído','sa-xp',v.xp||0,'number','min="0" max="50"')+'</div>';
 html+='<h3>Conteúdo do jogo</h3>'+options('Como preparar o jogo','sa-source',['existing','model'],['Usar jogo existente','Criar com modelo'],'existing');
 html+='<div id=sa-existing><p>Selecione o arquivo HTML para calcular a verificação ou mantenha o arquivo já configurado.</p>'+file('Selecionar arquivo HTML','sa-html','text/html,.html')+'</div>';
 html+='<div id=sa-create>'+options('Modelo','sa-model',['search','sequence','numeric'],['Caça-palavras','Sequência de figuras','Sequência numérica'],'search')+'<div id=sa-words-group>'+area('Palavras (uma por linha; 3 a 8 letras)','sa-words',game.words.join('\n'))+'</div><div id=sa-symbols-group>'+input('Seis figuras, separadas por espaço','sa-symbols','🔺 🟡 🟪 🔷 ⭐ 🟢')+'</div>'+sb('Gerar e baixar jogo','generate')+'</div>';
 html+='<div class=steps><strong>Antes de publicar a temporada</strong><p>O arquivo HTML precisa estar no site do painel. Gerar ou selecionar o arquivo aqui não publica o jogo.</p><small id=sa-destination></small><small id=sa-file-status></small></div>';
 html+='<details class=season-technical><summary>Detalhes técnicos e endereço do arquivo</summary>'+input('Identificador permanente','sa-id',v.id,'text',old?'readonly':'')+input('Caminho do HTML no site','sa-path',v.path)+input('Verificação SHA-256 do HTML','sa-sha',v.sha256)+'</details>';
 modal(old?'Editar minijogo':'Adicionar minijogo',html,'Guardar no rascunho',()=>{
  const next={id:val('sa-id'),title:val('sa-title'),release:val('sa-release'),goal:num('sa-goal'),reward:val('sa-reward'),coins:num('sa-coins'),xp:num('sa-xp'),path:val('sa-path'),sha256:val('sa-sha')};
  if(old?.words&&next.id==='search')next.words=old.words;
  const data=clone(seasonWork.data);data.arcade??={schema:1,month,title:data.title,games:[]};data.arcade.title=data.title;
  check(['search','sequence'].includes(next.id),'Use search ou sequence para compartilhar a progressão do minijogo.');data.arcade.games[i<0?data.arcade.games.length:i]=next;validateSeason(data,month);seasonWork.data=data;seasonBack();
 });
 const visibility=()=>{const model=val('sa-source')==='model';$('#sa-existing').hidden=model;$('#sa-create').hidden=!model;$('#sa-words-group').hidden=val('sa-model')!=='search';$('#sa-symbols-group').hidden=val('sa-model')!=='sequence';};
 $('#sa-source').onchange=visibility;$('#sa-model').onchange=visibility;visibility();seasonGameStatus();
 $('#sa-path').oninput=seasonGameStatus;
 $('#sa-html').onchange=async()=>{try{const f=$('#sa-html').files[0];check(f&&f.size<=524288,'Use HTML de até 512 KB.');$('#sa-sha').value=await shaHex(await f.arrayBuffer());seasonGameStatus('Arquivo selecionado e verificação calculada.');}catch(e){$('#error').textContent=e.message;}};
}
function seasonGameStatus(message=''){
 if(!$('#sa-destination'))return;
 $('#sa-destination').textContent='Local no site: '+val('sa-path');
 $('#sa-file-status').textContent=message||(val('sa-sha')?'Verificação configurada. O arquivo publicado será conferido na publicação.':'Prepare um arquivo antes de guardar o minijogo.');
}
async function shaHex(bytes){return [...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(b=>b.toString(16).padStart(2,'0')).join('');}
async function generateSeasonGame(){
 const kind=val('sa-model'),id=val('sa-id');check(/^[a-z0-9_-]{1,32}$/.test(id),'Confira o identificador.');
 const words=[...new Set(fields(val('sa-words').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')))];
 const symbols=val('sa-symbols').split(/\s+/).filter(Boolean);check(kind!=='search'||words.length>=15&&words.every(w=>/^[A-Z]{3,8}$/.test(w)),'Informe pelo menos 15 palavras de 3 a 8 letras.');
 check(kind!=='sequence'||(symbols.length===6&&new Set(symbols).size===6&&symbols.every(s=>s.length<=8)),'Escolha seis figuras diferentes.');
 const res=await fetch('arcade/templates/base.html',{cache:'no-store'});check(res.ok,'Modelo não disponível. Publique a pasta arcade/templates.');
 let html=await res.text();
 // JSON is escaped as text within a script; input cannot terminate the script element.
 const js=v=>JSON.stringify(v).replace(/</g,'\\u003c');
 html=html.replace("const kind='search'",'const kind='+js(kind)).replace(/const words=.*?;\n/,'const words='+js(words)+';\n').replace(/const symbols=.*?;\n/,'const symbols='+js(symbols)+';\n');
 const bytes=new TextEncoder().encode(html);$('#sa-sha').value=await shaHex(bytes);$('#sa-path').value='arcade/'+seasonWork.month+'/'+id+'.html';
 const a=document.createElement('a');a.download=id+'.html';a.href=URL.createObjectURL(new Blob([bytes],{type:'text/html'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);seasonGameStatus('Jogo gerado e baixado. Coloque o arquivo no site antes de publicar a temporada.');note('Jogo gerado e baixado.');
}
const validateCatalogPrevious=validate;
validate=function(g){
 validateCatalogPrevious(g);
 for(const [id,m] of Object.entries(g.itemMeta)){
  check(m.season===undefined||/^\d{4}-(0[1-9]|1[0-2])$/.test(m.season),'Mês do item inválido.');
  if(!m.action)continue;
  check(/^item_[a-z0-9_]{1,27}$/.test(id)&&seasonActions.slice(1).includes(m.action)&&typeof m.consumable==='boolean','Uso do item inválido.');
  check(m.effects&&['happy','energy','hygiene','satiety'].every(k=>int(m.effects[k]??0,0,30))&&int(m.effects.xp??0,0,100),'Efeitos inválidos.');
  check(m.consumable||!(m.effects.xp),'XP repetido exige item consumível.');
 }
};
const validateSeasonPrevious=validateSeason;
validateSeason=function(o,month){
 validateSeasonPrevious(o,month);
 check(typeof(o.hintsEnabled??true)==='boolean'&&int(o.hintEvery??1,1,20),'Confira a frequência das dicas.');
 const ids=new Set();check(Array.isArray(o.hints??[])&&(o.hints??[]).length<=24,'Máximo de 24 dicas.');
 for(const h of o.hints??[]){check(/^[a-z0-9_-]{1,32}$/.test(h.id)&&!ids.has(h.id)&&str(h.text,160)&&typeof h.skill==='string'&&(!h.skill||o.skills.some(s=>s.id===h.skill)),'Confira identificador, texto e habilidade da dica.');ids.add(h.id);}
 for(const g of o.arcade?.games||[])check(int(g.goal,10,31),'Presentes exigem de 10 a 31 dias.');
 for(const sk of o.skills){
  const used=sk.items.filter(id=>game.itemMeta[id]?.action||id==='item_ball');
  check(used.length<=1&&(!used.length||sk.action===(game.itemMeta[used[0]]?.action||'play')),'Combine no máximo um item de ação, com a ação correspondente.');
  check(!sk.firstDay||!used.length,'Primeiro dia equipado exige acessórios para vestir.');
 }
 for(const b of o.boosts||[])check(!game.itemMeta[b.item]?.action&&b.item!=='item_ball','Efeito equipado exige acessório para vestir.');
};
const drawSeasonsPrevious=draw;
draw=function(){
 drawSeasonsPrevious();
 if(familyOnly()){seasonActive=false;return;}
 $('nav').insertAdjacentHTML('beforeend','<button data-op="season" class="'+(seasonActive?'on':'')+'"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M5 4h14a2 2 0 0 1 2 2v14H3V6a2 2 0 0 1 2-2zM7 2v5M17 2v5M3 10h18M7 14h3M14 14h3M7 17h3"/></svg>Temporadas</button>');
 if(seasonActive){if(seasonWork?.s===session)seasonHome();else seasonEditor();}
};
document.addEventListener('click',e=>{
 const button=e.target.closest('[data-op]');if(!button)return;
 if(button.dataset.op==='season'){seasonRemember();return;}
 if(button.dataset.op.startsWith('tab:')||['leave','forget'].includes(button.dataset.op)){seasonRemember();seasonActive=false;}
},true);
document.addEventListener('click',async e=>{
 const button=e.target.closest('[data-season]');if(!button||button.disabled||busy||$('#ok')?.disabled&&dlg.open)return;
 const op=button.dataset.season,key=button.dataset.index,i=Number(key);button.disabled=true;
 try{
  check(!familyOnly(),'Esta área exige uma conta de administrador.');
  seasonRemember();
  if(op==='open-month')await seasonOpenMonth();
  else if(op==='section'){seasonSection=key;seasonHome();$('#season-content').scrollIntoView({block:'start',behavior:'smooth'});}
  else if(op==='review')seasonReview();
  else if(op==='item')seasonItem(key);
  else if(op==='fit-item'){
   await seasonSaveItem(key,game.itemMeta[key]||{});
   // Cancel the deferred workspace repaint while the fitting dialog is open.
   fitting(key,false);
  }
  else if(op==='skill')seasonSkill(i);else if(op==='hint')seasonHint(i);else if(op==='boost')seasonBoost(i);else if(op==='words')await editSeasonWords(i);else if(op==='arcade')await seasonArcade(i);else if(op==='generate')await generateSeasonGame();
  else if(op==='export'){seasonExport();note('Rascunho exportado.');}
  else if(op.startsWith('remove-')){
   if(!confirm('Remover do rascunho?'))return;
   const k=op.slice(7),d=seasonWork.data;
   if(k==='arcade')d.arcade.games.splice(i,1);
   else if(k==='skill'){const id=d.skills[i].id;d.skills.splice(i,1);d.hints=d.hints.filter(h=>h.skill!==id);}
   else d[k==='hint'?'hints':'boosts'].splice(i,1);
   seasonHome();
  }else if(op==='up-hint'||op==='down-hint'){
   const a=seasonWork.data.hints,j=i+(op==='up-hint'?-1:1);if(j>=0&&j<a.length)[a[i],a[j]]=[a[j],a[i]];seasonHome();
  }
 }catch(err){const el=dlg.open?$('#error'):$('#season-error');if(el){el.textContent=err.message;el.scrollIntoView({block:'center'})}else note(err.message);}
 finally{button.disabled=false;}
});
const seasonBeforeUnload=window.onbeforeunload;
window.onbeforeunload=e=>{seasonRemember();if(seasonChanged()){e.preventDefault();e.returnValue='';}else if(seasonBeforeUnload)seasonBeforeUnload(e);};
if(game)draw();

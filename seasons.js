'use strict';
// Admin 1.5 — declarative season authoring, compatible with Android 0.7.2.
let seasonWork=null;
const seasonActions=['','play','love','rest','clean','feed','energyMeal'];
const seasonStats=['','happy','energy','hygiene','satiety'];
const seasonPersonalities=['', 'Brincalhão','Carinhoso','Aventureiro','Curioso','Sonolento','Estiloso'];
const sb=(label,op,i='')=>'<button type="button" data-season="'+op+'" data-index="'+esc(i)+'">'+esc(label)+'</button>';
const options=(label,id,values,labels,chosen)=>'<label>'+esc(label)+'<select id="'+id+'">'+values.map((v,i)=>'<option value="'+esc(v)+'" '+(v===chosen?'selected':'')+'>'+esc(labels[i])+'</option>').join('')+'</select></label>';
const tick=(id,label,on)=>'<label class="row"><input type="checkbox" style="width:auto" id="'+id+'" '+(on?'checked':'')+'>'+esc(label)+'</label>';
const itemOptions=()=>['',...Object.keys(game.labels)];
const itemNames=()=>['Nenhum',...Object.values(game.labels)];
function seasonMonth(){return monthOf(dayNow());}
async function seasonEditor(){
 modal('Temporadas',input('Mês','season-pick',seasonWork?.month||seasonMonth(),'month')+'<p>Crie itens, efeitos, habilidades, dicas e presentes sem editar JSON. Os rascunhos só entram no jogo após publicar.</p>','Abrir',async()=>{
  const month=val('season-pick');check(/^\d{4}-(0[1-9]|1[0-2])$/.test(month),'Escolha o mês.');
  if(seasonWork?.month===month&&seasonWork.s===session){setTimeout(seasonHome,0);return;}
  const s=session,doc=s?await api(s,'seasons/'+month):{};
  const raw=doc.fields?dataOf(doc):{title:'Temporada '+month,skills:[],boosts:[]};
  raw.skills??=[];raw.boosts??=[];
  for(const g of raw.arcade?.games||[])g.goal=Math.max(10,g.goal);
  raw.hints??=raw.skills.map(sk=>({id:sk.id,skill:sk.id,text:sk.hint}));
  raw.hintsEnabled??=true;raw.hintEvery??=1;
  seasonWork={month,s,doc,data:clone(raw)};setTimeout(seasonHome,0);
 });
}
function seasonRemember(){
 if(!$('#season-title'))return;
 seasonWork.data.title=val('season-title');seasonWork.data.hintsEnabled=$('#season-hints').checked;seasonWork.data.hintEvery=num('season-every');
}
function seasonHome(){
 const w=seasonWork;check(w&&w.s===session,'Reabra a temporada.');const d=w.data;
 let html=input('Nome da temporada','season-title',d.title)+tick('season-hints','Ativar dicas gratuitas',d.hintsEnabled)+input('Liberar uma dica a cada quantas missões confirmadas?','season-every',d.hintEvery,'number','min="1" max="20"');
 html+='<p>De '+w.month+'-01 até o início do mês seguinte. As combinações e bônus temporários valem somente neste mês.</p><h3>Itens e presentes</h3>'+sb('+ Criar item da temporada','item',-1);
 Object.keys(game.itemMeta).filter(id=>game.itemMeta[id].season===w.month).forEach(id=>html+='<div class=card><strong>'+esc(game.labels[id])+'</strong> '+sb('Editar item','item',id)+sb('Encaixe visual','fit',id)+'</div>');
 html+='<h3>Habilidades e combinações ('+d.skills.length+'/8)</h3>'+sb('+ Habilidade','skill',-1);
 d.skills.forEach((v,i)=>html+='<div class=card>'+esc(v.title)+' '+sb('Editar','skill',i)+sb('Remover','remove-skill',i)+'</div>');
 html+='<h3>Dicas ('+d.hints.length+'/24)</h3><p>Uma missão confirmada pode liberar uma dica. Não lidas acumulam. A lâmpada sobre o pet abre a dica no balão. Dicas de descobertas realizadas são ocultadas.</p>'+sb('+ Dica','hint',-1);
 d.hints.forEach((v,i)=>html+='<div class=card>'+esc(v.text)+' '+sb('Editar','hint',i)+sb('↑','up-hint',i)+sb('↓','down-hint',i)+sb('Remover','remove-hint',i)+'</div>');
 html+='<h3>Efeitos enquanto equipado ('+d.boosts.length+'/8)</h3>'+sb('+ Efeito temporário','boost',-1);
 d.boosts.forEach((v,i)=>html+='<div class=card>'+esc(game.labels[v.item]||v.item)+' • '+esc(v.stat)+' +'+v.amount+' '+sb('Editar','boost',i)+sb('Remover','remove-boost',i)+'</div>');
 html+='<h3>Minijogos e presentes</h3><p>No máximo uma conclusão por dia em cada jogo. Os presentes exigem pelo menos dez dias aprovados. Você pode usar um HTML existente ou gerar um jogo com os modelos incluídos.</p>'+sb('+ Minijogo','arcade',-1);
 (d.arcade?.games||[]).forEach((v,i)=>html+='<div class=card>'+esc(v.title)+' • '+v.goal+' dias '+sb('Editar','arcade',i)+sb('Remover','remove-arcade',i)+'</div>');
 html+='<p>Os itens e suas imagens entram no catálogo global. As combinações, dicas e efeitos da temporada ficam vinculados ao mês. A publicação de catálogo e temporada ocorre em uma única operação.</p>'+sb('Exportar rascunho da temporada','export')+sb('Trocar mês','month');
 modal('Temporada '+w.month,html,session?'Revisar publicação':'Salvar rascunho local',async()=>{
  seasonRemember();validate(game);validateSeason(w.data,w.month);
  if(!w.s){seasonExport();note('Rascunho exportado. Nada foi publicado.');return;}
  check(session===w.s,'Reconecte antes de publicar.');
  check(confirm('Publicar '+w.data.title+' e as alterações do catálogo para todos os perfis?'),'Cancelado.');
  for(const g of w.data.arcade?.games||[])await verifySeasonGame(g);
  const catOld=times.game?{updateTime:times.game}:null;
  const result=await commit(w.s,[writeDoc(w.s,'public/game',game,catOld),writeDoc(w.s,'seasons/'+w.month,w.data,w.doc)]);
  // Keep the exact committed versions; no follow-up request can turn success into uncertainty.
  times.game=result.writeResults[0].updateTime;baseline.game=clone(game);
  w.doc={fields:encode(w.data).mapValue.fields,updateTime:result.writeResults[1].updateTime};
  note('Temporada e catálogo publicados.');
 });
}
function seasonBack(){setTimeout(seasonHome,0);}
function seasonExport(){
 const a=document.createElement('a');a.download='PetQuest-temporada-'+seasonWork.month+'.json';
 a.href=URL.createObjectURL(new Blob([JSON.stringify({month:seasonWork.month,season:seasonWork.data,catalog:game},null,2)],{type:'application/json'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
}
function seasonSkill(i){
 const list=seasonWork.data.skills,old=list[i];
 const v=old||{id:'habilidade_'+crypto.randomUUID().slice(0,8),title:'',hint:'',personality:'',stat:'',threshold:0,action:'',items:[],firstDay:false,percent:10};
 let html=input('Identificador permanente','sk-id',v.id,'text',old?'readonly':'')+input('Nome revelado após descoberta','sk-title',v.title)+input('Dica inicial','sk-hint',v.hint)+options('Personalidade','sk-personality',seasonPersonalities,['Qualquer',...seasonPersonalities.slice(1)],v.personality)+options('Ação anterior à missão','sk-action',seasonActions,['Qualquer','Brincar','Carinho','Descansar','Limpar','Alimentar','Lanche energético'],v.action)+options('Indicador mínimo','sk-stat',seasonStats,['Nenhum','Felicidade','Energia','Higiene','Saciedade'],v.stat)+input('Valor mínimo (%)','sk-threshold',v.threshold,'number','min="0" max="100"');
 for(let k=0;k<3;k++)html+=options('Item combinado '+(k+1),'sk-item'+k,itemOptions(),itemNames(),v.items[k]||'');
 html+=tick('sk-first','Somente no primeiro dia equipado',v.firstDay)+input('Bônus de XP da missão (%)','sk-percent',v.percent,'number','min="1" max="20"')+'<p>As condições escolhidas devem ocorrer juntas. Aplica o maior bônus válido, com teto total de 20 XP por dia.</p>';
 modal(old?'Editar habilidade':'Criar habilidade',html,'Guardar no rascunho',()=>{
  const next={id:val('sk-id'),title:val('sk-title'),hint:val('sk-hint'),personality:val('sk-personality'),action:val('sk-action'),stat:val('sk-stat'),threshold:num('sk-threshold'),percent:num('sk-percent'),items:[0,1,2].map(k=>val('sk-item'+k)).filter(Boolean),firstDay:$('#sk-first').checked};
  check(new Set(next.items).size===next.items.length,'Escolha itens diferentes.');
  const data=clone(seasonWork.data);data.skills[i<0?data.skills.length:i]=next;validateSeason(data,seasonWork.month);seasonWork.data=data;seasonBack();
 });
}
function seasonHint(i){
 const list=seasonWork.data.hints,old=list[i],v=old||{id:'dica_'+crypto.randomUUID().slice(0,8),text:'',skill:''};
 const skills=seasonWork.data.skills;
 modal(old?'Editar dica':'Criar dica',input('Identificador permanente','hint-id',v.id,'text',old?'readonly':'')+area('Texto mostrado no balão (até 160 caracteres)','hint-text',v.text)+options('Ocultar quando esta habilidade for descoberta','hint-skill',['',...skills.map(x=>x.id)],['Nenhuma',...skills.map(x=>x.title)],v.skill),'Guardar no rascunho',()=>{
  const next={id:val('hint-id'),text:val('hint-text'),skill:val('hint-skill')};
  const data=clone(seasonWork.data);data.hints[i<0?data.hints.length:i]=next;validateSeason(data,seasonWork.month);seasonWork.data=data;seasonBack();
 });
}
function seasonBoost(i){
 const list=seasonWork.data.boosts,v=list[i]||{item:'',stat:'happy',amount:10};
 modal('Efeito temporário',options('Acessório equipado','boost-item',itemOptions(),itemNames(),v.item)+options('Indicador','boost-stat',seasonStats.slice(1),['Felicidade','Energia','Higiene','Saciedade'],v.stat)+input('Aumento (%)','boost-amount',v.amount,'number','min="1" max="30"'),'Guardar no rascunho',()=>{
  const data=clone(seasonWork.data);data.boosts[i<0?data.boosts.length:i]={item:val('boost-item'),stat:val('boost-stat'),amount:num('boost-amount')};validateSeason(data,seasonWork.month);seasonWork.data=data;seasonBack();
 });
}
function seasonItem(key){
 const fresh=key==='-1',id=fresh?'item_'+crypto.randomUUID().slice(0,12).replace('-',''):key,m=game.itemMeta[id]||{},e=m.effects||{};
 let html=input('Identificador permanente','si-id',id,'text','readonly')+input('Nome do item','si-name',game.labels[id]||'')+file('Imagem do item')+(game.images[id]?'<div class=tiny>'+picture(id)+'</div>':'')+input('Preço em moedas (0 = fora da loja)','si-price',game.prices[id]??30,'number','min="0" max="99999"')+options('Raridade','si-rarity',['Comum','Incomum','Raro','Épico','Lendário'],['Comum','Incomum','Raro','Épico','Lendário'],m.rarity||'Comum')+tick('si-exclusive','Item exclusivo de conquista',!!m.exclusive)+options('Uso','si-action',seasonActions,['Acessório para vestir','Brincar','Carinho','Descansar','Limpar','Alimentar','Lanche energético'],m.action||'')+tick('si-consumable','Consumir uma porção ao usar',!!m.consumable);
 html+='<h3>Efeitos ao usar</h3>';
 for(const [k,label] of [['happy','Felicidade'],['energy','Energia'],['hygiene','Higiene'],['satiety','Saciedade']])html+=input(label+' (0–30)','si-'+k,e[k]||0,'number','min="0" max="30"');
 html+=input('XP (0–100; somente consumíveis)','si-xp',e.xp||0,'number','min="0" max="100"')+'<p>O item ficará disponível na loja durante o mês escolhido. Quem conquistar um acessório poderá continuar usando-o. Efeitos de acessórios são configurados em Efeitos temporários.</p>';
 modal(fresh?'Criar item da temporada':'Editar item da temporada',html,'Guardar no rascunho',async()=>{
  const img=await image(),next=clone(game);next.labels[id]=val('si-name');next.prices[id]=num('si-price');if(img)next.images[id]=img;
  check(next.images[id]||Object.hasOwn(defaults.labels,id),'Escolha uma imagem.');
  const month=seasonWork.month,date=new Date(month+'-01T00:00:00Z');date.setUTCMonth(date.getUTCMonth()+1);
  const meta={...m,rarity:val('si-rarity'),exclusive:$('#si-exclusive').checked,season:month,releaseDay:dayOf(month+'-01'),endDay:Math.floor(date.getTime()/86400000)};
  if(val('si-action')){
   meta.action=val('si-action');meta.consumable=$('#si-consumable').checked;
   meta.effects=Object.fromEntries(['happy','energy','hygiene','satiety','xp'].map(k=>[k,num('si-'+k)]));
   check(meta.consumable||meta.effects.xp===0,'Itens reutilizáveis não concedem XP a cada uso.');
   check(!game.placements[id]||!baseline.game.itemMeta[id]?.action,'Não altere o tipo de um item publicado.');
  }else{delete meta.action;delete meta.consumable;delete meta.effects;}
  if(baseline.game.labels[id])check((baseline.game.itemMeta[id]?.action||'')===(meta.action||'')&&!!baseline.game.itemMeta[id]?.consumable===!!meta.consumable,'Preserve o tipo e o consumo de um item já publicado; crie outro item para mudar.');
  next.itemMeta[id]=meta;validate(next);game=next;seasonBack();
 });
}
async function seasonArcade(i){
 const games=seasonWork.data.arcade?.games||[],old=games[i],month=seasonWork.month;
 const v=old||{id:'jogo_'+crypto.randomUUID().slice(0,8),title:'',path:'arcade/'+month+'/novo.html',sha256:'',release:month+'-01',goal:10,reward:'',coins:5,xp:5};
 let html=input('Identificador permanente','sa-id',v.id,'text',old?'readonly':'')+input('Título','sa-title',v.title)+input('Liberação','sa-release',v.release,'date')+input('Dias aprovados até o presente (mínimo 10)','sa-goal',Math.max(10,v.goal),'number','min="10" max="31"')+options('Presente exclusivo','sa-reward',itemOptions(),itemNames(),v.reward)+input('Moedas por dia aprovado','sa-coins',v.coins||0,'number','min="0" max="50"')+input('XP por dia aprovado','sa-xp',v.xp||0,'number','min="0" max="50"')+input('Caminho do HTML publicado','sa-path',v.path)+input('SHA-256 do HTML','sa-sha',v.sha256)+file('Selecionar HTML para calcular SHA-256','sa-html','text/html,.html')+'<h3>Gerar com modelo</h3>'+options('Modelo','sa-model',['search','sequence','numeric'],['Caça-palavras','Sequência de figuras','Sequência numérica'],'search')+area('Palavras do caça-palavras (uma por linha; 3–8 letras)','sa-words',game.words.join('\n'))+input('Seis figuras da sequência, separadas por espaço','sa-symbols','🔺 🟡 🟪 🔷 ⭐ 🟢')+sb('Gerar HTML e calcular hash','generate')+'<p>O painel gera e baixa o HTML. Coloque-o no caminho indicado no site antes de publicar a temporada. O aplicativo confere o arquivo publicado.</p>';
 modal(old?'Editar minijogo':'Criar minijogo',html,'Guardar no rascunho',()=>{
  const next={id:val('sa-id'),title:val('sa-title'),release:val('sa-release'),goal:num('sa-goal'),reward:val('sa-reward'),coins:num('sa-coins'),xp:num('sa-xp'),path:val('sa-path'),sha256:val('sa-sha')};
  const data=clone(seasonWork.data);data.arcade??={schema:1,month,title:data.title,games:[]};data.arcade.title=data.title;
  data.arcade.games[i<0?data.arcade.games.length:i]=next;validateSeason(data,month);seasonWork.data=data;seasonBack();
 });
 $('#sa-html').onchange=async()=>{try{const f=$('#sa-html').files[0];check(f&&f.size<=524288,'Use HTML de até 512 KB.');$('#sa-sha').value=await shaHex(await f.arrayBuffer());}catch(e){$('#error').textContent=e.message;}};
}
async function shaHex(bytes){return [...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(b=>b.toString(16).padStart(2,'0')).join('');}
async function generateSeasonGame(){
 const kind=val('sa-model'),id=val('sa-id');check(/^[a-z0-9_-]{1,32}$/.test(id),'Confira o identificador.');
 const words=[...new Set(fields(val('sa-words').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')))];
 const symbols=val('sa-symbols').split(/\s+/).filter(Boolean);check(kind!=='search'||words.length>=15&&words.every(w=>/^[A-Z]{3,8}$/.test(w)),'Informe pelo menos 15 palavras de 3 a 8 letras.');
 check(symbols.length===6&&new Set(symbols).size===6&&symbols.every(s=>s.length<=8),'Escolha seis figuras diferentes.');
 const res=await fetch('arcade/templates/base.html',{cache:'no-store'});check(res.ok,'Modelo não disponível. Publique a pasta arcade/templates.');
 let html=await res.text();
 // JSON is escaped as text within a script; input cannot terminate the script element.
 const js=v=>JSON.stringify(v).replace(/</g,'\\u003c');
 html=html.replace("const kind='search'",'const kind='+js(kind)).replace(/const words=.*?;\n/,'const words='+js(words)+';\n').replace(/const symbols=.*?;\n/,'const symbols='+js(symbols)+';\n');
 const bytes=new TextEncoder().encode(html);$('#sa-sha').value=await shaHex(bytes);$('#sa-path').value='arcade/'+seasonWork.month+'/'+id+'.html';
 const a=document.createElement('a');a.download=id+'.html';a.href=URL.createObjectURL(new Blob([bytes],{type:'text/html'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);note('HTML gerado. Publique no caminho indicado.');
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
draw=function(){drawSeasonsPrevious();$('nav').insertAdjacentHTML('beforeend',b('Temporadas','season'));};
document.addEventListener('click',async e=>{
 const button=e.target.closest('[data-season]');if(!button||button.disabled)return;
 const op=button.dataset.season,key=button.dataset.index,i=Number(key);
 try{
  seasonRemember();
  if(op==='item')seasonItem(key);else if(op==='fit')fitting(key,false);else if(op==='skill')seasonSkill(i);else if(op==='hint')seasonHint(i);else if(op==='boost')seasonBoost(i);else if(op==='arcade')await seasonArcade(i);else if(op==='generate')await generateSeasonGame();
  else if(op==='month')await seasonEditor();else if(op==='export')seasonExport();
  else if(op.startsWith('remove-')){if(!confirm('Remover do rascunho?'))return;const k=op.slice(7),d=seasonWork.data;if(k==='arcade')d.arcade.games.splice(i,1);else if(k==='skill'){const id=d.skills[i].id;d.skills.splice(i,1);d.hints=d.hints.filter(h=>h.skill!==id);}else d[k==='hint'?'hints':'boosts'].splice(i,1);seasonHome();}
  else if(op==='up-hint'||op==='down-hint'){const a=seasonWork.data.hints,j=i+(op==='up-hint'?-1:1);if(j>=0&&j<a.length)[a[i],a[j]]=[a[j],a[i]];seasonHome();}
 }catch(err){if($('#error'))$('#error').textContent=err.message;else note(err.message);}
});
// Permit returning to a season after editing an accessory's visual placement.
document.addEventListener('close',()=>{},true);
if(game)draw();

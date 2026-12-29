'use strict';
function parseBank(raw){
 const tokens=raw.toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').split(/[\s,;]+/).filter(Boolean);
 const unique=[...new Set(tokens)],valid=unique.filter(w=>/^[A-Z]{3,8}$/.test(w)&&new Set(w).size>1);
 return {valid,invalid:unique.filter(w=>!valid.includes(w)),duplicates:tokens.length-unique.length};
}
function checkedBank(raw,min=1){
 const bank=parseBank(raw);
 check(!bank.invalid.length,'Corrija estas palavras antes de salvar — '+bank.invalid.slice(0,8).join(', '));
 check(bank.valid.length>=min&&bank.valid.length<=500,'Use de '+min+' a 500 palavras diferentes.');
 return bank.valid;
}
function bankTools(id,words){
 return '<p>Cole uma lista ou digite palavras de 3 a 8 letras. Separe por espaço, vírgula ou linha. Acentos e repetições são removidos.</p>'+area('Palavras do caça-palavras',id,words.join('\n'))+'<p role="status" id="'+id+'-stats"></p><div class=row><button type=button data-sortbank="'+id+'">Ordenar e limpar repetições</button></div>';
}
function bankStats(id){
 const bank=parseBank($('#'+id).value);
 $('#'+id+'-stats').textContent=bank.valid.length+' válidas · '+bank.duplicates+' repetidas'+(bank.invalid.length?' · Corrija '+bank.invalid.slice(0,8).join(', '):bank.valid.length<15?(id==='words'?' · O app completa listas curtas nos níveis maiores.':' · A temporada precisa de 15 palavras.'):'');
}
document.addEventListener('input',e=>{if(['words','season-bank'].includes(e.target.id))bankStats(e.target.id)});
document.addEventListener('click',e=>{
 const id=e.target.closest('[data-sortbank]')?.dataset.sortbank;if(!id)return;
 const el=$('#'+id),bank=parseBank(el.value);
 el.value=[...bank.valid.sort(),...bank.invalid].join('\n');bankStats(id);
});
function miniHome(){
 const opts=['−2 níveis','−1 nível','Normal','+1 nível','+2 níveis'];
 return '<section class="card row spread"><div><h2>Progresso por criança</h2><small>Nível, vitórias e liberação diária dos dois jogos.</small></div>'+b('Ver níveis da família','family-levels','primary')+'</section>'+
 '<section class=card><h2>Jogos da temporada</h2><div class=row>'+input('Mês','season-pick',monthOf(dayNow()),'month')+b('Editar jogos e palavras','quick-season','primary')+'</div><small>As palavras da temporada são independentes da lista padrão.</small></section>'+
 '<section class=card><h2>Caça-palavras padrão</h2>'+bankTools('words',game.words)+'<h3>Dificuldade dos jogos padrão</h3><div class=row>'+sel('Caça-palavras','search',opts,game.searchOffset+2)+sel('Complete a sequência','sequence',opts,game.sequenceOffset+2)+'</div><p>O ajuste altera a dificuldade da partida e preserva o nível da criança.</p>'+b('Aplicar ao rascunho','games','primary')+'<small>Depois, use Revisar e publicar para atualizar os aparelhos.</small></section>';
}
function miniSummary(data,today){
 return ['search','sequence'].map((key,i)=>{
 const points=data[key]??0,last=data[key+'Day']??-1,stored=data[key+'Wins']??(last>=0?3:points%3);
 const base=Math.min(10,1+Math.floor(points/3)),locked=last>=today;
 const level=locked?(data[key+'Level']??Math.max(1,base-1)):base,wins=locked?3:stored===3?0:stored;
 if(!Number.isInteger(level)||level<1||level>10||!Number.isInteger(wins)||wins<0||wins>3)return '<p>Progresso indisponível</p>';
 return '<div style="padding:12px 0"><strong>'+(i?'Complete a sequência':'Caça-palavras')+'</strong><p style="margin:6px 0;color:#6037b8;font-weight:700">Nível '+level+'/10 · '+wins+'/3 vitórias</p><div aria-hidden="true" style="display:flex;gap:5px">'+[1,2,3].map(n=>'<span style="flex:1;height:8px;border-radius:8px;background:'+(n<=wins?'#168467':'#e8e0fb')+'"></span>').join('')+'</div><small>'+(locked?'Concluído hoje · novo desafio amanhã':wins===2?'Falta 1 vitória':'Faltam '+(3-wins)+' vitórias')+'</small></div>';
 }).join('');
}
async function profileLevels(s,root){
 try{return miniSummary(dataOf(await readDoc(s,root+'/game/puzzles')),dayNow())}
 catch{return '<p>Não foi possível consultar os níveis. Tente atualizar.</p>'}
}
async function familyLevels(){
 const s=session;check(s,'Conecte sua conta de responsável para ver os níveis.');
 const owner=dataOf(await api(s,'adultMembers/'+s.uid)).owner||s.uid;
 const list=(await listDocs(s,'families/'+owner+'/profiles')).filter(doc=>!dataOf(doc).deleting);
 const rows=await Promise.all(list.map(async doc=>'<section class=card><h3>'+esc(dataOf(doc).name)+'</h3>'+await profileLevels(s,pathOf(doc))+'</section>'));
 check(session===s,'Reconecte a conta.');
 modal('Níveis dos minijogos',b('Atualizar níveis','family-levels')+(rows.join('')||'<p>Nenhum perfil cadastrado.</p>'),'Fechar',()=>{});
}
async function quickSeason(){
 const month=val('season-pick');seasonActive=true;
 try{await seasonOpenMonth();if(seasonWork?.month!==month){seasonActive=false;return}
 seasonSection='arcade';seasonHome();$('#season-content').scrollIntoView({block:'start'})}
 catch(e){seasonActive=false;throw e}
}
async function editSeasonWords(i){
 const work=seasonWork,g=work.data.arcade.games[i];let words=g.words;
 if(!words){
  const res=await fetch(g.path,{cache:'no-store'});check(res.ok,'Não foi possível carregar o jogo. Confira o arquivo publicado.');
  const bytes=await res.arrayBuffer();check(await shaHex(bytes)===g.sha256,'O arquivo do jogo mudou. Atualize a referência antes de editar.');
  const src=new TextDecoder().decode(bytes),line=src.match(/const words=([^;]+);/)?.[1];
  check(line,'Este jogo não utiliza o modelo de palavras do PetQuest.');
  words=line.startsWith('[')?JSON.parse(line):line.match(/^'([A-Z ]+)'\.split\(' '\)$/)?.[1]?.split(' ');
  check(Array.isArray(words),'Modelo de palavras incompatível.');
 }
 check(work===seasonWork&&session===work.s,'Reabra o mês selecionado.');
 modal('Palavras · '+g.title,bankTools('season-bank',words)+'<p>Use pelo menos 15 palavras. Revise e publique a temporada para atualizar o app 0.7.3.5 ou posterior.</p>','Aplicar à temporada',()=>{
  const bank=checkedBank(val('season-bank'),15);g.words=bank;seasonBack();
 });
 bankStats('season-bank');
}

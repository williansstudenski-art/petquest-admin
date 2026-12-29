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
const shippedGames={"arcade/2026-12/search.html":{"hashes":["0dbdc5d4cdea3dcbec2436e83cf84cbd4458861d676ceacd1a1b76861c022e22","ba5e4181b0e2f502cf2eab15ca73c22fced565d0f8dd67b6354e5b50a440110d"],"words":[]},"arcade/2026-12/sequence-v2.html":{"hashes":["e413024fc87de27efe47d85d317e808482329eaa884453e3e56bf5a02430297d","e826e7c6e6386b927046d557b6d221211b463b2f90adc1d7b7eb0b619437ec0e"],"words":[]},"arcade/2026-12/sequence.html":{"hashes":["d3be45efa6e1df83926dc77d8939502f4b280338607edcd9196805f0cc0ff816","058b80faa7da578980679cc278ee93543d686733c04d68cc0933bbf41941ac83"],"words":[]},"arcade/2026-12/search-v2.html":{"hashes":["3ebf7a90692be73ce9db5e1ba1cb8c000caac3bc9bd82e65894556f3de284161","3abc118684367e343d515c732a83d9e9ff922f77ace1fc423176d30e7a663a57"],"words":["GATO","PATO","COELHO","CAVALO","AMIGO","ESCOLA","LIVRO","FLORESTA","PLANETA","ESTRELA","JANELA","JARDIM","BANANA","LARANJA","PIPOCA","BOLINHA","NUVEM","CHUVA","OCEANO","PONTE","VIAGEM","FAMILIA","SAPATO","CADERNO","CANETA","PAPAGAIO","CACHORRO","MORANGO","ABACATE","RELOGIO","FUTEBOL","GIRAFA","RAPOSA","CORUJA","ABELHA","PANDA","TIGRE","LAGOA"]},"arcade/2027-01/search-verao.html":{"hashes":["ccc1618fe237ecdcc00b9ede63d564259f1bbe850b0da8b8947bc2d2b6eab771","1312331152022d9a1ac5d19099266d69c8fe737bf95383510c40bf8550b62a7a"],"words":["PRAIA","AREIA","ONDA","CONCHA","VERAO","CASTELO","COCO","SURFE","MAR","SOL","FAROL","ILHA","BARCO","BRISA","PEIXE","CORAL","CALOR","SOMBRA","TOALHA","SEREIA","BOLA","REMO","BAIA","PALMEIRA","CHINELO","LITORAL","CANGAS","MERGULHO","BANHO","PISCINA"]},"arcade/2027-01/search.html":{"hashes":["0dbdc5d4cdea3dcbec2436e83cf84cbd4458861d676ceacd1a1b76861c022e22","ba5e4181b0e2f502cf2eab15ca73c22fced565d0f8dd67b6354e5b50a440110d"],"words":[]},"arcade/2027-01/sequence-v2.html":{"hashes":["3e0c84326eee846556e1c5057de28636565fcf7885c0d457fb2e2e6aa7638c0d","378c50dba1d693a779d8aff62ed75401a47b90070b62c3fc3220e57a06b0bce0"],"words":[]},"arcade/2027-01/sequence.html":{"hashes":["653e934b54bc2e2acff6ab2436ac0979980f42f740eed57e7f245e52e02c9654","008917052d884c68f95812fa0ec6156aebe9d8c4fdd13f1bc37d54f5a1e3bdd3"],"words":[]},"arcade/2027-01/sequence-verao.html":{"hashes":["1691efc878a5029df48c56ab463e3d27b513af95cb1599250da0ed640c82aa3a","b48454c4b7b6ad632bf8ac900f75d31da110295e4b085e7c20aa6a945aaa3e6b"],"words":[]},"arcade/2027-01/search-v2.html":{"hashes":["3ebf7a90692be73ce9db5e1ba1cb8c000caac3bc9bd82e65894556f3de284161","3abc118684367e343d515c732a83d9e9ff922f77ace1fc423176d30e7a663a57"],"words":["GATO","PATO","COELHO","CAVALO","AMIGO","ESCOLA","LIVRO","FLORESTA","PLANETA","ESTRELA","JANELA","JARDIM","BANANA","LARANJA","PIPOCA","BOLINHA","NUVEM","CHUVA","OCEANO","PONTE","VIAGEM","FAMILIA","SAPATO","CADERNO","CANETA","PAPAGAIO","CACHORRO","MORANGO","ABACATE","RELOGIO","FUTEBOL","GIRAFA","RAPOSA","CORUJA","ABELHA","PANDA","TIGRE","LAGOA"]}};
async function editSeasonWords(i){
 const work=seasonWork,g=work.data.arcade.games[i];
 const initial=g.words||shippedGames[g.path]?.words||[];
 modal('Palavras · '+g.title,bankTools('season-bank',initial)+'<p id="word-note" role="status"></p><p>Use pelo menos 15 palavras. Depois de aplicar, revise e publique a temporada.</p>','Aplicar à temporada',()=>{
  check(work===seasonWork&&session===work.s,'Reabra o mês selecionado.');
  g.words=checkedBank(val('season-bank'),15);seasonBack();
 });
 bankStats('season-bank');
 if(g.words)return;
 const el=$('#season-bank'),message=$('#word-note'),original=el.value;
 message.textContent='Conferindo a lista do jogo publicado…';
 try{
  const res=await fetch(g.path,{cache:'no-store',redirect:'error'});check(res.ok,'Arquivo indisponível.');
  const bytes=await res.arrayBuffer(),hash=await shaHex(bytes);
  check(hash===g.sha256||shippedGames[g.path]?.hashes.includes(hash),'O arquivo publicado não foi reconhecido.');
  const line=new TextDecoder().decode(bytes).match(/const words=([^;]+);/)?.[1];
  const words=line?.startsWith('[')?JSON.parse(line):line?.match(/^'([A-Z ]+)'\.split\(' '\)$/)?.[1]?.split(' ');
  check(Array.isArray(words),'Lista do jogo indisponível.');
  if(!el.isConnected)return;
  if(el.value===original){el.value=words.join('\n');bankStats('season-bank')}
  message.textContent=hash===g.sha256?'':'Versão do pacote reconhecida. A referência será atualizada na publicação.';
 }catch(e){message.textContent=e.message+(initial.length?' Lista inicial do pacote disponível para edição.':' Cole a lista desejada.')+' A publicação exige um arquivo verificado.'}
}

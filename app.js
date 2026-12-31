const $=s=>document.querySelector(s), app=$('#app');
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const norm=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();
const lerFicha=window.SinistroFicha.lerFicha;
const {parseValor,classificarSinistro,resumirSinistros}=window.SinistroFinanceiro;
const {tipoDe,isFichaTxt}=window.SinistroDocumentos;
const chavesMonetarias=new Set(['valor','valorCoberto']);
const moedaCampo=v=>String(v??'').trim()===''?'':parseValor(v).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});
const brl=v=>parseValor(v).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const dataBR=d=>d?d.split('-').reverse().join('/'):'';
const STATUS=['Andamento','ADF Com Pendência','ADF Sem Pendência','Finalizado Pago','Finalizado S/ Pagamento'];
const SLOTS={
 Motorista:{gr:'GR',cnh:'CNH',contrato:'Contrato',carta:'Carta de punho',bo:'B.O'},
 Ajudante:{aj_gr:'GR do ajudante',aj_rg:'RG',aj_contrato:'Contrato do ajudante',aj_carta:'Carta de punho do ajudante'},
 'Veículo':{crlv:'CRLV',gr_placa:'GR da placa'},
 Outros:{demo:'Demonstrativo de prejuízo',nf:'Notas fiscais',outro:'Não reconhecidos'}};
const TODOS=Object.assign({},...Object.values(SLOTS));

/* banco local do navegador (IndexedDB) */
let db, lista=[], atual=null, aba='cad', reprocessando=false, persistido=false;
const abrir=()=>new Promise((ok,no)=>{const r=indexedDB.open('registro-sinistro',1);
 r.onupgradeneeded=()=>r.result.createObjectStore('s',{keyPath:'id'});r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const tx=(modo,fn)=>new Promise((ok,no)=>{const t=db.transaction('s',modo),r=fn(t.objectStore('s'));t.oncomplete=()=>ok(r.result);t.onerror=t.onabort=()=>no(t.error)});
const salvar=()=>tx('readwrite',s=>s.put(atual)).catch(e=>aviso('Não foi possível salvar: '+e));
const novo=()=>({id:crypto.randomUUID(),logistica:'',tipo:'',ajudante:'Não',docs:[],has:{}});

/* tipoDe e isFichaTxt são compartilhados em document-types.js */
const sufixo=n=>{const p=n.replace(/\.\w+$/,'').replace(/_\d+$/,'').replace(/_/g,' ').split(' - ');return p.length>1?p.pop().trim():''};
function anexar(files,slot){
 for(const f of files){
  const t=slot||tipoDe(f.name), quem=sufixo(f.name);
  atual.docs.push({id:crypto.randomUUID(),name:f.name,slot:t,blob:f});atual.has[t]='Possui';
  if(t.startsWith('aj_')){atual.ajudante='Sim';atual.ajNome||=quem}
  else if(['crlv','gr_placa'].includes(t))atual.placa||=quem.replace(/[^A-Z0-9]/gi,'').toUpperCase();
  else if(t!=='outro')atual.nome||=quem;
 }
}

function pendencias(r){
 const p=[];
 if(r.seguro==='Não'&&!r.motivoSeguro)p.push('Informe o motivo de não abrir o seguro.');
 if(r.status===STATUS[4]&&!r.motivoStatus)p.push('Informe o motivo da finalização sem pagamento.');
 const soma=+r.entregues+ +r.sinistrados+ +(r.recuperados||0);
 if(r.total&&r.sinistrados&&soma!==+r.total)p.push(`Pacotes não fecham: entregues + sinistrados + recuperados = ${soma||0}, total = ${r.total}.`);
 for(const d of r.docs){const q=norm(sufixo(d.name)).split(' ')[0], ref=d.slot.startsWith('aj_')?r.ajNome:['crlv','gr_placa'].includes(d.slot)?r.placa:r.nome;
  if(q&&ref&&!norm(ref).replace(/-/g,'').includes(q.replace(/-/g,'')))p.push(`Conferir arquivo “${d.name}”: o nome não bate com ${ref}.`)}
 return p;
}
const faltando=r=>['gr','contrato','gr_placa','crlv','cnh',...(r.ajudante==='Sim'?['aj_rg','aj_gr','aj_contrato']:[])].filter(k=>!r.docs.some(d=>d.slot===k));

/* telas */
const campo=(k,rot,tipo='text',ops)=>{const dinheiro=chavesMonetarias.has(k);return `<label class="f">${rot}${ops?`<select data-k="${k}">${['',...ops].map(o=>`<option value="${esc(o)}" ${atual[k]===o?'selected':''}>${esc(o)||'Selecione'}</option>`).join('')}</select>`:`<input data-k="${k}" type="${dinheiro?'text':tipo}" value="${esc(dinheiro?moedaCampo(atual[k]):atual[k])}" ${dinheiro?'inputmode="decimal" autocomplete="off" placeholder="0,00" class="money-input"':''}>`}</label>`};
const possui=k=>`<label class="f">${TODOS[k]}<select data-has="${k}"><option>Não possui</option><option ${atual.has[k]==='Possui'?'selected':''}>Possui</option></select></label>`;
const area=(k,rot)=>`<label class="f campo-area">${rot}<textarea data-k="${k}" rows="5">${esc(atual[k])}</textarea></label>`;
const card=(t,c)=>`<section class="card"><h2>${t}</h2><div class="grid">${c}</div></section>`;
const grupoDocs=(t,keys)=>{const qtd=atual.docs.filter(d=>keys.includes(d.slot)).length;return `<details class="doc-group"><summary><span>${t}</span><b>${qtd} documento${qtd===1?'':'s'}</b></summary><div class="grid doc-grid">${keys.map(slot).join('')}</div></details>`};
const zona=`<label class="drop" data-drop=""><strong>Solte seus documentos aqui</strong><span>ou clique para escolher PDF, imagens e planilhas Excel/CSV</span><input type="file" accept="application/pdf,.pdf,image/*,.xls,.xlsx,.xlsm,.csv,.txt,.text,text/plain" multiple hidden></label>`;


let sujo=false;
const REG={MG:'Minas Gerais',ES:'Espírito Santo',BA:'Bahia',SP:'São Paulo',RJ:'Rio de Janeiro'};
const regional=r=>REG[/^[SE](MG|ES|BA|SP|RJ)/.exec(norm(r.base||'').trim())?.[1]]||'Sem regional';
const MESES=['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
const nomeMes=m=>m?MESES[+m.slice(5,7)-1]+' de '+m.slice(0,4):'Sem data';
const opt=(a,sel)=>a.map(([v,n])=>`<option value="${esc(v)}" ${v===sel?'selected':''}>${esc(n)}</option>`).join('');
const soma=(a,k)=>Math.round(a.reduce((t,r)=>t+parseValor(r[k]),0)*100)/100;
const kpis=a=>`<div class="kpis"><div><b>${a.length}</b>sinistros</div><div><b>${brl(soma(a,'valor'))}</b>valor sinistrado</div><div><b>${soma(a,'sinistrados')}</b>pacotes sinistrados</div><div><b>${soma(a,'recuperados')}</b>pacotes recuperados</div></div>`;
const chave=r=>(r.base||'Sem base')+' - '+(r.nome||'Sem nome');
const basesDe=(reg,sel)=>opt([['','Todas as bases'],...[...new Set(lista.filter(r=>regional(r)===reg).map(chave))].sort().map(k=>[k,k])],sel);
const carregar=async()=>{document.documentElement.classList.remove('home');atual=null;sujo=false;lista=await tx('readonly',s=>s.getAll())};
function barras(titulo,pares,fmt=v=>v){const max=Math.max(1,...pares.map(p=>p[1]));
 return`<section class="card"><h2>${titulo}</h2>${pares.map(([n,v])=>`<div class="linha"><span>${esc(n)}</span><i><u style="width:${v/max*100}%"></u></i><b>${fmt(v)}</b></div>`).join('')||'<p>Sem dados.</p>'}</section>`}
function colunas(titulo,vals,fmt){const max=Math.max(1,...vals);
 return`<section class="card"><h2>${titulo}</h2><div class="rolar"><div class="cols">${vals.map((v,i)=>`<div><b>${v?fmt(v):''}</b><u style="height:${v/max*130}px"></u><span>${MESES[i].slice(0,3)}</span></div>`).join('')}</div></div></section>`}
const conta=(a,fn,k)=>Object.entries(a.reduce((o,r)=>{const n=fn(r);o[n]=(o[n]||0)+(k?parseValor(r[k]):1);return o},{})).sort((x,y)=>y[1]-x[1]);

function barrasFinanceiras(titulo,pares,cor){
 const max=Math.max(1,...pares.map(x=>x[1]));
 return `<section class="card analysis-bars"><h2>${esc(titulo)}</h2>${pares.length?pares.map(([nome,valor])=>`<div class="linha"><span>${esc(nome)}</span><i><u class="${cor}" style="width:${valor/max*100}%"></u></i><b>${brl(valor)}</b></div>`).join(''):'<p>Sem registros neste recorte.</p>'}</section>`;
}

async function analise(reg='',ano,base=''){
 await carregar();
 const anos=[...new Set(lista.map(r=>r.data?.slice(0,4)).filter(Boolean))].sort().reverse();
 ano=ano||anos[0]||String(new Date().getFullYear());
 const a=lista.filter(r=>r.data?.startsWith(ano)&&(!reg||regional(r)===reg)&&(!base||chave(r)===base));
 const resumo=resumirSinistros(a);
 const mesesComRegistros=[...new Set(a.map(r=>r.data?.slice(0,7)).filter(Boolean))].sort().reverse();
 const valoresPorMes=MESES.map((_,i)=>soma(a.filter(r=>r.data&&+r.data.slice(5,7)===i+1),'valor'));
 const porGrupo={};
 for(const r of a){const nome=reg?chave(r):regional(r);(porGrupo[nome]??=[]).push(r)}
 const totaisGrupo=Object.entries(porGrupo).map(([nome,registros])=>[nome,resumirSinistros(registros)]);
 const mesDetalhe=mesesComRegistros.map(m=>{
  const casos=a.filter(r=>r.data?.slice(0,7)===m).sort((x,y)=>(x.nome||'').localeCompare(y.nome||''));
  const mes=resumirSinistros(casos);
  const linhas=casos.map(r=>{
   const f=classificarSinistro(r);
   const dados=[['Data',dataBR(r.data)],['Motorista',r.nome],['Base',r.base],['Placa',r.placa],['Rota',[r.rota,r.idRota?'ID '+r.idRota:''].filter(Boolean).join(' · ')],['Ocorrência',r.tipo],['Seguro aberto',r.seguro],['Seguradora',r.seguradoraNome||r.seguradora],['Situação',r.status],['Pacotes',r.total]].filter(([,v])=>v!==undefined&&v!==null&&v!=='');
   const resumoCaso=f.categoria==='faturado'?'Faturado sem cobertura':f.categoria==='pago'?'Pagamento concluído':'Em acompanhamento';
   return `<article class="finance-case"><div class="finance-case-head"><div><strong>${esc(r.nome||'Motorista não informado')}</strong><small>${esc(r.base||'Base não informada')} · ${esc(dataBR(r.data)||'Sem data')}</small></div><span class="case-outcome outcome-${f.categoria}">${esc(resumoCaso)}</span></div><dl class="case-meta">${dados.map(([rot,v])=>`<div><dt>${esc(rot)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl><div class="case-values"><div class="case-amount billed"><span>Faturado</span><strong>${brl(f.faturado)}</strong></div><div class="case-amount covered"><span>Coberto pelo seguro</span><strong>${brl(f.coberto)}</strong></div>${f.emAcompanhamento?`<div class="case-amount awaiting"><span>Aguardando definição</span><strong>${brl(f.emAcompanhamento)}</strong></div>`:''}</div>${f.motivos.length?`<p class="case-reason"><b>${f.categoria==='faturado'?'Motivo do faturamento':'Observação'}:</b> ${f.motivos.map(esc).join(' · ')}</p>`:''}${r.relato?`<details class="case-report"><summary>Ver relato do sinistro</summary><p>${esc(r.relato)}</p></details>`:''}</article>`;
  }).join('');
  return `<details class="monthly-entry"><summary><span class="month-label">${esc(nomeMes(m))}<small>${mes.quantidade} ${mes.quantidade===1?'sinistro':'sinistros'}</small></span><span class="month-total"><small>Valor total sinistrado</small><strong>${brl(mes.total)}</strong></span><span class="month-toggle"><span class="when-closed">Ver detalhes</span><span class="when-open">Ocultar detalhes</span><b aria-hidden="true">⌄</b></span></summary><div class="monthly-content"><div class="month-breakdown"><span class="breakdown-total">Total bruto <b>${brl(mes.total)}</b></span><span class="breakdown-billed">Faturado <b>${brl(mes.faturado)}</b></span><span class="breakdown-covered">Coberto pelo seguro <b>${brl(mes.coberto)}</b></span>${mes.emAcompanhamento?`<span class="breakdown-awaiting">Em acompanhamento <b>${brl(mes.emAcompanhamento)}</b></span>`:''}</div><div class="finance-cases">${linhas}</div></div></details>`;
 }).join('');
 app.innerHTML=`<section class="analysis-page"><div class="analysis-heading"><span class="eyebrow">VISÃO FINANCEIRA</span><h1>Análise Sinistro</h1><p>Compare o valor total com o que foi faturado e o que o seguro cobriu.</p></div><div class="filtros analysis-filters"><select id="ar" aria-label="Regional">${opt([['','Geral (todas as regionais)'],...Object.values(REG).map(n=>[n,n])],reg)}</select>${reg?`<select id="ab" aria-label="Base e motorista">${basesDe(reg,base)}</select>`:''}<select id="aa" aria-label="Ano">${opt((anos.length?anos:[ano]).map(x=>[x,x]),ano)}</select></div><section class="analysis-total"><div><span>Valor total sinistrado</span><strong>${brl(resumo.total)}</strong><small>${resumo.quantidade} ${resumo.quantidade===1?'sinistro no recorte':'sinistros no recorte'}</small></div></section><section class="analysis-finance"><article class="finance-kpi billed-kpi"><span>VALOR FATURADO</span><strong>${brl(resumo.faturado)}</strong><small>Sem cobertura / sem pagamento</small></article><article class="finance-kpi covered-kpi"><span>COBERTO PELO SEGURO</span><strong>${brl(resumo.coberto)}</strong><small>Pagamento finalizado</small></article><article class="finance-kpi awaiting-kpi"><span>AGUARDANDO DEFINIÇÃO</span><strong>${brl(resumo.emAcompanhamento)}</strong><small>Sinistros ainda em andamento</small></article></section>${colunas('Valor total por mês (R$)',valoresPorMes,v=>parseValor(v).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2}))}<section class="monthly-section"><div class="monthly-heading"><div><span class="panel-kicker">DETALHAMENTO</span><h2>Resumo por mês</h2></div><p>Clique em um mês para ver os casos e o motivo de cada valor faturado.</p></div>${mesDetalhe||'<div class="card">Nenhum sinistro com data neste período.</div>'}</section><section class="analysis-by-group"><div><span class="panel-kicker">POR ${reg?'BASE E MOTORISTA':'REGIONAL'}</span><h2>Composição financeira</h2></div><div class="finance-bars-grid">${barrasFinanceiras('Faturado',totaisGrupo.map(([n,v])=>[n,v.faturado]),'charged-bar')}${barrasFinanceiras('Coberto pelo seguro',totaisGrupo.map(([n,v])=>[n,v.coberto]),'covered-bar')}</div></section></section>`;
 $('#ar').onchange=()=>analise($('#ar').value,$('#aa').value);
 $('#aa').onchange=()=>analise(reg,$('#aa').value,base);
 if(reg)$('#ab').onchange=()=>analise(reg,ano,$('#ab').value);
}

async function inicio(){
 atual=null;sujo=false;document.documentElement.classList.add('home');
 const registros=await tx('readonly',s=>s.getAll());
 lista=registros;
 const recentes=[...registros].sort((a,b)=>(b.data||'').localeCompare(a.data||'')).slice(0,5);
 app.innerHTML=`<section class="dashboard">
  <div class="dash-hero"><div class="dash-hero-copy"><span class="dash-kicker">PAINEL OPERACIONAL · VISÃO PROVISÓRIA</span><h1>Gestão de <span>sinistros</span></h1><p>Acompanhe seus registros e encontre rapidamente o que precisa.</p><div class="dash-hero-actions"><button class="pri" data-go="novo">＋ Registrar sinistro</button><button class="hero-secondary" data-go="lista">Ver registros <span aria-hidden="true">→</span></button></div></div><div class="dash-hero-art"><img src="mascote-aponta-esquerda.png" alt="Mascote Parceiro Spot"></div></div>
  <section class="dashboard-kpis" aria-label="Resumo dos sinistros"><article class="dash-stat"><span class="stat-icon">01</span><div><strong>${registros.length}</strong><small>Sinistros registrados</small></div></article><article class="dash-stat money-stat"><span class="stat-icon">02</span><div><strong>${brl(soma(registros,'valor'))}</strong><small>Valor sinistrado</small></div></article></section>
  <section class="dash-lower"><div class="dash-panel recent-panel"><div class="dash-panel-head"><div><span class="panel-kicker">ACOMPANHAMENTO</span><h2>Sinistros recentes</h2></div><button class="text-action" data-go="lista">Ver todos <span aria-hidden="true">→</span></button></div><div class="recent-list">${recentes.length?recentes.map(r=>`<button class="recent-row" data-id="${esc(r.id)}"><span class="recent-date">${dataBR(r.data)||'Sem data'}</span><span class="recent-person"><strong>${esc(r.nome||'Motorista não informado')}</strong><small>${esc(r.base||'Sem base')} · ${esc(r.placa||'Sem placa')}</small></span><span class="recent-status ${r.status?'has-status':''}">${esc(r.status||'Em cadastro')}</span><span class="row-arrow" aria-hidden="true">›</span></button>`).join(''):'<div class="empty-dashboard"><strong>Seu painel está pronto para começar</strong><p>Registre um sinistro para acompanhar os dados e documentos por aqui.</p><button class="pri" data-go="novo">＋ Criar primeiro registro</button></div>'}</div></div>
  <aside class="dash-panel shortcuts-panel"><span class="panel-kicker">ACESSO RÁPIDO</span><h2>O que você precisa?</h2><button class="shortcut" data-go="novo"><span class="shortcut-icon">＋</span><span><strong>Novo sinistro</strong><small>Cole uma ficha ou comece do zero</small></span><b aria-hidden="true">→</b></button><button class="shortcut" data-go="lista"><span class="shortcut-icon">≡</span><span><strong>Consultar registros</strong><small>Pesquise e filtre os casos</small></span><b aria-hidden="true">→</b></button><button class="shortcut" data-go="analise"><span class="shortcut-icon">↗</span><span><strong>Análise sinistro</strong><small>Veja valores e evolução</small></span><b aria-hidden="true">→</b></button></aside></section>
  <p class="dash-footnote">Dashboard provisório · Os registros e documentos ficam salvos neste navegador.</p>
 </section>`;
}

async function registro(){
 await carregar();
 const meses=[...new Set(lista.map(r=>r.data?.slice(0,7)||''))].sort().reverse();
 app.innerHTML=`<div class="registro-head"><h2>Registro Sinistro</h2><button class="pri" data-go="novo">+ Captação rápida</button></div><div class="filtros"><input id="q" placeholder="Buscar motorista, placa, CPF ou rota" aria-label="Buscar"><select id="fm" aria-label="Mês">${opt([['*','Todos os meses'],...meses.map(m=>[m,nomeMes(m)])])}</select><select id="fr" aria-label="Regional">${opt([['','Todas as regionais'],...Object.values(REG).map(n=>[n,n])])}</select><select id="fb" aria-label="Base e motorista" hidden></select><select id="fs" aria-label="Situação">${opt([['','Todas as situações'],...STATUS.map(s=>[s,s])])}</select></div><div id="meses"></div>`;
 const filtrar=()=>{const q=norm($('#q').value),m=$('#fm').value,g=$('#fr').value,s=$('#fs').value,b=g?$('#fb').value:'';
  const a=lista.filter(r=>(m==='*'||(r.data?.slice(0,7)||'')===m)&&(!g||regional(r)===g)&&(!b||chave(r)===b)&&(!s||r.status===s)&&norm([r.nome,r.placa,r.cpf,r.rota,r.idRota].join(' ')).includes(q)).sort((x,y)=>(y.data||'').localeCompare(x.data||''));
  $('#meses').innerHTML=meses.map(mm=>{const g=a.filter(r=>(r.data?.slice(0,7)||'')===mm);return g.length?`<section class="card"><h2>${nomeMes(mm)}: ${g.length} ${g.length>1?'sinistros':'sinistro'}, ${brl(soma(g,'valor'))}</h2><div class="rolar"><table><thead><tr><th>Data<th>Base<th>Motorista<th>Placa<th>Logística<th>Valor<th>Seguro<th>Documentos</tr></thead><tbody>${g.map(r=>`<tr tabindex="0" data-id="${r.id}"><td>${dataBR(r.data)}<td>${esc(r.base)}<td>${esc(r.nome||'Sem nome')}<td>${esc(r.placa)}<td>${esc(r.logistica)}<td>${brl(r.valor)}<td>${esc(r.status||(r.seguro==='Não'?'Não aberto':''))}<td>${faltando(r).length?'Faltam '+faltando(r).length:'Completos'}`).join('')}</tbody></table></div></section>`:''}).join('')||'<section class="card">Nenhum sinistro salvo aqui. Use a Captação rápida e clique em Salvar sinistro.</section>'};
 ['q','fm','fb','fs'].forEach(i=>$('#'+i).oninput=filtrar);
 $('#fr').oninput=()=>{const g=$('#fr').value;$('#fb').hidden=!g;$('#fb').innerHTML=basesDe(g);filtrar()};filtrar();
}

function captacao(){
 atual=null;sujo=false;persistido=false;let arquivos=[];
 app.innerHTML=`<div class="capture-heading"><span class="eyebrow">NOVO REGISTRO</span><h1>Captação rápida</h1><p>Digite o nome do motorista ou, se preferir, use a ficha abaixo.</p></div><section class="card capture-card"><h2>Preencher manualmente</h2><div class="grid"><label class="f">Nome do motorista<input id="manualNome" autocomplete="off" placeholder="Digite o nome do motorista"></label></div><button type="button" class="pri create-record" id="manualCriar">Preencher manualmente</button></section><section class="card capture-card"><label class="f ficha-label" for="ficha">Ficha do sinistro em texto<textarea id="ficha" rows="13" placeholder="Cole aqui a ficha completa do sinistro…"></textarea></label><div class="capture-tools"><label class="text-file-button">Carregar ficha .txt<input id="fichaArquivo" type="file" accept=".txt,text/plain"></label><small>O sistema identifica os campos automaticamente para você revisar.</small></div><div class="capture-divider"><span>Documentos de apoio</span></div><p class="capture-hint">Você também pode anexar PDFs, imagens e planilhas Excel/CSV. Os documentos serão organizados por categoria.</p><p>${zona}</p><p id="nomes" class="file-names"></p><button class="pri create-record" id="criar">Reconhecer e preencher formulário <span aria-hidden="true">→</span></button></section>`;
 $('#manualCriar').onclick=()=>{const nome=$('#manualNome').value.trim();
  if(!nome)return aviso('Digite o nome do motorista.');
  atual=novo();atual.nome=nome;anexar(arquivos);sujo=true;aba='cad';ficha()};
 $('#manualNome').onkeydown=e=>{if(e.key==='Enter')$('#manualCriar').click()};
 const dz=$('[data-drop]'), receber=async files=>{
  const recebidos=[...files], fichaTxt=recebidos.find(isFichaTxt);
  arquivos.push(...recebidos.filter(f=>f!==fichaTxt));
  $('#nomes').textContent=arquivos.map(a=>`${a.name} (${TODOS[tipoDe(a.name)]})`).join('; ');
  if(fichaTxt){
   const texto=await fichaTxt.text();$('#ficha').value=texto;
   if(texto.trim()){aviso(`Ficha “${fichaTxt.name}” identificada; os campos serão preenchidos para conferência.`);$('#criar').click()}
   else aviso(`A ficha “${fichaTxt.name}” está vazia.`);
  }
 };
 dz.receber=receber;dz.querySelector('input').onchange=async e=>{await receber(e.target.files);e.target.value=''};
 $('#fichaArquivo').onchange=async e=>{const file=e.target.files?.[0];if(!file)return;const texto=await file.text();$('#ficha').value=texto;e.target.value='';if(!texto.trim())return aviso(`A ficha “${file.name}” está vazia.`);aviso(`Ficha “${file.name}” identificada; os campos serão preenchidos para conferência.`);$('#criar').click()};
 $('#criar').onclick=async()=>{const t=$('#ficha').value;if(!t.trim()&&!arquivos.length)return aviso('Cole ou carregue uma ficha, ou anexe documentos.');
  atual=novo();lerFicha(t,atual);anexar(arquivos);sujo=true;aba='cad';ficha()};
}

function slot(k){
 const ds=atual.docs.filter(d=>d.slot===k);
 return`<div class="slot ${ds.length?'tem':''}" data-drop="${k}">${k==='outro'?'<b>Não reconhecidos</b>':possui(k)}
 ${ds.map(d=>`<div class="doc" draggable="true" data-doc="${d.id}"><a href="${URL.createObjectURL(d.blob)}" target="_blank" rel="noopener">${esc(d.name)}</a>
 <select data-mover="${d.id}" aria-label="Mover documento">${Object.entries(SLOTS).flatMap(([g,o])=>Object.entries(o).map(([v,n])=>`<option value="${v}" ${v===k?'selected':''}>${g}: ${n}</option>`)).join('')}</select>
 <button data-rm="${d.id}">Remover</button></div>`).join('')||'<small>Solte o arquivo aqui</small>'}</div>`;
}

function completarFaltantes(txt){const extra=novo();lerFicha(txt,extra);for(const [k,v] of Object.entries(extra)){if(['id','docs','has'].includes(k))continue;if((atual[k]===undefined||atual[k]===null||atual[k]==='')&&v!==''&&v!==undefined)atual[k]=v}for(const [k,v] of Object.entries(extra.has||{})){if(!atual.has[k]&&v)atual.has[k]=v}atual.transportadora='PARCEIRO SPOT'}
function ficha(){
 atual.transportadora='PARCEIRO SPOT';
 const r=atual, p=pendencias(r), f=faltando(r);let c='';
 if(aba==='cad'){
  c=card('Dados pessoais do motorista',campo('nome','Nome')+campo('idMot','ID do motorista')+campo('cpf','CPF')+campo('cnh','CNH')+campo('fone','Telefone'))
  +card('Documentos',['gr','contrato','gr_placa','crlv','cnh','carta'].map(possui).join(''))
  +card('Ajudante',campo('ajudante','Possui ajudante?','text',['Sim','Não'])+(r.ajudante==='Sim'?campo('ajNome','Nome do ajudante')+campo('ajRg','RG')+campo('ajCpf','CPF do ajudante')+Object.keys(SLOTS.Ajudante).map(possui).join(''):''));
 }else if(aba==='sin'){
  c=card('Operação',campo('logistica','Logística','text',['Shopee','Mercado Livre'])+'<label class="f">Transportadora<input data-k="transportadora" value="PARCEIRO SPOT" readonly></label>'+campo('data','Data do sinistro','date')+campo('base','Base')+campo('rota','Rota')+campo('idRota','ID da rota')+campo('veiculo','Veículo')+campo('placa','Placa')+campo('adesivado','Adesivado','text',['Sim','Não']))
  +card('Ocorrência e Carga',campo('tipo','Roubo ou furto','text',['Roubo','Furto'])+campo('hora','Horário da ocorrência')+campo('local','Endereço do fato')+campo('localTransbordo','Endereço do transbordo')+campo('total','Total de pacotes','number')+campo('entregues','Entregues','number')+campo('coletados','Coletados','number')+campo('recuperados','Recuperados','number')+campo('sinistrados','Sinistrados','number')+campo('valor','Valor sinistrado (R$)','number')+area('relato','Relato do sinistro'))
  +card('Seguro',campo('seguro','Seguro aberto?','text',['Sim','Não'])+(r.seguro==='Não'?campo('motivoSeguro','Motivo de não abrir'):'')+(r.seguro==='Sim'?campo('seguradora','Seguradora','text',['Serra','Outros'])+(r.seguradora==='Outros'?campo('seguradoraNome','Nome da seguradora'):'')+campo('status','Situação','text',STATUS)+([STATUS[1],STATUS[2],STATUS[4]].includes(r.status)?campo('motivoStatus','Motivo ou observação de faturamento'):'')+(r.status===STATUS[3]?campo('valorCoberto','Valor coberto pelo seguro (R$)','number')+'<small class="field-hint">Se deixar em branco, considera-se o valor total como coberto.</small>':''):''));
 }else c=`<div class="pdf-intro"><strong>Documentos do sinistro</strong><span>Adicione PDFs, imagens ou planilhas Excel/CSV. Arraste os arquivos para uma categoria ou escolha o tipo no menu.</span></div><p>${zona}</p>`+Object.entries(SLOTS).map(([g,o])=>grupoDocs(g,Object.keys(o))).join('');
 const nome=esc(r.nome||'Novo sinistro');
 app.innerHTML=`<section class="ficha-page"><div class="ficha-head"><div><span class="eyebrow">REGISTRO DE SINISTRO</span><h1>${nome}</h1><p>${esc(r.base||'Base não informada')}${r.data?' · '+dataBR(r.data):''}</p></div><div class="save-state ${sujo?'is-dirty':''}"><i></i>${sujo?'Alterações não salvas':'Tudo salvo'}</div></div>
 <div class="ficha-toolbar"><nav class="tabs" role="tablist" aria-label="Seções do sinistro">${[['cad','Formulário'],['sin','Dados do sinistro'],['pdf','Documentos em PDF']].map(([k,n])=>`<button type="button" role="tab" aria-selected="${aba===k}" data-aba="${k}" class="${aba===k?'on':''}">${n}</button>`).join('')}</nav><div class="ficha-actions"><button type="button" class="add-info" data-reficha>＋ Adicionar mais info</button><button type="button" class="pri save-button" id="salvar">Salvar sinistro</button><button type="button" class="del delete-button" id="excluir">${persistido?'Excluir sinistro':'Descartar cadastro'}</button></div></div>
 ${p.length||f.length?`<div class="alerta">${p.map(x=>`<div>${esc(x)}</div>`).join('')}${f.length?'<div>Sem arquivo: '+f.map(k=>TODOS[k]).join(', ')+'.</div>':''}</div>`:''}
 ${reprocessando?`<section class="card ficha-reprocessar"><h2>Adicionar informações da ficha</h2><p class="hint">Cole ou carregue uma ficha. Os dados existentes e documentos serão mantidos; somente campos vazios serão completados.</p><textarea id="ficha-reprocessar" rows="8" placeholder="Cole aqui a ficha do sinistro…"></textarea><label class="text-file-button reprocess-file">Carregar ficha .txt<input id="fichaComplementarArquivo" type="file" accept=".txt,text/plain"></label><div class="reprocess-actions"><button type="button" data-cancelar-ficha>Cancelar</button><button type="button" class="pri" id="aplicar-ficha">Aplicar informações</button></div></section>`:''}
 <section class="ficha-content" role="tabpanel">${c}</section></section>`;
 if(reprocessando)$('#fichaComplementarArquivo').onchange=async e=>{const file=e.target.files?.[0];if(file)$('#ficha-reprocessar').value=await file.text();e.target.value=''};
}

function mudou(){sujo=true;ficha()}
function mover(id,destino){const d=atual.docs.find(x=>x.id===id);if(!d)return;const de=d.slot;d.slot=destino;atual.has[destino]='Possui';if(!atual.docs.some(x=>x.slot===de))delete atual.has[de];mudou()}

document.addEventListener('click',async e=>{const t=e.target.closest('[data-go],[data-id],[data-aba],[data-rm],#excluir,#salvar,[data-reficha],[data-cancelar-ficha],#aplicar-ficha');if(!t)return;
 if(t.dataset.reficha){reprocessando=true;ficha()}
 else if(t.dataset.cancelarFicha){reprocessando=false;ficha()}
 else if(t.id==='aplicar-ficha'){const texto=$('#ficha-reprocessar').value;if(!texto.trim())return aviso('Cole ou carregue uma ficha antes de aplicar.');completarFaltantes(texto);sujo=true;reprocessando=false;ficha();aviso('Informações aplicadas. Os campos que já estavam preenchidos foram mantidos.')}
 else if(t.id==='salvar'){
  if(!atual.data){aba='sin';ficha();return aviso('Informe a data do sinistro antes de salvar.')}
  const mesSalvo=nomeMes(atual.data.slice(0,7));
  try{await tx('readwrite',s=>s.put(atual))}catch(x){return aviso('Não foi possível salvar: '+x)}
  persistido=true;sujo=false;document.documentElement.classList.remove('home');await registro();aviso('Sinistro salvo e disponível em Registro Sinistro › '+mesSalvo+'.')
 }
 else if(t.id==='excluir'){
  if(!conf(t,'Confirmar exclusão?'))return;
  const apagar=persistido, id=atual.id;
  if(apagar){try{await tx('readwrite',s=>s.delete(id))}catch(x){return aviso('Não foi possível excluir: '+x)}}
  persistido=false;sujo=false;await registro();aviso(apagar?'Sinistro excluído.':'Cadastro descartado sem salvar.')
 }
 else if(t.dataset.go){if(sujo&&!conf(t,'Sair sem salvar?'))return;document.documentElement.classList.remove('home');({inicio,novo:captacao,lista:registro,analise:()=>analise()})[t.dataset.go]()}
 else if(t.dataset.id){atual=lista.find(r=>r.id===t.dataset.id);if(!atual)return;persistido=true;aba='cad';ficha()}
 else if(t.dataset.aba){aba=t.dataset.aba;ficha()}
 else if(t.dataset.rm){if(!conf(t,'Confirmar remoção?'))return;const d=atual.docs.find(x=>x.id===t.dataset.rm);if(!d)return;atual.docs=atual.docs.filter(x=>x!==d);if(!atual.docs.some(x=>x.slot===d.slot))delete atual.has[d.slot];mudou()}
});

document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.dataset.id)e.target.click()});
document.addEventListener('change',e=>{const t=e.target,d=t.dataset;if(!atual)return;
 if(d.k){if(chavesMonetarias.has(d.k)){atual[d.k]=t.value.trim()===''?'':parseValor(t.value);t.value=moedaCampo(atual[d.k])}else atual[d.k]=d.k==='base'?t.value.trim().toUpperCase():t.value;sujo=true;if(t.tagName==='SELECT')ficha()}else if(d.has){atual.has[d.has]=t.value;sujo=true}
 else if(d.mover)mover(d.mover,t.value);else if(t.type==='file'&&t.closest('[data-drop]')){anexar(t.files);mudou()}});
document.addEventListener('dragstart',e=>{const d=e.target.closest?.('[data-doc]');if(d)e.dataTransfer.setData('doc',d.dataset.doc)});
for(const ev of['dragover','dragleave','drop'])document.addEventListener(ev,e=>{
 const z=e.target.closest?.('[data-drop]');if(ev!=='dragleave')e.preventDefault();if(!z)return;
 z.classList.toggle('hover',ev==='dragover');if(ev!=='drop')return;
 const id=e.dataTransfer.getData('doc'),fs=[...e.dataTransfer.files];
 if(z.receber)z.receber(fs);else if(id){if(z.dataset.drop)mover(id,z.dataset.drop)}else{anexar(fs,z.dataset.drop);mudou()}});

/* backup */
const paraTexto=b=>new Promise(ok=>{const f=new FileReader();f.onload=()=>ok(f.result);f.readAsDataURL(b)});
$('#exp').onclick=async()=>{const tudo=await tx('readonly',s=>s.getAll());
 for(const r of tudo)for(const d of r.docs)d.blob=await paraTexto(d.blob);
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(tudo)]));a.download='backup-registro-sinistro.json';a.click()};
const menuToggle=$('#menuToggle'), menuPanel=$('#menuPanel');
menuToggle.onclick=()=>{const aberto=menuToggle.getAttribute('aria-expanded')==='true';menuToggle.setAttribute('aria-expanded',String(!aberto));menuPanel.hidden=aberto};
document.addEventListener('click',e=>{if(!e.target.closest('.menu-wrap')&&menuPanel&&!menuPanel.hidden){menuPanel.hidden=true;menuToggle.setAttribute('aria-expanded','false')}});
$('#imp').onchange=async e=>{try{const tudo=JSON.parse(await e.target.files[0].text());
  for(const r of tudo){for(const d of r.docs){if(!d.blob.startsWith('data:'))throw 0;d.blob=await(await fetch(d.blob)).blob()}await tx('readwrite',s=>s.put(r))}registro()}
 catch{aviso('Arquivo de backup inválido.')}e.target.value=''};
function conf(b,msg='Clique de novo para confirmar'){if(b.dataset.ok){delete b.dataset.ok;b.textContent=b.dataset.t;return true}b.dataset.ok=1;b.dataset.t=b.textContent;b.textContent=msg;return false}
function aviso(m){const d=document.createElement('div');d.className='alerta aviso';d.setAttribute('role','alert');d.textContent=m;document.body.append(d);setTimeout(()=>d.remove(),5000)}
window.onbeforeunload=e=>{if(sujo)e.preventDefault()};
abrir().then(d=>{db=d;inicio()});

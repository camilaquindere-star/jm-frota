// ---------- manutenção por km ----------
const IV=v=>({oleo:v.tipo==='Carro'?0:Number(v.intervaloKm)||1000,lim:Number(v.toleranciaKm)||2000,rev:Number(v.revisaoIntervaloKm)||(v.tipo==='Carro'?8000:6000)});
// km informado à mão vira a nova base; o rastreador soma os dias seguintes
// os ciclos partem do km em que o locatário entrou: entrou com 460, óleo aos 1.460, 2.460...
const entrada=v=>{if(v.kmEntrada!=null)return Number(v.kmEntrada);const c=contratoAtivo(v.placa);return num(c&&c.kmInicial)};
const marco=(v,km,n)=>{const e=entrada(v);return km>=e?e+Math.floor((km-e)/n)*n:km};
function baseKm(v,km){const i=IV(v),dz=(v.kmConferir||v.kmRel)&&num(v.kmAtual)?km-num(v.kmAtual):0;
  const n=(u,k)=>u==null||Number(u)+dz>km?marco(v,km,k):Number(u)+dz;
  return{kmFech:km,kmFechData:HOJE,kmFonte:'informado',kmConferir:false,kmRel:false,...(dz?{kmEntrada:entrada(v)+dz}:{}),...(i.oleo?{oleoKm:n(v.oleoKm,i.oleo)}:{}),revKm:n(v.revKm,i.rev)}}
const temEtapa=(c,ch,e)=>{const x=S.dem.find(d=>d._id===`${ch}_${e}`);return x&&x.ok?x.feitoEm:null};
function manut(v,c){
  const km=num(v.kmAtual);if(!km)return null;const i=IV(v),M={};
  const prev=f=>Number(v.mediaKm)>0&&f>0?iso(addDays(TODAY,Math.ceil(f/Number(v.mediaKm)))):'';
  if(i.oleo){const u=v.oleoKm!=null?Number(v.oleoKm):marco(v,km,i.oleo),d=km-u,ch=`oleo_${c?c._id:v.placa}_${u}`;
    let e=d>=i.lim?'limite':d>=i.lim*.9?'ultimo':d>=i.lim*.75?'lembrete':d>=i.oleo?'aviso':d>=i.oleo-100?'perto':'ok';
    if(e==='aviso'){const q=temEtapa(c,ch,'aviso');if(q&&-diff(q)>=Number(cfg().oleoPrazo))e='lembrete'}
    M.oleo={k:'oleo',rel:!!v.kmRel,nome:'Troca de óleo',u,d,int:i.oleo,prox:u+i.oleo,lim:u+i.lim,falta:i.oleo-d,e,ch,prev:prev(i.oleo-d),cls:d>=i.lim*.9?'r':d>=i.oleo-100?'a':'g',pct:Math.min(100,d/i.lim*100)}}
  const u=v.revKm!=null?Number(v.revKm):marco(v,km,i.rev),d=km-u;
  M.rev={k:'rev',rel:!!v.kmRel,nome:`Revisão de ${kmf(i.rev)} km`,u,d,int:i.rev,prox:u+i.rev,falta:i.rev-d,e:d>=i.rev+500?'ultimo':d>=i.rev?'aviso':d>=i.rev-500?'previa':'ok',ch:`rev_${c?c._id:v.placa}_${u}`,prev:prev(i.rev-d),cls:d>=i.rev?'r':d>=i.rev-500?'a':'g',pct:Math.min(100,d/i.rev*100)};
  return M}
const manTxt=m=>m.falta>0?`aos ${kmf(m.prox)} km${m.rel?' rodados':''} · faltam ${kmf(Math.round(m.falta))} km`:`venceu aos ${kmf(m.prox)} km${m.rel?' rodados':''} · passou ${kmf(Math.round(-m.falta))} km`;
const manTag=m=>m.falta<=0?st(m.cls==='r'?'r':'a',m.e==='limite'?'Passou do limite':'Fazer agora'):m.cls==='a'?`<span class="tag a">Está chegando</span>`:'<span class="tag g">Em dia</span>';
const manLin=(m,v)=>!m?'':`<div style="margin-top:10px"><div style="display:flex;justify-content:space-between;gap:8px;align-items:center"><b>${m.nome}</b>${manTag(m)}</div><div class="mbar"><i class="${m.cls}" style="width:${m.pct}%"></i></div><div class="meta">${manTxt(m)}${m.lim?' · limite '+kmf(m.lim)+' km':''}</div></div>`;
function openMan(placa,tipo){
  const v=veic(placa),c=contratoAtivo(placa),i=IV(v);
  openForm('Registrar manutenção · '+placa,[{k:'tipo',l:'O que foi feito',t:'select',o:[...(i.oleo?[['oleo','Troca de óleo ('+kmf(i.oleo)+' km)']]:[]),['rev','Revisão de '+kmf(i.rev)+' km'+(i.oleo?' (já inclui o óleo)':'')]]},{k:'km',l:'Km no dia do serviço',req:1,half:1},{k:'data',l:'Data',t:'date',req:1,half:1},{k:'obs',l:'Observação (opcional)'}],{tipo:tipo||'oleo',km:v.kmAtual||'',data:HOJE},async o=>{
    const km=num(o.km);if(!km)throw{msg:'Informe o km'};
    await db.collection('manutencoes').add({placa,contratoId:c?c._id:'',locatario:c?c.locatario:'',tipo:o.tipo,km,data:o.data,obs:o.obs||'',criadoEm:HOJE});
    await db.doc('veiculos/'+placa).update({...(o.tipo==='rev'?{revKm:km}:{}),...(i.oleo?{oleoKm:km}:{}),...(km>num(v.kmAtual)?{kmAtual:String(km),kmData:o.data,kmFech:km,kmFechData:o.data}:{})});
  },null,null,'O contador recomeça a partir deste km.');
}
function vManut(){
  const R=ativos().map(c=>({c,v:veic(c.placa)})).filter(x=>x.v).map(x=>({...x,m:manut(x.v,x.c)}));
  const peso=x=>!x.m?-1e5:Math.min(x.m.oleo?x.m.oleo.falta:1e6,x.m.rev.falta);R.sort((a,b)=>peso(a)-peso(b));
  const n=f=>R.filter(x=>x.m&&[x.m.oleo,x.m.rev].some(m=>m&&f(m))).length;const H=[...S.man].sort((a,b)=>(b.data||'').localeCompare(a.data||'')).slice(0,40);
  return `${ph('Manutenções','Contado a partir do km em que o locatário entrou: óleo a cada 1.000 km (limite 2.000) e revisão a cada 6.000. Carro: revisão a cada 8.000.',`<button class="btn" data-act="regMan">${ic('wrench')}Registrar manutenção</button>`)}
  <div class="kgrid">${kc('alert',n(m=>m.falta<=0)?'r':'','Fazer agora',n(m=>m.falta<=0),{},'',n(m=>m.falta<=0)?'red':'')}${kc('clock','a','Está chegando',n(m=>m.falta>0&&m.cls==='a'))}${kc('check','g','Em dia',R.filter(x=>x.m&&[x.m.oleo,x.m.rev].every(m=>!m||m.cls==='g')).length)}${kc('gauge','','Sem km',R.filter(x=>!x.m).length)}</div>
  <div class="sect">Por veículo<span class="meta">o mais urgente primeiro</span></div>
  <div class="vcards">${R.map(({c,v,m})=>`<div class="card" style="margin:0"><button class="vhead" data-act="veic" data-id="${esc(v.placa)}"><div class="ico g">${ic(icoT(v))}</div><div><b>${esc(v.placa)} · ${esc(primeiro(c.locatario))}</b><span class="meta">${esc((v.modelo||'').split('/').pop())}</span></div></button>
   <div class="meta" style="margin-top:10px">${m?`<b style="color:var(--tx);font-size:17px">${kmf(num(v.kmAtual))} km${v.kmRel?' rodados':''}</b> · ${v.kmFonte==='rastreador'?'rastreador':'informado'}${v.kmData?' em '+br(v.kmData):''}${Number(v.mediaKm)?' · roda '+kmf(Math.round(v.mediaKm))+' km/dia':''}`:'Km não informado. Peça a foto do painel ao locatário.'}</div>${m?`<div class="meta">${v.kmRel?'Contado desde a entrega, em '+br(c.inicio):`Entrou com ${kmf(entrada(v))} km · rodou ${kmf(Math.round(num(v.kmAtual)-entrada(v)))} km desde a entrega`}</div>`:''}${v.kmConferir?`<div class="meta" style="color:var(--amb)">${v.kmRel?'Sem o km do painel: controle feito pela rodagem do rastreador.':'Km do rastreador ainda não conferido com o painel do veículo.'}</div>`:''}
   ${m?manLin(m.oleo,v)+manLin(m.rev,v):''}
   <div class="acts" style="margin-top:14px">${m?`${m.oleo?`<button class="btn sm" data-act="regMan" data-id="${esc(v.placa)}" data-k="oleo">${ic('check')}Óleo feito</button>`:''}<button class="btn ${m.oleo?'sec ':''}sm" data-act="regMan" data-id="${esc(v.placa)}" data-k="rev">${ic('wrench')}Revisão feita</button>`:''}<button class="btn sec sm" data-act="kmUp" data-id="${esc(v.placa)}">${ic('gauge')}Corrigir km</button></div></div>`).join('')||'<div class="empty">Nenhum aluguel ativo.</div>'}</div>
  <div class="sect">Histórico</div><div class="panel">${H.length?`<table class="tbl rt"><thead><tr><th>Veículo</th><th>Serviço</th><th>Km</th><th>Data</th><th>Obs.</th></tr></thead><tbody>${H.map(h=>`<tr><td class="first"><b>${esc(h.placa)}</b> <span class="meta">${esc(h.locatario||'')}</span></td><td data-l="Serviço">${h.tipo==='rev'?'Revisão':'Troca de óleo'}</td><td data-l="Km">${kmf(h.km)}</td><td data-l="Data">${br(h.data)}</td><td data-l="Obs.">${esc(h.obs||'—')}</td></tr>`).join('')}</tbody></table>`:'<div class="empty">Nenhuma manutenção registrada ainda.</div>'}</div>`;
}
// ---------- demandas do dia ----------
const FIM=' Depois me envie a foto do comprovante e do painel com o km. Obrigado!';
function msgMan(c,v,m){
  const n=primeiro(c.locatario),o=v.tipo==='Carro'?'O carro':'A moto',km=kmf(num(v.kmAtual));
  if(v.kmRel||v.kmConferir){const d=kmf(Math.round(m.d));return m.k==='rev'?`Olá, ${n}! ${o} ${v.placa} já rodou ${d} km no ciclo da revisão de ${kmf(m.int)} km. Por favor, ${m.e==='previa'?'já deixe a revisão agendada':'faça a revisão o quanto antes'}.${FIM}`:`Olá, ${n}! ${o} ${v.placa} já rodou ${d} km no ciclo atual do óleo. A troca é a cada ${kmf(m.int)} km, com limite de 2.000. Por favor, ${['ultimo','limite'].includes(m.e)?'troque hoje ou amanhã':'troque em até '+cfg().oleoPrazo+' dias'}.${FIM}`}
  if(m.k==='rev')return m.e==='previa'?`Olá, ${n}! ${o} ${v.placa} está com ${km} km e a revisão de ${kmf(m.int)} km vence aos ${kmf(m.prox)} km. Já pode agendar, por favor.${FIM}`:`Olá, ${n}! ${o} ${v.placa} está com ${km} km e a revisão de ${kmf(m.int)} km venceu aos ${kmf(m.prox)} km. Por favor, faça a revisão o quanto antes.${FIM}`;
  if(m.e==='limite')return `Olá, ${n}! ${o} ${v.placa} está com ${km} km e passou do limite de ${kmf(m.lim)} km para a troca de óleo. É preciso trocar hoje.${/nova/i.test(c.tipo||'')?' Pelo contrato, a falta da troca pode levar ao bloqueio do veículo.':''}${FIM}`;
  if(m.e==='ultimo')return `Olá, ${n}! Último aviso: ${o.toLowerCase()} ${v.placa} está com ${km} km e a troca de óleo não pode passar de ${kmf(m.lim)} km. Por favor, troque hoje ou amanhã.${FIM}`;
  if(m.e==='lembrete')return `Olá, ${n}! Lembrete: a troca de óleo de ${v.placa} venceu aos ${kmf(m.prox)} km e o painel já marca ${km} km. O limite é ${kmf(m.lim)} km. Consegue fazer nos próximos dias?${FIM}`;
  return `Olá, ${n}! ${o} ${v.placa} chegou a ${km} km e está na hora da troca de óleo, feita a cada ${kmf(m.int)} km. Por favor, troque em até ${cfg().oleoPrazo} dias, sem passar de ${kmf(m.lim)} km.${FIM}`}
function demandas(){
  const D=[];const add=(c,v,o)=>D.push({c,v,nome:primeiro(c.locatario),...o});
  ativos().forEach(c=>{const v=veic(c.placa)||{placa:c.placa},s=situacao(c),p=c.pagos||{},n=primeiro(c.locatario);
    if(s.atras.length)add(c,v,{id:`atr_${c._id}_${HOJE}`,tipo:'pag',cls:'r',d0:s.atras[0],t:`${n}: pagamento atrasado`,d:`${s.atras.length} vencimento(s) em aberto desde ${br(s.atras[0])} · ${money(s.atras.reduce((t,d)=>t+esperado(c,d),0))} com multa e juros`,msg:msgAtraso(c)});
    if(s.todos.includes(HOJE)&&!p[HOJE])add(c,v,{id:`pag_${c._id}_${HOJE}`,tipo:'pag',cls:'a',d0:HOJE,t:`${n}: paga hoje`,d:`${money(esperado(c,HOJE))} · ${v.placa}`,msg:msgHoje(c,HOJE)});
    const m=manut(v,c);
    if(m){const r=['previa','aviso','ultimo'].includes(m.rev.e),o=m.oleo&&['aviso','lembrete','ultimo','limite'].includes(m.oleo.e);
      if(r)add(c,v,{id:`${m.rev.ch}_${m.rev.e}`,tipo:'man',k:'rev',cls:m.rev.e==='previa'?'a':'r',t:`${n}: ${m.rev.e==='previa'?'agendar':'fazer'} ${m.rev.nome.toLowerCase()}`,d:`${v.placa} · ${kmf(num(v.kmAtual))} km · ${manTxt(m.rev)}`,msg:msgMan(c,v,m.rev)});
      if(o&&!(r&&m.rev.e!=='previa'&&m.oleo.e!=='limite'))add(c,v,{id:`${m.oleo.ch}_${m.oleo.e}`,tipo:'man',k:'oleo',cls:m.oleo.cls,t:`${n}: trocar o óleo${{lembrete:' (lembrete)',ultimo:' (último aviso)',limite:' (passou do limite)'}[m.oleo.e]||''}`,d:`${v.placa} · ${kmf(num(v.kmAtual))} km · ${manTxt(m.oleo)} · limite ${kmf(m.oleo.lim)} km`,msg:msgMan(c,v,m.oleo)});}
    if(!m||v.kmConferir)add(c,v,{id:`km_${c._id}_${WK}`,tipo:'km',cls:'a',t:`${n}: pedir a foto do painel`,d:`${v.placa} · ${m?(v.kmRel?'falta o km do painel, controle pela rodagem':'km do rastreador ainda não conferido'):'sem km para controlar óleo e revisão'}`,msg:`Olá, ${n}! Preciso atualizar o controle de manutenção do veículo ${v.placa}. Pode me enviar agora uma foto do painel mostrando o km? Obrigado!`});
    const vs=vistSit(c);if(vs.datas.includes(HOJE)&&!vs.feita(HOJE))add(c,v,{id:`vis_${c._id}_${HOJE}`,tipo:'vis',cls:'a',t:`${n}: enviar a vistoria`,d:`${v.placa} · vistoria prevista para hoje`,msg:`Olá, ${n}! Hoje é dia da vistoria do veículo ${v.placa}. Por favor, me envie as fotos da frente, traseira, laterais e do painel com o km. Obrigado!`});
  });
  const ok=id=>{const x=S.dem.find(d=>d._id===id);return !!(x&&x.ok)};const o={r:0,a:1};
  return D.map(d=>({...d,ok:ok(d.id)})).sort((a,b)=>a.ok-b.ok||(o[a.cls]??2)-(o[b.cls]??2)||a.t.localeCompare(b.t));
}
const demAb=()=>demandas().filter(d=>!d.ok);
function demHtml(d){
  const lk=wa(d.c.telefone,d.msg);
  return `<div class="dem"><button class="okb ${d.ok?'on':''}" data-act="dok" data-id="${esc(d.id)}" aria-label="${d.ok?'Desfazer OK':'Marcar OK'}: ${esc(d.t)}">${ic('check')}</button><div><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><b style="font-size:15.5px">${esc(d.t)}</b>${d.ok?st('g','OK'):d.cls==='r'?st('r','Urgente'):''}</div><div class="meta">${esc(d.d)}</div>
  ${d.ok?'':`<div class="ms">${esc(d.msg)}</div><div class="acts"><button class="btn sm" data-act="copia" data-id="${esc(d.id)}">${ic('list')}Copiar mensagem</button>${lk?`<a class="btn wa sm" target="_blank" rel="noopener" href="${esc(lk.split('?')[0])}">${ic('wa')}Abrir WhatsApp</a>`:`<button class="btn dang sm" data-act="addTel" data-id="${esc(d.c._id)}">${ic('plus')}Falta o telefone: adicionar</button>`}${d.tipo==='pag'?`<button class="btn sec sm" data-act="pg" data-id="${esc(d.c._id)}" data-d="${d.d0}">${ic('check')}Marcar pago${d.cls==='r'?' '+br(d.d0).slice(0,5):''}</button>`:d.tipo==='man'?`<button class="btn sec sm" data-act="regMan" data-id="${esc(d.v.placa)}" data-k="${d.k}">${ic('wrench')}Registrar como feita</button>`:d.tipo==='km'?`<button class="btn sec sm" data-act="kmUp" data-id="${esc(d.v.placa)}">${ic('gauge')}Lançar km</button>`:''}</div>`}</div></div>`}
function vDemandas(){
  const D=demandas(),A=D.filter(d=>!d.ok),F=D.filter(d=>d.ok);const ids=new Set(D.map(d=>d.id));const H=S.dem.filter(d=>d.ok&&!ids.has(d._id)).sort((a,b)=>(b.feitoEm+(b.hora||'')).localeCompare(a.feitoEm+(a.hora||''))).slice(0,30);
  return `${ph('Demandas de hoje','Copie a mensagem, abra o WhatsApp, cole e envie. Depois marque o OK.','')}
  <div class="info">${ic('info')}O OK registra que você avisou. O pagamento só baixa em "Marcar pago", e a manutenção só zera em "Registrar como feita".</div>
  <div class="panel"><div class="panel-h"><h3>A fazer</h3>${st(A.length?'a':'g',String(A.length))}</div>${A.length?A.map(demHtml).join(''):'<div class="empty">Tudo feito por hoje.</div>'}</div>
  ${F.length?`<div class="panel"><div class="panel-h"><h3>Feitas</h3>${st('g',String(F.length))}</div>${F.map(demHtml).join('')}</div>`:''}
  ${H.length?`<div class="sect">Registro anterior</div><div class="panel"><table class="tbl rt"><tbody>${H.map(h=>`<tr><td class="first"><b>${esc(h.titulo||'')}</b></td><td data-l="Veículo">${esc(h.placa||'')}</td><td data-l="OK em">${br(h.feitoEm)} ${esc(h.hora||'')}</td></tr>`).join('')}</tbody></table></div>`:''}`;
}
// ---------- controle geral ----------
function proxVenc(c){
  const s=situacao(c),p=c.pagos||{};if(s.atras.length)return{d:s.atras[0],n:s.atras.length,v:s.atras.reduce((t,d)=>t+esperado(c,d),0)};
  let d=s.semana.find(x=>!p[x]);
  if(!d){const fim=parse(c.termino);let x;if(mensal(c)){const b=parse(c.primeiroVenc)||TODAY;for(let k=0;k<60&&!d;k++){const m=new Date(Math.max(b,TODAY));m.setDate(1);m.setMonth(m.getMonth()+k);m.setDate(Math.min(diaV(c),new Date(m.getFullYear(),m.getMonth()+1,0).getDate()));const i=iso(m);if(m>=TODAY&&m>=b&&!p[i]&&i!==c.inicio)d=i}}
    else{x=addDays(TODAY,1);for(let k=0;k<60&&!d;k++,x=addDays(x,1)){const i=iso(x);if(x.getDay()===Number(c.diaPgto??3)&&!p[i]&&i>(c.primeiroVenc||''))d=i}}
    if(d&&fim&&parse(d)>fim)d=null}
  return d?{d,n:0,v:esperado(c,d)}:null}
const manCel=m=>!m?'<span class="meta">—</span>':`${m.falta<=0?`<b class="neg">Fazer agora</b>`:`<b>${kmf(m.prox)} km</b>`}<div class="meta">${m.rel?'rodados · ':''}${m.falta<=0?'passou '+kmf(Math.round(-m.falta)):'faltam '+kmf(Math.round(m.falta))} km</div>`;
function vGeral(){
  const L=ativos().map(c=>{const v=veic(c.placa)||{placa:c.placa};return{c,v,m:manut(v,c),p:proxVenc(c)}}).sort((a,b)=>((b.p&&b.p.n)||0)-((a.p&&a.p.n)||0)||((a.p&&a.p.d)||'9').localeCompare((b.p&&b.p.d)||'9'));
  const at=L.reduce((t,x)=>t+(x.p&&x.p.n?x.p.v:0),0),se=L.reduce((t,x)=>t+situacao(x.c).semana.filter(d=>!(x.c.pagos||{})[d]).reduce((a,d)=>a+esperado(x.c,d),0),0),mn=L.filter(x=>x.m&&((x.m.oleo&&x.m.oleo.falta<=0)||x.m.rev.falta<=0)).length,da=demAb().length;
  const livres=S.veiculos.filter(v=>!contratoAtivo(v.placa));
  return `${ph('Controle geral','Todos os aluguéis ativos, com pagamento e manutenção de cada um.',`<button class="btn sec" data-act="impContr">${ic('file')}Registrar contrato pronto</button><button class="btn" data-act="novoContr">${ic('plus')}Criar contrato</button>`)}
  <div class="kgrid">${kc('list',da?'a':'g','Demandas de hoje',da,{sub:'a fazer'},'data-tab="demandas"')}${kc('file','g','Aluguéis ativos',L.length,{sub:L.filter(x=>!mensal(x.c)).length+' semanais · '+L.filter(x=>mensal(x.c)).length+' mensais'})}${kc('clock','a','A receber em 7 dias',money(se),{},'data-tab="pagamentos"')}${kc('alert',at?'r':'','Em atraso',money(at),{sub:L.filter(x=>x.p&&x.p.n).length+' locatário(s)'},'data-tab="pagamentos"',at?'red':'')}${kc('wrench',mn?'r':'','Manutenção vencida',mn,{},'data-tab="manut"',mn?'red':'')}</div>
  <div class="sect">Aluguéis</div><div class="panel">${L.length?`<table class="tbl rt"><thead><tr><th>Locatário</th><th>Veículo</th><th>Próximo pagamento</th><th>Óleo</th><th>Revisão</th><th>Km atual</th><th></th></tr></thead><tbody>${L.map(({c,v,m,p})=>`<tr class="click" data-act="veic" data-id="${esc(c.placa)}"><td class="first"><div class="who"><div class="ico">${ic(icoT(v))}</div><div><b>${esc(c.locatario)}</b><span class="meta">${c.telefone?esc(c.telefone):'sem telefone'}</span></div></div></td><td data-l="Veículo"><b>${esc(c.placa)}</b><div class="meta">${esc((v.modelo||'').split('/').pop())}</div></td>
  <td data-l="Próximo pagamento">${p?`<b class="${p.n?'neg':''}">${money(p.v)}</b><div class="meta">${p.n?`${p.n} em atraso desde ${br(p.d)}`:`${DIAS[parse(p.d).getDay()]}, ${br(p.d)}${diff(p.d)===0?' · hoje':''}`}</div>`:'<span class="meta">—</span>'}</td><td data-l="Óleo">${m?manCel(m.oleo):'<span class="tag a">informar km</span>'}</td><td data-l="Revisão">${m?manCel(m.rev):'<span class="meta">—</span>'}</td><td data-l="Km atual">${m?kmf(num(v.kmAtual))+(v.kmConferir?' <span class="tag a">conferir</span>':''):'—'}<div class="meta">${v.kmData&&m?br(v.kmData):''}</div></td>
  <td class="acts-c"><div class="ia">${c.telefone?`<a class="ib wa" target="_blank" rel="noopener" href="${esc(wa(c.telefone,'').split('?')[0])}" title="WhatsApp">${ic('wa')}</a>`:`<button class="ib" data-act="addTel" data-id="${esc(c._id)}" title="Adicionar telefone">${ic('plus')}</button>`}<button class="ib" data-act="gerarDoc" data-id="${esc(c._id)}" title="Ver contrato">${ic('file')}</button><button class="ib" data-act="editContr" data-id="${esc(c._id)}" title="Editar">${ic('edit')}</button></div></td></tr>`).join('')}</tbody></table>`:'<div class="empty">Nenhum aluguel ativo. Toque em "Criar contrato".</div>'}</div>
  ${livres.length?`<div class="sect">Sem aluguel</div><div class="panel"><div class="panel-b acts">${livres.map(v=>`<button class="btn sec sm" data-act="veic" data-id="${esc(v.placa)}">${ic(icoT(v))}${esc(v.placa)} · ${esc(v.status||'Disponível')}</button>`).join('')}</div></div>`:''}`;
}
// ---------- aviso das 8h (painel aberto no aparelho) ----------
const carregou=new Set();
function checaPop(){
  const n=new Date(),aberto=$('#mbg').classList.contains('on');if(iso(n)!==HOJE){if(!aberto)location.reload();return}
  if(n.getHours()<8||aberto||!['contratos','veiculos','demandas','config'].every(k=>carregou.has(k)))return;
  try{if(localStorage.getItem('jmPop')===HOJE)return;localStorage.setItem('jmPop',HOJE)}catch(e){if(window._pop)return;window._pop=1}
  const L=demAb();if(!L.length)return;
  openModal(`<div class="mh"><div><h3>Demandas de hoje (${L.length})</h3><p class="meta">${br(HOJE)}</p></div><button class="ib" id="cancel" aria-label="Fechar">${ic('x')}</button></div>${L.map(d=>`<div class="alert"><div class="ico ${d.cls}">${ic(d.tipo==='pag'?'card':d.tipo==='man'?'wrench':d.tipo==='km'?'gauge':'camera')}</div><div><div class="t">${esc(d.t)}</div><div class="d">${esc(d.d)}</div></div></div>`).join('')}<div class="mact" style="margin-top:14px"><button class="btn" data-tab="demandas">Abrir demandas</button></div>`);
  $('#cancel').onclick=closeForm;
}
setInterval(checaPop,30000);
// ---------- registro por contrato ----------
async function ligarVeic(o,id,v){
  for(const c of ativos().filter(x=>x.placa===o.placa&&x._id!==id))await db.doc('contratos/'+c._id).update({status:'Encerrado',fimEm:o.inicio});
  const km=num(o.kmInicial),i=o.inicio<HOJE?o.inicio:HOJE;
  await db.doc('veiculos/'+o.placa).update({status:'Alugado',...(km&&km>=num(v.kmAtual)?{...baseKm(v,km),kmFechData:i,kmAtual:String(km),kmData:i,kmEntrada:km,oleoKm:km,revKm:km}:{})});
}
const P_PRONTO='Você recebe um contrato brasileiro de locação de moto ou carro já preenchido (PDF ou foto). Extraia os dados. Responda só com JSON: {"locatario":{"nome":string,"cpf":string,"rg":string,"nascimento":"AAAA-MM-DD","cnhNumero":string,"endereco":string,"telefone":string},"veiculo":{"placa":string,"tipo":"Moto"|"Carro","modelo":string,"cor":string,"ano":string,"renavam":string,"chassi":string},"contrato":{"inicio":"AAAA-MM-DD","termino":"AAAA-MM-DD","valor":number,"periodicidade":"semanal"|"mensal","desconto":number,"diaSemana":0-6 (0=domingo),"diaMes":number,"caucao":number,"caucaoForma":string,"km":number,"motoNova":boolean,"aquisicao":boolean}}. "valor" é o aluguel cheio; "desconto" é o desconto de pontualidade (0 se não houver). motoNova=true se exigir revisão em concessionária. O telefone do LOCADOR não serve como telefone do locatário. Use null para o que não aparecer. Não invente.';
function openImportar(){
  veicPendente=null;
  openForm('Registrar contrato pronto',FC().filter(f=>!['cnhValidade','prazo','vistCada','vistDia','status'].includes(f.k)).map(f=>f.k==='placa'?{k:'placa',l:'Placa',req:1}:f),{periodicidade:'semanal',diaPgto:'3'},async o=>{
    o.placa=o.placa.toUpperCase().replace(/[^A-Z0-9]/g,'');const f=veicPendente&&veicPendente.placa===o.placa?veicPendente:{};const v=veic(o.placa);
    if(!v)await db.doc('veiculos/'+o.placa).set({placa:o.placa,tipo:o.tipo==='Carro'?'Carro':'Moto',modelo:f.modelo||'',cor:f.cor||'',ano:f.ano||'',renavam:f.renavam||'',chassi:f.chassi||'',status:'Alugado',obs:''});
    Object.assign(o,{diaPgto:Number(o.diaPgto),status:'Ativo',checklist:{gerado:true},pagos:{},pagosV:{},criadoEm:HOJE});
    const id=(o.locatario.split(' ')[0]+'-'+o.placa+'-'+Date.now().toString(36)).toLowerCase().normalize('NFD').replace(/[^a-z0-9-]/g,'');
    await db.doc('contratos/'+id).set(o);await ligarVeic(o,id,v||{placa:o.placa,tipo:o.tipo==='Carro'?'Carro':'Moto'});
  },null,{hint:'Envie o PDF do contrato e confira os campos',prompt:P_PRONTO,fill:r=>{const l=r.locatario||{},k=r.contrato||{},v=r.veiculo||{};
    Object.entries({locatario:l.nome&&l.nome.toUpperCase(),cpf:l.cpf,rg:l.rg,nascimento:l.nascimento,telefone:l.telefone,endereco:l.endereco,cnhNumero:l.cnhNumero,inicio:k.inicio,termino:k.termino,periodicidade:k.periodicidade,diaVenc:k.diaMes,semanal:k.valor,descPont:k.desconto,caucao:k.caucao,caucaoForma:k.caucaoForma,diaPgto:k.diaSemana,kmInicial:k.km,tipo:v.tipo==='Carro'?'Carro':k.motoNova?TIPOS[1]:k.aquisicao===false?TIPOS[2]:TIPOS[0]}).forEach(([a,b])=>setVal(a,b));
    if(v.placa){v.placa=v.placa.toUpperCase().replace(/[^A-Z0-9]/g,'');veicPendente=v;setVal('placa',v.placa)}return l.telefone?[]:['O contrato não traz o telefone do locatário: preencha para usar o WhatsApp.']}},'Se a placa já tiver um aluguel ativo, ele é encerrado quando você salvar este.');
}
const TXT_PADRAO=`CONTRATO DE LOCAÇÃO DE MOTOCICLETA COM DIREITO À AQUISIÇÃO

LOCADOR: {{LOCADOR_NOME}}, brasileiro, casado, portador do RG nº {{LOCADOR_RG}}, inscrito no CPF nº {{LOCADOR_CPF}}, residente e domiciliado no {{LOCADOR_ENDERECO}}, telefone {{LOCADOR_TEL}}.
LOCATÁRIO: {{LOCATARIO_NOME}}, brasileiro, portador do RG nº {{LOCATARIO_RG}}, inscrito no CPF nº {{LOCATARIO_CPF}}, nascido em {{LOCATARIO_NASC}}, portador da CNH nº {{LOCATARIO_CNH}}, residente e domiciliado na {{LOCATARIO_ENDERECO}}, telefone {{LOCATARIO_TEL}}.
As partes acima qualificadas têm, entre si, justo e acertado o presente Contrato de Locação de Motocicleta com Direito à Aquisição, que se regerá pelas cláusulas e condições a seguir:

== DO OBJETO
O LOCADOR cede em locação ao LOCATÁRIO a motocicleta de sua propriedade, em perfeitas condições de uso e funcionamento, bem como com aparelho de rastreamento ativo, conforme descrição abaixo:
@@VEICULO@@
== DO PRAZO
2.1 O contrato terá vigência de {{PRAZO}}, com início em {{DATA_INICIO}} e término em {{DATA_TERMINO}}, podendo ser prorrogado mediante acordo entre as partes.
2.2 O prazo mínimo de locação é de 12 (doze) semanas, contadas da entrega do veículo.
Parágrafo primeiro: Após cumprido o prazo mínimo de locação previsto no item 2.2, o LOCATÁRIO poderá rescindir o contrato a qualquer tempo, mediante aviso prévio de 30 (trinta) dias, sem incidência de multa, desde que todas as suas obrigações financeiras estejam adimplidas. A rescisão realizada antes de cumprido o prazo mínimo de locação sujeita-se ao disposto na Cláusula 3.3.
Parágrafo segundo: Enquanto o LOCATÁRIO estiver em dia com os pagamentos e cumprir as demais obrigações deste contrato, é defeso ao LOCADOR rescindir o contrato por sua iniciativa, exigir a devolução da motocicleta ou retomá-la antes do término do prazo previsto no item 2.1.
Parágrafo terceiro: A garantia prevista no parágrafo segundo não se aplica nas hipóteses de: (i) inadimplemento ou descumprimento contratual pelo LOCATÁRIO, nos termos das Cláusulas 3, 10, 11, 12 e 15, observado o prazo de regularização do item 15.1, quando aplicável; (ii) furto, roubo ou perda total da motocicleta; e (iii) ordem judicial ou determinação de autoridade competente que impeça a continuidade da locação.
== DO VALOR E PAGAMENTO
3.1 O valor semanal da locação é de {{VALOR_SEMANAL}}, com vencimento sempre {{NOS_DIAS}}, independentemente de feriado ou dia útil, pago via PIX, chave {{PIX}}, Banco Mercado Pago, em nome de {{PIX_NOME}}.[[SE_DESCONTO]] Será concedido ao LOCATÁRIO desconto de pontualidade de {{DESCONTO}}, de modo que, quando o pagamento for integralmente realizado até a data de vencimento, o valor semanal efetivamente devido será de {{VALOR_PONTUAL}}. Não ocorrendo o pagamento integral até o vencimento, o LOCATÁRIO perderá o desconto correspondente àquela parcela, tornando-se devido o valor integral de {{VALOR_SEMANAL}}, sem prejuízo dos encargos previstos no item 3.2.[[/SE_DESCONTO]] A caução não substitui o pagamento semanal em atraso.
3.2 A partir de {{DIA_MORA}}, o LOCATÁRIO estará em mora, incidindo sobre o valor em atraso: (i) juros de mora de {{JUROS_EXT}} ao mês, calculados pro rata die; e (ii) multa moratória de {{MULTA_EXT}}, incidente uma única vez sobre o valor em atraso. Persistindo a inadimplência por mais de {{BLOQUEIO_DIAS}} dias, o LOCADOR poderá inativar remotamente o veículo, observadas as condições de segurança previstas na Cláusula 12, e considerar o contrato rescindido de pleno direito, bem como proceder à retomada do bem por meios lícitos.
3.3 Caso haja desistência do LOCATÁRIO antes de cumprido o prazo mínimo de locação de 12 (doze) semanas, o LOCATÁRIO perderá o valor pago a título de caução.
[[SE_NOVA]]3.4 Na data de {{DATA_INICIO}}, dia da entrega do veículo, o LOCATÁRIO efetuará o pagamento de {{TOTAL_ENTREGA}}, sendo {{CAUCAO}} a título de caução, paga integralmente e sem parcelamento, e {{VALOR_PONTUAL}} referente ao aluguel adiantado da primeira semana.
3.5 A caução é fixada em {{CAUCAO}}, paga integralmente na assinatura deste contrato, não havendo parcelamento, complemento ou cobrança adicional a esse título. Após o pagamento da caução, os pagamentos semanais corresponderão exclusivamente ao aluguel de {{VALOR_SEMANAL}}. Caso a caução seja utilizada para cobertura de alguma despesa contratualmente devida, o LOCATÁRIO se compromete a repor o valor utilizado imediatamente.[[/SE_NOVA]][[SE_USADA]]3.4 Na data de {{DATA_INICIO}}, correspondente ao início da locação e entrega do veículo, é devido o aluguel adiantado da primeira semana no valor de {{VALOR_PONTUAL}}. A caução contratual é fixada separadamente em {{CAUCAO}}, conforme item 3.5.
3.5 A caução é fixada em {{CAUCAO}}, a ser paga da seguinte forma: {{CAUCAO_FORMA}}. Os pagamentos semanais corresponderão ao aluguel de {{VALOR_SEMANAL}}, sem prejuízo das parcelas da caução ainda pendentes. A caução não substitui aluguel vencido. Caso seja utilizada para cobertura de alguma despesa contratualmente devida, o LOCATÁRIO se compromete a repor o valor utilizado imediatamente.[[/SE_USADA]]
3.6 Em caso de inadimplência do contrato, seguida de retomada ou devolução do veículo, a caução não será restituída ao LOCATÁRIO em nenhuma hipótese, a título de compensação prévia pelos prejuízos, despesas e riscos assumidos pelo LOCADOR em razão do descumprimento contratual.
3.7 Persistindo o inadimplemento, o LOCADOR poderá adotar as medidas administrativas e judiciais cabíveis para reaver o veículo e cobrar os valores em aberto.
== DO DIREITO À AQUISIÇÃO E TRANSFERÊNCIA DA MOTOCICLETA
4.1 As partes ajustam que, durante a vigência deste contrato, a motocicleta permanecerá de propriedade exclusiva do LOCADOR, sendo conferida ao LOCATÁRIO apenas a posse direta e o direito de uso, nos limites estabelecidos neste instrumento.
4.2 O cumprimento integral do prazo contratual de {{PRAZO}}, correspondente a {{NUM_SEMANAS}} pagamentos semanais de {{VALOR_SEMANAL}}[[SE_DESCONTO]], observado o desconto de pontualidade previsto no item 3.1[[/SE_DESCONTO]], bem como o adimplemento integral das demais obrigações previstas neste contrato, conferirá ao LOCATÁRIO o direito à aquisição definitiva da motocicleta.
4.3 Para fins do disposto nesta cláusula, considerar-se-á integralmente cumprido o contrato quando estiverem satisfeitas, cumulativamente, as seguintes condições:
a) pagamento integral das {{NUM_SEMANAS}} parcelas semanais previstas neste instrumento;
b) inexistência de parcelas, multas, encargos ou quaisquer outros valores vencidos e não pagos;
c) quitação das infrações de trânsito, taxas e demais despesas de responsabilidade do LOCATÁRIO;
d) cumprimento das obrigações relativas às revisões, manutenções preventivas e trocas de óleo previstas neste contrato;
e) inexistência de danos ao veículo cuja reparação seja de responsabilidade do LOCATÁRIO; e
f) cumprimento das demais obrigações contratuais que possuam repercussão financeira pendente.
4.4 Comprovado o cumprimento integral das condições acima, ficará definitivamente constituído o direito do LOCATÁRIO à aquisição da motocicleta, obrigando-se o LOCADOR a praticar os atos necessários à transferência de sua propriedade no prazo de até 10 (dez) dias úteis.
4.5 A transferência será realizada livre de débitos ou ônus anteriores à contratação ou que sejam de responsabilidade do LOCADOR. Os débitos, multas, encargos e demais obrigações decorrentes da utilização da motocicleta pelo LOCATÁRIO permanecerão sob sua responsabilidade, inclusive quando lançados ou identificados posteriormente.
4.6 As despesas administrativas diretamente relacionadas à transferência da propriedade serão suportadas pelo LOCATÁRIO.
4.7 Até que sejam integralmente cumpridas as condições estabelecidas nesta cláusula e efetivada a transferência perante o órgão de trânsito competente, a motocicleta permanecerá registrada em nome do LOCADOR, não podendo o LOCATÁRIO vendê-la, cedê-la, transferi-la, oferecê-la em garantia ou praticar qualquer ato de disposição sobre o bem.
4.8 O pagamento parcial das parcelas ou o encerramento antecipado do contrato não conferirá ao LOCATÁRIO direito proporcional sobre a propriedade da motocicleta, ressalvadas as hipóteses expressamente previstas neste instrumento ou determinadas pela legislação aplicável.
4.9 Sem prejuízo do disposto nesta cláusula, o LOCATÁRIO deverá comunicar ao LOCADOR, por escrito, com antecedência mínima de 10 (dez) dias úteis do término do prazo contratual, sua intenção de prosseguir com a aquisição da motocicleta, de modo a viabilizar a organização antecipada da documentação necessária à transferência.
== QUILOMETRAGEM E CONTROLE DE USO
5.1 A locação é contratada sob o regime de quilometragem livre, não havendo limite de uso semanal ou mensal para o veículo.
5.2 O LOCATÁRIO deverá realizar a vistoria semanal do veículo ao LOCADOR (sempre {{NOS_DIAS}}), por meio de fotos e vídeos, incluindo foto do hodômetro, para conferência do estado de conservação e da quilometragem percorrida.
5.3 O LOCATÁRIO fica obrigado a manter o veículo nas exatas condições em que foi entregue, sem alterações de plotagem, pintura ou incrementos.
== RESPONSABILIDADES DO LOCATÁRIO
O LOCATÁRIO obriga-se a:
a) utilizar a motocicleta com zelo e exclusivamente para a prestação de serviços de entrega (delivery), observando os fins legais, sendo terminantemente proibido o transporte de qualquer substância ilícita ou inflamável;
[[SE_NOVA]]b) realizar, por sua conta e exclusiva responsabilidade, as revisões e manutenções preventivas do veículo em concessionária autorizada da marca, respeitando o plano de revisões e a quilometragem exigidos pelo fabricante, durante todo o período de garantia de fábrica (até 3 anos / 36 meses), sendo vedada a realização em oficinas não autorizadas sob pena de perda da garantia e responsabilização integral do LOCATÁRIO por eventuais danos decorrentes;
c) realizar, por sua conta e exclusiva responsabilidade, a troca de óleo do veículo a cada 1.000 km, em concessionária autorizada da marca, durante todo o período de garantia de fábrica (até 3 anos / 36 meses), sob pena de bloqueio imediato do veículo em caso de descumprimento;[[/SE_NOVA]][[SE_USADA]]b) realizar, por sua conta e exclusiva responsabilidade, todas as revisões e manutenções preventivas e corretivas necessárias à conservação e ao funcionamento regular da motocicleta, incluindo mão de obra, peças e consumíveis decorrentes do uso durante a locação, ressalvados vícios ou débitos anteriores à entrega que sejam de responsabilidade do LOCADOR;
c) realizar, por sua conta e exclusiva responsabilidade, as trocas de óleo e demais fluidos nos intervalos recomendados pelo fabricante ou tecnicamente indicados para o veículo, mantendo comprovantes quando solicitados pelo LOCADOR;[[/SE_USADA]]
d) assumir e dar aceite em todas as multas e infrações de trânsito imediatamente após indicado, dando quitação e enviando comprovante de pagamento ao LOCADOR em até 7 (sete) dias corridos das notificações recebidas pelo LOCADOR ou pela Carteira Digital de Trânsito. Caso não seja realizada a devida identificação do condutor responsável pela infração dentro do prazo legal, impossibilitando a atribuição da pontuação correspondente na CNH, o LOCATÁRIO pagará ao LOCADOR penalidade adicional de R$ 500,00 (quinhentos reais) por infração não identificada, independentemente do valor da multa originalmente imposta pelo órgão de trânsito competente, sem prejuízo das demais obrigações previstas na Cláusula 14;
e) rodar com o veículo somente em vias pavimentadas no Distrito Federal e adjacências, dentro das leis de trânsito vigentes. Em caso de necessidade de saída do DF, o LOCATÁRIO deverá avisar previamente o LOCADOR; o descumprimento desta regra constitui infração contratual, podendo ensejar bloqueio do veículo (observadas as condições de segurança previstas na Cláusula 12), rescisão contratual e obrigação de devolução imediata do veículo, sem prejuízo das demais penalidades previstas neste contrato;
f) apresentar o veículo para vistoria mensal ao LOCADOR, por fotos e vídeos (de até 8 segundos) ou presencialmente;
g) manter instalado e ativo o aparelho de rastreamento;
[[SE_NOVA]]h) arcar com os custos de manutenção e reparo decorrentes de mau uso, acidentes ou desgaste de peças não cobertas pela manutenção preventiva e corretiva de responsabilidade do LOCATÁRIO;[[/SE_NOVA]][[SE_USADA]]h) arcar integralmente com os custos de manutenção preventiva e corretiva, reposição de peças de desgaste, pneus, freios, relação, bateria, óleo, filtros e reparos decorrentes do uso, mau uso ou acidentes ocorridos durante sua posse, ressalvadas obrigações expressamente atribuídas ao LOCADOR;[[/SE_USADA]]
i) ser o único e exclusivo condutor do veículo durante a locação, devendo possuir CNH categoria A válida, com EAR e compatível;
j) arcar com o pagamento integral do valor da franquia/cota do seguro, caso seja necessário o acionamento de cobertura por danos ao veículo ou a terceiros;
k) utilizar capacete e todos os itens de segurança obrigatórios, respeitando integralmente o Código de Trânsito Brasileiro, sendo vedado realizar manobras, empinar ou utilizar a motocicleta em eventos públicos;
l) em caso de devolução do veículo, avisar por escrito com 30 (trinta) dias de antecedência, via WhatsApp, para o número {{LOCADOR_TEL}};
m) acompanhar, indicar e pagar, com exclusividade, as infrações de trânsito do veículo referentes ao período locado, por meio do sítio eletrônico do DETRAN-DF (https://portal.detran.df.gov.br).
== OBRIGAÇÕES DO LOCADOR
O LOCADOR se compromete a:
a) manter seguro veicular total ativo (contra roubo, furto e terceiros), limitado às condições da apólice vigente;
b) fornecer a motocicleta em perfeitas condições de uso, com a documentação em dia, e arcar, com exclusividade, com o pagamento do IPVA e do licenciamento anual durante toda a vigência deste contrato, respondendo também pelos encargos decorrentes de eventual atraso.
== DO SEGURO E DO USO ILÍCITO
O LOCATÁRIO manifesta ciência quanto aos termos e coberturas da apólice e deve respeitar todas as condições do seguro contratado. Em caso de acidente por condutor inabilitado, mau uso ou violação das regras, ou, ainda, qualquer dano material ou moral a terceiro, a responsabilidade será exclusiva do LOCATÁRIO.
8.1 Na hipótese de uso do veículo para quaisquer fins ilícitos, havendo decretação de perdimento do bem, as partes pactuam que o valor da indenização corresponderá ao valor integral do bem, conforme a Tabela FIPE à época do fato, com cobrança imediata e sem necessidade de apuração judicial prévia.
8.2 Caso o veículo seja devolvido com danos, o LOCADOR poderá:
a) solicitar imediatamente o reparo em oficina credenciada, sendo o prazo de indisponibilidade definido pelo tempo necessário ao reparo;
b) cobrar proporcionalmente do LOCATÁRIO os dias em que o veículo permanecer parado em reparo, pelo mesmo valor semanal deste contrato;
c) cobrar do LOCATÁRIO o custo de mobilização do veículo até a oficina.
8.3 Em caso de acidente, colisão, queda, dano, furto, roubo, incêndio, perda parcial ou total, o LOCATÁRIO deverá comunicar imediatamente o LOCADOR e cooperar integralmente com boletim de ocorrência, acionamento de seguro e demais providências. Havendo negativa de cobertura por culpa, omissão, irregularidade documental, condutor não autorizado ou descumprimento contratual, o LOCATÁRIO responderá integralmente pelos prejuízos.
== DEVOLUÇÃO DO VEÍCULO E CAUÇÃO
9.1 O LOCATÁRIO compromete-se a devolver a motocicleta nas mesmas condições em que a recebeu, sem danos, quebras, arranhões ou sinais de mau uso, exceto o desgaste natural pelo uso regular.
9.2 Em caso de avarias, o LOCATÁRIO será responsável pelo conserto ou pela indenização imediata dos prejuízos.
9.3 Nas hipóteses de devolução regular do veículo, com o contrato adimplido, a caução será restituída ao LOCATÁRIO no prazo de 30 (trinta) dias, contados da devolução do veículo, deduzidos eventuais valores devidos por falta de acessórios, reparo de avarias ou outras obrigações não adimplidas. Nas hipóteses de inadimplência contratual seguida de retomada ou devolução, aplica-se o disposto na Cláusula 3.6.
9.4 Toda devolução ou substituição do veículo locado implicará a cobrança de taxa de revisão proporcional à quilometragem percorrida durante o período de utilização, destinada a custear a manutenção do veículo, incluindo, mas não se limitando a: troca de óleo e filtros, verificação e eventual substituição de pastilhas de freio, pneus e amortecedores, e limpeza interna. A apuração será feita com base na tabela de manutenção preventiva do fabricante e nos valores de mercado à época da devolução.
== DAS PENALIDADES PELO DESCUMPRIMENTO CONTRATUAL
10.1 O descumprimento de qualquer cláusula ou obrigação prevista neste contrato, por qualquer das partes, ensejará, independentemente de notificação judicial ou extrajudicial, a aplicação de multa compensatória no valor de R$ 2.000,00 (dois mil reais), vigente à época do fato, sem prejuízo da indenização por perdas e danos e da rescisão contratual.
10.2 Em caso de inadimplemento reincidente ou não devolução do veículo após notificação, o LOCADOR poderá considerar o contrato rescindido de pleno direito, retomar imediatamente o veículo e cobrar, além da multa mencionada:
a) juros de mora de 1% (um por cento) ao mês e correção monetária;
b) despesas com recolhimento, transporte ou remoção do veículo;
c) custas judiciais e honorários advocatícios no percentual de 10% (dez por cento) do valor do débito, se necessária a cobrança extrajudicial ou judicial;
d) reparos e revisão do veículo em oficina credenciada do LOCADOR, pelo preço orçado;
e) proporcionalmente, os dias em que o veículo ficou indisponível para locação a terceiros, pelo mesmo valor semanal deste contrato.
10.3 O não cumprimento do pedido de devolução do veículo ensejará a lavratura de boletim de ocorrência com base no art. 168 do Código Penal (apropriação indébita de bem móvel alheio).
== DA RESTRIÇÃO DE CIRCULAÇÃO
11.1 Para sair do Distrito Federal, Entorno ou região previamente definida pelo LOCADOR, o LOCATÁRIO deverá solicitar autorização prévia. A saída sem aviso ou sem autorização poderá ensejar retomada imediata do veículo, bloqueio (se aplicável, observadas as condições de segurança da Cláusula 12), rescisão contratual e perda da caução.
== DA POSSE, BUSCA E RETOMADA DO VEÍCULO
Em caso de inadimplemento, descumprimento contratual, uso indevido, ocultação do veículo, risco ao patrimônio, recusa de localização, desobediência às cláusulas ou qualquer situação que comprometa a posse regular, o LOCADOR poderá localizar, bloquear (se houver rastreador), recolher e retomar o veículo por meios lícitos, observado o prazo de regularização do item 15.1, quando aplicável.
O LOCATÁRIO declara ciência de que a posse do veículo é precária até o cumprimento integral deste contrato, observada a garantia prevista no parágrafo segundo da Cláusula 2.
Parágrafo único: O bloqueio remoto do veículo, quando tecnicamente disponível, somente poderá ser acionado com a motocicleta parada e com o motor desligado, sendo expressamente vedado o acionamento do bloqueio com o veículo em movimento. Constatando o sistema de rastreamento que o veículo está em deslocamento, o comando de bloqueio ficará retido até a sua efetiva parada. O LOCADOR não se responsabiliza por acidentes ou danos decorrentes de acionamento do bloqueio em desacordo com esta condição de segurança.
== DA CESSÃO E SUBLOCAÇÃO
13.1 É vedado ao LOCATÁRIO ceder, emprestar, transferir ou sublocar, total ou parcialmente, o direito de uso da motocicleta a terceiros, sem prévia anuência escrita do LOCADOR.
13.2 O descumprimento desta vedação constitui motivo de rescisão imediata e aplicação de multa de R$ 6.000,00 (seis mil reais).
== DAS MULTAS, TAXAS E APREENSÕES
Todas as multas, infrações de trânsito, taxas, despesas de pátio, guincho, diárias, regularizações, apreensões, penalidades administrativas e quaisquer débitos gerados durante a posse do LOCATÁRIO serão de sua inteira responsabilidade, ainda que lançados posteriormente, ressalvados o IPVA e o licenciamento anual, que serão de responsabilidade exclusiva do LOCADOR.
== DA RESCISÃO
O contrato será rescindido automaticamente em caso de:
a) inadimplemento superior a {{BLOQUEIO_DIAS}} dias;
b) descumprimento contratual não regularizado no prazo do item 15.1;
c) uso indevido ou não autorizado do veículo;
d) duas ou mais multas sem identificação do condutor e/ou não quitadas há mais de 7 (sete) dias corridos.
15.1 Nos descumprimentos que possam ser corrigidos, o LOCATÁRIO será notificado por escrito, inclusive via WhatsApp, e terá 5 (cinco) dias corridos, contados da notificação, para regularizar a situação. Regularizada no prazo, o contrato não será rescindido por esse motivo.
15.2 O prazo do item 15.1 não se aplica a: falta de pagamento, que segue o item 3.2; uso indevido, não autorizado ou ilícito; cessão ou sublocação; ocultação do veículo; desligamento, remoção ou dano ao rastreador; saída da área permitida sem autorização; e multas previstas na alínea d desta cláusula. O prazo também não afasta a cobrança de valores e multas já devidos[[SE_NOVA]], nem o bloqueio por falta da troca de óleo, previsto na Cláusula 6, alínea c[[/SE_NOVA]].
@@FIM@@
== DO FORO
Fica eleito o foro da Circunscrição de {{CIDADE}}, com renúncia a qualquer outro, por mais privilegiado que seja.
E por estarem assim justas e contratadas, firmam o presente instrumento em 2 (duas) vias de igual teor.
{{CIDADE}}, {{DATA_ASSINATURA}}.
@@ASSINA@@`;

async function acoes2(a,el,id,C){
  if(a==='regMan'){if(id)openMan(id,el.dataset.k);else openForm('Registrar manutenção',[{k:'placa',l:'Veículo',t:'select',o:ativos().map(c=>[c.placa,c.placa+' · '+c.locatario])}],{},async o=>{setTimeout(()=>openMan(o.placa),50)},null,null,'Escolha o veículo e toque em Salvar para continuar.')}
  if(a==='impContr') openImportar();
  if(a==='dok'){const d=demandas().find(x=>x.id===id);if(d){await db.doc('demandas/'+id).set({ok:!d.ok,feitoEm:HOJE,hora:agoraHM(),titulo:d.t,tipo:d.tipo,placa:d.v.placa,contratoId:d.c._id,locatario:d.c.locatario});toast(d.ok?'OK desfeito':'OK registrado')}}
  if(a==='copia'){const d=demandas().find(x=>x.id===id);try{await navigator.clipboard.writeText(d.msg);toast('Mensagem copiada')}catch(_){const m=el.closest('.dem').querySelector('.ms');const r=document.createRange();r.selectNodeContents(m);const s=getSelection();s.removeAllRanges();s.addRange(r);toast('Texto selecionado: copie')}}
  if(a==='addTel'&&C) openForm('Telefone · '+C.locatario,[{k:'telefone',l:'WhatsApp com DDD',t:'tel',req:1}],{telefone:C.telefone||''},o=>{if(o.telefone.replace(/\D/g,'').length<10)throw{msg:'Inclua o DDD'};return db.doc('contratos/'+id).update({telefone:o.telefone})});
}
const fichaMan=(v,c)=>{const m=manut(v,c);return `<div class="sec-t">Manutenção</div>${m?manLin(m.oleo,v)+manLin(m.rev,v):'<p class="meta">Km não informado. Toque em "Atualizar km".</p>'}`};
function limpaTxt(t,c){if(!t.includes('@@ASSINA@@'))return t;const q=valoresContrato(c);return t.replace('@@FIM@@\n','').replace('@@VEICULO@@',`Marca/Modelo: ${q.VEICULO_MARCA_MODELO}\nCor: ${q.VEICULO_COR}\nPlaca: ${q.VEICULO_PLACA}\nRenavam: ${q.VEICULO_RENAVAM}\nChassi: ${q.VEICULO_CHASSI}\nAno: ${q.VEICULO_ANO}\nHodômetro: ${q.KM_ENTREGA} KM`).replace('@@ASSINA@@',`\n_____________________________\n${cfg().locadorNome}\nLOCADOR\n\n_____________________________\n${c.locatario||''}\nLOCATÁRIO`).replace(/^== /gm,'\n')}

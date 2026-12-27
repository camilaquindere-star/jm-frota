// JM Frota — vistorias enviadas pelo locatário (tela do locatário + aba "Registro de vistorias" do Filipe)
(function(){
  const SITE='https://camilaquindere-star.github.io/jm-frota/';
  const BK='vistorias';
  const POS=[['lat_esq','Lateral esquerda'],['lat_dir','Lateral direita'],['frente','Dianteira (frente)'],['tras','Traseira'],['painel','Painel (com o km aparecendo)']];
  const sb=()=>window.JMSB;
  const e=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const dt=s=>{if(!s)return '—';const d=new Date(s);return d.toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit',year:'numeric'})+' '+d.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})};
  const ST={rascunho:['Em preenchimento','#E3A008'],enviada:['Enviada — aguardando validação','#3B82F6'],validada:['Validada pelo locador','#22C55E'],recusada:['Não validada','#F05252']};
  const chip=s=>{const [t,c]=ST[s]||[s,'#93A39A'];return `<span class="rvchip" style="color:${c};border-color:${c}55;background:${c}18">${e(t)}</span>`};

  async function urls(paths){
    const p=paths.filter(Boolean);if(!p.length)return {};
    const {data,error}=await sb().storage.from(BK).createSignedUrls(p,3600);if(error)throw error;
    const o={};(data||[]).forEach(x=>{if(x.signedUrl)o[x.path]=x.signedUrl});return o;
  }
  async function comprimir(file){
    let bmp;try{bmp=await createImageBitmap(file,{imageOrientation:'from-image'})}catch(_){bmp=await new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=URL.createObjectURL(file)})}
    const M=1600,w=bmp.width,h=bmp.height,k=Math.min(1,M/Math.max(w,h));
    const c=document.createElement('canvas');c.width=Math.round(w*k);c.height=Math.round(h*k);
    c.getContext('2d').drawImage(bmp,0,0,c.width,c.height);
    return await new Promise(r=>c.toBlob(r,'image/jpeg',0.8));
  }

  const css=`.rvchip{display:inline-block;font-size:12px;font-weight:700;padding:3px 9px;border-radius:999px;border:1px solid}
  #jmLoc{min-height:100vh;background:#0A0C0B;color:#F2F5F3;font-family:Manrope,system-ui,sans-serif;padding:18px 14px 60px}
  #jmLoc .wrap{max-width:560px;margin:0 auto}
  #jmLoc .top{display:flex;align-items:center;gap:12px;margin-bottom:18px}
  #jmLoc .lg{width:44px;height:44px;border-radius:11px;background:#22C55E;color:#06120B;display:grid;place-items:center;font-weight:800}
  #jmLoc h1{font-size:18px;margin:0} #jmLoc .sub{color:#93A39A;font-size:13px}
  #jmLoc .sair{margin-left:auto;background:#1A201D;color:#F2F5F3;border:1px solid #26302B;border-radius:9px;padding:8px 12px;font:inherit;font-weight:700;cursor:pointer}
  #jmLoc .card{background:#121614;border:1px solid #26302B;border-radius:14px;padding:16px;margin-bottom:14px}
  #jmLoc h2{font-size:16px;margin:0 0 6px} #jmLoc p{color:#93A39A;font-size:13.5px;margin:0 0 12px;line-height:1.45}
  #jmLoc .slot{display:flex;gap:12px;align-items:center;padding:10px 0;border-top:1px solid #1E2622}
  #jmLoc .slot:first-of-type{border-top:0}
  #jmLoc .th{width:86px;height:64px;border-radius:9px;background:#0A0C0B;border:1px dashed #33403A;flex:none;display:grid;place-items:center;color:#5E6E65;font-size:11px;overflow:hidden}
  #jmLoc .th img{width:100%;height:100%;object-fit:cover}
  #jmLoc .nm{flex:1;font-weight:700;font-size:14px} #jmLoc .nm small{display:block;color:#93A39A;font-weight:500;font-size:12px;margin-top:2px}
  #jmLoc .bt{background:#1A201D;color:#F2F5F3;border:1px solid #26302B;border-radius:9px;padding:9px 12px;font:inherit;font-weight:700;font-size:13px;cursor:pointer;white-space:nowrap}
  #jmLoc .bt.ok{background:#22C55E;color:#06120B;border-color:#22C55E}
  #jmLoc .bt[disabled]{opacity:.45;cursor:not-allowed}
  #jmLoc .big{width:100%;padding:14px;font-size:15px;margin-top:6px}
  #jmLoc .msg{font-size:13px;margin-top:10px;min-height:18px;color:#E3A008}
  #jmLoc .grid{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:10px}
  #jmLoc .grid a{display:block;aspect-ratio:4/3;border-radius:8px;overflow:hidden;background:#0A0C0B}
  #jmLoc .grid img{width:100%;height:100%;object-fit:cover}
  #jmLoc .hist{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px 0;border-top:1px solid #1E2622;font-size:13.5px}
  #jmLoc .conf{display:none;margin-top:10px;background:#1A1608;border:1px solid #E3A00855;border-radius:10px;padding:12px}
  #jmLoc .conf p{color:#F2F5F3;margin-bottom:10px}
  .rvgrid{display:grid;grid-template-columns:repeat(5,1fr);gap:8px;margin:10px 0}
  .rvgrid a{display:block;aspect-ratio:4/3;border-radius:8px;overflow:hidden;background:#0A0C0B;position:relative}
  .rvgrid img{width:100%;height:100%;object-fit:cover}
  .rvgrid span{position:absolute;left:0;right:0;bottom:0;background:rgba(0,0,0,.65);color:#fff;font-size:10.5px;padding:2px 5px}
  @media(max-width:640px){.rvgrid{grid-template-columns:repeat(3,1fr)}}
  .rvcard{border:1px solid var(--line,#26302B);border-radius:12px;padding:14px;margin-bottom:12px;background:var(--panel,#121614)}
  .rvhd{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap}
  .rvacts{display:flex;gap:8px;flex-wrap:wrap;margin-top:6px}
  #rvModal{position:fixed;inset:0;z-index:9990;background:rgba(0,0,0,.7);display:none;align-items:center;justify-content:center;padding:20px;font-family:Manrope,system-ui,sans-serif}
  #rvModal .bx{background:#121614;border:1px solid #26302B;border-radius:14px;padding:20px;max-width:420px;width:100%;color:#F2F5F3}
  #rvModal pre{white-space:pre-wrap;background:#0A0C0B;border:1px solid #26302B;border-radius:9px;padding:12px;font:13px/1.5 ui-monospace,monospace;color:#F2F5F3}
  #rvModal .row{display:flex;gap:8px;justify-content:flex-end;margin-top:12px}
  #rvModal button{border:0;border-radius:9px;padding:10px 14px;font:inherit;font-weight:700;cursor:pointer;background:#1A201D;color:#F2F5F3}
  #rvModal button.ok{background:#22C55E;color:#06120B}`;
  const st=document.createElement('style');st.textContent=css;document.head.appendChild(st);

  // =========================== TELA DO LOCATÁRIO ===========================
  async function locatario(info){
    const {data:{user}}=await sb().auth.getUser();
    const root=document.createElement('div');root.id='jmLoc';
    document.body.innerHTML='';document.body.appendChild(root);document.body.style.background='#0A0C0B';
    let lista=[],aberta=null,U={},busy=false,msg='',confirmar=false;
    async function carregar(){
      const {data,error}=await sb().from('vist_loc').select('*').eq('user_id',user.id).order('criado_em',{ascending:false});
      if(error)throw error;lista=data||[];aberta=lista.find(v=>v.status==='rascunho'||v.status==='enviada')||null;
      const paths=[];lista.slice(0,6).forEach(v=>Object.values(v.fotos||{}).forEach(p=>paths.push(p)));
      U=await urls(paths).catch(()=>({}));
    }
    function tela(){
      const pr=(info.nome||'').split(' ')[0];
      let h=`<div class="wrap"><div class="top"><div class="lg">JM</div><div><h1>Olá, ${e(pr.charAt(0)+pr.slice(1).toLowerCase())}</h1><div class="sub">Veículo ${e(info.placa)} · Registro de vistorias</div></div><button class="sair" data-l="sair">Sair</button></div>`;
      if(aberta&&aberta.status==='enviada'){
        h+=`<div class="card"><h2>Vistoria enviada ✅</h2><p>Enviada em ${dt(aberta.enviado_em)}. Agora é só aguardar a validação do locador. Você recebe uma mensagem no WhatsApp quando ela for validada.</p>${chip('enviada')}
          <div class="grid">${POS.map(([k,l])=>aberta.fotos[k]&&U[aberta.fotos[k]]?`<a href="${U[aberta.fotos[k]]}" target="_blank" title="${e(l)}"><img src="${U[aberta.fotos[k]]}" alt="${e(l)}"></a>`:'').join('')}</div></div>`;
      }else{
        const f=(aberta&&aberta.fotos)||{};const n=POS.filter(([k])=>f[k]).length;
        h+=`<div class="card"><h2>Nova vistoria</h2><p>Tire as 5 fotos do veículo. Todas são obrigatórias. Você pode trocar qualquer foto antes de enviar. <b>Depois de enviar, não dá mais para alterar.</b></p>
          ${POS.map(([k,l])=>`<div class="slot"><div class="th">${f[k]&&U[f[k]]?`<img src="${U[f[k]]}" alt="">`:'sem foto'}</div><div class="nm">${e(l)}<small>${f[k]?'Foto adicionada ✔':'Obrigatória'}</small></div>
            <label class="bt">${f[k]?'Trocar':'Adicionar'}<input type="file" accept="image/*" capture="environment" data-l="foto" data-k="${k}" hidden ${busy?'disabled':''}></label></div>`).join('')}
          <button class="bt ok big" data-l="enviar" ${n<5||busy?'disabled':''}>${n<5?`Enviar vistoria (${n} de 5 fotos)`:'Enviar vistoria'}</button>
          <div class="conf" style="${confirmar?'display:block':''}"><p>Confirma o envio? Depois de enviar, as fotos não podem mais ser trocadas.</p><div style="display:flex;gap:8px"><button class="bt" data-l="nao">Voltar</button><button class="bt ok" data-l="sim">Sim, enviar</button></div></div>
          <div class="msg">${e(msg)}</div></div>`;
      }
      const ant=lista.filter(v=>v!==aberta);
      h+=`<div class="card"><h2>Histórico</h2>${ant.length?ant.map(v=>`<div class="hist"><div>${dt(v.enviado_em||v.criado_em)}${v.status==='recusada'?'<div class="sub">Fale com o locador. Você pode fazer uma nova vistoria acima.</div>':''}</div>${chip(v.status)}</div>`).join(''):'<p style="margin:0">Nenhuma vistoria anterior.</p>'}</div></div>`;
      root.innerHTML=h;
    }
    async function garantirRascunho(){
      if(aberta)return aberta;
      const {data,error}=await sb().from('vist_loc').insert({user_id:user.id,contrato_id:info.contrato_id,placa:info.placa,nome:info.nome}).select().single();
      if(error)throw error;aberta=data;lista.unshift(data);return data;
    }
    root.addEventListener('change',async ev=>{
      const inp=ev.target.closest('[data-l="foto"]');if(!inp||!inp.files[0])return;
      busy=true;msg='Enviando foto…';tela();
      try{
        const v=await garantirRascunho();const k=inp.dataset.k;
        const blob=await comprimir(inp.files[0]);
        const path=`${user.id}/${v.id}/${k}-${Date.now()}.jpg`;
        const up=await sb().storage.from(BK).upload(path,blob,{contentType:'image/jpeg'});if(up.error)throw up.error;
        const velho=(v.fotos||{})[k];const fotos={...(v.fotos||{}),[k]:path};
        const {data,error}=await sb().from('vist_loc').update({fotos}).eq('id',v.id).select().single();if(error)throw error;
        if(velho)sb().storage.from(BK).remove([velho]).catch(()=>{});
        Object.assign(aberta,data);const u=await urls([path]).catch(()=>({}));Object.assign(U,u);msg='';
      }catch(er){msg='Não consegui enviar a foto: '+(er.message||er)+'. Tente de novo.'}
      busy=false;tela();
    });
    root.addEventListener('click',async ev=>{
      const b=ev.target.closest('[data-l]');if(!b)return;const a=b.dataset.l;
      if(a==='sair'){await sb().auth.signOut();location.reload()}
      if(a==='enviar'){confirmar=true;tela()}
      if(a==='nao'){confirmar=false;tela()}
      if(a==='sim'){confirmar=false;busy=true;msg='Enviando vistoria…';tela();
        try{const {error}=await sb().from('vist_loc').update({status:'enviada'}).eq('id',aberta.id);if(error)throw error;msg='';await carregar()}
        catch(er){msg='Não consegui enviar: '+(er.message||er)}
        busy=false;tela()}
    });
    root.innerHTML='<div class="wrap"><p>Carregando…</p></div>';
    try{await carregar()}catch(er){msg='Erro ao carregar: '+(er.message||er)}
    tela();
  }

  // =========================== ABA DO FILIPE ===========================
  const A={vist:[],loc:[],U:{},carregado:false,carregando:false,erro:''};
  async function carregarAdmin(){
    if(A.carregando)return;A.carregando=true;
    try{
      const [v,l]=await Promise.all([sb().from('vist_loc').select('*').neq('status','rascunho').order('enviado_em',{ascending:false}).limit(200),sb().from('locatarios').select('*')]);
      if(v.error)throw v.error;if(l.error)throw l.error;
      A.vist=v.data||[];A.loc=l.data||[];
      const paths=[];A.vist.slice(0,40).forEach(x=>Object.values(x.fotos||{}).forEach(p=>paths.push(p)));
      A.U=await urls(paths).catch(()=>({}));A.erro='';
    }catch(er){A.erro=String(er.message||er)}
    A.carregado=true;A.carregando=false;
    try{if(typeof tab!=='undefined'&&tab==='regvist')render();else renderTabs()}catch(_){}
  }
  setInterval(()=>{try{if(typeof tab!=='undefined'&&tab==='regvist')carregarAdmin()}catch(_){}},60000);
  const fotosHtml=x=>`<div class="rvgrid">${POS.map(([k,l])=>{const u=A.U[(x.fotos||{})[k]];return u?`<a href="${u}" target="_blank"><img src="${u}" alt=""><span>${e(l)}</span></a>`:`<a><span>${e(l)} — sem foto</span></a>`}).join('')}</div>`;
  function html(){
    if(!A.carregado){carregarAdmin();return `<div class="ph"><div><h1>Registro de vistorias</h1></div></div><div class="empty">Carregando…</div>`}
    const pend=A.vist.filter(x=>x.status==='enviada');const hist=A.vist.filter(x=>x.status!=='enviada');
    const contratos=((typeof S!=='undefined'&&S.contratos)||[]).filter(c=>c.status!=='Encerrado').sort((a,b)=>String(a.locatario).localeCompare(String(b.locatario)));
    const locDe=c=>A.loc.find(l=>l.contrato_id===c._id);
    return `<div class="ph"><div><h1>Registro de vistorias</h1><div class="sub">Vistorias com fotos enviadas pelos locatários pelo celular. Valide para dar a vistoria como feita.</div></div><div class="acts"><button class="btn sec" data-rv="atualizar">Atualizar</button></div></div>
    ${A.erro?`<div class="info">Erro ao carregar: ${e(A.erro)}</div>`:''}
    <div class="sect">Aguardando validação (${pend.length})</div>
    ${pend.length?pend.map(x=>`<div class="rvcard"><div class="rvhd"><div><b>${e(x.nome||'')}</b> · ${e(x.placa)}<div class="meta">Enviada em ${dt(x.enviado_em)}</div></div>${chip(x.status)}</div>${fotosHtml(x)}
      <div class="rvacts"><button class="btn" data-rv="validar" data-id="${x.id}">Validar vistoria</button><button class="btn sec" data-rv="recusar" data-id="${x.id}">Não validar</button></div></div>`).join(''):'<div class="panel"><div class="empty">Nenhuma vistoria aguardando.</div></div>'}
    <div class="sect">Acesso dos locatários</div>
    <div class="info">O locatário entra no site com o <b>CPF</b> e a senha. Ao gerar o acesso, a mensagem com CPF e senha é enviada para o WhatsApp dele pela fila automática.</div>
    <div class="panel"><table class="tbl rt"><thead><tr><th>Locatário</th><th>Veículo</th><th>CPF</th><th>Acesso</th><th></th></tr></thead><tbody>
    ${contratos.map(c=>{const l=locDe(c);return `<tr><td class="first"><b>${e(c.locatario)}</b><span class="meta">${e(c.telefone||'sem telefone')}</span></td><td data-l="Veículo">${e(c.placa)}</td><td data-l="CPF">${e(c.cpf||'—')}</td><td data-l="Acesso">${l?chip('validada').replace('Validada pelo locador','Liberado'):'<span class="meta">Sem acesso</span>'}</td><td class="acts-c"><button class="btn sec" data-rv="acesso" data-id="${e(c._id)}">${l?'Nova senha':'Gerar acesso'}</button></td></tr>`}).join('')}
    </tbody></table></div>
    <div class="sect">Histórico</div>
    ${hist.length?hist.slice(0,30).map(x=>`<details class="rvcard"><summary class="rvhd" style="cursor:pointer"><div><b>${e(x.nome||'')}</b> · ${e(x.placa)}<div class="meta">Enviada ${dt(x.enviado_em)} · decidida ${dt(x.decidido_em)}</div></div>${chip(x.status)}</summary>${fotosHtml(x)}</details>`).join(''):'<div class="panel"><div class="empty">Ainda não há vistorias decididas.</div></div>'}`;
  }
  function modal(h){let m=document.getElementById('rvModal');if(!m){m=document.createElement('div');m.id='rvModal';document.body.appendChild(m);m.addEventListener('click',ev=>{if(ev.target===m||ev.target.closest('[data-x]'))m.style.display='none'})}m.innerHTML=`<div class="bx">${h}</div>`;m.style.display='flex';return m}
  document.addEventListener('click',async ev=>{
    const b=ev.target.closest('[data-rv]');if(!b)return;const a=b.dataset.rv,id=b.dataset.id;
    if(a==='atualizar'){A.carregado=false;render();return}
    if(a==='validar'||a==='recusar'){
      const x=A.vist.find(v=>v.id===id);if(!x)return;
      const m=modal(`<h3 style="margin:0 0 8px">${a==='validar'?'Validar vistoria?':'Marcar como não validada?'}</h3><p style="color:#93A39A;font-size:14px">${e(x.nome)} · ${e(x.placa)}<br>${a==='validar'?'O locatário recebe no WhatsApp: "Vistoria do veículo validada com sucesso pelo Locador."':'Nenhuma mensagem automática é enviada. Fale direto com o locatário; ele poderá fazer uma nova vistoria.'}</p><div class="row"><button data-x>Cancelar</button><button class="ok" data-go>Confirmar</button></div>`);
      m.querySelector('[data-go]').onclick=async()=>{m.querySelector('[data-go]').textContent='Salvando…';
        const {error}=await sb().from('vist_loc').update({status:a==='validar'?'validada':'recusada'}).eq('id',id);
        if(error){m.querySelector('.bx').insertAdjacentHTML('beforeend',`<p style="color:#F05252">Erro: ${e(error.message)}</p>`);return}
        m.style.display='none';A.carregado=false;render();};
      return;
    }
    if(a==='acesso'){
      const c=((typeof S!=='undefined'&&S.contratos)||[]).find(k=>k._id===id);if(!c)return;
      const cpf=String(c.cpf||'').replace(/\D/g,'');
      if(cpf.length!==11){modal(`<p>O contrato de ${e(c.locatario)} está sem CPF válido. Corrija o CPF no contrato e tente de novo.</p><div class="row"><button data-x>Fechar</button></div>`);return}
      const senha=String(Math.floor(100000+Math.random()*900000));
      const m=modal(`<h3 style="margin:0 0 8px">Gerar acesso</h3><p style="color:#93A39A;font-size:14px">${e(c.locatario)} · ${e(c.placa)}<br>Uma senha nova será criada${c.telefone?' e enviada no WhatsApp dele':''}. Se ele já tinha acesso, a senha antiga deixa de valer.</p><div class="row"><button data-x>Cancelar</button><button class="ok" data-go>Gerar</button></div>`);
      m.querySelector('[data-go]').onclick=async()=>{m.querySelector('[data-go]').textContent='Gerando…';
        const {error}=await sb().rpc('criar_acesso_locatario',{p_cpf:cpf,p_senha:senha,p_contrato:c._id,p_placa:c.placa,p_nome:c.locatario,p_tel:c.telefone||'',p_site:SITE});
        if(error){m.querySelector('.bx').insertAdjacentHTML('beforeend',`<p style="color:#F05252">Erro: ${e(error.message)}</p>`);return}
        const txt=`Site: ${SITE}\nCPF: ${cpf}\nSenha: ${senha}`;
        modal(`<h3 style="margin:0 0 8px">Acesso criado ✅</h3><p style="color:#93A39A;font-size:14px">${c.telefone?'A mensagem vai para o WhatsApp dele em alguns minutos. ':''}Se quiser, copie e mande você mesmo:</p><pre>${e(txt)}</pre><div class="row"><button data-copy>Copiar</button><button class="ok" data-x>Fechar</button></div>`).querySelector('[data-copy]').onclick=ev2=>{navigator.clipboard&&navigator.clipboard.writeText(txt);ev2.target.textContent='Copiado'};
        A.carregado=false;render();};
    }
  });

  window.JMVist={locatario};
  window.JMRegVist={html,carregar:carregarAdmin,pend:()=>A.vist.filter(x=>x.status==='enviada').length};
})();

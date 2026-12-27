// JM Frota e Locações — ligação do painel com o Supabase (login, dados, fotos e downloads)
(function(){
  const SUPA_URL='https://acrtagftseeppiuvbqsb.supabase.co';
  const SUPA_KEY='sb_publishable_fL0-2HSHM_Y6DcCyzdqFYQ_lkLSJU2X';
  const BUCKET='midias';
  const sb=window.supabase.createClient(SUPA_URL,SUPA_KEY,{auth:{persistSession:true,autoRefreshToken:true}});
  window.JMSB=sb;
  window.BLOB=SUPA_URL+'/storage/v1/object/public/'+BUCKET+'/';

  // ---------- tela de login ----------
  const css=`#jmLogin{position:fixed;inset:0;z-index:9999;background:#0A0C0B;display:flex;align-items:center;justify-content:center;font-family:Manrope,system-ui,sans-serif;color:#F2F5F3;padding:20px}
  #jmLogin .bx{width:100%;max-width:360px;background:#121614;border:1px solid #26302B;border-radius:16px;padding:28px}
  #jmLogin h1{font-size:20px;margin:0 0 4px} #jmLogin p{color:#93A39A;font-size:13px;margin:0 0 20px}
  #jmLogin label{display:block;font-size:12px;color:#93A39A;font-weight:600;margin:12px 0 5px}
  #jmLogin input{width:100%;box-sizing:border-box;background:#0A0C0B;border:1px solid #26302B;border-radius:9px;padding:11px 12px;color:#F2F5F3;font:inherit;outline:none}
  #jmLogin input:focus{border-color:#22C55E}
  #jmLogin button{width:100%;margin-top:18px;background:#22C55E;color:#06120B;border:0;border-radius:9px;padding:12px;font-weight:800;font:inherit;font-weight:800;cursor:pointer}
  #jmLogin .er{color:#F05252;font-size:13px;margin-top:10px;min-height:18px}
  #jmLogin .lg{width:52px;height:52px;border-radius:12px;background:#22C55E;color:#06120B;display:grid;place-items:center;font-weight:800;font-size:18px;margin-bottom:14px}
  #jmImp{position:fixed;inset:0;z-index:9998;background:rgba(0,0,0,.75);display:none;align-items:center;justify-content:center;font-family:Manrope,system-ui,sans-serif;color:#F2F5F3;padding:20px}
  #jmImp .bx{width:100%;max-width:440px;background:#121614;border:1px solid #26302B;border-radius:16px;padding:24px}
  #jmImp h2{font-size:18px;margin:0 0 6px} #jmImp p{color:#93A39A;font-size:13.5px;margin:0 0 14px}
  #jmImp .row{display:flex;gap:8px;justify-content:flex-end;margin-top:16px}
  #jmImp button{border:0;border-radius:9px;padding:10px 14px;font:inherit;font-weight:700;cursor:pointer}
  #jmImp .ok{background:#22C55E;color:#06120B} #jmImp .no{background:#1A201D;color:#F2F5F3;border:1px solid #26302B}`;
  const st=document.createElement('style');st.textContent=css;document.head.appendChild(st);

  function telaLogin(){
    return new Promise(res=>{
      const d=document.createElement('div');d.id='jmLogin';
      d.innerHTML=`<form class="bx" autocomplete="on"><div class="lg">JM</div><h1>JM Frota e Locações</h1><p>Entre com seu CPF (locatário) ou e-mail.</p>
        <label>CPF ou e-mail</label><input type="text" name="email" required autocomplete="username" inputmode="text">
        <label>Senha</label><input type="password" name="senha" required autocomplete="current-password">
        <button type="submit">Entrar</button><div class="er"></div></form>`;
      document.body.appendChild(d);
      const f=d.querySelector('form'),er=d.querySelector('.er');
      f.onsubmit=async e=>{e.preventDefault();er.textContent='Entrando…';
        let u=f.email.value.trim();const dg=u.replace(/\D/g,'');if(!u.includes('@')&&dg.length===11)u=dg+'@locatario.jmfrota.app';
        const {error}=await sb.auth.signInWithPassword({email:u,password:f.senha.value});
        if(error){er.textContent='CPF/e-mail ou senha incorretos.';return}
        d.remove();res();};
    });
  }
  const pronto=(async()=>{
    if(document.readyState==='loading')await new Promise(r=>document.addEventListener('DOMContentLoaded',r));
    const {data}=await sb.auth.getSession();
    if(!data.session)await telaLogin();
    // quem entrou: Filipe/Camila (admin) ou locatário
    let papel=null;try{const r=await sb.rpc('meu_papel');papel=r.data}catch(_){}
    if(papel&&papel.papel==='locatario'){window.JMVist.locatario(papel);await new Promise(()=>{});}
    if(!papel){document.body.innerHTML='<div style="min-height:100vh;background:#0A0C0B;color:#F2F5F3;font-family:Manrope,system-ui,sans-serif;display:grid;place-items:center;padding:20px;text-align:center"><div><h2>Acesso não liberado</h2><p style="color:#93A39A">Fale com o locador.</p><button id="jmS2" style="margin-top:12px;background:#22C55E;border:0;border-radius:9px;padding:10px 16px;font-weight:800;cursor:pointer">Sair</button></div></div>';document.getElementById('jmS2').onclick=async()=>{await sb.auth.signOut();location.reload()};await new Promise(()=>{});}
    botoesExtras();
    setTimeout(()=>{try{window.JMRegVist&&JMRegVist.carregar()}catch(_){}},1500);
    return true;
  })();

  // ---------- banco de documentos (mesma forma que o painel já usa) ----------
  const ouvintes={};               // col -> Set de callbacks
  const cache={};                  // col -> array de linhas
  async function carregar(col){
    const {data,error}=await sb.from('docs').select('id,data').eq('col',col);
    if(error)throw error;
    cache[col]=data||[];
    const snap=snapCol(cache[col]);
    (ouvintes[col]||new Set()).forEach(fn=>{try{fn(snap)}catch(e){console.log(e)}});
    return cache[col];
  }
  function snapDoc(id,d){return {id,exists:!!d,data:()=>d||undefined,metadata:{fromCache:false,hasPendingWrites:false}}}
  function snapCol(rows){const docs=rows.map(r=>snapDoc(r.id,r.data));return {docs,size:docs.length,empty:!docs.length,docChanges:()=>[],metadata:{fromCache:false,hasPendingWrites:false}}}
  const canais={};
  function assinar(col){
    if(canais[col])return;
    canais[col]=sb.channel('docs-'+col).on('postgres_changes',{event:'*',schema:'public',table:'docs',filter:'col=eq.'+col},()=>carregar(col).catch(()=>{})).subscribe();
  }
  window.addEventListener('focus',()=>Object.keys(ouvintes).forEach(c=>carregar(c).catch(()=>{})));
  setInterval(()=>Object.keys(ouvintes).forEach(c=>carregar(c).catch(()=>{})),120000);
  const novoId=()=>(crypto.randomUUID?crypto.randomUUID():String(Date.now())+Math.random()).replace(/-/g,'').slice(0,20);
  function docRef(col,id){
    const ref={id,path:col+'/'+id,
      async get(){const {data,error}=await sb.from('docs').select('data').eq('col',col).eq('id',id).maybeSingle();if(error)throw error;return snapDoc(id,data&&data.data)},
      async set(obj){const {error}=await sb.from('docs').upsert({col,id,data:obj,updated_at:new Date().toISOString()});if(error)throw error;carregar(col).catch(()=>{})},
      async update(obj){const s=await ref.get();if(!s.exists)throw {code:'invalid_argument',message:'documento não existe'};const cur={...s.data()};
        for(const [k,v] of Object.entries(obj)){if(v&&typeof v==='object'&&v.__delete__===true)delete cur[k];else cur[k]=v}
        await ref.set(cur)},
      async delete(){const {error}=await sb.from('docs').delete().eq('col',col).eq('id',id);if(error)throw error;carregar(col).catch(()=>{})},
      onSnapshot(next,err){let vivo=true;const f=()=>ref.get().then(s=>vivo&&next(s)).catch(e=>err&&err(e));f();const fn=()=>f();(ouvintes[col]=ouvintes[col]||new Set()).add(fn);assinar(col);return()=>{vivo=false;ouvintes[col].delete(fn)}},
      collection(){throw new Error('subcoleções não usadas')}};
    return ref;
  }
  function colRef(col){
    const q={path:col,
      doc:(id)=>docRef(col,id||novoId()),
      async add(obj){const r=docRef(col,novoId());await r.set(obj);return r},
      async get(){return snapCol(await carregar(col))},
      onSnapshot(next,err){const fn=s=>next(s);(ouvintes[col]=ouvintes[col]||new Set()).add(fn);assinar(col);carregar(col).catch(e=>err&&err({code:'unavailable',message:String(e.message||e)}));return()=>ouvintes[col].delete(fn)},
      where(){return q},orderBy(){return q},limit(){return q}};
    return q;
  }
  const db={doc(path){const [c,i]=path.split('/');return docRef(c,i)},collection:colRef};

  // ---------- fotos (Supabase Storage) ----------
  const assets={
    async upload(blob){const ext=((blob.type||'').split('/')[1]||'bin').replace(/[^a-z0-9]/gi,'').slice(0,5);const id=novoId()+'.'+ext;
      const {error}=await sb.storage.from(BUCKET).upload(id,blob,{contentType:blob.type||'application/octet-stream',upsert:false});if(error)throw error;return {id,url:window.BLOB+id}},
    async delete(id){await sb.storage.from(BUCKET).remove([id])}
  };
  // ---------- downloads ----------
  const downloads={async save({filename,data}){const u=URL.createObjectURL(data);const a=document.createElement('a');a.href=u;a.download=filename||'arquivo';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),4000)}};

  // o painel chama claude.use('db'), ('assets'), ('downloads'), ('sample')
  window.claude={use:async(nome)=>{await pronto;if(nome==='db')return db;if(nome==='assets')return assets;if(nome==='downloads')return downloads;return null}};

  // ---------- importar backup e sair ----------
  async function importar(arquivo){
    const j=JSON.parse(await arquivo.text());const cols=j.cols||j;let n=0;
    for(const [col,arr] of Object.entries(cols)){
      const rows=(arr||[]).filter(Boolean).map(x=>{const o={...x};const id=String(o._id||novoId());delete o._id;return {col,id,data:o,updated_at:new Date().toISOString()}}).filter(r=>!(r.col==='config'&&!Object.keys(r.data).length));
      for(let i=0;i<rows.length;i+=200){const {error}=await sb.from('docs').upsert(rows.slice(i,i+200));if(error)throw error;n+=rows.slice(i,i+200).length}
    }
    return n;
  }
  function abrirImport(){
    let d=document.getElementById('jmImp');
    if(!d){d=document.createElement('div');d.id='jmImp';d.innerHTML=`<div class="bx"><h2>Importar backup</h2><p>Escolha o arquivo <b>jm-frota-backup-….json</b> baixado no painel antigo (botão "Exportar dados"). Os registros com o mesmo código são atualizados; nada é apagado.</p><input type="file" accept=".json,application/json"><p class="msg" style="margin-top:10px"></p><div class="row"><button class="no">Fechar</button><button class="ok">Importar</button></div></div>`;document.body.appendChild(d);
      d.querySelector('.no').onclick=()=>{d.style.display='none'};
      d.querySelector('.ok').onclick=async()=>{const f=d.querySelector('input').files[0],m=d.querySelector('.msg');if(!f){m.textContent='Escolha o arquivo primeiro.';return}m.textContent='Importando…';try{const n=await importar(f);m.textContent=n+' registros importados. Recarregando…';setTimeout(()=>location.reload(),1200)}catch(e){m.textContent='Erro: '+(e.message||e)}}}
    d.style.display='flex';
  }
  window.JMImportar=abrirImport;
  async function botoesExtras(){
    const box=document.querySelector('.side-foot .menu');
    if(box&&!document.getElementById('jmSair')){
      const b1=document.createElement('button');b1.innerHTML='<svg class="i"><use href="#i-gear"/></svg>Importar backup';b1.onclick=abrirImport;
      const b2=document.createElement('button');b2.id='jmSair';b2.innerHTML='<svg class="i"><use href="#i-gear"/></svg>Sair';b2.onclick=async()=>{await sb.auth.signOut();location.reload()};
      box.appendChild(b1);box.appendChild(b2);
    }
    // banco vazio: oferece a importação
    try{const {count}=await sb.from('docs').select('id',{count:'exact',head:true});if(!count)abrirImport()}catch(_){}
  }
})();

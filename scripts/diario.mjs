// JM Frota — rotina diária (GitHub Actions)
// 1) lê o rastreador TI5/Rastrosystem e atualiza km e posição no painel
// 2) calcula pagamentos do dia, atrasos, troca de óleo e revisão
// 3) manda o resumo no WhatsApp (CallMeBot)
const E = process.env;
const SUPA = E.SUPABASE_URL, KEY = E.SUPABASE_SERVICE_KEY;
const RASTRO = 'https://ti5rastreamento.rastrosystem.com.br/api/v3';
const PAINEL = E.PAINEL_URL || '';
const CORTE = '2026-12-17'; // nada antes disso é cobrado como atraso

const hoje = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date()); // AAAA-MM-DD
const agoraHM = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' }).format(new Date());
const pad = n => String(n).padStart(2, '0');
const iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const parse = s => { if (!s) return null; const [a, b, c] = String(s).slice(0, 10).split('-').map(Number); return new Date(a, b - 1, c); };
const TODAY = parse(hoje);
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const diff = s => { const d = parse(s); return d ? Math.round((d - TODAY) / 864e5) : null; };
const num = v => Number(String(v ?? '').replace(/\./g, '').replace(',', '.')) || 0;
const money = v => 'R$ ' + Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const br = s => { const d = parse(s); return d ? pad(d.getDate()) + '/' + pad(d.getMonth() + 1) : '—'; };
const primeiro = n => String(n || '').split(' ')[0].toLowerCase().replace(/^./, c => c.toUpperCase());

// ---------- Supabase (REST) ----------
const H = () => {
  const h = { apikey: KEY, 'Content-Type': 'application/json' };
  if (KEY && KEY.startsWith('eyJ')) h.Authorization = 'Bearer ' + KEY;
  return h;
};
async function lerCol(col) {
  const r = await fetch(`${SUPA}/rest/v1/docs?col=eq.${col}&select=id,data`, { headers: H() });
  if (!r.ok) throw new Error(`Supabase ${col}: ${r.status} ${await r.text()}`);
  return (await r.json()).map(x => ({ ...x.data, _id: x.id }));
}
async function gravar(col, id, data) {
  const r = await fetch(`${SUPA}/rest/v1/docs`, {
    method: 'POST', headers: { ...H(), Prefer: 'resolution=merge-duplicates' },
    body: JSON.stringify({ col, id, data, updated_at: new Date().toISOString() })
  });
  if (!r.ok) throw new Error(`Gravar ${col}/${id}: ${r.status} ${await r.text()}`);
}
const semId = o => { const x = { ...o }; delete x._id; return x; };

// ---------- regras de pagamento (iguais às do painel) ----------
const mensal = c => c.periodicidade === 'mensal';
const diaV = c => Number(c.diaVenc) || (parse(c.primeiroVenc) || parse(c.inicio) || TODAY).getDate();
function vencBase(c, pular) {
  const ini = parse(c.inicio); if (!ini) return [];
  const fim = parse(c.termino) || addDays(ini, 3650);
  const lim = new Date(Math.min(fim, addDays(TODAY, 6)));
  const out = pular ? [] : [c.inicio];
  if (mensal(c)) {
    const dv = diaV(c); const b = parse(c.primeiroVenc) || new Date(ini.getFullYear(), ini.getMonth() + 1, 1);
    for (let k = 0; k < 600; k++) { const m = new Date(b.getFullYear(), b.getMonth() + k, 1); const last = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate(); m.setDate(Math.min(dv, last)); if (m > lim) break; if (m > ini || (pular && +m === +ini)) out.push(iso(m)); }
    return out;
  }
  let d = parse(c.primeiroVenc);
  if (!d) { d = addDays(ini, 1); const dia = Number(c.diaPgto ?? 3); while (d.getDay() !== dia) d = addDays(d, 1); }
  while (d <= lim) { if (d > ini || (pular && +d === +ini)) out.push(iso(d)); d = addDays(d, 7); }
  return out;
}
const fasesDe = c => (c.fasesAnt || []).slice().sort((a, b) => a.ate.localeCompare(b.ate));
function faseDe(c, d) { for (const f of fasesDe(c)) if (d < f.ate) return { ...c, ...f }; return c; }
function vencimentos(c) {
  const F = fasesDe(c); if (!F.length) return vencBase(c, false);
  let out = [], start = c.inicio, first = true;
  for (const f of F) { out = out.concat(vencBase({ ...c, ...f, inicio: start }, !first).filter(d => d >= start && d < f.ate)); start = f.ate; first = false; }
  return out.concat(vencBase({ ...c, inicio: start }, true).filter(d => d >= start));
}

// ---------- manutenção (iguais às do painel) ----------
const IV = v => ({ oleo: v.tipo === 'Carro' ? 0 : Number(v.intervaloKm) || 1000, lim: Number(v.toleranciaKm) || 2000, rev: Number(v.revisaoIntervaloKm) || (v.tipo === 'Carro' ? 8000 : 6000) });

async function main() {
  const log = [];
  const [veiculos, contratos, cfgDocs] = await Promise.all([lerCol('veiculos'), lerCol('contratos'), lerCol('config')]);
  const cfg = { multaPct: 2, jurosMesPct: 1, ...(cfgDocs.find(d => d._id === 'geral') || {}) };
  const ativos = contratos.filter(c => c.status !== 'Encerrado');
  const contratoAtivo = p => ativos.find(c => c.placa === p);

  // ---------- 1) rastreador ----------
  let rast = [], erroRast = '';
  try {
    const t = await fetch(`${RASTRO}/auth/token/`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ grant_type: 'password', username: E.RASTRO_USER, password: E.RASTRO_PASS }) });
    if (!t.ok) throw new Error('login no rastreador recusado (' + t.status + ')');
    const tok = (await t.json()).access_token;
    const r = await fetch(`${RASTRO}/veiculos/?limit=200`, { headers: { Authorization: 'Bearer ' + tok } });
    if (!r.ok) throw new Error('lista de veículos do rastreador: ' + r.status);
    rast = await r.json();
  } catch (e) { erroRast = String(e.message || e); }

  const semSinal = [];
  for (const v of veiculos) {
    const rv = rast.find(x => String(x.placa || '').toUpperCase().replace(/[^A-Z0-9]/g, '') === v.placa);
    if (!rv) continue;
    const O = Number(rv.odometro), pos = rv.posicao || null;
    const n = { ...semId(v), rastOdo: O, rastOdoData: hoje, rastPos: pos ? { endereco: pos.endereco || '', data: pos.data || '', ignicao: !!pos.ignicao, velocidade: pos.velocidade ?? null } : null };
    let kmNovo = null;
    if (Number.isFinite(O) && O > 0) {
      // calibração: o km informado à mão (kmFech) vira a base; a partir dele somamos o que o rastreador rodou
      if (num(v.kmFech) && (!v.rastRefData || (v.kmFechData && v.kmFechData > v.rastRefData))) { n.rastRefOdo = O; n.rastRefKm = num(v.kmFech); n.rastRefData = hoje; }
      if (n.rastRefOdo != null) {
        let delta = O - Number(n.rastRefOdo); const dias = Math.max(1, Math.round((TODAY - parse(n.rastRefData)) / 864e5));
        if (delta > 3000 * dias) delta = delta / 1000; // alguns aparelhos contam em metros
        if (delta >= 0) {
          kmNovo = Math.round(Number(n.rastRefKm) + delta);
          if (kmNovo >= num(v.kmAtual)) { n.kmAtual = String(kmNovo); n.kmData = hoje; n.kmFonte = 'rastreador'; }
          if (dias >= 3) n.mediaKm = Math.round(delta / dias);
        }
      }
    }
    await gravar('veiculos', v.placa, n);
    Object.assign(v, n);
    const velho = !pos || !pos.data || (Date.now() - new Date(pos.data).getTime()) > 24 * 3600e3;
    if (velho) semSinal.push(v.placa);
    const c = contratoAtivo(v.placa);
    await gravar('rastreio', `auto_${v.placa}_${hoje}`, { placa: v.placa, contratoId: c ? c._id : '', data: hoje, hora: agoraHM, status: velho ? 'Sem sinal' : 'Online', km: kmNovo, local: pos && pos.endereco || '', acao: 'conferencia', origem: 'rastreador' });
  }

  // ---------- 2) demandas ----------
  const hojePg = [], atras = [], manut = [], semKm = [];
  for (const c of ativos) {
    const v = veiculos.find(x => x.placa === c.placa) || {};
    const p = c.pagos || {};
    for (const d of vencimentos(c)) {
      if (p[d] || d < CORTE) continue;
      const dd = diff(d);
      const f = faseDe(c, d); const base = (c.baseV || {})[d] != null ? Number(c.baseV[d]) : Number(f.semanal || 0);
      if (dd === 0) hojePg.push(`• ${primeiro(c.locatario)} (${c.placa}): ${money(base - Number(f.descPont || 0))}${f.descPont ? ` (cheio ${money(base)})` : ''}`);
      else if (dd < 0) { const val = base * (1 + Number(cfg.multaPct) / 100) + base * (Number(cfg.jurosMesPct) / 100 / 30) * (-dd); atras.push(`• ${primeiro(c.locatario)} (${c.placa}): venc. ${br(d)}, ${-dd} dia(s), ${money(val)}`); }
    }
    const km = num(v.kmAtual);
    if (!km || v.kmConferir) { semKm.push(c.placa); continue; }
    const i = IV(v);
    const ent = v.kmEntrada != null ? Number(v.kmEntrada) : num(c.kmInicial);
    const marco = n => km >= ent ? ent + Math.floor((km - ent) / n) * n : km;
    if (i.oleo) {
      const u = v.oleoKm != null ? Number(v.oleoKm) : marco(i.oleo); const r = km - u;
      if (r >= i.lim) manut.push(`• ${primeiro(c.locatario)} (${c.placa}): ÓLEO PASSOU DO LIMITE (${r} km desde a última troca)`);
      else if (r >= 1800) manut.push(`• ${primeiro(c.locatario)} (${c.placa}): óleo, último aviso (${r} km)`);
      else if (r >= 1500) manut.push(`• ${primeiro(c.locatario)} (${c.placa}): óleo, lembrete (${r} km)`);
      else if (r >= i.oleo) manut.push(`• ${primeiro(c.locatario)} (${c.placa}): trocar óleo (${r} km)`);
    }
    const ur = v.revKm != null ? Number(v.revKm) : marco(i.rev); const rr = km - ur;
    if (rr >= i.rev - 500) manut.push(`• ${primeiro(c.locatario)} (${c.placa}): revisão ${rr >= i.rev ? 'VENCIDA' : 'chegando'} (${rr} km desde a última)`);
  }

  // ---------- 3) mensagem ----------
  const L = [`*JM Frota — ${br(hoje)}*`];
  if (hojePg.length) L.push('', '*Pagamentos de hoje (avisar o locatário):*', ...hojePg, 'Quando receber, marque "Pagamento em dia" no painel.');
  if (atras.length) L.push('', '*Pagamentos atrasados (não marcados):*', ...atras);
  if (manut.length) L.push('', '*Manutenção:*', ...manut);
  if (semKm.length) L.push('', `*Km a calibrar (pedir foto do hodômetro):* ${semKm.join(', ')}`);
  if (semSinal.length) L.push('', `*Rastreador sem sinal há +24h:* ${semSinal.join(', ')}`);
  if (erroRast) L.push('', `⚠️ Rastreador não lido hoje: ${erroRast}`);
  if (L.length === 1) L.push('Nenhuma demanda hoje.');
  if (PAINEL) L.push('', PAINEL);
  const msg = L.join('\n');
  console.log(msg);

  const destinos = [[E.WHATS_PHONE, E.CALLMEBOT_KEY], [E.FILIPE_PHONE, E.FILIPE_CALLMEBOT_KEY]].filter(([f, k]) => f && k);
  if (!destinos.length) console.log('WhatsApp não configurado (CALLMEBOT_KEY / WHATS_PHONE).');
  for (const [fone, chave] of destinos) {
    const u = `https://api.callmebot.com/whatsapp.php?phone=${encodeURIComponent(fone)}&text=${encodeURIComponent(msg)}&apikey=${encodeURIComponent(chave)}`;
    try { const r = await fetch(u); console.log('WhatsApp', fone.slice(-4), r.status, (await r.text()).slice(0, 160)); } catch (e) { console.log('WhatsApp falhou', fone.slice(-4), String(e)); }
    await new Promise(r => setTimeout(r, 3000));
  }
}
main().catch(e => { console.error(e); process.exit(1); });

// JM Frota — envia as mensagens da fila (vistoria enviada, vistoria validada, acesso do locatário)
import { conectar } from './wa.mjs';
const E = process.env, SUPA = E.SUPABASE_URL, KEY = E.SUPABASE_SERVICE_KEY;
const H = () => { const h = { apikey: KEY, 'Content-Type': 'application/json' }; if (KEY && KEY.startsWith('eyJ')) h.Authorization = 'Bearer ' + KEY; return h; };
const r = await fetch(`${SUPA}/rest/v1/fila_whats?enviado_em=is.null&select=*&order=id.asc&limit=30`, { headers: H() });
if (!r.ok) { console.error('Fila:', r.status, await r.text()); process.exit(1); }
const fila = await r.json();
console.log(`Fila: ${fila.length} mensagem(ns).`);
if (!fila.length) process.exit(0);
const marcar = async (id, campos) => {
  const x = await fetch(`${SUPA}/rest/v1/fila_whats?id=eq.${id}`, { method: 'PATCH', headers: H(), body: JSON.stringify(campos) });
  if (!x.ok) console.log('Marcar', id, x.status, await x.text());
};
const wa = await conectar();
for (const m of fila) {
  const para = m.para === 'FILIPE' ? E.FILIPE_PHONE : m.para;
  if (!para) { await marcar(m.id, { enviado_em: new Date().toISOString(), erro: 'sem destino' }); continue; }
  const s = await wa.enviar(para, m.texto);
  console.log(`Mensagem ${m.id}:`, s.ok ? 'enviada' : s.erro);
  const campos = s.ok ? { enviado_em: new Date().toISOString(), erro: null } : { erro: String(s.erro).slice(0, 200) };
  if (s.ok && m.sensivel) campos.texto = '(mensagem de acesso enviada)';
  await marcar(m.id, campos);
  await new Promise(res => setTimeout(res, 5000 + Math.random() * 4000));
}
await wa.sair();
process.exit(0);

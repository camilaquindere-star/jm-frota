// JM Frota — WhatsApp sem custo (conecta como "aparelho conectado")
// A sessão fica guardada no Supabase (docs: col "wa", id "sessao"), então o login é feito uma vez só.
import makeWASocket, { initAuthCreds, BufferJSON, DisconnectReason, proto, Browsers } from '@whiskeysockets/baileys';
import pino from 'pino';

const E = process.env;
const SUPA = E.SUPABASE_URL, KEY = E.SUPABASE_SERVICE_KEY;
const H = () => {
  const h = { apikey: KEY, 'Content-Type': 'application/json' };
  if (KEY && KEY.startsWith('eyJ')) h.Authorization = 'Bearer ' + KEY;
  return h;
};
const espera = ms => new Promise(r => setTimeout(r, ms));
export const digitos = s => String(s || '').replace(/\D/g, '');
export const brasil = s => { let d = digitos(s); if (d.length === 10 || d.length === 11) d = '55' + d; return d; };

async function lerSessao() {
  const r = await fetch(`${SUPA}/rest/v1/docs?col=eq.wa&id=eq.sessao&select=data`, { headers: H() });
  if (!r.ok) throw new Error('Supabase sessão WhatsApp: ' + r.status + ' ' + await r.text());
  const j = await r.json();
  if (!j.length || !j[0].data || !j[0].data.json) return null;
  return JSON.parse(j[0].data.json, BufferJSON.reviver);
}
async function gravarSessao(estado) {
  const json = JSON.stringify(estado, BufferJSON.replacer);
  const r = await fetch(`${SUPA}/rest/v1/docs`, {
    method: 'POST', headers: { ...H(), Prefer: 'resolution=merge-duplicates' },
    body: JSON.stringify({ col: 'wa', id: 'sessao', data: { json, salvo: new Date().toISOString() }, updated_at: new Date().toISOString() })
  });
  if (!r.ok) throw new Error('Gravar sessão WhatsApp: ' + r.status + ' ' + await r.text());
}

async function estadoAuth() {
  const salvo = await lerSessao();
  const st = salvo || { creds: initAuthCreds(), keys: {} };
  st.keys = st.keys || {};
  let sujo = false;
  const state = {
    creds: st.creds,
    keys: {
      get: async (type, ids) => {
        const out = {};
        for (const id of ids) {
          let v = st.keys[type]?.[id];
          if (v && type === 'app-state-sync-key') v = proto.Message.AppStateSyncKeyData.fromObject(v);
          if (v !== undefined) out[id] = v;
        }
        return out;
      },
      set: async data => {
        for (const type in data) {
          st.keys[type] = st.keys[type] || {};
          for (const id in data[type]) {
            const v = data[type][id];
            if (v) st.keys[type][id] = v; else delete st.keys[type][id];
          }
        }
        sujo = true;
      }
    }
  };
  const salvar = async () => { st.creds = state.creds; await gravarSessao(st); sujo = false; };
  return { state, salvar, temSessao: !!(salvo && salvo.creds && salvo.creds.registered), marcar: () => { sujo = true; }, sujo: () => sujo };
}

// Conecta. Com "parear" = número do chip, gera o código de 8 letras (só no primeiro login).
export async function conectar({ parear = '', esperaMs = 90000 } = {}) {
  const auth = await estadoAuth();
  if (!parear && !auth.temSessao) throw new Error('WhatsApp ainda não conectado. Rode "Conectar WhatsApp" uma vez.');
  const logger = pino({ level: 'silent' });
  let pedido = false;
  const fim = Date.now() + esperaMs;
  for (let tentativa = 0; tentativa < 6 && Date.now() < fim; tentativa++) {
    const sock = makeWASocket({ auth: auth.state, logger, browser: Browsers.ubuntu('JM Frota'), markOnlineOnConnect: false, syncFullHistory: false, printQRInTerminal: false });
    sock.ev.on('creds.update', () => { auth.marcar(); });
    const r = await new Promise(resolve => {
      const t = setTimeout(() => resolve({ ok: false, motivo: 'tempo esgotado' }), Math.max(5000, fim - Date.now()));
      sock.ev.on('connection.update', async u => {
        if (u.qr && parear && !pedido && !auth.state.creds.registered) {
          pedido = true;
          try {
            const cod = await sock.requestPairingCode(brasil(parear));
            const c = String(cod).replace(/(.{4})(.{4})/, '$1-$2');
            console.log('\n==============================');
            console.log('CÓDIGO PARA DIGITAR NO CELULAR:  ' + c);
            console.log('==============================');
            console.log('WhatsApp do chip > Aparelhos conectados > Conectar aparelho > Conectar com número de telefone\n');
          } catch (e) { console.log('Erro ao pedir código:', e.message || e); }
        }
        if (u.connection === 'open') { clearTimeout(t); resolve({ ok: true }); }
        if (u.connection === 'close') {
          clearTimeout(t);
          const code = u.lastDisconnect?.error?.output?.statusCode;
          resolve({ ok: false, code, motivo: u.lastDisconnect?.error?.message || 'fechou' });
        }
      });
    });
    if (r.ok) {
      await auth.salvar();
      const enviar = async (numero, texto) => {
        const n = brasil(numero);
        let jid = n + '@s.whatsapp.net';
        try { const [x] = await sock.onWhatsApp(n); if (x && x.exists) jid = x.jid; else return { ok: false, erro: 'número sem WhatsApp' }; } catch {}
        try { await sock.sendMessage(jid, { text: texto }); return { ok: true }; } catch (e) { return { ok: false, erro: String(e.message || e) }; }
      };
      const sair = async () => { await espera(5000); if (auth.sujo()) await auth.salvar(); try { sock.end(undefined); } catch {} };
      return { enviar, sair };
    }
    if (auth.sujo()) await auth.salvar();
    try { sock.end(undefined); } catch {}
    if (r.code === DisconnectReason.loggedOut) throw new Error('O WhatsApp desconectou este aparelho. Rode "Conectar WhatsApp" de novo.');
    console.log('Reconectando WhatsApp (' + (r.code || '') + ' ' + r.motivo + ')');
    await espera(2000);
  }
  throw new Error('Não consegui conectar no WhatsApp a tempo.');
}

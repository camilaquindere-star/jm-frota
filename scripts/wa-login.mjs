// Conectar o WhatsApp do chip da frota (rodar uma vez só)
import { conectar } from './wa.mjs';
const numero = process.env.WA_NUMERO;
if (!numero) { console.error('Falta o segredo WA_NUMERO (número do chip que vai enviar as mensagens).'); process.exit(1); }
console.log('Gerando o código de conexão... você tem uns 3 minutos para digitar no celular.');
try {
  const wa = await conectar({ parear: numero, esperaMs: 240000 });
  console.log('\n✅ WhatsApp conectado e sessão salva. Pode fechar esta página.');
  const destino = process.env.FILIPE_PHONE || numero;
  if (destino) { const r = await wa.enviar(destino, '✅ JM Frota: WhatsApp conectado. Teste OK. A partir de amanhã o resumo da frota chega aqui todo dia às 07:40.'); console.log('Mensagem de teste:', r.ok ? 'enviada' : r.erro); }
  await wa.sair();
  process.exit(0);
} catch (e) { console.error('❌', e.message || e); process.exit(1); }

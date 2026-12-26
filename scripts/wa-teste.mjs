// Mensagem de teste/boas-vindas para o Filipe (pessoal e empresarial)
import { conectar } from './wa.mjs';
const E = process.env;
const texto = `Olá, Filipe! 👋 Aqui é o sistema da *JM Frota e Locações*.

✅ Teste: as mensagens automáticas estão funcionando.

*Como vai funcionar todo dia:*
• *07:40* — você recebe aqui o resumo: quem paga hoje, atrasos, troca de óleo e km das motos.
• Quem já pagou, marque *"Pagamento em dia"* no painel *até 12:00*.
• *12:00* — quem tem pagamento hoje e não estiver marcado recebe um lembrete do acerto semanal (enviado pelo WhatsApp empresarial).

*Painel:*
${E.PAINEL_URL}
Entre com o e-mail *filipeavlispereira@gmail.com* e a senha que a Camila te passar.`;
try {
  const wa = await conectar();
  for (const f of [E.FILIPE_PHONE, E.WA_NUMERO].filter(Boolean)) {
    const r = await wa.enviar(f, texto); console.log('Teste …' + String(f).slice(-4) + ':', r.ok ? 'enviado' : r.erro);
    await new Promise(r => setTimeout(r, 4000));
  }
  await wa.sair(); process.exit(0);
} catch (e) { console.error('❌', e.message || e); process.exit(1); }

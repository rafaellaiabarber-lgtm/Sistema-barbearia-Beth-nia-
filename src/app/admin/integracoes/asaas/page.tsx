import { headers } from "next/headers";
import Link from "next/link";
import { Settings } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/session";
import { gerarNovoTokenWebhookAsaas } from "@/lib/actions/asaas";
import { ConfigAsaasForm } from "./config-asaas-form";
import { TituloSecao } from "../../ui/section-heading";

export default async function IntegracaoAsaasPage() {
  const session = await requireSession(["ADMIN"]);

  const barbearia = await prisma.barbearia.findUnique({
    where: { id: session.barbeariaId },
    select: { slug: true, asaasAmbiente: true, asaasApiKey: true, asaasWebhookToken: true },
  });
  if (!barbearia) return null;

  const headersList = await headers();
  const host = headersList.get("host") ?? "localhost:3000";
  const protocolo = host.includes("localhost") ? "http" : "https";
  const webhookUrl = `${protocolo}://${host}/api/webhooks/asaas/${barbearia.slug}`;

  return (
    <div className="max-w-2xl">
      <TituloSecao
        icon={Settings}
        titulo="Integração com o Asaas"
        subtitulo='Você continua criando as cobranças normalmente direto no Asaas. Aqui o sistema só fica "escutando" os avisos de pagamento — quando um cliente paga ou atrasa, a assinatura dele é liberada/suspensa sozinha.'
        brilho
      />

      <ConfigAsaasForm
        ambienteAtual={barbearia.asaasAmbiente ?? "SANDBOX"}
        temChaveConfigurada={!!barbearia.asaasApiKey}
      />

      {barbearia.asaasWebhookToken && (
        <div className="cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-5 shadow-sm mt-6">
          <h2 className="font-semibold mb-3">Agora cadastre o webhook lá no Asaas</h2>
          <p className="text-neutral-500 dark:text-neutral-400 text-sm mb-4">
            No painel do Asaas, vá em <strong>Integrações → Webhooks</strong>, clique em criar/configurar um
            webhook e cole essas duas informações:
          </p>

          <label className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">
            URL do webhook (campo &quot;URL&quot;)
          </label>
          <code className="block w-full rounded-lg bg-neutral-100 dark:bg-white/5 px-3 py-2 text-sm mb-4 break-all">
            {webhookUrl}
          </code>

          <label className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">
            Token de acesso (campo &quot;Token de acesso&quot; / &quot;Access Token&quot;)
          </label>
          <code className="block w-full rounded-lg bg-neutral-100 dark:bg-white/5 px-3 py-2 text-sm mb-4 break-all">
            {barbearia.asaasWebhookToken}
          </code>

          <p className="text-neutral-500 dark:text-neutral-400 text-xs mb-4">
            Nos eventos pra enviar, marque pelo menos: <strong>Pagamento recebido</strong>,{" "}
            <strong>Pagamento confirmado</strong> e <strong>Pagamento vencido</strong>.
          </p>

          <form action={gerarNovoTokenWebhookAsaas}>
            <button className="text-sm text-neutral-500 dark:text-neutral-400 hover:text-red-600">
              Gerar um novo token (invalida o atual)
            </button>
          </form>
        </div>
      )}

      <div className="bg-amber-50 dark:bg-amber-950 border border-amber-200 dark:border-amber-900 rounded-xl p-5 mt-6">
        <h2 className="font-semibold mb-2">Último passo: vincular cada assinatura</h2>
        <p className="text-neutral-600 dark:text-neutral-300 text-sm">
          O Asaas avisa o pagamento de uma &quot;assinatura&quot; dele (um ID tipo <code>sub_xxxxx</code>), e o sistema
          precisa saber a qual cliente daqui isso corresponde. Na tela de <strong>Assinaturas</strong>, clique no
          nome do cliente pra abrir o histórico — lá tem um campo &quot;ID da assinatura no Asaas&quot; pra colar esse
          código (você encontra ele na tela da assinatura, lá no Asaas). Só depois de vinculado é que a
          liberação/suspensão automática passa a valer pra aquele cliente — sem isso, nada muda no fluxo de hoje.
        </p>
        <p className="text-neutral-600 dark:text-neutral-300 text-sm mt-3">
          Se forem muitos clientes, dá pra fazer isso de um jeito mais rápido:{" "}
          <Link href="/admin/integracoes/asaas/importar" className="text-orange-600 dark:text-[var(--dourado)] font-medium hover:underline">
            Importar assinaturas do Asaas
          </Link>{" "}
          busca lá no Asaas e tenta achar cada cliente pelo telefone — você só confirma.
        </p>
      </div>
    </div>
  );
}

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { competenciaAtual } from "@/lib/assinaturas";

// Eventos de pagamento que a gente realmente usa pra atualizar a situação financeira da
// assinatura. Qualquer outro evento (ex.: PAYMENT_DELETED, PAYMENT_REFUNDED) só fica registrado
// no log, sem mexer em nada — dá pra tratar mais pra frente se precisar.
const EVENTOS_TRATADOS: Record<string, "EM_DIA" | "ATRASADO"> = {
  PAYMENT_RECEIVED: "EM_DIA",
  PAYMENT_CONFIRMED: "EM_DIA",
  PAYMENT_OVERDUE: "ATRASADO",
};

type PayloadAsaas = {
  event?: string;
  payment?: {
    id?: string;
    subscription?: string;
    customer?: string;
    value?: number;
    dueDate?: string;
    paymentDate?: string;
  };
};

export async function processarEventoAsaasWebhook(barbeariaId: string, body: unknown) {
  const payload = body as PayloadAsaas;
  const evento = payload?.event ?? "DESCONHECIDO";
  const payment = payload?.payment;

  // Chave de dedup: o Asaas pode reenviar o mesmo aviso mais de uma vez.
  const asaasEventId = payment?.id ? `${payment.id}:${evento}` : `${evento}:${Date.now()}`;

  let logId: string;
  try {
    const log = await prisma.asaasWebhookEvento.create({
      data: { barbeariaId, asaasEventId, evento, payload: body as object },
    });
    logId = log.id;
  } catch {
    // Já tinha chegado esse mesmo evento antes — não processa de novo.
    return { status: "ja_recebido" as const };
  }

  const novaSituacaoFinanceira = EVENTOS_TRATADOS[evento];
  if (!novaSituacaoFinanceira || !payment?.subscription) {
    return { status: "ignorado" as const };
  }

  const assinatura = await prisma.assinatura.findFirst({
    where: { barbeariaId, asaasSubscriptionId: payment.subscription },
  });
  if (!assinatura) {
    await prisma.asaasWebhookEvento.update({
      where: { id: logId },
      data: { processadoComErro: "Nenhuma assinatura vinculada a esse asaasSubscriptionId ainda." },
    });
    return { status: "sem_vinculo" as const };
  }

  const situacaoAnterior = assinatura.situacaoAcesso;
  const novaSituacaoAcesso = assinatura.acessoControladoManualmente
    ? assinatura.situacaoAcesso
    : novaSituacaoFinanceira === "ATRASADO"
      ? "SUSPENSO"
      : "LIBERADO";

  await prisma.assinatura.update({
    where: { id: assinatura.id },
    data: { situacaoFinanceira: novaSituacaoFinanceira, situacaoAcesso: novaSituacaoAcesso },
  });

  if (situacaoAnterior !== novaSituacaoAcesso) {
    await prisma.historicoAcessoAssinatura.create({
      data: {
        barbeariaId,
        assinaturaId: assinatura.id,
        situacaoAnterior,
        situacaoNova: novaSituacaoAcesso,
        origem: "AUTOMATICO",
        motivo: `Webhook Asaas: ${evento}`,
      },
    });
  }

  if (novaSituacaoFinanceira === "EM_DIA" && payment.id) {
    const competencia = payment.dueDate ? payment.dueDate.slice(0, 7) : competenciaAtual();
    await prisma.pagamentoAssinatura.upsert({
      where: { assinaturaId_competencia: { assinaturaId: assinatura.id, competencia } },
      update: { asaasPaymentId: String(payment.id), pagoEm: payment.paymentDate ? new Date(payment.paymentDate) : new Date() },
      create: {
        barbeariaId,
        assinaturaId: assinatura.id,
        competencia,
        valorCentavos: Math.round((payment.value ?? 0) * 100),
        asaasPaymentId: String(payment.id),
        pagoEm: payment.paymentDate ? new Date(payment.paymentDate) : new Date(),
      },
    });
  }

  revalidatePath("/admin/assinaturas");
  revalidatePath("/admin/assinaturas/inadimplentes");
  revalidatePath("/admin/assinaturas/canceladas");

  return { status: "ok" as const };
}

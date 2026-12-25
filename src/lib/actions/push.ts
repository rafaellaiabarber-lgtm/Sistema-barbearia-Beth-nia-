"use server";

import { setVapidDetails, sendNotification } from "web-push";
import { prisma } from "@/lib/prisma";
import { nomeServicosAgendados } from "@/lib/agenda";

export type InscricaoPush = {
  endpoint: string;
  keys: { p256dh: string; auth: string };
};

/**
 * Manda uma notificação push confirmando o agendamento, pro navegador que acabou de se
 * inscrever na tela de confirmação. Não guarda a inscrição em lugar nenhum — é um envio único,
 * na hora, não um cadastro pra lembretes futuros. O texto vem sempre do banco (não do que o
 * cliente mandou no formulário), pra não dar pra forjar o conteúdo da notificação.
 */
export async function enviarConfirmacaoAgendamentoPush(
  atendimentoId: string,
  inscricao: InscricaoPush
): Promise<{ sucesso: boolean }> {
  if (!process.env.VAPID_PUBLIC_KEY || !process.env.VAPID_PRIVATE_KEY) return { sucesso: false };

  const atendimento = await prisma.atendimento.findUnique({
    where: { id: atendimentoId },
    include: { barbearia: true, barbeiro: true, servicoAgendado: true },
  });
  if (!atendimento || !atendimento.horarioAgendado) return { sucesso: false };

  const horarioFormatado = atendimento.horarioAgendado.toLocaleString("pt-BR", {
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
  const servicosDoAtendimento =
    atendimento.servicosAgendadosIds.length > 0
      ? await prisma.servico.findMany({ where: { id: { in: atendimento.servicosAgendadosIds } }, select: { id: true, nome: true } })
      : [];
  const servicoNome = nomeServicosAgendados(
    atendimento.servicosAgendadosIds,
    new Map(servicosDoAtendimento.map((s) => [s.id, s.nome])),
    atendimento.servicoAgendado?.nome
  );
  const barbeiroNome = atendimento.barbeiro?.nome ?? "";

  setVapidDetails("mailto:contato@barbeariabethania.com.br", process.env.VAPID_PUBLIC_KEY, process.env.VAPID_PRIVATE_KEY);

  try {
    await sendNotification(
      inscricao,
      JSON.stringify({
        title: `Agendamento confirmado — ${atendimento.barbearia.nome}`,
        body: `${servicoNome}${barbeiroNome ? ` com ${barbeiroNome}` : ""} — ${horarioFormatado}`,
      })
    );
    return { sucesso: true };
  } catch {
    return { sucesso: false };
  }
}

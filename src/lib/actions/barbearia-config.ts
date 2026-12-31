"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/session";

export type ModoOperacaoState = { erro?: string; sucesso?: boolean };

export async function atualizarModoOperacao(
  _prevState: ModoOperacaoState,
  formData: FormData
): Promise<ModoOperacaoState> {
  const session = await requireSession(["ADMIN"]);
  const modo = String(formData.get("modoOperacao") ?? "");

  if (modo !== "ORDEM_CHEGADA" && modo !== "AGENDAMENTO") {
    return { erro: "Opção inválida." };
  }

  await prisma.barbearia.update({
    where: { id: session.barbeariaId },
    data: { modoOperacao: modo },
  });

  revalidatePath("/admin/agenda-configuracoes");
  return { sucesso: true };
}

export type EnderecoBarbeariaState = { erro?: string; sucesso?: boolean };

export async function atualizarEnderecoBarbearia(
  _prevState: EnderecoBarbeariaState,
  formData: FormData
): Promise<EnderecoBarbeariaState> {
  const session = await requireSession(["ADMIN"]);
  const endereco = String(formData.get("endereco") ?? "").trim();

  await prisma.barbearia.update({
    where: { id: session.barbeariaId },
    data: { endereco: endereco || null },
  });

  revalidatePath("/admin/agenda-configuracoes");
  return { sucesso: true };
}

export type ToleranciaPenalidadeState = { erro?: string; sucesso?: boolean };

export async function atualizarToleranciaPenalidade(
  _prevState: ToleranciaPenalidadeState,
  formData: FormData
): Promise<ToleranciaPenalidadeState> {
  const session = await requireSession(["ADMIN"]);

  const toleranciaRaw = String(formData.get("toleranciaCancelamentoMinutos") ?? "");
  const penalidadeRaw = String(formData.get("duracaoPenalidadeHoras") ?? "");
  const toleranciaCancelamentoMinutos = toleranciaRaw ? Number(toleranciaRaw) : null;
  const duracaoPenalidadeHoras = penalidadeRaw ? Number(penalidadeRaw) : null;

  await prisma.barbearia.update({
    where: { id: session.barbeariaId },
    data: { toleranciaCancelamentoMinutos, duracaoPenalidadeHoras },
  });

  revalidatePath("/admin/agenda-configuracoes");
  return { sucesso: true };
}

export type LimiteDiasAgendamentoState = { erro?: string; sucesso?: boolean };

export async function atualizarLimiteDiasAgendamento(
  _prevState: LimiteDiasAgendamentoState,
  formData: FormData
): Promise<LimiteDiasAgendamentoState> {
  const session = await requireSession(["ADMIN"]);

  const limiteRaw = String(formData.get("limiteDiasAgendamento") ?? "").trim();
  const limiteDiasAgendamento = limiteRaw ? Math.round(Number(limiteRaw)) : null;
  if (limiteDiasAgendamento !== null && (!Number.isFinite(limiteDiasAgendamento) || limiteDiasAgendamento < 1)) {
    return { erro: "Informe um número de dias válido (1 ou mais)." };
  }

  await prisma.barbearia.update({
    where: { id: session.barbeariaId },
    data: { limiteDiasAgendamento },
  });

  revalidatePath("/admin/agenda-configuracoes");
  return { sucesso: true };
}

export type IntervaloMinimoAgendamentoState = { erro?: string; sucesso?: boolean };

export async function atualizarIntervaloMinimoAgendamento(
  _prevState: IntervaloMinimoAgendamentoState,
  formData: FormData
): Promise<IntervaloMinimoAgendamentoState> {
  const session = await requireSession(["ADMIN"]);

  const intervaloRaw = String(formData.get("intervaloMinimoAgendamentoDias") ?? "").trim();
  const intervaloMinimoAgendamentoDias = intervaloRaw ? Math.round(Number(intervaloRaw)) : null;
  if (
    intervaloMinimoAgendamentoDias !== null &&
    (!Number.isFinite(intervaloMinimoAgendamentoDias) || intervaloMinimoAgendamentoDias < 0)
  ) {
    return { erro: "Informe um número de dias válido (0 ou mais)." };
  }

  await prisma.barbearia.update({
    where: { id: session.barbeariaId },
    data: { intervaloMinimoAgendamentoDias },
  });

  revalidatePath("/admin/agenda-configuracoes");
  return { sucesso: true };
}

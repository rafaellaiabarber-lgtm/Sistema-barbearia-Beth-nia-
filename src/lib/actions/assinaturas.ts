"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/session";
import { competenciaAtual } from "@/lib/assinaturas";
import { normalizarTelefone } from "@/lib/format";

export type AssinaturaState = { erro?: string; sucesso?: boolean };

// Contagem usada nas abas de Assinaturas (Ativas / Inadimplentes / Canceladas) — "ativas" aqui
// já exclui quem está suspenso/bloqueado, porque esses ficam na aba de Inadimplentes.
export async function contarAssinaturasPorCategoria(barbeariaId: string) {
  const [ativas, inadimplentes, canceladas] = await Promise.all([
    prisma.assinatura.count({ where: { barbeariaId, status: "ATIVA", situacaoAcesso: "LIBERADO" } }),
    prisma.assinatura.count({ where: { barbeariaId, status: "ATIVA", situacaoAcesso: { not: "LIBERADO" } } }),
    prisma.assinatura.count({ where: { barbeariaId, status: "CANCELADA" } }),
  ]);
  return { ativas, inadimplentes, canceladas };
}

function revalidarPaginas() {
  revalidatePath("/admin/assinaturas");
  revalidatePath("/admin/assinaturas/inadimplentes");
  revalidatePath("/admin/assinaturas/canceladas");
  revalidatePath("/admin");
  revalidatePath("/ranking");
}

export async function criarAssinatura(
  _prevState: AssinaturaState,
  formData: FormData
): Promise<AssinaturaState> {
  const session = await requireSession(["ADMIN"]);

  const nome = String(formData.get("nome") ?? "").trim();
  const telefone = normalizarTelefone(String(formData.get("telefone") ?? ""));
  const planoId = String(formData.get("planoId") ?? "").trim();
  const barbeiroId = String(formData.get("barbeiroId") ?? "").trim() || null;
  const diaVencimento = Number(formData.get("diaVencimento") ?? 5);
  const dataPagamentoStr = String(formData.get("dataPagamento") ?? "").trim();

  if (!nome) return { erro: "Informe o nome do cliente." };
  if (!telefone) return { erro: "Informe o telefone do cliente." };
  if (!planoId) return { erro: "Escolha um plano." };
  if (!Number.isFinite(diaVencimento) || diaVencimento < 1 || diaVencimento > 31) {
    return { erro: "Dia de vencimento deve ser entre 1 e 31." };
  }

  const plano = await prisma.plano.findFirst({ where: { id: planoId, ativo: true, barbeariaId: session.barbeariaId } });
  if (!plano) return { erro: "Plano inválido." };

  const cliente = await prisma.cliente.upsert({
    where: { barbeariaId_telefone: { barbeariaId: session.barbeariaId, telefone } },
    update: { nome },
    create: { barbeariaId: session.barbeariaId, nome, telefone },
  });

  const jaTemAtiva = await prisma.assinatura.findFirst({
    where: { clienteId: cliente.id, status: "ATIVA", barbeariaId: session.barbeariaId },
  });
  if (jaTemAtiva) return { erro: "Esse cliente já tem uma assinatura ativa." };

  const novaAssinatura = await prisma.assinatura.create({
    data: {
      barbeariaId: session.barbeariaId,
      clienteId: cliente.id,
      planoId,
      barbeiroId,
      diaVencimento: Math.round(diaVencimento),
      status: "ATIVA",
    },
  });

  if (dataPagamentoStr) {
    const pagoEm = new Date(`${dataPagamentoStr}T12:00:00`);
    if (!Number.isNaN(pagoEm.getTime())) {
      const comp = `${pagoEm.getFullYear()}-${String(pagoEm.getMonth() + 1).padStart(2, "0")}`;
      await prisma.pagamentoAssinatura.create({
        data: {
          barbeariaId: session.barbeariaId,
          assinaturaId: novaAssinatura.id,
          competencia: comp,
          valorCentavos: plano.precoCentavos,
          pagoEm,
        },
      });
    }
  }

  revalidarPaginas();
  return { sucesso: true };
}

export async function cancelarAssinatura(id: string) {
  const session = await requireSession(["ADMIN"]);
  await prisma.assinatura.updateMany({
    where: { id, barbeariaId: session.barbeariaId },
    data: { status: "CANCELADA", canceladaEm: new Date() },
  });
  revalidarPaginas();
}

export async function reativarAssinatura(id: string) {
  const session = await requireSession(["ADMIN"]);
  await prisma.assinatura.updateMany({
    where: { id, barbeariaId: session.barbeariaId },
    data: { status: "ATIVA", canceladaEm: null, situacaoAcesso: "LIBERADO", acessoControladoManualmente: false },
  });
  revalidarPaginas();
}

async function registrarHistoricoAcesso(params: {
  barbeariaId: string;
  assinaturaId: string;
  situacaoAnterior: "LIBERADO" | "SUSPENSO" | "BLOQUEADO";
  situacaoNova: "LIBERADO" | "SUSPENSO" | "BLOQUEADO";
  origem: "AUTOMATICO" | "MANUAL";
  administradorNome?: string | null;
  motivo?: string | null;
}) {
  if (params.situacaoAnterior === params.situacaoNova) return;
  await prisma.historicoAcessoAssinatura.create({
    data: {
      barbeariaId: params.barbeariaId,
      assinaturaId: params.assinaturaId,
      situacaoAnterior: params.situacaoAnterior,
      situacaoNova: params.situacaoNova,
      origem: params.origem,
      administradorNome: params.administradorNome ?? null,
      motivo: params.motivo ?? null,
    },
  });
}

// O admin decide bloquear o autoagendamento dessa assinatura, independente da situação
// financeira (pode ser por outro motivo qualquer). Isso "trava" o controle na mão — o webhook do
// Asaas para de mexer na situação de acesso até o admin usar "voltar ao automático".
export async function bloquearAcessoAssinatura(id: string) {
  const session = await requireSession(["ADMIN"]);
  const assinatura = await prisma.assinatura.findFirst({ where: { id, barbeariaId: session.barbeariaId } });
  if (!assinatura) return;

  await prisma.assinatura.update({
    where: { id },
    data: { situacaoAcesso: "BLOQUEADO", acessoControladoManualmente: true },
  });
  await registrarHistoricoAcesso({
    barbeariaId: session.barbeariaId,
    assinaturaId: id,
    situacaoAnterior: assinatura.situacaoAcesso,
    situacaoNova: "BLOQUEADO",
    origem: "MANUAL",
    administradorNome: session.nome,
  });
  revalidarPaginas();
}

// O admin libera o agendamento manualmente — por exemplo, abrindo uma exceção pra um cliente
// atrasado. Também trava o controle na mão, pelo mesmo motivo do bloqueio manual.
export async function liberarAcessoAssinatura(id: string) {
  const session = await requireSession(["ADMIN"]);
  const assinatura = await prisma.assinatura.findFirst({ where: { id, barbeariaId: session.barbeariaId } });
  if (!assinatura) return;

  await prisma.assinatura.update({
    where: { id },
    data: { situacaoAcesso: "LIBERADO", acessoControladoManualmente: true },
  });
  await registrarHistoricoAcesso({
    barbeariaId: session.barbeariaId,
    assinaturaId: id,
    situacaoAnterior: assinatura.situacaoAcesso,
    situacaoNova: "LIBERADO",
    origem: "MANUAL",
    administradorNome: session.nome,
  });
  revalidarPaginas();
}

// Devolve o controle da situação de acesso pro automático (webhook do Asaas), recalculando a
// partir da situação financeira atual.
export async function resetarAcessoAutomatico(id: string) {
  const session = await requireSession(["ADMIN"]);
  const assinatura = await prisma.assinatura.findFirst({ where: { id, barbeariaId: session.barbeariaId } });
  if (!assinatura) return;

  const novaSituacao = assinatura.situacaoFinanceira === "ATRASADO" ? "SUSPENSO" : "LIBERADO";
  await prisma.assinatura.update({
    where: { id },
    data: { situacaoAcesso: novaSituacao, acessoControladoManualmente: false },
  });
  await registrarHistoricoAcesso({
    barbeariaId: session.barbeariaId,
    assinaturaId: id,
    situacaoAnterior: assinatura.situacaoAcesso,
    situacaoNova: novaSituacao,
    origem: "AUTOMATICO",
    administradorNome: session.nome,
    motivo: "Voltou a ser controlado automaticamente pelo admin",
  });
  revalidarPaginas();
}

export type AlterarPlanoState = { erro?: string; sucesso?: boolean };

// Deixa trocar o plano de uma assinatura já ativa (ex.: cliente que era segunda a sexta
// e agora quer segunda a sábado) sem precisar cancelar e criar uma assinatura nova.
export async function alterarPlanoAssinatura(
  assinaturaId: string,
  _prevState: AlterarPlanoState,
  formData: FormData
): Promise<AlterarPlanoState> {
  const session = await requireSession(["ADMIN"]);

  const planoId = String(formData.get("planoId") ?? "").trim();
  if (!planoId) return { erro: "Escolha um plano." };

  const plano = await prisma.plano.findFirst({ where: { id: planoId, ativo: true, barbeariaId: session.barbeariaId } });
  if (!plano) return { erro: "Plano inválido." };

  await prisma.assinatura.updateMany({
    where: { id: assinaturaId, barbeariaId: session.barbeariaId },
    data: { planoId },
  });

  revalidarPaginas();
  return { sucesso: true };
}

export type AlterarVencimentoState = { erro?: string; sucesso?: boolean };

// Deixa corrigir o dia de vencimento de uma assinatura já ativa, sem precisar cancelar e criar de novo.
export async function alterarVencimentoAssinatura(
  assinaturaId: string,
  _prevState: AlterarVencimentoState,
  formData: FormData
): Promise<AlterarVencimentoState> {
  const session = await requireSession(["ADMIN"]);

  const diaVencimento = Number(formData.get("diaVencimento") ?? 0);
  if (!Number.isFinite(diaVencimento) || diaVencimento < 1 || diaVencimento > 31) {
    return { erro: "Dia de vencimento deve ser entre 1 e 31." };
  }

  await prisma.assinatura.updateMany({
    where: { id: assinaturaId, barbeariaId: session.barbeariaId },
    data: { diaVencimento: Math.round(diaVencimento) },
  });

  revalidarPaginas();
  return { sucesso: true };
}

const COMPETENCIA_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;

export async function marcarPagamentoAssinatura(assinaturaId: string, valorCentavos: number, competencia?: string) {
  const session = await requireSession(["ADMIN"]);
  const comp = competencia ?? competenciaAtual();
  if (!COMPETENCIA_REGEX.test(comp)) return;
  await prisma.pagamentoAssinatura.upsert({
    where: { assinaturaId_competencia: { assinaturaId, competencia: comp } },
    update: {},
    create: { barbeariaId: session.barbeariaId, assinaturaId, competencia: comp, valorCentavos },
  });
  revalidarPaginas();
}

export async function desmarcarPagamentoAssinatura(assinaturaId: string, competencia?: string) {
  const session = await requireSession(["ADMIN"]);
  const comp = competencia ?? competenciaAtual();
  if (!COMPETENCIA_REGEX.test(comp)) return;
  await prisma.pagamentoAssinatura.deleteMany({
    where: { assinaturaId, competencia: comp, barbeariaId: session.barbeariaId },
  });
  revalidarPaginas();
}

// Deixa registrar um pagamento numa data específica (passada ou futura) — pra assinantes que já vinham pagando
// antes de entrar no sistema, o dia real do pagamento importa, não só "hoje".
export async function marcarPagamentoComData(formData: FormData) {
  const session = await requireSession(["ADMIN"]);

  const assinaturaId = String(formData.get("assinaturaId") ?? "");
  const valorCentavos = Number(formData.get("valorCentavos") ?? 0);
  const dataStr = String(formData.get("data") ?? "");
  if (!assinaturaId || !Number.isFinite(valorCentavos) || valorCentavos <= 0) return;

  const pagoEm = new Date(`${dataStr}T12:00:00`);
  if (Number.isNaN(pagoEm.getTime())) return;
  const competencia = `${pagoEm.getFullYear()}-${String(pagoEm.getMonth() + 1).padStart(2, "0")}`;

  await prisma.pagamentoAssinatura.upsert({
    where: { assinaturaId_competencia: { assinaturaId, competencia } },
    update: { pagoEm },
    create: { barbeariaId: session.barbeariaId, assinaturaId, competencia, valorCentavos, pagoEm },
  });
  revalidarPaginas();
}

"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/session";
import { normalizarTelefone } from "@/lib/format";

function revalidarRelatorios() {
  revalidatePath("/admin/caixa");
  revalidatePath("/admin/financeiro");
  revalidatePath("/admin/comissoes");
  revalidatePath("/admin/eficiencia");
  revalidatePath("/fila");
}

export type LancarAtendimentoState = { erro?: string; sucesso?: boolean };

export async function lancarAtendimentoManual(
  _prevState: LancarAtendimentoState,
  formData: FormData
): Promise<LancarAtendimentoState> {
  const session = await requireSession(["ADMIN"]);

  const nome = String(formData.get("nome") ?? "").trim();
  const telefone = normalizarTelefone(String(formData.get("telefone") ?? ""));
  const barbeiroId = String(formData.get("barbeiroId") ?? "").trim();
  const servicoIds = formData.getAll("servicoIds").map(String);
  // Paralelo a servicoIds: quantas unidades daquele serviço entram na comanda (ex.: 2x Corte
  // Clube). Sem quantidade enviada (formulários antigos), assume 1 unidade por id.
  const servicoQuantidadesTexto = formData.getAll("servicoQuantidades").map(String);
  const formaPagamento = String(formData.get("formaPagamento") ?? "");

  if (!nome) return { erro: "Informe o nome do cliente." };
  if (!telefone) return { erro: "Informe o telefone do cliente." };
  if (!barbeiroId) return { erro: "Escolha o barbeiro." };
  if (servicoIds.length === 0) return { erro: "Escolha ao menos um serviço." };
  if (formaPagamento !== "DINHEIRO" && formaPagamento !== "PIX" && formaPagamento !== "CARTAO") {
    return { erro: "Escolha a forma de pagamento." };
  }

  const [barbeiro, servicosUnicos] = await Promise.all([
    prisma.barbeiro.findFirst({ where: { id: barbeiroId, ativo: true, barbeariaId: session.barbeariaId } }),
    prisma.servico.findMany({ where: { id: { in: servicoIds }, barbeariaId: session.barbeariaId } }),
  ]);
  if (!barbeiro) return { erro: "Barbeiro inválido." };
  if (servicosUnicos.length === 0) return { erro: "Serviços inválidos." };

  const servicoPorId = new Map(servicosUnicos.map((s) => [s.id, s]));
  // Um AtendimentoServico por unidade — não existe campo de quantidade nesse modelo, então
  // "2x Corte Clube" vira duas linhas iguais na mesma comanda, do jeito que todo relatório já
  // soma/conta linha a linha.
  const linhasServico = servicoIds.flatMap((id, i) => {
    const servico = servicoPorId.get(id);
    if (!servico) return [];
    const quantidade = Math.max(1, Number.parseInt(servicoQuantidadesTexto[i] ?? "1", 10) || 1);
    return Array.from({ length: quantidade }, () => servico);
  });
  if (linhasServico.length === 0) return { erro: "Serviços inválidos." };

  const cliente = await prisma.cliente.upsert({
    where: { barbeariaId_telefone: { barbeariaId: session.barbeariaId, telefone } },
    update: { nome },
    create: { barbeariaId: session.barbeariaId, nome, telefone },
  });

  const precoTotalCentavos = linhasServico.reduce((soma, s) => soma + s.precoCentavos, 0);
  const agora = new Date();

  await prisma.atendimento.create({
    data: {
      barbeariaId: session.barbeariaId,
      clienteId: cliente.id,
      barbeiroId: barbeiro.id,
      status: "CONCLUIDO",
      criadoEm: agora,
      concluidoEm: agora,
      precoTotalCentavos,
      formaPagamento,
      servicos: {
        create: linhasServico.map((s) => ({
          barbeariaId: session.barbeariaId,
          servicoId: s.id,
          nomeSnapshot: s.nome,
          precoCentavos: s.precoCentavos,
          precoComissaoCentavos: s.precoCentavos,
          custoCentavos: s.custoCentavos,
          comissaoPercentual: s.comissaoPercentual ?? barbeiro.comissaoPercentual,
        })),
      },
    },
  });

  revalidarRelatorios();
  return { sucesso: true };
}

export async function excluirAtendimento(atendimentoId: string) {
  const session = await requireSession(["ADMIN"]);
  await prisma.atendimento.deleteMany({
    where: { id: atendimentoId, status: "CONCLUIDO", barbeariaId: session.barbeariaId },
  });
  revalidarRelatorios();
}

export type EditarHorarioState = { erro?: string; sucesso?: boolean };

export async function editarHorarioAtendimento(
  _prevState: EditarHorarioState,
  formData: FormData
): Promise<EditarHorarioState> {
  const session = await requireSession(["ADMIN"]);

  const atendimentoId = String(formData.get("atendimentoId") ?? "");
  const chamadoEmStr = String(formData.get("chamadoEm") ?? "");
  const concluidoEmStr = String(formData.get("concluidoEm") ?? "");

  const chamadoEm = new Date(chamadoEmStr);
  const concluidoEm = new Date(concluidoEmStr);
  if (!chamadoEmStr || Number.isNaN(chamadoEm.getTime())) return { erro: "Horário de início inválido." };
  if (!concluidoEmStr || Number.isNaN(concluidoEm.getTime())) return { erro: "Horário de término inválido." };
  if (chamadoEm.getTime() > concluidoEm.getTime()) return { erro: "O início não pode ser depois do término." };

  const atualizado = await prisma.atendimento.updateMany({
    where: { id: atendimentoId, status: "CONCLUIDO", barbeariaId: session.barbeariaId },
    data: { chamadoEm, concluidoEm },
  });
  if (atualizado.count === 0) return { erro: "Atendimento não encontrado." };

  revalidarRelatorios();
  return { sucesso: true };
}

export type CorrigirComissaoCobertosState = { sucesso?: boolean; corrigidos?: number };

// Corrige, de uma vez só, a comissão de atendimentos antigos marcados como cobertos pela
// assinatura de antes da coluna precoComissaoCentavos existir (por isso ficaram com comissão
// zerada). Usa o preço atual do serviço como base — é a melhor aproximação disponível, já que
// o valor original não foi salvo nesses atendimentos.
export async function corrigirComissaoAtendimentosCobertos(): Promise<CorrigirComissaoCobertosState> {
  const session = await requireSession(["ADMIN"]);

  const pendentes = await prisma.atendimentoServico.findMany({
    where: {
      barbeariaId: session.barbeariaId,
      precoComissaoCentavos: null,
      atendimento: { cobertoPorAssinatura: true },
    },
    include: { servico: true },
  });

  for (const item of pendentes) {
    await prisma.atendimentoServico.update({
      where: { id: item.id },
      data: { precoComissaoCentavos: item.servico.precoCentavos },
    });
  }

  revalidarRelatorios();
  revalidatePath("/admin/metas");
  revalidatePath("/admin/gerente-virtual");

  return { sucesso: true, corrigidos: pendentes.length };
}

export type EditarComissaoServicoState = { erro?: string; sucesso?: boolean };

// Corrige o valor de verdade cobrado por um serviço específico dentro de um atendimento já
// concluído (ex: o barbeiro lançou errado ao fechar a comanda) — mexe no precoCentavos real (o
// que aparece no financeiro/faturamento) e recalcula o total do atendimento, não só um número
// escondido usado pra comissão. Como a comissão é calculada em cima desse mesmo preço quando não
// há um precoComissaoCentavos manual, zera esse override pra ela seguir o valor corrigido.
export async function editarComissaoServico(
  atendimentoServicoId: string,
  _prevState: EditarComissaoServicoState,
  formData: FormData
): Promise<EditarComissaoServicoState> {
  const session = await requireSession(["ADMIN"]);

  const valorStr = String(formData.get("valor") ?? "").replace(",", ".");
  const valorCentavos = Math.round(Number(valorStr) * 100);
  if (!Number.isFinite(valorCentavos) || valorCentavos < 0) {
    return { erro: "Informe um valor válido." };
  }

  const linha = await prisma.atendimentoServico.findFirst({
    where: { id: atendimentoServicoId, barbeariaId: session.barbeariaId },
    include: { atendimento: { include: { servicos: true } } },
  });
  if (!linha) return { erro: "Serviço não encontrado." };

  const novoTotalCentavos = linha.atendimento.cobertoPorAssinatura
    ? 0
    : linha.atendimento.servicos.reduce(
        (soma, s) => soma + (s.id === atendimentoServicoId ? valorCentavos : s.precoCentavos),
        0
      );

  await prisma.$transaction([
    prisma.atendimentoServico.update({
      where: { id: atendimentoServicoId },
      data: { precoCentavos: valorCentavos, precoComissaoCentavos: null },
    }),
    prisma.atendimento.update({
      where: { id: linha.atendimentoId },
      data: { precoTotalCentavos: novoTotalCentavos },
    }),
  ]);

  revalidarRelatorios();
  revalidatePath("/admin/metas");
  revalidatePath("/admin/gerente-virtual");
  revalidatePath("/admin/comandas");
  return { sucesso: true };
}

export type SugestaoCliente = { nome: string; telefone: string };

export async function buscarClientesPorNome(query: string): Promise<SugestaoCliente[]> {
  const session = await requireSession(["ADMIN"]);
  const termo = query.trim();
  if (termo.length < 2) return [];

  const clientes = await prisma.cliente.findMany({
    where: {
      barbeariaId: session.barbeariaId,
      nome: { contains: termo, mode: "insensitive" },
      telefone: { not: null },
    },
    orderBy: { nome: "asc" },
    take: 5,
  });
  return clientes.map((c) => ({ nome: c.nome, telefone: c.telefone as string }));
}

export type ComandaAtendimento = {
  id: string;
  concluidoEm: Date | null;
  precoTotalCentavos: number;
  cobertoPorAssinatura: boolean;
  barbeiro: { nome: string; comissaoPercentual: number } | null;
  servicos: {
    id: string;
    nomeSnapshot: string;
    precoCentavos: number;
    precoComissaoCentavos: number | null;
    comissaoPercentual: number | null;
  }[];
};

// Histórico de atendimentos concluídos de um cliente (buscado pelo telefone) — usado no módulo de
// Comandas pra achar e corrigir o valor de um serviço lançado errado.
export async function buscarAtendimentosDoCliente(telefone: string): Promise<ComandaAtendimento[]> {
  const session = await requireSession(["ADMIN"]);

  const cliente = await prisma.cliente.findUnique({
    where: { barbeariaId_telefone: { barbeariaId: session.barbeariaId, telefone: normalizarTelefone(telefone) } },
  });
  if (!cliente) return [];

  const atendimentos = await prisma.atendimento.findMany({
    where: { barbeariaId: session.barbeariaId, clienteId: cliente.id, status: "CONCLUIDO" },
    orderBy: { concluidoEm: "desc" },
    include: { barbeiro: true, servicos: true },
  });

  return atendimentos.map((a) => ({
    id: a.id,
    concluidoEm: a.concluidoEm,
    precoTotalCentavos: a.precoTotalCentavos,
    cobertoPorAssinatura: a.cobertoPorAssinatura,
    barbeiro: a.barbeiro ? { nome: a.barbeiro.nome, comissaoPercentual: a.barbeiro.comissaoPercentual } : null,
    servicos: a.servicos.map((s) => ({
      id: s.id,
      nomeSnapshot: s.nomeSnapshot,
      precoCentavos: s.precoCentavos,
      precoComissaoCentavos: s.precoComissaoCentavos,
      comissaoPercentual: s.comissaoPercentual,
    })),
  }));
}

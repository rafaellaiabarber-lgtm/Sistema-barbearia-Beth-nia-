"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/session";
import { reaisParaCentavos } from "@/lib/format";
import { categoriaPorNome } from "@/lib/servicos";

export type ServicoState = { erro?: string; sucesso?: boolean };

export async function criarServico(_prevState: ServicoState, formData: FormData): Promise<ServicoState> {
  const session = await requireSession(["ADMIN"]);

  const nome = String(formData.get("nome") ?? "").trim();
  const preco = String(formData.get("preco") ?? "");
  const custo = String(formData.get("custo") ?? "").trim();
  const duracao = Number(formData.get("duracao") ?? 30);
  const comissaoRaw = String(formData.get("comissao") ?? "").trim();
  const ocultarValorCliente = formData.get("ocultarValorCliente") === "on";

  if (!nome) return { erro: "Informe o nome do serviço." };
  const precoCentavos = reaisParaCentavos(preco);
  if (precoCentavos <= 0) return { erro: "Informe um preço válido." };

  const custoCentavos = custo ? reaisParaCentavos(custo) : 0;
  if (custoCentavos < 0) return { erro: "Informe um custo válido." };

  let comissaoPercentual: number | null = null;
  if (comissaoRaw) {
    comissaoPercentual = Number(comissaoRaw);
    if (Number.isNaN(comissaoPercentual) || comissaoPercentual < 0 || comissaoPercentual > 100) {
      return { erro: "Comissão deve ser um número entre 0 e 100." };
    }
  }

  await prisma.servico.create({
    data: {
      barbeariaId: session.barbeariaId,
      nome,
      precoCentavos,
      custoCentavos,
      duracaoMinutos: duracao || 30,
      comissaoPercentual,
      categoria: categoriaPorNome(nome),
      ocultarValorCliente,
    },
  });

  revalidatePath("/admin/servicos");
  return {};
}

export async function atualizarServico(
  id: string,
  _prevState: ServicoState,
  formData: FormData
): Promise<ServicoState> {
  const session = await requireSession(["ADMIN"]);

  const nome = String(formData.get("nome") ?? "").trim();
  const preco = String(formData.get("preco") ?? "");
  const duracao = Number(formData.get("duracao") ?? 30);

  if (!nome) return { erro: "Informe o nome do serviço." };
  const precoCentavos = reaisParaCentavos(preco);
  if (precoCentavos <= 0) return { erro: "Informe um preço válido." };

  await prisma.servico.updateMany({
    where: { id, barbeariaId: session.barbeariaId },
    data: { nome, precoCentavos, duracaoMinutos: duracao || 30 },
  });

  revalidatePath("/admin/servicos");
  return { sucesso: true };
}

export async function alternarAtivoServico(id: string, ativo: boolean) {
  const session = await requireSession(["ADMIN"]);
  await prisma.servico.updateMany({ where: { id, barbeariaId: session.barbeariaId }, data: { ativo } });
  revalidatePath("/admin/servicos");
}

export async function atualizarComissaoServico(
  id: string,
  _prevState: ServicoState,
  formData: FormData
): Promise<ServicoState> {
  const session = await requireSession(["ADMIN"]);

  const comissaoRaw = String(formData.get("comissao") ?? "").trim();
  let comissaoPercentual: number | null = null;
  if (comissaoRaw) {
    comissaoPercentual = Number(comissaoRaw);
    if (Number.isNaN(comissaoPercentual) || comissaoPercentual < 0 || comissaoPercentual > 100) {
      return { erro: "Comissão deve ser um número entre 0 e 100." };
    }
  }

  await prisma.servico.updateMany({ where: { id, barbeariaId: session.barbeariaId }, data: { comissaoPercentual } });
  revalidatePath("/admin/servicos");
  return {};
}

export async function atualizarFichasServico(
  id: string,
  _prevState: ServicoState,
  formData: FormData
): Promise<ServicoState> {
  const session = await requireSession(["ADMIN"]);

  const fichasRaw = String(formData.get("fichas") ?? "").trim();
  const fichas = fichasRaw ? Number(fichasRaw) : 0;
  if (Number.isNaN(fichas) || fichas < 0) {
    return { erro: "Fichas deve ser um número maior ou igual a 0." };
  }

  await prisma.servico.updateMany({ where: { id, barbeariaId: session.barbeariaId }, data: { fichas } });
  revalidatePath("/admin/servicos");
  return {};
}

export async function atualizarCustoServico(
  id: string,
  _prevState: ServicoState,
  formData: FormData
): Promise<ServicoState> {
  const session = await requireSession(["ADMIN"]);

  const custo = String(formData.get("custo") ?? "").trim();
  const custoCentavos = custo ? reaisParaCentavos(custo) : 0;
  if (custoCentavos < 0) return { erro: "Informe um custo válido." };

  await prisma.servico.updateMany({ where: { id, barbeariaId: session.barbeariaId }, data: { custoCentavos } });
  revalidatePath("/admin/servicos");
  return {};
}

export async function atualizarDuracaoServico(
  id: string,
  _prevState: ServicoState,
  formData: FormData
): Promise<ServicoState> {
  const session = await requireSession(["ADMIN"]);

  const duracaoRaw = String(formData.get("duracao") ?? "").trim();
  const duracao = Number(duracaoRaw);
  if (!Number.isFinite(duracao) || duracao <= 0) {
    return { erro: "Informe uma duração válida, em minutos." };
  }

  await prisma.servico.updateMany({
    where: { id, barbeariaId: session.barbeariaId },
    data: { duracaoMinutos: Math.round(duracao) },
  });
  revalidatePath("/admin/servicos");
  revalidatePath("/admin/agenda-configuracoes");
  return {};
}

export async function alternarPontuaRanking(id: string, pontuaRanking: boolean) {
  const session = await requireSession(["ADMIN"]);
  await prisma.servico.updateMany({ where: { id, barbeariaId: session.barbeariaId }, data: { pontuaRanking } });
  revalidatePath("/admin/servicos");
  revalidatePath("/ranking");
}

export async function alternarCategoriaServico(id: string, categoria: "PRINCIPAL" | "EXTRA") {
  const session = await requireSession(["ADMIN"]);
  await prisma.servico.updateMany({ where: { id, barbeariaId: session.barbeariaId }, data: { categoria } });
  revalidatePath("/admin/servicos");
  revalidatePath("/admin");
}

export async function alternarOcultarValorCliente(id: string, ocultarValorCliente: boolean) {
  const session = await requireSession(["ADMIN"]);
  await prisma.servico.updateMany({ where: { id, barbeariaId: session.barbeariaId }, data: { ocultarValorCliente } });
  revalidatePath("/admin/servicos");
}

export async function classificarServicosPorNome() {
  const session = await requireSession(["ADMIN"]);
  const servicos = await prisma.servico.findMany({
    where: { barbeariaId: session.barbeariaId },
    select: { id: true, nome: true, categoria: true },
  });

  let alterados = 0;
  for (const s of servicos) {
    const categoria = categoriaPorNome(s.nome);
    if (categoria !== s.categoria) {
      await prisma.servico.update({ where: { id: s.id }, data: { categoria } });
      alterados += 1;
    }
  }

  revalidatePath("/admin/servicos");
  revalidatePath("/admin");
  revalidatePath("/admin/comissoes");
  return { alterados };
}

export async function excluirServico(id: string) {
  const session = await requireSession(["ADMIN"]);
  const servico = await prisma.servico.findFirst({ where: { id, barbeariaId: session.barbeariaId } });
  if (!servico) return;

  const [emUso, agendado] = await Promise.all([
    prisma.atendimentoServico.findFirst({ where: { servicoId: id } }),
    prisma.atendimento.findFirst({ where: { servicoAgendadoId: id } }),
  ]);
  if (emUso || agendado) {
    await prisma.servico.update({ where: { id }, data: { ativo: false } });
  } else {
    await prisma.servico.delete({ where: { id } });
  }
  revalidatePath("/admin/servicos");
}

"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/session";
import { reaisParaCentavos } from "@/lib/format";

export type PlanoState = { erro?: string; sucesso?: boolean };

function revalidarPaginas() {
  revalidatePath("/admin/planos");
  revalidatePath("/admin/assinaturas");
  revalidatePath("/admin/assinaturas/inadimplentes");
  revalidatePath("/admin/assinaturas/canceladas");
  revalidatePath("/admin");
  revalidatePath("/fila");
}

function numeroOpcional(valor: FormDataEntryValue | null): number | null {
  const str = String(valor ?? "").trim();
  if (!str) return null;
  const n = Number(str);
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : null;
}

export async function criarPlano(_prevState: PlanoState, formData: FormData): Promise<PlanoState> {
  const session = await requireSession(["ADMIN"]);

  const nome = String(formData.get("nome") ?? "").trim();
  const preco = String(formData.get("preco") ?? "");
  const cota = Number(formData.get("cota") ?? 0);
  const diasSemana = formData.getAll("diasSemana").map(Number);
  const linkExterno = String(formData.get("linkExterno") ?? "").trim() || null;
  const vagasLimite = numeroOpcional(formData.get("vagasLimite"));
  const maisVendido = formData.get("maisVendido") === "on";
  const descontoServicosExtraPercent = numeroOpcional(formData.get("descontoServicosExtraPercent"));
  const descontoProdutosPercent = numeroOpcional(formData.get("descontoProdutosPercent"));
  const antecedenciaMinimaDias = numeroOpcional(formData.get("antecedenciaMinimaDias"));
  const maxServicosSimultaneos = numeroOpcional(formData.get("maxServicosSimultaneos"));
  const termosUrl = String(formData.get("termosUrl") ?? "").trim() || null;
  const servicosInclusosIdsBrutos = formData.getAll("servicosInclusos").map(String);

  if (!nome) return { erro: "Informe o nome do plano." };
  const precoCentavos = reaisParaCentavos(preco);
  if (precoCentavos <= 0) return { erro: "Informe um preço válido." };
  if (!Number.isFinite(cota) || cota <= 0) return { erro: "Informe uma cota de serviços válida." };

  const servicosInclusosIds =
    servicosInclusosIdsBrutos.length > 0
      ? (
          await prisma.servico.findMany({
            where: { id: { in: servicosInclusosIdsBrutos }, barbeariaId: session.barbeariaId },
            select: { id: true },
          })
        ).map((s) => s.id)
      : [];

  await prisma.plano.create({
    data: {
      barbeariaId: session.barbeariaId,
      nome,
      precoCentavos,
      servicosIncluidosPorMes: Math.round(cota),
      diasSemana,
      linkExterno,
      vagasLimite,
      maisVendido,
      descontoServicosExtraPercent,
      descontoProdutosPercent,
      antecedenciaMinimaDias,
      maxServicosSimultaneos,
      termosUrl,
      servicosInclusos:
        servicosInclusosIds.length > 0
          ? { connect: servicosInclusosIds.map((id) => ({ id })) }
          : undefined,
    },
  });

  revalidarPaginas();
  return { sucesso: true };
}

export async function atualizarPlano(
  id: string,
  _prevState: PlanoState,
  formData: FormData
): Promise<PlanoState> {
  const session = await requireSession(["ADMIN"]);

  const nome = String(formData.get("nome") ?? "").trim();
  const preco = String(formData.get("preco") ?? "");
  const cota = Number(formData.get("cota") ?? 0);
  const diasSemana = formData.getAll("diasSemana").map(Number);
  const vagasLimite = numeroOpcional(formData.get("vagasLimite"));
  const maisVendido = formData.get("maisVendido") === "on";
  const descontoServicosExtraPercent = numeroOpcional(formData.get("descontoServicosExtraPercent"));
  const descontoProdutosPercent = numeroOpcional(formData.get("descontoProdutosPercent"));
  const antecedenciaMinimaDias = numeroOpcional(formData.get("antecedenciaMinimaDias"));
  const maxServicosSimultaneos = numeroOpcional(formData.get("maxServicosSimultaneos"));
  const termosUrl = String(formData.get("termosUrl") ?? "").trim() || null;
  const servicosInclusosIdsBrutos = formData.getAll("servicosInclusos").map(String);

  if (!nome) return { erro: "Informe o nome do plano." };
  const precoCentavos = reaisParaCentavos(preco);
  if (precoCentavos <= 0) return { erro: "Informe um preço válido." };
  if (!Number.isFinite(cota) || cota <= 0) return { erro: "Informe uma cota de serviços válida." };

  const planoExistente = await prisma.plano.findFirst({ where: { id, barbeariaId: session.barbeariaId } });
  if (!planoExistente) return { erro: "Plano não encontrado." };

  const servicosInclusosIds =
    servicosInclusosIdsBrutos.length > 0
      ? (
          await prisma.servico.findMany({
            where: { id: { in: servicosInclusosIdsBrutos }, barbeariaId: session.barbeariaId },
            select: { id: true },
          })
        ).map((s) => s.id)
      : [];

  await prisma.plano.update({
    where: { id },
    data: {
      nome,
      precoCentavos,
      servicosIncluidosPorMes: Math.round(cota),
      diasSemana,
      vagasLimite,
      maisVendido,
      descontoServicosExtraPercent,
      descontoProdutosPercent,
      antecedenciaMinimaDias,
      maxServicosSimultaneos,
      termosUrl,
      servicosInclusos: { set: servicosInclusosIds.map((sid) => ({ id: sid })) },
    },
  });

  revalidarPaginas();
  return { sucesso: true };
}

export async function salvarLinkExternoPlano(
  id: string,
  _prevState: PlanoState,
  formData: FormData
): Promise<PlanoState> {
  const session = await requireSession(["ADMIN"]);

  const linkExterno = String(formData.get("linkExterno") ?? "").trim() || null;

  await prisma.plano.updateMany({ where: { id, barbeariaId: session.barbeariaId }, data: { linkExterno } });

  revalidarPaginas();
  return { sucesso: true };
}

export async function alternarAtivoPlano(id: string, ativo: boolean) {
  const session = await requireSession(["ADMIN"]);
  await prisma.plano.updateMany({ where: { id, barbeariaId: session.barbeariaId }, data: { ativo } });
  revalidarPaginas();
}

export async function excluirPlano(id: string) {
  const session = await requireSession(["ADMIN"]);
  const plano = await prisma.plano.findFirst({ where: { id, barbeariaId: session.barbeariaId } });
  if (!plano) return;

  const emUso = await prisma.assinatura.findFirst({ where: { planoId: id } });
  if (emUso) {
    await prisma.plano.update({ where: { id }, data: { ativo: false } });
  } else {
    await prisma.plano.delete({ where: { id } });
  }
  revalidarPaginas();
}

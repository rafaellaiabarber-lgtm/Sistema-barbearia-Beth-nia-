"use server";

import { revalidatePath } from "next/cache";
import { put } from "@vercel/blob";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/session";
import { requireBarbeariaBySlug } from "@/lib/tenant";
import { normalizarTelefone } from "@/lib/format";
import { calcularIntervalo } from "@/lib/periodo";
import { diaCobertoHoje, formatarDiasSemana } from "@/lib/assinaturas";

export type ConfiguracaoClubeState = { erro?: string; sucesso?: boolean };

export async function atualizarConfiguracaoClube(
  _prevState: ConfiguracaoClubeState,
  formData: FormData
): Promise<ConfiguracaoClubeState> {
  const session = await requireSession(["ADMIN"]);

  const ativo = formData.get("ativo") === "on";
  const titulo = String(formData.get("titulo") ?? "").trim() || null;
  const descricao = String(formData.get("descricao") ?? "").trim() || null;

  await prisma.configuracaoClube.upsert({
    where: { barbeariaId: session.barbeariaId },
    create: { barbeariaId: session.barbeariaId, ativo, titulo, descricao },
    update: { ativo, titulo, descricao },
  });

  revalidatePath("/admin/marketing");
  return { sucesso: true };
}

const TAMANHO_MAXIMO_BANNER = 5 * 1024 * 1024;

export async function atualizarBannerClube(
  slot: 1 | 2 | 3,
  _prevState: ConfiguracaoClubeState,
  formData: FormData
): Promise<ConfiguracaoClubeState> {
  const session = await requireSession(["ADMIN"]);

  const arquivo = formData.get("banner");
  if (!(arquivo instanceof File) || arquivo.size === 0) return { erro: "Escolha uma imagem." };
  if (!arquivo.type.startsWith("image/")) return { erro: "O arquivo precisa ser uma imagem." };
  if (arquivo.size > TAMANHO_MAXIMO_BANNER) return { erro: "A imagem deve ter no máximo 5MB." };

  const blob = await put(`marketing/${session.barbeariaId}-banner${slot}-${Date.now()}-${arquivo.name}`, arquivo, {
    access: "public",
    addRandomSuffix: true,
  });

  const campo = `banner${slot}Url` as const;
  await prisma.configuracaoClube.upsert({
    where: { barbeariaId: session.barbeariaId },
    create: { barbeariaId: session.barbeariaId, [campo]: blob.url },
    update: { [campo]: blob.url },
  });

  revalidatePath("/admin/marketing");
  return { sucesso: true };
}

export async function removerBannerClube(slot: 1 | 2 | 3) {
  const session = await requireSession(["ADMIN"]);
  const campo = `banner${slot}Url` as const;
  await prisma.configuracaoClube.updateMany({
    where: { barbeariaId: session.barbeariaId },
    data: { [campo]: null },
  });
  revalidatePath("/admin/marketing");
}

export type SolicitarAssinaturaState = { erro?: string; sucesso?: boolean };

// Chamado da página pública do clube (fluxo de agendar) quando o cliente diz que já pagou o
// plano fora do sistema (link externo). Fica pendente até o admin confirmar em Assinaturas —
// não existe um jeito automático de saber que o pagamento caiu de verdade (ver Assinaturas).
export async function solicitarAssinatura(
  barbeariaSlug: string,
  planoId: string,
  _prevState: SolicitarAssinaturaState,
  formData: FormData
): Promise<SolicitarAssinaturaState> {
  const barbearia = await requireBarbeariaBySlug(barbeariaSlug);

  const clienteNome = String(formData.get("nome") ?? "").trim();
  const clienteTelefone = normalizarTelefone(String(formData.get("telefone") ?? ""));
  if (!clienteNome) return { erro: "Informe seu nome." };
  if (!clienteTelefone) return { erro: "Informe seu telefone." };

  const plano = await prisma.plano.findFirst({ where: { id: planoId, ativo: true, barbeariaId: barbearia.id } });
  if (!plano) return { erro: "Plano inválido." };

  if (plano.vagasLimite !== null) {
    const ativas = await prisma.assinatura.count({ where: { planoId, status: "ATIVA" } });
    if (ativas >= plano.vagasLimite) return { erro: "As vagas desse plano se esgotaram." };
  }

  await prisma.solicitacaoAssinatura.create({
    data: { barbeariaId: barbearia.id, planoId, clienteNome, clienteTelefone },
  });

  return { sucesso: true };
}

export type InfoAssinaturaCliente = {
  // Tem assinatura com status ATIVA — usado só pra não mostrar de novo o convite do clube pra
  // quem já é assinante (mesmo que o pagamento esteja atrasado: nesse caso ele já conhece o clube).
  jaEhClube: boolean;
  nome: string | null;
  // ATIVA *e* com acesso liberado — só aí os benefícios (serviço incluso, etc.) valem de verdade.
  // Inadimplente/bloqueado continua indo pro fluxo normal (a trava de agendar já existe em
  // criarAgendamento, isso aqui é só a parte de exibição).
  assinaturaAtiva: boolean;
  planoNome: string | null;
  servicosInclusosIds: string[];
  planoCobertoHoje: boolean;
  planoDiasTexto: string | null;
  usadoNoMes: number;
  cotaMensal: number | null;
  // Barbeiros com quem esse cliente está impedido de agendar sozinho (link público) — usado
  // pra sumir essas opções no agendamento. Ver ClienteBarbeiroBloqueado.
  barbeiroIdsBloqueados: string[];
};

const SEM_ASSINATURA: InfoAssinaturaCliente = {
  jaEhClube: false,
  nome: null,
  assinaturaAtiva: false,
  planoNome: null,
  servicosInclusosIds: [],
  planoCobertoHoje: true,
  planoDiasTexto: null,
  usadoNoMes: 0,
  cotaMensal: null,
  barbeiroIdsBloqueados: [],
};

// Confere se um telefone já pertence a um cliente com assinatura ativa — usado pra não mostrar
// de novo o convite do clube pra quem já é assinante, pra preencher o nome automaticamente, e pra
// identificar quais serviços já estão inclusos no plano dele (mostrados no agendamento público).
export async function consultarClubeCliente(barbeariaSlug: string, telefone: string): Promise<InfoAssinaturaCliente> {
  const barbearia = await requireBarbeariaBySlug(barbeariaSlug);
  const telefoneNormalizado = normalizarTelefone(telefone);
  if (!telefoneNormalizado) return SEM_ASSINATURA;

  const cliente = await prisma.cliente.findFirst({
    where: { barbeariaId: barbearia.id, telefone: telefoneNormalizado },
    include: {
      assinaturas: {
        where: { status: "ATIVA" },
        orderBy: { criadoEm: "desc" },
        take: 1,
        include: { plano: { include: { servicosInclusos: { select: { id: true } } } } },
      },
      barbeirosBloqueados: { select: { barbeiroId: true } },
    },
  });
  if (!cliente) return SEM_ASSINATURA;

  const barbeiroIdsBloqueados = cliente.barbeirosBloqueados.map((b) => b.barbeiroId);
  const assinatura = cliente.assinaturas[0];
  if (!assinatura) return { ...SEM_ASSINATURA, nome: cliente.nome, barbeiroIdsBloqueados };

  const assinaturaAtiva = assinatura.situacaoAcesso === "LIBERADO";
  let usadoNoMes = 0;
  if (assinaturaAtiva) {
    const mes = calcularIntervalo("mes");
    usadoNoMes = await prisma.atendimento.count({
      where: {
        barbeariaId: barbearia.id,
        clienteId: cliente.id,
        status: "CONCLUIDO",
        concluidoEm: { gte: mes.inicio, lte: mes.fim },
      },
    });
  }

  return {
    jaEhClube: true,
    nome: cliente.nome,
    assinaturaAtiva,
    planoNome: assinatura.plano.nome,
    servicosInclusosIds: assinatura.plano.servicosInclusos.map((s) => s.id),
    planoCobertoHoje: diaCobertoHoje(assinatura.plano.diasSemana),
    planoDiasTexto: formatarDiasSemana(assinatura.plano.diasSemana),
    usadoNoMes,
    cotaMensal: assinatura.plano.servicosIncluidosPorMes,
    barbeiroIdsBloqueados,
  };
}

export type SolicitacaoAssinaturaState = { erro?: string; sucesso?: boolean };

function revalidarAssinaturas() {
  revalidatePath("/admin/assinaturas");
  revalidatePath("/admin/assinaturas/inadimplentes");
  revalidatePath("/admin/assinaturas/canceladas");
  revalidatePath("/admin");
  revalidatePath("/ranking");
}

export async function confirmarSolicitacaoAssinatura(
  id: string,
  _prevState: SolicitacaoAssinaturaState,
  formData: FormData
): Promise<SolicitacaoAssinaturaState> {
  const session = await requireSession(["ADMIN"]);

  const solicitacao = await prisma.solicitacaoAssinatura.findFirst({
    where: { id, barbeariaId: session.barbeariaId, status: "PENDENTE" },
    include: { plano: true },
  });
  if (!solicitacao) return { erro: "Solicitação não encontrada ou já resolvida." };

  if (solicitacao.plano.vagasLimite !== null) {
    const ativas = await prisma.assinatura.count({ where: { planoId: solicitacao.planoId, status: "ATIVA" } });
    if (ativas >= solicitacao.plano.vagasLimite) {
      return { erro: "As vagas desse plano se esgotaram — aumente o limite de vagas em Planos antes de confirmar." };
    }
  }

  const diaVencimento = Number(formData.get("diaVencimento") ?? 5);
  if (!Number.isFinite(diaVencimento) || diaVencimento < 1 || diaVencimento > 31) {
    return { erro: "Dia de vencimento deve ser entre 1 e 31." };
  }

  const cliente = await prisma.cliente.upsert({
    where: { barbeariaId_telefone: { barbeariaId: session.barbeariaId, telefone: solicitacao.clienteTelefone } },
    update: { nome: solicitacao.clienteNome },
    create: { barbeariaId: session.barbeariaId, nome: solicitacao.clienteNome, telefone: solicitacao.clienteTelefone },
  });

  const jaTemAtiva = await prisma.assinatura.findFirst({
    where: { clienteId: cliente.id, status: "ATIVA", barbeariaId: session.barbeariaId },
  });
  if (jaTemAtiva) {
    await prisma.solicitacaoAssinatura.update({
      where: { id },
      data: { status: "CONFIRMADA", resolvidoEm: new Date() },
    });
    revalidarAssinaturas();
    return { erro: "Esse cliente já tinha uma assinatura ativa — marquei a solicitação como resolvida." };
  }

  await prisma.$transaction([
    prisma.assinatura.create({
      data: {
        barbeariaId: session.barbeariaId,
        clienteId: cliente.id,
        planoId: solicitacao.planoId,
        diaVencimento: Math.round(diaVencimento),
        status: "ATIVA",
      },
    }),
    prisma.solicitacaoAssinatura.update({
      where: { id },
      data: { status: "CONFIRMADA", resolvidoEm: new Date() },
    }),
  ]);

  revalidarAssinaturas();
  return { sucesso: true };
}

export async function recusarSolicitacaoAssinatura(id: string) {
  const session = await requireSession(["ADMIN"]);
  await prisma.solicitacaoAssinatura.updateMany({
    where: { id, barbeariaId: session.barbeariaId, status: "PENDENTE" },
    data: { status: "RECUSADA", resolvidoEm: new Date() },
  });
  revalidarAssinaturas();
}

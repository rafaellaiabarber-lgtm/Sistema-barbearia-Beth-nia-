"use server";

import { revalidatePath } from "next/cache";
import { put } from "@vercel/blob";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/session";
import { hashSenha } from "@/lib/auth";
import { reaisParaCentavos } from "@/lib/format";

export type BarbeiroState = { erro?: string; aviso?: string; sucesso?: boolean };

const TAMANHO_MAXIMO_FOTO = 5 * 1024 * 1024;

async function enviarFoto(barbeiroId: string, foto: FormDataEntryValue | null): Promise<string | undefined> {
  if (!(foto instanceof File) || foto.size === 0) return undefined;
  if (!foto.type.startsWith("image/")) {
    throw new Error("O arquivo precisa ser uma imagem.");
  }
  if (foto.size > TAMANHO_MAXIMO_FOTO) {
    throw new Error("A imagem deve ter no máximo 5MB.");
  }
  const blob = await put(`barbeiros/${barbeiroId}-${Date.now()}-${foto.name}`, foto, {
    access: "public",
    addRandomSuffix: true,
  });
  return blob.url;
}

export async function criarBarbeiro(_prevState: BarbeiroState, formData: FormData): Promise<BarbeiroState> {
  const session = await requireSession(["ADMIN"]);

  const nome = String(formData.get("nome") ?? "").trim();
  const telefone = String(formData.get("telefone") ?? "").trim();
  const comissao = Number(formData.get("comissao") ?? 50);
  const login = String(formData.get("login") ?? "").trim();
  const senha = String(formData.get("senha") ?? "");

  if (!nome) return { erro: "Informe o nome do barbeiro." };
  if (!login) return { erro: "Informe um usuário de login." };
  if (!senha || senha.length < 4) return { erro: "A senha deve ter ao menos 4 caracteres." };

  const loginExistente = await prisma.usuario.findUnique({ where: { login } });
  if (loginExistente) return { erro: "Esse usuário já existe." };

  const barbeiro = await prisma.barbeiro.create({
    data: {
      barbeariaId: session.barbeariaId,
      nome,
      telefone: telefone || null,
      comissaoPercentual: comissao,
    },
  });

  // A foto é opcional — se o envio falhar, não deixa o barbeiro pela metade (criado, mas sem
  // login pra ele entrar no sistema). Segue criando o usuário normalmente e só avisa do problema.
  let avisoFoto: string | undefined;
  try {
    const fotoUrl = await enviarFoto(barbeiro.id, formData.get("foto"));
    if (fotoUrl) {
      await prisma.barbeiro.update({ where: { id: barbeiro.id }, data: { fotoUrl } });
    }
  } catch (e) {
    avisoFoto = e instanceof Error ? e.message : "Falha ao enviar a foto.";
  }

  await prisma.usuario.create({
    data: {
      barbeariaId: session.barbeariaId,
      nome,
      login,
      senhaHash: await hashSenha(senha),
      role: "BARBEIRO",
      barbeiroId: barbeiro.id,
    },
  });

  revalidatePath("/admin/barbeiros");
  revalidatePath("/totem");
  return avisoFoto ? { aviso: `Barbeiro criado, mas a foto não pôde ser enviada: ${avisoFoto}` } : {};
}

export async function atualizarBarbeiro(
  id: string,
  _prevState: BarbeiroState,
  formData: FormData
): Promise<BarbeiroState> {
  const session = await requireSession(["ADMIN"]);

  const nome = String(formData.get("nome") ?? "").trim();
  const telefone = String(formData.get("telefone") ?? "").trim();
  const comissao = Number(formData.get("comissao") ?? 50);
  const login = String(formData.get("login") ?? "").trim();
  const senha = String(formData.get("senha") ?? "");
  const metaFaturamentoTexto = String(formData.get("metaFaturamento") ?? "").trim();
  const metaFaturamentoCentavos = metaFaturamentoTexto ? reaisParaCentavos(metaFaturamentoTexto) : null;

  if (!nome) return { erro: "Informe o nome do barbeiro." };
  if (Number.isNaN(comissao) || comissao < 0 || comissao > 100) {
    return { erro: "Comissão deve ser um número entre 0 e 100." };
  }
  if (senha && senha.length < 4) return { erro: "A senha deve ter ao menos 4 caracteres." };

  const usuario = await prisma.usuario.findUnique({ where: { barbeiroId: id } });
  if (usuario) {
    if (!login) return { erro: "Informe um usuário de login." };
    if (login !== usuario.login) {
      const loginExistente = await prisma.usuario.findUnique({ where: { login } });
      if (loginExistente) return { erro: "Esse usuário já existe." };
    }
    await prisma.usuario.update({
      where: { id: usuario.id },
      data: {
        nome,
        login,
        ...(senha ? { senhaHash: await hashSenha(senha) } : {}),
      },
    });
  }

  await prisma.barbeiro.updateMany({
    where: { id, barbeariaId: session.barbeariaId },
    data: { nome, telefone: telefone || null, comissaoPercentual: comissao, metaFaturamentoCentavos },
  });

  revalidatePath("/admin/barbeiros");
  revalidatePath("/totem");
  return { sucesso: true };
}

export async function alternarAtivoBarbeiro(id: string, ativo: boolean) {
  const session = await requireSession(["ADMIN"]);
  await prisma.barbeiro.updateMany({ where: { id, barbeariaId: session.barbeariaId }, data: { ativo } });
  revalidatePath("/admin/barbeiros");
  revalidatePath("/totem");
}

export async function excluirBarbeiro(id: string) {
  const session = await requireSession(["ADMIN"]);

  const [temAtendimento, temPreferido, temComissao] = await Promise.all([
    prisma.atendimento.findFirst({ where: { barbeiroId: id, barbeariaId: session.barbeariaId } }),
    prisma.atendimento.findFirst({ where: { barbeiroPreferidoId: id, barbeariaId: session.barbeariaId } }),
    prisma.pagamentoComissao.findFirst({ where: { barbeiroId: id, barbeariaId: session.barbeariaId } }),
  ]);

  if (temAtendimento || temPreferido || temComissao) {
    await prisma.barbeiro.updateMany({ where: { id, barbeariaId: session.barbeariaId }, data: { ativo: false } });
  } else {
    await prisma.usuario.deleteMany({ where: { barbeiroId: id, barbeariaId: session.barbeariaId } });
    await prisma.barbeiro.deleteMany({ where: { id, barbeariaId: session.barbeariaId } });
  }

  revalidatePath("/admin/barbeiros");
  revalidatePath("/totem");
}

export async function atualizarFotoBarbeiro(
  barbeiroId: string,
  _prevState: BarbeiroState,
  formData: FormData
): Promise<BarbeiroState> {
  const session = await requireSession(["ADMIN"]);

  try {
    const fotoUrl = await enviarFoto(barbeiroId, formData.get("foto"));
    if (!fotoUrl) return { erro: "Escolha uma imagem." };
    await prisma.barbeiro.updateMany({
      where: { id: barbeiroId, barbeariaId: session.barbeariaId },
      data: { fotoUrl },
    });
  } catch (e) {
    return { erro: e instanceof Error ? e.message : "Falha ao enviar a foto." };
  }

  revalidatePath("/admin/barbeiros");
  revalidatePath("/totem");
  return {};
}

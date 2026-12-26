"use server";

import { revalidatePath } from "next/cache";
import { put } from "@vercel/blob";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/session";
import { corHexValida } from "@/lib/cor";

export type ConfiguracaoAppClienteState = { erro?: string; sucesso?: boolean };

const TAMANHO_MAXIMO_IMAGEM = 5 * 1024 * 1024;

async function enviarImagem(pasta: string, arquivo: FormDataEntryValue | null): Promise<string | undefined> {
  if (!(arquivo instanceof File) || arquivo.size === 0) return undefined;
  if (!arquivo.type.startsWith("image/")) {
    throw new Error("O arquivo precisa ser uma imagem.");
  }
  if (arquivo.size > TAMANHO_MAXIMO_IMAGEM) {
    throw new Error("A imagem deve ter no máximo 5MB.");
  }
  const blob = await put(`app-cliente/${pasta}-${Date.now()}-${arquivo.name}`, arquivo, {
    access: "public",
    addRandomSuffix: true,
  });
  return blob.url;
}

export async function obterConfiguracaoAppCliente(barbeariaId: string) {
  return prisma.configuracaoAppCliente.findUnique({ where: { barbeariaId } });
}

function revalidarAppCliente() {
  revalidatePath("/admin/configuracoes/app-cliente");
}

export async function atualizarLogoAppCliente(
  _prevState: ConfiguracaoAppClienteState,
  formData: FormData
): Promise<ConfiguracaoAppClienteState> {
  const session = await requireSession(["ADMIN"]);
  try {
    const logoUrl = await enviarImagem("logo", formData.get("logo"));
    if (!logoUrl) return { erro: "Escolha uma imagem." };
    await prisma.configuracaoAppCliente.upsert({
      where: { barbeariaId: session.barbeariaId },
      create: { barbeariaId: session.barbeariaId, logoUrl },
      update: { logoUrl },
    });
  } catch (e) {
    return { erro: e instanceof Error ? e.message : "Falha ao enviar a imagem." };
  }
  revalidarAppCliente();
  return { sucesso: true };
}

export async function removerLogoAppCliente() {
  const session = await requireSession(["ADMIN"]);
  await prisma.configuracaoAppCliente.upsert({
    where: { barbeariaId: session.barbeariaId },
    create: { barbeariaId: session.barbeariaId, logoUrl: null },
    update: { logoUrl: null },
  });
  revalidarAppCliente();
}

export async function atualizarIconeAppCliente(
  _prevState: ConfiguracaoAppClienteState,
  formData: FormData
): Promise<ConfiguracaoAppClienteState> {
  const session = await requireSession(["ADMIN"]);
  try {
    const iconeUrl = await enviarImagem("icone", formData.get("icone"));
    if (!iconeUrl) return { erro: "Escolha uma imagem." };
    await prisma.configuracaoAppCliente.upsert({
      where: { barbeariaId: session.barbeariaId },
      create: { barbeariaId: session.barbeariaId, iconeUrl },
      update: { iconeUrl },
    });
  } catch (e) {
    return { erro: e instanceof Error ? e.message : "Falha ao enviar a imagem." };
  }
  revalidarAppCliente();
  return { sucesso: true };
}

export async function removerIconeAppCliente() {
  const session = await requireSession(["ADMIN"]);
  await prisma.configuracaoAppCliente.upsert({
    where: { barbeariaId: session.barbeariaId },
    create: { barbeariaId: session.barbeariaId, iconeUrl: null },
    update: { iconeUrl: null },
  });
  revalidarAppCliente();
}

export async function atualizarCorPrincipalAppCliente(
  _prevState: ConfiguracaoAppClienteState,
  formData: FormData
): Promise<ConfiguracaoAppClienteState> {
  const session = await requireSession(["ADMIN"]);

  const corInformada = String(formData.get("corPrincipal") ?? "").trim();
  const corPrincipal = corInformada || null;
  if (corPrincipal && !corHexValida(corPrincipal)) {
    return { erro: "Cor inválida — use o seletor de cor." };
  }

  await prisma.configuracaoAppCliente.upsert({
    where: { barbeariaId: session.barbeariaId },
    create: { barbeariaId: session.barbeariaId, corPrincipal },
    update: { corPrincipal },
  });
  revalidarAppCliente();
  return { sucesso: true };
}

const CAMPO_TELA = {
  1: { imagem: "tela1ImagemUrl", titulo: "tela1Titulo", frase: "tela1Frase" },
  2: { imagem: "tela2ImagemUrl", titulo: "tela2Titulo", frase: "tela2Frase" },
  3: { imagem: "tela3ImagemUrl", titulo: "tela3Titulo", frase: "tela3Frase" },
} as const;

export async function atualizarTextoTelaAbertura(
  slot: 1 | 2 | 3,
  _prevState: ConfiguracaoAppClienteState,
  formData: FormData
): Promise<ConfiguracaoAppClienteState> {
  const session = await requireSession(["ADMIN"]);
  const campo = CAMPO_TELA[slot];

  const titulo = String(formData.get("titulo") ?? "").trim() || null;
  const frase = String(formData.get("frase") ?? "").trim() || null;

  await prisma.configuracaoAppCliente.upsert({
    where: { barbeariaId: session.barbeariaId },
    create: { barbeariaId: session.barbeariaId, [campo.titulo]: titulo, [campo.frase]: frase },
    update: { [campo.titulo]: titulo, [campo.frase]: frase },
  });
  revalidarAppCliente();
  return { sucesso: true };
}

export async function atualizarImagemTelaAbertura(
  slot: 1 | 2 | 3,
  _prevState: ConfiguracaoAppClienteState,
  formData: FormData
): Promise<ConfiguracaoAppClienteState> {
  const session = await requireSession(["ADMIN"]);
  const campo = CAMPO_TELA[slot];

  try {
    const imagemUrl = await enviarImagem(`tela${slot}`, formData.get("imagem"));
    if (!imagemUrl) return { erro: "Escolha uma imagem." };
    await prisma.configuracaoAppCliente.upsert({
      where: { barbeariaId: session.barbeariaId },
      create: { barbeariaId: session.barbeariaId, [campo.imagem]: imagemUrl },
      update: { [campo.imagem]: imagemUrl },
    });
  } catch (e) {
    return { erro: e instanceof Error ? e.message : "Falha ao enviar a imagem." };
  }
  revalidarAppCliente();
  return { sucesso: true };
}

export async function removerImagemTelaAbertura(slot: 1 | 2 | 3) {
  const session = await requireSession(["ADMIN"]);
  const campo = CAMPO_TELA[slot];
  await prisma.configuracaoAppCliente.upsert({
    where: { barbeariaId: session.barbeariaId },
    create: { barbeariaId: session.barbeariaId, [campo.imagem]: null },
    update: { [campo.imagem]: null },
  });
  revalidarAppCliente();
}

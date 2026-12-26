"use server";

import { randomBytes } from "crypto";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/session";

export type ConfigAsaasState = { erro?: string; sucesso?: boolean };

export async function salvarConfigAsaas(_prevState: ConfigAsaasState, formData: FormData): Promise<ConfigAsaasState> {
  const session = await requireSession(["ADMIN"]);

  const ambiente = String(formData.get("ambiente") ?? "SANDBOX");
  if (ambiente !== "SANDBOX" && ambiente !== "PRODUCAO") return { erro: "Ambiente inválido." };

  const apiKey = String(formData.get("apiKey") ?? "").trim();

  const barbearia = await prisma.barbearia.findUnique({
    where: { id: session.barbeariaId },
    select: { asaasWebhookToken: true },
  });

  await prisma.barbearia.update({
    where: { id: session.barbeariaId },
    data: {
      asaasAmbiente: ambiente,
      // Campo de senha vazio = "não mudar" (nunca mostramos a chave salva de volta na tela).
      ...(apiKey ? { asaasApiKey: apiKey } : {}),
      ...(barbearia?.asaasWebhookToken ? {} : { asaasWebhookToken: randomBytes(24).toString("hex") }),
    },
  });

  revalidatePath("/admin/integracoes/asaas");
  return { sucesso: true };
}

export async function gerarNovoTokenWebhookAsaas() {
  const session = await requireSession(["ADMIN"]);
  await prisma.barbearia.update({
    where: { id: session.barbeariaId },
    data: { asaasWebhookToken: randomBytes(24).toString("hex") },
  });
  revalidatePath("/admin/integracoes/asaas");
}

export type VincularAssinaturaAsaasState = { erro?: string; sucesso?: boolean };

export async function vincularAssinaturaAsaas(
  assinaturaId: string,
  _prevState: VincularAssinaturaAsaasState,
  formData: FormData
): Promise<VincularAssinaturaAsaasState> {
  const session = await requireSession(["ADMIN"]);

  const asaasSubscriptionId = String(formData.get("asaasSubscriptionId") ?? "").trim() || null;

  const assinatura = await prisma.assinatura.findFirst({
    where: { id: assinaturaId, barbeariaId: session.barbeariaId },
  });
  if (!assinatura) return { erro: "Assinatura não encontrada." };

  try {
    await prisma.assinatura.update({ where: { id: assinaturaId }, data: { asaasSubscriptionId } });
  } catch {
    return { erro: "Esse ID já está vinculado a outra assinatura." };
  }

  revalidatePath("/admin/assinaturas");
  revalidatePath("/admin/assinaturas/inadimplentes");
  revalidatePath("/admin/assinaturas/canceladas");
  return { sucesso: true };
}

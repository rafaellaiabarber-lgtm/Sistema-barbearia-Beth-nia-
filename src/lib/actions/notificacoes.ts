"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/session";

export async function marcarNotificacaoLida(id: string) {
  const session = await requireSession(["ADMIN", "BARBEIRO"]);
  if (!session.barbeiroId) return;

  await prisma.notificacaoBarbeiro.updateMany({
    where: { id, barbeariaId: session.barbeariaId, barbeiroId: session.barbeiroId },
    data: { lida: true },
  });
}

export async function marcarTodasNotificacoesLidas() {
  const session = await requireSession(["ADMIN", "BARBEIRO"]);
  if (!session.barbeiroId) return;

  await prisma.notificacaoBarbeiro.updateMany({
    where: { barbeariaId: session.barbeariaId, barbeiroId: session.barbeiroId, lida: false },
    data: { lida: true },
  });
  revalidatePath("/fila");
  revalidatePath("/minha-agenda");
  revalidatePath("/inicio");
}

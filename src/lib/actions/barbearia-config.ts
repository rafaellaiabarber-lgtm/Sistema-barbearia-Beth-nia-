"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/session";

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

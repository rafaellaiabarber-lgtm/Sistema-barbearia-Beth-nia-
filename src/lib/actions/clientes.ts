"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/session";
import { normalizarTelefone } from "@/lib/format";

export type ClienteState = { erro?: string; sucesso?: boolean };

export async function criarCliente(_prevState: ClienteState, formData: FormData): Promise<ClienteState> {
  const session = await requireSession(["ADMIN"]);

  const nome = String(formData.get("nome") ?? "").trim();
  const telefoneRaw = String(formData.get("telefone") ?? "").trim();
  const telefone = telefoneRaw ? normalizarTelefone(telefoneRaw) : null;

  if (!nome) return { erro: "Informe o nome do cliente." };

  if (telefone) {
    const existente = await prisma.cliente.findFirst({ where: { telefone, barbeariaId: session.barbeariaId } });
    if (existente) return { erro: "Já existe um cliente cadastrado com esse telefone." };
  }

  await prisma.cliente.create({ data: { barbeariaId: session.barbeariaId, nome, telefone } });

  revalidatePath("/admin/clientes");
  return { sucesso: true };
}

// Impede esse cliente de marcar horário sozinho (link público) com esse barbeiro específico —
// as opções desse barbeiro somem pra ele no agendamento, e a confirmação também recusa caso
// tente contornar isso. O admin continua podendo lançar manualmente esse cliente com esse
// barbeiro, se quiser (mesma lógica já usada pra assinatura cancelada/suspensa).
export async function bloquearClienteParaBarbeiro(clienteId: string, barbeiroId: string) {
  const session = await requireSession(["ADMIN"]);

  const [cliente, barbeiro] = await Promise.all([
    prisma.cliente.findFirst({ where: { id: clienteId, barbeariaId: session.barbeariaId } }),
    prisma.barbeiro.findFirst({ where: { id: barbeiroId, barbeariaId: session.barbeariaId } }),
  ]);
  if (!cliente || !barbeiro) return;

  await prisma.clienteBarbeiroBloqueado.upsert({
    where: { clienteId_barbeiroId: { clienteId, barbeiroId } },
    update: {},
    create: { barbeariaId: session.barbeariaId, clienteId, barbeiroId },
  });

  revalidatePath("/admin/clientes");
}

export async function desbloquearClienteParaBarbeiro(clienteId: string, barbeiroId: string) {
  const session = await requireSession(["ADMIN"]);

  await prisma.clienteBarbeiroBloqueado.deleteMany({
    where: { clienteId, barbeiroId, barbeariaId: session.barbeariaId },
  });

  revalidatePath("/admin/clientes");
}

// Perdoa antes da hora uma penalidade por cancelamento em cima da hora/falta (ver cancelarAtendimento).
export async function removerPenalidadeCliente(clienteId: string) {
  const session = await requireSession(["ADMIN"]);

  await prisma.cliente.updateMany({
    where: { id: clienteId, barbeariaId: session.barbeariaId },
    data: { bloqueadoAutoagendamentoAte: null },
  });

  revalidatePath("/admin/clientes");
}

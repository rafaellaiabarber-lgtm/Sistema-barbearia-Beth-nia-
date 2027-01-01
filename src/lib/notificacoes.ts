import "server-only";
import { prisma } from "@/lib/prisma";

// Avisa o barbeiro dentro do painel (sino no topo) — nunca gerado quando é o próprio barbeiro
// quem faz a ação, só quando outra coisa muda a agenda dele sem ele ter feito (cliente agenda
// pelo link público, admin lança/cancela/marca falta em nome dele).
export async function criarNotificacaoBarbeiro(
  barbeariaId: string,
  barbeiroId: string,
  mensagem: string,
  link?: string
) {
  await prisma.notificacaoBarbeiro.create({
    data: { barbeariaId, barbeiroId, mensagem, link: link ?? null },
  });
}

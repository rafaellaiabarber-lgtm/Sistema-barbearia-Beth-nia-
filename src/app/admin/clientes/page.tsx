import { Users } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/session";
import { TituloSecao } from "../ui/section-heading";
import { ListaClientes } from "./lista-clientes";

export default async function ClientesPage() {
  const session = await requireSession(["ADMIN"]);
  const [clientes, barbeiros] = await Promise.all([
    prisma.cliente.findMany({
      where: { barbeariaId: session.barbeariaId },
      orderBy: { criadoEm: "desc" },
      include: {
        atendimentos: {
          where: { status: "CONCLUIDO" },
          orderBy: { concluidoEm: "desc" },
          include: { servicos: true, barbeiro: true },
        },
        assinaturas: { where: { status: "ATIVA" }, include: { plano: true } },
        barbeirosBloqueados: { select: { barbeiroId: true } },
      },
    }),
    prisma.barbeiro.findMany({ where: { barbeariaId: session.barbeariaId, ativo: true }, orderBy: { nome: "asc" } }),
  ]);

  return (
    <div>
      <TituloSecao icon={Users} titulo="Clientes" brilho />
      <ListaClientes clientes={clientes} barbeiros={barbeiros.map((b) => ({ id: b.id, nome: b.nome }))} />
    </div>
  );
}

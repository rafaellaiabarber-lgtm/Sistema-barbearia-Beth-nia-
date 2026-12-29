import { Tag } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/session";
import { TituloSecao } from "../ui/section-heading";
import { NovoServicoForm } from "./novo-servico-form";
import { ServicoRow } from "./servico-row";
import { ClassificarServicosButton } from "./classificar-servicos-button";

export default async function ServicosPage() {
  const session = await requireSession(["ADMIN"]);
  const [servicos, barbeiros] = await Promise.all([
    prisma.servico.findMany({
      where: { barbeariaId: session.barbeariaId },
      orderBy: [{ ativo: "desc" }, { nome: "asc" }],
    }),
    prisma.barbeiro.findMany({
      where: { ativo: true, barbeariaId: session.barbeariaId },
      select: { comissaoPercentual: true },
    }),
  ]);
  const comissoesPadrao = barbeiros.map((b) => b.comissaoPercentual);

  return (
    <div>
      <TituloSecao icon={Tag} titulo="Serviços" brilho />

      <NovoServicoForm />

      <ClassificarServicosButton />

      <div className="space-y-2">
        {servicos.map((s) => (
          <ServicoRow key={s.id} servico={s} comissoesPadrao={comissoesPadrao} />
        ))}
      </div>
    </div>
  );
}

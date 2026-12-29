import { GraduationCap } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/session";
import { NovoMaterialForm } from "./novo-material-form";
import { MaterialRow } from "./material-row";
import { TituloSecao } from "../ui/section-heading";

export default async function TreinamentoAdminPage() {
  const session = await requireSession(["ADMIN"]);
  const materiais = await prisma.materialTreinamento.findMany({
    where: { barbeariaId: session.barbeariaId },
    orderBy: { ordem: "asc" },
  });

  return (
    <div>
      <TituloSecao
        icon={GraduationCap}
        titulo="Treinamento"
        subtitulo="Cronograma, POP, planilhas e vídeo-aulas pra quem está entrando na equipe. Todo barbeiro vê o mesmo conteúdo, na ordem que você configurar aqui."
        brilho
      />

      <NovoMaterialForm />

      <div className="space-y-2">
        {materiais.map((m, i) => (
          <MaterialRow key={m.id} material={m} primeiro={i === 0} ultimo={i === materiais.length - 1} />
        ))}
        {materiais.length === 0 && (
          <p className="text-neutral-400 dark:text-neutral-500">Nenhum material cadastrado ainda.</p>
        )}
      </div>
    </div>
  );
}

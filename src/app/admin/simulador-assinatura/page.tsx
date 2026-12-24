import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/session";
import { SimuladorWizard } from "./simulador-wizard";

export const dynamic = "force-dynamic";

function formatarPrecoCentavos(centavos: number | undefined | null): string {
  if (!centavos) return "";
  return (centavos / 100).toFixed(2).replace(".", ",");
}

export default async function SimuladorAssinaturaPage() {
  const session = await requireSession(["ADMIN"]);

  const [servicos, totalProfissionais] = await Promise.all([
    prisma.servico.findMany({
      where: { ativo: true, barbeariaId: session.barbeariaId },
      select: { nome: true, precoCentavos: true },
    }),
    prisma.barbeiro.count({ where: { ativo: true, barbeariaId: session.barbeariaId } }),
  ]);

  function encontrarServico(incluir: string[], excluir: string[] = []) {
    return servicos.find((s) => {
      const nome = s.nome.toLowerCase();
      return incluir.every((termo) => nome.includes(termo)) && !excluir.some((termo) => nome.includes(termo));
    });
  }

  const servicoCorte = encontrarServico(["corte"], ["barba"]);
  const servicoBarba = encontrarServico(["barba"], ["corte"]);
  const servicoCombo = encontrarServico(["corte", "barba"]);

  return (
    <div>
      <h1 className="text-2xl font-bold mb-1">Simulador de Assinatura</h1>
      <p className="text-neutral-500 dark:text-neutral-400 text-sm mb-6">
        Cinco passos para projetar quanto a assinatura pode aumentar seu faturamento e ocupação.
      </p>

      <SimuladorWizard
        precoCorteInicial={formatarPrecoCentavos(servicoCorte?.precoCentavos)}
        precoBarbaInicial={formatarPrecoCentavos(servicoBarba?.precoCentavos)}
        precoComboInicial={formatarPrecoCentavos(servicoCombo?.precoCentavos)}
        profissionaisInicial={totalProfissionais > 0 ? String(totalProfissionais) : "1"}
      />
    </div>
  );
}

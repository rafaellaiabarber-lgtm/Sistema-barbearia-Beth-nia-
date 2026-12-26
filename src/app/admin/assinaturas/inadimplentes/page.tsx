import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/session";
import { competenciaAtual } from "@/lib/assinaturas";
import { contarAssinaturasPorCategoria } from "@/lib/actions/assinaturas";
import { ListaAssinaturas } from "../lista-assinaturas";
import { AssinaturasTabs } from "../assinaturas-tabs";

function paraCampoData(data: Date) {
  return data.toISOString().slice(0, 10);
}

export default async function InadimplentesPage() {
  const session = await requireSession(["ADMIN"]);
  const competencia = competenciaAtual();
  const hoje = paraCampoData(new Date());

  const [assinaturas, planosAtivos, contagens] = await Promise.all([
    prisma.assinatura.findMany({
      where: { barbeariaId: session.barbeariaId, status: "ATIVA", situacaoAcesso: { not: "LIBERADO" } },
      include: {
        cliente: true,
        plano: true,
        barbeiro: true,
        pagamentos: { orderBy: { competencia: "desc" } },
      },
      orderBy: [{ cliente: { nome: "asc" } }],
    }),
    prisma.plano.findMany({ where: { ativo: true, barbeariaId: session.barbeariaId }, orderBy: { nome: "asc" } }),
    contarAssinaturasPorCategoria(session.barbeariaId),
  ]);

  const linhas = assinaturas.map((a) => {
    const pagamentoAtual = a.pagamentos.find((p) => p.competencia === competencia);
    const pago = !!pagamentoAtual;
    const outrosPagamentos = a.pagamentos.filter((p) => p.competencia !== competencia);
    return { assinatura: a, pagamentoAtual, pago, outrosPagamentos, inadimplente: true, vencendo: false };
  });

  return (
    <div>
      <h1 className="text-2xl font-bold mb-2">Assinaturas</h1>
      <AssinaturasTabs aba="inadimplentes" contagens={contagens} />
      <p className="text-neutral-400 dark:text-neutral-500 text-sm mb-4">
        Assinantes com pagamento atrasado ou bloqueados manualmente — o autoagendamento deles fica travado até
        liberar.
      </p>
      <ListaAssinaturas linhas={linhas} competencia={competencia} hoje={hoje} planos={planosAtivos} mostrarResumo={false} />
    </div>
  );
}

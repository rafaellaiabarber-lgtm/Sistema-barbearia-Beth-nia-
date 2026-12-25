import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/session";
import { formatarReais } from "@/lib/format";
import { calcularIntervalo } from "@/lib/periodo";
import { competenciaAtual } from "@/lib/assinaturas";
import { NovoPlanoForm } from "./novo-plano-form";
import { PlanoRow } from "./plano-row";
import { PlanoLink } from "./plano-link";
import { Valor } from "../../valor";

function formatarPercentual(valor: number | null) {
  if (valor === null) return "—";
  return `${valor.toFixed(0)}%`;
}

export default async function PlanosPage() {
  const session = await requireSession(["ADMIN"]);
  const agora = new Date();
  const mes = calcularIntervalo("mes", agora);
  const competencia = competenciaAtual(agora);

  const [planos, servicosAtivos] = await Promise.all([
    prisma.plano.findMany({
      where: { barbeariaId: session.barbeariaId },
      orderBy: [{ ativo: "desc" }, { nome: "asc" }],
      include: {
        assinaturas: {
          include: {
            cliente: true,
            pagamentos: { where: { competencia } },
          },
        },
        servicosInclusos: { select: { id: true } },
      },
    }),
    prisma.servico.findMany({
      where: { ativo: true, barbeariaId: session.barbeariaId },
      orderBy: { nome: "asc" },
      select: { id: true, nome: true },
    }),
  ]);

  const clienteIdsAtivos = planos.flatMap((p) =>
    p.assinaturas.filter((a) => a.status === "ATIVA").map((a) => a.clienteId)
  );

  const atendimentosAssinantesMes = clienteIdsAtivos.length
    ? await prisma.atendimento.findMany({
        where: {
          barbeariaId: session.barbeariaId,
          status: "CONCLUIDO",
          concluidoEm: { gte: mes.inicio, lte: mes.fim },
          clienteId: { in: clienteIdsAtivos },
        },
        include: { servicos: true, barbeiro: true },
      })
    : [];

  const usoPorCliente = new Map<string, { qtd: number; custoCentavos: number; comissaoCentavos: number }>();
  for (const a of atendimentosAssinantesMes) {
    if (!a.barbeiro) continue;
    const atual = usoPorCliente.get(a.clienteId) ?? { qtd: 0, custoCentavos: 0, comissaoCentavos: 0 };
    atual.qtd += 1;
    for (const s of a.servicos) {
      atual.custoCentavos += s.custoCentavos;
      atual.comissaoCentavos += Math.round(
        (s.precoCentavos * (s.comissaoPercentual ?? a.barbeiro.comissaoPercentual)) / 100
      );
    }
    usoPorCliente.set(a.clienteId, atual);
  }

  const planosComMetricas = planos.map((p) => {
    const ativas = p.assinaturas.filter((a) => a.status === "ATIVA");
    const canceladasTotal = p.assinaturas.filter((a) => a.status === "CANCELADA").length;
    const novasNoMes = p.assinaturas.filter((a) => a.criadoEm >= mes.inicio).length;
    const canceladasNoMes = p.assinaturas.filter(
      (a) => a.canceladaEm && a.canceladaEm >= mes.inicio && a.canceladaEm <= mes.fim
    ).length;
    const ativosInicioMes = p.assinaturas.filter(
      (a) => a.criadoEm < mes.inicio && (a.status === "ATIVA" || (a.canceladaEm && a.canceladaEm >= mes.inicio))
    ).length;
    const churn = ativosInicioMes > 0 ? (canceladasNoMes / ativosInicioMes) * 100 : null;

    const mrrCentavos = ativas.length * p.precoCentavos;
    const inadimplentesQtd = ativas.filter((a) => a.situacaoAcesso !== "LIBERADO").length;

    let custoTotalCentavos = 0;
    let comissaoTotalCentavos = 0;
    let atendimentosTotal = 0;
    const assinantesDetalhe = ativas
      .map((a) => {
        const uso = usoPorCliente.get(a.clienteId) ?? { qtd: 0, custoCentavos: 0, comissaoCentavos: 0 };
        custoTotalCentavos += uso.custoCentavos;
        comissaoTotalCentavos += uso.comissaoCentavos;
        atendimentosTotal += uso.qtd;
        return { nome: a.cliente.nome, qtd: uso.qtd };
      })
      .sort((a, b) => b.qtd - a.qtd);

    const custoMedioPorAssinante = ativas.length > 0 ? Math.round(custoTotalCentavos / ativas.length) : 0;
    const rentabilidadeCentavos = mrrCentavos - custoTotalCentavos - comissaoTotalCentavos;
    const utilizacaoPercentual =
      ativas.length > 0 && p.servicosIncluidosPorMes > 0
        ? (atendimentosTotal / (ativas.length * p.servicosIncluidosPorMes)) * 100
        : null;

    return {
      plano: p,
      ativosQtd: ativas.length,
      canceladasTotal,
      novasNoMes,
      churn,
      mrrCentavos,
      inadimplentesQtd,
      custoMedioPorAssinante,
      rentabilidadeCentavos,
      utilizacaoPercentual,
      assinantesDetalhe,
    };
  });

  const mrrTotalCentavos = planosComMetricas.reduce((s, p) => s + p.mrrCentavos, 0);
  const ativosTotal = planosComMetricas.reduce((s, p) => s + p.ativosQtd, 0);
  const inadimplentesTotal = planosComMetricas.reduce((s, p) => s + p.inadimplentesQtd, 0);
  const canceladasNoMesTotal = planos.reduce(
    (s, p) =>
      s + p.assinaturas.filter((a) => a.canceladaEm && a.canceladaEm >= mes.inicio && a.canceladaEm <= mes.fim).length,
    0
  );
  const ativosInicioMesTotal = planos.reduce(
    (s, p) =>
      s +
      p.assinaturas.filter(
        (a) => a.criadoEm < mes.inicio && (a.status === "ATIVA" || (a.canceladaEm && a.canceladaEm >= mes.inicio))
      ).length,
    0
  );
  const churnGeral = ativosInicioMesTotal > 0 ? (canceladasNoMesTotal / ativosInicioMesTotal) * 100 : null;

  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">Planos de assinatura</h1>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-5 shadow-sm">
          <p className="text-neutral-500 dark:text-neutral-400 text-sm">Receita recorrente (MRR)</p>
          <p className="text-2xl font-bold text-orange-600 dark:text-orange-400"><Valor>{formatarReais(mrrTotalCentavos)}</Valor></p>
        </div>
        <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-5 shadow-sm">
          <p className="text-neutral-500 dark:text-neutral-400 text-sm">Assinantes ativos</p>
          <p className="text-2xl font-bold text-orange-600 dark:text-orange-400">{ativosTotal}</p>
        </div>
        <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-5 shadow-sm">
          <p className="text-neutral-500 dark:text-neutral-400 text-sm">Inadimplentes</p>
          <p className={`text-2xl font-bold ${inadimplentesTotal > 0 ? "text-red-600" : "text-green-600"}`}>
            {inadimplentesTotal}
          </p>
        </div>
        <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-5 shadow-sm">
          <p className="text-neutral-500 dark:text-neutral-400 text-sm">Churn (mês)</p>
          <p className="text-2xl font-bold text-orange-600 dark:text-orange-400">{formatarPercentual(churnGeral)}</p>
        </div>
      </div>

      <NovoPlanoForm servicos={servicosAtivos} />

      <div className="space-y-4">
        {planosComMetricas.map((m) => (
          <div key={m.plano.id} className="space-y-2">
            <PlanoRow
              plano={m.plano}
              servicos={servicosAtivos}
              servicosInclusosIds={m.plano.servicosInclusos.map((s) => s.id)}
            />

            <div
              className={`bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-4 shadow-sm ${
                !m.plano.ativo ? "opacity-50" : ""
              }`}
            >
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-3">
                <div>
                  <p className="text-neutral-400 dark:text-neutral-500 text-xs">Clientes ativos</p>
                  <p className="font-semibold">{m.ativosQtd}</p>
                </div>
                <div>
                  <p className="text-neutral-400 dark:text-neutral-500 text-xs">Clientes cancelados</p>
                  <p className="font-semibold">{m.canceladasTotal}</p>
                </div>
                <div>
                  <p className="text-neutral-400 dark:text-neutral-500 text-xs">Novas assinaturas (mês)</p>
                  <p className="font-semibold">{m.novasNoMes}</p>
                </div>
                <div>
                  <p className="text-neutral-400 dark:text-neutral-500 text-xs">Churn (mês)</p>
                  <p className="font-semibold">{formatarPercentual(m.churn)}</p>
                </div>
                <div>
                  <p className="text-neutral-400 dark:text-neutral-500 text-xs">Receita recorrente (MRR)</p>
                  <p className="font-semibold text-orange-600 dark:text-orange-400"><Valor>{formatarReais(m.mrrCentavos)}</Valor></p>
                </div>
                <div>
                  <p className="text-neutral-400 dark:text-neutral-500 text-xs">Inadimplência</p>
                  <p className={`font-semibold ${m.inadimplentesQtd > 0 ? "text-red-600" : "text-green-600"}`}>
                    {m.inadimplentesQtd}
                  </p>
                </div>
                <div>
                  <p className="text-neutral-400 dark:text-neutral-500 text-xs">Custo médio/assinante (mês)</p>
                  <p className="font-semibold"><Valor>{formatarReais(m.custoMedioPorAssinante)}</Valor></p>
                </div>
                <div>
                  <p className="text-neutral-400 dark:text-neutral-500 text-xs">Rentabilidade (mês)</p>
                  <p className={`font-semibold ${m.rentabilidadeCentavos < 0 ? "text-red-600" : "text-green-600"}`}>
                    <Valor>{formatarReais(m.rentabilidadeCentavos)}</Valor>
                  </p>
                </div>
              </div>

              <details>
                <summary className="cursor-pointer text-sm text-orange-600 dark:text-orange-400 hover:underline select-none">
                  Utilização do plano — {formatarPercentual(m.utilizacaoPercentual)}
                  {m.utilizacaoPercentual !== null ? "" : " (sem assinantes ativos)"}
                </summary>
                <div className="mt-3 space-y-1">
                  {m.assinantesDetalhe.map((s, i) => (
                    <div key={`${s.nome}-${i}`} className="flex items-center justify-between text-sm py-1">
                      <span>{s.nome}</span>
                      <span className="text-neutral-500 dark:text-neutral-400">
                        {s.qtd} de {m.plano.servicosIncluidosPorMes} serviço(s) usados
                      </span>
                    </div>
                  ))}
                  {m.assinantesDetalhe.length === 0 && (
                    <p className="text-neutral-400 dark:text-neutral-500 text-sm">Nenhum assinante ativo neste plano.</p>
                  )}
                </div>
              </details>

              {m.plano.ativo && (
                <div className="mt-3 pt-3 border-t border-neutral-200 dark:border-neutral-800">
                  <PlanoLink plano={m.plano} editavel />
                </div>
              )}
            </div>
          </div>
        ))}
        {planosComMetricas.length === 0 && <p className="text-neutral-400 dark:text-neutral-500">Nenhum plano cadastrado ainda.</p>}
      </div>
    </div>
  );
}

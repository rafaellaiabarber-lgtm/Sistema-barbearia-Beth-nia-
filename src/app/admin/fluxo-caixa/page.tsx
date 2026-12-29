import { ArrowLeftRight, ArrowUpCircle, ArrowDownCircle, Wallet } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/session";
import { formatarReais } from "@/lib/format";
import { type Periodo, calcularIntervalo, validarPeriodo } from "@/lib/periodo";
import { TituloSecao } from "../ui/section-heading";
import { CartaoEstatistica } from "../ui/stat-card";
import { FiltroRelatorio } from "../filtro-relatorio";
import { GraficoBarras } from "../grafico-barras";
import { Valor } from "../../valor";

function chaveDia(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function formatarChaveDia(chave: string) {
  const [, mes, dia] = chave.split("-");
  return `${dia}/${mes}`;
}

export default async function FluxoCaixaPage({
  searchParams,
}: {
  searchParams: Promise<{
    periodo?: string;
    dataInicio?: string;
    dataFim?: string;
    barbeiroId?: string;
  }>;
}) {
  const session = await requireSession(["ADMIN"]);
  const { periodo: periodoParam, dataInicio, dataFim, barbeiroId } = await searchParams;
  const periodo: Periodo = validarPeriodo(periodoParam, "mes");
  const { inicio, fim } = calcularIntervalo(periodo, new Date(), { dataInicio, dataFim });

  const [atendimentos, movimentos, servicos, barbeiros] = await Promise.all([
    prisma.atendimento.findMany({
      where: {
        barbeariaId: session.barbeariaId,
        status: "CONCLUIDO",
        concluidoEm: { gte: inicio, lte: fim },
        ...(barbeiroId ? { barbeiroId } : {}),
      },
    }),
    prisma.movimentoCaixa.findMany({
      where: { criadoEm: { gte: inicio, lte: fim }, barbeariaId: session.barbeariaId },
    }),
    prisma.servico.findMany({ where: { barbeariaId: session.barbeariaId }, orderBy: { nome: "asc" } }),
    prisma.barbeiro.findMany({ where: { barbeariaId: session.barbeariaId }, orderBy: { nome: "asc" } }),
  ]);

  const porDia = new Map<string, { entradas: number; saidas: number }>();

  for (const a of atendimentos) {
    const chave = chaveDia(a.concluidoEm!);
    const atual = porDia.get(chave) ?? { entradas: 0, saidas: 0 };
    atual.entradas += a.precoTotalCentavos;
    porDia.set(chave, atual);
  }
  for (const m of movimentos) {
    const chave = chaveDia(m.criadoEm);
    const atual = porDia.get(chave) ?? { entradas: 0, saidas: 0 };
    if (m.tipo === "ENTRADA") atual.entradas += m.valorCentavos;
    else atual.saidas += m.valorCentavos;
    porDia.set(chave, atual);
  }

  const dias = [...porDia.entries()].sort(([a], [b]) => (a < b ? -1 : 1));

  const linhas = dias.reduce<{ chave: string; entradas: number; saidas: number; saldoDia: number; saldoAcumulado: number }[]>(
    (acc, [chave, { entradas, saidas }]) => {
      const saldoAnterior = acc.length > 0 ? acc[acc.length - 1].saldoAcumulado : 0;
      acc.push({ chave, entradas, saidas, saldoDia: entradas - saidas, saldoAcumulado: saldoAnterior + (entradas - saidas) });
      return acc;
    },
    []
  );

  const totalEntradasCentavos = linhas.reduce((s, l) => s + l.entradas, 0);
  const totalSaidasCentavos = linhas.reduce((s, l) => s + l.saidas, 0);
  const saldoPeriodoCentavos = totalEntradasCentavos - totalSaidasCentavos;

  const dadosGrafico = linhas.map((l) => ({ label: formatarChaveDia(l.chave), valor: l.entradas - l.saidas }));

  return (
    <div>
      <TituloSecao icon={ArrowLeftRight} titulo="Fluxo" destaque="de caixa" brilho />

      <FiltroRelatorio
        basePath="/admin/fluxo-caixa"
        periodo={periodo}
        dataInicio={dataInicio}
        dataFim={dataFim}
        barbeiroId={barbeiroId}
        servicos={servicos}
        barbeiros={barbeiros}
        mostrarServico={false}
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
        <CartaoEstatistica
          icon={ArrowUpCircle}
          label="Total de entradas"
          valor={<Valor>{formatarReais(totalEntradasCentavos)}</Valor>}
          gradienteDe="var(--verde-esmeralda)"
          gradienteAte="var(--color-emerald-700)"
        />
        <CartaoEstatistica
          icon={ArrowDownCircle}
          label="Total de saídas"
          valor={<Valor>{formatarReais(totalSaidasCentavos)}</Valor>}
          gradienteDe="var(--vermelho-premium)"
          gradienteAte="var(--color-red-800)"
        />
        <CartaoEstatistica
          icon={Wallet}
          label="Saldo do período"
          valor={<Valor>{formatarReais(saldoPeriodoCentavos)}</Valor>}
          gradienteDe={saldoPeriodoCentavos < 0 ? "var(--vermelho-premium)" : "var(--dourado-claro)"}
          gradienteAte={saldoPeriodoCentavos < 0 ? "var(--color-red-800)" : "var(--color-orange-700)"}
        />
      </div>

      {linhas.length > 0 && (
        <div className="cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-5 shadow-sm mb-8">
          <h2 className="text-sm font-semibold text-neutral-700 dark:text-neutral-200 mb-4">Saldo diário (entradas − saídas)</h2>
          <GraficoBarras dados={dadosGrafico} />
        </div>
      )}

      <h2 className="text-lg font-semibold mb-3">Detalhamento por dia</h2>
      {linhas.length === 0 ? (
        <p className="text-neutral-400 dark:text-neutral-500">Nenhum lançamento no período.</p>
      ) : (
        <div className="space-y-2">
          {linhas.map((l) => (
            <div
              key={l.chave}
              className="flex flex-wrap items-center justify-between gap-3 cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-4 shadow-sm"
            >
              <p className="font-medium">{formatarChaveDia(l.chave)}</p>
              <div className="flex items-center gap-6 text-sm">
                <span className="text-green-600 font-semibold">+<Valor>{formatarReais(l.entradas)}</Valor></span>
                <span className="text-red-600 font-semibold">-<Valor>{formatarReais(l.saidas)}</Valor></span>
                <span className="text-neutral-500 dark:text-neutral-400">
                  saldo acumulado:{" "}
                  <span className={`font-semibold ${l.saldoAcumulado < 0 ? "text-red-600" : "text-neutral-700 dark:text-neutral-200"}`}>
                    <Valor>{formatarReais(l.saldoAcumulado)}</Valor>
                  </span>
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

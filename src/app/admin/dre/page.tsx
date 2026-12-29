import { ClipboardList } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { formatarReais } from "@/lib/format";
import { type Periodo, calcularIntervalo, validarPeriodo } from "@/lib/periodo";
import { comissaoServicos, comissaoProdutos } from "@/lib/comissao";
import { requireSession } from "@/lib/session";
import { TituloSecao } from "../ui/section-heading";
import { FiltroRelatorio } from "../filtro-relatorio";
import { Valor } from "../../valor";

export default async function DrePage({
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

  const [atendimentos, movimentos, servicos, barbeiros, configuracaoFinanceira, vendasProduto] = await Promise.all([
    prisma.atendimento.findMany({
      where: {
        barbeariaId: session.barbeariaId,
        status: "CONCLUIDO",
        concluidoEm: { gte: inicio, lte: fim },
        ...(barbeiroId ? { barbeiroId } : {}),
      },
      include: { barbeiro: true, servicos: true },
    }),
    prisma.movimentoCaixa.findMany({
      where: { barbeariaId: session.barbeariaId, criadoEm: { gte: inicio, lte: fim } },
    }),
    prisma.servico.findMany({ where: { barbeariaId: session.barbeariaId }, orderBy: { nome: "asc" } }),
    prisma.barbeiro.findMany({ where: { barbeariaId: session.barbeariaId }, orderBy: { nome: "asc" } }),
    prisma.configuracaoFinanceira.findUnique({ where: { barbeariaId: session.barbeariaId } }),
    prisma.vendaProduto.findMany({
      where: {
        barbeariaId: session.barbeariaId,
        criadoEm: { gte: inicio, lte: fim },
        ...(barbeiroId ? { barbeiroId } : {}),
      },
    }),
  ]);

  const faturamentoAtendimentosCentavos = atendimentos.reduce((s, a) => s + a.precoTotalCentavos, 0);
  const entradasManuaisCentavos = movimentos
    .filter((m) => m.tipo === "ENTRADA")
    .reduce((s, m) => s + m.valorCentavos, 0);
  const receitaBrutaCentavos = faturamentoAtendimentosCentavos + entradasManuaisCentavos;

  const custoServicosCentavos = atendimentos.reduce(
    (s, a) => s + a.servicos.reduce((soma, serv) => soma + serv.custoCentavos, 0),
    0
  );
  const comissoesCentavos =
    atendimentos.reduce((s, a) => s + (a.barbeiro ? comissaoServicos(a.servicos, a.barbeiro.comissaoPercentual) : 0), 0) +
    comissaoProdutos(vendasProduto);

  const despesasPorCategoria = new Map<string, number>();
  for (const m of movimentos) {
    if (m.tipo !== "SAIDA") continue;
    const chave = m.categoria ?? "OUTRA";
    despesasPorCategoria.set(chave, (despesasPorCategoria.get(chave) ?? 0) + m.valorCentavos);
  }
  // Taxa de cartão: se houver um percentual configurado, deduz automaticamente uma estimativa
  // sobre o faturamento pago no cartão no período — não depende de lançar manualmente cada
  // taxa cobrada pela maquininha. Sem percentual configurado, usa as saídas manuais categorizadas
  // como "Taxa de cartão" (comportamento anterior).
  const cartaoTotalCentavos =
    atendimentos.filter((a) => a.formaPagamento === "CARTAO").reduce((s, a) => s + a.precoTotalCentavos, 0) +
    movimentos
      .filter((m) => m.tipo === "ENTRADA" && m.formaPagamento === "CARTAO")
      .reduce((s, m) => s + m.valorCentavos, 0);
  const taxaCartaoPercentualX100 = configuracaoFinanceira?.taxaCartaoPercentualX100 ?? null;

  const impostosCentavos = despesasPorCategoria.get("IMPOSTO") ?? 0;
  const taxaCartaoCentavos =
    taxaCartaoPercentualX100 !== null
      ? Math.round((cartaoTotalCentavos * taxaCartaoPercentualX100) / 10000)
      : (despesasPorCategoria.get("TAXA_CARTAO") ?? 0);
  const despesasFixasCentavos = despesasPorCategoria.get("FIXA") ?? 0;
  const despesasVariaveisCentavos = despesasPorCategoria.get("VARIAVEL") ?? 0;
  const proLaboreCentavos = despesasPorCategoria.get("PRO_LABORE") ?? 0;
  const outrasDespesasCentavos = despesasPorCategoria.get("OUTRA") ?? 0;

  const receitaLiquidaCentavos = receitaBrutaCentavos - impostosCentavos;
  const lucroLiquidoCentavos =
    receitaLiquidaCentavos -
    custoServicosCentavos -
    comissoesCentavos -
    taxaCartaoCentavos -
    despesasFixasCentavos -
    despesasVariaveisCentavos -
    proLaboreCentavos -
    outrasDespesasCentavos;

  const margemPercentual =
    receitaBrutaCentavos > 0 ? ((lucroLiquidoCentavos / receitaBrutaCentavos) * 100).toFixed(1) : "0,0";

  const linhas: { label: string; valorCentavos: number; destaque?: boolean; subtotal?: boolean }[] = [
    { label: "Receita bruta", valorCentavos: receitaBrutaCentavos },
    { label: "(-) Impostos", valorCentavos: -impostosCentavos },
    { label: "= Receita líquida", valorCentavos: receitaLiquidaCentavos, subtotal: true },
    { label: "(-) Custo dos serviços", valorCentavos: -custoServicosCentavos },
    { label: "(-) Comissões", valorCentavos: -comissoesCentavos },
    { label: "(-) Taxa de cartão", valorCentavos: -taxaCartaoCentavos },
    { label: "(-) Despesas fixas", valorCentavos: -despesasFixasCentavos },
    { label: "(-) Despesas variáveis", valorCentavos: -despesasVariaveisCentavos },
    { label: "(-) Pró-labore", valorCentavos: -proLaboreCentavos },
    { label: "(-) Outras despesas", valorCentavos: -outrasDespesasCentavos },
    { label: "= Lucro líquido", valorCentavos: lucroLiquidoCentavos, destaque: true },
  ];

  return (
    <div>
      <TituloSecao icon={ClipboardList} titulo="DRE" destaque="simplificada" brilho />

      <FiltroRelatorio
        basePath="/admin/dre"
        periodo={periodo}
        dataInicio={dataInicio}
        dataFim={dataFim}
        barbeiroId={barbeiroId}
        servicos={servicos}
        barbeiros={barbeiros}
        mostrarServico={false}
      />

      <div className="cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl shadow-sm overflow-hidden mb-6">
        {linhas.map((l) => (
          <div
            key={l.label}
            className={`flex items-center justify-between px-5 py-3 text-sm ${
              l.subtotal ? "bg-neutral-50 dark:bg-black font-semibold border-t border-b border-black/5 dark:border-white/10" : ""
            } ${l.destaque ? "bg-orange-50 dark:bg-orange-950 font-bold text-base" : ""} ${
              !l.subtotal && !l.destaque ? "border-b border-black/5 dark:border-white/10 last:border-b-0" : ""
            }`}
          >
            <span className={l.destaque ? "text-orange-900 dark:text-orange-200" : "text-neutral-700 dark:text-neutral-200"}>{l.label}</span>
            <span
              className={
                l.destaque
                  ? l.valorCentavos < 0
                    ? "text-red-600"
                    : "text-orange-700"
                  : l.valorCentavos < 0
                    ? "text-red-500"
                    : "text-neutral-800 dark:text-neutral-100"
              }
            >
              <Valor>{formatarReais(l.valorCentavos)}</Valor>
            </span>
          </div>
        ))}
      </div>

      <div className="cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-5 shadow-sm">
        <p className="text-neutral-500 dark:text-neutral-400 text-sm">Margem líquida no período</p>
        <p className={`text-2xl font-bold ${lucroLiquidoCentavos < 0 ? "text-red-600" : "text-orange-600 dark:text-[var(--dourado)]"}`}>
          {margemPercentual}%
        </p>
      </div>

      <p className="text-neutral-400 dark:text-neutral-500 text-xs mt-6">
        Custo dos serviços e comissões são calculados sobre os atendimentos concluídos no período.
        {taxaCartaoPercentualX100 !== null
          ? ` Taxa de cartão é uma estimativa (${(taxaCartaoPercentualX100 / 100).toFixed(2).replace(".", ",")}% sobre o faturamento pago no cartão), configurável em Financeiro.`
          : " Configure o percentual da taxa de cartão em Financeiro pra ela ser descontada automaticamente aqui."}{" "}
        As demais categorias vêm dos lançamentos de saída registrados no Caixa (manuais ou de contas a pagar
        marcadas como pagas — uma conta pendente não entra nessa conta até ser paga).
      </p>
    </div>
  );
}

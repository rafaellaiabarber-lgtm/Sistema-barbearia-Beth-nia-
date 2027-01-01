import { BarChart3 } from "lucide-react";
import { requireSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { formatarReais } from "@/lib/format";
import { calcularIntervalo, intervaloAnterior, semanaDoMes } from "@/lib/periodo";
import { comissaoServicos, comissaoProdutos } from "@/lib/comissao";
import { calcularPrevisao } from "@/lib/gerente-virtual";
import { media, classeComparativo } from "@/lib/indicadores";
import { TituloSecao } from "../../admin/ui/section-heading";
import { Valor } from "../../valor";
import { EvolucaoSemanal } from "../evolucao-semanal";

type ServicoAtendimento = {
  servicoId: string;
  precoCentavos: number;
  precoComissaoCentavos?: number | null;
  comissaoPercentual: number | null;
};
type AtendimentoLinha = {
  precoTotalCentavos: number;
  cobertoPorAssinatura: boolean;
  concluidoEm: Date | null;
  servicos: ServicoAtendimento[];
  cliente?: { id: string; criadoEm: Date };
};
type VendaProdutoLinha = { quantidade: number; totalCentavos: number; comissaoPercentual: number | null };

function calcularLinha(
  atendimentos: AtendimentoLinha[],
  vendasProduto: VendaProdutoLinha[],
  categoriaPorServicoId: Map<string, string>,
  comissaoPercentual: number,
  inicioPeriodo?: Date
) {
  let faturamentoServicosCentavos = 0;
  let comissaoCentavos = 0;
  let qtdExtras = 0;
  const clientesUnicosMap = new Map<string, Date>();
  for (const a of atendimentos) {
    faturamentoServicosCentavos += a.precoTotalCentavos;
    if (!a.cobertoPorAssinatura) comissaoCentavos += comissaoServicos(a.servicos, comissaoPercentual);
    for (const s of a.servicos) {
      if (categoriaPorServicoId.get(s.servicoId) === "EXTRA") qtdExtras += 1;
    }
    if (a.cliente && !clientesUnicosMap.has(a.cliente.id)) clientesUnicosMap.set(a.cliente.id, a.cliente.criadoEm);
  }
  const qtdProdutos = vendasProduto.reduce((s, v) => s + v.quantidade, 0);
  // Faturamento total do barbeiro inclui venda de produto — igual à conta de Minhas Metas,
  // senão os dois painéis mostram números diferentes pro mesmo mês e confundem o barbeiro.
  const faturamentoProdutosCentavos = vendasProduto.reduce((s, v) => s + v.totalCentavos, 0);
  comissaoCentavos += comissaoProdutos(vendasProduto);

  let clientesNovos = 0;
  if (inicioPeriodo) {
    for (const criadoEm of clientesUnicosMap.values()) {
      if (criadoEm >= inicioPeriodo) clientesNovos += 1;
    }
  }

  const qtd = atendimentos.length;
  return {
    qtd,
    faturamentoCentavos: faturamentoServicosCentavos + faturamentoProdutosCentavos,
    comissaoCentavos,
    qtdExtras,
    qtdProdutos,
    // Ticket médio é por atendimento — só a parte de serviço, não mistura com venda de produto avulsa.
    ticketMedioCentavos: qtd > 0 ? Math.round(faturamentoServicosCentavos / qtd) : 0,
    taxaExtras: qtd > 0 ? (qtdExtras / qtd) * 100 : 0,
    taxaProdutos: qtd > 0 ? (qtdProdutos / qtd) * 100 : 0,
    clientesUnicos: clientesUnicosMap.size,
    clientesNovos,
    clientesRecorrentes: clientesUnicosMap.size - clientesNovos,
  };
}

function variacaoTexto(atual: number, anterior: number) {
  if (anterior <= 0) return atual > 0 ? "novo" : "—";
  const variacao = ((atual - anterior) / anterior) * 100;
  const sinal = variacao >= 0 ? "+" : "";
  return `${sinal}${variacao.toFixed(0)}%`;
}

export default async function MeuDesempenhoPage() {
  const session = await requireSession(["ADMIN", "BARBEIRO"]);

  if (!session.barbeiroId) {
    return (
      <div className="p-4 md:p-8">
        <TituloSecao icon={BarChart3} titulo="Meu desempenho" brilho />
        <p className="text-neutral-500 dark:text-neutral-400">Essa área é pessoal de cada barbeiro.</p>
      </div>
    );
  }

  const agora = new Date();
  const mesAtual = calcularIntervalo("mes", agora);
  const mesAnterior = intervaloAnterior("mes", mesAtual.inicio, mesAtual.fim);

  const [barbeiro, servicos, atendimentosAmbosMeses, vendasAmbosMeses, barbeirosAtivos, atendimentosTimeMes, vendasTimeMes] =
    await Promise.all([
      prisma.barbeiro.findUnique({ where: { id: session.barbeiroId } }),
      prisma.servico.findMany({ where: { barbeariaId: session.barbeariaId }, select: { id: true, categoria: true } }),
      prisma.atendimento.findMany({
        where: {
          barbeariaId: session.barbeariaId,
          barbeiroId: session.barbeiroId,
          status: "CONCLUIDO",
          concluidoEm: { gte: mesAnterior.inicio, lte: mesAtual.fim },
        },
        include: { servicos: true, cliente: { select: { id: true, criadoEm: true } } },
      }),
      prisma.vendaProduto.findMany({
        where: {
          barbeariaId: session.barbeariaId,
          barbeiroId: session.barbeiroId,
          criadoEm: { gte: mesAnterior.inicio, lte: mesAtual.fim },
        },
      }),
      prisma.barbeiro.findMany({ where: { ativo: true, barbeariaId: session.barbeariaId }, select: { id: true, comissaoPercentual: true } }),
      prisma.atendimento.findMany({
        where: { barbeariaId: session.barbeariaId, status: "CONCLUIDO", concluidoEm: { gte: mesAtual.inicio, lte: mesAtual.fim } },
        include: { barbeiro: true, servicos: true },
      }),
      prisma.vendaProduto.findMany({ where: { barbeariaId: session.barbeariaId, criadoEm: { gte: mesAtual.inicio, lte: mesAtual.fim } } }),
    ]);

  const categoriaPorServicoId = new Map(servicos.map((s) => [s.id, s.categoria]));
  const comissaoPercentual = barbeiro?.comissaoPercentual ?? 0;

  const atendimentosAtual = atendimentosAmbosMeses.filter((a) => a.concluidoEm && a.concluidoEm >= mesAtual.inicio);
  const atendimentosAnterior = atendimentosAmbosMeses.filter(
    (a) => a.concluidoEm && a.concluidoEm >= mesAnterior.inicio && a.concluidoEm <= mesAnterior.fim
  );
  const vendasAtual = vendasAmbosMeses.filter((v) => v.criadoEm >= mesAtual.inicio);
  const vendasAnterior = vendasAmbosMeses.filter((v) => v.criadoEm >= mesAnterior.inicio && v.criadoEm <= mesAnterior.fim);

  const linhaAtual = calcularLinha(atendimentosAtual, vendasAtual, categoriaPorServicoId, comissaoPercentual, mesAtual.inicio);
  const linhaAnterior = calcularLinha(
    atendimentosAnterior,
    vendasAnterior,
    categoriaPorServicoId,
    comissaoPercentual,
    mesAnterior.inicio
  );

  // Médias da equipe (só o número, nunca os dados individuais de outro barbeiro).
  const porBarbeiroTime = new Map<string, { atendimentos: AtendimentoLinha[]; vendas: VendaProdutoLinha[]; comissaoPercentual: number }>();
  for (const b of barbeirosAtivos) porBarbeiroTime.set(b.id, { atendimentos: [], vendas: [], comissaoPercentual: b.comissaoPercentual });
  for (const a of atendimentosTimeMes) {
    if (!a.barbeiroId) continue;
    const atual = porBarbeiroTime.get(a.barbeiroId);
    if (atual) atual.atendimentos.push(a);
  }
  for (const v of vendasTimeMes) {
    if (!v.barbeiroId) continue;
    const atual = porBarbeiroTime.get(v.barbeiroId);
    if (atual) atual.vendas.push(v);
  }
  const linhasTime = [...porBarbeiroTime.values()]
    .map((t) => calcularLinha(t.atendimentos, t.vendas, categoriaPorServicoId, t.comissaoPercentual))
    .filter((l) => l.qtd > 0);
  const mediaTicketTime = media(linhasTime.map((l) => l.ticketMedioCentavos));
  const mediaTaxaProdutosTime = media(linhasTime.map((l) => l.taxaProdutos));
  const mediaTaxaExtrasTime = media(linhasTime.map((l) => l.taxaExtras));

  const diaDoMes = agora.getDate();
  const diasNoMes = new Date(agora.getFullYear(), agora.getMonth() + 1, 0).getDate();
  const previsao = calcularPrevisao(linhaAtual.faturamentoCentavos, diaDoMes, diasNoMes, null);

  const semanas = [0, 0, 0, 0, 0];
  for (const a of atendimentosAtual) if (a.concluidoEm) semanas[semanaDoMes(a.concluidoEm)] += 1;

  return (
    <div className="p-4 md:p-8">
      <TituloSecao icon={BarChart3} titulo="Meu desempenho" brilho />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <div className="cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-4 shadow-sm">
          <p className="text-neutral-400 dark:text-neutral-500 text-xs">Comissão acumulada</p>
          <p className="text-xl font-bold text-orange-600 dark:text-[var(--dourado)]">
            <Valor>{formatarReais(linhaAtual.comissaoCentavos)}</Valor>
          </p>
          <p className="text-neutral-400 dark:text-neutral-500 text-xs mt-1">vs. mês anterior: {variacaoTexto(linhaAtual.comissaoCentavos, linhaAnterior.comissaoCentavos)}</p>
        </div>
        <div className="cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-4 shadow-sm">
          <p className="text-neutral-400 dark:text-neutral-500 text-xs">Atendimentos</p>
          <p className="text-xl font-bold text-neutral-900 dark:text-white">{linhaAtual.qtd}</p>
          <p className="text-neutral-400 dark:text-neutral-500 text-xs mt-1">vs. mês anterior: {variacaoTexto(linhaAtual.qtd, linhaAnterior.qtd)}</p>
        </div>
        <div className="cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-4 shadow-sm">
          <p className="text-neutral-400 dark:text-neutral-500 text-xs">Média diária de faturamento</p>
          <p className="text-xl font-bold text-neutral-900 dark:text-white">
            <Valor>{formatarReais(previsao.ritmoDiarioCentavos)}</Valor>
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <div className="cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-4 shadow-sm">
          <p className="text-neutral-400 dark:text-neutral-500 text-xs">Clientes únicos atendidos</p>
          <p className="text-xl font-bold text-neutral-900 dark:text-white">{linhaAtual.clientesUnicos}</p>
          <p className="text-neutral-400 dark:text-neutral-500 text-xs mt-1">
            vs. mês anterior: {variacaoTexto(linhaAtual.clientesUnicos, linhaAnterior.clientesUnicos)}
          </p>
        </div>
        <div className="cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-4 shadow-sm">
          <p className="text-neutral-400 dark:text-neutral-500 text-xs">Clientes novos</p>
          <p className="text-xl font-bold text-neutral-900 dark:text-white">{linhaAtual.clientesNovos}</p>
          <p className="text-neutral-400 dark:text-neutral-500 text-xs mt-1">
            vs. mês anterior: {variacaoTexto(linhaAtual.clientesNovos, linhaAnterior.clientesNovos)}
          </p>
        </div>
        <div className="cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-4 shadow-sm">
          <p className="text-neutral-400 dark:text-neutral-500 text-xs">Clientes recorrentes</p>
          <p className="text-xl font-bold text-neutral-900 dark:text-white">{linhaAtual.clientesRecorrentes}</p>
          <p className="text-neutral-400 dark:text-neutral-500 text-xs mt-1">
            vs. mês anterior: {variacaoTexto(linhaAtual.clientesRecorrentes, linhaAnterior.clientesRecorrentes)}
          </p>
        </div>
      </div>

      <p className="text-neutral-500 dark:text-neutral-400 text-sm mb-3">Comparado com a média da equipe (só o número — não mostra dados de outro barbeiro)</p>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <div className="cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-4 shadow-sm">
          <p className="text-neutral-400 dark:text-neutral-500 text-xs">Ticket médio</p>
          <p className={`text-xl font-bold ${classeComparativo(linhaAtual.ticketMedioCentavos, mediaTicketTime)}`}>
            <Valor>{formatarReais(linhaAtual.ticketMedioCentavos)}</Valor>
          </p>
          <p className="text-neutral-400 dark:text-neutral-500 text-xs mt-1">equipe: <Valor>{formatarReais(Math.round(mediaTicketTime))}</Valor></p>
        </div>
        <div className="cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-4 shadow-sm">
          <p className="text-neutral-400 dark:text-neutral-500 text-xs">Conversão de produtos ({linhaAtual.qtdProdutos} vendido(s))</p>
          <p className={`text-xl font-bold ${classeComparativo(linhaAtual.taxaProdutos, mediaTaxaProdutosTime)}`}>
            {linhaAtual.qtd > 0 ? `${linhaAtual.taxaProdutos.toFixed(0)}%` : "—"}
          </p>
          <p className="text-neutral-400 dark:text-neutral-500 text-xs mt-1">equipe: {mediaTaxaProdutosTime.toFixed(0)}%</p>
        </div>
        <div className="cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-4 shadow-sm">
          <p className="text-neutral-400 dark:text-neutral-500 text-xs">Conversão de extras ({linhaAtual.qtdExtras} vendido(s))</p>
          <p className={`text-xl font-bold ${classeComparativo(linhaAtual.taxaExtras, mediaTaxaExtrasTime)}`}>
            {linhaAtual.qtd > 0 ? `${linhaAtual.taxaExtras.toFixed(0)}%` : "—"}
          </p>
          <p className="text-neutral-400 dark:text-neutral-500 text-xs mt-1">equipe: {mediaTaxaExtrasTime.toFixed(0)}%</p>
        </div>
      </div>

      <EvolucaoSemanal
        valores={semanas}
        titulo="Evolução no mês"
        descricao="Atendimentos concluídos por semana do mês."
      />

      <p className="text-neutral-400 dark:text-neutral-500 text-xs mt-3">
        Verde = na média da equipe ou acima. Amarelo = abaixo da média. Vermelho = bem abaixo (menos de 70% da
        média da equipe).
      </p>
    </div>
  );
}

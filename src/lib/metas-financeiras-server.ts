import "server-only";
import { prisma } from "@/lib/prisma";
import { calcularIntervalo } from "@/lib/periodo";
import { contarDiasTrabalho } from "@/lib/jornada";
import { calcularMetaProRata, type MetaFaturamentoProRata } from "@/lib/metas";
import { calcularPrevisao, metaEstaEmRisco, type Previsao } from "@/lib/gerente-virtual";
import { comissaoServicos, comissaoProdutos } from "@/lib/comissao";

export type ResumoMetaFaturamento = {
  proRata: MetaFaturamentoProRata;
  faturamentoHojeCentavos: number;
  faturamentoSemanaCentavos: number;
  faturamentoMesCentavos: number;
  previsao: Previsao;
  emRisco: boolean;
};

/**
 * Comissão do barbeiro (serviço + produto) desde o começo do mês, e a meta mensal dividida
 * pro-rata em diária/semanal — usado tanto em Minhas Metas quanto em Minhas Vendas (pra sugerir
 * o que vender pra fechar a meta do dia). Retorna null quando o barbeiro não tem meta cadastrada.
 *
 * "Meta mensal" aqui é a meta do que o barbeiro RECEBE (comissão), não o preço cheio cobrado do
 * cliente — igual ao tipo FATURAMENTO já existente no sistema de Metas (que também é comissão,
 * não faturamento bruto). Atendimento coberto por assinatura não entra, pelo mesmo motivo de lá:
 * o rateio do clube já é contado em outro lugar.
 */
export async function buscarResumoMetaFaturamento(
  barbeariaId: string,
  barbeiroId: string,
  agora: Date = new Date()
): Promise<ResumoMetaFaturamento | null> {
  const barbeiro = await prisma.barbeiro.findUnique({ where: { id: barbeiroId }, include: { jornadas: true } });
  if (!barbeiro) return null;
  const metaMensalCentavos = barbeiro.metaFaturamentoCentavos;
  if (!metaMensalCentavos) return null;
  const comissaoPadrao = barbeiro.comissaoPercentual;

  const intervaloHoje = calcularIntervalo("hoje", agora);
  const intervaloSemana = calcularIntervalo("semana", agora);
  const intervaloMes = calcularIntervalo("mes", agora);
  const inicioMes = new Date(agora.getFullYear(), agora.getMonth(), 1);
  const fimMes = new Date(agora.getFullYear(), agora.getMonth() + 1, 0);
  const diasNoMesCalendario = fimMes.getDate();

  const [atendimentosMes, vendasProdutoMes] = await Promise.all([
    prisma.atendimento.findMany({
      where: {
        barbeariaId,
        barbeiroId,
        status: "CONCLUIDO",
        concluidoEm: { gte: intervaloMes.inicio, lte: intervaloMes.fim },
      },
      include: { servicos: true },
    }),
    prisma.vendaProduto.findMany({
      where: { barbeariaId, barbeiroId, criadoEm: { gte: intervaloMes.inicio, lte: intervaloMes.fim } },
    }),
  ]);

  function comissaoAteData(limite: Date) {
    const servicos = atendimentosMes
      .filter((a) => a.concluidoEm && a.concluidoEm >= limite && !a.cobertoPorAssinatura)
      .reduce((soma, a) => soma + comissaoServicos(a.servicos, comissaoPadrao), 0);
    const produtos = comissaoProdutos(vendasProdutoMes.filter((v) => v.criadoEm >= limite));
    return servicos + produtos;
  }

  const faturamentoHojeCentavos = comissaoAteData(intervaloHoje.inicio);
  const faturamentoSemanaCentavos = comissaoAteData(intervaloSemana.inicio);
  const faturamentoMesCentavos = comissaoAteData(intervaloMes.inicio);

  const jornadas = barbeiro.jornadas;
  const diasTrabalhoNoMes = contarDiasTrabalho(jornadas, inicioMes, fimMes);
  const diasTrabalhoPorSemana = jornadas.length > 0 ? jornadas.length : 7;
  const proRata = calcularMetaProRata(metaMensalCentavos, diasTrabalhoNoMes, diasTrabalhoPorSemana);

  const diaDoMes = agora.getDate();
  const previsao = calcularPrevisao(faturamentoMesCentavos, diaDoMes, diasNoMesCalendario, metaMensalCentavos);
  const emRisco = metaEstaEmRisco(previsao.previsaoFechamentoCentavos, metaMensalCentavos);

  return { proRata, faturamentoHojeCentavos, faturamentoSemanaCentavos, faturamentoMesCentavos, previsao, emRisco };
}

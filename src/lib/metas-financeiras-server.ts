import "server-only";
import { prisma } from "@/lib/prisma";
import { calcularIntervalo } from "@/lib/periodo";
import { contarDiasTrabalho } from "@/lib/jornada";
import { calcularMetaProRata, type MetaFaturamentoProRata } from "@/lib/metas";
import { calcularPrevisao, metaEstaEmRisco, type Previsao } from "@/lib/gerente-virtual";

export type ResumoMetaFaturamento = {
  proRata: MetaFaturamentoProRata;
  faturamentoHojeCentavos: number;
  faturamentoSemanaCentavos: number;
  faturamentoMesCentavos: number;
  previsao: Previsao;
  emRisco: boolean;
};

/**
 * Faturamento (serviço + produto) do barbeiro desde o começo do mês, e a meta mensal dividida
 * pro-rata em diária/semanal — usado tanto em Minhas Metas quanto em Minhas Vendas (pra sugerir
 * o que vender pra fechar a meta do dia). Retorna null quando o barbeiro não tem meta cadastrada.
 */
export async function buscarResumoMetaFaturamento(
  barbeariaId: string,
  barbeiroId: string,
  agora: Date = new Date()
): Promise<ResumoMetaFaturamento | null> {
  const barbeiro = await prisma.barbeiro.findUnique({ where: { id: barbeiroId }, include: { jornadas: true } });
  const metaMensalCentavos = barbeiro?.metaFaturamentoCentavos ?? null;
  if (!metaMensalCentavos) return null;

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
      select: { precoTotalCentavos: true, concluidoEm: true },
    }),
    prisma.vendaProduto.findMany({
      where: { barbeariaId, barbeiroId, criadoEm: { gte: intervaloMes.inicio, lte: intervaloMes.fim } },
      select: { totalCentavos: true, criadoEm: true },
    }),
  ]);

  function faturamentoAteData(limite: Date) {
    const servicos = atendimentosMes
      .filter((a) => a.concluidoEm && a.concluidoEm >= limite)
      .reduce((soma, a) => soma + a.precoTotalCentavos, 0);
    const produtos = vendasProdutoMes.filter((v) => v.criadoEm >= limite).reduce((soma, v) => soma + v.totalCentavos, 0);
    return servicos + produtos;
  }

  const faturamentoHojeCentavos = faturamentoAteData(intervaloHoje.inicio);
  const faturamentoSemanaCentavos = faturamentoAteData(intervaloSemana.inicio);
  const faturamentoMesCentavos = faturamentoAteData(intervaloMes.inicio);

  const jornadas = barbeiro?.jornadas ?? [];
  const diasTrabalhoNoMes = contarDiasTrabalho(jornadas, inicioMes, fimMes);
  const diasTrabalhoPorSemana = jornadas.length > 0 ? jornadas.length : 7;
  const proRata = calcularMetaProRata(metaMensalCentavos, diasTrabalhoNoMes, diasTrabalhoPorSemana);

  const diaDoMes = agora.getDate();
  const previsao = calcularPrevisao(faturamentoMesCentavos, diaDoMes, diasNoMesCalendario, metaMensalCentavos);
  const emRisco = metaEstaEmRisco(previsao.previsaoFechamentoCentavos, metaMensalCentavos);

  return { proRata, faturamentoHojeCentavos, faturamentoSemanaCentavos, faturamentoMesCentavos, previsao, emRisco };
}

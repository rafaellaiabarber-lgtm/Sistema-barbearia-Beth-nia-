import { Lightbulb, AlertTriangle, CheckCircle2, PartyPopper, Sparkles } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { formatarReais } from "@/lib/format";
import { TituloSecao } from "../ui/section-heading";
import { CartaoVidro } from "../ui/glass-card";
import { calcularIntervalo, intervaloAnterior } from "@/lib/periodo";
import { comissaoServicos, comissaoProdutos } from "@/lib/comissao";
import {
  calcularMargem,
  calcularTicketMedio,
  gerarAlertas,
  calcularPrevisao,
  identificarBarbeirosAbaixoMedia,
  identificarJanelaBaixaOcupacao,
  identificarBarbeirosSobrecarregados,
  gerarRecomendacoesDia,
  type ComparativoMes,
} from "@/lib/gerente-virtual";
import { minutosDisponiveis, limitesJornada } from "@/lib/jornada";
import { requireSession } from "@/lib/session";
import { MetaMensalForm } from "./meta-mensal-form";
import { ClienteInativoRow } from "./cliente-inativo-row";
import { Valor } from "../../valor";

async function buscarComparativo(barbeariaId: string, inicio: Date, fim: Date): Promise<ComparativoMes> {
  const [atendimentos, movimentos, clientesNovos, vendasProduto] = await Promise.all([
    prisma.atendimento.findMany({
      where: { barbeariaId, status: "CONCLUIDO", concluidoEm: { gte: inicio, lte: fim } },
      include: { barbeiro: true, servicos: true },
    }),
    prisma.movimentoCaixa.findMany({
      where: { barbeariaId, tipo: "SAIDA", criadoEm: { gte: inicio, lte: fim } },
    }),
    prisma.cliente.count({ where: { barbeariaId, criadoEm: { gte: inicio, lte: fim } } }),
    prisma.vendaProduto.findMany({ where: { barbeariaId, criadoEm: { gte: inicio, lte: fim } } }),
  ]);

  const faturamentoCentavos = atendimentos.reduce((s, a) => s + a.precoTotalCentavos, 0);
  const comissoesCentavos =
    atendimentos.reduce((s, a) => s + (a.barbeiro ? comissaoServicos(a.servicos, a.barbeiro.comissaoPercentual) : 0), 0) +
    comissaoProdutos(vendasProduto);
  const despesasCentavos = movimentos.reduce((s, m) => s + m.valorCentavos, 0);

  return {
    faturamentoCentavos,
    despesasCentavos,
    comissoesCentavos,
    clientesNovos,
    qtdAtendimentos: atendimentos.length,
  };
}

export default async function GerenteVirtualPage({
  searchParams,
}: {
  searchParams: Promise<{ diasSumidos?: string }>;
}) {
  const session = await requireSession(["ADMIN"]);
  const { diasSumidos: diasSumidosParam } = await searchParams;
  const diasSumidos = Number.parseInt(diasSumidosParam ?? "45", 10) || 45;

  const agora = new Date();
  const mesAtual = calcularIntervalo("mes", agora);
  const mesAnterior = intervaloAnterior("mes", mesAtual.inicio, mesAtual.fim);

  const [comparativoAtual, comparativoAnterior, configuracao, clientesComAtendimento, barbeirosAtivos, atendimentosMesTodos] =
    await Promise.all([
      buscarComparativo(session.barbeariaId, mesAtual.inicio, mesAtual.fim),
      buscarComparativo(session.barbeariaId, mesAnterior.inicio, mesAnterior.fim),
      prisma.configuracaoFinanceira.findUnique({ where: { barbeariaId: session.barbeariaId } }),
      prisma.cliente.findMany({
        where: { barbeariaId: session.barbeariaId, atendimentos: { some: { status: "CONCLUIDO" } } },
        include: { atendimentos: { where: { status: "CONCLUIDO" }, select: { concluidoEm: true } } },
      }),
      prisma.barbeiro.findMany({
        where: { ativo: true, barbeariaId: session.barbeariaId },
        include: { jornadas: true },
      }),
      prisma.atendimento.findMany({
        where: { barbeariaId: session.barbeariaId, criadoEm: { gte: mesAtual.inicio, lte: mesAtual.fim } },
        select: { criadoEm: true, chamadoEm: true, concluidoEm: true, barbeiroId: true, status: true },
      }),
    ]);

  const alertas = gerarAlertas(comparativoAtual, comparativoAnterior);
  const margemAtual = calcularMargem(comparativoAtual);
  const ticketMedioAtual = calcularTicketMedio(comparativoAtual);

  const diaDoMes = agora.getDate();
  const diasNoMes = new Date(agora.getFullYear(), agora.getMonth() + 1, 0).getDate();
  const metaCentavos = configuracao?.metaFaturamentoMensalCentavos ?? null;
  const previsao = calcularPrevisao(comparativoAtual.faturamentoCentavos, diaDoMes, diasNoMes, metaCentavos);

  const limiteSumido = new Date(agora);
  limiteSumido.setDate(limiteSumido.getDate() - diasSumidos);

  const clientesSumidos = clientesComAtendimento
    .map((c) => {
      const ultimaVisita = c.atendimentos.reduce<Date | null>((max, a) => {
        if (!a.concluidoEm) return max;
        return !max || a.concluidoEm > max ? a.concluidoEm : max;
      }, null);
      return { id: c.id, nome: c.nome, telefone: c.telefone, ultimaVisita, qtdVisitas: c.atendimentos.length };
    })
    .filter((c) => c.telefone && c.ultimaVisita && c.ultimaVisita < limiteSumido)
    .sort((a, b) => (a.ultimaVisita && b.ultimaVisita ? a.ultimaVisita.getTime() - b.ultimaVisita.getTime() : 0));

  function diasDesde(data: Date) {
    return Math.floor((agora.getTime() - data.getTime()) / (1000 * 60 * 60 * 24));
  }

  const qtdPorBarbeiro = new Map<string, number>();
  for (const a of atendimentosMesTodos) {
    if (a.status !== "CONCLUIDO" || !a.barbeiroId) continue;
    qtdPorBarbeiro.set(a.barbeiroId, (qtdPorBarbeiro.get(a.barbeiroId) ?? 0) + 1);
  }
  const barbeirosAbaixoMedia = identificarBarbeirosAbaixoMedia(
    barbeirosAtivos.map((b) => ({ nome: b.nome, qtd: qtdPorBarbeiro.get(b.id) ?? 0 }))
  );

  const contagemPorHora = new Array(24).fill(0) as number[];
  for (const a of atendimentosMesTodos) contagemPorHora[a.criadoEm.getHours()]++;
  // Usa o horário de funcionamento real (jornada cadastrada dos barbeiros) em vez de inferir
  // pelos atendimentos — com poucos dados isso podia sugerir horários em que a barbearia nem abre.
  const limites = limitesJornada(barbeirosAtivos.flatMap((b) => b.jornadas)) ?? { horaMin: 8, horaMax: 20 };
  const janelaBaixaOcupacao = identificarJanelaBaixaOcupacao(contagemPorHora, limites.horaMin, limites.horaMax);

  const minutosAtendendoPorBarbeiro = new Map<string, number>();
  for (const a of atendimentosMesTodos) {
    if (a.status !== "CONCLUIDO" || !a.barbeiroId || !a.chamadoEm || !a.concluidoEm) continue;
    const minutos = (a.concluidoEm.getTime() - a.chamadoEm.getTime()) / 60000;
    minutosAtendendoPorBarbeiro.set(a.barbeiroId, (minutosAtendendoPorBarbeiro.get(a.barbeiroId) ?? 0) + minutos);
  }
  const ocupacaoPorBarbeiro = barbeirosAtivos.map((b) => {
    const minDisponiveis = minutosDisponiveis(b.jornadas, mesAtual.inicio, mesAtual.fim);
    const minAtendendo = minutosAtendendoPorBarbeiro.get(b.id) ?? 0;
    return { nome: b.nome, percentual: minDisponiveis > 0 ? (minAtendendo / minDisponiveis) * 100 : null };
  });
  const barbeirosSobrecarregados = identificarBarbeirosSobrecarregados(ocupacaoPorBarbeiro);

  const recomendacoesDia = gerarRecomendacoesDia({
    qtdClientesSumidos: clientesSumidos.length,
    barbeirosAbaixoMedia,
    janelaBaixaOcupacao,
    metaCentavos,
    previsaoFechamentoCentavos: previsao.previsaoFechamentoCentavos,
    barbeirosSobrecarregados,
  });

  return (
    <div>
      <TituloSecao
        icon={Sparkles}
        titulo="Gerente"
        destaque="Virtual"
        subtitulo="Diagnóstico, previsão e oportunidades — calculados automaticamente com os dados da sua barbearia."
        brilho
      />

      <section className="mb-8">
        <h2 className="text-lg font-semibold mb-3">O que fazer amanhã</h2>
        {recomendacoesDia.length === 0 ? (
          <p className="text-neutral-400 dark:text-neutral-500 cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-4 shadow-sm">
            Nenhuma recomendação por enquanto — está tudo dentro do esperado.
          </p>
        ) : (
          <CartaoVidro tintColor="var(--dourado)">
            <ul className="space-y-2">
              {recomendacoesDia.map((texto, i) => (
                <li key={i} className="flex items-start gap-2 text-sm text-neutral-700 dark:text-neutral-200">
                  <Lightbulb className="w-4 h-4 shrink-0 mt-0.5 text-orange-500 dark:text-[var(--dourado)]" />
                  <span>{texto}</span>
                </li>
              ))}
            </ul>
          </CartaoVidro>
        )}
      </section>

      <section className="mb-8">
        <h2 className="text-lg font-semibold mb-3">Diagnóstico do mês</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-4">
          <div className="cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-4 shadow-sm">
            <p className="text-neutral-500 dark:text-neutral-400 text-xs">Faturamento</p>
            <p className="text-xl font-bold text-orange-600 dark:text-[var(--dourado)]"><Valor>{formatarReais(comparativoAtual.faturamentoCentavos)}</Valor></p>
          </div>
          <div className="cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-4 shadow-sm">
            <p className="text-neutral-500 dark:text-neutral-400 text-xs">Margem</p>
            <p className={`text-xl font-bold ${margemAtual < 0 ? "text-red-600" : "text-orange-600 dark:text-[var(--dourado)]"}`}>
              {margemAtual.toFixed(0)}%
            </p>
          </div>
          <div className="cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-4 shadow-sm">
            <p className="text-neutral-500 dark:text-neutral-400 text-xs">Ticket médio</p>
            <p className="text-xl font-bold text-orange-600 dark:text-[var(--dourado)]"><Valor>{formatarReais(ticketMedioAtual)}</Valor></p>
          </div>
          <div className="cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-4 shadow-sm">
            <p className="text-neutral-500 dark:text-neutral-400 text-xs">Clientes novos</p>
            <p className="text-xl font-bold text-orange-600 dark:text-[var(--dourado)]">{comparativoAtual.clientesNovos}</p>
          </div>
        </div>

        {alertas.length === 0 ? (
          <p className="text-neutral-400 dark:text-neutral-500 cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-4 shadow-sm">
            Nada fora do padrão em relação ao mês passado ainda — sem alertas por aqui.
          </p>
        ) : (
          <div className="space-y-2">
            {alertas.map((a, i) => (
              <div
                key={i}
                className={`flex items-start gap-2 rounded-xl p-4 shadow-sm border ${
                  a.tipo === "atencao" ? "bg-amber-50 dark:bg-amber-950 border-amber-200 text-amber-800" : "bg-green-50 dark:bg-green-950 border-green-200 text-green-800"
                }`}
              >
                {a.tipo === "atencao" ? (
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                )}
                <span>{a.texto}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="mb-8">
        <h2 className="text-lg font-semibold mb-3">Previsão de faturamento</h2>
        <div className="cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-5 shadow-sm mb-3">
          <p className="text-neutral-500 dark:text-neutral-400 text-sm mb-1">
            Você tem feito em média <Valor>{formatarReais(previsao.ritmoDiarioCentavos)}</Valor>/dia esse mês. Nesse ritmo, deve
            fechar o mês em:
          </p>
          <p className="text-2xl font-bold text-orange-600 dark:text-[var(--dourado)] mb-3"><Valor>{formatarReais(previsao.previsaoFechamentoCentavos)}</Valor></p>

          {metaCentavos !== null ? (
            <p className="text-neutral-600 dark:text-neutral-300 text-sm">
              Meta do mês: <Valor>{formatarReais(metaCentavos)}</Valor>.{" "}
              {previsao.faltamPorDiaCentavos !== null && previsao.faltamPorDiaCentavos > 0 ? (
                <>
                  Faltam <Valor>{formatarReais(metaCentavos - comparativoAtual.faturamentoCentavos)}</Valor>. Pra bater a meta,
                  precisa aumentar o ritmo pra{" "}
                  <span className="font-semibold"><Valor>{formatarReais(previsao.faltamPorDiaCentavos)}</Valor>/dia</span> nos
                  próximos {previsao.diasRestantes} dia(s).
                </>
              ) : (
                <span className="text-green-600 font-medium inline-flex items-center gap-1">
                  Meta já batida ou no caminho certo! <PartyPopper className="w-4 h-4" />
                </span>
              )}
            </p>
          ) : (
            <p className="text-neutral-400 dark:text-neutral-500 text-sm">Defina uma meta mensal abaixo pra ver quanto falta por dia.</p>
          )}
        </div>
        <MetaMensalForm metaAtual={metaCentavos} />
      </section>

      <section>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <h2 className="text-lg font-semibold">Clientes sumidos ({clientesSumidos.length})</h2>
          <form method="get" className="flex items-center gap-2">
            <label className="text-neutral-500 dark:text-neutral-400 text-sm">Sem voltar há mais de</label>
            <input
              type="number"
              name="diasSumidos"
              defaultValue={diasSumidos}
              min={1}
              className="w-16 rounded-lg border border-neutral-300 dark:border-white/10 focus:outline-none focus:ring-2 focus:ring-[var(--dourado)]/40 focus:border-[var(--dourado)]/60 bg-white dark:bg-black/30 px-2 py-1 text-sm"
            />
            <span className="text-neutral-500 dark:text-neutral-400 text-sm">dias</span>
            <button
              type="submit"
              style={{ backgroundImage: "linear-gradient(to right, var(--dourado), var(--dourado-claro))" }}
              className="rounded-lg text-[var(--dourado-contraste)] text-sm font-medium px-3 py-1.5"
            >
              Filtrar
            </button>
          </form>
        </div>
        <div className="space-y-2">
          {clientesSumidos.map((c) => (
            <ClienteInativoRow
              key={c.id}
              nome={c.nome}
              telefone={c.telefone!}
              diasSemVoltar={diasDesde(c.ultimaVisita!)}
              qtdVisitas={c.qtdVisitas}
            />
          ))}
          {clientesSumidos.length === 0 && (
            <p className="text-neutral-400 dark:text-neutral-500 cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-4 shadow-sm">
              Nenhum cliente sumido há mais de {diasSumidos} dias — ótimo sinal!
            </p>
          )}
        </div>
      </section>
    </div>
  );
}

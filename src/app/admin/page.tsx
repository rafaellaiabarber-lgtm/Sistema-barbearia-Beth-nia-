import Link from "next/link";
import { ShoppingCart, BarChart3, ThumbsUp, ThumbsDown, Scissors, Package, Sparkles, LayoutGrid, Calendar, Award, Wallet, Users, TrendingUp, CalendarCheck, Tag } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/session";
import { formatarReais } from "@/lib/format";
import { calcularIntervalo, intervaloAnterior } from "@/lib/periodo";
import { lucroServicos, comissaoServicos, comissaoProdutos } from "@/lib/comissao";
import { Variacao } from "./variacao";
import { Valor } from "../valor";
import { TituloSecao } from "./ui/section-heading";
import { CartaoEstatistica } from "./ui/stat-card";
import { CartaoVidro } from "./ui/glass-card";
import { AnelProgresso } from "./ui/progress-ring";
import { GraficoFaturamento } from "./ui/grafico-faturamento";
import { AvatarPessoa } from "./ui/avatar";

const MEDALHAS = ["bg-orange-500", "bg-neutral-500", "bg-neutral-600"];

const MESES_ABREV = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

function chaveDia(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export default async function AdminHomePage() {
  const session = await requireSession(["ADMIN"]);
  const agora = new Date();
  const hoje = calcularIntervalo("hoje", agora);
  const semana = calcularIntervalo("semana", agora);
  const mes = calcularIntervalo("mes", agora);

  const diaAnterior = intervaloAnterior("hoje", hoje.inicio, hoje.fim);
  const semanaAnterior = intervaloAnterior("semana", semana.inicio, semana.fim);
  const mesAnteriorIntervalo = intervaloAnterior("mes", mes.inicio, mes.fim);

  const DIAS_GRAFICO = 30;
  const inicioGrafico = new Date(agora);
  inicioGrafico.setDate(inicioGrafico.getDate() - (DIAS_GRAFICO - 1));
  inicioGrafico.setHours(0, 0, 0, 0);

  const MESES_GRAFICO = 12;
  const inicioGraficoMensal = new Date(agora.getFullYear(), agora.getMonth() - (MESES_GRAFICO - 1), 1);

  const [
    atendimentosMes,
    atendimentosMesAnterior,
    aguardando,
    emAtendimento,
    diaAnteriorAgg,
    semanaAnteriorAgg,
    assinaturasAtivas,
    assinaturasParaInadimplencia,
    atendimentosGrafico,
    atendimentosGraficoMensal,
    servicosCategorias,
    vendasProdutoHoje,
  ] = await Promise.all([
    prisma.atendimento.findMany({
      where: { barbeariaId: session.barbeariaId, status: "CONCLUIDO", concluidoEm: { gte: mes.inicio, lte: mes.fim } },
      include: { barbeiro: true, cliente: true, servicos: true },
    }),
    prisma.atendimento.findMany({
      where: {
        barbeariaId: session.barbeariaId,
        status: "CONCLUIDO",
        concluidoEm: { gte: mesAnteriorIntervalo.inicio, lte: mesAnteriorIntervalo.fim },
      },
      include: { barbeiro: true, servicos: true, cliente: true },
    }),
    prisma.atendimento.count({ where: { barbeariaId: session.barbeariaId, status: "AGUARDANDO" } }),
    prisma.atendimento.count({ where: { barbeariaId: session.barbeariaId, status: "EM_ATENDIMENTO" } }),
    prisma.atendimento.aggregate({
      where: {
        barbeariaId: session.barbeariaId,
        status: "CONCLUIDO",
        concluidoEm: { gte: diaAnterior.inicio, lte: diaAnterior.fim },
      },
      _sum: { precoTotalCentavos: true },
    }),
    prisma.atendimento.aggregate({
      where: {
        barbeariaId: session.barbeariaId,
        status: "CONCLUIDO",
        concluidoEm: { gte: semanaAnterior.inicio, lte: semanaAnterior.fim },
      },
      _sum: { precoTotalCentavos: true },
    }),
    prisma.assinatura.count({ where: { barbeariaId: session.barbeariaId, status: "ATIVA" } }),
    prisma.assinatura.findMany({
      where: { barbeariaId: session.barbeariaId, status: "ATIVA" },
      select: { situacaoAcesso: true },
    }),
    prisma.atendimento.findMany({
      where: { barbeariaId: session.barbeariaId, status: "CONCLUIDO", concluidoEm: { gte: inicioGrafico, lte: agora } },
      select: { concluidoEm: true, precoTotalCentavos: true },
    }),
    prisma.atendimento.findMany({
      where: { barbeariaId: session.barbeariaId, status: "CONCLUIDO", concluidoEm: { gte: inicioGraficoMensal, lte: agora } },
      select: { concluidoEm: true, precoTotalCentavos: true },
    }),
    prisma.servico.findMany({
      where: { barbeariaId: session.barbeariaId },
      select: { id: true, categoria: true },
    }),
    prisma.vendaProduto.findMany({
      where: { barbeariaId: session.barbeariaId, criadoEm: { gte: hoje.inicio, lte: hoje.fim } },
    }),
  ]);

  const atendimentosHoje = atendimentosMes.filter((a) => a.concluidoEm! >= hoje.inicio);
  const atendimentosSemana = atendimentosMes.filter((a) => a.concluidoEm! >= semana.inicio);

  const categoriaPorServicoId = new Map(servicosCategorias.map((s) => [s.id, s.categoria]));
  let motorPrincipalHojeCentavos = 0;
  let motorExtraHojeCentavos = 0;
  let motorPrincipalComissaoHojeCentavos = 0;
  let motorExtraComissaoHojeCentavos = 0;
  for (const a of atendimentosHoje) {
    for (const s of a.servicos) {
      const extra = categoriaPorServicoId.get(s.servicoId) === "EXTRA";
      if (extra) motorExtraHojeCentavos += s.precoCentavos;
      else motorPrincipalHojeCentavos += s.precoCentavos;
      if (a.barbeiro && !a.cobertoPorAssinatura) {
        const comissaoItem = comissaoServicos([s], a.barbeiro.comissaoPercentual);
        if (extra) motorExtraComissaoHojeCentavos += comissaoItem;
        else motorPrincipalComissaoHojeCentavos += comissaoItem;
      }
    }
  }
  const motorProdutosHojeCentavos = vendasProdutoHoje.reduce((s, v) => s + v.totalCentavos, 0);
  const motorProdutosComissaoHojeCentavos = comissaoProdutos(vendasProdutoHoje);

  const faturamentoHoje = atendimentosHoje.reduce((s, a) => s + a.precoTotalCentavos, 0);
  const faturamentoSemana = atendimentosSemana.reduce((s, a) => s + a.precoTotalCentavos, 0);
  const faturamentoMes = atendimentosMes.reduce((s, a) => s + a.precoTotalCentavos, 0);

  const faturamentoDiaAnterior = diaAnteriorAgg._sum.precoTotalCentavos ?? 0;
  const faturamentoSemanaAnterior = semanaAnteriorAgg._sum.precoTotalCentavos ?? 0;
  const faturamentoMesAnterior = atendimentosMesAnterior.reduce((s, a) => s + a.precoTotalCentavos, 0);

  const lucroMes = atendimentosMes.reduce((soma, a) => {
    if (!a.barbeiro) return soma;
    return soma + lucroServicos(a.servicos, a.barbeiro.comissaoPercentual);
  }, 0);
  const lucroMesAnterior = atendimentosMesAnterior.reduce((soma, a) => {
    if (!a.barbeiro) return soma;
    return soma + lucroServicos(a.servicos, a.barbeiro.comissaoPercentual);
  }, 0);

  const qtdAtendimentosMes = atendimentosMes.length;
  const qtdAtendimentosMesAnterior = atendimentosMesAnterior.length;
  const ticketMedioMes = qtdAtendimentosMes > 0 ? Math.round(faturamentoMes / qtdAtendimentosMes) : 0;
  const ticketMedioMesAnterior =
    qtdAtendimentosMesAnterior > 0 ? Math.round(faturamentoMesAnterior / qtdAtendimentosMesAnterior) : 0;

  const porBarbeiro = new Map<string, { nome: string; fotoUrl: string | null; totalCentavos: number; qtd: number }>();
  for (const a of atendimentosMes) {
    if (!a.barbeiro) continue;
    const atual = porBarbeiro.get(a.barbeiro.id) ?? { nome: a.barbeiro.nome, fotoUrl: a.barbeiro.fotoUrl, totalCentavos: 0, qtd: 0 };
    atual.totalCentavos += a.precoTotalCentavos;
    atual.qtd += 1;
    porBarbeiro.set(a.barbeiro.id, atual);
  }
  const rankingBarbeiros = [...porBarbeiro.values()].sort((a, b) => b.totalCentavos - a.totalCentavos);
  const totalRankingBarbeiros = rankingBarbeiros.reduce((s, b) => s + b.totalCentavos, 0);

  const rankingServicosMap = new Map<string, { nome: string; qtd: number; totalCentavos: number }>();
  for (const a of atendimentosMes) {
    for (const s of a.servicos) {
      const atual = rankingServicosMap.get(s.nomeSnapshot) ?? { nome: s.nomeSnapshot, qtd: 0, totalCentavos: 0 };
      atual.qtd += 1;
      atual.totalCentavos += s.precoCentavos;
      rankingServicosMap.set(s.nomeSnapshot, atual);
    }
  }
  const rankingServicos = [...rankingServicosMap.values()].sort((a, b) => b.qtd - a.qtd).slice(0, 5);

  const clientesUnicos = new Map<string, Date>();
  for (const a of atendimentosMes) {
    if (!clientesUnicos.has(a.cliente.id)) clientesUnicos.set(a.cliente.id, a.cliente.criadoEm);
  }
  let clientesNovos = 0;
  let clientesRecorrentes = 0;
  for (const criadoEm of clientesUnicos.values()) {
    if (criadoEm >= mes.inicio) clientesNovos += 1;
    else clientesRecorrentes += 1;
  }

  const clientesUnicosMesAnterior = new Set(atendimentosMesAnterior.map((a) => a.cliente.id));
  const ticketMedioPorClienteMes = clientesUnicos.size > 0 ? Math.round(faturamentoMes / clientesUnicos.size) : 0;
  const ticketMedioPorClienteMesAnterior =
    clientesUnicosMesAnterior.size > 0 ? Math.round(faturamentoMesAnterior / clientesUnicosMesAnterior.size) : 0;

  const inadimplentes = assinaturasParaInadimplencia.filter((a) => a.situacaoAcesso !== "LIBERADO");

  const porDiaGrafico = new Map<string, number>();
  for (let i = 0; i < DIAS_GRAFICO; i++) {
    const d = new Date(inicioGrafico);
    d.setDate(d.getDate() + i);
    porDiaGrafico.set(chaveDia(d), 0);
  }
  for (const a of atendimentosGrafico) {
    const chave = chaveDia(a.concluidoEm!);
    porDiaGrafico.set(chave, (porDiaGrafico.get(chave) ?? 0) + a.precoTotalCentavos);
  }
  const entradasGrafico = [...porDiaGrafico.entries()];
  const dadosGrafico = entradasGrafico.map(([chave, valor], i) => {
    const [, mesNum, dia] = chave.split("-");
    const ultimo = i === entradasGrafico.length - 1;
    return { label: ultimo ? "Hoje" : `${parseInt(dia, 10)}/${MESES_ABREV[parseInt(mesNum, 10) - 1]}`, valor };
  });

  const porMesGrafico = new Map<string, number>();
  for (let i = 0; i < MESES_GRAFICO; i++) {
    const d = new Date(inicioGraficoMensal.getFullYear(), inicioGraficoMensal.getMonth() + i, 1);
    porMesGrafico.set(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`, 0);
  }
  for (const a of atendimentosGraficoMensal) {
    const d = a.concluidoEm!;
    const chave = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    porMesGrafico.set(chave, (porMesGrafico.get(chave) ?? 0) + a.precoTotalCentavos);
  }
  const dadosMensais = [...porMesGrafico.entries()].map(([chave, valor]) => {
    const [anoNum, mesNum] = chave.split("-");
    const ehAnoAtual = parseInt(anoNum, 10) === agora.getFullYear();
    return { label: ehAnoAtual ? MESES_ABREV[parseInt(mesNum, 10) - 1] : `${MESES_ABREV[parseInt(mesNum, 10) - 1]}/${anoNum.slice(2)}`, valor };
  });

  const totalMotoresHoje = motorPrincipalHojeCentavos + motorProdutosHojeCentavos + motorExtraHojeCentavos;
  const shareMotor = (valor: number) => (totalMotoresHoje > 0 ? (valor / totalMotoresHoje) * 100 : 0);

  const fimExibido = agora < mes.fim ? agora : mes.fim;
  const periodoTexto = `De ${mes.inicio.getDate().toString().padStart(2, "0")} a ${fimExibido
    .getDate()
    .toString()
    .padStart(2, "0")} de ${MESES_ABREV[mes.inicio.getMonth()]}. de ${mes.inicio.getFullYear()}`;

  return (
    <div>
      <TituloSecao
        icon={LayoutGrid}
        titulo="Visão"
        destaque="geral"
        subtitulo="Acompanhe os principais indicadores da sua barbearia."
        brilho
        acao={
          <span className="inline-flex items-center gap-1.5 sm:gap-2 rounded-full border border-neutral-200 dark:border-white/15 bg-white dark:bg-white/[0.06] dark:backdrop-blur-sm px-3 py-1.5 sm:px-4 sm:py-2.5 text-xs sm:text-sm font-semibold text-neutral-600 dark:text-neutral-200 shadow-sm dark:shadow-[0_4px_16px_-6px_rgba(0,0,0,0.5)]">
            <Calendar className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-orange-500 dark:text-orange-400" />
            {periodoTexto}
          </span>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <CartaoEstatistica
          icon={ShoppingCart}
          label="Faturamento hoje"
          valor={<Valor>{formatarReais(faturamentoHoje)}</Valor>}
          gradienteDe="var(--dourado-claro)"
          gradienteVia="var(--dourado)"
          gradienteAte="var(--color-orange-700)"
          corTexto="var(--dourado-contraste)"
          extra={<Variacao atual={faturamentoHoje} anterior={faturamentoDiaAnterior} pilula comparativo="vs. ontem" />}
        />
        <CartaoEstatistica
          icon={BarChart3}
          label="Faturamento do mês"
          valor={<Valor>{formatarReais(faturamentoMes)}</Valor>}
          gradienteDe="var(--azul-eletrico)"
          gradienteVia="var(--color-blue-600)"
          gradienteAte="var(--roxo-premium)"
          extra={<Variacao atual={faturamentoMes} anterior={faturamentoMesAnterior} pilula comparativo="vs. mês anterior" />}
        />
        <Link href="/admin/assinaturas" className="block">
          <CartaoEstatistica
            icon={ThumbsUp}
            label="Assinaturas ativas"
            valor={assinaturasAtivas}
            gradienteDe="var(--verde-esmeralda)"
            gradienteVia="var(--color-emerald-600)"
            gradienteAte="var(--color-emerald-900)"
          />
        </Link>
        <Link href="/admin/assinaturas" className="block">
          <CartaoEstatistica
            icon={ThumbsDown}
            label="Inadimplências"
            valor={inadimplentes.length}
            gradienteDe="var(--vermelho-premium)"
            gradienteVia="var(--color-red-700)"
            gradienteAte="#450a0a"
          />
        </Link>
      </div>

      <TituloSecao icon={Sparkles} titulo="Os 3 motores" destaque="— hoje" />
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6 -mt-4">
        <CartaoVidro tintColor="var(--dourado)">
          <div className="flex items-center gap-2 mb-3 sm:mb-4">
            <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-orange-500/10 text-orange-500 shrink-0 ring-1 ring-orange-500/20">
              <Scissors className="w-5 h-5" />
            </span>
            <p className="font-semibold text-neutral-800 dark:text-neutral-100">Corte &amp; Barba</p>
          </div>
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-neutral-500 dark:text-neutral-300 text-xs">Bruto</p>
              <p className="text-2xl font-extrabold text-orange-600 dark:text-orange-400">
                <Valor>{formatarReais(motorPrincipalHojeCentavos)}</Valor>
              </p>
              <p className="text-neutral-500 dark:text-neutral-300 text-xs mt-0.5 sm:mt-1">Comissão dos barbeiros</p>
              <p className="text-lg font-bold text-orange-600 dark:text-orange-400">
                <Valor>{formatarReais(motorPrincipalComissaoHojeCentavos)}</Valor>
              </p>
              <p className="flex items-center gap-1 text-neutral-500 dark:text-neutral-300 text-xs mt-1.5 sm:mt-2">
                Margem líquida de lucro
              </p>
              <p className="inline-block rounded-lg px-2 py-0.5 mt-1 text-xl font-extrabold text-green-600 dark:text-green-300 bg-green-500/10 dark:bg-green-400/10">
                <Valor>{formatarReais(motorPrincipalHojeCentavos - motorPrincipalComissaoHojeCentavos)}</Valor>
              </p>
            </div>
            <div className="flex flex-col items-center gap-1.5 shrink-0">
              <AnelProgresso percentual={shareMotor(motorPrincipalHojeCentavos)} cor="var(--dourado)" tamanho={74} espessura={7} />
              <span className="text-[9px] text-neutral-500 dark:text-neutral-300 text-center leading-tight">
                do faturamento
                <br />
                de hoje
              </span>
            </div>
          </div>
        </CartaoVidro>
        <CartaoVidro tintColor="var(--azul-eletrico)">
          <div className="flex items-center gap-2 mb-3 sm:mb-4">
            <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-blue-500/10 text-blue-500 shrink-0 ring-1 ring-blue-500/20">
              <Package className="w-5 h-5" />
            </span>
            <p className="font-semibold text-neutral-800 dark:text-neutral-100">Produtos</p>
          </div>
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-neutral-500 dark:text-neutral-300 text-xs">Bruto</p>
              <p className="text-2xl font-extrabold text-blue-600 dark:text-blue-400">
                <Valor>{formatarReais(motorProdutosHojeCentavos)}</Valor>
              </p>
              <p className="text-neutral-500 dark:text-neutral-300 text-xs mt-0.5 sm:mt-1">Comissão dos barbeiros</p>
              <p className="text-lg font-bold text-blue-600 dark:text-blue-400">
                <Valor>{formatarReais(motorProdutosComissaoHojeCentavos)}</Valor>
              </p>
              <p className="flex items-center gap-1 text-neutral-500 dark:text-neutral-300 text-xs mt-1.5 sm:mt-2">
                Margem líquida de lucro
              </p>
              <p className="inline-block rounded-lg px-2 py-0.5 mt-1 text-xl font-extrabold text-green-600 dark:text-green-300 bg-green-500/10 dark:bg-green-400/10">
                <Valor>{formatarReais(motorProdutosHojeCentavos - motorProdutosComissaoHojeCentavos)}</Valor>
              </p>
            </div>
            <div className="flex flex-col items-center gap-1.5 shrink-0">
              <AnelProgresso percentual={shareMotor(motorProdutosHojeCentavos)} cor="var(--azul-eletrico)" tamanho={74} espessura={7} />
              <span className="text-[9px] text-neutral-500 dark:text-neutral-300 text-center leading-tight">
                do faturamento
                <br />
                de hoje
              </span>
            </div>
          </div>
        </CartaoVidro>
        <CartaoVidro tintColor="var(--roxo-premium)">
          <div className="flex items-center gap-2 mb-3 sm:mb-4">
            <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-purple-500/10 text-purple-500 shrink-0 ring-1 ring-purple-500/20">
              <Sparkles className="w-5 h-5" />
            </span>
            <p className="font-semibold text-neutral-800 dark:text-neutral-100">Serviços extras</p>
          </div>
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-neutral-500 dark:text-neutral-300 text-xs">Bruto</p>
              <p className="text-2xl font-extrabold text-purple-600 dark:text-purple-400">
                <Valor>{formatarReais(motorExtraHojeCentavos)}</Valor>
              </p>
              <p className="text-neutral-500 dark:text-neutral-300 text-xs mt-0.5 sm:mt-1">Comissão dos barbeiros</p>
              <p className="text-lg font-bold text-purple-600 dark:text-purple-400">
                <Valor>{formatarReais(motorExtraComissaoHojeCentavos)}</Valor>
              </p>
              <p className="flex items-center gap-1 text-neutral-500 dark:text-neutral-300 text-xs mt-1.5 sm:mt-2">
                Margem líquida de lucro
              </p>
              <p className="inline-block rounded-lg px-2 py-0.5 mt-1 text-xl font-extrabold text-green-600 dark:text-green-300 bg-green-500/10 dark:bg-green-400/10">
                <Valor>{formatarReais(motorExtraHojeCentavos - motorExtraComissaoHojeCentavos)}</Valor>
              </p>
            </div>
            <div className="flex flex-col items-center gap-1.5 shrink-0">
              <AnelProgresso percentual={shareMotor(motorExtraHojeCentavos)} cor="var(--roxo-premium)" tamanho={74} espessura={7} />
              <span className="text-[9px] text-neutral-500 dark:text-neutral-300 text-center leading-tight">
                do faturamento
                <br />
                de hoje
              </span>
            </div>
          </div>
        </CartaoVidro>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
        <CartaoVidro className="lg:col-span-2" tintColor="var(--dourado)">
          <h2 className="text-sm font-semibold text-neutral-700 dark:text-neutral-200 mb-1">Evolução do faturamento</h2>
          <p className="text-xs text-neutral-500 dark:text-neutral-300 mb-4">Últimos dias, dia a dia</p>
          <GraficoFaturamento dados30={dadosGrafico} dadosMensais={dadosMensais} />
        </CartaoVidro>
        <CartaoVidro tintColor="var(--dourado)">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-neutral-700 dark:text-neutral-200 mb-3">
            <Award className="w-4 h-4 text-orange-500" />
            Serviços mais vendidos (mês)
          </h2>
          <div className="space-y-3">
            {rankingServicos.map((r, i) => (
              <div key={r.nome} className="flex items-center justify-between text-sm">
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-[11px] font-bold text-white shrink-0 ${
                      MEDALHAS[i] ?? "bg-neutral-400 dark:bg-neutral-700"
                    }`}
                  >
                    {i + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="font-medium truncate">{r.nome}</p>
                    <p className="text-neutral-500 dark:text-neutral-300 text-xs">{r.qtd} atendimentos</p>
                  </div>
                </div>
                <p className="font-semibold shrink-0">
                  <Valor>{formatarReais(r.totalCentavos)}</Valor>
                </p>
              </div>
            ))}
            {rankingServicos.length === 0 && (
              <div className="flex flex-col items-center justify-center text-center py-8 gap-2">
                <span className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-white/5 ring-1 ring-white/10">
                  <Award className="w-5 h-5" style={{ color: "var(--dourado)" }} />
                </span>
                <p className="text-neutral-500 dark:text-neutral-300 text-sm">Nenhum serviço vendido no mês ainda.</p>
                <p className="text-neutral-400 dark:text-neutral-500 text-xs">O ranking aparece aqui assim que o primeiro atendimento for concluído.</p>
              </div>
            )}
          </div>
        </CartaoVidro>
      </div>

      <h2 className="flex items-center gap-2 text-base sm:text-lg font-semibold mb-2 sm:mb-3">
        <Wallet className="w-4 h-4 sm:w-4.5 sm:h-4.5 text-orange-500" />
        Este mês
      </h2>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-6">
        <CartaoVidro tintColor="var(--dourado)">
          <div className="flex items-center gap-1.5 sm:gap-2 mb-1">
            <Wallet className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" style={{ color: "var(--dourado)" }} />
            <p className="text-neutral-500 dark:text-neutral-300 text-xs sm:text-sm">Faturamento da semana</p>
          </div>
          <p className="text-lg sm:text-2xl font-bold text-orange-600 dark:text-orange-400 mb-1"><Valor>{formatarReais(faturamentoSemana)}</Valor></p>
          <Variacao atual={faturamentoSemana} anterior={faturamentoSemanaAnterior} />
        </CartaoVidro>
        <CartaoVidro tintColor="var(--verde-esmeralda)">
          <div className="flex items-center gap-1.5 sm:gap-2 mb-1">
            <TrendingUp className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" style={{ color: "var(--verde-esmeralda)" }} />
            <p className="text-neutral-500 dark:text-neutral-300 text-xs sm:text-sm">Lucro estimado</p>
          </div>
          <p className={`text-lg sm:text-2xl font-bold mb-1 ${lucroMes < 0 ? "text-red-600" : "text-green-600"}`}>
            <Valor>{formatarReais(lucroMes)}</Valor>
          </p>
          <Variacao atual={lucroMes} anterior={lucroMesAnterior} />
        </CartaoVidro>
        <CartaoVidro tintColor="var(--azul-eletrico)">
          <div className="flex items-center gap-1.5 sm:gap-2 mb-1">
            <CalendarCheck className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" style={{ color: "var(--azul-eletrico)" }} />
            <p className="text-neutral-500 dark:text-neutral-300 text-xs sm:text-sm">Atendimentos</p>
          </div>
          <p className="text-lg sm:text-2xl font-bold text-orange-600 dark:text-orange-400 mb-1">{qtdAtendimentosMes}</p>
          <Variacao atual={qtdAtendimentosMes} anterior={qtdAtendimentosMesAnterior} />
        </CartaoVidro>
        <CartaoVidro tintColor="var(--roxo-premium)">
          <div className="flex items-center gap-1.5 sm:gap-2 mb-1">
            <Tag className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" style={{ color: "var(--roxo-premium)" }} />
            <p className="text-neutral-500 dark:text-neutral-300 text-xs sm:text-sm">Ticket médio (por atendimento)</p>
          </div>
          <p className="text-lg sm:text-2xl font-bold text-orange-600 dark:text-orange-400 mb-1"><Valor>{formatarReais(ticketMedioMes)}</Valor></p>
          <Variacao atual={ticketMedioMes} anterior={ticketMedioMesAnterior} />
          <div className="mt-2 pt-2 sm:mt-3 sm:pt-3 border-t border-neutral-100 dark:border-white/10">
            <p className="text-neutral-500 dark:text-neutral-300 text-xs">Ticket médio (por cliente)</p>
            <p className="text-base sm:text-lg font-semibold text-neutral-700 dark:text-neutral-200">
              <Valor>{formatarReais(ticketMedioPorClienteMes)}</Valor>
            </p>
            <Variacao atual={ticketMedioPorClienteMes} anterior={ticketMedioPorClienteMesAnterior} />
          </div>
        </CartaoVidro>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-3 sm:gap-4 mb-6">
        <CartaoVidro className="flex flex-col justify-center min-h-[68px] sm:min-h-0">
          <p className="text-neutral-500 dark:text-neutral-300 text-xs sm:text-sm">Na fila agora</p>
          <p className="text-xl sm:text-2xl font-bold text-orange-600 dark:text-orange-400">{aguardando}</p>
        </CartaoVidro>
        <CartaoVidro className="flex flex-col justify-center min-h-[68px] sm:min-h-0">
          <p className="text-neutral-500 dark:text-neutral-300 text-xs sm:text-sm">Em atendimento</p>
          <p className="text-xl sm:text-2xl font-bold text-orange-600 dark:text-orange-400">{emAtendimento}</p>
        </CartaoVidro>
        <CartaoVidro className="flex flex-col justify-center min-h-[68px] sm:min-h-0">
          <p className="text-neutral-500 dark:text-neutral-300 text-xs sm:text-sm">Clientes únicos (mês)</p>
          <p className="text-xl sm:text-2xl font-bold text-orange-600 dark:text-orange-400">{clientesUnicos.size}</p>
        </CartaoVidro>
        <CartaoVidro className="flex flex-col justify-center min-h-[68px] sm:min-h-0">
          <p className="text-neutral-500 dark:text-neutral-300 text-xs sm:text-sm">Clientes novos (mês)</p>
          <p className="text-xl sm:text-2xl font-bold text-orange-600 dark:text-orange-400">{clientesNovos}</p>
        </CartaoVidro>
        <CartaoVidro className="flex flex-col justify-center min-h-[68px] sm:min-h-0">
          <p className="text-neutral-500 dark:text-neutral-300 text-xs sm:text-sm">Clientes recorrentes (mês)</p>
          <p className="text-xl sm:text-2xl font-bold text-orange-600 dark:text-orange-400">{clientesRecorrentes}</p>
        </CartaoVidro>
      </div>

      <div className="relative pb-2">
        <div
          className="hidden dark:block absolute bottom-0 right-0 w-full max-w-xl h-20 pointer-events-none"
          style={{
            backgroundImage:
              "linear-gradient(-80deg, transparent 0%, transparent 58%, rgba(251,191,36,0.22) 72%, rgba(252,211,77,0.5) 80%, rgba(251,191,36,0.22) 88%, transparent 100%)",
          }}
        />
        <h2 className="relative flex items-center gap-2 text-base sm:text-lg font-semibold mb-2 sm:mb-3">
          <Users className="w-4 h-4 sm:w-4.5 sm:h-4.5 text-orange-500" />
          Faturamento por barbeiro (mês)
        </h2>
        <div className="relative grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-6">
          {rankingBarbeiros.map((b) => {
            const participacao = totalRankingBarbeiros > 0 ? (b.totalCentavos / totalRankingBarbeiros) * 100 : 0;
            return (
              <div
                key={b.nome}
                className="cartao-painel relative bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-3 sm:p-4 text-sm shadow-sm"
              >
                {/* layout compacto — só no mobile */}
                <div className="sm:hidden flex flex-col gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <AvatarPessoa nome={b.nome} fotoUrl={b.fotoUrl} tamanho={30} />
                    <p className="font-medium truncate text-xs">{b.nome}</p>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-bold text-orange-600 dark:text-orange-400 truncate">
                      <Valor>{formatarReais(b.totalCentavos)}</Valor>
                    </p>
                    <AnelProgresso percentual={participacao} cor="var(--azul-eletrico)" tamanho={32} espessura={4} />
                  </div>
                </div>

                {/* layout original — sm e acima, sem alterações */}
                <div className="hidden sm:flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <AvatarPessoa nome={b.nome} fotoUrl={b.fotoUrl} tamanho={40} />
                    <div className="min-w-0">
                      <p className="font-medium truncate">{b.nome}</p>
                      <p className="text-lg font-bold text-orange-600 dark:text-orange-400">
                        <Valor>{formatarReais(b.totalCentavos)}</Valor>
                      </p>
                    </div>
                  </div>
                  <AnelProgresso percentual={participacao} cor="var(--azul-eletrico)" tamanho={48} espessura={5} />
                </div>
              </div>
            );
          })}
          {rankingBarbeiros.length === 0 && (
            <p className="text-neutral-500 dark:text-neutral-300 text-sm">Nenhum atendimento no mês.</p>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <Link href="/admin/indicadores" className="text-orange-600 dark:text-orange-400 hover:underline text-sm">
          Ver indicadores por barbeiro →
        </Link>
        <Link href="/admin/financeiro" className="text-orange-600 dark:text-orange-400 hover:underline text-sm">
          Ver relatório financeiro completo →
        </Link>
        <Link href="/admin/eficiencia" className="text-orange-600 dark:text-orange-400 hover:underline text-sm">
          Ver eficiência dos barbeiros →
        </Link>
        <Link href="/fila" className="text-orange-600 dark:text-orange-400 hover:underline text-sm">
          Abrir painel da fila →
        </Link>
      </div>
    </div>
  );
}

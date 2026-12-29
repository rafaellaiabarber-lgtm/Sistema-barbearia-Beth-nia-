import Link from "next/link";
import { ShoppingCart, BarChart3, ThumbsUp, ThumbsDown, Scissors, Package, Sparkles } from "lucide-react";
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

  const porBarbeiro = new Map<string, { nome: string; totalCentavos: number; qtd: number }>();
  for (const a of atendimentosMes) {
    if (!a.barbeiro) continue;
    const atual = porBarbeiro.get(a.barbeiro.id) ?? { nome: a.barbeiro.nome, totalCentavos: 0, qtd: 0 };
    atual.totalCentavos += a.precoTotalCentavos;
    atual.qtd += 1;
    porBarbeiro.set(a.barbeiro.id, atual);
  }
  const rankingBarbeiros = [...porBarbeiro.values()].sort((a, b) => b.totalCentavos - a.totalCentavos);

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

  const totalMotoresHoje = motorPrincipalHojeCentavos + motorProdutosHojeCentavos + motorExtraHojeCentavos;
  const shareMotor = (valor: number) => (totalMotoresHoje > 0 ? (valor / totalMotoresHoje) * 100 : 0);

  return (
    <div>
      <TituloSecao
        titulo="Visão"
        destaque="geral"
        subtitulo="Acompanhe os principais indicadores da sua barbearia."
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <CartaoEstatistica
          icon={ShoppingCart}
          label="Faturamento hoje"
          valor={<Valor>{formatarReais(faturamentoHoje)}</Valor>}
          gradienteDe="var(--color-blue-600)"
          gradienteAte="var(--color-purple-600)"
          extra={<Variacao atual={faturamentoHoje} anterior={faturamentoDiaAnterior} pilula comparativo="vs. ontem" />}
        />
        <CartaoEstatistica
          icon={BarChart3}
          label="Faturamento do mês"
          valor={<Valor>{formatarReais(faturamentoMes)}</Valor>}
          gradienteDe="var(--color-amber-400)"
          gradienteAte="var(--color-orange-600)"
          extra={<Variacao atual={faturamentoMes} anterior={faturamentoMesAnterior} pilula comparativo="vs. mês anterior" />}
        />
        <Link href="/admin/assinaturas" className="block">
          <CartaoEstatistica
            icon={ThumbsUp}
            label="Assinaturas ativas"
            valor={assinaturasAtivas}
            gradienteDe="var(--color-green-500)"
            gradienteAte="var(--color-emerald-700)"
          />
        </Link>
        <Link href="/admin/assinaturas" className="block">
          <CartaoEstatistica
            icon={ThumbsDown}
            label="Inadimplências"
            valor={inadimplentes.length}
            gradienteDe="var(--color-red-500)"
            gradienteAte="var(--color-rose-700)"
          />
        </Link>
      </div>

      <TituloSecao titulo="Os 3 motores" destaque="— hoje" />
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8 -mt-4">
        <CartaoVidro className="flex items-start justify-between">
          <div>
            <p className="text-neutral-500 dark:text-neutral-400 text-sm mb-1">Corte &amp; Barba</p>
            <p className="text-neutral-400 dark:text-neutral-500 text-xs">Bruto</p>
            <p className="text-lg font-bold text-orange-600 dark:text-orange-400">
              <Valor>{formatarReais(motorPrincipalHojeCentavos)}</Valor>
            </p>
            <p className="text-neutral-400 dark:text-neutral-500 text-xs mt-1">Comissão dos barbeiros</p>
            <p className="text-lg font-bold text-orange-600 dark:text-orange-400">
              <Valor>{formatarReais(motorPrincipalComissaoHojeCentavos)}</Valor>
            </p>
            <p className="text-neutral-400 dark:text-neutral-500 text-xs mt-1">Margem líquida de lucro</p>
            <p className="text-lg font-bold text-orange-600 dark:text-orange-400">
              <Valor>{formatarReais(motorPrincipalHojeCentavos - motorPrincipalComissaoHojeCentavos)}</Valor>
            </p>
          </div>
          <div className="flex flex-col items-center gap-2 shrink-0">
            <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-orange-500/10 text-orange-500">
              <Scissors className="w-5 h-5" />
            </span>
            <AnelProgresso percentual={shareMotor(motorPrincipalHojeCentavos)} cor="var(--color-orange-500)" tamanho={52} />
            <span className="text-[9px] text-neutral-400 dark:text-neutral-500 text-center leading-tight">
              do faturamento
              <br />
              de hoje
            </span>
          </div>
        </CartaoVidro>
        <CartaoVidro className="flex items-start justify-between">
          <div>
            <p className="text-neutral-500 dark:text-neutral-400 text-sm mb-1">Produtos</p>
            <p className="text-neutral-400 dark:text-neutral-500 text-xs">Bruto</p>
            <p className="text-lg font-bold text-blue-600 dark:text-blue-400">
              <Valor>{formatarReais(motorProdutosHojeCentavos)}</Valor>
            </p>
            <p className="text-neutral-400 dark:text-neutral-500 text-xs mt-1">Comissão dos barbeiros</p>
            <p className="text-lg font-bold text-blue-600 dark:text-blue-400">
              <Valor>{formatarReais(motorProdutosComissaoHojeCentavos)}</Valor>
            </p>
            <p className="text-neutral-400 dark:text-neutral-500 text-xs mt-1">Margem líquida de lucro</p>
            <p className="text-lg font-bold text-blue-600 dark:text-blue-400">
              <Valor>{formatarReais(motorProdutosHojeCentavos - motorProdutosComissaoHojeCentavos)}</Valor>
            </p>
          </div>
          <div className="flex flex-col items-center gap-2 shrink-0">
            <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-blue-500/10 text-blue-500">
              <Package className="w-5 h-5" />
            </span>
            <AnelProgresso percentual={shareMotor(motorProdutosHojeCentavos)} cor="var(--color-blue-500)" tamanho={52} />
            <span className="text-[9px] text-neutral-400 dark:text-neutral-500 text-center leading-tight">
              do faturamento
              <br />
              de hoje
            </span>
          </div>
        </CartaoVidro>
        <CartaoVidro className="flex items-start justify-between">
          <div>
            <p className="text-neutral-500 dark:text-neutral-400 text-sm mb-1">Serviços extras</p>
            <p className="text-neutral-400 dark:text-neutral-500 text-xs">Bruto</p>
            <p className="text-lg font-bold text-purple-600 dark:text-purple-400">
              <Valor>{formatarReais(motorExtraHojeCentavos)}</Valor>
            </p>
            <p className="text-neutral-400 dark:text-neutral-500 text-xs mt-1">Comissão dos barbeiros</p>
            <p className="text-lg font-bold text-purple-600 dark:text-purple-400">
              <Valor>{formatarReais(motorExtraComissaoHojeCentavos)}</Valor>
            </p>
            <p className="text-neutral-400 dark:text-neutral-500 text-xs mt-1">Margem líquida de lucro</p>
            <p className="text-lg font-bold text-purple-600 dark:text-purple-400">
              <Valor>{formatarReais(motorExtraHojeCentavos - motorExtraComissaoHojeCentavos)}</Valor>
            </p>
          </div>
          <div className="flex flex-col items-center gap-2 shrink-0">
            <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-purple-500/10 text-purple-500">
              <Sparkles className="w-5 h-5" />
            </span>
            <AnelProgresso percentual={shareMotor(motorExtraHojeCentavos)} cor="var(--color-purple-500)" tamanho={52} />
            <span className="text-[9px] text-neutral-400 dark:text-neutral-500 text-center leading-tight">
              do faturamento
              <br />
              de hoje
            </span>
          </div>
        </CartaoVidro>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-8">
        <CartaoVidro className="lg:col-span-2">
          <h2 className="text-sm font-semibold text-neutral-700 dark:text-neutral-200 mb-1">Evolução do faturamento</h2>
          <p className="text-xs text-neutral-400 dark:text-neutral-500 mb-4">Últimos dias, dia a dia</p>
          <GraficoFaturamento dados30={dadosGrafico} />
        </CartaoVidro>
        <CartaoVidro>
          <h2 className="text-sm font-semibold text-neutral-700 dark:text-neutral-200 mb-3">Serviços mais vendidos (mês)</h2>
          <div className="space-y-2">
            {rankingServicos.map((r, i) => (
              <div key={r.nome} className="flex items-center justify-between text-sm">
                <div className="flex items-center gap-2">
                  <span className="text-orange-600 dark:text-orange-400 font-bold w-5 text-center">{i + 1}º</span>
                  <span className="font-medium">{r.nome}</span>
                </div>
                <div className="text-right">
                  <p className="font-semibold">{r.qtd}x</p>
                </div>
              </div>
            ))}
            {rankingServicos.length === 0 && (
              <p className="text-neutral-400 dark:text-neutral-500 text-sm">Nenhum serviço vendido no mês.</p>
            )}
          </div>
        </CartaoVidro>
      </div>

      <h2 className="text-lg font-semibold mb-3">Este mês</h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <CartaoVidro>
          <p className="text-neutral-500 dark:text-neutral-400 text-sm">Faturamento da semana</p>
          <p className="text-2xl font-bold text-orange-600 dark:text-orange-400 mb-1"><Valor>{formatarReais(faturamentoSemana)}</Valor></p>
          <Variacao atual={faturamentoSemana} anterior={faturamentoSemanaAnterior} />
        </CartaoVidro>
        <CartaoVidro>
          <p className="text-neutral-500 dark:text-neutral-400 text-sm">Lucro estimado</p>
          <p className={`text-2xl font-bold mb-1 ${lucroMes < 0 ? "text-red-600" : "text-green-600"}`}>
            <Valor>{formatarReais(lucroMes)}</Valor>
          </p>
          <Variacao atual={lucroMes} anterior={lucroMesAnterior} />
        </CartaoVidro>
        <CartaoVidro>
          <p className="text-neutral-500 dark:text-neutral-400 text-sm">Atendimentos</p>
          <p className="text-2xl font-bold text-orange-600 dark:text-orange-400 mb-1">{qtdAtendimentosMes}</p>
          <Variacao atual={qtdAtendimentosMes} anterior={qtdAtendimentosMesAnterior} />
        </CartaoVidro>
        <CartaoVidro>
          <p className="text-neutral-500 dark:text-neutral-400 text-sm">Ticket médio (por atendimento)</p>
          <p className="text-2xl font-bold text-orange-600 dark:text-orange-400 mb-1"><Valor>{formatarReais(ticketMedioMes)}</Valor></p>
          <Variacao atual={ticketMedioMes} anterior={ticketMedioMesAnterior} />
          <div className="mt-3 pt-3 border-t border-neutral-100 dark:border-white/10">
            <p className="text-neutral-500 dark:text-neutral-400 text-xs">Ticket médio (por cliente)</p>
            <p className="text-lg font-semibold text-neutral-700 dark:text-neutral-200">
              <Valor>{formatarReais(ticketMedioPorClienteMes)}</Valor>
            </p>
            <Variacao atual={ticketMedioPorClienteMes} anterior={ticketMedioPorClienteMesAnterior} />
          </div>
        </CartaoVidro>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-8">
        <CartaoVidro>
          <p className="text-neutral-500 dark:text-neutral-400 text-sm">Na fila agora</p>
          <p className="text-2xl font-bold text-orange-600 dark:text-orange-400">{aguardando}</p>
        </CartaoVidro>
        <CartaoVidro>
          <p className="text-neutral-500 dark:text-neutral-400 text-sm">Em atendimento</p>
          <p className="text-2xl font-bold text-orange-600 dark:text-orange-400">{emAtendimento}</p>
        </CartaoVidro>
        <CartaoVidro>
          <p className="text-neutral-500 dark:text-neutral-400 text-sm">Clientes únicos (mês)</p>
          <p className="text-2xl font-bold text-orange-600 dark:text-orange-400">{clientesUnicos.size}</p>
        </CartaoVidro>
        <CartaoVidro>
          <p className="text-neutral-500 dark:text-neutral-400 text-sm">Clientes novos (mês)</p>
          <p className="text-2xl font-bold text-orange-600 dark:text-orange-400">{clientesNovos}</p>
        </CartaoVidro>
        <CartaoVidro>
          <p className="text-neutral-500 dark:text-neutral-400 text-sm">Clientes recorrentes (mês)</p>
          <p className="text-2xl font-bold text-orange-600 dark:text-orange-400">{clientesRecorrentes}</p>
        </CartaoVidro>
      </div>

      <div>
        <h2 className="text-lg font-semibold mb-3">Faturamento por barbeiro (mês)</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mb-8">
          {rankingBarbeiros.map((b) => (
            <div
              key={b.nome}
              className="cartao-painel flex items-center justify-between bg-white dark:bg-white/[0.04] dark:backdrop-blur-xl border border-black/5 dark:border-white/10 rounded-xl p-3 text-sm shadow-sm"
            >
              <span className="font-medium">{b.nome}</span>
              <div className="text-right">
                <p className="font-semibold text-orange-600 dark:text-orange-400"><Valor>{formatarReais(b.totalCentavos)}</Valor></p>
                <p className="text-neutral-400 dark:text-neutral-500 text-xs">{b.qtd} atendimento(s)</p>
              </div>
            </div>
          ))}
          {rankingBarbeiros.length === 0 && (
            <p className="text-neutral-400 dark:text-neutral-500 text-sm">Nenhum atendimento no mês.</p>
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

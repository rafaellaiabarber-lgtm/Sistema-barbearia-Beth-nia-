import Link from "next/link";
import { GitCompare, BarChart3, Scissors, Users, UserPlus, RotateCcw, HandCoins, Wallet, Receipt, CalendarDays, TrendingUp } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/session";
import { formatarReais } from "@/lib/format";
import { comissaoServicos, comissaoProdutos } from "@/lib/comissao";
import { calcularIntervalo, intervaloAnterior } from "@/lib/periodo";
import { TituloSecao } from "../ui/section-heading";
import { CartaoEstatistica } from "../ui/stat-card";
import { Variacao } from "../variacao";
import { Valor } from "../../valor";

function paraCampoData(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function intervaloDoDia(dataStr: string) {
  return { inicio: new Date(`${dataStr}T00:00:00`), fim: new Date(`${dataStr}T23:59:59.999`) };
}

function formatarDataBR(dataStr: string) {
  const [ano, mes, dia] = dataStr.split("-");
  return `${dia}/${mes}/${ano}`;
}

// Quantos dias tem o intervalo (inclusive nas duas pontas) — usado pra calcular médias por dia.
function numeroDiasNoIntervalo(inicioStr: string, fimStr: string) {
  const inicio = new Date(`${inicioStr}T00:00:00`);
  const fim = new Date(`${fimStr}T00:00:00`);
  return Math.round((fim.getTime() - inicio.getTime()) / 86400000) + 1;
}

// Atalho "comparar automático": período atual (até agora) vs o mesmo intervalo no período anterior.
function presetComparativo(periodo: "hoje" | "semana" | "mes", agora: Date) {
  const atual = calcularIntervalo(periodo, agora);
  const anterior = intervaloAnterior(periodo, atual.inicio, atual.fim);
  return {
    inicioA: paraCampoData(atual.inicio),
    fimA: paraCampoData(atual.fim),
    inicioB: paraCampoData(anterior.inicio),
    fimB: paraCampoData(anterior.fim),
  };
}

async function buscarMetricas(barbeariaId: string, inicio: Date, fim: Date, numeroDias: number) {
  const [atendimentos, vendasProduto] = await Promise.all([
    prisma.atendimento.findMany({
      where: { barbeariaId, status: "CONCLUIDO", concluidoEm: { gte: inicio, lte: fim } },
      include: { barbeiro: true, servicos: true, cliente: true },
    }),
    prisma.vendaProduto.findMany({
      where: { barbeariaId, criadoEm: { gte: inicio, lte: fim } },
      include: { barbeiro: true },
    }),
  ]);

  // Faturamento completo = serviços + produtos (os dois motores de venda), não só atendimentos.
  const faturamentoServicosCentavos = atendimentos.reduce((s, a) => s + a.precoTotalCentavos, 0);
  const faturamentoProdutosCentavos = vendasProduto.reduce((s, v) => s + v.totalCentavos, 0);
  const faturamentoCentavos = faturamentoServicosCentavos + faturamentoProdutosCentavos;

  const qtd = atendimentos.length;

  const comissaoServicosCentavos = atendimentos.reduce(
    (s, a) => s + (a.barbeiro ? comissaoServicos(a.servicos, a.barbeiro.comissaoPercentual) : 0),
    0
  );
  const comissaoProdutosCentavos = comissaoProdutos(vendasProduto);
  const comissaoCentavos = comissaoServicosCentavos + comissaoProdutosCentavos;

  // Cliente novo = o cadastro dele foi criado dentro desse mesmo intervalo (primeira vez que
  // apareceu); recorrente = já existia antes do intervalo começar. Mesmo critério usado na Visão geral.
  const clientesUnicosMap = new Map<string, Date>();
  for (const a of atendimentos) {
    if (!clientesUnicosMap.has(a.cliente.id)) clientesUnicosMap.set(a.cliente.id, a.cliente.criadoEm);
  }
  let clientesNovos = 0;
  for (const criadoEm of clientesUnicosMap.values()) {
    if (criadoEm >= inicio) clientesNovos += 1;
  }
  const clientesRecorrentes = clientesUnicosMap.size - clientesNovos;

  const ticketMedioAtendimentoCentavos = qtd > 0 ? Math.round(faturamentoCentavos / qtd) : 0;
  const ticketMedioClienteCentavos =
    clientesUnicosMap.size > 0 ? Math.round(faturamentoCentavos / clientesUnicosMap.size) : 0;

  const mediaFaturamentoPorDiaCentavos = numeroDias > 0 ? Math.round(faturamentoCentavos / numeroDias) : 0;
  const mediaAtendimentosPorDia = numeroDias > 0 ? qtd / numeroDias : 0;

  const porBarbeiroMap = new Map<string, { nome: string; faturamentoCentavos: number; comissaoCentavos: number }>();
  for (const a of atendimentos) {
    if (!a.barbeiro) continue;
    const atual = porBarbeiroMap.get(a.barbeiro.id) ?? { nome: a.barbeiro.nome, faturamentoCentavos: 0, comissaoCentavos: 0 };
    atual.faturamentoCentavos += a.precoTotalCentavos;
    atual.comissaoCentavos += comissaoServicos(a.servicos, a.barbeiro.comissaoPercentual);
    porBarbeiroMap.set(a.barbeiro.id, atual);
  }
  for (const v of vendasProduto) {
    if (!v.barbeiroId || !v.barbeiro) continue;
    const atual = porBarbeiroMap.get(v.barbeiroId) ?? { nome: v.barbeiro.nome, faturamentoCentavos: 0, comissaoCentavos: 0 };
    atual.faturamentoCentavos += v.totalCentavos;
    atual.comissaoCentavos += comissaoProdutos([v]);
    porBarbeiroMap.set(v.barbeiroId, atual);
  }
  const porBarbeiro = [...porBarbeiroMap.values()].sort((a, b) => b.faturamentoCentavos - a.faturamentoCentavos);

  return {
    faturamentoCentavos,
    qtd,
    comissaoCentavos,
    clientesUnicos: clientesUnicosMap.size,
    clientesNovos,
    clientesRecorrentes,
    ticketMedioAtendimentoCentavos,
    ticketMedioClienteCentavos,
    mediaFaturamentoPorDiaCentavos,
    mediaAtendimentosPorDia,
    porBarbeiro,
  };
}

type Metricas = Awaited<ReturnType<typeof buscarMetricas>>;

function CardPeriodo({ titulo, m, comparar }: { titulo: string; m: Metricas; comparar?: Metricas }) {
  const ehA = comparar !== undefined;

  return (
    <div>
      <p className="text-neutral-500 dark:text-neutral-400 text-sm font-semibold mb-3">{titulo}</p>

      <CartaoEstatistica
        icon={BarChart3}
        label="Faturamento (serviços + produtos)"
        valor={<Valor>{formatarReais(m.faturamentoCentavos)}</Valor>}
        gradienteDe="var(--dourado)"
        gradienteAte="var(--dourado-claro)"
        corTexto="var(--dourado-contraste)"
        className="mb-3"
        extra={ehA ? <Variacao atual={m.faturamentoCentavos} anterior={comparar!.faturamentoCentavos} pilula /> : undefined}
      />

      <div className="grid grid-cols-2 gap-3 mb-5">
        <CartaoEstatistica
          icon={Scissors}
          label="Atendimentos"
          valor={m.qtd}
          gradienteDe="var(--azul-eletrico)"
          gradienteAte="var(--color-blue-700)"
          extra={ehA ? <Variacao atual={m.qtd} anterior={comparar!.qtd} pilula /> : undefined}
        />
        <CartaoEstatistica
          icon={Users}
          label="Clientes únicos"
          valor={m.clientesUnicos}
          gradienteDe="var(--roxo-premium)"
          gradienteAte="var(--color-purple-800)"
          extra={ehA ? <Variacao atual={m.clientesUnicos} anterior={comparar!.clientesUnicos} pilula /> : undefined}
        />
        <CartaoEstatistica
          icon={UserPlus}
          label="Clientes novos"
          valor={m.clientesNovos}
          gradienteDe="var(--verde-esmeralda)"
          gradienteAte="var(--color-emerald-700)"
          extra={ehA ? <Variacao atual={m.clientesNovos} anterior={comparar!.clientesNovos} pilula /> : undefined}
        />
        <CartaoEstatistica
          icon={RotateCcw}
          label="Clientes recorrentes"
          valor={m.clientesRecorrentes}
          gradienteDe="var(--azul-eletrico)"
          gradienteAte="var(--color-blue-900)"
          extra={ehA ? <Variacao atual={m.clientesRecorrentes} anterior={comparar!.clientesRecorrentes} pilula /> : undefined}
        />
      </div>

      <h3 className="flex items-center gap-1.5 text-sm font-semibold text-neutral-700 dark:text-neutral-200 mb-2">
        <HandCoins className="w-4 h-4 text-orange-500 dark:text-[var(--dourado)]" /> Indicadores financeiros
      </h3>
      <div className="grid grid-cols-2 gap-3">
        <CartaoEstatistica
          icon={HandCoins}
          label="Comissões"
          valor={<Valor>{formatarReais(m.comissaoCentavos)}</Valor>}
          gradienteDe="var(--vermelho-premium)"
          gradienteAte="var(--color-red-800)"
          extra={ehA ? <Variacao atual={m.comissaoCentavos} anterior={comparar!.comissaoCentavos} pilula /> : undefined}
        />
        <CartaoEstatistica
          icon={Wallet}
          label="Ticket médio (por cliente)"
          valor={<Valor>{formatarReais(m.ticketMedioClienteCentavos)}</Valor>}
          gradienteDe="var(--roxo-premium)"
          gradienteAte="var(--color-purple-700)"
          extra={ehA ? <Variacao atual={m.ticketMedioClienteCentavos} anterior={comparar!.ticketMedioClienteCentavos} pilula /> : undefined}
        />
        <CartaoEstatistica
          icon={Receipt}
          label="Faturamento por atendimento"
          valor={<Valor>{formatarReais(m.ticketMedioAtendimentoCentavos)}</Valor>}
          gradienteDe="var(--azul-eletrico)"
          gradienteAte="var(--color-blue-800)"
          extra={ehA ? <Variacao atual={m.ticketMedioAtendimentoCentavos} anterior={comparar!.ticketMedioAtendimentoCentavos} pilula /> : undefined}
        />
        <CartaoEstatistica
          icon={CalendarDays}
          label="Média de faturamento por dia"
          valor={<Valor>{formatarReais(m.mediaFaturamentoPorDiaCentavos)}</Valor>}
          gradienteDe="var(--verde-esmeralda)"
          gradienteAte="var(--color-emerald-800)"
          extra={ehA ? <Variacao atual={m.mediaFaturamentoPorDiaCentavos} anterior={comparar!.mediaFaturamentoPorDiaCentavos} pilula /> : undefined}
        />
        <CartaoEstatistica
          icon={CalendarDays}
          label="Média de atendimentos por dia"
          valor={m.mediaAtendimentosPorDia.toFixed(1)}
          gradienteDe="var(--dourado)"
          gradienteAte="var(--color-orange-800)"
          corTexto="var(--dourado-contraste)"
          className="col-span-2 sm:col-span-1"
          extra={ehA ? <Variacao atual={m.mediaAtendimentosPorDia} anterior={comparar!.mediaAtendimentosPorDia} pilula /> : undefined}
        />
      </div>

      {m.porBarbeiro.length > 0 && (
        <details className="mt-4 pt-3 border-t border-black/5 dark:border-white/10">
          <summary className="cursor-pointer text-sm text-orange-600 dark:text-[var(--dourado)] hover:underline select-none">
            Por barbeiro ({m.porBarbeiro.length})
          </summary>
          <div className="mt-2 space-y-2">
            {m.porBarbeiro.map((b) => (
              <div key={b.nome} className="flex items-center justify-between gap-2 text-sm">
                <span className="text-neutral-700 dark:text-neutral-200">{b.nome}</span>
                <span className="text-neutral-500 dark:text-neutral-400 text-xs text-right">
                  faturamento <Valor>{formatarReais(b.faturamentoCentavos)}</Valor> · comissão{" "}
                  <Valor>{formatarReais(b.comissaoCentavos)}</Valor>
                </span>
              </div>
            ))}
          </div>
        </details>
      )}
    </div>
  );
}

function EvolucaoFaturamento({
  labelAnterior,
  valorAnteriorCentavos,
  labelAtual,
  valorAtualCentavos,
}: {
  labelAnterior: string;
  valorAnteriorCentavos: number;
  labelAtual: string;
  valorAtualCentavos: number;
}) {
  const max = Math.max(valorAnteriorCentavos, valorAtualCentavos, 1);
  const alturaMax = 160;
  const alturaAnterior = Math.max(6, Math.round((valorAnteriorCentavos / max) * alturaMax));
  const alturaAtual = Math.max(6, Math.round((valorAtualCentavos / max) * alturaMax));
  const crescimento = valorAnteriorCentavos > 0 ? ((valorAtualCentavos - valorAnteriorCentavos) / valorAnteriorCentavos) * 100 : null;
  const positivo = crescimento !== null && crescimento >= 0;
  const mostrarNovo = crescimento === null && valorAtualCentavos > 0;

  return (
    <div className="cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-5 shadow-sm mt-8">
      <h3 className="flex items-center gap-1.5 font-semibold mb-5">
        <TrendingUp className="w-4 h-4 text-orange-500 dark:text-[var(--dourado)]" /> Evolução do faturamento
      </h3>
      <div className="flex flex-col sm:flex-row items-center gap-5 sm:gap-6">
        <div className="flex-1 min-w-0 flex items-end justify-center gap-10 sm:gap-16" style={{ height: alturaMax + 48 }}>
          <div className="flex flex-col items-center gap-2 justify-end h-full w-[100px] sm:w-[170px] shrink-0">
            <span className="text-sm font-semibold text-neutral-600 dark:text-neutral-300 whitespace-nowrap">
              <Valor>{formatarReais(valorAnteriorCentavos)}</Valor>
            </span>
            <div className="w-14 sm:w-20 rounded-t-lg bg-neutral-300 dark:bg-white/15" style={{ height: alturaAnterior }} />
            <span className="text-xs text-neutral-500 dark:text-neutral-400 text-center max-w-[100px] sm:max-w-[160px]">
              {labelAnterior}
            </span>
          </div>
          <div className="flex flex-col items-center gap-2 justify-end h-full w-[100px] sm:w-[170px] shrink-0">
            <span className="text-sm font-bold text-orange-600 dark:text-[var(--dourado)] whitespace-nowrap">
              <Valor>{formatarReais(valorAtualCentavos)}</Valor>
            </span>
            <div
              className="w-14 sm:w-20 rounded-t-lg"
              style={{ height: alturaAtual, backgroundImage: "linear-gradient(to top, var(--dourado), var(--dourado-claro))" }}
            />
            <span className="text-xs text-neutral-500 dark:text-neutral-400 text-center max-w-[100px] sm:max-w-[160px]">
              {labelAtual}
            </span>
          </div>
        </div>
        {crescimento !== null && (
          <div
            className="shrink-0 rounded-xl px-3 py-2.5 text-center"
            style={{ backgroundColor: `color-mix(in srgb, ${positivo ? "var(--verde-esmeralda)" : "var(--vermelho-premium)"} 15%, transparent)` }}
          >
            <p className={`font-bold ${positivo ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400"}`}>
              {positivo ? "▲" : "▼"} {Math.abs(crescimento).toFixed(0)}%
            </p>
            <p className="text-neutral-500 dark:text-neutral-400 text-[11px] whitespace-nowrap">
              {positivo ? "de crescimento" : "de queda"}
            </p>
          </div>
        )}
        {mostrarNovo && (
          <div
            className="shrink-0 rounded-xl px-3 py-2.5 text-center"
            style={{ backgroundColor: "color-mix(in srgb, var(--verde-esmeralda) 15%, transparent)" }}
          >
            <p className="font-bold text-green-600 dark:text-green-400">novo</p>
            <p className="text-neutral-500 dark:text-neutral-400 text-[11px] whitespace-nowrap">sem período B</p>
          </div>
        )}
      </div>
    </div>
  );
}

export default async function ComparativoPage({
  searchParams,
}: {
  searchParams: Promise<{
    dataInicioA?: string;
    dataFimA?: string;
    dataInicioB?: string;
    dataFimB?: string;
  }>;
}) {
  const session = await requireSession(["ADMIN"]);
  const { dataInicioA, dataFimA, dataInicioB, dataFimB } = await searchParams;

  const hoje = new Date();

  const atalhos = [
    { label: "Dia anterior", preset: presetComparativo("hoje", hoje) },
    { label: "Semana", preset: presetComparativo("semana", hoje) },
    { label: "Mês", preset: presetComparativo("mes", hoje) },
  ];
  // Sem filtro escolhido ainda, já abre comparando automaticamente o mês atual com o anterior.
  const presetPadrao = atalhos[2].preset;

  const inicioAStr = dataInicioA || presetPadrao.inicioA;
  const fimAStr = dataFimA || presetPadrao.fimA;
  const inicioBStr = dataInicioB || presetPadrao.inicioB;
  const fimBStr = dataFimB || presetPadrao.fimB;

  const intervaloA = { inicio: intervaloDoDia(inicioAStr).inicio, fim: intervaloDoDia(fimAStr).fim };
  const intervaloB = { inicio: intervaloDoDia(inicioBStr).inicio, fim: intervaloDoDia(fimBStr).fim };

  const diasA = numeroDiasNoIntervalo(inicioAStr, fimAStr);
  const diasB = numeroDiasNoIntervalo(inicioBStr, fimBStr);

  const [metricasA, metricasB] = await Promise.all([
    buscarMetricas(session.barbeariaId, intervaloA.inicio, intervaloA.fim, diasA),
    buscarMetricas(session.barbeariaId, intervaloB.inicio, intervaloB.fim, diasB),
  ]);

  const labelA =
    inicioAStr === fimAStr ? formatarDataBR(inicioAStr) : `${formatarDataBR(inicioAStr)} até ${formatarDataBR(fimAStr)}`;
  const labelB =
    inicioBStr === fimBStr ? formatarDataBR(inicioBStr) : `${formatarDataBR(inicioBStr)} até ${formatarDataBR(fimBStr)}`;

  return (
    <div>
      <TituloSecao
        icon={GitCompare}
        titulo="Comparativo"
        destaque="de períodos"
        subtitulo="Escolha duas datas (ou dois intervalos) pra comparar — por exemplo, hoje com o mesmo dia do mês passado, ou uma semana com a semana equivalente do mês anterior."
        brilho
      />

      <div className="flex flex-wrap items-center gap-2 mb-4">
        <span className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">Comparar automático:</span>
        <div className="inline-flex rounded-full bg-neutral-100 dark:bg-white/[0.06] border border-neutral-200 dark:border-white/10 p-1 text-xs font-semibold shadow-sm dark:shadow-[0_4px_14px_-6px_rgba(0,0,0,0.5)]">
          {atalhos.map(({ label, preset }) => {
            const ativo =
              inicioAStr === preset.inicioA &&
              fimAStr === preset.fimA &&
              inicioBStr === preset.inicioB &&
              fimBStr === preset.fimB;
            return (
              <Link
                key={label}
                href={`/admin/comparativo?dataInicioA=${preset.inicioA}&dataFimA=${preset.fimA}&dataInicioB=${preset.inicioB}&dataFimB=${preset.fimB}`}
                className={`rounded-full px-3 py-1 transition-colors ${
                  ativo
                    ? "text-[var(--dourado-contraste)] shadow-sm"
                    : "text-neutral-500 dark:text-neutral-300 hover:text-neutral-700 dark:hover:text-white"
                }`}
                style={ativo ? { backgroundImage: "linear-gradient(to right, var(--dourado), var(--dourado-claro))" } : undefined}
              >
                {label}
              </Link>
            );
          })}
        </div>
      </div>

      <form
        method="get"
        className="flex flex-wrap items-end gap-6 mb-8 cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-4 shadow-sm"
      >
        <div className="flex flex-wrap items-end gap-3">
          <p className="w-full text-xs font-semibold text-neutral-500 dark:text-neutral-400">Período A</p>
          <div>
            <label className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">De</label>
            <input
              type="date"
              name="dataInicioA"
              defaultValue={inicioAStr}
              className="rounded-lg border border-neutral-300 dark:border-white/10 focus:outline-none focus:ring-2 focus:ring-[var(--dourado)]/40 focus:border-[var(--dourado)]/60 px-3 py-2 text-sm bg-white dark:bg-black/30"
            />
          </div>
          <div>
            <label className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">Até</label>
            <input
              type="date"
              name="dataFimA"
              defaultValue={fimAStr}
              className="rounded-lg border border-neutral-300 dark:border-white/10 focus:outline-none focus:ring-2 focus:ring-[var(--dourado)]/40 focus:border-[var(--dourado)]/60 px-3 py-2 text-sm bg-white dark:bg-black/30"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <p className="w-full text-xs font-semibold text-neutral-500 dark:text-neutral-400">Período B</p>
          <div>
            <label className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">De</label>
            <input
              type="date"
              name="dataInicioB"
              defaultValue={inicioBStr}
              className="rounded-lg border border-neutral-300 dark:border-white/10 focus:outline-none focus:ring-2 focus:ring-[var(--dourado)]/40 focus:border-[var(--dourado)]/60 px-3 py-2 text-sm bg-white dark:bg-black/30"
            />
          </div>
          <div>
            <label className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">Até</label>
            <input
              type="date"
              name="dataFimB"
              defaultValue={fimBStr}
              className="rounded-lg border border-neutral-300 dark:border-white/10 focus:outline-none focus:ring-2 focus:ring-[var(--dourado)]/40 focus:border-[var(--dourado)]/60 px-3 py-2 text-sm bg-white dark:bg-black/30"
            />
          </div>
        </div>

        <button
          type="submit"
          style={{ backgroundImage: "linear-gradient(to right, var(--dourado), var(--dourado-claro))" }}
          className="rounded-lg text-[var(--dourado-contraste)] font-semibold px-4 py-2 text-sm"
        >
          Comparar
        </button>
      </form>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-8 gap-y-10">
        <CardPeriodo titulo={`Período A — ${labelA}`} m={metricasA} comparar={metricasB} />
        <CardPeriodo titulo={`Período B — ${labelB}`} m={metricasB} />
      </div>

      <EvolucaoFaturamento
        labelAnterior={`Período B — ${labelB}`}
        valorAnteriorCentavos={metricasB.faturamentoCentavos}
        labelAtual={`Período A — ${labelA}`}
        valorAtualCentavos={metricasA.faturamentoCentavos}
      />
    </div>
  );
}

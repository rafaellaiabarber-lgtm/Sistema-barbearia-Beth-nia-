import { GitCompare } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/session";
import { formatarReais } from "@/lib/format";
import { comissaoServicos, comissaoProdutos } from "@/lib/comissao";
import { TituloSecao } from "../ui/section-heading";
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

function Linha({
  label,
  valor,
  atual,
  anterior,
  comparar,
  grande,
}: {
  label: string;
  valor: string;
  atual: number;
  anterior?: number;
  comparar: boolean;
  grande?: boolean;
}) {
  return (
    <div>
      <p className="text-neutral-400 dark:text-neutral-500 text-xs">{label}</p>
      <p
        className={
          grande
            ? "text-2xl font-bold text-orange-600 dark:text-[var(--dourado)]"
            : "text-xl font-semibold text-neutral-800 dark:text-neutral-100"
        }
      >
        {valor}
      </p>
      {comparar && anterior !== undefined && <Variacao atual={atual} anterior={anterior} />}
    </div>
  );
}

function CardPeriodo({ titulo, m, comparar }: { titulo: string; m: Metricas; comparar?: Metricas }) {
  const ehA = comparar !== undefined;
  return (
    <div className="cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-5 shadow-sm">
      <p className="text-neutral-500 dark:text-neutral-400 text-sm mb-1">{titulo}</p>
      <p className="text-neutral-400 dark:text-neutral-500 text-[11px] mb-3">Faturamento conta serviços + produtos.</p>
      <div className="space-y-4">
        <Linha
          label="Faturamento"
          valor={formatarReais(m.faturamentoCentavos)}
          atual={m.faturamentoCentavos}
          anterior={comparar?.faturamentoCentavos}
          comparar={ehA}
          grande
        />
        <Linha
          label="Atendimentos"
          valor={String(m.qtd)}
          atual={m.qtd}
          anterior={comparar?.qtd}
          comparar={ehA}
        />
        <Linha
          label="Comissões (serviços + produtos)"
          valor={formatarReais(m.comissaoCentavos)}
          atual={m.comissaoCentavos}
          anterior={comparar?.comissaoCentavos}
          comparar={ehA}
        />
        <Linha
          label="Clientes únicos atendidos"
          valor={String(m.clientesUnicos)}
          atual={m.clientesUnicos}
          anterior={comparar?.clientesUnicos}
          comparar={ehA}
        />
        <Linha
          label="Clientes novos"
          valor={String(m.clientesNovos)}
          atual={m.clientesNovos}
          anterior={comparar?.clientesNovos}
          comparar={ehA}
        />
        <Linha
          label="Clientes recorrentes"
          valor={String(m.clientesRecorrentes)}
          atual={m.clientesRecorrentes}
          anterior={comparar?.clientesRecorrentes}
          comparar={ehA}
        />
        <Linha
          label="Ticket médio (por cliente)"
          valor={formatarReais(m.ticketMedioClienteCentavos)}
          atual={m.ticketMedioClienteCentavos}
          anterior={comparar?.ticketMedioClienteCentavos}
          comparar={ehA}
        />
        <Linha
          label="Faturamento médio por atendimento"
          valor={formatarReais(m.ticketMedioAtendimentoCentavos)}
          atual={m.ticketMedioAtendimentoCentavos}
          anterior={comparar?.ticketMedioAtendimentoCentavos}
          comparar={ehA}
        />
        <Linha
          label="Média de faturamento por dia"
          valor={formatarReais(m.mediaFaturamentoPorDiaCentavos)}
          atual={m.mediaFaturamentoPorDiaCentavos}
          anterior={comparar?.mediaFaturamentoPorDiaCentavos}
          comparar={ehA}
        />
        <Linha
          label="Média de atendimentos por dia"
          valor={m.mediaAtendimentosPorDia.toFixed(1)}
          atual={m.mediaAtendimentosPorDia}
          anterior={comparar?.mediaAtendimentosPorDia}
          comparar={ehA}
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
  const umMesAtras = new Date(hoje);
  umMesAtras.setMonth(umMesAtras.getMonth() - 1);

  const inicioAStr = dataInicioA || paraCampoData(hoje);
  const fimAStr = dataFimA || inicioAStr;
  const inicioBStr = dataInicioB || paraCampoData(umMesAtras);
  const fimBStr = dataFimB || inicioBStr;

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

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        <CardPeriodo titulo={`Período A — ${labelA}`} m={metricasA} comparar={metricasB} />
        <CardPeriodo titulo={`Período B — ${labelB}`} m={metricasB} />
      </div>
    </div>
  );
}

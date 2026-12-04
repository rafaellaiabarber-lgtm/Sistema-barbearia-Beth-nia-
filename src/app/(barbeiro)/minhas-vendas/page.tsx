import { ShoppingBag } from "lucide-react";
import { requireSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { formatarReais } from "@/lib/format";
import { calcularIntervalo } from "@/lib/periodo";
import { buscarResumoMetaFaturamento } from "@/lib/metas-financeiras-server";
import { gerarSugestoesVenda, type ItemVendavel } from "@/lib/sugestao-vendas";
import { Valor } from "../../valor";
import { BarraProgresso } from "../barra-progresso";

type LinhaVenda = {
  id: string;
  nome: string;
  quantidade: number;
  faturamentoCentavos: number;
  metaQuantidade: number | null;
};

function CardVenda({ linha }: { linha: LinhaVenda }) {
  const faltam = linha.metaQuantidade !== null ? Math.max(linha.metaQuantidade - linha.quantidade, 0) : null;
  const percentual = linha.metaQuantidade ? (linha.quantidade / linha.metaQuantidade) * 100 : 0;
  const bateu = linha.metaQuantidade !== null && linha.quantidade >= linha.metaQuantidade;

  return (
    <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-4 shadow-sm">
      <div className="flex items-center justify-between mb-2">
        <p className="font-semibold text-neutral-900 dark:text-white">{linha.nome}</p>
        <p className="text-neutral-400 dark:text-neutral-500 text-xs">
          <Valor>{formatarReais(linha.faturamentoCentavos)}</Valor>
        </p>
      </div>
      <p className="text-2xl font-bold text-neutral-900 dark:text-white mb-1">
        {linha.quantidade}
        {linha.metaQuantidade !== null && (
          <span className="text-neutral-400 dark:text-neutral-500 text-base font-normal"> / {linha.metaQuantidade} un.</span>
        )}
      </p>
      {linha.metaQuantidade !== null && (
        <>
          <BarraProgresso percentual={percentual} emRisco={!bateu && percentual < 50} />
          <p className="text-sm mt-2">
            {bateu ? (
              <span className="text-green-600 dark:text-green-400 font-medium">Meta batida! 🎉</span>
            ) : (
              <span className="text-neutral-500 dark:text-neutral-400">Faltam {faltam} unidade(s)</span>
            )}
          </p>
        </>
      )}
    </div>
  );
}

export default async function MinhasVendasPage() {
  const session = await requireSession(["ADMIN", "BARBEIRO"]);

  if (!session.barbeiroId) {
    return (
      <div className="p-6">
        <h1 className="text-2xl font-bold mb-2">Minhas vendas</h1>
        <p className="text-neutral-500 dark:text-neutral-400">Essa área é pessoal de cada barbeiro.</p>
      </div>
    );
  }

  const agora = new Date();
  const intervaloMes = calcularIntervalo("mes", agora);

  const [produtos, servicosExtra, vendasProdutoMes, atendimentosServicoMes, itensMeta, resumoFaturamento] = await Promise.all([
    prisma.produto.findMany({ where: { barbeariaId: session.barbeariaId, ativo: true }, orderBy: { nome: "asc" } }),
    prisma.servico.findMany({
      where: { barbeariaId: session.barbeariaId, ativo: true, categoria: "EXTRA" },
      orderBy: { nome: "asc" },
    }),
    prisma.vendaProduto.findMany({
      where: {
        barbeariaId: session.barbeariaId,
        barbeiroId: session.barbeiroId,
        criadoEm: { gte: intervaloMes.inicio, lte: intervaloMes.fim },
      },
    }),
    prisma.atendimentoServico.findMany({
      where: {
        barbeariaId: session.barbeariaId,
        servico: { categoria: "EXTRA" },
        atendimento: {
          barbeiroId: session.barbeiroId,
          status: "CONCLUIDO",
          concluidoEm: { gte: intervaloMes.inicio, lte: intervaloMes.fim },
        },
      },
      include: { atendimento: { select: { concluidoEm: true } } },
    }),
    prisma.itemCampanhaVenda.findMany({
      where: { barbeariaId: session.barbeariaId, campanha: { barbeiroId: session.barbeiroId, ativa: true } },
      select: { produtoId: true, servicoId: true, quantidadeAlvo: true },
    }),
    buscarResumoMetaFaturamento(session.barbeariaId, session.barbeiroId, agora),
  ]);

  const metaPorProduto = new Map(itensMeta.filter((i) => i.produtoId).map((i) => [i.produtoId as string, i.quantidadeAlvo]));
  const metaPorServico = new Map(itensMeta.filter((i) => i.servicoId).map((i) => [i.servicoId as string, i.quantidadeAlvo]));

  const vendasPorProduto = new Map<string, { quantidade: number; faturamentoCentavos: number }>();
  for (const v of vendasProdutoMes) {
    const atual = vendasPorProduto.get(v.produtoId) ?? { quantidade: 0, faturamentoCentavos: 0 };
    atual.quantidade += v.quantidade;
    atual.faturamentoCentavos += v.totalCentavos;
    vendasPorProduto.set(v.produtoId, atual);
  }

  const servicosPorId = new Map<string, { quantidade: number; faturamentoCentavos: number }>();
  for (const s of atendimentosServicoMes) {
    const atual = servicosPorId.get(s.servicoId) ?? { quantidade: 0, faturamentoCentavos: 0 };
    atual.quantidade += 1;
    atual.faturamentoCentavos += s.precoCentavos;
    servicosPorId.set(s.servicoId, atual);
  }

  const linhasProduto: LinhaVenda[] = produtos.map((p) => {
    const v = vendasPorProduto.get(p.id) ?? { quantidade: 0, faturamentoCentavos: 0 };
    return { id: p.id, nome: p.nome, quantidade: v.quantidade, faturamentoCentavos: v.faturamentoCentavos, metaQuantidade: metaPorProduto.get(p.id) ?? null };
  });

  const linhasServico: LinhaVenda[] = servicosExtra.map((s) => {
    const v = servicosPorId.get(s.id) ?? { quantidade: 0, faturamentoCentavos: 0 };
    return { id: s.id, nome: s.nome, quantidade: v.quantidade, faturamentoCentavos: v.faturamentoCentavos, metaQuantidade: metaPorServico.get(s.id) ?? null };
  });

  // Evolução no mês: quantidade total (produto + serviço extra) por semana do mês.
  const semanas = [0, 0, 0, 0, 0];
  const semanaDoMes = (data: Date) => Math.min(Math.floor((data.getDate() - 1) / 7), 4);
  for (const v of vendasProdutoMes) semanas[semanaDoMes(v.criadoEm)] += v.quantidade;
  for (const s of atendimentosServicoMes) if (s.atendimento.concluidoEm) semanas[semanaDoMes(s.atendimento.concluidoEm)] += 1;
  const maxSemana = Math.max(...semanas, 1);

  const itensVendaveis: ItemVendavel[] = [
    ...produtos.map((p) => ({ nome: p.nome, tipo: "produto" as const, precoCentavos: p.precoCentavos })),
    ...servicosExtra.map((s) => ({ nome: s.nome, tipo: "servico" as const, precoCentavos: s.precoCentavos })),
  ];
  const faltaHojeCentavos = resumoFaturamento
    ? Math.max(resumoFaturamento.proRata.metaDiariaCentavos - resumoFaturamento.faturamentoHojeCentavos, 0)
    : 0;
  const sugestoes = gerarSugestoesVenda(faltaHojeCentavos, itensVendaveis);

  return (
    <div className="p-6">
      <header className="mb-6 flex items-center gap-2">
        <ShoppingBag className="w-6 h-6 text-orange-600 dark:text-orange-400" />
        <h1 className="text-2xl font-bold">Minhas vendas</h1>
      </header>

      {sugestoes.length > 0 && (
        <div className="mb-6 bg-orange-50 dark:bg-orange-950/30 border border-orange-200 dark:border-orange-900 rounded-xl p-4">
          <p className="text-sm font-semibold text-orange-800 dark:text-orange-300 mb-2">
            Faltam <Valor>{formatarReais(faltaHojeCentavos)}</Valor> pra bater sua meta de hoje. Pode ser com:
          </p>
          <ul className="space-y-1">
            {sugestoes.map((s, i) => (
              <li key={i} className="text-sm text-orange-700 dark:text-orange-200">
                • {s.quantidade}x {s.nome} ({formatarReais(s.precoCentavos)} cada)
              </li>
            ))}
          </ul>
          <p className="text-orange-600 dark:text-orange-400 text-xs mt-2">Só uma sugestão — não conta como venda até acontecer de verdade.</p>
        </div>
      )}

      <p className="text-neutral-500 dark:text-neutral-400 text-sm mb-3">Produtos — este mês</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 mb-6">
        {linhasProduto.length === 0 ? (
          <p className="text-neutral-400 dark:text-neutral-500 text-sm">Nenhum produto cadastrado.</p>
        ) : (
          linhasProduto.map((l) => <CardVenda key={l.id} linha={l} />)
        )}
      </div>

      <p className="text-neutral-500 dark:text-neutral-400 text-sm mb-3">Serviços extras — este mês</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 mb-6">
        {linhasServico.length === 0 ? (
          <p className="text-neutral-400 dark:text-neutral-500 text-sm">Nenhum serviço extra cadastrado.</p>
        ) : (
          linhasServico.map((l) => <CardVenda key={l.id} linha={l} />)
        )}
      </div>

      <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-5 shadow-sm">
        <p className="text-sm font-semibold text-neutral-700 dark:text-neutral-200 mb-3">Evolução das vendas no mês</p>
        <div className="flex items-end gap-2 h-24">
          {semanas.map((qtd, i) => (
            <div key={i} className="flex-1 flex flex-col items-center gap-1">
              <div
                className="w-full bg-orange-400 dark:bg-orange-600 rounded-t"
                style={{ height: `${Math.max((qtd / maxSemana) * 100, qtd > 0 ? 8 : 2)}%` }}
              />
              <p className="text-neutral-400 dark:text-neutral-500 text-xs">S{i + 1}</p>
            </div>
          ))}
        </div>
        <p className="text-neutral-400 dark:text-neutral-500 text-xs mt-3">Unidades vendidas (produto + serviço extra) por semana do mês.</p>
      </div>
    </div>
  );
}

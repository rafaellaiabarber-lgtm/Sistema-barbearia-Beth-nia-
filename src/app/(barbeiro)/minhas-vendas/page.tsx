import { ShoppingBag } from "lucide-react";
import { requireSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { formatarReais } from "@/lib/format";
import { calcularIntervalo, semanaDoMes } from "@/lib/periodo";
import { buscarResumoMetaFaturamento } from "@/lib/metas-financeiras-server";
import { gerarSugestoesVenda, type ItemVendavel } from "@/lib/sugestao-vendas";
import { comissaoProdutos } from "@/lib/comissao";
import { TituloSecao } from "../../admin/ui/section-heading";
import { CartaoVidro } from "../../admin/ui/glass-card";
import { Valor } from "../../valor";
import { BarraProgresso } from "../barra-progresso";
import { EvolucaoSemanal } from "../evolucao-semanal";

type LinhaVenda = {
  id: string;
  nome: string;
  quantidade: number;
  faturamentoCentavos: number;
  comissaoCentavos: number;
  metaQuantidade: number | null;
};

function CardVenda({ linha }: { linha: LinhaVenda }) {
  const faltam = linha.metaQuantidade !== null ? Math.max(linha.metaQuantidade - linha.quantidade, 0) : null;
  const percentual = linha.metaQuantidade ? (linha.quantidade / linha.metaQuantidade) * 100 : 0;
  const bateu = linha.metaQuantidade !== null && linha.quantidade >= linha.metaQuantidade;

  return (
    <div className="cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-4 shadow-sm">
      <div className="flex items-center justify-between mb-2">
        <p className="font-semibold text-neutral-900 dark:text-white">{linha.nome}</p>
        <p className="text-neutral-400 dark:text-neutral-500 text-xs text-right">
          <Valor>{formatarReais(linha.faturamentoCentavos)}</Valor>
          <br />
          <span className="text-green-600 dark:text-green-400">
            +<Valor>{formatarReais(linha.comissaoCentavos)}</Valor> comissão
          </span>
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
      <div className="p-4 md:p-8">
        <TituloSecao icon={ShoppingBag} titulo="Minhas vendas" brilho />
        <p className="text-neutral-500 dark:text-neutral-400">Essa área é pessoal de cada barbeiro.</p>
      </div>
    );
  }

  const agora = new Date();
  const intervaloMes = calcularIntervalo("mes", agora);

  const [barbeiro, produtos, servicosAtivos, vendasProdutoMes, atendimentosServicoMes, itensMeta, resumoFaturamento] = await Promise.all([
    prisma.barbeiro.findUnique({ where: { id: session.barbeiroId }, select: { comissaoPercentual: true } }),
    prisma.produto.findMany({ where: { barbeariaId: session.barbeariaId, ativo: true }, orderBy: { nome: "asc" } }),
    prisma.servico.findMany({
      where: { barbeariaId: session.barbeariaId, ativo: true },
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

  const servicosExtra = servicosAtivos.filter((s) => s.categoria === "EXTRA");
  const comissaoPadraoVendas = barbeiro?.comissaoPercentual ?? 0;

  const metaPorProduto = new Map(itensMeta.filter((i) => i.produtoId).map((i) => [i.produtoId as string, i.quantidadeAlvo]));
  const metaPorServico = new Map(itensMeta.filter((i) => i.servicoId).map((i) => [i.servicoId as string, i.quantidadeAlvo]));

  const vendasPorProduto = new Map<string, { quantidade: number; faturamentoCentavos: number; comissaoCentavos: number }>();
  for (const v of vendasProdutoMes) {
    const atual = vendasPorProduto.get(v.produtoId) ?? { quantidade: 0, faturamentoCentavos: 0, comissaoCentavos: 0 };
    atual.quantidade += v.quantidade;
    atual.faturamentoCentavos += v.totalCentavos;
    atual.comissaoCentavos += comissaoProdutos([v]);
    vendasPorProduto.set(v.produtoId, atual);
  }

  const servicosPorId = new Map<string, { quantidade: number; faturamentoCentavos: number; comissaoCentavos: number }>();
  for (const s of atendimentosServicoMes) {
    const atual = servicosPorId.get(s.servicoId) ?? { quantidade: 0, faturamentoCentavos: 0, comissaoCentavos: 0 };
    atual.quantidade += 1;
    atual.faturamentoCentavos += s.precoCentavos;
    atual.comissaoCentavos += Math.round(
      ((s.precoComissaoCentavos ?? s.precoCentavos) * (s.comissaoPercentual ?? comissaoPadraoVendas)) / 100
    );
    servicosPorId.set(s.servicoId, atual);
  }

  const SEM_VENDA = { quantidade: 0, faturamentoCentavos: 0, comissaoCentavos: 0 };
  const linhasProduto: LinhaVenda[] = produtos.map((p) => {
    const v = vendasPorProduto.get(p.id) ?? SEM_VENDA;
    return { id: p.id, nome: p.nome, ...v, metaQuantidade: metaPorProduto.get(p.id) ?? null };
  });

  const linhasServico: LinhaVenda[] = servicosExtra.map((s) => {
    const v = servicosPorId.get(s.id) ?? SEM_VENDA;
    return { id: s.id, nome: s.nome, ...v, metaQuantidade: metaPorServico.get(s.id) ?? null };
  });

  // Evolução no mês: quantidade total (produto + serviço extra) por semana do mês.
  const semanas = [0, 0, 0, 0, 0];
  for (const v of vendasProdutoMes) semanas[semanaDoMes(v.criadoEm)] += v.quantidade;
  for (const s of atendimentosServicoMes) if (s.atendimento.concluidoEm) semanas[semanaDoMes(s.atendimento.concluidoEm)] += 1;

  // Sugestão de venda foca em serviço (corte, barba, sobrancelha, extras) — não em produto, que
  // tem comissão mais baixa e exigiria uma quantidade pouco realista de unidades num dia só.
  const itensVendaveis: ItemVendavel[] = servicosAtivos.map((s) => ({
    nome: s.nome,
    tipo: "servico" as const,
    precoCentavos: s.precoCentavos,
    comissaoCentavos: Math.round((s.precoCentavos * (s.comissaoPercentual ?? comissaoPadraoVendas)) / 100),
  }));
  const faltaHojeCentavos = resumoFaturamento
    ? Math.max(resumoFaturamento.proRata.metaDiariaCentavos - resumoFaturamento.faturamentoHojeCentavos, 0)
    : 0;
  const sugestoes = gerarSugestoesVenda(faltaHojeCentavos, itensVendaveis);

  return (
    <div className="p-4 md:p-8">
      <TituloSecao icon={ShoppingBag} titulo="Minhas vendas" brilho />

      {sugestoes.length > 0 && (
        <CartaoVidro tintColor="var(--dourado)" className="mb-6">
          <p className="text-sm font-semibold text-neutral-800 dark:text-neutral-100 mb-2">
            Faltam <Valor>{formatarReais(faltaHojeCentavos)}</Valor> de comissão pra bater sua meta de hoje. Pode ser com:
          </p>
          <ul className="space-y-1">
            {sugestoes.map((s, i) => (
              <li key={i} className="text-sm text-neutral-600 dark:text-neutral-300">
                • {s.quantidade}x {s.nome} ({formatarReais(s.comissaoCentavos)} de comissão cada, cobrado {formatarReais(s.precoCentavos)})
              </li>
            ))}
          </ul>
          <p className="text-orange-600 dark:text-[var(--dourado)] text-xs mt-2">Só uma sugestão — não conta como venda até acontecer de verdade.</p>
        </CartaoVidro>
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

      <EvolucaoSemanal
        valores={semanas}
        titulo="Evolução das vendas no mês"
        descricao="Unidades vendidas (produto + serviço extra) por semana do mês."
      />
    </div>
  );
}

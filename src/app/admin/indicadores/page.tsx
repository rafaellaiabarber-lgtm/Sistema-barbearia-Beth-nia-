import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/session";
import { formatarReais } from "@/lib/format";
import { type Periodo, calcularIntervalo, validarPeriodo } from "@/lib/periodo";
import { comissaoServicos, comissaoProdutos } from "@/lib/comissao";
import { FiltroRelatorio } from "../filtro-relatorio";
import { Valor } from "../../valor";

const LIMIAR_ABAIXO = 0.7; // abaixo de 70% da média da equipe já vira alerta

function media(valores: number[]) {
  if (valores.length === 0) return 0;
  return valores.reduce((s, v) => s + v, 0) / valores.length;
}

function classeComparativo(valor: number, mediaEquipe: number) {
  if (mediaEquipe <= 0) return "text-neutral-500 dark:text-neutral-400";
  if (valor >= mediaEquipe) return "text-green-600 dark:text-green-400";
  if (valor >= mediaEquipe * LIMIAR_ABAIXO) return "text-amber-600 dark:text-amber-400";
  return "text-red-600 dark:text-red-400";
}

export default async function IndicadoresPage({
  searchParams,
}: {
  searchParams: Promise<{
    periodo?: string;
    dataInicio?: string;
    dataFim?: string;
    barbeiroId?: string;
  }>;
}) {
  const session = await requireSession(["ADMIN"]);
  const { periodo: periodoParam, dataInicio, dataFim, barbeiroId } = await searchParams;
  const periodo: Periodo = validarPeriodo(periodoParam, "mes");
  const { inicio, fim } = calcularIntervalo(periodo, new Date(), { dataInicio, dataFim });

  const [atendimentos, vendasProduto, barbeiros, servicos] = await Promise.all([
    prisma.atendimento.findMany({
      where: {
        barbeariaId: session.barbeariaId,
        status: "CONCLUIDO",
        concluidoEm: { gte: inicio, lte: fim },
        ...(barbeiroId ? { barbeiroId } : {}),
      },
      include: { barbeiro: true, servicos: true },
    }),
    prisma.vendaProduto.findMany({
      where: { barbeariaId: session.barbeariaId, criadoEm: { gte: inicio, lte: fim }, ...(barbeiroId ? { barbeiroId } : {}) },
    }),
    prisma.barbeiro.findMany({ where: { ativo: true, barbeariaId: session.barbeariaId }, orderBy: { nome: "asc" } }),
    prisma.servico.findMany({ where: { barbeariaId: session.barbeariaId }, select: { id: true, categoria: true } }),
  ]);

  const categoriaPorServicoId = new Map(servicos.map((s) => [s.id, s.categoria]));

  type Linha = {
    id: string;
    nome: string;
    qtd: number;
    faturamentoCentavos: number;
    comissaoCentavos: number;
    qtdExtras: number;
    qtdProdutos: number;
  };
  const porBarbeiro = new Map<string, Linha>();
  for (const b of barbeiros) {
    porBarbeiro.set(b.id, { id: b.id, nome: b.nome, qtd: 0, faturamentoCentavos: 0, comissaoCentavos: 0, qtdExtras: 0, qtdProdutos: 0 });
  }

  for (const a of atendimentos) {
    if (!a.barbeiro) continue;
    const atual = porBarbeiro.get(a.barbeiro.id) ?? {
      id: a.barbeiro.id,
      nome: a.barbeiro.nome,
      qtd: 0,
      faturamentoCentavos: 0,
      comissaoCentavos: 0,
      qtdExtras: 0,
      qtdProdutos: 0,
    };
    atual.qtd += 1;
    atual.faturamentoCentavos += a.precoTotalCentavos;
    if (!a.cobertoPorAssinatura) atual.comissaoCentavos += comissaoServicos(a.servicos, a.barbeiro.comissaoPercentual);
    for (const s of a.servicos) {
      if (categoriaPorServicoId.get(s.servicoId) === "EXTRA") atual.qtdExtras += 1;
    }
    porBarbeiro.set(a.barbeiro.id, atual);
  }

  const vendasPorBarbeiro = new Map<string, typeof vendasProduto>();
  for (const v of vendasProduto) {
    if (!v.barbeiroId) continue;
    vendasPorBarbeiro.set(v.barbeiroId, [...(vendasPorBarbeiro.get(v.barbeiroId) ?? []), v]);
  }
  for (const [bId, vendas] of vendasPorBarbeiro) {
    const atual = porBarbeiro.get(bId);
    if (!atual) continue;
    atual.qtdProdutos += vendas.reduce((s, v) => s + v.quantidade, 0);
    atual.comissaoCentavos += comissaoProdutos(vendas);
  }

  const linhas = [...porBarbeiro.values()]
    .map((l) => ({
      ...l,
      ticketMedioCentavos: l.qtd > 0 ? Math.round(l.faturamentoCentavos / l.qtd) : 0,
      taxaExtras: l.qtd > 0 ? (l.qtdExtras / l.qtd) * 100 : 0,
      taxaProdutos: l.qtd > 0 ? (l.qtdProdutos / l.qtd) * 100 : 0,
    }))
    .filter((l) => l.qtd > 0 || !barbeiroId)
    .sort((a, b) => b.faturamentoCentavos - a.faturamentoCentavos);

  const comAtendimento = linhas.filter((l) => l.qtd > 0);
  const mediaTicket = media(comAtendimento.map((l) => l.ticketMedioCentavos));
  const mediaTaxaExtras = media(comAtendimento.map((l) => l.taxaExtras));
  const mediaTaxaProdutos = media(comAtendimento.map((l) => l.taxaProdutos));

  const alertas: { tipo: "atencao" | "destaque"; texto: string }[] = [];
  if (comAtendimento.length > 1) {
    const piorExtras = [...comAtendimento].sort((a, b) => a.taxaExtras - b.taxaExtras)[0];
    const melhorExtras = [...comAtendimento].sort((a, b) => b.taxaExtras - a.taxaExtras)[0];
    const piorProdutos = [...comAtendimento].sort((a, b) => a.taxaProdutos - b.taxaProdutos)[0];
    const melhorProdutos = [...comAtendimento].sort((a, b) => b.taxaProdutos - a.taxaProdutos)[0];

    if (mediaTaxaExtras > 0 && piorExtras.taxaExtras < mediaTaxaExtras * LIMIAR_ABAIXO) {
      alertas.push({
        tipo: "atencao",
        texto: `${piorExtras.nome} vendeu serviço extra em ${piorExtras.taxaExtras.toFixed(0)}% dos atendimentos — abaixo da média da equipe (${mediaTaxaExtras.toFixed(0)}%). Vale reforçar a oferta de extras com ${piorExtras.nome.split(" ")[0]}.`,
      });
    }
    if (melhorExtras.taxaExtras > 0 && melhorExtras.id !== piorExtras.id) {
      alertas.push({
        tipo: "destaque",
        texto: `${melhorExtras.nome} é quem mais vende serviço extra: ${melhorExtras.taxaExtras.toFixed(0)}% dos atendimentos.`,
      });
    }
    if (mediaTaxaProdutos > 0 && piorProdutos.taxaProdutos < mediaTaxaProdutos * LIMIAR_ABAIXO) {
      alertas.push({
        tipo: "atencao",
        texto: `${piorProdutos.nome} vendeu produto em ${piorProdutos.taxaProdutos.toFixed(0)}% dos atendimentos — abaixo da média da equipe (${mediaTaxaProdutos.toFixed(0)}%). Vale reforçar a oferta de produto com ${piorProdutos.nome.split(" ")[0]}.`,
      });
    }
    if (melhorProdutos.taxaProdutos > 0 && melhorProdutos.id !== piorProdutos.id) {
      alertas.push({
        tipo: "destaque",
        texto: `${melhorProdutos.nome} é quem mais vende produto: ${melhorProdutos.taxaProdutos.toFixed(0)}% dos atendimentos.`,
      });
    }
    const piorTicket = [...comAtendimento].sort((a, b) => a.ticketMedioCentavos - b.ticketMedioCentavos)[0];
    if (mediaTicket > 0 && piorTicket.ticketMedioCentavos < mediaTicket * LIMIAR_ABAIXO) {
      alertas.push({
        tipo: "atencao",
        texto: `${piorTicket.nome} tem o ticket médio mais baixo da equipe (${formatarReais(piorTicket.ticketMedioCentavos)} vs. média de ${formatarReais(Math.round(mediaTicket))}) — veja se é falta de combo/extra ou preço do corte.`,
      });
    }
  }

  return (
    <div>
      <h1 className="text-2xl font-bold mb-2">Indicadores</h1>
      <p className="text-neutral-400 dark:text-neutral-500 text-sm mb-6">
        Ticket médio e taxa de conversão de produtos e extras, por barbeiro, comparados com a média da equipe — o
        resumo pra levar numa reunião e saber exatamente com quem conversar sobre o quê.
      </p>

      <FiltroRelatorio
        basePath="/admin/indicadores"
        periodo={periodo}
        dataInicio={dataInicio}
        dataFim={dataFim}
        barbeiroId={barbeiroId}
        servicos={[]}
        barbeiros={barbeiros}
        mostrarServico={false}
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-5 shadow-sm">
          <p className="text-neutral-500 dark:text-neutral-400 text-xs uppercase tracking-wide">Ticket médio — equipe</p>
          <p className="text-2xl font-bold text-neutral-900 dark:text-white">
            <Valor>{formatarReais(Math.round(mediaTicket))}</Valor>
          </p>
        </div>
        <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-5 shadow-sm">
          <p className="text-neutral-500 dark:text-neutral-400 text-xs uppercase tracking-wide">Conversão de produtos — equipe</p>
          <p className="text-2xl font-bold text-neutral-900 dark:text-white">{mediaTaxaProdutos.toFixed(0)}%</p>
        </div>
        <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-5 shadow-sm">
          <p className="text-neutral-500 dark:text-neutral-400 text-xs uppercase tracking-wide">Conversão de extras — equipe</p>
          <p className="text-2xl font-bold text-neutral-900 dark:text-white">{mediaTaxaExtras.toFixed(0)}%</p>
        </div>
      </div>

      {alertas.length === 0 ? (
        <p className="text-neutral-400 dark:text-neutral-500 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-4 shadow-sm mb-6">
          Nada fora do padrão nesse período — equipe bem alinhada entre si.
        </p>
      ) : (
        <div className="space-y-2 mb-6">
          {alertas.map((a, i) => (
            <div
              key={i}
              className={`rounded-xl p-4 shadow-sm border text-sm ${
                a.tipo === "atencao"
                  ? "bg-amber-50 dark:bg-amber-950 border-amber-200 text-amber-800 dark:text-amber-300"
                  : "bg-green-50 dark:bg-green-950 border-green-200 text-green-800 dark:text-green-300"
              }`}
            >
              {a.tipo === "atencao" ? "⚠️ " : "✅ "}
              {a.texto}
            </div>
          ))}
        </div>
      )}

      <div className="overflow-x-auto bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl shadow-sm">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-neutral-200 dark:border-neutral-800 text-left text-neutral-500 dark:text-neutral-400">
              <th className="p-3 font-medium">Barbeiro</th>
              <th className="p-3 font-medium">Atendimentos</th>
              <th className="p-3 font-medium">Ticket médio</th>
              <th className="p-3 font-medium">Produtos vendidos</th>
              <th className="p-3 font-medium">Conversão produtos</th>
              <th className="p-3 font-medium">Extras vendidos</th>
              <th className="p-3 font-medium">Conversão extras</th>
              <th className="p-3 font-medium">Comissão</th>
            </tr>
          </thead>
          <tbody>
            {linhas.map((l) => (
              <tr key={l.id} className="border-b border-neutral-100 dark:border-neutral-800 last:border-0">
                <td className="p-3 font-semibold">{l.nome}</td>
                <td className="p-3">{l.qtd}</td>
                <td className={`p-3 font-semibold ${classeComparativo(l.ticketMedioCentavos, mediaTicket)}`}>
                  <Valor>{formatarReais(l.ticketMedioCentavos)}</Valor>
                </td>
                <td className="p-3">{l.qtdProdutos}</td>
                <td className={`p-3 font-semibold ${classeComparativo(l.taxaProdutos, mediaTaxaProdutos)}`}>
                  {l.qtd > 0 ? `${l.taxaProdutos.toFixed(0)}%` : "—"}
                </td>
                <td className="p-3">{l.qtdExtras}</td>
                <td className={`p-3 font-semibold ${classeComparativo(l.taxaExtras, mediaTaxaExtras)}`}>
                  {l.qtd > 0 ? `${l.taxaExtras.toFixed(0)}%` : "—"}
                </td>
                <td className="p-3 text-orange-600 dark:text-orange-400 font-semibold">
                  <Valor>{formatarReais(l.comissaoCentavos)}</Valor>
                </td>
              </tr>
            ))}
            {linhas.length === 0 && (
              <tr>
                <td colSpan={8} className="p-4 text-center text-neutral-400 dark:text-neutral-500">
                  Nenhum atendimento concluído no período.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="text-neutral-400 dark:text-neutral-500 text-xs mt-3">
        Verde = na média da equipe ou acima. Amarelo = abaixo da média. Vermelho = bem abaixo (menos de 70% da
        média da equipe).
      </p>
    </div>
  );
}

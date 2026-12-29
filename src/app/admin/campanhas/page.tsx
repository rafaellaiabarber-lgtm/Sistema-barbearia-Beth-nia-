import { ListChecks } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/session";
import { TituloSecao } from "../ui/section-heading";
import { NovaCampanhaForm } from "./nova-campanha-form";
import { CampanhaRow } from "./campanha-row";
import type { ItemProgresso } from "@/lib/campanhas";
import { buscarQuantidadeAtualItem, comissaoPercentualItem } from "@/lib/campanhas-server";

export default async function CampanhasPage() {
  const session = await requireSession(["ADMIN"]);
  const [barbeirosAtivos, produtosAtivos, servicosAtivos, campanhas] = await Promise.all([
    prisma.barbeiro.findMany({ where: { ativo: true, barbeariaId: session.barbeariaId }, orderBy: { nome: "asc" } }),
    prisma.produto.findMany({ where: { ativo: true, barbeariaId: session.barbeariaId }, orderBy: { nome: "asc" } }),
    prisma.servico.findMany({ where: { ativo: true, barbeariaId: session.barbeariaId }, orderBy: { nome: "asc" } }),
    prisma.campanhaVenda.findMany({
      where: { barbeariaId: session.barbeariaId },
      include: { barbeiro: true, itens: { include: { produto: true, servico: true } } },
      orderBy: [{ ativa: "desc" }, { criadoEm: "desc" }],
    }),
  ]);

  const campanhasComProgresso = await Promise.all(
    campanhas.map(async (c) => {
      const itens: ItemProgresso[] = await Promise.all(
        c.itens.map(async (item) => ({
          itemId: item.id,
          nome: item.produto?.nome ?? item.servico?.nome ?? "?",
          quantidadeAlvo: item.quantidadeAlvo,
          quantidadeAtual: await buscarQuantidadeAtualItem(item, session.barbeariaId, c.barbeiroId, c.criadoEm),
          precoCentavos: item.produto?.precoCentavos ?? item.servico?.precoCentavos ?? 0,
          comissaoPercentual: comissaoPercentualItem(item, c.barbeiro.comissaoPercentual),
        }))
      );
      return { id: c.id, titulo: c.titulo, ativa: c.ativa, barbeiroNome: c.barbeiro.nome, criadoEm: c.criadoEm, itens };
    })
  );

  return (
    <div>
      <TituloSecao
        icon={ListChecks}
        titulo="Campanhas"
        destaque="de venda"
        subtitulo="Monte uma lista de produtos e serviços com quantidade alvo pra um barbeiro — aparece pra ele assim que começa a atender um cliente, lembrando o que ainda falta vender."
        brilho
      />

      <NovaCampanhaForm barbeiros={barbeirosAtivos} produtos={produtosAtivos} servicos={servicosAtivos} />

      <div className="space-y-3">
        {campanhasComProgresso.map((c) => (
          <CampanhaRow key={c.id} {...c} />
        ))}
        {campanhasComProgresso.length === 0 && (
          <p className="text-neutral-400 dark:text-neutral-500">Nenhuma campanha criada ainda.</p>
        )}
      </div>
    </div>
  );
}

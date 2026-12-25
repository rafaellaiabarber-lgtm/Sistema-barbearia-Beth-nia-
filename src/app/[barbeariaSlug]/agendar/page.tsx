import { prisma } from "@/lib/prisma";
import { requireBarbeariaBySlug } from "@/lib/tenant";
import { estaPausadoHoje } from "@/lib/periodo";
import { AgendaWizard } from "./agenda-wizard";
import { ClubGate } from "./club-gate";

export const dynamic = "force-dynamic";

export default async function AgendarPage({ params }: { params: Promise<{ barbeariaSlug: string }> }) {
  const { barbeariaSlug } = await params;
  const barbearia = await requireBarbeariaBySlug(barbeariaSlug);

  // Não filtra por trabalhaHoje aqui — ao contrário do totem (só pra quem atende agora), o
  // cliente escolhe o barbeiro ANTES de escolher a data, podendo marcar pra um dia futuro em
  // que ele trabalhe (ex. um barbeiro só de fim de semana continua agendável numa quarta-feira).
  // A disponibilidade por dia já é calculada certo pelos horários livres de cada data.
  const [todosBarbeiros, servicos, configuracaoClube, planosAtivos] = await Promise.all([
    prisma.barbeiro.findMany({ where: { ativo: true, barbeariaId: barbearia.id }, orderBy: { nome: "asc" } }),
    prisma.servico.findMany({
      where: { ativo: true, barbeariaId: barbearia.id },
      orderBy: { nome: "asc" },
      include: { planosQueCobrem: { where: { ativo: true }, select: { id: true } } },
    }),
    prisma.configuracaoClube.findUnique({ where: { barbeariaId: barbearia.id } }),
    prisma.plano.findMany({
      where: { ativo: true, barbeariaId: barbearia.id },
      orderBy: [{ maisVendido: "desc" }, { nome: "asc" }],
      include: { _count: { select: { assinaturas: { where: { status: "ATIVA" } } } } },
    }),
  ]);
  const barbeiros = todosBarbeiros.filter((b) => !estaPausadoHoje(b.pausadoEm));

  const wizardProps = {
    barbeariaSlug: barbearia.slug,
    barbeariaNome: barbearia.nome,
    barbeariaEndereco: barbearia.endereco,
    barbeiros: barbeiros.map((b) => ({ id: b.id, nome: b.nome, fotoUrl: b.fotoUrl })),
    servicos: servicos.map((s) => ({
      id: s.id,
      nome: s.nome,
      duracaoMinutos: s.duracaoMinutos,
      precoCentavos: s.precoCentavos,
      ocultarValorCliente: s.ocultarValorCliente,
      // Serviço vinculado a algum plano ativo = "serviço pra assinantes", independente da
      // categoria PRINCIPAL/EXTRA (que é só pro relatório dos "3 motores" do admin).
      grupo: (s.planosQueCobrem.length > 0
        ? "CLUBE"
        : s.categoria === "PRINCIPAL"
          ? "TRADICIONAL"
          : "ADICIONAL") as "TRADICIONAL" | "ADICIONAL" | "CLUBE",
    })),
    vapidPublicKey: process.env.VAPID_PUBLIC_KEY ?? null,
  };

  const mostrarClube = configuracaoClube?.ativo && planosAtivos.length > 0;

  return (
    <div className="min-h-screen bg-black flex items-center justify-center p-4">
      {mostrarClube ? (
        <ClubGate
          titulo={configuracaoClube!.titulo}
          descricao={configuracaoClube!.descricao}
          banners={[configuracaoClube!.banner1Url, configuracaoClube!.banner2Url, configuracaoClube!.banner3Url].filter(
            (u): u is string => !!u
          )}
          planos={planosAtivos.map((p) => ({
            id: p.id,
            nome: p.nome,
            precoCentavos: p.precoCentavos,
            servicosIncluidosPorMes: p.servicosIncluidosPorMes,
            diasSemana: p.diasSemana,
            linkExterno: p.linkExterno,
            maisVendido: p.maisVendido,
            termosUrl: p.termosUrl,
            descontoServicosExtraPercent: p.descontoServicosExtraPercent,
            descontoProdutosPercent: p.descontoProdutosPercent,
            antecedenciaMinimaDias: p.antecedenciaMinimaDias,
            maxServicosSimultaneos: p.maxServicosSimultaneos,
            vagasLimite: p.vagasLimite,
            vagasRestantes: p.vagasLimite !== null ? Math.max(0, p.vagasLimite - p._count.assinaturas) : null,
          }))}
          wizardProps={wizardProps}
        />
      ) : (
        <AgendaWizard {...wizardProps} />
      )}
    </div>
  );
}

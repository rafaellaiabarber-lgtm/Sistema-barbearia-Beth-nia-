import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { requireBarbeariaBySlug } from "@/lib/tenant";
import { estaPausadoHoje } from "@/lib/periodo";
import { corAppOuPadrao, corTextoContraste } from "@/lib/cor";
import { AgendaWizard } from "./agenda-wizard";
import { ClubGate } from "./club-gate";
import { OnboardingGate } from "./onboarding-gate";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ barbeariaSlug: string }>;
}): Promise<Metadata> {
  const { barbeariaSlug } = await params;
  const barbearia = await prisma.barbearia.findUnique({ where: { slug: barbeariaSlug } });
  if (!barbearia) return {};
  const configuracao = await prisma.configuracaoAppCliente.findUnique({ where: { barbeariaId: barbearia.id } });
  if (!configuracao?.iconeUrl) return {};
  return { icons: { icon: configuracao.iconeUrl, apple: configuracao.iconeUrl } };
}

export default async function AgendarPage({ params }: { params: Promise<{ barbeariaSlug: string }> }) {
  const { barbeariaSlug } = await params;
  const barbearia = await requireBarbeariaBySlug(barbeariaSlug);

  // Não filtra por trabalhaHoje aqui — ao contrário do totem (só pra quem atende agora), o
  // cliente escolhe o barbeiro ANTES de escolher a data, podendo marcar pra um dia futuro em
  // que ele trabalhe (ex. um barbeiro só de fim de semana continua agendável numa quarta-feira).
  // A disponibilidade por dia já é calculada certo pelos horários livres de cada data.
  const [todosBarbeiros, servicos, configuracaoClube, planosAtivos, configuracaoAppCliente] = await Promise.all([
    prisma.barbeiro.findMany({ where: { ativo: true, barbeariaId: barbearia.id }, orderBy: { nome: "asc" } }),
    prisma.servico.findMany({
      where: { ativo: true, barbeariaId: barbearia.id },
      orderBy: { nome: "asc" },
      include: { planosQueCobrem: { where: { ativo: true }, select: { id: true } } },
    }),
    prisma.configuracaoClube.findUnique({ where: { barbeariaId: barbearia.id } }),
    prisma.plano.findMany({
      // ocultoNaVitrine: plano continua valendo (dá assinatura, aparece no admin) mas não deve
      // ser oferecido a quem ainda não é assinante nessa página pública.
      where: { ativo: true, ocultoNaVitrine: false, barbeariaId: barbearia.id },
      orderBy: [{ maisVendido: "desc" }, { nome: "asc" }],
      include: { _count: { select: { assinaturas: { where: { status: "ATIVA" } } } } },
    }),
    prisma.configuracaoAppCliente.findUnique({ where: { barbeariaId: barbearia.id } }),
  ]);
  const barbeiros = todosBarbeiros.filter((b) => !estaPausadoHoje(b.pausadoEm));

  const corPrincipal = corAppOuPadrao(configuracaoAppCliente?.corPrincipal);
  const corTexto = corTextoContraste(corPrincipal);

  const telasAbertura = [
    { imagemUrl: configuracaoAppCliente?.tela1ImagemUrl ?? null, titulo: configuracaoAppCliente?.tela1Titulo, frase: configuracaoAppCliente?.tela1Frase },
    { imagemUrl: configuracaoAppCliente?.tela2ImagemUrl ?? null, titulo: configuracaoAppCliente?.tela2Titulo, frase: configuracaoAppCliente?.tela2Frase },
    { imagemUrl: configuracaoAppCliente?.tela3ImagemUrl ?? null, titulo: configuracaoAppCliente?.tela3Titulo, frase: configuracaoAppCliente?.tela3Frase },
  ].filter((t): t is { imagemUrl: string | null; titulo: string; frase: string } => !!t.titulo && !!t.frase);

  const wizardProps = {
    barbeariaSlug: barbearia.slug,
    barbeariaNome: barbearia.nome,
    barbeariaEndereco: barbearia.endereco,
    logoUrl: configuracaoAppCliente?.logoUrl,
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
    limiteDiasAgendamento: barbearia.limiteDiasAgendamento,
  };

  const mostrarClube = configuracaoClube?.ativo && planosAtivos.length > 0;

  return (
    <div
      className="relative min-h-screen bg-neutral-950 flex items-center justify-center p-4 overflow-hidden"
      style={{ "--cor-app": corPrincipal, "--cor-app-texto": corTexto } as React.CSSProperties}
    >
      {/* Iluminação ambiente — camadas de luz da cor da própria barbearia, sem imagem estática */}
      <div
        aria-hidden
        className="pointer-events-none absolute -top-32 left-1/2 -translate-x-1/2 w-[32rem] h-[32rem] rounded-full bg-[var(--cor-app)]/15 blur-3xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute top-0 inset-x-0 h-72"
        style={{
          backgroundImage:
            "linear-gradient(120deg, transparent 0%, transparent 35%, color-mix(in srgb, var(--cor-app) 16%, transparent) 50%, color-mix(in srgb, var(--cor-app) 24%, transparent) 58%, color-mix(in srgb, var(--cor-app) 16%, transparent) 66%, transparent 80%, transparent 100%)",
        }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute bottom-0 inset-x-0 h-64"
        style={{
          backgroundImage:
            "radial-gradient(ellipse 60% 100% at 50% 100%, color-mix(in srgb, var(--cor-app) 14%, transparent), transparent 70%)",
        }}
      />
      <div className="relative z-10 w-full flex items-center justify-center">
        <OnboardingGate barbeariaSlug={barbearia.slug} telas={telasAbertura}>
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
              beneficios: p.beneficios,
              vagasLimite: p.vagasLimite,
              vagasRestantes: p.vagasLimite !== null ? Math.max(0, p.vagasLimite - p._count.assinaturas) : null,
            }))}
            wizardProps={wizardProps}
          />
        ) : (
          <AgendaWizard {...wizardProps} />
        )}
        </OnboardingGate>
      </div>
    </div>
  );
}

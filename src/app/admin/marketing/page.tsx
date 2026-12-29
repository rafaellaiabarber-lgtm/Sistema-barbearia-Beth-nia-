import { Megaphone } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/session";
import { ConfiguracaoClubeForm } from "./configuracao-clube-form";
import { BannerForm } from "./banner-form";
import { TituloSecao } from "../ui/section-heading";

export const dynamic = "force-dynamic";

export default async function MarketingPage() {
  const session = await requireSession(["ADMIN"]);

  const [configuracao, planosAtivos] = await Promise.all([
    prisma.configuracaoClube.findUnique({ where: { barbeariaId: session.barbeariaId } }),
    prisma.plano.count({ where: { barbeariaId: session.barbeariaId, ativo: true } }),
  ]);

  const linkPublico = `/${session.barbeariaSlug}/agendar`;

  return (
    <div>
      <TituloSecao
        icon={Megaphone}
        titulo="Página do Clube"
        subtitulo="Antes de marcar um horário, quem ainda não é assinante vê um convite pra conhecer o clube: fotos, como funciona e os planos disponíveis, com um botão pra comprar. Os preços e o link de pagamento de cada plano vêm de Planos — configure o link externo lá."
        brilho
      />

      {planosAtivos === 0 && (
        <div className="bg-amber-50 dark:bg-amber-950 border border-amber-200 dark:border-amber-800 rounded-xl p-4 mb-6 text-sm text-amber-800 dark:text-amber-200">
          Você ainda não tem nenhum plano ativo — cadastre em <strong>Planos</strong> antes de ativar essa página,
          senão não vai ter nada pra mostrar.
        </div>
      )}

      <div className="cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-5 shadow-sm mb-6">
        <ConfiguracaoClubeForm
          ativo={configuracao?.ativo ?? false}
          titulo={configuracao?.titulo ?? ""}
          descricao={configuracao?.descricao ?? ""}
        />
      </div>

      <div className="cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-5 shadow-sm mb-6">
        <h2 className="font-semibold mb-1">Fotos do clube</h2>
        <p className="text-neutral-400 dark:text-neutral-500 text-xs mb-4">
          Até 3 fotos mostrando o clube (ambiente, resultado, bastidores). Não precisa preencher as 3.
        </p>
        <div className="grid sm:grid-cols-3 gap-4">
          <BannerForm slot={1} url={configuracao?.banner1Url ?? null} />
          <BannerForm slot={2} url={configuracao?.banner2Url ?? null} />
          <BannerForm slot={3} url={configuracao?.banner3Url ?? null} />
        </div>
      </div>

      <div className="cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-5 shadow-sm">
        <h2 className="font-semibold mb-1">Link da página pública</h2>
        <p className="text-neutral-400 dark:text-neutral-500 text-xs mb-2">
          É o mesmo link de agendar de sempre — o convite do clube aparece automaticamente pra quem ainda não é
          assinante, antes da tela de escolher o serviço.
        </p>
        <code className="text-sm text-orange-600 dark:text-[var(--dourado)] break-all">{linkPublico}</code>
      </div>
    </div>
  );
}

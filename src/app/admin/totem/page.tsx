import { headers } from "next/headers";
import {
  obterConfiguracaoTotem,
  atualizarLogoTotem,
  atualizarLogoMenu,
  atualizarFundoTotem,
  removerLogoTotem,
  removerLogoMenu,
  removerFundoTotem,
} from "@/lib/actions/totem";
import { Image as ImageIcon } from "lucide-react";
import { requireSession } from "@/lib/session";
import { ImagemTotemForm } from "./imagem-totem-form";
import { TituloSecao } from "../ui/section-heading";
import { CopiarLinkButton } from "../../copiar-link-button";

export default async function TotemConfigPage() {
  const session = await requireSession(["ADMIN"]);
  const configuracao = await obterConfiguracaoTotem(session.barbeariaId);

  const headersList = await headers();
  const host = headersList.get("host") ?? "localhost:3000";
  const protocolo = host.includes("localhost") ? "http" : "https";
  const linkTotem = `${protocolo}://${host}/${session.barbeariaSlug}/totem`;

  return (
    <div>
      <TituloSecao
        icon={ImageIcon}
        titulo="Personalizar totem"
        subtitulo="Defina as logos e a imagem de fundo usadas no sistema."
        brilho
      />

      <div className="cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-5 shadow-sm mb-6">
        <h2 className="font-semibold mb-1">Link do totem</h2>
        <p className="text-neutral-400 dark:text-neutral-500 text-xs mb-3">
          Abre a tela do totem direto — use pra deixar salvo num tablet/celular fixo na barbearia, ou pra mandar pra
          alguém abrir em outro aparelho.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <code className="text-sm text-orange-600 dark:text-[var(--dourado)] break-all">{linkTotem}</code>
          <CopiarLinkButton url={linkTotem} />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <ImagemTotemForm
          campo="logo"
          label="Logo do totem"
          descricao="Exibida no topo da tela do totem, no lugar do nome da barbearia."
          imagemUrl={configuracao?.logoUrl ?? null}
          aspecto="logo"
          acao={atualizarLogoTotem}
          acaoRemover={removerLogoTotem}
        />
        <ImagemTotemForm
          campo="logoMenu"
          label="Logo do menu e login"
          descricao="Exibida no menu lateral e na tela de login. Se não definida, usa a mesma logo do totem."
          imagemUrl={configuracao?.logoMenuUrl ?? null}
          aspecto="logo"
          acao={atualizarLogoMenu}
          acaoRemover={removerLogoMenu}
        />
        <ImagemTotemForm
          campo="fundo"
          label="Imagem de fundo"
          descricao="Exibida atrás da tela do totem."
          imagemUrl={configuracao?.fundoUrl ?? null}
          aspecto="fundo"
          acao={atualizarFundoTotem}
          acaoRemover={removerFundoTotem}
        />
      </div>
    </div>
  );
}

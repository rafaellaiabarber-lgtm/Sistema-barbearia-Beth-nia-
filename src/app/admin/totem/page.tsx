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

export default async function TotemConfigPage() {
  const session = await requireSession(["ADMIN"]);
  const configuracao = await obterConfiguracaoTotem(session.barbeariaId);

  return (
    <div>
      <TituloSecao
        icon={ImageIcon}
        titulo="Personalizar totem"
        subtitulo="Defina as logos e a imagem de fundo usadas no sistema."
        brilho
      />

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

import { Eye, Smartphone } from "lucide-react";
import { requireSession } from "@/lib/session";
import { TituloSecao } from "../../ui/section-heading";
import {
  obterConfiguracaoAppCliente,
  atualizarLogoAppCliente,
  removerLogoAppCliente,
  atualizarIconeAppCliente,
  removerIconeAppCliente,
} from "@/lib/actions/app-cliente";
import { ImagemAppClienteForm } from "./imagem-app-cliente-form";
import { CorPrincipalForm } from "./cor-principal-form";
import { TelaAberturaForm } from "./tela-abertura-form";

export const dynamic = "force-dynamic";

export default async function AppClientePage() {
  const session = await requireSession(["ADMIN"]);
  const configuracao = await obterConfiguracaoAppCliente(session.barbeariaId);
  const linkPublico = `/${session.barbeariaSlug}/agendar`;

  return (
    <div>
      <TituloSecao
        icon={Smartphone}
        titulo="App do cliente"
        subtitulo={`Personalize a tela que o cliente abre pra marcar horário (${linkPublico}): logo, ícone, cor de destaque dos botões e as telas de boas-vindas mostradas na primeira vez que ele acessa. Tudo opcional — o que não for preenchido fica no visual padrão.`}
        brilho
      />

      <div className="grid gap-4 sm:grid-cols-2 mb-6">
        <ImagemAppClienteForm
          campo="logo"
          label="Logo"
          descricao="Aparece no topo da tela de agendamento, no lugar do nome da barbearia."
          medidas="Recomendado: 512 x 512 px · PNG com fundo transparente · até 5MB"
          imagemUrl={configuracao?.logoUrl ?? null}
          acao={atualizarLogoAppCliente}
          acaoRemover={removerLogoAppCliente}
        />
        <ImagemAppClienteForm
          campo="icone"
          label="Ícone"
          descricao="Usado quando o cliente adiciona o link à tela inicial do celular."
          medidas="Recomendado: 512 x 512 px · PNG quadrado, sem texto pequeno · até 5MB"
          imagemUrl={configuracao?.iconeUrl ?? null}
          acao={atualizarIconeAppCliente}
          acaoRemover={removerIconeAppCliente}
        />
      </div>

      <div className="cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-5 shadow-sm mb-6">
        <h2 className="font-semibold mb-1">Cor principal</h2>
        <p className="text-neutral-500 dark:text-neutral-400 text-sm mb-4">
          Vai pros botões e destaques da tela de agendamento do cliente (hoje é o verde-limão padrão).
        </p>
        <CorPrincipalForm corAtual={configuracao?.corPrincipal ?? null} />
      </div>

      <div>
        <h2 className="font-semibold mb-1">Telas de abertura</h2>
        <p className="text-neutral-500 dark:text-neutral-400 text-sm mb-1 max-w-2xl">
          Até 3 telas (foto + título + frase) mostradas só na primeira vez que o cliente abre o link nesse aparelho
          — depois disso ele cai direto no agendamento. Não precisa preencher as 3; uma tela sem título ou sem frase
          não aparece.
        </p>
        <a
          href={`${linkPublico}?preview-boas-vindas=1`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-sm text-orange-600 dark:text-[var(--dourado)] hover:underline mb-4"
        >
          <Eye className="w-3.5 h-3.5" /> Pré-visualizar as telas de abertura (mostra de novo mesmo se seu navegador já
          tiver visto)
        </a>
        <div className="space-y-4">
          <TelaAberturaForm
            slot={1}
            imagemUrl={configuracao?.tela1ImagemUrl ?? null}
            titulo={configuracao?.tela1Titulo ?? ""}
            frase={configuracao?.tela1Frase ?? ""}
          />
          <TelaAberturaForm
            slot={2}
            imagemUrl={configuracao?.tela2ImagemUrl ?? null}
            titulo={configuracao?.tela2Titulo ?? ""}
            frase={configuracao?.tela2Frase ?? ""}
          />
          <TelaAberturaForm
            slot={3}
            imagemUrl={configuracao?.tela3ImagemUrl ?? null}
            titulo={configuracao?.tela3Titulo ?? ""}
            frase={configuracao?.tela3Frase ?? ""}
          />
        </div>
      </div>
    </div>
  );
}

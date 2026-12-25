"use client";

import { useActionState, useState, type ReactNode } from "react";
import { consultarClubeCliente, solicitarAssinatura } from "@/lib/actions/marketing";
import { formatarReais } from "@/lib/format";
import { formatarDiasSemana } from "@/lib/assinaturas";

type Plano = {
  id: string;
  nome: string;
  precoCentavos: number;
  servicosIncluidosPorMes: number;
  diasSemana: number[];
  linkExterno: string | null;
};

type Etapa = "telefone" | "pergunta" | "clube" | "wizard";

function JaPagueiForm({ barbeariaSlug, planoId }: { barbeariaSlug: string; planoId: string }) {
  const acao = solicitarAssinatura.bind(null, barbeariaSlug, planoId);
  const [estado, formAction, pendente] = useActionState(acao, {});
  const [aberto, setAberto] = useState(false);

  if (estado.sucesso) {
    return (
      <p className="text-lime-400 text-sm mt-2">
        Recebemos seu aviso! A barbearia confirma o pagamento e libera seu agendamento em breve.
      </p>
    );
  }

  if (!aberto) {
    return (
      <button
        type="button"
        onClick={() => setAberto(true)}
        className="mt-2 w-full text-center rounded-lg border border-lime-400 text-lime-400 font-semibold text-sm px-4 py-2 hover:bg-lime-400/10"
      >
        Já paguei
      </button>
    );
  }

  return (
    <form action={formAction} className="mt-3 space-y-2">
      <input
        name="nome"
        placeholder="Seu nome"
        required
        className="w-full rounded-lg bg-neutral-800 border border-neutral-700 px-3 py-2 text-sm text-white placeholder:text-neutral-500"
      />
      <input
        name="telefone"
        placeholder="Seu telefone (WhatsApp)"
        required
        className="w-full rounded-lg bg-neutral-800 border border-neutral-700 px-3 py-2 text-sm text-white placeholder:text-neutral-500"
      />
      <button
        type="submit"
        disabled={pendente}
        className="w-full rounded-lg bg-lime-400 text-black font-bold text-sm px-4 py-2 disabled:opacity-60"
      >
        {pendente ? "Enviando..." : "Confirmar que já paguei"}
      </button>
      {estado.erro && <p className="text-red-400 text-xs">{estado.erro}</p>}
    </form>
  );
}

export function ClubGate({
  barbeariaSlug,
  titulo,
  descricao,
  banners,
  planos,
  children,
}: {
  barbeariaSlug: string;
  titulo: string | null;
  descricao: string | null;
  banners: string[];
  planos: Plano[];
  children: ReactNode;
}) {
  const [etapa, setEtapa] = useState<Etapa>("telefone");
  const [telefone, setTelefone] = useState("");
  const [verificando, setVerificando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function continuarComTelefone(e: React.FormEvent) {
    e.preventDefault();
    if (!telefone.trim()) {
      setErro("Informe seu telefone.");
      return;
    }
    setErro(null);
    setVerificando(true);
    try {
      const { jaEhClube } = await consultarClubeCliente(barbeariaSlug, telefone);
      setEtapa(jaEhClube ? "wizard" : "pergunta");
    } finally {
      setVerificando(false);
    }
  }

  if (etapa === "wizard") return <>{children}</>;

  if (etapa === "telefone") {
    return (
      <div className="w-full max-w-sm bg-neutral-900 rounded-2xl p-6 text-white">
        <h1 className="text-xl font-bold mb-1">Antes de agendar...</h1>
        <p className="text-neutral-400 text-sm mb-4">Qual é o seu telefone?</p>
        <form onSubmit={continuarComTelefone} className="space-y-3">
          <input
            value={telefone}
            onChange={(e) => setTelefone(e.target.value)}
            placeholder="Seu telefone (WhatsApp)"
            className="w-full rounded-lg bg-neutral-800 border border-neutral-700 px-3 py-2 text-sm text-white placeholder:text-neutral-500"
          />
          <button
            type="submit"
            disabled={verificando}
            className="w-full rounded-lg bg-lime-400 text-black font-bold px-4 py-2 disabled:opacity-60"
          >
            {verificando ? "..." : "Continuar"}
          </button>
          {erro && <p className="text-red-400 text-xs">{erro}</p>}
        </form>
      </div>
    );
  }

  if (etapa === "pergunta") {
    return (
      <div className="w-full max-w-sm bg-neutral-900 rounded-2xl p-6 text-white text-center">
        <h1 className="text-xl font-bold mb-2">{titulo || "Conheça o nosso Clube"}</h1>
        <p className="text-neutral-400 text-sm mb-6">Você tem interesse em conhecer o nosso clube de assinatura?</p>
        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => setEtapa("clube")}
            className="flex-1 rounded-lg bg-lime-400 text-black font-bold px-4 py-3"
          >
            Sim
          </button>
          <button
            type="button"
            onClick={() => setEtapa("wizard")}
            className="flex-1 rounded-lg border border-neutral-700 text-neutral-300 font-semibold px-4 py-3"
          >
            Não, só agendar
          </button>
        </div>
      </div>
    );
  }

  // etapa === "clube"
  return (
    <div className="w-full max-w-md bg-neutral-900 rounded-2xl p-6 text-white max-h-[90vh] overflow-y-auto">
      <h1 className="text-xl font-bold mb-1">{titulo || "Conheça o nosso Clube"}</h1>
      {descricao && <p className="text-neutral-400 text-sm mb-4 whitespace-pre-wrap">{descricao}</p>}

      {banners.length > 0 && (
        <div className="grid grid-cols-3 gap-2 mb-5">
          {banners.map((url) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={url} src={url} alt="" className="w-full h-24 object-cover rounded-lg" />
          ))}
        </div>
      )}

      <div className="space-y-4">
        {planos.map((p) => (
          <div key={p.id} className="border border-neutral-700 rounded-xl p-4">
            <p className="font-bold">{p.nome}</p>
            <p className="text-neutral-400 text-sm mb-3">
              {formatarReais(p.precoCentavos)}/mês · {p.servicosIncluidosPorMes} serviço(s) incluído(s) por mês ·
              cobre {formatarDiasSemana(p.diasSemana)}
            </p>
            {p.linkExterno ? (
              <a
                href={p.linkExterno}
                target="_blank"
                rel="noopener noreferrer"
                className="block text-center rounded-lg bg-orange-600 hover:bg-orange-700 text-white font-bold text-sm px-4 py-2"
              >
                Comprar
              </a>
            ) : (
              <p className="text-neutral-500 text-xs">Fale com a barbearia pra assinar esse plano.</p>
            )}
            {p.linkExterno && <JaPagueiForm barbeariaSlug={barbeariaSlug} planoId={p.id} />}
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={() => setEtapa("wizard")}
        className="w-full text-center text-neutral-400 text-sm mt-5 hover:text-white"
      >
        Só quero agendar meu horário
      </button>
    </div>
  );
}

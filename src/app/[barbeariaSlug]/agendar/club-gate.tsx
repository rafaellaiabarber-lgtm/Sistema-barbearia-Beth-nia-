"use client";

import { useActionState, useState } from "react";
import { Calendar, Percent, Crown, Star, Scissors, Tag, Infinity as InfinityIcon, Check } from "lucide-react";
import { consultarClubeCliente, solicitarAssinatura, type InfoAssinaturaCliente } from "@/lib/actions/marketing";
import { formatarReais, aplicarMascaraTelefone } from "@/lib/format";
import { formatarDiasSemana } from "@/lib/assinaturas";
import { AgendaWizard, type AgendaWizardProps } from "./agenda-wizard";
import { gradienteCorApp } from "./estilo-cor-app";

type Plano = {
  id: string;
  nome: string;
  precoCentavos: number;
  servicosIncluidosPorMes: number;
  diasSemana: number[];
  linkExterno: string | null;
  maisVendido: boolean;
  termosUrl: string | null;
  descontoServicosExtraPercent: number | null;
  descontoProdutosPercent: number | null;
  antecedenciaMinimaDias: number | null;
  maxServicosSimultaneos: number | null;
  beneficios: string | null;
  vagasLimite: number | null;
  vagasRestantes: number | null;
};

type Etapa = "telefone" | "pergunta" | "clube" | "detalhe" | "wizard";

function JaPagueiForm({ barbeariaSlug, planoId }: { barbeariaSlug: string; planoId: string }) {
  const acao = solicitarAssinatura.bind(null, barbeariaSlug, planoId);
  const [estado, formAction, pendente] = useActionState(acao, {});
  const [aberto, setAberto] = useState(false);

  if (estado.sucesso) {
    return (
      <p className="text-[var(--cor-app)] text-sm mt-2">
        Recebemos seu aviso! A barbearia confirma o pagamento e libera seu agendamento em breve.
      </p>
    );
  }

  if (!aberto) {
    return (
      <button
        type="button"
        onClick={() => setAberto(true)}
        className="mt-2 w-full text-center rounded-lg border border-[var(--cor-app)] text-[var(--cor-app)] font-semibold text-sm px-4 py-2 hover:bg-[var(--cor-app)]/10"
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
        inputMode="numeric"
        onChange={(e) => (e.target.value = aplicarMascaraTelefone(e.target.value))}
        className="w-full rounded-lg bg-neutral-800 border border-neutral-700 px-3 py-2 text-sm text-white placeholder:text-neutral-500"
      />
      <button
        type="submit"
        disabled={pendente}
        style={gradienteCorApp()}
        className="w-full rounded-lg text-[var(--cor-app-texto)] font-bold text-sm px-4 py-2 disabled:opacity-60"
      >
        {pendente ? "Enviando..." : "Confirmar que já paguei"}
      </button>
      {estado.erro && <p className="text-red-400 text-xs">{estado.erro}</p>}
    </form>
  );
}

function CardPlano({ plano, onVerDetalhe }: { plano: Plano; onVerDetalhe: () => void }) {
  const esgotado = plano.vagasLimite !== null && (plano.vagasRestantes ?? 0) <= 0;
  const destaque = plano.maisVendido;

  return (
    <div
      className="relative rounded-2xl p-4 pt-5"
      style={{
        backgroundColor: "rgba(10, 10, 12, 0.6)",
        border: destaque ? "1.5px solid var(--cor-app)" : "1px solid rgba(255,255,255,0.12)",
        boxShadow: destaque
          ? "0 0 0 1px color-mix(in srgb, var(--cor-app) 35%, transparent), 0 10px 28px -10px color-mix(in srgb, var(--cor-app) 55%, transparent)"
          : "0 6px 18px -10px rgba(0,0,0,0.5)",
      }}
    >
      {destaque && (
        <span
          className="absolute -top-3 left-4 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide"
          style={{ ...gradienteCorApp(), color: "var(--cor-app-texto)" }}
        >
          <Star className="w-3 h-3" fill="currentColor" /> Mais vendido
        </span>
      )}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <span
            className="shrink-0 w-9 h-9 rounded-xl flex items-center justify-center"
            style={{
              backgroundColor: destaque ? "color-mix(in srgb, var(--cor-app) 20%, transparent)" : "rgba(255,255,255,0.08)",
              color: destaque ? "var(--cor-app)" : "#d4d4d4",
            }}
          >
            <Scissors className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <p className="font-bold text-white leading-tight">{plano.nome}</p>
            <p className="text-neutral-400 text-xs mt-0.5">
              Equivale a {plano.servicosIncluidosPorMes} serviço{plano.servicosIncluidosPorMes === 1 ? "" : "s"}/mês
            </p>
          </div>
        </div>
        <div className="text-right shrink-0">
          <p className="text-lg font-extrabold leading-tight" style={{ color: destaque ? "var(--cor-app)" : "#fff" }}>
            {formatarReais(plano.precoCentavos)}
          </p>
          <p className="text-neutral-500 text-[11px]">/mês</p>
        </div>
      </div>
      {plano.vagasLimite !== null && (
        <span
          className={`inline-block mt-3 rounded-full px-2.5 py-1 text-xs font-bold ${
            esgotado ? "bg-red-950 text-red-400" : "bg-red-500/15 text-red-400"
          }`}
        >
          {esgotado ? "Vagas esgotadas" : `Resta(m) ${plano.vagasRestantes} vaga(s)`}
        </span>
      )}
      <div className="flex flex-wrap items-center gap-2 mt-3">
        {plano.linkExterno && !esgotado && (
          <a
            href={plano.linkExterno}
            target="_blank"
            rel="noopener noreferrer"
            style={gradienteCorApp()}
            className="inline-flex items-center gap-1.5 rounded-full text-sm font-bold text-[var(--cor-app-texto)] px-4 py-1.5"
          >
            Comprar
          </a>
        )}
        <button
          type="button"
          onClick={onVerDetalhe}
          className="inline-flex items-center gap-1.5 rounded-full border border-white/15 text-sm font-semibold text-white px-3.5 py-1.5 hover:border-[var(--cor-app)] hover:text-[var(--cor-app)]"
        >
          Confira as vantagens <span>→</span>
        </button>
      </div>
      {plano.termosUrl && (
        <a
          href={plano.termosUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="block mt-1 text-sm text-neutral-400 hover:text-white"
        >
          Termos de uso
        </a>
      )}
    </div>
  );
}

function DetalhePlano({
  barbeariaSlug,
  plano,
  onVoltar,
}: {
  barbeariaSlug: string;
  plano: Plano;
  onVoltar: () => void;
}) {
  const esgotado = plano.vagasLimite !== null && (plano.vagasRestantes ?? 0) <= 0;

  return (
    <div>
      <button type="button" onClick={onVoltar} className="flex items-center gap-2 text-white font-semibold mb-4">
        <span>←</span> {plano.nome}
      </button>

      <p className="text-[11px] uppercase tracking-wide text-neutral-500 mb-1">Serviços</p>
      <div className="border border-neutral-700 rounded-xl p-4 mb-3">
        <p className="font-bold">
          {plano.servicosIncluidosPorMes} serviço(s) por mês
        </p>
        <span className="inline-block mt-1 text-[11px] font-bold uppercase bg-[var(--cor-app)]/20 text-[var(--cor-app)] px-2 py-0.5 rounded">
          Grátis
        </span>
        <p className="text-neutral-400 text-sm mt-1">
          {plano.servicosIncluidosPorMes} gratuito(s) por mês · cobre {formatarDiasSemana(plano.diasSemana)}
        </p>
      </div>

      {plano.beneficios && (
        <>
          <p className="text-[11px] uppercase tracking-wide text-neutral-500 mb-1 mt-4">Benefícios</p>
          <div className="border border-neutral-700 rounded-xl p-4 mb-3 space-y-2">
            {plano.beneficios
              .split("\n")
              .map((linha) => linha.trim())
              .filter(Boolean)
              .map((linha, i) => (
                <div key={i} className="flex items-start gap-2">
                  <Check className="w-4 h-4 shrink-0 mt-0.5" style={{ color: "var(--cor-app)" }} />
                  <p className="text-sm">{linha}</p>
                </div>
              ))}
          </div>
        </>
      )}

      {(plano.descontoServicosExtraPercent !== null || plano.descontoProdutosPercent !== null) && (
        <>
          {plano.descontoServicosExtraPercent !== null && (
            <div className="border border-neutral-700 rounded-xl p-4 mb-3 flex items-center justify-between">
              <p className="font-semibold">Serviços extras</p>
              <span className="text-[11px] font-bold bg-neutral-800 text-neutral-300 px-2 py-0.5 rounded">
                {plano.descontoServicosExtraPercent}% OFF
              </span>
            </div>
          )}

          {plano.descontoProdutosPercent !== null && (
            <>
              <p className="text-[11px] uppercase tracking-wide text-neutral-500 mb-1 mt-4">Produtos</p>
              <div className="border border-neutral-700 rounded-xl p-4 mb-3 flex items-center justify-between">
                <p className="font-semibold">Cosméticos</p>
                <span className="text-[11px] font-bold bg-neutral-800 text-neutral-300 px-2 py-0.5 rounded">
                  {plano.descontoProdutosPercent}% OFF
                </span>
              </div>
            </>
          )}
        </>
      )}

      {(plano.antecedenciaMinimaDias !== null || plano.maxServicosSimultaneos !== null) && (
        <>
          <p className="text-[11px] uppercase tracking-wide text-neutral-500 mb-1 mt-4">Outros benefícios</p>
          <div className="border border-neutral-700 rounded-xl p-4 mb-3 space-y-3">
            {plano.antecedenciaMinimaDias !== null && (
              <div>
                <p className="font-semibold">Periodicidade</p>
                <p className="text-[var(--cor-app)] text-sm">
                  Agenda liberada com {plano.antecedenciaMinimaDias} dia(s) de antecedência.
                </p>
              </div>
            )}
            {plano.maxServicosSimultaneos !== null && (
              <div>
                <p className="font-semibold">Agendamentos simultâneos de serviços</p>
                <p className="text-[var(--cor-app)] text-sm">Agende até {plano.maxServicosSimultaneos} serviços simultâneos.</p>
              </div>
            )}
          </div>
        </>
      )}

      {plano.termosUrl && (
        <a href={plano.termosUrl} target="_blank" rel="noopener noreferrer" className="block text-sm text-neutral-400 hover:text-white mb-4">
          Termos de uso
        </a>
      )}

      {esgotado ? (
        <p className="text-center text-red-400 font-semibold py-3">Vagas esgotadas para esse plano.</p>
      ) : plano.linkExterno ? (
        <>
          <a
            href={plano.linkExterno}
            target="_blank"
            rel="noopener noreferrer"
            style={gradienteCorApp()}
            className="block text-center rounded-lg text-[var(--cor-app-texto)] font-bold px-4 py-3"
          >
            Comprar
          </a>
          <JaPagueiForm barbeariaSlug={barbeariaSlug} planoId={plano.id} />
        </>
      ) : (
        <p className="text-neutral-500 text-sm text-center">Fale com a barbearia pra assinar esse plano.</p>
      )}
    </div>
  );
}

export function ClubGate({
  titulo,
  descricao,
  banners,
  planos,
  wizardProps,
}: {
  titulo: string | null;
  descricao: string | null;
  banners: string[];
  planos: Plano[];
  wizardProps: AgendaWizardProps;
}) {
  const barbeariaSlug = wizardProps.barbeariaSlug;
  const [etapa, setEtapa] = useState<Etapa>("telefone");
  const [telefone, setTelefone] = useState("");
  const [infoAssinatura, setInfoAssinatura] = useState<InfoAssinaturaCliente | null>(null);
  const [verificando, setVerificando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [planoSelecionado, setPlanoSelecionado] = useState<Plano | null>(null);

  async function continuarComTelefone(e: React.FormEvent) {
    e.preventDefault();
    if (!telefone.trim()) {
      setErro("Informe seu telefone.");
      return;
    }
    setErro(null);
    setVerificando(true);
    try {
      const info = await consultarClubeCliente(barbeariaSlug, telefone);
      setInfoAssinatura(info);
      setEtapa(info.jaEhClube ? "wizard" : "pergunta");
    } finally {
      setVerificando(false);
    }
  }

  if (etapa === "wizard") {
    return (
      <AgendaWizard
        {...wizardProps}
        telefoneInicial={telefone}
        nomeInicial={infoAssinatura?.nome ?? null}
        assinaturaInfo={infoAssinatura}
      />
    );
  }

  if (etapa === "telefone") {
    return (
      <div className="w-full max-w-sm bg-neutral-900 border border-white/10 shadow-xl shadow-black/40 rounded-2xl p-6 text-white">
        {wizardProps.logoUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={wizardProps.logoUrl} alt="" className="h-12 object-contain mb-3 mx-auto" />
        )}
        <h1 className="text-xl font-bold mb-1">Antes de agendar...</h1>
        <p className="text-neutral-400 text-sm mb-4">Qual é o seu telefone?</p>
        <form onSubmit={continuarComTelefone} className="space-y-3">
          <input
            value={telefone}
            onChange={(e) => setTelefone(aplicarMascaraTelefone(e.target.value))}
            inputMode="numeric"
            placeholder="Seu telefone (WhatsApp)"
            className="w-full rounded-lg bg-neutral-800 border border-neutral-700 px-3 py-2 text-sm text-white placeholder:text-neutral-500"
          />
          <button
            type="submit"
            disabled={verificando}
            style={gradienteCorApp()}
            className="w-full rounded-lg text-[var(--cor-app-texto)] font-bold px-4 py-2 disabled:opacity-60"
          >
            {verificando ? "..." : "Continuar"}
          </button>
          {erro && <p className="text-red-400 text-xs">{erro}</p>}
          <p className="text-neutral-500 text-xs">Vamos usar esse número só pra confirmações do seu agendamento.</p>
        </form>
      </div>
    );
  }

  if (etapa === "pergunta") {
    return (
      <div className="w-full max-w-sm bg-neutral-900 border border-white/10 shadow-xl shadow-black/40 rounded-2xl p-6 text-white text-center">
        <h1 className="text-xl font-bold mb-2">{titulo || "Conheça o nosso Clube"}</h1>
        <p className="text-neutral-400 text-sm mb-6">Você tem interesse em conhecer o nosso clube de assinatura?</p>
        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => setEtapa("clube")}
            style={gradienteCorApp()}
            className="flex-1 rounded-lg text-[var(--cor-app-texto)] font-bold px-4 py-3"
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

  if (etapa === "detalhe" && planoSelecionado) {
    return (
      <div className="w-full max-w-md bg-neutral-900 border border-white/10 shadow-xl shadow-black/40 rounded-2xl p-6 text-white max-h-[90vh] overflow-y-auto">
        <DetalhePlano barbeariaSlug={barbeariaSlug} plano={planoSelecionado} onVoltar={() => setEtapa("clube")} />
      </div>
    );
  }

  // etapa === "clube"
  const fotoHero = banners[0] ?? null;
  const fotosExtra = banners.slice(1);

  return (
    <div className="w-full max-w-md bg-neutral-900 border border-white/10 shadow-xl shadow-black/40 rounded-2xl text-white max-h-[90vh] overflow-y-auto">
      {/* hero — foto do clube (se tiver) + nome/título/benefícios por cima, igual a página de vendas */}
      <div className="relative overflow-hidden rounded-t-2xl">
        <div className="absolute inset-0">
          {fotoHero && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={fotoHero} alt="" className="w-full h-full object-cover" />
          )}
          <div
            className="absolute inset-0"
            style={{
              backgroundImage: fotoHero
                ? "linear-gradient(180deg, rgba(0,0,0,0.55) 0%, rgba(0,0,0,0.75) 55%, #171717 100%)"
                : "linear-gradient(180deg, #000 0%, #171717 100%)",
            }}
          />
          <div
            className="absolute -top-20 -right-16 w-64 h-64 rounded-full blur-3xl opacity-30 pointer-events-none"
            style={{ backgroundColor: "var(--cor-app)" }}
          />
        </div>

        <div className="relative p-6 pb-5">
          {wizardProps.logoUrl ? (
            <div className="flex items-center gap-2 mb-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={wizardProps.logoUrl} alt="" className="h-8 w-8 object-contain rounded" />
              <p className="font-bold text-sm">{wizardProps.barbeariaNome}</p>
            </div>
          ) : (
            <p className="font-bold text-sm mb-4">{wizardProps.barbeariaNome}</p>
          )}

          <h1 className="text-2xl font-extrabold mb-1">{titulo || `Clube ${wizardProps.barbeariaNome}`}</h1>
          <p className="text-neutral-300 text-sm mb-4 whitespace-pre-wrap">
            {descricao || "Seu estilo sempre em dia, com vantagens exclusivas."}
          </p>

          <div className="flex items-center gap-4 text-[11px] text-neutral-300">
            <span className="flex items-center gap-1.5">
              <span
                className="w-7 h-7 rounded-full flex items-center justify-center shrink-0"
                style={{ backgroundColor: "color-mix(in srgb, var(--cor-app) 22%, transparent)", color: "var(--cor-app)" }}
              >
                <Calendar className="w-3.5 h-3.5" />
              </span>
              Mais praticidade
            </span>
            <span className="flex items-center gap-1.5">
              <span
                className="w-7 h-7 rounded-full flex items-center justify-center shrink-0"
                style={{ backgroundColor: "color-mix(in srgb, var(--cor-app) 22%, transparent)", color: "var(--cor-app)" }}
              >
                <Percent className="w-3.5 h-3.5" />
              </span>
              Mais economia
            </span>
            <span className="flex items-center gap-1.5">
              <span
                className="w-7 h-7 rounded-full flex items-center justify-center shrink-0"
                style={{ backgroundColor: "color-mix(in srgb, var(--cor-app) 22%, transparent)", color: "var(--cor-app)" }}
              >
                <Crown className="w-3.5 h-3.5" />
              </span>
              Benefícios exclusivos
            </span>
          </div>
        </div>
      </div>

      <div className="p-6 pt-5">
        {fotosExtra.length > 0 && (
          <div className="grid grid-cols-2 gap-2 mb-5">
            {fotosExtra.map((url) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={url} src={url} alt="" className="w-full h-20 object-cover rounded-lg" />
            ))}
          </div>
        )}

        <div className="space-y-4">
          {planos.map((p) => (
            <CardPlano
              key={p.id}
              plano={p}
              onVerDetalhe={() => {
                setPlanoSelecionado(p);
                setEtapa("detalhe");
              }}
            />
          ))}
        </div>

        {planos.length === 1 && (
          <button
            type="button"
            onClick={() => {
              setPlanoSelecionado(planos[0]);
              setEtapa("detalhe");
            }}
            style={gradienteCorApp()}
            className="w-full flex items-center justify-center gap-2 rounded-full text-[var(--cor-app-texto)] font-bold px-4 py-3 mt-5"
          >
            <Crown className="w-4 h-4" /> Confira as vantagens <span>→</span>
          </button>
        )}

        <div className="grid grid-cols-4 gap-2 mt-6 text-center">
          {[
            { icon: Calendar, texto: "Corte e barba sempre em dia" },
            { icon: Star, texto: "Atendimento prioritário" },
            { icon: Tag, texto: "Condições especiais" },
            { icon: InfinityIcon, texto: "Sem fidelidade" },
          ].map(({ icon: Icon, texto }) => (
            <div key={texto} className="flex flex-col items-center gap-1.5">
              <Icon className="w-4 h-4" style={{ color: "var(--cor-app)" }} />
              <p className="text-neutral-400 text-[10px] leading-tight">{texto}</p>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setEtapa("wizard")}
          className="w-full text-center text-neutral-400 text-sm mt-6 hover:text-white"
        >
          Só quero agendar meu horário
        </button>
      </div>
    </div>
  );
}

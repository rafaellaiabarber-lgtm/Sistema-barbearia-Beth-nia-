"use client";

import { useEffect, useState } from "react";
import { gradienteCorApp } from "./estilo-cor-app";

type Tela = { imagemUrl: string | null; titulo: string; frase: string };

export function OnboardingGate({
  barbeariaSlug,
  telas,
  children,
}: {
  barbeariaSlug: string;
  telas: Tela[];
  children: React.ReactNode;
}) {
  const chave = `onboarding-visto-${barbeariaSlug}`;
  // Só sabe se já viu depois de montar (localStorage não existe no SSR) — até lá, assume que já viu
  // pra não "piscar" o onboarding pra quem normalmente nunca veria.
  const [mostrar, setMostrar] = useState(false);
  const [indice, setIndice] = useState(0);

  useEffect(() => {
    if (telas.length === 0) return;
    // ?preview-boas-vindas=1 força mostrar de novo, ignorando o "já vi" — link de pré-visualização
    // usado em Configurações > App do cliente, pra não depender de aba anônima pra testar.
    const forcarPreview = new URLSearchParams(window.location.search).has("preview-boas-vindas");
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (forcarPreview || !localStorage.getItem(chave)) setMostrar(true);
    } catch {
      // localStorage bloqueado (modo privado, etc.) — segue direto pro agendamento.
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function fechar() {
    setMostrar(false);
    try {
      localStorage.setItem(chave, "1");
    } catch {
      // sem problema — nesse caso só volta a aparecer da próxima vez.
    }
  }

  if (!mostrar || telas.length === 0) return <>{children}</>;

  const tela = telas[indice];
  const ultima = indice === telas.length - 1;

  return (
    <div className="w-full max-w-sm flex flex-col items-center text-center">
      {tela.imagemUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={tela.imagemUrl} alt="" className="w-full h-56 object-cover rounded-2xl mb-5 shadow-xl shadow-black/40 ring-1 ring-white/10" />
      )}
      <h1 className="text-white text-xl font-bold mb-2">{tela.titulo}</h1>
      <p className="text-neutral-400 text-sm mb-6 whitespace-pre-wrap">{tela.frase}</p>

      <div className="flex items-center gap-1.5 mb-5">
        {telas.map((_, i) => (
          <div
            key={i}
            className={`h-1.5 rounded-full w-6 ${i === indice ? "bg-[var(--cor-app)]" : "bg-neutral-700"}`}
          />
        ))}
      </div>

      <button
        type="button"
        onClick={() => (ultima ? fechar() : setIndice((i) => i + 1))}
        style={gradienteCorApp()}
        className="w-full rounded-xl hover:brightness-110 text-[var(--cor-app-texto)] font-bold py-3"
      >
        {ultima ? "Começar agora" : "Próximo"}
      </button>
      {!ultima && (
        <button type="button" onClick={fechar} className="text-neutral-400 text-sm mt-3">
          Pular
        </button>
      )}
    </div>
  );
}

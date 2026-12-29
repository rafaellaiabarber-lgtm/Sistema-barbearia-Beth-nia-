"use client";

import { useEffect, useState } from "react";
import { corHexValida, gerarPaletaTema } from "@/lib/cor";

const COR_PADRAO = "#ffb928";

const PRESETS = [
  { nome: "Dourado", cor: "#ffb928" },
  { nome: "Azul", cor: "#2563eb" },
  { nome: "Roxo", cor: "#7c3aed" },
  { nome: "Verde", cor: "#16a34a" },
  { nome: "Vermelho", cor: "#dc2626" },
];

function aplicarCor(hex: string) {
  const { ramp, dourado, douradoClaro, douradoContraste } = gerarPaletaTema(hex);
  const raiz = document.documentElement.style;
  for (const [degrau, valor] of Object.entries(ramp)) {
    raiz.setProperty(`--color-orange-${degrau}`, valor);
  }
  raiz.setProperty("--dourado", dourado);
  raiz.setProperty("--dourado-claro", douradoClaro);
  raiz.setProperty("--dourado-contraste", douradoContraste);
}

function limparCor() {
  const raiz = document.documentElement.style;
  for (const degrau of ["50", "100", "200", "300", "400", "500", "600", "700", "800", "900", "950"]) {
    raiz.removeProperty(`--color-orange-${degrau}`);
  }
  raiz.removeProperty("--dourado");
  raiz.removeProperty("--dourado-claro");
  raiz.removeProperty("--dourado-contraste");
}

export function CorTemaPicker() {
  const [cor, setCor] = useState(COR_PADRAO);

  useEffect(() => {
    // Lê a cor salva no localStorage só depois de montar — no SSR não tem como saber esse valor.
    const salvo = localStorage.getItem("corTemaHex");
    if (corHexValida(salvo)) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setCor(salvo);
      return;
    }
    // Migra o formato antigo (3 presets fixos) pra cor hex, se a pessoa tinha escolhido um.
    const antigo = localStorage.getItem("corTema");
    if (antigo === "azul" || antigo === "roxo") {
      const hex = antigo === "azul" ? "#2563eb" : "#7c3aed";
      setCor(hex);
      aplicarCor(hex);
      localStorage.setItem("corTemaHex", hex);
      localStorage.removeItem("corTema");
    }
  }, []);

  function escolher(hex: string) {
    setCor(hex);
    if (hex === COR_PADRAO) {
      limparCor();
      localStorage.removeItem("corTemaHex");
    } else {
      aplicarCor(hex);
      localStorage.setItem("corTemaHex", hex);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <input
          type="color"
          value={cor}
          onChange={(e) => escolher(e.target.value)}
          className="w-12 h-12 rounded-lg border border-neutral-300 dark:border-white/10 cursor-pointer bg-transparent"
        />
        <input
          value={cor}
          onChange={(e) => {
            const valor = e.target.value;
            setCor(valor);
            if (corHexValida(valor)) escolher(valor);
          }}
          className="rounded-lg bg-white dark:bg-black/30 border border-neutral-300 dark:border-white/10 px-3 py-2 text-sm w-32 font-mono"
        />
        <button
          type="button"
          onClick={() => escolher(COR_PADRAO)}
          className="text-sm text-neutral-500 dark:text-neutral-400 hover:text-red-600"
        >
          Voltar pro padrão
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        {PRESETS.map((p) => (
          <button
            key={p.nome}
            type="button"
            onClick={() => escolher(p.cor)}
            title={p.nome}
            className={`w-8 h-8 rounded-full shrink-0 transition-transform hover:scale-110 ${
              cor.toLowerCase() === p.cor ? "ring-2 ring-offset-2 ring-neutral-900 dark:ring-offset-black dark:ring-white" : ""
            }`}
            style={{ backgroundColor: p.cor }}
            aria-label={p.nome}
          />
        ))}
      </div>
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import { Check } from "lucide-react";

type CorTema = "laranja" | "azul" | "roxo";

const OPCOES: { valor: CorTema; nome: string; corAmostra: string }[] = [
  { valor: "laranja", nome: "Laranja", corAmostra: "#f05100" },
  { valor: "azul", nome: "Azul", corAmostra: "#2563eb" },
  { valor: "roxo", nome: "Roxo", corAmostra: "#7c3aed" },
];

export function CorTemaPicker() {
  const [corAtual, setCorAtual] = useState<CorTema>("laranja");

  useEffect(() => {
    // Lê a cor salva no localStorage só depois de montar — no SSR não tem como saber esse valor.
    const salvo = localStorage.getItem("corTema");
    if (salvo === "azul" || salvo === "roxo") {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setCorAtual(salvo);
    }
  }, []);

  function escolher(valor: CorTema) {
    setCorAtual(valor);
    if (valor === "laranja") {
      document.documentElement.removeAttribute("data-cor-tema");
      localStorage.removeItem("corTema");
    } else {
      document.documentElement.setAttribute("data-cor-tema", valor);
      localStorage.setItem("corTema", valor);
    }
  }

  return (
    <div className="flex flex-wrap gap-3">
      {OPCOES.map((op) => (
        <button
          key={op.valor}
          type="button"
          onClick={() => escolher(op.valor)}
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-medium transition-colors ${
            corAtual === op.valor
              ? "border-neutral-900 dark:border-white bg-neutral-50 dark:bg-neutral-800"
              : "border-neutral-200 dark:border-neutral-700 hover:border-neutral-400 dark:hover:border-neutral-500"
          }`}
        >
          <span
            className="w-5 h-5 rounded-full shrink-0"
            style={{ backgroundColor: op.corAmostra }}
            aria-hidden
          />
          {op.nome}
          {corAtual === op.valor && <Check className="w-4 h-4 text-neutral-500 dark:text-neutral-400" />}
        </button>
      ))}
    </div>
  );
}

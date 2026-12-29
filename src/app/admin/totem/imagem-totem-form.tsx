"use client";

import { useActionState, useRef, useEffect } from "react";
import type { ConfiguracaoTotemState } from "@/lib/actions/totem";

const estadoInicial: ConfiguracaoTotemState = {};

export function ImagemTotemForm({
  campo,
  label,
  descricao,
  imagemUrl,
  aspecto,
  acao,
  acaoRemover,
}: {
  campo: string;
  label: string;
  descricao: string;
  imagemUrl: string | null;
  aspecto: "logo" | "fundo";
  acao: (prevState: ConfiguracaoTotemState, formData: FormData) => Promise<ConfiguracaoTotemState>;
  acaoRemover: () => Promise<void>;
}) {
  const [estado, formAction, pendente] = useActionState(acao, estadoInicial);
  const inputRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (!estado.erro && !pendente) {
      formRef.current?.reset();
    }
  }, [estado, pendente]);

  return (
    <div className="cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-5 shadow-sm">
      <h2 className="font-semibold mb-1">{label}</h2>
      <p className="text-neutral-500 dark:text-neutral-400 text-sm mb-4">{descricao}</p>

      {imagemUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={imagemUrl}
          alt={label}
          className={
            aspecto === "logo"
              ? "h-24 object-contain bg-neutral-50 dark:bg-black rounded-lg border border-black/5 dark:border-white/10 p-2 mb-4"
              : "w-full h-40 object-cover rounded-lg border border-black/5 dark:border-white/10 mb-4"
          }
        />
      ) : (
        <div className="w-full h-24 rounded-lg border border-dashed border-neutral-300 dark:border-white/10 flex items-center justify-center text-neutral-400 dark:text-neutral-500 text-sm mb-4">
          Nenhuma imagem definida
        </div>
      )}

      <form ref={formRef} action={formAction} className="flex flex-wrap items-center gap-3">
        <input ref={inputRef} type="file" name={campo} accept="image/*" className="hidden" onChange={() => formRef.current?.requestSubmit()} />
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={pendente}
          style={{ backgroundImage: "linear-gradient(to right, var(--dourado), var(--dourado-claro))" }}
          className="text-sm rounded-lg disabled:opacity-60 text-[var(--dourado-contraste)] font-semibold px-3 py-2"
        >
          {pendente ? "Enviando..." : imagemUrl ? "Trocar imagem" : "Enviar imagem"}
        </button>
        {imagemUrl && (
          <button
            type="button"
            onClick={() => acaoRemover()}
            className="text-sm text-neutral-500 dark:text-neutral-400 hover:text-red-600"
          >
            Remover
          </button>
        )}
        {estado.erro && <p className="text-red-600 text-sm w-full">{estado.erro}</p>}
      </form>
    </div>
  );
}

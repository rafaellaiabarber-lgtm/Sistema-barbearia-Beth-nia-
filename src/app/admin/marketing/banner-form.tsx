"use client";

import { useActionState, useRef, useEffect } from "react";
import { atualizarBannerClube, removerBannerClube, type ConfiguracaoClubeState } from "@/lib/actions/marketing";

const estadoInicial: ConfiguracaoClubeState = {};

export function BannerForm({ slot, url }: { slot: 1 | 2 | 3; url: string | null }) {
  const acaoComSlot = atualizarBannerClube.bind(null, slot);
  const [estado, formAction, pendente] = useActionState(acaoComSlot, estadoInicial);
  const inputRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (!estado.erro && !pendente) {
      formRef.current?.reset();
    }
  }, [estado, pendente]);

  return (
    <div className="border border-dashed border-neutral-300 dark:border-neutral-700 rounded-xl p-3 flex flex-col items-center gap-2">
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt={`Foto ${slot}`} className="w-full h-32 object-cover rounded-lg" />
      ) : (
        <div className="w-full h-32 rounded-lg bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center text-neutral-400 dark:text-neutral-600 text-xs">
          Foto {slot}
        </div>
      )}
      <form ref={formRef} action={formAction} className="flex flex-col items-center gap-1 w-full">
        <input
          ref={inputRef}
          type="file"
          name="banner"
          accept="image/*"
          className="hidden"
          onChange={() => formRef.current?.requestSubmit()}
        />
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={pendente}
          className="text-xs text-orange-600 dark:text-orange-400 hover:underline disabled:opacity-60"
        >
          {pendente ? "Enviando..." : url ? "Trocar foto" : "Adicionar foto"}
        </button>
      </form>
      {url && (
        <form action={removerBannerClube.bind(null, slot)}>
          <button type="submit" className="text-xs text-neutral-400 dark:text-neutral-500 hover:text-red-600">
            Remover
          </button>
        </form>
      )}
      {estado.erro && <p className="text-red-600 text-xs text-center">{estado.erro}</p>}
    </div>
  );
}

"use client";

import { useActionState, useRef, useEffect } from "react";
import {
  atualizarTextoTelaAbertura,
  atualizarImagemTelaAbertura,
  removerImagemTelaAbertura,
  type ConfiguracaoAppClienteState,
} from "@/lib/actions/app-cliente";

const estadoInicial: ConfiguracaoAppClienteState = {};

export function TelaAberturaForm({
  slot,
  imagemUrl,
  titulo,
  frase,
}: {
  slot: 1 | 2 | 3;
  imagemUrl: string | null;
  titulo: string;
  frase: string;
}) {
  const acaoTexto = atualizarTextoTelaAbertura.bind(null, slot);
  const acaoImagem = atualizarImagemTelaAbertura.bind(null, slot);
  const [estadoTexto, formActionTexto, pendenteTexto] = useActionState(acaoTexto, estadoInicial);
  const [estadoImagem, formActionImagem, pendenteImagem] = useActionState(acaoImagem, estadoInicial);
  const inputRef = useRef<HTMLInputElement>(null);
  const formImagemRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (!estadoImagem.erro && !pendenteImagem) {
      formImagemRef.current?.reset();
    }
  }, [estadoImagem, pendenteImagem]);

  return (
    <div className="cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-5 shadow-sm">
      <h2 className="font-semibold mb-3">Tela {slot}</h2>

      <div className="flex flex-col sm:flex-row gap-4">
        <div className="shrink-0">
          {imagemUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={imagemUrl}
              alt={`Tela ${slot}`}
              className="w-28 h-36 object-cover rounded-lg border border-black/5 dark:border-white/10"
            />
          ) : (
            <div className="w-28 h-36 rounded-lg border border-dashed border-neutral-300 dark:border-white/10 flex items-center justify-center text-neutral-400 dark:text-neutral-500 text-xs text-center p-2">
              Sem imagem
            </div>
          )}
          <p className="text-neutral-400 dark:text-neutral-500 text-[11px] mt-1.5 w-28">
            800 x 450 px · JPG ou PNG · até 5MB
          </p>
          <form ref={formImagemRef} action={formActionImagem} className="mt-2">
            <input
              ref={inputRef}
              type="file"
              name="imagem"
              accept="image/*"
              className="hidden"
              onChange={() => formImagemRef.current?.requestSubmit()}
            />
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={pendenteImagem}
              className="text-xs text-orange-600 dark:text-[var(--dourado)] hover:underline disabled:opacity-60 block"
            >
              {pendenteImagem ? "Enviando..." : imagemUrl ? "Trocar imagem" : "Enviar imagem"}
            </button>
            {imagemUrl && (
              <button
                type="button"
                onClick={() => removerImagemTelaAbertura(slot)}
                className="text-xs text-neutral-400 dark:text-neutral-500 hover:text-red-600 block mt-1"
              >
                Remover
              </button>
            )}
          </form>
          {estadoImagem.erro && <p className="text-red-600 text-xs mt-1 w-28">{estadoImagem.erro}</p>}
        </div>

        <form action={formActionTexto} className="flex-1 space-y-2">
          <div>
            <label className="block text-xs text-neutral-400 dark:text-neutral-500 mb-1">
              Título
              {!titulo && <span className="text-amber-600 dark:text-amber-400"> — vazio (o texto abaixo é só um exemplo, não é o que vai aparecer)</span>}
            </label>
            <input
              name="titulo"
              defaultValue={titulo}
              placeholder="Ex.: Seu próximo corte começa aqui!"
              className="w-full rounded-lg bg-white dark:bg-black/30 border border-neutral-300 dark:border-white/10 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs text-neutral-400 dark:text-neutral-500 mb-1">
              Frase de apoio
              {!frase && <span className="text-amber-600 dark:text-amber-400"> — vazia (o texto abaixo é só um exemplo, não é o que vai aparecer)</span>}
            </label>
            <textarea
              name="frase"
              defaultValue={frase}
              rows={3}
              placeholder="Ex.: Escolha seu barbeiro, encontre o melhor horário..."
              className="w-full rounded-lg bg-white dark:bg-black/30 border border-neutral-300 dark:border-white/10 px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={pendenteTexto}
            style={{ backgroundImage: "linear-gradient(to right, var(--dourado), var(--dourado-claro))" }}
            className="rounded-lg disabled:opacity-60 text-[var(--dourado-contraste)] font-semibold px-3 py-1.5 text-sm"
          >
            {pendenteTexto ? "Salvando..." : "Salvar"}
          </button>
          {estadoTexto.erro && <p className="text-red-600 text-xs">{estadoTexto.erro}</p>}
          {estadoTexto.sucesso && <p className="text-green-600 text-xs">Salvo.</p>}
        </form>
      </div>
    </div>
  );
}

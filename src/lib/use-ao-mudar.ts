"use client";

import { useState } from "react";

// Roda `aoMudar` durante a renderização sempre que `valor` mudar de referência — substitui o
// padrão useEffect(() => {...}, [valor]) pra reagir a uma mudança (ex.: resultado de uma Server
// Action via useActionState) sem disparar um re-render em cascata depois do commit.
export function useAoMudar<T>(valor: T, aoMudar: (valor: T) => void): void {
  const [anterior, setAnterior] = useState(valor);
  if (anterior !== valor) {
    setAnterior(valor);
    aoMudar(valor);
  }
}

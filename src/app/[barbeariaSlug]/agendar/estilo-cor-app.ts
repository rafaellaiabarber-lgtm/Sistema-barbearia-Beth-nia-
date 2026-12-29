import type { CSSProperties } from "react";

// Acabamento premium (gradiente + brilho) pros botões principais do fluxo de agendamento,
// sempre a partir da cor que a própria barbearia configurou (--cor-app) — nunca uma cor fixa,
// pra funcionar certo pra qualquer barbearia que use o sistema.
export function gradienteCorApp(): CSSProperties {
  return {
    backgroundImage:
      "linear-gradient(145deg, color-mix(in srgb, var(--cor-app) 100%, white 18%) 0%, var(--cor-app) 55%, color-mix(in srgb, var(--cor-app) 100%, black 18%) 100%)",
    boxShadow:
      "0 1px 0 0 rgba(255,255,255,0.25) inset, 0 10px 25px -8px color-mix(in srgb, var(--cor-app) 70%, transparent)",
  };
}

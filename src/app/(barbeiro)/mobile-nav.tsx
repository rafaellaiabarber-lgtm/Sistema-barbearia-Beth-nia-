"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { logout } from "@/lib/actions/auth";
import type { BarbeiroNavLink } from "./nav-links";
import { ICONES_NAV_BARBEIRO } from "./nav-icones";
import { ThemeToggle } from "../theme-toggle";
import { ValoresToggle } from "../valores-toggle";
import { NotificacoesSino, type NotificacaoItem } from "./notificacoes-sino";

export function BarbeiroMobileNav({
  links,
  nome,
  nomeBarbearia,
  mostrarPainelAdmin,
  logoUrl,
  notificacoes,
}: {
  links: BarbeiroNavLink[];
  nome: string;
  nomeBarbearia: string;
  mostrarPainelAdmin: boolean;
  logoUrl: string | null;
  notificacoes: NotificacaoItem[];
}) {
  const [aberto, setAberto] = useState(false);
  const pathname = usePathname();

  return (
    <div className="md:hidden border-b border-orange-500/10 bg-neutral-950 relative">
      <div className="flex items-center justify-between gap-2 p-3">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setAberto((v) => !v)}
            aria-label="Abrir menu"
            aria-expanded={aberto}
            className="text-orange-300 hover:text-white p-1 shrink-0"
          >
            <Menu className="w-5 h-5" />
          </button>
          {logoUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logoUrl} alt="" className="h-8 w-auto max-w-8 rounded-md object-contain shrink-0" />
          )}
          <div className="min-w-0">
            <p className="font-bold text-base text-white truncate leading-tight">{nomeBarbearia}</p>
            <p className="text-orange-400 text-xs leading-tight">Olá, {nome}</p>
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <NotificacoesSino notificacoes={notificacoes} className="text-orange-400 hover:text-white hover:bg-orange-500/10" />
          <ValoresToggle className="text-orange-400 hover:text-white hover:bg-orange-500/10" />
          <ThemeToggle className="text-orange-400 hover:text-white hover:bg-orange-500/10" />
        </div>
      </div>

      {aberto && (
        <button
          type="button"
          aria-label="Fechar menu"
          onClick={() => setAberto(false)}
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-[2px]"
        />
      )}

      {aberto && (
        <nav className="fixed left-0 top-0 bottom-0 z-50 w-72 max-w-[85vw] overflow-y-auto bg-neutral-950 border-r border-orange-500/10 shadow-2xl flex flex-col gap-1 p-4">
          <div className="flex items-center justify-between mb-2">
            <p className="font-bold text-white">{nomeBarbearia}</p>
            <button
              type="button"
              onClick={() => setAberto(false)}
              aria-label="Fechar menu"
              className="text-orange-300 hover:text-white p-1"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          {links.map((l) => {
            const Icone = ICONES_NAV_BARBEIRO[l.icone];
            const ativo = pathname === l.href;
            return (
              <Link
                key={l.href}
                href={l.href}
                onClick={() => setAberto(false)}
                style={ativo ? { backgroundImage: "linear-gradient(to right, var(--dourado), var(--dourado-claro))" } : undefined}
                className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  ativo
                    ? "text-[var(--dourado-contraste)] shadow-[0_4px_16px_-4px_rgba(255,185,40,0.55)]"
                    : "text-orange-100/80 hover:bg-orange-500/10 hover:text-white"
                }`}
              >
                <Icone className="w-4 h-4 shrink-0" />
                {l.label}
              </Link>
            );
          })}
          {mostrarPainelAdmin && (
            <Link
              href="/admin"
              onClick={() => setAberto(false)}
              className="rounded-lg px-3 py-2 text-sm text-orange-100/80 hover:bg-orange-500/10 hover:text-white border-t border-white/10 pt-3 mt-1"
            >
              Painel admin
            </Link>
          )}
          <form action={logout} className="border-t border-white/10 pt-2 mt-1">
            <button className="w-full text-left rounded-lg px-3 py-2 text-sm text-orange-400 hover:bg-orange-500/10 hover:text-white">
              Sair
            </button>
          </form>
        </nav>
      )}
    </div>
  );
}

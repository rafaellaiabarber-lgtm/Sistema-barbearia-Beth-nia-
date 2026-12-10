import { Home, UserPlus, Trophy, GraduationCap, Wallet, QrCode, CalendarDays, Target, ShoppingBag, BarChart3, Palette, type LucideIcon } from "lucide-react";

export const ICONES_NAV_BARBEIRO: Record<string, LucideIcon> = {
  inicio: Home,
  metas: Target,
  vendas: ShoppingBag,
  desempenho: BarChart3,
  indicacoes: UserPlus,
  ranking: Trophy,
  planos: QrCode,
  despesas: Wallet,
  treinamento: GraduationCap,
  agenda: CalendarDays,
  configuracoes: Palette,
};

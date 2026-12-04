export function BarraProgresso({ percentual, emRisco }: { percentual: number; emRisco: boolean }) {
  return (
    <div className="w-full h-2 bg-neutral-100 dark:bg-neutral-800 rounded-full overflow-hidden">
      <div
        className={`h-full rounded-full ${emRisco ? "bg-amber-500" : "bg-green-500"}`}
        style={{ width: `${Math.min(percentual, 100)}%` }}
      />
    </div>
  );
}

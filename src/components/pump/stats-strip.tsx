import { ChevronDown } from "lucide-react";
import type { Car, Fill, FuelType } from "@/lib/pump/types";
import { formatGbp, formatPpl } from "@/lib/utils";

type Uk = { petrol: number; diesel: number };

type Props = {
  uk: Uk | null;
  fuel: FuelType;
  car?: Car;
  fills: Fill[];
  open: boolean;
  onToggle: () => void;
};

function useStrip(uk: Uk | null, fuel: FuelType, car: Car | undefined, fills: Fill[]) {
  const ukPpl = uk ? ukPrice(uk, fuel) : 0;
  const mine = fills.filter((f) => f.carId === car?.id);
  const avgPpl = mine.length ? mine.reduce((a, f) => a + f.ppl, 0) / mine.length : 0;
  const mpgs = mine.map((f) => f.mpg).filter((n): n is number => !!n);
  const avgMpg = mpgs.length ? mpgs.reduce((a, n) => a + n, 0) / mpgs.length : 0;
  const spend = mine.reduce((a, f) => a + f.pounds, 0);
  const miles = mine.reduce((a, f) => a + (f.miles ?? 0), 0);
  const pencePerMile = miles ? (spend / miles) * 100 : 0;
  const last = mine[0];
  const fillsCount = mine.length;
  const vsUk = avgPpl && ukPpl ? avgPpl - ukPpl : 0;
  const fuelWord = fuel === "B7_STANDARD" || fuel === "B7_PREMIUM" ? "diesel" : "petrol";
  return { ukPpl, avgPpl, avgMpg, spend, miles, pencePerMile, last, fillsCount, vsUk, fuelWord };
}

export function StatsStrip({ uk, fuel, car, fills, open, onToggle }: Props) {
  const s = useStrip(uk, fuel, car, fills);
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      className="flex w-full items-stretch rounded-md bg-raised text-left"
    >
      <span className="grid min-w-0 flex-1 grid-cols-4">
        <Cell label="UK" value={s.ukPpl ? formatPpl(s.ukPpl) : "—"} />
        <Cell label="you" value={s.avgPpl ? formatPpl(s.avgPpl) : "—"} />
        <Cell label="mpg" value={s.avgMpg ? s.avgMpg.toFixed(1) : "—"} />
        <Cell label="p/mi" value={s.pencePerMile ? s.pencePerMile.toFixed(1) : "—"} />
      </span>
      <span className="flex w-3.5 shrink-0 items-center justify-center">
        <ChevronDown className={`size-2.5 text-muted ${open ? "rotate-180" : ""}`} />
      </span>
    </button>
  );
}

export function StatsPanel({ uk, fuel, car, fills }: Omit<Props, "open" | "onToggle">) {
  const s = useStrip(uk, fuel, car, fills);
  return (
    <div className="mt-1.5 grid grid-cols-3 gap-1.5">
      <Stat label={`UK ${s.fuelWord} avg`} value={s.ukPpl ? formatPpl(s.ukPpl) : "—"} />
      <Stat label={`${car?.name ?? "Car"} avg`} value={s.avgPpl ? formatPpl(s.avgPpl) : "—"} />
      <Stat
        label="vs UK"
        value={s.vsUk ? `${s.vsUk < 0 ? "" : "+"}${s.vsUk.toFixed(1)}p` : "—"}
        tone={s.vsUk ? (s.vsUk < 0 ? "cheap" : "dear") : undefined}
      />
      <Stat label="mpg" value={s.avgMpg ? s.avgMpg.toFixed(1) : "—"} />
      <Stat label="p / mile" value={s.pencePerMile ? `${s.pencePerMile.toFixed(1)}p` : "—"} />
      <Stat label="spent" value={s.spend ? formatGbp(s.spend) : "—"} />
      <Stat label="last fill" value={s.last ? formatPpl(s.last.ppl) : "—"} />
      <Stat label="fills" value={s.fillsCount ? String(s.fillsCount) : "—"} />
      <Stat label="miles" value={s.miles ? s.miles.toLocaleString() : "—"} />
    </div>
  );
}

function Cell({ label, value }: { label: string; value: string }) {
  return (
    <span className="flex min-w-0 flex-col items-center justify-center border-l border-border px-0.5 py-0.5 first:border-l-0">
      <span className="text-[0.5rem] uppercase leading-none tracking-wide text-muted">{label}</span>
      <span className="mt-0.5 font-display text-[0.7rem] tabular-nums leading-none">{value}</span>
    </span>
  );
}

function Stat({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: "cheap" | "dear";
}) {
  return (
    <div className="rounded-md bg-raised px-2 py-2 text-center">
      <p className="truncate text-[0.65rem] uppercase tracking-wide text-muted">{label}</p>
      <p
        className={`mt-0.5 font-display text-base tabular-nums leading-tight ${
          tone === "cheap" ? "text-cheap" : tone === "dear" ? "text-dear" : ""
        }`}
      >
        {value}
      </p>
    </div>
  );
}

function ukPrice(uk: Uk, fuel: FuelType) {
  return fuel === "B7_STANDARD" || fuel === "B7_PREMIUM" ? uk.diesel : uk.petrol;
}

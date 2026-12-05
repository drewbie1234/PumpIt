const PRESETS = [40, 45, 50, 55, 60, 70];

type Props = {
  value?: number;
  onChange: (litres: number | undefined) => void;
};

export function TankField({ value, onChange }: Props) {
  return (
    <div>
      <p className="mb-1.5 text-xs font-medium tracking-wide text-muted">Tank · litres</p>
      <div className="grid grid-cols-6 gap-1 rounded-lg bg-raised p-0.5">
        {PRESETS.map((n) => {
          const on = value === n;
          return (
            <button
              key={n}
              type="button"
              onClick={() => onChange(n)}
              className={`h-10 rounded-md text-sm font-semibold tabular-nums ${
                on ? "bg-primary text-primary-fg" : "text-muted"
              }`}
            >
              {n}
            </button>
          );
        })}
      </div>
      <input
        inputMode="decimal"
        value={value ? String(value) : ""}
        placeholder="Handbook litres"
        onChange={(e) => {
          const n = Number(e.target.value);
          onChange(n > 0 ? n : undefined);
        }}
        className="mt-2 h-11 w-full rounded-md border border-border bg-raised px-3 text-base tabular-nums text-fg outline-none placeholder:text-muted focus:border-primary"
      />
    </div>
  );
}

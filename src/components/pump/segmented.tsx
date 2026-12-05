type Option<T extends string | number> = {
  value: T;
  label: string;
};

type Props<T extends string | number> = {
  label: string;
  value: T;
  options: Option<T>[];
  onChange: (value: T) => void;
  compact?: boolean;
};

export function Segmented<T extends string | number>({
  label,
  value,
  options,
  onChange,
  compact,
}: Props<T>) {
  if (compact) {
    return (
      <div className="flex items-center gap-2">
        <p className="w-11 shrink-0 whitespace-pre-line text-[0.55rem] font-medium uppercase leading-tight text-muted">{label}</p>
        <div
          role="radiogroup"
          aria-label={label}
          className="grid min-w-0 flex-1 grid-flow-col gap-px rounded-full bg-raised p-0.5"
          style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
        >
          {options.map((option) => {
            const on = option.value === value;
            return (
              <button
                key={String(option.value)}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => onChange(option.value)}
                className={`h-7 rounded-full text-[0.65rem] font-medium tabular-nums ${
                  on ? "bg-primary text-primary-fg" : "text-muted"
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div>
      <p className="mb-1 text-[0.65rem] font-medium uppercase tracking-wide text-muted">{label}</p>
      <div
        role="radiogroup"
        aria-label={label}
        className="grid grid-flow-col gap-0.5 rounded-lg bg-raised p-0.5"
        style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
      >
        {options.map((option) => {
          const on = option.value === value;
          return (
            <button
              key={String(option.value)}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onChange(option.value)}
              className={`h-11 rounded-md text-sm font-semibold tabular-nums ${
                on ? "bg-primary text-primary-fg" : "text-muted active:bg-surface"
              }`}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
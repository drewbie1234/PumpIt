import { useMemo, useState } from "react";
import { usePump } from "@/lib/pump/store";
import { FUEL_OPTIONS, type FuelType } from "@/lib/pump/types";
import { formatMpg, formatPpl, mpgUk, pencePerLitre } from "@/lib/utils";
import { Segmented } from "./segmented";

export function LogTab() {
  const { cars, fills, draft, lastSaved, setDraft, saveFill, setTab, selectCar, editingId, cancelEdit } = usePump();
  const [err, setErr] = useState<string | null>(null);

  const car = cars.find((c) => c.id === draft.carId) ?? cars[0];
  const last = fills.find((f) => f.carId === draft.carId && f.id !== editingId);
  const litres = Number(draft.litres);
  const pounds = Number(draft.pounds);
  const odometer = Number(draft.odometer);
  const ppl = litres && pounds ? pencePerLitre(pounds, litres) : 0;
  const miles = last && odometer > last.odometer ? odometer - last.odometer : 0;
  const mpg = miles && litres ? mpgUk(miles, litres) : 0;

  const carOptions = useMemo(
    () => cars.map((c) => ({ value: c.id, label: c.name })),
    [cars],
  );

  function onSave() {
    const msg = saveFill();
    setErr(msg);
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="pump-scroll min-h-0 flex-1 px-3 pb-4 pt-2">
        <h2 className="font-display text-2xl">{editingId ? "Edit fill" : "Log a fill"}</h2>
        <p className="mt-1 text-sm text-muted">
          {editingId ? "Correct litres, £ or mileage — mpg updates for this car." : "Litres, £, mileage. Ten seconds at the pump."}
        </p>

        {lastSaved && (
          <button
            type="button"
            onClick={() => setTab("charts")}
            className="mt-3 w-full rounded-lg bg-raised px-3 py-3 text-left"
          >
            <p className="text-xs font-medium uppercase tracking-wide text-cheap">Saved</p>
            <p className="font-display text-2xl tabular-nums text-fg">
              {formatPpl(lastSaved.ppl)}
              {lastSaved.mpg ? ` · ${formatMpg(lastSaved.mpg)}` : ""}
            </p>
            <p className="text-xs text-muted">Tap for stats</p>
          </button>
        )}

        <div className="mt-4 space-y-3">
          {cars.length > 1 && (
            <Segmented
              label="Car"
              value={draft.carId}
              options={carOptions}
              onChange={selectCar}
            />
          )}

          <Segmented
            label="Fuel"
            value={draft.fuel}
            options={FUEL_OPTIONS}
            onChange={(fuel: FuelType) => setDraft({ fuel })}
          />

          <div className="grid grid-cols-2 gap-2">
            <Field
              label="Litres"
              value={draft.litres}
              placeholder="38.21"
              inputMode="decimal"
              onChange={(v) => setDraft({ litres: v })}
            />
            <Field
              label="Paid £"
              value={draft.pounds}
              placeholder="54.80"
              inputMode="decimal"
              onChange={(v) => setDraft({ pounds: v })}
            />
          </div>

          <Field
            label="Odometer · miles"
            value={draft.odometer}
            placeholder={last ? String(last.odometer) : "48210"}
            inputMode="numeric"
            hint={
              last
                ? miles
                  ? `${miles.toLocaleString()} mi since last fill`
                  : `Last fill ${last.odometer.toLocaleString()} mi`
                : "First fill for this car — mpg starts next time"
            }
            onChange={(v) => setDraft({ odometer: v })}
          />

          <Field
            label="Station"
            value={draft.stationName}
            placeholder="Optional"
            onChange={(v) => setDraft({ stationName: v })}
          />

          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-lg bg-raised px-3 py-3">
              <p className="text-xs text-muted">p / litre</p>
              <p className="font-display text-2xl tabular-nums text-primary">
                {ppl ? formatPpl(ppl) : "—"}
              </p>
            </div>
            <div className="rounded-lg bg-raised px-3 py-3">
              <p className="text-xs text-muted">mpg this tank</p>
              <p className="font-display text-2xl tabular-nums text-cheap">
                {mpg ? mpg.toFixed(1) : "—"}
              </p>
            </div>
          </div>

          {err && <p className="text-sm text-dear">{err}</p>}
        </div>
      </div>

      <div className="border-t border-border bg-surface px-3 py-3">
        {editingId ? (
          <div className="flex gap-2">
            <button type="button" onClick={() => cancelEdit()} className="h-12 flex-1 rounded-md bg-raised font-medium">
              Cancel
            </button>
            <button type="button" onClick={onSave} className="h-12 flex-[2] rounded-md bg-primary font-semibold text-primary-fg">
              Save changes
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onSave}
            className="h-12 w-full rounded-md bg-primary text-base font-semibold text-primary-fg"
          >
            Save fill{car ? ` · ${car.name}` : ""}
          </button>
        )}
      </div>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  inputMode,
  hint,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  inputMode?: "decimal" | "numeric";
  hint?: string;
}) {
  return (
    <label className="block">
      <span className="text-xs font-medium tracking-wide text-muted">{label}</span>
      <input
        value={value}
        inputMode={inputMode}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 h-12 w-full rounded-md border border-border bg-raised px-3 text-base tabular-nums text-fg outline-none placeholder:text-muted focus:border-primary"
      />
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
}

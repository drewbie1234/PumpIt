import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { usePump } from "@/lib/pump/store";
import { FUEL_OPTIONS, FUEL_SHORT, type FuelType } from "@/lib/pump/types";
import { formatGbp, formatPpl, statsFor } from "@/lib/utils";
import { Segmented } from "./segmented";
import { TankField } from "./tank-field";

export function CarsTab() {
  const { cars, fills, draft, addCar, updateCar, removeCar, selectCar, setTab } = usePump();
  const [name, setName] = useState("");
  const [fuel, setFuel] = useState<FuelType>("E10");
  const [tank, setTank] = useState<number | undefined>(50);
  const [plate, setPlate] = useState("");
  const [adding, setAdding] = useState(false);

  return (
    <div className="pump-scroll min-h-0 flex-1 px-3 py-3">
      <h2 className="font-display text-2xl">Cars</h2>
      <p className="mt-1 text-sm text-muted">
        Add tank size to see a full-tank £ on the map. Plates don't include tank litres —
        that's in the handbook.
      </p>

      <ul className="mt-4 space-y-2">
        {cars.map((car) => {
          const s = statsFor(fills, car.id);
          const last = s.last;
          const active = draft.carId === car.id;
          return (
            <li key={car.id}>
              <div
                className={`rounded-lg border p-3 ${
                  active ? "border-primary bg-raised" : "border-border bg-surface"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <button type="button" onClick={() => selectCar(car.id)} className="min-w-0 flex-1 text-left">
                    <p className="font-display text-xl">{car.name}</p>
                    <p className="text-xs text-muted">
                      {FUEL_SHORT[car.fuel]}
                      {car.tankLitres ? ` · ${car.tankLitres} L` : ""}
                      {car.plate ? ` · ${car.plate}` : ""}
                      {active ? " · logging" : ""}
                    </p>
                  </button>
                  {cars.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeCar(car.id)}
                      className="inline-flex size-11 items-center justify-center rounded-md text-muted"
                      aria-label={`Remove ${car.name}`}
                    >
                      <Trash2 className="size-4" />
                    </button>
                  )}
                </div>
                <div className="mt-3 grid grid-cols-4 gap-2 text-center">
                  <Stat label="avg p/l" value={s.avgPpl ? formatPpl(s.avgPpl) : "—"} />
                  <Stat label="mpg" value={s.avgMpg ? s.avgMpg.toFixed(1) : "—"} />
                  <Stat label="p / mi" value={s.pencePerMile ? s.pencePerMile.toFixed(1) : "—"} />
                  <Stat label="fills" value={s.count ? String(s.count) : "—"} />
                </div>
                {s.spend ? (
                  <p className="mt-2 text-xs text-muted">
                    {formatGbp(s.spend)} spent
                    {s.miles ? ` · ${s.miles.toLocaleString()} mi` : ""}
                    {last ? ` · last ${last.odometer.toLocaleString()} mi` : ""}
                    {last?.stationName ? ` · ${last.stationName}` : ""}
                  </p>
                ) : last ? (
                  <p className="mt-2 text-xs text-muted">
                    {last.odometer.toLocaleString()} mi
                    {last.stationName ? ` · ${last.stationName}` : ""}
                  </p>
                ) : null}
                <div className="mt-3">
                  <TankField
                    value={car.tankLitres}
                    onChange={(litres) => updateCar(car.id, { tankLitres: litres })}
                  />
                </div>
                <input
                  value={car.plate ?? ""}
                  onChange={(e) => updateCar(car.id, { plate: e.target.value.toUpperCase() || undefined })}
                  placeholder="Number plate (optional)"
                  autoCapitalize="characters"
                  className="mt-2 h-11 w-full rounded-md border border-border bg-bg px-3 text-base uppercase tracking-wide text-fg outline-none placeholder:text-muted placeholder:normal-case placeholder:tracking-normal focus:border-primary"
                />
                <button
                  type="button"
                  onClick={() => {
                    selectCar(car.id);
                    setTab("log");
                  }}
                  className="mt-3 h-11 w-full rounded-md border border-border text-sm font-medium"
                >
                  Log fill
                </button>
              </div>
            </li>
          );
        })}
      </ul>

      {adding ? (
      <form
        className="mt-5 space-y-3 rounded-lg border border-border bg-surface p-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) return;
          addCar(name, fuel, tank, plate);
          setName("");
          setPlate("");
          setAdding(false);
        }}
      >
        <p className="text-sm font-medium">Add a car</p>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Fiesta"
          className="h-12 w-full rounded-md border border-border bg-raised px-3 text-base text-fg outline-none focus:border-primary"
        />
        <input
          value={plate}
          onChange={(e) => setPlate(e.target.value.toUpperCase())}
          placeholder="Number plate (optional)"
          autoCapitalize="characters"
          className="h-12 w-full rounded-md border border-border bg-raised px-3 text-base uppercase tracking-wide text-fg outline-none placeholder:text-muted placeholder:normal-case placeholder:tracking-normal focus:border-primary"
        />
        <Segmented label="Usual fuel" value={fuel} options={FUEL_OPTIONS} onChange={setFuel} />
        <TankField value={tank} onChange={setTank} />
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setAdding(false)}
            className="h-12 rounded-md border border-border font-medium"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="inline-flex h-12 items-center justify-center gap-2 rounded-md bg-primary font-semibold text-primary-fg"
          >
            <Plus className="size-4" /> Save car
          </button>
        </div>
      </form>
      ) : (
        <button
          type="button"
          onClick={() => setAdding(true)}
          className="mt-5 inline-flex h-12 w-full items-center justify-center gap-2 rounded-md border border-border font-medium"
        >
          <Plus className="size-4" /> Add car
        </button>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md bg-bg px-2 py-2">
      <p className="text-xs uppercase tracking-wide text-muted">{label}</p>
      <p className="font-display text-lg tabular-nums">{value}</p>
    </div>
  );
}

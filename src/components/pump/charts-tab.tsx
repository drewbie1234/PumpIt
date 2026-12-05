import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { usePump } from "@/lib/pump/store";
import { formatGbp, formatMpg, formatPpl } from "@/lib/utils";
import { Segmented } from "./segmented";

export function ChartsTab() {
  const { cars, fills, statsCarId, setStatsCar, deleteFill, setTab, startEdit } = usePump();
  const carId = cars.some((c) => c.id === statsCarId) ? statsCarId : cars[0]?.id;
  const mine = fills.filter((f) => f.carId === carId).slice().reverse();
  const newestFirst = fills.filter((f) => f.carId === carId);

  const pplData = mine.map((f) => ({
    t: new Date(f.date).toLocaleDateString("en-GB", { day: "numeric", month: "short" }),
    ppl: Number(f.ppl.toFixed(1)),
  }));
  const mpgData = mine
    .filter((f) => f.mpg)
    .map((f) => ({
      t: new Date(f.date).toLocaleDateString("en-GB", { day: "numeric", month: "short" }),
      mpg: Number((f.mpg ?? 0).toFixed(1)),
    }));

  const spend = mine.reduce((a, f) => a + f.pounds, 0);
  const avgPpl = mine.length ? mine.reduce((a, f) => a + f.ppl, 0) / mine.length : 0;
  const mpgs = mine.map((f) => f.mpg).filter((n): n is number => !!n);
  const avgMpg = mpgs.length ? mpgs.reduce((a, n) => a + n, 0) / mpgs.length : 0;
  const miles = mine.reduce((a, f) => a + (f.miles ?? 0), 0);
  const pencePerMile = miles ? (spend / miles) * 100 : 0;
  const last = newestFirst[0];
  const vsAvg = last && avgPpl ? last.ppl - avgPpl : 0;

  const carOptions = cars.map((c) => ({ value: c.id, label: c.name }));

  return (
    <div className="pump-scroll min-h-0 flex-1 px-3 py-3">
      <h2 className="font-display text-2xl">Your fuel</h2>
      {cars.length > 1 && (
        <div className="mt-3">
          <Segmented label="Car" value={carId ?? ""} options={carOptions} onChange={setStatsCar} />
        </div>
      )}

      {mine.length === 0 ? (
        <div className="mt-6 rounded-lg bg-surface px-4 py-8 text-center">
          <p className="text-sm text-muted">No fills on this car yet.</p>
          <button
            type="button"
            onClick={() => setTab("log")}
            className="mt-4 h-11 rounded-md bg-primary px-5 text-sm font-semibold text-primary-fg"
          >
            Log first fill
          </button>
        </div>
      ) : (
        <>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <Tile label="Average" value={avgPpl ? formatPpl(avgPpl) : "—"} accent />
            <Tile label="mpg" value={avgMpg ? avgMpg.toFixed(1) : "—"} />
            <Tile label="Spend" value={spend ? formatGbp(spend) : "—"} />
            <Tile label="p / mile" value={pencePerMile ? `${pencePerMile.toFixed(1)}p` : "—"} />
          </div>

          {last && (
            <p className="mt-3 text-sm text-muted">
              Last fill {formatPpl(last.ppl)}
              {vsAvg
                ? vsAvg < 0
                  ? ` · ${Math.abs(vsAvg).toFixed(1)}p below your average`
                  : ` · ${vsAvg.toFixed(1)}p above your average`
                : ""}
            </p>
          )}

          <section className="mt-5">
            <details open>
              <summary className="mb-2 cursor-pointer text-sm font-medium text-muted">p / litre</summary>
              <div className="h-44 rounded-lg border border-border bg-surface p-2">
                {pplData.length > 1 ? (
                  <Chart data={pplData} dataKey="ppl" color="var(--pump-primary)" />
                ) : (
                  <Empty hint="Log one more fill for the line." />
                )}
              </div>
            </details>
          </section>

          <section className="mt-5">
            <details open>
              <summary className="mb-2 cursor-pointer text-sm font-medium text-muted">mpg (UK)</summary>
              <div className="h-44 rounded-lg border border-border bg-surface p-2">
                {mpgData.length > 1 ? (
                  <Chart data={mpgData} dataKey="mpg" color="var(--pump-cheap)" />
                ) : (
                  <Empty hint="Needs two fills with rising mileage." />
                )}
              </div>
            </details>
          </section>

          <section className="mt-5 pb-8">
            <h3 className="mb-2 text-sm font-medium text-muted">History</h3>
            <ul className="space-y-2">
              {newestFirst.map((f) => (
                <li
                  key={f.id}
                  className="flex items-center justify-between gap-2 rounded-md bg-surface px-3 py-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm">
                      {formatPpl(f.ppl)}
                      {f.mpg ? ` · ${formatMpg(f.mpg)}` : ""}
                    </p>
                    <p className="truncate text-xs text-muted">
                      {new Date(f.date).toLocaleDateString("en-GB")}
                      {f.stationName ? ` · ${f.stationName}` : ""} · {f.litres} L · {formatGbp(f.pounds)}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-3">
                    <button type="button" onClick={() => startEdit(f.id)} className="text-xs text-primary">
                      Edit
                    </button>
                    <button type="button" onClick={() => deleteFill(f.id)} className="text-xs text-muted">
                      Delete
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}

function Tile({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="rounded-lg bg-surface p-3">
      <p className="text-xs uppercase tracking-wide text-muted">{label}</p>
      <p className={`font-display text-2xl tabular-nums ${accent ? "text-primary" : ""}`}>{value}</p>
    </div>
  );
}

function Empty({ hint }: { hint?: string }) {
  return (
    <div className="flex h-full items-center justify-center px-4 text-center text-sm text-muted">
      {hint ?? "Log a couple of fills to see the line."}
    </div>
  );
}

function Chart({
  data,
  dataKey,
  color,
}: {
  data: Array<Record<string, string | number>>;
  dataKey: string;
  color: string;
}) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid stroke="var(--pump-border)" strokeDasharray="3 3" />
        <XAxis dataKey="t" stroke="var(--pump-muted)" fontSize={11} tickLine={false} />
        <YAxis stroke="var(--pump-muted)" fontSize={11} tickLine={false} width={36} />
        <Tooltip
          contentStyle={{
            background: "var(--pump-surface)",
            border: "1px solid var(--pump-border)",
            borderRadius: 8,
            color: "var(--pump-fg)",
          }}
        />
        <Line type="monotone" dataKey={dataKey} stroke={color} strokeWidth={2} dot={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}

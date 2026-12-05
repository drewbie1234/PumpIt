import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Moon, Sun, X } from "lucide-react";
import { usePump } from "@/lib/pump/store";
import { FUEL_OPTIONS } from "@/lib/pump/types";
import { PrivacyPolicy } from "./privacy-policy";
import { Segmented } from "./segmented";

type Props = {
  open: boolean;
  onClose: () => void;
};

export function SettingsSheet({ open, onClose }: Props) {
  const theme = usePump((s) => s.theme);
  const setTheme = usePump((s) => s.setTheme);
  const darkMap = usePump((s) => s.darkMap);
  const setDarkMap = usePump((s) => s.setDarkMap);
  const mapFuel = usePump((s) => s.mapFuel);
  const setMapFuel = usePump((s) => s.setMapFuel);
  const cars = usePump((s) => s.cars);
  const draftCarId = usePump((s) => s.draft.carId);
  const selectCar = usePump((s) => s.selectCar);
  const [privacy, setPrivacy] = useState(false);

  if (!open) return null;

  const carOptions = cars.map((c) => ({ value: c.id, label: c.name }));

  return (
    <div className="absolute inset-0 z-40 flex flex-col justify-end bg-bg/70">
      <button
        type="button"
        className="min-h-0 flex-1"
        aria-label="Close settings"
        onClick={() => {
          setPrivacy(false);
          onClose();
        }}
      />
      <div className="pump-scroll max-h-[80%] rounded-t-lg border-t border-border bg-surface px-3 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-2xl">{privacy ? "Privacy" : "Settings"}</h2>
          <button
            type="button"
            onClick={() => (privacy ? setPrivacy(false) : onClose())}
            className="inline-flex size-11 items-center justify-center rounded-md text-muted"
            aria-label={privacy ? "Back" : "Close settings"}
          >
            <X className="size-4" />
          </button>
        </div>

        {privacy ? (
          <div className="pb-2">
            <PrivacyPolicy />
            <Link
              to="/privacy"
              className="mt-4 inline-block text-xs text-primary underline"
              onClick={onClose}
            >
              Open full page
            </Link>
          </div>
        ) : (
          <>
        <p className="mb-1.5 text-xs font-medium tracking-wide text-muted">Look</p>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setTheme("light")}
            className={`flex h-12 items-center justify-center gap-2 rounded-md border text-sm font-medium ${
              theme === "light" ? "border-primary bg-raised" : "border-border"
            }`}
          >
            <Sun className="size-4" /> Light
          </button>
          <button
            type="button"
            onClick={() => setTheme("dark")}
            className={`flex h-12 items-center justify-center gap-2 rounded-md border text-sm font-medium ${
              theme === "dark" ? "border-primary bg-raised" : "border-border"
            }`}
          >
            <Moon className="size-4" /> Dark
          </button>
        </div>
        <button
          type="button"
          onClick={() => setDarkMap(!darkMap)}
          className={`mt-2 flex h-12 w-full items-center justify-center rounded-md border text-sm font-medium ${
            darkMap ? "border-primary bg-raised" : "border-border"
          }`}
        >
          {darkMap ? "Dark map on" : "Dark map off"}
        </button>
        <p className="mt-1.5 text-xs text-muted">Streets stay light unless you turn this on.</p>

        {cars.length > 1 && (
          <div className="mt-4">
            <Segmented label="Active car" value={draftCarId} options={carOptions} onChange={selectCar} />
          </div>
        )}

        <div className="mt-4">
          <Segmented label="Usual fuel" value={mapFuel} options={FUEL_OPTIONS} onChange={setMapFuel} />
        </div>

        <p className="mt-4 text-xs text-muted">Economy is UK mpg. Fills stay on this phone.</p>
        <button
          type="button"
          onClick={() => setPrivacy(true)}
          className="mt-3 h-11 w-full rounded-md border border-border text-sm font-medium"
        >
          Privacy policy
        </button>
          </>
        )}
      </div>
    </div>
  );
}

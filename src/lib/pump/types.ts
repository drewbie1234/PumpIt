export type FuelType = "E10" | "E5" | "B7_STANDARD" | "B7_PREMIUM";

export const FUEL_LABEL: Record<FuelType, string> = {
  E10: "Petrol E10",
  E5: "Super E5",
  B7_STANDARD: "Diesel",
  B7_PREMIUM: "Premium diesel",
};

export const FUEL_SHORT: Record<FuelType, string> = {
  E10: "Petrol",
  E5: "Super",
  B7_STANDARD: "Diesel",
  B7_PREMIUM: "Prem",
};

export const FUEL_OPTIONS: { value: FuelType; label: string }[] = [
  { value: "E10", label: "Petrol" },
  { value: "B7_STANDARD", label: "Diesel" },
  { value: "E5", label: "Super" },
  { value: "B7_PREMIUM", label: "Prem" },
];

export type Car = {
  id: string;
  name: string;
  fuel: FuelType;
  tankLitres?: number;
  plate?: string;
};

export type Fill = {
  id: string;
  carId: string;
  date: string;
  litres: number;
  pounds: number;
  odometer: number;
  ppl: number;
  mpg?: number;
  miles?: number;
  stationName?: string;
  fuel: FuelType;
  notes?: string;
};

export type SavedFill = {
  ppl: number;
  mpg?: number;
  miles?: number;
  pounds: number;
};

export type Station = {
  id: string;
  name: string;
  brand: string;
  address: string;
  postcode: string;
  lat: number;
  lon: number;
  distance: number;
  prices: Partial<Record<FuelType, number>>;
  updated?: string;
};

export type TabId = "map" | "log" | "cars" | "charts";

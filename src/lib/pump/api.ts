import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { fetchDriveTimes, fetchGeocode, fetchStations, fetchUkAverages } from "./client";

const searchSchema = z.object({
  lat: z.number(),
  lon: z.number(),
  radius: z.number().min(1).max(30),
  fuel: z.string(),
});

export const searchStations = createServerFn({ method: "POST" })
  .validator((input: unknown) => searchSchema.parse(input))
  .handler(async ({ data }) => fetchStations(data.lat, data.lon, data.radius, data.fuel));

export const geocodeUk = createServerFn({ method: "POST" })
  .validator((input: unknown) => z.object({ q: z.string().min(2).max(80) }).parse(input))
  .handler(async ({ data }) => fetchGeocode(data.q));

export const driveTimes = createServerFn({ method: "POST" })
  .validator((input: unknown) =>
    z
      .object({
        lat: z.number(),
        lon: z.number(),
        points: z
          .array(
            z.object({
              id: z.string(),
              lat: z.number(),
              lon: z.number(),
            }),
          )
          .max(100),
      })
      .parse(input),
  )
  .handler(async ({ data }) => fetchDriveTimes(data.lat, data.lon, data.points));

export const ukAverages = createServerFn({ method: "GET" }).handler(async () => fetchUkAverages());

/**
 * Centralized unit conversions.
 *
 * The engine stores and computes in SI. Conversions are provided for the UI
 * boundary and for explicitly-labelled display values only. Never store a
 * display unit in a vehicle or result.
 */

import {
  KMH_PER_MPS,
  MPH_MPS,
  RAD_S_TO_RPM,
  RPM_TO_RAD_S,
  SECONDS_PER_HOUR,
} from "./constants";

/* ------------------------------------------------------------------ */
/* Speed                                                               */
/* ------------------------------------------------------------------ */

export function kmhToMps(kmh: number): number {
  return kmh / KMH_PER_MPS;
}

export function mpsToKmh(mps: number): number {
  return mps * KMH_PER_MPS;
}

export function mphToMps(mph: number): number {
  return mph * MPH_MPS;
}

export function mpsToMph(mps: number): number {
  return mps / MPH_MPS;
}

export function mphToKph(mph: number): number {
  return mpsToKmh(mphToMps(mph));
}

export function kphToMph(kph: number): number {
  return mpsToMph(kmhToMps(kph));
}

/* ------------------------------------------------------------------ */
/* Engine speed                                                        */
/* ------------------------------------------------------------------ */

export function rpmToRadS(rpm: number): number {
  return rpm * RPM_TO_RAD_S;
}

export function radSToRpm(radS: number): number {
  return radS * RAD_S_TO_RPM;
}

/* ------------------------------------------------------------------ */
/* Power                                                               */
/* ------------------------------------------------------------------ */

export function kwToW(kw: number): number {
  return kw * 1000;
}

export function wToKw(w: number): number {
  return w / 1000;
}

/** Mechanical horsepower (745.699872 W). */
export function hpToW(hp: number): number {
  return hp * 745.699872;
}

export function wToHp(w: number): number {
  return w / 745.699872;
}

/** Metric horsepower / PS (735.49875 W). */
export function psToW(ps: number): number {
  return ps * 735.49875;
}

export function wToPs(w: number): number {
  return w / 735.49875;
}

export function kwToHp(kw: number): number {
  return wToHp(kwToW(kw));
}

export function hpToKw(hp: number): number {
  return wToKw(hpToW(hp));
}

export function kwToPs(kw: number): number {
  return wToPs(kwToW(kw));
}

export function psToKw(ps: number): number {
  return wToKw(psToW(ps));
}

/* ------------------------------------------------------------------ */
/* Torque                                                              */
/* ------------------------------------------------------------------ */

export function nmToLbfFt(nm: number): number {
  return nm * 0.7375621493;
}

export function lbfFtToNm(lbfFt: number): number {
  return lbfFt / 0.7375621493;
}

export function nmToKgfM(nm: number): number {
  return nm / 9.80665;
}

export function kgfMToNm(kgfM: number): number {
  return kgfM * 9.80665;
}

/* ------------------------------------------------------------------ */
/* Mass                                                                */
/* ------------------------------------------------------------------ */

export function kgToTonne(kg: number): number {
  return kg / 1000;
}

export function tonneToKg(tonne: number): number {
  return tonne * 1000;
}

export function kgToLb(kg: number): number {
  return kg * 2.2046226218;
}

export function lbToKg(lb: number): number {
  return lb / 2.2046226218;
}

/* ------------------------------------------------------------------ */
/* Distance and area                                                   */
/* ------------------------------------------------------------------ */

export function mToKm(m: number): number {
  return m / 1000;
}

export function kmToM(km: number): number {
  return km * 1000;
}

export function mToFt(m: number): number {
  return m * 3.280839895;
}

export function ftToM(ft: number): number {
  return ft / 3.280839895;
}

export function mToMiles(m: number): number {
  return m / 1609.344;
}

export function milesToM(miles: number): number {
  return miles * 1609.344;
}

export function m2ToFt2(m2: number): number {
  return m2 * 10.7639104167;
}

export function ft2ToM2(ft2: number): number {
  return ft2 / 10.7639104167;
}

/* ------------------------------------------------------------------ */
/* Volume                                                              */
/* ------------------------------------------------------------------ */

export function litresToUsGal(litres: number): number {
  return litres * 0.2641720524;
}

export function usGalToLitres(usGal: number): number {
  return usGal / 0.2641720524;
}

export function litresToUkGal(litres: number): number {
  return litres * 0.2199692483;
}

export function ukGalToLitres(ukGal: number): number {
  return ukGal / 0.2199692483;
}

/* ------------------------------------------------------------------ */
/* Fuel economy                                                        */
/* ------------------------------------------------------------------ */

/** L/100 km → US MPG (235.214583 / L/100 km). */
export function lPer100KmToUsMpg(lPer100Km: number): number {
  return 235.214583 / lPer100Km;
}

export function usMpgToLPer100Km(usMpg: number): number {
  return 235.214583 / usMpg;
}

/** L/100 km → UK MPG (282.480936 / L/100 km). */
export function lPer100KmToUkMpg(lPer100Km: number): number {
  return 282.480936 / lPer100Km;
}

export function ukMpgToLPer100Km(ukMpg: number): number {
  return 282.480936 / ukMpg;
}

export function lPer100KmToKmPerL(lPer100Km: number): number {
  return 100 / lPer100Km;
}

export function kmPerLToLPer100Km(kmPerL: number): number {
  return 100 / kmPerL;
}

/** Fuel volume rate (L/h) to economy (L/100 km) at a given speed. */
export function litresPerHourToLPer100Km(litresPerHour: number, speedKph: number): number {
  return (100 * litresPerHour) / speedKph;
}

/** Fuel volume rate (L/h) and distance (km) to fuel used (L). */
export function fuelUsedLitres(volumeRateLph: number, durationH: number): number {
  return volumeRateLph * durationH;
}

/** Duration (h) for a distance (km) at a speed (km/h). */
export function durationHours(distanceKm: number, speedKph: number): number {
  return distanceKm / speedKph;
}

/** L/h when a mass flow in g/s and a density in kg/L are known. */
export function massFlowGpsToVolumeLph(massFlowGps: number, densityKgPerL: number): number {
  // (g/s × 3600 s/h) / (1000 g/kg × kg/L) = g/s × 3.6 / (kg/L)
  return (massFlowGps * SECONDS_PER_HOUR) / (1000 * densityKgPerL);
}

/* ------------------------------------------------------------------ */
/* Angles and grade                                                    */
/* ------------------------------------------------------------------ */

export function degToRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function radToDeg(rad: number): number {
  return (rad * 180) / Math.PI;
}

/** Grade percentage to road angle. Uphill positive. */
export function gradePctToRad(gradePct: number): number {
  return Math.atan(gradePct / 100);
}

/** Road angle to grade percentage. Uphill positive. */
export function radToGradePct(rad: number): number {
  return 100 * Math.tan(rad);
}

export function gradePctToDeg(gradePct: number): number {
  return radToDeg(gradePctToRad(gradePct));
}

export function degToGradePct(deg: number): number {
  return radToGradePct(degToRad(deg));
}

/* ------------------------------------------------------------------ */
/* Temperature                                                         */
/* ------------------------------------------------------------------ */

export function celsiusToKelvin(celsius: number): number {
  return celsius + 273.15;
}

export function kelvinToCelsius(kelvin: number): number {
  return kelvin - 273.15;
}

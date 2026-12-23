/** Outside diameter in metres from a tyre size such as 235/45R18. */
export const tyreDiameter = (width, aspect, rim) => (rim * 25.4 + (2 * width * aspect) / 100) / 1000;

/** Motor speed and wheel figures for a single-ratio drive. */
export function gearing({ speedKmh, width, aspect, rim, ratio, torqueNm, efficiency }) {
  const diameter = tyreDiameter(width, aspect, rim);
  const wheelRpm = (speedKmh / 3.6 / (Math.PI * diameter)) * 60;
  const wheelTorque = torqueNm * ratio * (efficiency / 100);
  return { motorRpm: wheelRpm * ratio, wheelRpm, wheelTorque, tractiveForce: wheelTorque / (diameter / 2) };
}

/** Estimated charging time. `averagePercent` accounts for power falling as the battery fills. */
export function charging({ capacityKwh, fromPercent, toPercent, chargerKw, vehicleKw, averagePercent }) {
  if (!(toPercent > fromPercent)) return null;
  const energyKwh = (capacityKwh * (toPercent - fromPercent)) / 100;
  const averageKw = Math.min(chargerKw, vehicleKw) * (averagePercent / 100);
  if (!(energyKwh > 0 && averageKw > 0)) return null;
  return { energyKwh, averageKw, minutes: (energyKwh / averageKw) * 60 };
}

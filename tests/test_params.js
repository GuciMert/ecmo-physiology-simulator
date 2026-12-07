'use strict';
// Every registry entry must be complete and self-consistent.
const P = require('../src/params.js');
const REQUIRED = ['massKg', 'bloodVolumeMlPerKg', 'cardiacOutputMlPerKgMin', 'vo2MlPerKgMin',
  'metabolicKcalPerKgDay', 'bodyCpJPerKgK', 'patientUA_WPerK', 'warmerOn', 'warmerMaxW', 'warmerSetC', 'warmerBandK',
  'lungFraction', 'hctPatient', 'mchcGPerDl', 'roomC', 'gasInC', 'gasToBloodRatio', 'pumpFlowMlPerKgMin',
  'tubingIdInch', 'tubingLengthM', 'tubingWallM', 'oxygenatorPrimeMl', 'oxygenatorAreaM2', 'pumpHeadPrimeMl',
  'pumpHeadAreaM2', 'heatExchangerPrimeMl', 'otherPrimeMl', 'hExtWPerM2K', 'heOn', 'heEffectiveness', 'bathC',
  'primeC', 'primeHct', 'ratedFlowLPerMin', 'outletSat', 'outletPo2MmHg', 'oxygenatorDropMmHgPerLPerMin',
  'satTarget', 'recircFraction', 'recircQrefMlPerKgMin', 'cannulaFlowAt100MmHgLPerMin', 'cannulaMaxFlowLPerMin',
  'returnFlowAt100MmHgLPerMin', 'suctionLimitMmHg', 'outletLimitMmHg', 'rapMmHg', 'bloodRhoKgPerM3',
  'bloodCpJPerKgK', 'gasRhoKgPerM3', 'gasCpJPerKgK', 'latentHeatJPerKg', 'pvcKWPerMK',
  'adultTubingIdInch', 'adultTubingWallM', 'adultTubingLengthM', 'adultOxygenatorAreaM2',
  'adultPumpHeadAreaM2', 'adultRoomC', 'adultUAFitFactor'];
const STATUS = ['measured', 'guideline', 'estimate'];
let failed = 0, checked = 0;
function fail(msg) { failed++; console.log('FAIL ' + msg); }
for (const k of REQUIRED) { checked++; if (!(k in P)) fail('missing key ' + k); }
for (const [k, e] of Object.entries(P)) {
  checked++;
  for (const f of ['value', 'min', 'max']) if (!Number.isFinite(e[f])) fail(k + '.' + f + ' not finite');
  if (!(e.min <= e.value && e.value <= e.max)) fail(k + ' value outside [min,max]');
  for (const f of ['unit', 'source']) if (typeof e[f] !== 'string' || !e[f]) fail(k + '.' + f + ' empty');
  if (!STATUS.includes(e.status)) fail(k + '.status invalid: ' + e.status);
  if (e.status === 'estimate' && !(typeof e.note === 'string' && e.note)) fail(k + ' estimate without note');
}
console.log('params: ' + checked + ' checked, ' + failed + ' failed');
process.exit(failed ? 1 : 0);

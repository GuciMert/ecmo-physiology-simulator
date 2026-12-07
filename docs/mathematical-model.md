# Mathematical model

Every equation the engine solves, with its symbols, units, the function in `model.js` that implements it and the registry keys it reads. Registry values are converted to SI once, in `read(p)`; the functions below work in SI except where a unit is stated.

## Symbols

| Symbol | Meaning | Unit | Registry key(s) |
|---|---|---|---|
| m | neonate mass | kg | `massKg` |
| C_p | patient thermal capacity = m · c_body | J/K | `bodyCpJPerKgK` |
| C_c | circuit thermal capacity = V_prime · ρ_b · c_b | J/K | prime volume keys, `bloodRhoKgPerM3`, `bloodCpJPerKgK` |
| Q | pump flow | m³/s | `pumpFlowMlPerKgMin` × m |
| ṁ | blood mass flow = Q · ρ_b | kg/s | |
| c | blood specific heat c_b | J/(kg K) | `bloodCpJPerKgK` |
| G | sweep gas flow = Q · ratio | m³/s | `gasToBloodRatio` |
| M | metabolic heat | W | `metabolicKcalPerKgDay` × m × 4184/86400 |
| UA_p | patient loss coefficient to the room | W/K | `patientUA_WPerK` |
| UA_c | circuit loss coefficient to the room | W/K | geometry keys, `hExtWPerM2K`, `pvcKWPerMK` |
| W_w | radiant warmer power | W | `warmerOn`, `warmerMaxW`, `warmerSetC`, `warmerBandK` |
| ε | heat-exchanger effectiveness | – | `heEffectiveness` |
| T_p, T_c | patient and circuit temperatures | °C | state |
| T_room, T_gas, T_bath | room, gas inlet, water bath | °C | `roomC`, `gasInC`, `bathC` |
| ρ_g, c_g | sweep gas density and specific heat | kg/m³, J/(kg K) | `gasRhoKgPerM3`, `gasCpJPerKgK` |
| ρ_sat(T) | saturated water-vapour density | kg/m³ | – |
| L | latent heat of vaporisation | J/kg | `latentHeatJPerKg` |
| CO | cardiac output (venous return) | L/min | `cardiacOutputMlPerKgMin` × m |
| VO₂ | oxygen consumption | mL/min | `vo2MlPerKgMin` × m |
| R | recirculation fraction | – | `recircFraction`, `recircQrefMlPerKgMin` |
| f | native-lung fraction | – | `lungFraction` |
| Hb | haemoglobin | g/dL | haematocrit × `mchcGPerDl` |

## 1. Heat (`thermalRates`, `thermalStep`, `thermalRun`, `thermalSteady`)

Two well-mixed nodes coupled by the blood flow:

    C_p dT_p/dt = M − UA_p (T_p − T_room) + W_w + ṁ c (T_c − T_p)
    C_c dT_c/dt = ṁ c (T_p − T_c) − UA_c (T_c − T_room) − W_gas(T_c) + W_he(T_c)

Warmer, a proportional controller with a cap (`warmerOn`):

    W_w = min(W_max, max(0, W_max · (T_set − T_p) / ΔT_band))     [full power ΔT_band below the set point; a proportional controller settles below T_set by (power needed)/(W_max/ΔT_band)]

Sweep gas, dry at T_gas in, saturated at T_c out (`gasHeatLossW`, `satVapourDensity`):

    W_gas = G [ρ_g c_g (T_c − T_gas) + ρ_sat(T_c) L]
    ρ_sat(T) = p_sat(T) · 0.018015 / (8.314 (T + 273.15)),   p_sat(T) = 610.94 exp(17.625 T / (T + 243.04))   [Magnus, Pa]

Heat exchanger (`heOn`), effectiveness model on the circuit node:

    W_he = ε ṁ c (T_bath − T_c)

Circuit loss coefficient (`circuitUA`): tubing as an outer film in series with the PVC wall, housings as film only,

    UA_tube = 1 / [ 1/(h A_o) + t_wall/(k A_m) ],   A_o = π (ID + 2 t) L_tube,   A_m = π (ID + t) L_tube
    UA_c = UA_tube + h (A_oxygenator + A_pump)

with h = `hExtWPerM2K`, k = `pvcKWPerMK`. For the adult (Mojoli) circuit the same formula uses the `adult*` keys, multiplied by `adultUAFitFactor` (1 unless a calibrated variant is declared).

Integration: classical fourth-order Runge–Kutta with a fixed step (`thermalStep`; the page uses 5 s, the experiments 1 s; the circuit node's time constant C_c/(UA_c + ṁc) is about 39 s at default, so steps above about 110 s are unstable). Steady state (`thermalSteady`): Newton's method on the two rates with a numeric Jacobian and backtracking; if the residual does not fall below 10⁻¹⁰ K/s (the warmer controller has kinks at T_set − 1 and T_set), the transient is integrated for 48 h instead.

Mojoli sweep (`mojoliSweep`): circuit only, held at T_set; the exchanger power is W_he = UA_adult (T_set − T_room,adult) + W_gas(T_set) for each of the 36 conditions.

## 2. Oxygen (`o2Content`, `oxygen`, `oxygenClosedForm`)

Oxygen content, mL O₂ per dL blood:

    C(S, PO₂) = 1.34 · Hb · S + 0.003 · PO₂

Recirculation, scaled with flow per kilogram about the CFD reference q_ref (`recircQrefMlPerKgMin`), so that the same mL/kg/min gives the same R at any weight:

    R = min(0.95, R_preset · q / q_ref),   q = Q / m

Effective flow and right-atrial share a:

    Q_eff = min(Q (1 − R), CO),   a = Q_eff / CO

Oxygenator inlet and outlet; the outlet is fully saturated at `outletPo2MmHg` unless the ELSO rated-flow cap binds:

    C_in = R C_out + (1 − R) C_v
    transfer = min( Q (C_out,full − C_in), Q_rated · ΔC_rated ),   ΔC_rated = C(0.95, 100) − C(0.75, 40) at Hb 12
    C_out = C_in + transfer / Q

When the cap binds, C_in and C_out are solved together from the first and third lines (C_in = C_v + R · transfer / (Q (1 − R))), so the recirculated blood carries the real outlet content. In the steady state the cap can only bind when the membrane cannot meet the demand, so a `rated` result is also a `deficit`.

Pulmonary artery, native lung, arterial blood and the Fick balance of the patient:

    C_pa = a C_out + (1 − a) C_v
    C_a  = (1 − f) C_pa + f C(0.98, 100)
    C_v  = C_a − VO₂ / (10 · CO)

The last three lines are solved for C_v by bisection on [0, max(C_out,full, C_sat)] to 10⁻⁹ mL/dL; if the balance has no non-negative root the result is flagged `deficit` and C_v = 0. In the uncapped case the system is linear and `oxygenClosedForm` gives

    C_v = [ (1 − f) a C_out,full + f C_sat − VO₂/(10 CO) ] / [ 1 − (1 − f)(1 − a) ].

Saturations are recovered from contents by subtracting the dissolved part at the stream's PO₂ (40 mmHg venous, `outletPo2MmHg` post-oxygenator, 100 mmHg arterial) and dividing by 1.34 Hb. The identity R = (S_pre − S_v)/(S_post − S_v) then holds exactly whenever no saturation is clipped at 0 or 1, and is one of the self-tests.

## 3. Prime (`mixHct`, `prime`)

Conservation of red-cell mass at connection:

    Hct_after = (Hct_patient V_blood + Hct_prime V_prime) / (V_blood + V_prime),   V_blood = m · `bloodVolumeMlPerKg`
    V_prime = π (ID/2)² L_tube + V_oxygenator + V_pump + V_heat-exchanger + V_other
    Hb = Hct_after · MCHC

## 4. Circuit pressures (`tubingResistance`, `circuitPressures`, `flowForTarget`)

Tubing resistance per metre from the ELSO table (flow at 100 mmHg through 1 m: 3/16″ 1.2, ¼″ 2.5, 3/8″ 5, ½″ 10 L/min), interpolated in log–log between the tabulated sizes. Cannula lumens are linear with their flow at 100 mmHg:

    p_drain  = RAP − [100 Q / Q_drain,100 + r_tube (L/2) Q]
    p_return = 100 Q / Q_return,100 + r_tube (L/2) Q + r_oxygenator Q

Flags: `overSuction` when p_drain < −300 mmHg, `overOutlet` when p_return > 400 mmHg (ELSO II.C), `overCannulaRange` when Q exceeds the measured 13 Fr range (`cannulaMaxFlowLPerMin`). `flowForTarget` scans Q upward in 10 mL/min steps and reports the first flow that meets the saturation target; otherwise the last usable flow and the limit met, where a saturation that falls with further flow is reported as a recirculation limit at its peak.

## 5. Uncertainty (`uncertainty`)

Latin-hypercube sample of the registry keys tagged `uq` (twelve keys), uniform within their ranges, n = 400, seeded (mulberry32, seed 1); a key the user has set away from its default is held at that value rather than resampled, so the intervals belong to the circuit chosen. Outputs are the headline results (the cooling rate is the first-hour drop with the exchanger off, starting from the steady state with it on), reported as 5th, 50th and 95th percentiles with min and max.

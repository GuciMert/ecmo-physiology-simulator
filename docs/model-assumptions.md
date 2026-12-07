# Model assumptions

One line per assumption, with its consequence for the results.

## Heat

- **Two well-mixed nodes.** No temperature gradient along the tubing or through the oxygenator; no stratification in the patient. Consequence: the circuit temperature is one number, and the heat loss does not depend on blood flow (which is also what Mojoli et al. 2015 measured; in the model it is a consequence of the assumption, not a prediction).
- **Patient core and blood are one node** with the body's mass-weighted specific heat. Consequence: no shell–core difference; the patient responds as a single capacity of about 9 kJ/K.
- **Loss to the room through outer films.** Free convection plus radiation, one coefficient for tubing and housings, with the PVC wall in series for tubing. Consequence: the dominant thermal uncertainty; the coefficient is an estimate and is sampled.
- **Sweep gas enters dry at room temperature and leaves saturated at circuit temperature.** Consequence: the gas loss is proportional to gas flow and rises with temperature through the vapour pressure; at neonatal gas flows it is under 1 W, at adult flows up to 20 W.
- **Heat exchanger as a constant effectiveness** on the circuit node, from a neonatal oxygenator's measured performance factor. Consequence: its power is proportional to flow and to the bath–circuit difference; it cannot exceed what ε ṁ c (T_bath − T_c) allows with the bath below 40 °C.
- **Radiant warmer as a proportional controller** with a power cap and a proportional band of 0.2 K (an estimate). Consequence: the warmer masks the circuit's loss up to its cap, and at the default cap it runs flat out; a servo warmer in practice behaves similarly but its gain and cap differ.
- **Patient loss coefficient constant**; no evaporation, no posture or covering. Consequence: the patient's own loss is an estimate sampled over 0.6–2.0 W/K.
- **The run starts from the steady state with the heat exchanger on** (and from the prime temperature for the circuit when the prime is unwarmed). Consequence: scenarios show the response to a change, not a start-up.

## Oxygen

- **Steady state.** No oxygen stores, no transient after a flow change. Consequence: every saturation is the equilibrium for the current inputs.
- **Recirculation is a preset scaled in proportion to flow.** Consequence: the position of the saturation maximum against flow (E4) depends on this scaling, which is an assumption.
- **Effective flow cannot exceed the cardiac output**, and venous return equals the right ventricular output. Consequence: a pump flow above the cardiac output changes nothing further.
- **Oxygenator outlet fully saturated** at the set PO₂ unless the ELSO rated-flow cap binds. Consequence: the membrane is never the limit at neonatal flows with a pediatric oxygenator.
- **Dissolved oxygen** at fixed PO₂ per stream (40, 500, 100 mmHg). Consequence: a few tenths of a percent on saturations.
- **Native lung as a fraction of pulmonary flow leaving fully saturated.** Consequence: a one-parameter shunt model; no V/Q, no FiO₂ dependence.
- **Cardiac output, oxygen consumption and metabolic heat are inputs**, not responses. Consequence: no reflex, no fever, no shivering, no effect of hypothermia on consumption.

## Prime

- **Instantaneous complete mixing** of prime and blood at connection. Consequence: the haematocrit at connection is a single number; the hours of equilibration ELSO describes (II.F, IV.B.4) are not modelled.
- **Red cells only.** Plasma proteins, platelets and clotting factors dilute the same way but are not reported. Consequence: the model under-states what a crystalloid prime does.
- **Prime haematocrit as given** (0 or 0.35); no haemolysis, no storage lesion, no citrate or potassium effects. Consequence: the blood-prime costs are stated with sources, not computed.

## Pressures

- **Linear cannula and tubing resistances**, cannula from the flow at 100 mmHg, tubing from the ELSO table. Consequence: pressures above the tabulated flows are extrapolations; the measured cannula flow range is therefore a separate limit.
- **Right atrial pressure fixed** at the registry value. Consequence: drainage pressure does not respond to volume status.

## Outside the model

CO₂ clearance and acid–base, anticoagulation, haemolysis, drug kinetics, VA-ECMO, ECPR, cannulation, the ventilator, and any clinical decision.

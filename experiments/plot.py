#!/usr/bin/env python3
"""Draws one figure per experiment CSV in experiments/out/ (plain matplotlib, no other dependency).
Figure rules: one journal column (3.5 in) or page width, open frame, three type sizes,
takeaway titles, direct labels, no red-green pairs, 300 dpi."""
import csv, os
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'out')
BASE, MID, SMALL = 9, 8, 7
plt.rcParams.update({'font.size': BASE, 'axes.titlesize': BASE, 'axes.labelsize': BASE, 'legend.fontsize': MID,
                     'xtick.labelsize': SMALL, 'ytick.labelsize': SMALL, 'axes.spines.top': False, 'axes.spines.right': False,
                     'xtick.direction': 'out', 'ytick.direction': 'out', 'legend.frameon': False, 'axes.titlelocation': 'left',
                     'savefig.dpi': 300, 'savefig.bbox': 'tight', 'font.family': 'DejaVu Sans'})
DARK, LIGHT, ACCENT, WARM, GREY = '#15202a', '#8fb3cc', '#2f7bb0', '#b8471f', '#5f6b76'

def read(name):
    with open(os.path.join(OUT, name)) as f:
        return list(csv.DictReader(f))
def num(rows, k):
    return [float(r[k]) for r in rows]
def save(fig, name):
    fig.savefig(os.path.join(OUT, name)); plt.close(fig); print(name)

# E1 — equilibrium temperatures as lollipops
rows = read('e1_equilibrium.csv')
fig, ax = plt.subplots(figsize=(3.5, 2.4))
labels = {('1', '1'): 'exchanger + warmer', ('1', '0'): 'exchanger only', ('0', '1'): 'warmer only', ('0', '0'): 'neither'}
for i, r in enumerate(rows):
    tp = float(r['Tp_C']); ax.plot([i, i], [22, tp], color=GREY, lw=0.8); ax.plot(i, tp, 'o', color=DARK)
    ax.text(i + 0.12, tp, f'{tp:.1f}', ha='left', va='center', fontsize=MID)
ax.set_xticks(range(len(rows))); ax.set_xticklabels([labels[(r['heOn'], r['warmerOn'])] for r in rows], rotation=20, ha='right')
ax.set_ylim(22, 38.5); ax.axhline(37, color=WARM, lw=0.8, ls='--'); ax.text(len(rows) - 0.6, 37.1, '37 °C', color=WARM, fontsize=SMALL, ha='right')
ax.set_ylabel('steady patient temperature (°C)'); ax.set_title('Neither device alone holds 37 °C in the default room')
save(fig, 'e1_equilibrium.png')

# E2 — cooling on battery
rows = read('e2_battery.csv')
fig, ax = plt.subplots(figsize=(3.5, 2.4))
for w, color, lab in [('1', LIGHT, 'warmer still on'), ('0', DARK, 'warmer off too')]:
    rr = [r for r in rows if r['warmerOn'] == w]
    ax.plot(num(rr, 't_min'), num(rr, 'Tp_C'), color=color, lw=1.6)
    ax.text(num(rr, 't_min')[-1] + 1, num(rr, 'Tp_C')[-1], lab, color=color, fontsize=MID, va='center')
ax.set_xlabel('time after the water bath stops (min)'); ax.set_ylabel('patient temperature (°C)')
ax.set_xlim(0, 78); ax.margins(y=0.05)
ax.set_title('A power failure cools the neonate within the hour of battery time')
save(fig, 'e2_battery.png')

# E3 — sensitivity, two panels sharing y
rows = read('e3_sensitivity.csv')
fig, axs = plt.subplots(1, 2, figsize=(7.2, 2.4), sharey=True)
for ax, key, xl in [(axs[0], 'roomC', 'room temperature (°C)'), (axs[1], 'hExtWPerM2K', 'outer heat-transfer coefficient (W/m²K)')]:
    rr = [r for r in rows if r['input'] == key]
    ax.plot(num(rr, 'value'), num(rr, 'Tp_C'), color=DARK, lw=1.6, marker='o', ms=3)
    ax.plot(num(rr, 'value'), num(rr, 'Tc_C'), color=LIGHT, lw=1.6, marker='o', ms=3)
    ax.set_xlabel(xl); ax.axhline(37, color=WARM, lw=0.8, ls='--'); ax.margins(0.04)
axs[0].set_ylabel('steady temperature (°C)')
axs[0].text(0.02, 0.9, 'patient', color=DARK, transform=axs[0].transAxes, fontsize=MID)
axs[0].text(0.02, 0.8, 'circuit', color=LIGHT, transform=axs[0].transAxes, fontsize=MID)
fig.suptitle('Room temperature and the loss coefficient each move the steady temperature by about a degree', x=0.01, ha='left', fontsize=BASE)
fig.subplots_adjust(wspace=0.06, top=0.85)
save(fig, 'e3_sensitivity.png')

# E4 — saturation against flow
rows = read('e4_saturation.csv')
fig, ax = plt.subplots(figsize=(3.5, 2.6))
for name, color, lab in [('avalon', ACCENT, 'Avalon, R 15 %'), ('origen', WARM, 'Origen, R 38 %'), ('malpositioned', GREY, 'malpositioned, R 42 %')]:
    rr = [r for r in rows if r['cannula'] == name]
    x, y = num(rr, 'flow_mlkgmin'), [100 * v for v in num(rr, 'Sa')]
    ax.plot(x, y, color=color, lw=1.6); ax.text(x[-1] + 2, y[-1], lab, color=color, fontsize=MID, va='center')
ax.axhline(80, color=DARK, lw=0.8, ls='--'); ax.text(62, 81, 'ELSO target 80 %', fontsize=SMALL)
ax.set_xlabel('pump flow (mL/kg/min)'); ax.set_ylabel('arterial saturation (%)'); ax.set_xlim(55, 265); ax.set_ylim(0, 100)
ax.set_title('Beyond ~120 mL/kg/min more flow buys little saturation')
save(fig, 'e4_saturation.png')

# E5 — haematocrit against prime volume
rows = read('e5_prime.csv')
fig, axs = plt.subplots(1, 2, figsize=(7.2, 2.4))
for name, color, lab in [('crystalloid', ACCENT, 'crystalloid'), ('blood', WARM, 'red cells added')]:
    rr = [r for r in rows if r['prime'] == name]
    x = num(rr, 'Vprime_ml')
    axs[0].plot(x, [100 * v for v in num(rr, 'hct')], color=color, lw=1.6); axs[0].text(x[-1] + 4, 100 * num(rr, 'hct')[-1], lab, color=color, fontsize=MID, va='center')
    axs[1].plot(x, num(rr, 'DO2_mlmin'), color=color, lw=1.6); axs[1].text(x[-1] + 4, num(rr, 'DO2_mlmin')[-1], lab, color=color, fontsize=MID, va='center')
axs[0].axhline(30, color=DARK, lw=0.8, ls='--'); axs[0].text(55, 31, 'ELSO infant prime 30–40 %', fontsize=SMALL)
axs[0].set_xlabel('prime volume (mL)'); axs[0].set_ylabel('haematocrit after connection (%)'); axs[0].set_ylim(0, 50); axs[0].set_xlim(40, 470)
axs[1].set_xlabel('prime volume (mL)'); axs[1].set_ylabel('oxygen delivery (mL/min)'); axs[1].set_ylim(0, None); axs[1].set_xlim(40, 470)
axs[1].axhline(18, color=DARK, lw=0.8, ls='--'); axs[1].text(55, 20, 'consumption 18 mL/min', fontsize=SMALL)
fig.suptitle('A crystalloid prime the size of the blood volume halves the haematocrit and the oxygen delivery', x=0.01, ha='left', fontsize=BASE)
fig.subplots_adjust(wspace=0.5, top=0.85)
save(fig, 'e5_prime.png')

# E6 — time-step convergence
allrows = read('e6_numerics.csv')
rows = [r for r in allrows if r['quantity'] == 'dt_s' and float(r['key']) >= 8]   # below 8 s the error is round-off
unstable = [float(r['key']) for r in allrows if r['quantity'] == 'dt_s_unstable']
tau = [float(r['value']) for r in allrows if r['quantity'] == 'tau_circuit_s'][0]
fig, ax = plt.subplots(figsize=(3.5, 2.4))
x = num(rows, 'key'); y = [max(v, 1e-13) for v in num(rows, 'value')]
for u in unstable:
    ax.axvline(u, color=WARM, lw=0.8, ls=':'); ax.text(u * 0.93, 2e-11, f'{u:.0f} s unstable\n(circuit τ ≈ {tau:.0f} s)', color=WARM, fontsize=SMALL, ha='right', va='bottom')
ax.loglog(x, y, 'o-', color=DARK, lw=1.2, ms=3)
ax.loglog(x, [y[0] * (xi / x[0]) ** 4 for xi in x], color=GREY, lw=0.8, ls='--'); ax.text(x[-1], y[0] * (x[-1] / x[0]) ** 4 * 2.5, 'slope 4', color=GREY, fontsize=SMALL)
ax.set_xlim(5, 160)
ax.set_xlabel('time step (s)'); ax.set_ylabel('error after 2 h (K)'); ax.set_title('The integrator converges at fourth order')
save(fig, 'e6_numerics.png')

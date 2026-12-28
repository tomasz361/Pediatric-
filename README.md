# Epicardial pacing simulator: proof of concept

A browser-based trainer for temporary epicardial pacing. This prototype covers one situation: normal ventricular pacing followed by loss of ventricular capture.

For education only. It does not connect to patients or devices and produces no electrical output.

## Run it

Needs Node.js 22.12 or later.

- `npm install`, then `npm run dev` to work on it.
- `npm test` runs the tests.
- `npm run build` creates `dist/index.html`: one self-contained file that opens in any browser, works offline and can go on any static host.

## How it is built

React, TypeScript and Canvas. There is no backend.

| Folder | Role |
| --- | --- |
| `src/sim` | Simulation engine: pacemaker timing, heart, ECG synthesis, circulation. No UI code |
| `src/scenarios` | Scenario content and rules, plus the session that runs and records an exercise |
| `src/components` | Rhythm strip, patient monitor, pacemaker, exercise panel |
| `tests` | Automated checks of capture, sensing, haemodynamics and assessment |

A scenario is one file with its patient, pacemaker settings, steps, assessment and teaching text. Scenarios that need new physiology or controls, such as DDD pacing, also extend `src/sim`.

## Model

Waveforms are calculated 250 times a second. Nothing is prerecorded.

- **Capture:** a stimulus captures if the output is at or above the threshold and the ventricle is not refractory. There is no intermittent capture near the threshold.
- **Pacemaker:** VVI. A sensed QRS resets the timer. A 230 ms refractory period follows each paced or sensed event, so escape beats inside it are not sensed.
- **Underlying rhythm:** sinus P waves with complete AV block. After capture is lost there is a pause, then junctional escape at 50/min, or standstill if the instructor selects it.
- **Blood pressure:** each beat ejects a volume that depends on filling time into an arterial tree that keeps emptying. Pressure therefore falls because beats are missing, not because of a script.
- **Oxygen saturation:** falls slowly with sustained low perfusion. The reading is lost when there is no pulse.

## Values for the clinical lead to confirm

These are draft values chosen for the prototype, not taken from a protocol.

| Value | Setting | File |
| --- | --- | --- |
| Capture threshold | 3 mA | `src/scenarios/lossOfCapture.ts` |
| Starting settings | VVI 130/min, 8 mA, 2 mV | same |
| Escape rate, sinus rate | 50/min, 146/min | same |
| Time allowed to restore capture | 30 s | same |
| Accepted safety margin | 2 to 4 times threshold | same |
| Alarm limits | HR below 80 or 100 and above 180, mean ABP below 40, SpO₂ below 92% | `src/components/Monitor.tsx` |
| Blood pressure and saturation response | Baseline about 75/45, SpO₂ 98% | `src/sim/circulation.ts` |

import type { Scenario } from './types';

/** Assessment limits, for the clinical lead to set. */
const RESTORE_WITHIN = 30; // s
const MARGIN = { min: 2, max: 4 }; // multiples of the capture threshold

export const lossOfCapture: Scenario = {
  id: 'loss-of-capture',
  title: 'Loss of ventricular capture',
  presentation:
    'A 4-month-old, 5.6 kg, is on day 1 after complete AVSD repair. Complete heart block has persisted since bypass. The heart is paced through temporary epicardial ventricular wires.',
  objectives: [
    'Recognise 1:1 ventricular capture',
    'Find the ventricular capture threshold',
    'Recognise loss of capture and restore it',
    'Set an output with a safety margin',
  ],
  patient: { captureThreshold: 3, escape: 'junctional', escapeRate: 50, sinusRate: 146, rWave: 8 },
  settings: { mode: 'VVI', rate: 130, vOutput: 8, vSensitivity: 2 },
  steps: [
    {
      kind: 'question', id: 'baseline', title: 'Read the baseline ECG',
      prompt: 'What does the rhythm strip show?',
      options: [
        { text: 'Sinus rhythm with bundle branch block', feedback: 'P waves are present but march through at their own rate, and every wide QRS starts with a pacing spike. This is ventricular pacing with 1:1 capture.' },
        { text: 'Ventricular pacing with 1:1 capture', correct: true, feedback: 'Every spike is followed at once by a wide QRS and a T wave, and each one produces an arterial pulse. The P waves are dissociated because of the heart block.' },
        { text: 'Atrial pacing with intact AV conduction', feedback: 'The spikes sit directly before the QRS, not before the P waves. This is ventricular pacing with 1:1 capture.' },
        { text: 'Ventricular pacing with intermittent capture', feedback: 'Look again: no spike is left without a QRS. This is ventricular pacing with 1:1 capture.' },
      ],
    },
    {
      kind: 'task', id: 'threshold', title: 'Find the capture threshold',
      prompt: 'Lower the ventricular output one step at a time. Watch the strip after each step, and stop when capture is lost.',
      isDone: (s) => s.sim.capture === 'loss',
    },
    {
      kind: 'question', id: 'recognise', title: 'Name the problem',
      prompt: 'The patient is changing. What is the pacing problem?',
      options: [
        { text: 'Failure to pace: no stimulus is delivered', feedback: 'Spikes are still on the strip and the Pace light still flashes, so stimuli are being delivered. They do not depolarise the ventricle: this is loss of capture.' },
        { text: 'Ventricular oversensing', feedback: 'Oversensing would inhibit the pacemaker and remove spikes. Here the spikes continue without a QRS: this is loss of capture.' },
        { text: 'Loss of ventricular capture', correct: true, feedback: 'Spikes continue without a QRS or a pulse. Only the slow junctional escape rhythm is supporting the circulation. The Pace light still flashes, because the device cannot tell whether it captured.' },
        { text: 'Ventricular undersensing', feedback: 'Undersensing means that intrinsic beats are ignored. The main fault here is that spikes outside the refractory period produce no QRS: this is loss of capture.' },
      ],
    },
    {
      kind: 'task', id: 'restore', title: 'Restore capture',
      prompt: 'Act now. Adjust the pacemaker until every spike is followed by a QRS, and check that the arterial pulse returns.',
      isDone: (s) => s.stableCapture,
    },
    {
      kind: 'confirm', id: 'margin', title: 'Leave a safety margin',
      prompt: 'Set the ventricular output that you would leave this patient on, then confirm it.',
      action: 'Confirm output',
      hint: (s) =>
        `Lowest output that captured: ${s.lowestCaptured ?? '–'} mA. Highest that failed: ${s.highestFailed ?? '–'} mA.`,
    },
  ],
  assess: (s) => {
    const threshold = s.sim.heart.config.captureThreshold;
    const ratio = s.confirmedOutput / threshold;
    const seconds = s.firstLossAt !== null && s.restoredAt !== null ? s.restoredAt - s.firstLossAt : Infinity;
    const times = `${s.confirmedOutput} mA is ${ratio.toFixed(1)} times the ${threshold} mA threshold`;
    return [
      { label: 'Interpreted the baseline ECG', met: s.isCorrect('baseline'), detail: s.isCorrect('baseline') ? '1:1 ventricular capture identified' : 'The rhythm was ventricular pacing with 1:1 capture' },
      { label: 'Recognised loss of capture', met: s.isCorrect('recognise'), detail: s.isCorrect('recognise') ? 'Identified at the first attempt' : 'Spikes without a QRS mean loss of capture' },
      { label: `Restored capture within ${RESTORE_WITHIN} s`, met: seconds <= RESTORE_WITHIN, detail: `First restored after ${Math.round(seconds)} s` },
      {
        label: 'Left a safe output', met: ratio >= MARGIN.min && ratio <= MARGIN.max,
        detail: ratio < 1 ? `${times}, so it does not capture` : ratio < MARGIN.min ? `${times}. Aim for at least ${MARGIN.min} times` : ratio > MARGIN.max ? `${times}, higher than needed` : times,
      },
    ];
  },
  teaching: [
    { heading: 'Look at the patient first', text: 'Check the arterial trace and pulse. The Pace light and the spikes prove only that a stimulus left the box.' },
    { heading: 'Raise the output at once', text: 'Go up until capture returns. If there is no adequate output, call for help and start CPR as your unit protocol directs.' },
    { heading: 'Then look for the cause', text: 'Check connections, cable and wires, then consider reversing polarity. Look for acidosis, electrolyte disturbance, ischaemia and drug effects.' },
    { heading: 'Recheck the threshold', text: 'Epicardial thresholds tend to rise over days. Retest regularly, and keep the output at least twice the threshold.' },
  ],
};

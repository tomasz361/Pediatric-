import type { PacemakerSettings, PatientConfig } from '../sim/types';
import type { Session } from './session';

export interface Option {
  text: string;
  correct?: boolean;
  feedback: string;
}

export type Step =
  | { kind: 'question'; id: string; title: string; prompt: string; options: Option[] }
  /** Completed by the learner's effect on the simulation, checked continuously. */
  | { kind: 'task'; id: string; title: string; prompt: string; isDone: (s: Session) => boolean }
  /** The learner decides when the settings are right. */
  | { kind: 'confirm'; id: string; title: string; prompt: string; action: string; hint?: (s: Session) => string };

export interface Criterion {
  label: string;
  met: boolean;
  detail: string;
}

/** Everything specific to one scenario. Adding a scenario means adding one of these. */
export interface Scenario {
  id: string;
  title: string;
  presentation: string;
  objectives: string[];
  patient: PatientConfig;
  settings: PacemakerSettings;
  steps: Step[];
  assess: (s: Session) => Criterion[];
  teaching: { heading: string; text: string }[];
}

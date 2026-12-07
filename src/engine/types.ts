// All engine data types. No React imports anywhere in /engine.

export type EvidenceLevel = 0 | 1 | 2 | 3;

export type AssumptionId =
  | 'monthlyVisitors'
  | 'conversionRate'
  | 'pricePerMonth'
  | 'monthlyChurn'
  | 'monthlyFixedCosts'
  | 'costPerNewCustomer';

export const ASSUMPTION_IDS: readonly AssumptionId[] = [
  'monthlyVisitors',
  'conversionRate',
  'pricePerMonth',
  'monthlyChurn',
  'monthlyFixedCosts',
  'costPerNewCustomer',
];

export interface Assumption {
  id: AssumptionId;
  label: string;
  unit: string;
  /** What the founder typed. */
  believedValue: number;
  /** 0 = gut feeling, 3 = real paying data. */
  evidenceLevel: EvidenceLevel;
  /** Filled in when a quest is completed. */
  observedValue?: number;
  /** Costs and churn: a higher value is the pessimistic direction. */
  higherIsWorse: boolean;
  /** Hard upper bound for sampled values (e.g. 1 for rates). */
  maxValue?: number;
}

export type Assumptions = Record<AssumptionId, Assumption>;

/** One concrete set of values for every assumption (a "world"). */
export type Params = Record<AssumptionId, number>;

export interface KillSwitch {
  minRunwayMonths: number;
  minPayingCustomers: number;
  byMonth: number;
}

/** Changes an event or a response choice makes. All fields optional. */
export interface Effect {
  /** Multiplies burn while active. 1.2 = costs +20%. */
  costMultiplier?: number;
  /** Multiplies new customers while active. */
  demandMultiplier?: number;
  /** Multiplies the price charged while active. */
  priceMultiplier?: number;
  /** Added to the monthly churn rate while active (0.02 = +2 points). */
  churn?: number;
  /** One-off change to cash, applied immediately. */
  cash?: number;
  /** How long the multipliers/churn last. Omit for permanent. */
  durationMonths?: number;
}

export interface ActiveEffect {
  source: string;
  costMultiplier: number;
  demandMultiplier: number;
  priceMultiplier: number;
  churnDelta: number;
  /** null = permanent. */
  remainingMonths: number | null;
}

export interface StartupState {
  month: number;
  cash: number;
  customers: number;
  monthlyRevenue: number;
  monthlyBurn: number;
  costMultiplier: number;
  demandMultiplier: number;
  priceMultiplier: number;
  churnDelta: number;
  activeEffects: ActiveEffect[];
}

export const EVENT_CATEGORIES = [
  'PESTEL-Political',
  'PESTEL-Economic',
  'PESTEL-Social',
  'PESTEL-Technological',
  'PESTEL-Environmental',
  'PESTEL-Legal',
  'FiveForces-Rivalry',
  'FiveForces-NewEntrants',
  'FiveForces-Substitutes',
  'FiveForces-BuyerPower',
  'FiveForces-SupplierPower',
  'Internal',
] as const;

export type EventCategory = (typeof EVENT_CATEGORIES)[number];

export interface EventChoice {
  id: string;
  label: string;
  effects: Effect;
  consequence: string;
}

export interface EventCard {
  id: string;
  title: string;
  /** May contain {startup} and {competitor} placeholders. */
  description: string;
  category: EventCategory;
  /** Chance per month that this card is drawn (0..1). */
  probability: number;
  /** Applied whatever the player chooses. */
  effects: Effect;
  choices: EventChoice[];
}

export interface QuestTarget {
  assumptionId: AssumptionId;
  toLevel: EvidenceLevel;
  /** Question shown to the player for the observed number. */
  prompt: string;
}

export interface Quest {
  id: string;
  title: string;
  description: string;
  targets: QuestTarget[];
}

export interface ForecastResult {
  /** Absolute month numbers, starting at the current month. */
  months: number[];
  p10: number[];
  p50: number[];
  p90: number[];
  /** Month cash first drops below zero, by percentile. null = after the horizon. */
  runOut: { p10: number | null; p50: number | null; p90: number | null };
  /** Count of runs that ran out in each future month; last bucket = survived. */
  runOutHistogram: number[];
  /** Share of runs that never ran out within the horizon. */
  survivalRate: number;
}

export interface GameSetup {
  startupName: string;
  idea: string;
  startingCash: number;
  competitors: string[];
  killSwitch: KillSwitch;
  assumptions: Assumptions;
  seed: number;
}

export type LogEntry =
  | {
      kind: 'event';
      month: number;
      cardId: string;
      title: string;
      category: EventCategory;
      choiceId: string;
      choiceLabel: string;
      consequence: string;
      /** Estimated 6-month cash impact vs not having the event at all. */
      cashImpact: number;
    }
  | { kind: 'quest'; month: number; questId: string; title: string }
  | {
      kind: 'killSwitch';
      month: number;
      decision: 'pivot' | 'persevere';
      reason: string;
      triggers: string[];
    };

export interface KillSwitchStatus {
  status: 'armed' | 'pending' | 'decided';
  triggers: string[];
}

export interface GameState {
  setup: GameSetup;
  /** Current beliefs, including evidence gathered by quests. */
  assumptions: Assumptions;
  /** The hidden true world. Never shown directly. */
  truth: Params;
  state: StartupState;
  /** One entry per month, starting with month 0. */
  history: StartupState[];
  /** Cash path planned at setup, from believed values only. */
  plannedPath: number[];
  pendingEventId: string | null;
  killSwitch: KillSwitchStatus;
  completedQuests: string[];
  log: LogEntry[];
  status: 'playing' | 'gameover';
}

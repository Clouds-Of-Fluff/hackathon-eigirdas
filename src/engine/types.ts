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

export type BusinessType = 'b2c-subscription' | 'b2b-saas';

export interface Source {
  name: string;
  url: string;
}

/** Real-world range for an assumption, from cited sources. */
export interface Benchmark {
  low: number;
  typical: number;
  high: number;
  note: string;
  sources: Source[];
}

export interface Assumption {
  id: AssumptionId;
  label: string;
  unit: string;
  /** What the founder typed. */
  believedValue: number;
  /** 0 = gut feeling, 3 = verified data from a connected source. */
  evidenceLevel: EvidenceLevel;
  /** Filled in when a quest is completed. */
  observedValue?: number;
  /** Costs and churn: a higher value is the pessimistic direction. */
  higherIsWorse: boolean;
  /** Hard upper bound for sampled values (e.g. 1 for rates). */
  maxValue?: number;
  /** What similar businesses actually see. Pulls the fog toward reality. */
  benchmark?: Benchmark;
  /** Set when the value came from a connected data source, not self-reported. */
  verifiedBy?: string;
}

/** Country facts used by the model, snapshotted at game start so a seed replays the same. */
export interface CountryInfo {
  code: string;
  name: string;
  vatRate: number;
  /** Retail sales by calendar month (Jan..Dec), 1 = yearly average. */
  seasonality: number[];
  /** Annual inflation, e.g. 0.061 for 6.1%. */
  inflationAnnual: number;
  /** Where the inflation number came from, e.g. "Eurostat, 2026-11 (live)". */
  inflationSource: string;
  /** Historical chance per month that a high-inflation episode starts. */
  inflationEpisodesPerMonth: number;
}

export const SKILLS = [
  'Product & tech',
  'Sales',
  'Marketing',
  'Design',
  'Finance',
  'Operations',
  'Industry know-how',
] as const;
export type Skill = (typeof SKILLS)[number];

export interface TeamMember {
  name: string;
  role: string;
  skills: Skill[];
}

export const STRUGGLES = [
  'Finding customers',
  'Building the product',
  'Getting funding',
  'Pricing',
  'Team or co-founder issues',
  'Not enough time',
  'Legal or regulation',
  'Competition',
] as const;
export type Struggle = (typeof STRUGGLES)[number];

export interface Competitor {
  name: string;
  url: string;
  why: string;
}

export interface Raise {
  amount: number;
  monthsLeft: number;
  dilution: number;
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
  /** 1 = a fundraise in progress fails. */
  failsRaise?: number;
  /** Share of the company given away, e.g. 0.07 to an accelerator. */
  dilution?: number;
}

/** A one-off cash movement outside the normal monthly flows (an event, a raise). */
export interface OneOff {
  source: string;
  amount: number;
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
  /** People working, founders included. Each costs costPerPerson a month. */
  teamSize: number;
  /** Revenue earned but not yet paid, oldest first (B2B invoices). */
  receivables: number[];
  /** Cost level from inflation since the start (1 = start). */
  costIndex: number;
  /** Share of the company the founders still own (1 = 100%). */
  ownership: number;
  raise: Raise | null;
  /** Where last month's money went. */
  spend: { team: number; other: number; acquisition: number };
  /** Cash that actually came in last month (after VAT, late invoices). */
  cashIn: number;
  /** New paying customers won last month. */
  newCustomers: number;
  /** One-off cash changes since the last monthly step (events, raises). */
  oneOffs: OneOff[];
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

/** What an event card's odds and size are based on. */
export interface EventBasis {
  /** data = measured base rate; example = a documented real case; assumption = game design, no data. */
  kind: 'data' | 'example' | 'assumption';
  note: string;
  source?: Source;
}

export interface EventCard {
  id: string;
  title: string;
  /** May contain {startup} and {competitor} placeholders. */
  description: string;
  category: EventCategory;
  /** Chance per month that this card is drawn (0..1). */
  probability: number;
  /** Replace probability with a country statistic, e.g. "inflationEpisodes". */
  probabilityFrom?: 'inflationEpisodes';
  basis?: EventBasis;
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
  businessType: BusinessType;
  country: CountryInfo;
  /** Calendar month the game starts in (0 = January), for seasonality. */
  startCalendarMonth: number;
  team: { size: number; costPerPerson: number; members?: TeamMember[] };
  startingCash: number;
  competitors: string[];
  /** Found by the competitor search, if it was used. */
  competitorDetails?: { direct: Competitor[]; indirect: Competitor[] };
  /** What the founder says is hardest right now. */
  struggles?: Struggle[];
  problems?: string;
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
  | { kind: 'team'; month: number; from: number; to: number }
  | {
      kind: 'raise';
      month: number;
      outcome: 'started' | 'closed' | 'failed';
      amount: number;
      dilution: number;
      reason?: string;
    }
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

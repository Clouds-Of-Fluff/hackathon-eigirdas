// The four daily games. All share the same screens and scoring code; only these settings differ.

import type { GameId } from './types';

export const QUESTIONS_PER_GAME = 7;
export const MAX_POINTS = 100;
export const MAX_GAME_POINTS = QUESTIONS_PER_GAME * MAX_POINTS; // 700
export const MAX_DAY_POINTS = MAX_GAME_POINTS * 4; // 2,800

export interface GameConfig {
  id: GameId;
  icon: string;
  name: string;
  goal: string;
  seconds: number;
  /** How the best answer is decided. */
  rule: 'score' | 'oldest' | 'newest';
  /** Which way the marker travels on the track. */
  direction: 'up' | 'down';
  /** Stage labels from start to finish. */
  track: string[];
  marker: string;
}

export const GAMES: Record<GameId, GameConfig> = {
  rise: {
    id: 'rise',
    icon: '▲',
    name: 'Rise',
    goal: 'Pick the move the best founders would make',
    seconds: 30,
    rule: 'score',
    direction: 'up',
    track: ['Garage', 'MVP', 'First customers', 'Pre-seed', 'Seed', 'Series A', 'Scale-up', 'Unicorn'],
    marker: '🚀',
  },
  dig: {
    id: 'dig',
    icon: '▼',
    name: 'Dig',
    goal: 'Find the root cause, not the symptom',
    seconds: 40,
    rule: 'score',
    direction: 'down',
    track: ['Symptom', 'Surface', 'Data', 'Customers', 'Unit economics', 'Root cause', 'Bedrock'],
    marker: '⛏️',
  },
  origins: {
    id: 'origins',
    icon: '◀',
    name: 'Origins',
    goal: 'Pick the one that came first',
    seconds: 30,
    rule: 'oldest',
    direction: 'down',
    track: ['Today', '2010s', '2000s', '1990s', '1980s', '1960s', '1930s', '1800s'],
    marker: '⏪',
  },
  next: {
    id: 'next',
    icon: '▶',
    name: 'Next',
    goal: 'Pick the one that happened most recently',
    seconds: 30,
    rule: 'newest',
    direction: 'up',
    track: ['Today', '2027', '2028', '2029', '2030', '2032', '2035'],
    marker: '⏩',
  },
  flight: {
    id: 'flight',
    icon: '🚀',
    name: 'Startup flight',
    goal: 'Seven questions about your own startup. Good calls dodge the comets.',
    seconds: 40,
    rule: 'score',
    direction: 'up',
    track: ['Launch pad', 'Stratosphere', 'Low orbit', 'High orbit', 'Deep space', 'The Moon'],
    marker: '🚀',
  },
};

/** Answers at or above this score dodge the comet in the flight. */
export const DODGE_POINTS = 60;

/** Altitude shown in the flight: 700 points reaches the Moon. */
export const MOON_KM = 384_400;

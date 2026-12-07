// Loads event and quest content from JSON. Adding a card only touches the JSON files.

import rawEvents from './data/events.json';
import rawQuests from './data/quests.json';
import { loadEventCards } from './engine/events';
import { loadQuests } from './engine/quests';

export const EVENT_CARDS = loadEventCards(rawEvents);
export const QUESTS = loadQuests(rawQuests);

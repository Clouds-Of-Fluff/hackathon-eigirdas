// Loads and validates the question bank once. Adding a question only touches questions.json.

import rawQuestions from './data/questions.json';
import { loadBank } from './engine/validate';

export const QUESTION_BANK = loadBank(rawQuestions);

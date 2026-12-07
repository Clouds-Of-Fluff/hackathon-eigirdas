// Serverless function: POST /api/flight
// Body: { summary: string, name?: string }
// Asks Claude to write seven critical-thinking questions about the player's own startup.
// Needs Anthropic credentials on the server (ANTHROPIC_API_KEY in the Vercel project, or in .env locally).
// The game falls back to built-in questions when this fails, so errors here are never fatal.

import Anthropic from '@anthropic-ai/sdk';
import THEORIES from '../src/data/theory.json';

const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['startupName', 'questions'],
  properties: {
    startupName: { type: 'string' },
    questions: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['category', 'theory', 'prompt', 'options'],
        properties: {
          category: { type: 'string', enum: ['Crisis', 'Competition', 'Critical thinking'] },
          theory: { type: 'string', enum: THEORIES.map((t) => t.id) },
          prompt: { type: 'string' },
          options: {
            type: 'array',
            items: {
              type: 'object',
              additionalProperties: false,
              required: ['text', 'score', 'why'],
              properties: {
                text: { type: 'string' },
                score: { type: 'integer' },
                why: { type: 'string' },
              },
            },
          },
        },
      },
    },
  },
};

const SYSTEM = `You write a short quiz that trains a founder's judgement about their own startup.

The founder describes their startup. Write exactly 7 questions, in this mix and order:
1-2: Crisis (things going wrong: cash running out, an outage, a key person leaving, a new law, a bad press story, a supplier failing).
3-4: Competition (a rival cutting prices, a big company copying the product, a well-funded newcomer, a partner who could become a rival).
5-7: Critical thinking (reading a metric correctly, spotting a biased survey or a correlation mistaken for cause, the sunk cost trap, choosing the cheapest experiment that answers a question).

Each question:
- A concrete situation for THIS startup in one or two short sentences, using its product, customers and market. End with a question such as "What do you do first?".
- Exactly 4 answers. One is the move experienced founders and investors would rate best (score 100). The other three are tempting mistakes real founders make, with partial credit: roughly one at 50-85, one at 20-45, one at 0-15. Never two answers at 100.
- Keep the four answers about the same length and tone, so the best one doesn't stand out. Under 90 characters each.
- "why": one plain sentence explaining why that answer is good or bad.
- "theory": the id of the principle below that best explains why the 100-point answer is right. Build the best answer on that principle, so the game can show it as the reason.

Principles (id: idea):
${THEORIES.map((t) => `- ${t.id}: ${t.name}. ${t.idea}`).join('\n')}

Use plain, everyday English. Don't state facts about real companies; say "a well-funded rival" or "a big tech company" instead. If the description is vague, make reasonable assumptions about a typical startup of that kind.
startupName: the startup's name if given or obvious, otherwise a short neutral label like "your app".`;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

export async function POST(request: Request): Promise<Response> {
  let summary = '';
  let name = '';
  try {
    const body = await request.json();
    summary = String(body?.summary ?? '').trim().slice(0, 1500);
    name = String(body?.name ?? '').trim().slice(0, 60);
  } catch {
    return json({ error: 'Send JSON: { "summary": "..." }' }, 400);
  }
  if (summary.length < 40) return json({ error: 'Describe the startup in a few sentences first.' }, 400);

  try {
    const client = new Anthropic();
    const response = await client.beta.messages.create({
      model: 'claude-opus-5-5',
      max_tokens: 16000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'medium', format: { type: 'json_schema', schema: SCHEMA } },
      system: SYSTEM,
      messages: [
        {
          role: 'user',
          content: `Startup name: ${name || 'not given'}\n\nWhat the founder wrote about it:\n<summary>\n${summary}\n</summary>`,
        },
      ],
    });
    if (response.stop_reason === 'refusal') return json({ error: 'Claude declined to write questions for this.' }, 422);
    if (response.stop_reason === 'max_tokens') return json({ error: 'The questions came back cut off.' }, 502);
    const text = response.content
      .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === 'text')
      .map((b) => b.text)
      .join('');
    return json(JSON.parse(text));
  } catch (err) {
    if (err instanceof Anthropic.AuthenticationError) return json({ error: 'No API key is set up on this server.' }, 503);
    if (err instanceof Anthropic.RateLimitError) return json({ error: 'Too many requests right now.' }, 429);
    if (err instanceof Anthropic.APIError) return json({ error: `Claude request failed (${err.status}).` }, 502);
    if (err instanceof Anthropic.AnthropicError) return json({ error: 'No API key is set up on this server.' }, 503);
    return json({ error: 'Could not write the questions.' }, 500);
  }
}

// Vercel serverless function: POST /api/competitors
// Body: { idea: string, country?: string }
// Asks Claude, with live web search, for the closest direct and indirect competitors.
// Needs ANTHROPIC_API_KEY set in the Vercel project's environment variables.

import Anthropic from '@anthropic-ai/sdk';

const client = new Anthropic();

const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['direct', 'indirect'],
  properties: {
    direct: { type: 'array', items: { $ref: '#/$defs/competitor' } },
    indirect: { type: 'array', items: { $ref: '#/$defs/competitor' } },
  },
  $defs: {
    competitor: {
      type: 'object',
      additionalProperties: false,
      required: ['name', 'url', 'why'],
      properties: {
        name: { type: 'string' },
        url: { type: 'string' },
        why: { type: 'string' },
      },
    },
  },
};

const SYSTEM = `You find competitors for an early-stage startup idea, using web search to check that each company exists and is active.
Direct competitors sell a similar product to the same customers. Indirect competitors solve the same problem in a different way (another kind of product, a workaround people use today, a big platform's feature).
Return 3-5 of each, closest first. Prefer companies active in the founder's country or region when they exist, then global leaders.
For each: the company or product name, its website, and one plain sentence on why it competes. Only list companies you found in search results.`;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

export async function POST(request: Request): Promise<Response> {
  let idea = '';
  let country = '';
  try {
    const body = await request.json();
    idea = String(body?.idea ?? '').trim().slice(0, 1000);
    country = String(body?.country ?? '').trim().slice(0, 60);
  } catch {
    return json({ error: 'Send JSON: { "idea": "..." }' }, 400);
  }
  if (idea.length < 10) return json({ error: 'Describe the idea in a sentence or two first.' }, 400);
  if (!process.env.ANTHROPIC_API_KEY) return json({ error: 'Competitor search is not set up on this server (no API key).' }, 503);

  const messages: Anthropic.Beta.BetaMessageParam[] = [
    { role: 'user', content: `Startup idea: ${idea}\nFounder's country: ${country || 'not given'}` },
  ];

  try {
    for (let turn = 0; turn < 4; turn++) {
      const response = await client.beta.messages.create({
        model: 'claude-opus-5-5',
        max_tokens: 16000,
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
        system: SYSTEM,
        tools: [{ type: 'web_search_20260209', name: 'web_search', max_uses: 5 }],
        messages,
      });
      if (response.stop_reason === 'pause_turn') {
        messages.push({ role: 'assistant', content: response.content });
        continue;
      }
      if (response.stop_reason === 'refusal') return json({ error: 'The search declined this idea.' }, 422);
      const text = response.content
        .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === 'text')
        .map((b) => b.text)
        .join('');
      return json(JSON.parse(text));
    }
    return json({ error: 'The search took too long. Try again.' }, 504);
  } catch (err) {
    if (err instanceof Anthropic.RateLimitError) return json({ error: 'Too many searches right now. Try again in a minute.' }, 429);
    if (err instanceof Anthropic.APIError) return json({ error: `Search failed (${err.status}).` }, 502);
    return json({ error: 'Search failed.' }, 500);
  }
}

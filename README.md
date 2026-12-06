# EkoTrstika

Website for a friend's business, built as my capstone project.

## Status
🚧 Work in progress — capstone project

## Stack
- [Next.js](https://nextjs.org/)
- TypeScript
- Tailwind CSS
- npm

## Getting Started
```bash
npm install
npm run dev
```
Then open [http://localhost:3000](http://localhost:3000).

## Chat tools

The chat route ([src/app/api/chat/route.ts](src/app/api/chat/route.ts)) gives the model one server-side tool. The definition is in [src/lib/chat/tools.ts](src/lib/chat/tools.ts); the pure scoring logic and the Zod schema are in [src/lib/chat/lead-score.ts](src/lib/chat/lead-score.ts).

### `scoreLead`

Scores how good a fit a visitor's order is, once they have said what it is for and how many they want. The model supplies only what the visitor said; every number comes from code.

**Input** (Zod schema `leadInputSchema`; the model's arguments are validated against it before `execute` runs):

| Field | Type | Required | Notes |
|---|---|---|---|
| `purpose` | `"personal" | "gift" | "business"` | yes | |
| `quantity` | integer, 1 to 10000 | yes | |
| `timeline` | `"this-week" | "this-month" | "later"` | no | missing scores 0 and shows "Not given" |
| `country` | 2-letter ISO code | no | missing scores 0 and shows "Not given" |

**Returns** `LeadScore`:

```ts
{
  score: number;                 // 0..100, the sum of the factor points
  tier: "hot" | "warm" | "cold"; // >= 70, >= 40, below
  factors: { key: "purpose" | "quantity" | "timeline" | "delivery";
             label: string; points: number; max: number; detail: string }[];
  nextStep: string;
}
```

**Fails** by throwing `LeadScoringError` when `country` is not a delivery country (list in `SUPPORTED_COUNTRIES`, a placeholder to confirm with the shop owner). Try it in the chat: "I want 5 mugs for a gift, delivered to the US". Only this error's message reaches the browser. Bad model arguments and unexpected exceptions are replaced by a generic message and logged without the input.

### How a tool call renders

```
input-streaming -> input-available -> output-available
                                   -> output-error
```

[src/app/chat/LeadScoreCard.tsx](src/app/chat/LeadScoreCard.tsx) renders the part. Each state answers a different question:

| State | Question | Treatment |
|---|---|---|
| `input-streaming` | What is it doing? | "Preparing a lead check", fields appear as they arrive, the rest shimmer |
| `input-available` | With what input? | the full input, a spinner and "Scoring this order" |
| `output-available` | What came back? | score ring (SVG), tier, four factor meters, next step |
| `output-error` | What went wrong? | danger border, plain message, the input that was checked, "Try again" |

The card's outer box is the same DOM node in every state and keeps a minimum height; only the inside is re-keyed, with a 200 ms fade (off under `prefers-reduced-motion`). Approval states are not used by this tool.

Known limits: a reloaded chat shows the assistant's text but not the cards, because stored and incoming messages are sanitised to text only (so a client can never forge a tool result). Groq may send a tool call's input in one piece, in which case `input-streaming` is too brief to see; the component tests drive every state by hand.

## Conventions
Commits follow [Conventional Commits](https://www.conventionalcommits.org/) (`feat`, `fix`, `docs`, `chore`...). See [CLAUDE.md](CLAUDE.md) for details.

## License
Released under the MIT License. See [License.md](License.md).

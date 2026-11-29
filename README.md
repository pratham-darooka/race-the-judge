# Race the Judge

A speed-of-thought duel with Jev, TypeSafe AI's System One decision model.

You and Jev get the same scene at the same instant. Both of you judge it.
Answer first, answer right. Jev decides in about 200 ms. Do you?

## Stack

- Next.js 16 (App Router), React 19, TypeScript strict, Tailwind CSS v4
- `@typesafe-ai/sdk` — Jev decision API
- Canvas 2D arena with a deterministic collision simulation

## The loop

1. The client generates a scene (balls with constant velocities).
2. The client resolves the truth locally, before the round starts.
3. At t=0 the client renders the frozen frame and fires one POST to `/api/judge`.
4. `/api/judge` sends a distilled text state to Jev (`noul` or `choice` question).
5. Jev's answer lands in ~100–300 ms. The browser measures it end to end.
6. Whoever answered correctly first wins the round. The sim reveals the truth.

The API key lives on the server only. The SDK runs with retries disabled so
latency stays honest.

## Setup

```bash
npm install
cp .env.example .env
# paste your key from console.typesafe.ai into .env
npm run dev
```

Open http://localhost:3000.

## Env

| Variable | Where | Purpose |
|---|---|---|
| `TYPESAFE_API_KEY` | `.env` locally, Vercel project env in prod | Jev API key |

## Commands

```bash
npm run dev    # local dev
npm run build  # production build
npm run lint   # eslint
```

## Deploy

```bash
vercel --prod
```

Set `TYPESAFE_API_KEY` in the Vercel project environment.

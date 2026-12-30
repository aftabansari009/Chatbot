# Muscle Battalion Coach

A responsive gym coaching website with an interactive Three.js dumbbell, a streaming chat assistant, formatted replies, workout templates, a browser-local training log, and gym visitor information. Responses can be stopped while generating.

## Run locally

Install Node.js 20.19+ or 22.12+ and pnpm, then run

```sh
pnpm install
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000). The site works immediately with a built-in local guide. For a production build, run

```sh
pnpm build
pnpm start
```

Set `PORT` to change the listening port. Deploy to a Node hosting service with build command `pnpm install --frozen-lockfile && pnpm build` and start command `pnpm start`.

## Live models

Copy `.env.example` to `.env` and add one or more provider keys. Restart the server after changes. Hosting services can supply the same variables directly.

| Variable | Models tried |
| --- | --- |
| `GROQ_API_KEY` | `openai/gpt-oss-20b`, then `openai/gpt-oss-120b` |
| `GEMINI_API_KEY` | `gemini-3.5-flash-lite`, then `gemini-3.1-flash-lite` |
| `OPENROUTER_API_KEY` | `openrouter/free` |

Automatic routing tries Groq, Gemini, then OpenRouter, skipping providers without keys. Settings can prioritize a configured provider. Each model has a 12-second timeout. If all attempts fail, the local guide responds. Provider availability and free quotas can change. Paid accounts may incur charges, so check the provider’s billing settings before use. The app does not purchase credits.

Provider references

- [Groq rate limits](https://console.groq.com/docs/rate-limits)
- [Gemini pricing](https://ai.google.dev/gemini-api/docs/pricing)
- [OpenRouter free router](https://openrouter.ai/docs/guides/routing/routers/free-router)

Keys stay on the server. Live requests send recent conversation messages to the configured providers, potentially to more than one during fallback. Chat history, preferences, and training logs are stored in the current browser. Avoid entering private health information.

## Gym information

Edit `gym.json` to update the gym name, address, hours, membership details, contact information, and map link. The initial address comes from the shared [Muscle Battalion listing](https://share.google/d7MipFxWHRlNTwu03). Confirm the details with the gym before public deployment. Hours, prices, and contact details are left unset until confirmed. Restart the server after editing.

## Verification

```sh
pnpm test
pnpm build
```

Tests cover local responses, provider fallback, preference routing, event streaming, and response parsing. Live provider calls require your own keys. The coaching content is educational and does not replace qualified medical advice.

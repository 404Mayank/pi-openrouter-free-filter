# pi-openrouter-free-filter

A [Pi](https://pi.dev) extension that exposes only **zero-cost OpenRouter chat models**, with thinking metadata taken from OpenRouter's own catalog instead of a hand-maintained list.

## What it does

Registering the extension replaces Pi's built-in `openrouter` provider (as the composition base) with one that:

1. Fetches `GET https://openrouter.ai/api/v1/models/user` using your key (or `context.baseUrl` when you override it via `models.json`).
2. Keeps only free chat rows:
   - every numeric/string price field is zero (`prompt`, `completion`, plus anything else present such as `request`, `web_search`, …);
   - output modalities are absent or text-only;
   - no image-generation entries.
3. Maps each model with pricing zeroed, `api: "openai-completions"`, `compat: { thinkingFormat: "openrouter", supportsStrictMode: true, sendSessionAffinityHeaders: true }`, and thinking metadata:
   - the built-in curated `reasoning`/`thinkingLevelMap` wins for ids Pi already knows;
   - for others, `reasoning` + `supported_efforts` + `mandatory` from OpenRouter's structured `reasoning` object and `supported_parameters` decide the levels (`off` is hidden when reasoning is mandatory, mapped to `none` when the effort list has `none`).
4. Caches the list in Pi's `models-store` entry with a 4-hour TTL keyed to a SHA-256 fingerprint of the API key (switching keys refreshes; stale entries refresh; `force` refreshes).
5. Seeds from Pi's built-in free OpenRouter models (15) when there is no cache, and rejects empty/foreign-shaped results instead of wiping the catalog.

Nothing is hard-coded per model — new free models and changed effort lists are picked up on the next refresh.

## Install

```sh
pi install npm:pi-openrouter-free-filter
# or, from a checkout:
pi install ./pi-openrouter-free-filter
```

Authenticate the way Pi normally does for OpenRouter:

- `export OPENROUTER_API_KEY=...`, or
- `/login openrouter`.

Then `/model` lists the free models; `pi --list-models` matches. Local try-out: `pi -e ./extensions/openrouter-free-filter.ts`.

## Behaviour and limits

- **Chat models only:** OpenRouter image and classifier models are not exposed by this provider.
- **Non-free models disappear.** Saved sessions or `defaultModel` pointing at a paid OpenRouter model will fail to restore and fall back to another model; `openrouter/free` is preferred as the default when present. `models.json` overrides can still add models on top.
- **`/model` within the 4-hour TTL** shows cached models without a network fetch (Pi's own remote-catalog gating does the same). Stale cache, credential change, cold cache, or `force` fetch.
- **Cold cache / offline:** seeds from Pi's built-in free list (15 models: `openrouter/free` plus the `:free` ids).
- **`pi update --models`** (no extensions loaded) rebuilds a built-in-shaped store entry; the next online start refreshes ours, offline falls back to the built-in free list.
- **An empty free list is treated as a refresh failure** (keeps cached models / built-in free list and reports the error) rather than persisting an empty provider.
- Built-in openrouter OAuth login, env/stored credentials, and `stream`/api implementations are inherited via the built-in provider; tested with Pi 1.12.0 (`@earendil-works/pi-ai` peer).
- Persisted extra fields (`version`, `keyHash`) are preserved by Pi's model store today; a future envelope change would fall back to the built-in baseline until the next successful fetch.

## Development

- Source: `extensions/openrouter-free-filter.ts`.
- Quick load: `pi -e ./extensions/openrouter-free-filter.ts`.
- RPC checks: `pi --mode rpc --model openrouter/openrouter/free` + `get_available_thinking_levels` / `get_state` / `set_thinking_level`.
- Store: `~/.pi/agent/models-store.json` → `openrouter` (`{version, models, checkedAt, keyHash}`).
- Startup timings: `PI_TIMING=1 PI_STARTUP_BENCHMARK=1 pi` (needs a TTY; wrap in `script -qec '…' /dev/null`).

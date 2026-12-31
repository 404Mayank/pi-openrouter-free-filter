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

## Drawbacks, quirks and limits

- **Stock Pi already has OpenRouter.** Pi bundles an `openrouter` provider that appears in `/login` and `/model` once a key exists; it lists the full key-scoped catalog (435 chat models for a typical key), including paid ones. This extension **replaces** that provider (same id, composition base) to show only zero-cost chat models. If it fails to load or is disabled, the stock unfiltered catalog returns.
- **Paid models disappear.** Saved sessions or settings whose model is a paid OpenRouter model fail to restore and fall back to another model; `openrouter/free` is preferred as the default when present. `models.json` overrides can still add models back on top.
- **Replaces, not augments.** Stock OpenRouter image models (~81) and classifier models (~57) are not exposed (`getAllModels` is chat-only), and the stock per-key personalized catalog wrapper no longer runs for this provider id.
- **Cold cache / offline.** Seeds from Pi's stock free OpenRouter list (15 models: `openrouter/free` plus `:free` ids). `pi update --models` runs without extensions and writes a builtin-shaped entry to the same store key; the next online start refreshes ours, an offline start falls back to the stock free list.
- **Shared store key quirk.** While the extension is disabled, the stock OpenRouter provider can read our free-only entry as its personalized catalog until it refreshes; re-enabling the extension ignores builtin-shaped entries until the next fetch.
- **An empty free list is treated as a failure.** If `/api/v1/models/user` returns rows but none pass the free filter (or the payload is empty/malformed), the refresh throws and keeps the cached/stock free list. For a key with genuinely no free models, that means a warning on every refresh and fallback models that key may not be allowed to call, rather than an intentionally empty provider.
- **The free filter is strict and price-shape dependent.** Every numeric/string pricing field must be exactly zero (not just `prompt`/`completion`); if OpenRouter adds a new non-zero price field, that model drops out of the list. Non-numeric pricing fields are ignored. Output modalities must be missing or text-only (free audio-output entries are excluded). Free status can change server-side; up to 4h TTL lag.
- **Thinking metadata for unknown free models is derived heuristically.** For ids present in Pi's built-in catalog, Pi's curated `reasoning`/`thinkingLevelMap` wins. Otherwise it comes from OpenRouter's structured `reasoning` object (`mandatory`, `supported_efforts`) and `supported_parameters`: `mandatory: true` hides `off`; `none` in efforts maps `off` to `"none"`; absent effort lists fall back to Pi's standard `off..high` levels and Pi sends `reasoning.effort: "none"` for `off` under `thinkingFormat: "openrouter"`. If a provider rejects an effort value Pi sends, the request fails.
- **No manual force refresh.** 4h TTL and Pi passes no `force` flag to extensions; `/model` within the TTL serves the cached list. Refreshes happen on TTL expiry, API-key change (fingerprint), cold cache, or when the store entry is removed.
- **Store and internals coupling.** Persisted entry carries extra `version` and `keyHash` fields in `models-store`; preserved today by `withKnownModelTypes` spreading the entry, but not part of the documented envelope. Native-provider wiring (spreading `builtinProviders()`, "complete Provider becomes the composition base", `context.stored`/`context.publish`) is documented but tied to Pi internals; tested with Pi 1.12.0.
- **Errors and TUI.** Refresh errors are thrown after installing cached models so `/model` reports "Could not refresh … using cached models."; the raw `console.warn` is suppressed when stderr is a TTY to avoid drawing over the TUI, so a background startup failure is silent unless surfaced later by `/model` or a discover warning with Pi's 5s timeout.
- **Chat only.** No image or classifier models exposed.

## Development

- Source: `extensions/openrouter-free-filter.ts`.
- Quick load: `pi -e ./extensions/openrouter-free-filter.ts`.
- RPC checks: `pi --mode rpc --model openrouter/openrouter/free` + `get_available_thinking_levels` / `get_state` / `set_thinking_level`.
- Store: `~/.pi/agent/models-store.json` → `openrouter` (`{version, models, checkedAt, keyHash}`).
- Startup timings: `PI_TIMING=1 PI_STARTUP_BENCHMARK=1 pi` (needs a TTY; wrap in `script -qec '…' /dev/null`).

# pi-openrouter-free-filter

**OpenRouter for Pi, showing only zero-cost chat models — with thinking levels read from OpenRouter's catalog.**

[![Pi tested on 1.12.0](https://img.shields.io/badge/Pi-tested_on_1.12.0-6b4eff)](https://pi.dev)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

Pi ships a built-in `openrouter` provider that lists every chat model your key can access (435 in the stock catalog), mostly paid. If you only use OpenRouter's free models and don't want paid ones cluttering `/model` or getting selected by accident, this extension replaces that catalog with zero-cost chat models only.

## Requirements

- **Pi 1.12.0** (tested on 1.12.0; relies on Pi's provider registration and model store, so future Pi updates may need adjustments).
- **An OpenRouter API key**, via `OPENROUTER_API_KEY`, `/login` → OpenRouter (OAuth works as usual), or `~/.pi/agent/auth.json`.

## Install

```sh
pi install git:github.com/404Mayank/pi-openrouter-free-filter
```

If Pi is already running, run `/reload`.

To try it for one session without adding it to your settings:

```sh
pi -e git:github.com/404Mayank/pi-openrouter-free-filter
```

Or from a local clone:

```sh
pi install .
# or try without installing:
pi -e ./extensions/openrouter-free-filter.ts
```

Once loaded, `/model` and `pi --list-models` show only free OpenRouter chat models.

## What it does

- **Replaces the built-in `openrouter` provider** instead of adding a second one, so `/login openrouter` and `openrouter/...` model references keep working.
- **Filters strictly to zero-cost text chat models** from OpenRouter's `/models/user` endpoint: `prompt`, `completion`, and any other numeric pricing field present (`request`, `web_search`, and so on) must be `0`, and output must be text-only (image-generation and audio-output entries are skipped). New free models show up automatically on refresh.
- **Keeps thinking metadata up to date** using Pi's built-in settings for models it already knows, and reading OpenRouter's `reasoning` metadata (`supported_efforts`, `mandatory`) and supported parameters for newer free models.
- **Caches the catalog for 4 hours** per API key so startup stays fast; changing your API key refreshes on the next run.

## Good to know

- **Paid, image, and decision models are hidden.** Only free chat models are exposed while the extension is active. Older sessions or defaults pointing to a paid OpenRouter model won't restore (though manual overrides in `models.json` still apply on top). Disable or remove the extension to restore the full catalog.
- **Cold start and offline behavior.** Before the first online refresh (or offline with no cache), it seeds from Pi's built-in free OpenRouter models (15 in Pi 1.12.0). If a refresh fails or returns zero free models, Pi keeps the cached or built-in free list instead of wiping the provider, and `/model` warns about the failure.
- **Strict price check and cache lag.** If OpenRouter adds a new non-zero price field or flips a model from free to paid, your list updates on the next refresh (up to 4 hours later; there's no manual refresh command, though removing the `openrouter` entry in `~/.pi/agent/models-store.json` forces one).
- **Shared store entry.** `pi update --models` runs without extensions and writes the stock catalog entry into `models-store.json` until your next online Pi start. If you disable this extension, Pi's built-in OpenRouter provider also reads the cached free-only list until its own next refresh.
- **Default model.** Prefers `openrouter/free` when present, otherwise the first free model, unless you have a saved default or `/model` selection.

## Maintenance

I built this for my own setup and am sharing it in good faith in case it's useful to someone. I maintain it while I'm using it myself, so active updates may stop down the line if my setup changes — still, feel free to open an issue or pull request, or fork it for your own setup.

## License

[MIT](LICENSE)

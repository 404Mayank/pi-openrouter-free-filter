# pi-openrouter-free-filter

**Only see OpenRouter's free models.**

[![Tested on Pi 1.12.0](https://img.shields.io/badge/Pi-tested_on_1.12.0-6b4eff)](https://pi.dev)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

A [Pi](https://pi.dev) extension for using OpenRouter without paying for it. Pi lists every OpenRouter chat model, more than 400 of them and mostly paid. This extension shows only the free ones in `/model` (15 when I last checked), so they're easy to find and you don't pick a paid one by accident.

## What it does

- **Hides every model that costs anything.** A model is shown only if all of its listed prices are zero, including per-request and web search fees.
- **Keeps up with OpenRouter.** New free models show up on their own, and ones that stop being free drop out.
- **Shows the thinking levels each model supports**, from Pi's own data or, for models Pi doesn't know yet, from OpenRouter.
- **Keeps your setup.** It takes the place of Pi's own `openrouter` provider, so your login and `openrouter/...` model names stay the same.

## Install

```sh
pi install git:github.com/404Mayank/pi-openrouter-free-filter
```

Then start Pi, or run `/reload` if it's already open, and pick a model with `/model`.

**Update:** `pi update git:github.com/404Mayank/pi-openrouter-free-filter`

**Uninstall:** `pi remove git:github.com/404Mayank/pi-openrouter-free-filter`

**Try it for one session** without installing: `pi -e git:github.com/404Mayank/pi-openrouter-free-filter`

## Requirements

- **Pi.** Tested on 1.12.0. Other versions may work but are untested.
- **An OpenRouter account**, connected with `/login` → OpenRouter or an API key in `OPENROUTER_API_KEY`.

## Good to know

- **Opening `/model` refreshes the list** if it's more than 4 hours old. Within those 4 hours you get the saved list, so very recent changes may not show yet. Starting Pi does the same, and changing your key refreshes it right away. A model that stops being free can stay listed until the next refresh, so this isn't a spending limit.
- **If a refresh fails**, you keep the last list that worked, or the free models Pi already knows about.
- **Paid models are gone while this is installed.** A saved session or default that uses one falls back to another model.
- **Text chat models only.** Models that output images or audio are left out, even free ones.
- **After uninstalling**, the short list can stay until Pi next refreshes its models. `pi update --models` brings the full list back right away.

## Maintenance

I made this for my own setup and put it here in case it's useful to someone. I'll keep it working for as long as I use it myself. Issues and pull requests are welcome, and feel free to fork it.

## License

[MIT](LICENSE)

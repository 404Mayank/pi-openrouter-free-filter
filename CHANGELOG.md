# Changelog

## [0.1.0] - 2026-12-31

- Initial release.
- Replaces Pi's built-in `openrouter` provider with a free-chat-models-only catalog derived from OpenRouter's `/api/v1/models/user` pricing and modality data.
- Thinking metadata from the built-in curated map or OpenRouter's structured `reasoning` object (`supported_efforts`, `mandatory`).
- Caches the list in Pi's `models-store` with a 4-hour TTL and key fingerprint; restores from `context.stored`.

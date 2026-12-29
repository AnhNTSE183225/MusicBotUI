# MusicBotUI — Engineering Constitution

This project strictly adheres to `C:\GIT\TECHSTACK\VIBE_CODING_RULES.md` (and `https://github.com/AnhNTSE183225/techstack/blob/main/VIBE_CODING_RULES.md`), plus the app-specific presentation rules in [AGENTS.md](./AGENTS.md) and [DESIGN.md](./DESIGN.md).

- All build, start, stop, and Cloudflare Pages deploy workflows are managed centrally from `C:\GIT\TECHSTACK` (`projects.json` key: `musicbotui`, aliases: `mbui`, `ui`).
- Never add per-repo `build.*`, `start.*`, `stop.*`, or `deploy.*` scripts into this repository; run `build mbui`, `start mbui`, `stop mbui`, or `deploy mbui` via `C:\GIT\TECHSTACK`.
- **No hardcoded `.env` values or fallback defaults:** Never hardcode secrets, tokens, API keys, user IDs, credentials, or any other value that belongs in `.env` / environment config directly in source code. Do not substitute hardcoded fallback values when a required environment/config variable is missing or empty — throw an explicit error immediately (fail fast and fail closed).

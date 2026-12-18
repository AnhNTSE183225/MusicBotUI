# MusicBotUI

Web UI for **MusicBot** built with TanStack Start, Nitro SSR, React, TypeScript, and Tailwind CSS.

## Centralized Lifecycle (`C:\GIT\TECHSTACK`)

All build, preview runtime, and Cloudflare Pages deployment commands are managed centrally via `C:\GIT\TECHSTACK` (`projects.json` key: `musicbotui`, aliases: `mbui`, `ui`):

```powershell
build mbui        # Build Nitro SSR bundle (.output) & preview shim
start mbui        # Start production preview server
stop mbui         # Stop running frontend server by PID
deploy mbui       # Run vitest suite, build Cloudflare Pages Nitro bundle, and deploy
```

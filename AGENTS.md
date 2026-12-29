<!-- LOVABLE:BEGIN -->

> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

<!-- LOVABLE:END -->

## Application rules

- Keep the MusicBot presentation at the index route and use existing UI primitives; the requested experience opens immediately at the home URL.
- Treat the supplied session as an explicitly labeled visual preview until an existing bot API is provided; never imply sample data is synced to Discord or implement independent audio playback.
- Keep album artwork bundled and derive ambience from the currently displayed artwork via lightweight color sampling / CSS radial gradients (**never** live full-viewport CSS `filter: blur()` or `backdrop-filter: blur()` — see `DESIGN.md` Section 4 and `C:\GIT\TECHSTACK\VIBE_CODING_RULES.md` Rule 11).
- Follow the design system guidelines in `DESIGN.md`: maintain the normalized 4-tier typography scale (minimum 11px font size), keep the desktop layout within a no-scroll single-page viewport (compact 56px header, internal queue scrolling), and walk `CHECKLIST.md` on every implementation change.

## Release Notes & Versioning Rule

- **Every time a new feature is added**: You MUST update the release notes in `src/data/patchNotes.ts`.
- **Default behavior**: Bump the version (e.g. `1.1.0` -> `1.2.0` or `1.1.1` depending on change magnitude) and create a brand new version entry at the top of `PATCH_NOTES` with `version`, `date`, `headline`, `summary` (1-2 lines), and bulleted `details`.
- **User override**: If the user explicitly asks to update existing release/patch notes instead of creating a new version, update the current version entry in-place rather than creating a new version entry.

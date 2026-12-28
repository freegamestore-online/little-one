# Little One

Raise one child from the first week to eighteen, in 3D.

- Subdomain: `little-one.freegamestore.online`
- Dev: `pnpm install && pnpm dev`
- Build: `pnpm build`
- Deploy: `git push origin main` (auto-deploys to R2 via GitHub Actions)

Free, MIT-licensed, no tracking. For platform conventions, read
https://freegamestore.online/skills.md
before writing or changing anything.

## Rules for this game
- The child is invented and always modestly dressed. No romance at any age. Neglect upsets the child and family steps in; the child is never shown hurt and never dies.
- Care facts in `web/src/game/guides.ts` and `talks.ts` follow public health advice. Check a source before changing one.

## Styling
- Tailwind 4 on tokens (ADR-001): `bg-panel`, `bg-paper`, `text-ink`, `text-muted`, `border-line`, `text-accent`, `text-danger`.
- `index.css` holds tokens, `@source`, `@theme inline` and base rules only. No feature classes.
- No inline `style={{}}` unless the value is computed at runtime; comment it `dynamic`.
- `pnpm build` runs `scripts/check-styling.mjs` and fails on a regression.

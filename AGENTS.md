# AGENTS.md

## Quality Gate

Before finishing any code, package metadata or behavior-affecting change, run:

```bash
pnpm run ok  # => build + typecheck + lint:fix + test
```

`pnpm run qa` is the same without `--fix`, and CI runs it too. `test` is the
data check (`tools/check-data.mjs`), in Node with no browser and no audio, in
about a minute: every library tune, reference recipe and pairing of style
and progression compiles in range, links round-trip, references reproduce
their library tunes, no trim names a tune or style that's gone, the melody
generator's rules hold over 40 seeds per style and progression, and the
workshop's dice keep their locks and make recipes that compile, every chord
symbol parses, voice leading keeps every voice within a fifth, and every
loop compiles to the same events as before and turns on no production
effect, every 1980s voice keeps its declared range on its role, and the
written test song compiles, its link round-trips and its sections hold, and
song generator 1 keeps its rules over 200 seeds per song style, every
song style's arrangement holds over each of its forms in three keys, and
each synth-pop style's reference song compiles on every machine, and the
song workshop's dice keep their locks and make songs that compile.

**No browser tests, for now.** Larksong is private and has one listener, so
nothing in the gate or CI opens a browser, and agents don't start one either:
no Playwright, no headless Chrome, no browser automation. Rendering audio is
heavy and heats the operator's laptop. When a change needs a look or a
listen in the page, say so in the PR and ask the operator to check it in
Chrome. The render check (`await larksong.renderCheck()`) and the levelling
(`await larksong.level()`, which prints the two trim files to paste in) stay
in the console of the built page as manual steps the operator may run; they
are never part of a gate. If Larksong becomes a real project, automatic
browser and level checks may come back.

A tune or style without a trim plays at trim 1 until it is levelled; never
set a trim by hand.

For documentation-only changes, do not run the full gate by default.

## Project Overview

Larksong is one browser app in a single root package, not a workspace: tunes
written and generated in code, synthesized with the Web Audio API.

- `src/` - strict TypeScript modules (see `README.md` for where things live).
- `index.html`, `style.css` - the source page; it only runs through Vite.
- `docs/music-lab/` - the audition page the project started from: six tunes
  and the synth that plays them, in one plain HTML file. Keep it playable as
  it is; it is the reference for how the first tunes sound.

## Ground Rules

- **Keep the double-click launch.** `pnpm run build` must produce one
  self-contained `dist/index.html` that opens from a file with networking off.
- **Every sound is synthesized in code.** No audio files, no samples, no
  network dependencies, no audio or music library. The hand-built synth and
  sequencer are part of the project's character.
- **No language model at run time.** Tunes are data in the repository or come
  from a seeded generator; the same seed always gives the same tune.
- No runtime dependencies without the operator's say.
- Modules share nothing through globals; a `window.larksong` handle may exist
  only for checks.

## Working Agreement

- Every change lands through a pull request against `main`. Branch from a
  fresh `origin/main`, ideally in a worktree of its own. Hand-made branches
  use the house prefixes (`feat/…`, `fix/…`, `refactor/…`, `chore/…`,
  `docs/…`); an agent workspace keeps the `agent/…` branch it was created
  with. One branch per change: never open a second one for the same work.
- Write the PR body from `.github/PULL_REQUEST_TEMPLATE.md`; `gh pr create
  --body-file` skips the template, so load it deliberately. Open PRs as
  ready, not drafts.
- Agents do the whole loop themselves with plain `gh`, under the owner's
  login: `gh pr create`, then `gh pr merge <n> --squash`. No review or
  approval step, no bot account, and no generic PR skill (such as
  `open-pr`) whose rules would override these.
- Merge with squash once `pnpm run ok` has passed locally; don't wait for CI.
  The squash commit on `main` takes the PR title as its subject and the PR
  body as its message, so name what the change covers in the title and keep
  the body accurate up to the merge. GitHub deletes the head branch on merge;
  `--delete-branch` isn't needed.
- If the branch falls behind `main`, merge `main` into it. Never rebase a
  pushed branch, never force-push, never push to `main` directly.
- Keep mechanical reformatting in its own PR, apart from hand-written changes.
- Don't open a browser to check a change (see "No browser tests, for now").
  Where a change shows in the page, say in the PR what the operator should
  look at or listen to in Chrome.
- Nobody but the operator can hear a tune. For a change to how something
  sounds, say in the PR that it has not been heard; the operator judges it by
  ear.

## Architecture Guardrails

- Keep modules small and explicit. No speculative abstractions — unless the
  user explicitly asks for one (e.g. "extract this into a primitive", "make
  this reusable"). User intent overrides this default.
- Keep the three layers apart: instruments (how a note sounds), tunes (which
  notes, as data) and the scheduler (when they sound, on the audio clock).

## Style

- TypeScript strict mode is authoritative.
- Follow the existing ESLint/style rules: Allman braces, sorted single-line
  imports, separate type imports, 4-space indent, double quotes, semicolons
  and trailing commas on multiline.
- Keep the explicit `.ts` import paths; Vite and `allowImportingTsExtensions`
  rely on them.
- Prefer explicit, small functions over speculative abstractions.
- Add a one-liner JSDoc comment (`/** ... */`) to every exported function, type,
  and class — skip only when the name alone is unambiguous (e.g. `isRecord`).
- Keep comments concise and focused on non-obvious intent. Use the
  `clean-comments` skill to prune comments that merely restate the code — it
  keeps intent and TODOs, tightens overstated comments to a concise line,
  treats JSDoc on exports as tooling surface, and flags comments that
  contradict the code as defects to investigate.
- Do not leave dead code (unused functions, unreachable branches). If a helper
  isn't called, remove it.
- Do not rewrite existing code for style. Only touch code that is directly
  required by the task.
- Do **not** remove TODO comments unless they are implemented or fixed.
- Do **not** remove unrelated uncommented code.

## Documentation

- Keep committed docs self-contained. A reader should not need private plans,
  local notes, or another repository to understand the rationale.
- When controls, commands or checks change, update `README.md`.

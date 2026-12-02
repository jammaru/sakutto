# Instructions for AI coding agents

日本語: [AGENTS.ja.md](AGENTS.ja.md)

This file is for AI coding agents working in this repository. It complements [CONTRIBUTING.md](CONTRIBUTING.md); it does not replace an explicit request from the maintainer. When a request conflicts with these rules, surface the conflict instead of silently choosing one.

## Read before editing

Read the files that govern the area you are changing:

1. [README.md](README.md) for the product, privacy model, browsers, and supported features.
2. [CONTRIBUTING.md](CONTRIBUTING.md) for setup, branch, commit, PR, and CI conventions.
3. [`.github/pull_request_template.md`](.github/pull_request_template.md) before opening a PR.
4. [docs/TRANSLATING.md](docs/TRANSLATING.md) before touching UI copy or anything in `public/_locales/`.
5. [docs/CI.md](docs/CI.md) before changing workflows or test infrastructure.
6. [bench/README.md](bench/README.md) before changing translation performance, batching, rendering, or the engine.
7. The relevant note in `docs/design/` or `docs/dev/` before changing PDF layout, OCR, captions, model storage, permissions, or Firefox behavior.

Do not rely only on a summary of the request. Inspect the current code and the existing tests before designing the change.

## Product constraints that outrank convenience

- **Local-first privacy.** Do not send page text, selections, glossary entries, translations, credentials, personal data, or private documents to a remote service. Do not add telemetry, analytics, accounts, or hidden network calls.
- **No extra steps.** A change must not add steps for extension users or for development. The existing `pnpm install`, `pnpm dev`, `pnpm build`, `pnpm test`, and release flows must keep working unless the maintainer explicitly approves a different workflow.
- **Do not trade away usability.** Speed, memory use, model download size, first-run consent, offline behavior, and the reader's layout are product behavior, not implementation details.
- **Keep both browser paths in mind.** Chrome/Edge and Firefox do not expose identical extension APIs. CPU/WASM and WebGPU are both supported runtime paths. A Chrome-only or GPU-only proof is not enough when the change touches shared behavior.
- **Protect the licensing boundary.** Do not commit model weights, generated wllama output, secrets, or private fixtures. Do not rewrite the verbatim licence texts in `licenses/`.
- **Permissions are expensive.** Do not add a host permission, browser permission, or store-review surface without a clear need and an explanation in the PR.

## How to shape the work

- Search existing issues, PRs, docs, tests, and git history before proposing a fix. Do not revive an approach the maintainer already rejected without saying why this time is different.
- Keep one PR to one understandable change. Do not mix a bug fix with unrelated refactors, formatting, dependency updates, or renamed files.
- Make the smallest maintainable change that solves the root cause. Follow the surrounding style instead of introducing a parallel pattern.
- Do not disable tests, weaken assertions, broaden lint/format ignores, or hide a failure behind a narrower input.
- Do not change release versions, tags, store metadata, signing secrets, or release workflows unless the task is explicitly about them.
- Use public pages, committed fixtures, or original synthetic content for reproduction. Never paste private page content into tests, issues, PRs, screenshots, or logs.

## Baseline verification

The default local gate is `pnpm lint`, `pnpm format:check`, `pnpm typecheck`, and `pnpm test`, including for documentation-only PRs. Run `pnpm test:e2e` when extension behavior, browser integration, executable examples, scripts, or a content-script path changes; the fixture suite does not download the model. If a command cannot run locally, say exactly why in the PR instead of implying that it passed.

Do not use CI as the first signal. Run the relevant checks before opening or updating the PR, then treat CI as confirmation.

## Reproduce, fix, then prove it

A claim without evidence is not done. The proof required depends on the kind of change.

### Bugs

1. Reproduce the bug before editing. Record the browser, OS, runtime path (CPU or WebGPU), language pair, page type, and exact input when they matter.
2. Add or identify a regression test that fails before the fix whenever the behavior can be automated.
3. Fix the root cause, not only the visible symptom.
4. Re-run the failing case and the regression test after the fix. Check at least one nearby edge case that the fix could plausibly affect.
5. In the PR, show the before/after behavior and state the root cause plainly.

### User interface and user-visible copy

- Open the rendered UI; do not infer visual correctness only from component code.
- Verify English and Japanese when copy, layout, truncation, line wrapping, direction, or locale-dependent behavior changes.
- Put real before/after evidence in the PR. Side-by-side screenshots are the default for static UI; use a recording or precise repro steps for interaction.
- Keep text factual and calm. Do not add marketing claims, exclamation marks, or promises about speed.

### Performance and memory

- Measure before and after on the same machine, browser, input, and runtime path.
- Use an existing bench when one covers the path. Add a fixture or measurement only when the existing bench cannot observe the change.
- Report the command, input, runtime path, and before/after table in the PR. Include regressions or noise instead of hiding them.

### PDF and OCR

- Compare the same PDF, same page, same input hash, and same inspection conditions before and after.
- Prefer committed fixtures or public papers. A private PDF must never appear in the repository or PR evidence.
- Show the affected area, not only a numeric score. For layout regressions, use the PDF regression workflow in `docs/dev/pdf-arxiv-regression.md` when applicable.

### Refactors and library extraction

- Prove behavior is unchanged. Depending on the surface, use tests, e2e fixtures, package artifact comparison, or the same manual flow before and after.
- An extraction or repackaging must not require extension users or contributors to learn a new command or perform a new setup step.
- Keep package boundaries honest: no circular dependency, hidden global state, or public API that exists only because the extraction was difficult.

### Documentation

- Verify every command and file path you document, or mark it as unverified.
- Update the paired language file when one exists. Keep commands, file names, numbers, constraints, and links aligned.
- Do not translate or reformat licence texts.

## Multilingual work is part of the implementation

Sakutto has two separate multilingual surfaces:

1. **Extension UI catalogs** in `public/_locales/<lang>/messages.json`.
2. **English/Japanese documentation pairs** such as `README.md` / `README.ja.md`, `CONTRIBUTING.md` / `CONTRIBUTING.ja.md`, and `docs/TRANSLATING.md` / `docs/TRANSLATING.ja.md`.

For UI copy:

- Do not hard-code a new user-visible string in source. Add it through the catalog and the existing i18n path.
- Add, change, or remove a key in every catalog in the same PR. A partial catalog is not acceptable because a missing key can surface raw `__MSG_<key>__` text.
- Prefer locale-independent layout and logic. Branch on a language only when the browser, engine, or a documented language fact truly requires it.
- Preserve every `$TOKEN$`, its `placeholders` block, brand names, licence facts, model size, and revenue cap exactly as documented in [docs/TRANSLATING.md](docs/TRANSLATING.md).
- Machine-generated translations are drafts. Review tone, terms, placeholders, and facts before committing them.
- Run `pnpm i18n:check` and `pnpm test`; run `pnpm lint` and `pnpm typecheck` when source or locale registration changed.

For documentation:

- Edit both sides of an existing language pair in the same PR. If you are not confident in one language, say so in the PR instead of leaving the pair stale.
- Do not create a second explanation that contradicts the first. Keep one source of truth and link to it when possible.

## Self-review before opening a PR

Read the final diff as if you were the maintainer. Before opening or marking a PR ready, check:

- The diff contains only the intended change and no unrelated formatting or generated files.
- The root cause, design constraint, or user-visible reason for the change is written in the PR.
- Every test, lint, typecheck, screenshot, benchmark, or manual verification claimed in the PR was actually run in this change.
- The evidence is visible in the PR body, not hidden behind a collapsed section or left only in a local file.
- The PR includes a short command or steps a reviewer can use to try the change.
- Anything not tested is stated plainly.
- No personal data, private page content, access token, secret, or third-party text beyond a short permitted quotation is present.

## PR conventions for AI agents

- Use a plain English title that names the change. Do not use internal program names, automation labels, or category prefixes.
- Write the body in Japanese for this repository unless the maintainer asks otherwise. Keep it concise and use the repository's PR template.
- Do not use the PR body to advertise or name internal automation. If AI assistance is relevant, state it plainly once; the body should still be about the change and its evidence.
- Open a draft only when the work is genuinely incomplete. Do not use draft status as a substitute for missing verification.
- Treat CI and review feedback as part of the task. Investigate failures, fix what belongs to the change, and explain pre-existing unrelated failures with evidence.
- Do not merge, close, force-push over another person's work, or bypass review gates unless the maintainer explicitly instructs it.

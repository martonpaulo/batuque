# Project Working Agreements

## Project identity and policy

- Display name: `Batuque` (was `O Baque Virado`, [#38](https://github.com/martonpaulo/baque-virado/issues/38))
- Code name: `Batuque`
- Slug: `batuque`
- Identifier name: `batuque`
- Icon: `icon.svg`
- Benefit-first description: See and hear what each instrument plays in seven rhythms of Pernambuco, from maracatu to bregafunk, in short animated shows.
- Repository: `martonpaulo/batuque` (public), renamed from `martonpaulo/baque-virado` on 2026-11-25 ([#38](https://github.com/martonpaulo/baque-virado/issues/38)); GitHub redirects the old URLs and remote, so the links in the docs keep working. The owner's local checkout is `~/proj/batuque`
- Public identifiers: the domain `batuque.martonpaulo.com` (moved from `baquevirado.martonpaulo.com`, which 301-redirects to it with the same path and query, [#28](https://github.com/martonpaulo/baque-virado/issues/28)), the localStorage prefix `baque-virado:` and the `window.baque` page contract, kept unchanged so viewers keep their settings and the exporter keeps working
- Landing page: the site itself is the product, served by GitHub Pages at https://batuque.martonpaulo.com
- License: `MIT`
- Copyright: 2026 Marton Paulo
- Development language: English. One exception the owner set ([#38](https://github.com/martonpaulo/baque-virado/issues/38)): `README.md` is in Brazilian Portuguese, for readers who do not program.
- Product copy: Brazilian Portuguese only; dynamic copy lives in `src/copy.js` and, for a rhythm's own words, in its package under `src/rhythms/`; static copy in `index.html`; no localization.
- Branch policy: work directly on `main`; a branch only when the owner asks.
- Commit policy: the agent commits each verified change, signed, Conventional Commits.
- Push policy: automatic: push to `main` after the local `pnpm validate` passes. A cloud session pushes `main` too, only for a `runs: cloud` issue whose gates all ran there (the owner's choice, 2026-11-13: «continuar o trabalho em nuvem e terminar tudo por lá»).
- Cloud hand-off: on (owner, 2026-11-28): a cloud session also delivers the `[cloud]` Tasks of a split issue, on `cloud/<issue>` when it cannot push `main`.
- Cloud setup command: `bash scripts/cloud-setup.sh` (a cloud run's start).
- Product versioning: none; the site is continuously deployed and `build.txt` carries the deployed commit.
- Merge policy: merge commit
- Commit subject: a commit made for an issue ends with `(#<issue number>)`, never the pull request's.
- Delete branches after merge: enabled
- Release, signing, and secret-storage policy: not applicable: no releases, no signing, no secrets; every push to `main` deploys through the Deploy workflow.
- Interface paths: `index.html` by `node tools/render-stage.mjs` (dark), `styles.css` by `node tools/render-stage.mjs` (dark), `src/graphics.js` by `node tools/render-stage.mjs` (dark), `src/scope.js` by `node tools/render-stage.mjs` (dark), `src/lanes.js` by `node tools/render-stage.mjs` (dark), `src/readout*.js` by `node tools/render-stage.mjs` (dark), `src/score.js` by `node tools/render-stage.mjs` (dark), `src/title.js` by `node tools/render-stage.mjs` (dark), `src/controls.js` by `node tools/render-stage.mjs` (dark), `src/word-fade.js` by `node tools/render-stage.mjs` (dark), `src/rhythms/*-graphics.js` by `node tools/render-stage.mjs` (dark), `src/rhythms/*-background.js` by `node tools/render-stage.mjs` (dark), `src/rhythms/*-backdrop.js` by `node tools/render-stage.mjs` (dark)
- Quick check: `pnpm lint`
- Skills baseline revision: `4ba75dbb9f6875449054f546858e675e09896528`
- Skills baseline applied: `2026-11-13`

Change an identifier or policy recorded above only through an explicit task describing the migration and its effects.

## Route map

Before editing under a path, read the file its row names. A module with rules of its own keeps them in its own `AGENTS.md` of at most 150 lines, beside a `CLAUDE.md` symlink, and has a row here; this file stays at most 200 lines.

| Path      | Read first        |
| :-------- | :---------------- |
| `src/`    | `docs/product.md` |
| `sounds/` | `CREDITS.md`      |
| `tools/`  | `README.md`       |
| `lab/`    | `lab/README.md`   |

## Instruction hierarchy and sources of truth

- Follow the direct task, the most specific scoped instructions, this file, then general agreements. Read applicable instructions before editing.
- Code is evidence of current behavior, `AGENTS.md` is normative for process, and an approved specification for desired behavior. Expose divergence among them; never resolve it silently.
- When two sources disagree (issues, comments, this file, the agent's memory, the owner's current instruction), a newer trusted statement is the recommended side, never the decided one. Ask the owner before acting on either side and record the answer in the newer issue; `skd-agent-context-validation` owns the precedence.
- Keep one canonical source per rule, as the `skd-project-standards` skill's `references/documentation-standard.md` defines; issues, code and tests cite a rule's ID, never its text.
- Do not turn analysis, research, or a read-only audit into implementation without authorization.
- The owner calls `issue-*`, `project-*` and `bench-checkpoint` by name; every other skill is internal: offer one in plain words, never by name.
- Be direct and evidence-based: state assumptions, risks, tradeoffs, blockers. Ask only about a material decision you cannot discover safely; otherwise make explicit, reversible assumptions.
- Give concise progress updates during long-running work.

## Long-running operations

Long-running work follows the `skd-project-standards` skill's `references/long-running-operations.md`. A delegation brief states its concurrency budget; without one, the delegated agent spawns no sub-agents. Delegate only bounded, independent work that cannot race on shared writes; the parent keeps scope, verification and every mutation.

## Before editing

1. Check Git status and the current branch.
2. Search for the behavior, callers, tests, contracts, and nearby patterns; read only the chunks the change needs.
3. Distinguish verified facts, reasonable inferences, and unknowns, and define the source of truth before changing data or state.
4. When the project records an upstream or reference project, consult it before planning. When
   this project solves the problem differently, document the divergence and its reason.
5. Make a short plan only for complex, risky, ambiguous, or multi-file work.

## Scope, reuse, and implementation

- Decide small choices (defaults, which sounds, colours) without asking the owner (2026-11-30).
- Before showing anything to the owner, check the felt tempo against the genre (the owner limit in `docs/product.md`, D17) and how real the sounds are (2026-11-30).
- Preserve behavior outside the task and unrelated or uncommitted user changes.
- Follow the patterns this project already repeats. When a change would break a recorded pattern or establish a new one, stop and ask first, naming the existing pattern, the proposed one, and why the existing one does not fit.
- When a change sets or fixes a pattern, the same delivery adds the cheapest automatic check that guards it: a lint or type rule, a test over the repository, a gate script. A check larger than the fix becomes its own issue, linked from the change ([martonpaulo/skill-deck#732](https://github.com/martonpaulo/skill-deck/issues/732)).
- Prefer the smallest correct, readable, reversible solution that is cheap to operate.
- Keep one owner and one source of truth for each business rule, state, default, and copy value, outside presentation and adapter layers. Derive values instead of storing synchronized copies; model invalid states explicitly.
- Deliver large changes in reviewable, executable increments. Implement errors, states, accessibility, and tests with the behavior.
- Never return a success-shaped default (zero, an empty list, `ok`) for a value that failed or is missing; show or raise the failure. A result that is really empty stays empty ([#758](https://github.com/martonpaulo/skill-deck/issues/758)).

## Data, security, and destructive operations

- Distinguish canonical data, reconstructible cache, transient state, and preferences. Persist or synchronize only data that must survive or cross devices; a cache never becomes a source of truth.
- Use stable application-owned identifiers, and validate data at input and persistence boundaries.
- Change a relational schema only through an explicit, tested, versioned migration, never manually in production. Use transactions or atomic writes when partial failure could leave inconsistent state.
- Request only necessary permissions and scopes. Keep credentials, keys, signing material, personal data, and sensitive payloads out of the repository and logs.
- Use structured subprocess arguments and validate destinations, redirects, and untrusted inputs.
- Apply the `skd-project-standards` skill's `references/security-standard.md` to every change, plan and audit that touches a surface it covers; `docs/security.md` records each item's answer.
- Resolve an exact target before deletion, overwrite, interruption, or another hard-to-recover action. A clear request authorizes its exact resolved operation; ask again when the target is ambiguous, loss is difficult to recover, or effects exceed the named scope.
- Prefer recoverable deletion. Never perform broad cleanup without explicit authorization. Never force-push, except to purge sensitive data from a remote branch's history, on the owner's approval of that exact push, as the `skd-github-publishing-conventions` skill's section 2 defines.

## Product interface and accessibility

- Prefer native platform components and established patterns; custom UI must provide clear product value.
- Before changing an interface, a style, or a visual asset, name what the product should communicate and how it should feel, from the product definition and brand decisions, and judge visual and copy choices by that intent. When none is recorded, state the one you infer and ask before a consequential visual change.
- Define the layout and the loading, empty, error, disabled, and destructive states that apply. Include keyboard navigation, focus, screen-reader labels, scalable text, contrast, and non-color status cues in the same change. The recorded exception: the stage animates the same for every viewer and keeps no reduced-motion path; Pause stills it (the owner's request, D53 in `docs/decisions.md`, [#78](https://github.com/martonpaulo/batuque/issues/78)).
- Build every interface to the `skd-project-standards` skill's `references/interface-standard.md`; an explicit owner request to do otherwise wins and is recorded where this project records decisions.
- Before showing an interface change to the owner, compare it side by side with its reference and take its sizes and colours from that reference, measured, as the `skd-project-standards` skill's `references/reference-comparison.md` defines. Interface reference: the app's own approved look: the live site as of commit `74da98a`, approved 2026-11-13.
- Accessibility evidence: the view code, reviewed in each change; `docs/product.md` records the accepted gap under `## Accepted evidence gaps`. Manual screen-reader passes are not run and never block completion, as the `issue-capture` skill defines ([martonpaulo/skill-deck#266](https://github.com/martonpaulo/skill-deck/issues/266)).
- Keep visible copy centralized and localized. Keep expensive work out of render paths and hot loops. Measure before claiming a performance problem.

## Code, comments, and documentation

- Write code, comments, commits, filenames, tests, configuration, and developer documentation in English; product copy follows the localization strategy. Write human-facing English in plain international English that non-native readers understand: precise verbs, no idioms, short sentences.
- Prefer clear types and simple control flow.
- Comment non-obvious constraints, linking official documentation when a workaround must stay visible.
- Update the smallest canonical documentation section when a durable contract changes; never create empty documentation.
- A divergence answer goes in the newer issue's Clarify. A decision that changes a durable rule rewrites the document that owns it, which keeps only the current rule with a short `#N` link, and adds one row to the `## Decision index` of `docs/decisions.md`, the only home of decision history. An ADR is the owning document only for architecture. No issue, wiki page or long-lived comment serves as a decision register.
- Each limit the owner sets is one row of the product definition's `## Limits the owner set`, in the same commit; a relaxed limit keeps its row as «replaced» ([martonpaulo/skill-deck#738](https://github.com/martonpaulo/skill-deck/issues/738)).
- README: the recorded `Display name` is the H1. Links to the live project are allowed. The rest
  follows the `skd-project-standards` skill's `references/public-surface-style.md`.
- Every fenced code block you create or materially edit has an explicit language identifier.
- Never mark an API, a flag or a behaviour `implemented` without running it. Fix or drop a broken script; never ship it documented as working.
- Every issue or pull request reference in Markdown prose is a link to the issue's URL; code,
  quoted lines and quoted commit subjects stay as written. The `project-setup` skill's
  `assets/issue_links.py` checks it in the gate.
- Preserve third-party licenses and notices in `NOTICE.md`. Maintain `CHANGELOG.md` when the project has public releases.

## Durable project learning

At wrap-up, propose recording a learning only when it is verified, specific to this project, likely
to recur, and not already recorded, as the `skd-project-standards` skill's `references/durable-learning.md`
defines. A command that failed twice for the same cause qualifies: record the cause and working form.
End each finding, here or in `martonpaulo/skill-deck` for one about Skill Deck itself, as
`skd-github-publishing-conventions` section 15 defines.

## Output shape and asking the owner

Shape every message and ask the owner as Skill Deck's global rules define (`global/AGENTS.md`, which `skd sync` links into every agent); the four kinds of request are in the `skd-grilling` skill's `references/attention-cards.md`. Do every action your tools allow instead of handing it to the owner; hand over only what the owner alone can do, as those rules list.

## Configuration and repository hygiene

- Ignore secrets, local environments, logs, caches, and build output. Keep `.env.example` with every variable and a safe placeholder, and secrets only in the platform's secure store. Nothing new in `~` (`project-layout.md`).
- Add CI, dependency updates, release workflows, and signing only when distribution or risk requires them.
- The Validate workflow has no `pull_request_target` trigger and reads no stored secret, so it runs on a fork; the `validate-trust` check of `check_repository_conventions.py` fails either ([martonpaulo/skill-deck#801](https://github.com/martonpaulo/skill-deck/issues/801)).
- Workflows: `deploy.yml` (`Deploy`) and `validate.yml` (`Validate`). A workflow added outside the `project-setup` skill's `references/ci-pipelines.md` is a recorded exception. A Node repository's `validate` script runs exactly what CI runs. Do not add an image-optimisation bot.
- The agent rules live in `AGENTS.md`, the one real file; `CLAUDE.md` is a symlink to it. Do not create `GEMINI.md`, `.gemini/rules/agents.md`, or any other alias, and never commit `.claude/settings.local.json`.
- Change the repository `homepage` only as the `project-setup` skill's `references/github-settings.md` describes.

## Tests and validation

- Add or update focused tests for changed behavior, regressions, persistence, migrations, security, and critical accessibility, at stable seams.
- Every test, fixture, example and demo or default data holds synthetic data only: no real person's name, address, email, username or account, least of all the owner's. Person-shaped data comes from one shared list in the project, in its order; add a person there, never at the call site.
- With more than one gate, choose them with the gate selector (the `project-setup` skill's `assets/gates.py`, rules in `gates.json`): it prints the gates the changed paths need, cheapest first, and every gate for a path no rule names; CI uses the same selector.
- Run the smallest check while iterating. Before each commit, run the full suite and repository validation when the full suite takes about 90 seconds or less; otherwise run the suites that cover a change or list its directory, let CI run the full suite, read its result before reporting done with the `skd-github-publishing-conventions` skill's `scripts/ci_result.py <sha>`, and require zero failures and zero warnings. Use a real integration only when local tests cannot prove the contract.
- When a change alters behavior, run the real application with its native diagnostics and observe the changed behavior. Green tests are not seeing it run.
- Before investigating or reporting a suspected defect, read `docs/answered-suspicions.md`; after measuring one that is not a defect, add its row there, as the `project-setup` skill's `references/product-definition.md` defines.
- Report skips, blockers, residual risk, what was verified manually, and what remains unverified.
- A piped check reports the last command's status: `npm run lint | tail -3` exits 0 when lint fails. Run a gating check unpiped or with `set -o pipefail`. A check whose exit code you did not observe has not run.
- Local browser tests follow the `project-setup` skill's `references/browser-test-harness.md`.
- Repository-wide rules live in one discovery-based checker that accepts `--root` and is tested over fixtures, never in scattered one-off scripts.
- The gate runs unchanged copies of the `project-setup` skill's `assets/text_check.py` (no invisible character, every relative link and anchor resolves, a long `docs/` file opens with a Contents list) and, with shell suites, `assets/run_suites.sh` (an unknown command fails, GNU grep first, `VERBOSE=0|1` the one output switch); the `text-check` and `suite-runner` rules of `check_repository_conventions.py` check both ([martonpaulo/skill-deck#797](https://github.com/martonpaulo/skill-deck/issues/797)). In shell, no backslash escape in a `grep` pattern, no `$?` read after a pipeline, and no numeric compare of captured output before checking it is a number.
- With code, the gate runs an unchanged copy of the `project-setup` skill's `assets/dry_check.py` over a root `dry-check.json`: no new magic value, repeated block, twin rule without an owner, or rule written in a second document; its counts only go down (`references/dry-checks.md`, the `dry-gate` rule, [martonpaulo/skill-deck#722](https://github.com/martonpaulo/skill-deck/issues/722)).

## Artifacts and processes

- Temporary is the default; retention is an explicit exception. Remove only temporary files the current task created, keeping deliverables and failure evidence, never pre-existing artifacts, fixtures, baselines, or logs, and never version caches, logs, coverage, or build output.
- Stop only processes the session started, never the user's pre-existing ones.
- Keep one local server, on port `8010`; reuse it instead of starting another (2026-11-30).

## Git and releases

- Follow the recorded branch, commit, push, and version policies; leave unrelated changes untouched.
- Use English Conventional Commits, one per concern: `feat: add the export button (#54)`.
- Before a commit, push, published text or release upload, apply `skd-github-publishing-conventions` section 2.
- If commit or push fails, report the exact failure.
- Under direct push to the default branch, a red default branch is fixed at once by a new commit, never left for later.
- A green Validate proves the tests, not the deployment. A change to the site is delivered, and its issue closed, only once the Deploy run that holds its commit is green or the live `build.txt` holds that commit or a later one of `main`: `git merge-base --is-ancestor <sha> "$(curl -fsS https://batuque.martonpaulo.com/build.txt)"`. The workflow tries a failed deployment again twice; one that still fails leaves the open issue «Deploy red on main at `<commit>`», which the next green deployment closes ([#70](https://github.com/martonpaulo/batuque/issues/70)).
- Close a `completed` issue with the closing comment `skd-github-publishing-conventions` defines.
- Release or change a version only when the task and recorded policy authorize it, through `project-release`.

## Completion report

Lead with the outcome, in the output shape, and include:

- what changed and why, and the files touched;
- validation commands and results, with warnings, skips, and remaining risks;
- what running the application verified, and what remains unverified;
- each change to the owner's real state, and its restore with the diff result;
- each issue closed, with the resolving commit its closing comment names;
- each issue opened in the run;
- temporary artifacts kept or removed, commit, branch, push, and worktree status.

## Project commands and patterns

- `pnpm serve` serves the site at <http://127.0.0.1:8000>; `pnpm validate` runs exactly what CI runs.
- Keep the voice order of `src/rhythms/maracatu.js` (`VOICE_ORDER` in `src/music.js`) and `hash` (`src/util.js`) stable: they seed the per-hit
  sound variation, and `tests/` pins their values.
- Phones (`max-width: 899px`) show the reel alone, a tap plays or pauses, and fetch only the default samples.
- Sound, notes, score, wheel and lanes depend only on the show position; the background also on the
  frames before it (`docs/product.md`, Constraints).
- Each rhythm is one package in `src/rhythms/` (the engine reads it; nothing else names its voices, patterns or scenes); each has its path `/<id>/`, and `/<id>` answers 301 to it (`ROUTES` in `src/rhythms/index.js`; `tools/build-site.mjs` writes one `<id>/index.html` per path at deploy time, and a rhythm with no package yet gets a page saying its show is being prepared), `?ritmo=<id>` redirects to it, and the selector, at the bottom of the left column under the Roteiro, shows only with two or more ([#18](https://github.com/martonpaulo/baque-virado/issues/18), D13 and D52 in `docs/decisions.md`). The template pages (`/privacy/`, `404.html`) and `/.well-known/security.txt` are written by `tools/template-pages.mjs` from `product.json`; a title joins its parts with `|` ([#102](https://github.com/martonpaulo/batuque/issues/102)).
- Dynamic copy lives in `src/copy.js` and the rhythm packages, colours in `src/theme.js` mirrored by `styles.css`.
- The cloud cannot download from Freesound: CC0 recordings are fetched on a computer of the owner into `cloud/sound-library/`, which Git ignores ([#124](https://github.com/martonpaulo/batuque/issues/124)). `.gitignore` ignores a WAV outside the top of `sounds/`, so add it with `git add -f`.
- Parallel cloud runs on one branch run `git pull --no-rebase` before each push, merge commits only, and never force-push.
- A show's sound is measured before the owner listens, with the sound lab (`lab/`, method and learnings in `docs/research/sound-lab.md`): render through the page, compare with the owner's references in `docs/research/references.md`, and send the owner the rendered audio. Only the owner names a reference; a rhythm's four references weigh the same. At most two rhythm agents measure at once.

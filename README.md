<p align="center" dir="ltr">
  <b>English</b> ·
  <a href="README.zh-CN.md">简体中文</a>
</p>

<p align="center">
  <img src="icon.svg" width="72" height="72" alt="dsh-cobweb">
</p>

<h1 align="center">dsh-cobweb</h1>

<p align="center">
  Theory, cases, and project decisions → <strong>one derived network</strong><br>
  <sub>DeepSeek Harness plugin · project-first memory · read-only cases and theory · 4 tools · native five-page panel</sub>
</p>

<p align="center">
  <a href="https://github.com/Lime634/dsh-cobweb/actions/workflows/ci.yml"><img alt="CI" src="https://img.shields.io/github/actions/workflow/status/Lime634/dsh-cobweb/ci.yml?branch=main&style=flat-square&label=CI"></a>
  <a href="https://github.com/Lime634/dsh-cobweb/releases"><img alt="Release" src="https://img.shields.io/github/v/release/Lime634/dsh-cobweb?style=flat-square"></a>
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/github/license/Lime634/dsh-cobweb?style=flat-square"></a>
  <a href="package.json"><img alt="Node >= 20" src="https://img.shields.io/badge/node-%E2%89%A520-339933?style=flat-square"></a>
  <a href="https://www.deepseek.com/harness/"><img alt="DeepSeek Harness plugin" src="https://img.shields.io/badge/DeepSeek%20Harness-plugin-4b6bfb?style=flat-square"></a>
</p>

dsh-cobweb is a DeepSeek Harness (DSH) plugin for **project-first agent memory**. A project's own `<project root>/cobweb/` is an OKF v0.3 extension that agents read and maintain while changing the project. Around it, the plugin keeps a local OKF library of theory packs, a read-only case corpus, and user-level notes, and connects the three through declared data plus derived views:

- **Theory** (`~/okf-lib/packs/`, read-only): OKF concept packs pinned by content digest.
- **Cases** (`~/okf-lib/cases/`, read-only): legacy cases in packs plus a new OKF case package format with a verbatim-quote `annotations` sidecar.
- **Project** (`<project root>/cobweb/`, writable): seven concept types, structured `Decision` fields, anchors, `basis.json`, and `influences` that cite theory and cases.

The network is not a separate graph store. Edges are derived from declarations (`influences`, `implements`, `superseded_by`, `anchors`, shared `question_key`) and from user-level overlay notes; nothing is ranked automatically and nothing is called "better" without recorded evidence.

> **0.3.1 is released** — npm [`dsh-cobweb@0.3.1`](https://www.npmjs.com/package/dsh-cobweb) (bare name, owned), GitHub tag [`v0.3.1`](https://github.com/Lime634/dsh-cobweb/releases/tag/v0.3.1), and the [personal DSH plugin index](https://lime634.github.io/dsh-cobweb/market/) (live); DSH.SO submission is queued for review. The old scoped [`@lime634/dsh-cobweb@0.3.0`](https://www.npmjs.com/package/@lime634/dsh-cobweb) and old name [`@lime634/dsh-scribe`](https://www.npmjs.com/package/@lime634/dsh-scribe) (0.2.1 / 0.0.0-stage) are deprecated — use `dsh-cobweb@0.3.1`. 0.3.1 only changes the package name and docs; features match 0.3.0. See [Install](#install).

## Renamed from dsh-scribe

On 2026-12-19 the project was fully renamed from `dsh-scribe` to `dsh-cobweb`. The old `dsh-cobweb` prototype (an earlier, abandoned project) was moved aside to `dsh-cobweb-old-20261219` and is not part of this codebase. One-version compatibility is kept where existing sessions or clients may depend on old names:

| Surface | 0.3.1 |
|---|---|
| Package | `dsh-cobweb` (bare name since 0.3.1); `@lime634/dsh-cobweb@0.3.0` and old name `@lime634/dsh-scribe` are deprecated |
| Command | `/cobweb` primary; `/scribe` kept as a one-version alias to the same handler |
| Tools | `cobweb_find`, `cobweb_show`, `cobweb_write`, `cobweb_check`; `scribe_ask` / `scribe_show` kept as one-version aliases |
| State directory | `~/.local/state/dsh-cobweb` (old `dsh-scribe` fallback read only) |
| Environment | `DSH_COBWEB_*` primary; old `DSH_SCRIBE_*` variables are read only as fallbacks |
| Generated-by | `dsh-cobweb/<version>` |
| HTTP header | `x-scribe: 1` kept; prompt-section ids `scribe:library` and `scribe:library-map` kept |
| Removed names | `/scribe run`, `scribe_list`, `scribe_lint`, `scribe_case`, `scribe_build`, `scribe_fill`, and the six acceptance tools are not registered |

`/blueprint` now keeps only `lint`. See [CHANGELOG.md](CHANGELOG.md) for the full 0.3.x delta (0.3.1 is a package-name/docs patch).

## Contents

- [What it does](#what-it-does)
- [How the three objects coordinate](#how-the-three-objects-coordinate)
- [Project knowledge web](#project-knowledge-web)
- [Cases](#cases)
- [Theory](#theory)
- [Retrieval and agent tools](#retrieval-and-agent-tools)
- [Panel](#panel)
- [Commands](#commands)
- [HTTP endpoints](#http-endpoints)
- [Install](#install)
- [Configuration and state](#configuration-and-state)
- [Validation status](#validation-status)
- [Boundaries](#boundaries)
- [Documentation](#documentation)
- [License](#license)

## What it does

- **Project web.** `<project root>/cobweb/` records what the project is, how it is built, its contracts and procedures, constraints that must not break, and *why* decisions were made. Agents read and write it through the four `cobweb_*` tools.
- **Per-turn project map.** A prompt section injects the web's entry point and concept titles (about 200 tokens by default), not concept bodies. A project with markers but no web yet gets a one-line instruction to build one.
- **Read-only cases.** Twelve legacy cases in packs are joined by a new `<library>/cases/<id>/` OKF package format (snapshot files under `assets/src/`, anchors into source, `case.md` with structured decisions). `annotations.json` supplies inferred `question_key`s, anchors, and alternatives with verbatim quotes; it never overwrites a case or changes its trust tier.
- **Theory with digests.** Local OKF packs keep their concepts, sources, and trust tiers. Decisions pin the theory version they actually used (`pack@digest`); a stale or missing version is shown, not silently rewritten.
- **One lexical search.** Project concepts, case decisions/anchors, and theory nodes are searched by the same implementation and returned as three buckets. `cobweb_find` points at cards; `cobweb_show` opens a slice.
- **Native panel.** The right-sidebar panel has five pages — Project (orange, writable), Cases (green, read-only), Theory (blue, read-only), Search, and Relations — and opens on the current project when there is one.
- **No acceptance, no automatic judgment.** There are no reports, gates, sign-offs, scoring cards, or project workflow. `cobweb_check` validates structure, not truth; no feature chooses a "best" option or ranks cases as better.

## How the three objects coordinate

| Object | Where it lives | Who writes it | Identity |
|---|---|---|---|
| Theory | `<library>/packs/**` (OKF) | Library ingest and human confirmation; the project network only reads it | `theory:<pack>@sha256:<digest>/<rel>` |
| Case | `<library>/packs/*/cases/*.md` (legacy) or `<library>/cases/<id>/` | Read-only for agents; a person freezes/registers a case with `/cobweb case freeze\|add` | `case:c-<10hex>` plus `#dN` / `#aN` anchors |
| Project | `<project root>/cobweb/` | `cobweb_write` and `/cobweb project …`; `basis.json` holds the pins | `project:p-<uuid>`, anchors `#aN` |

**Declared links.** A project `Decision` carries `question_key`, `options`, `choice`, `why`, `influences[]`, optional `alternatives`, `outcome`, `review`, and `decided_at`. Each influence names a node (`theory:` / `case:` / project concept), a role (`decisive` / `constraint` / `option` / `framing` / `post_hoc`), an effect, and evidence; a `decisive` influence additionally requires a counterfactual and evidence. Anchors (`at: path#Lx-Ly` or a symbol) bind a concept or decision to real code or documents, and `implements` connects a concept to an anchor.

**What counts as influence.** Only `influences` count. A `refs` citation, a search hit, or an opened page does not. `activity.jsonl` records what was read or searched; overlay notes and edges live under the user's state directory and are never written into the project, evidence, or `basis.json`.

**What the network derives.** The relation page and `/okf/net/graph` build an ego view around a root (current project, case, theory, or pack) at depth 1–4. Edges cover evidence (`influences`, `implements`, `superseded_by`), citations/navigation (refs and links), inferred relations, and personal overlay edges. `same_question` edges are computed only when citations/navigation are enabled; there is no persisted graph index, no global force-directed graph, and no `derived_from` edge in this version.

**A typical loop.** Before changing architecture, an agent searches (`cobweb_find`), opens the relevant decisions and cases (`cobweb_show`), and checks constraints. When it makes a choice, it writes a `Decision` with the question key, the options it actually considered, the choice, and the theory/case/project nodes that constrained or framed it — leaving what it does not know empty. After the work, it updates the affected concepts and anchors. A person can freeze a case about the work and add it to the library.

## Project knowledge web

`<project root>/cobweb/` is an OKF v0.3 extension (`okf_version: "0.3"`, `cobweb_version: "0.1"`) with seven concept types:

| Type | Answers |
|---|---|
| `Overview` | What is this project, and where do I start? |
| `Architecture` | What are the main parts and how do they fit? |
| `Element` | What is one concrete component, directory, or data object? |
| `Interface` | What contract does a part expose or consume? |
| `Procedure` | How do we do a recurring task? |
| `Constraint` | What must not break, and why? |
| `Decision` | What did we choose, what else was considered, and what influenced it? |

Every concept has `type`, `title`, `description`, `generated: { by, at }`, optional `paths`, `refs`, `sources`, `tags`, `status`, `verified`, and `anchors`. `paths` must exist inside the project; refs may point at library packs, theory/case/project nodes, or URLs. Writes rebuild root and directory `index.md` files and append to `log.md`; `cobweb_write` validates paths, anchors, refs, Decision fields, and `influences` before writing anything.

`cobweb/basis.json` is the one non-concept reserved file: project identity, name, theory pins, and optional public fields. With no git repository or public URL available, the identity is a random `project_id` plus content digests; `git` and `public` are null. A project can be registered in user state, bound to sessions, and listed and switched with `/cobweb project init|status|list|use`.

Writes are serialized per project, use read-modify-write with optimistic `if_match`, and reject stale updates with `E_CONFLICT`. A failed validation writes nothing. Decisions are append-only: `cobweb_write` refuses to remove or change the type of a `Decision`; corrections should create a new decision and mark the old one `deprecated` with `superseded_by`. Editing an existing decision in place only produces `W_DECISION_CHANGED` and can leave prose and fields contradictory. `if_match`, `E_CONFLICT`, and the `decisive` field checks work; the tools validate shape, not truth.

## Cases

Two read-only generations coexist:

- **Legacy cases** stay untouched in `<library>/packs/*/cases/*.md` (12 cases; four carry six decisions total, the ui-design pack has eight cases with no decisions). Their IDs are derived from `legacy:<pack>/<rel>`.
- **New case packages** live at `<library>/cases/<id>/` with `index.md`, `case.md`, and `assets/src/**`. `case.md` has a `case_id`, frontmatter decisions, failures, checks, anchors, `sources`, and a `snapshot` listing copied files and a fingerprint. Anchors point into copied sources, so a case keeps its evidence even if the library moves.

`<library>/cases/annotations.json` is an inferred sidecar for the legacy 12: 35 `question_key` entries, 40 anchors, and 6 decisions' options/alternatives, each with a verbatim quote and `inferred: true`. It does not enter declared evidence, `basis.json`, or trust tiers; the panel shows declared and inferred columns separately.

A person creates cases with:

```text
/cobweb case freeze <source> [--case draft.md] [--id c-…] [--linked] [--source-url <url>] [--include <relpath>]…
/cobweb case add <external-dir> [--case file]
/cobweb case list
/cobweb case check
```

`freeze` copies anchor and source targets into `assets/src/`, rewrites paths, computes the snapshot fingerprint, writes `status: draft`, removes any old `verified`, validates in a temporary directory, and only then renames it into place. `--linked` copies nothing: anchors must be URLs and the draft must carry a non-local source. `add` only registers an already-built external case directory in user state. `list` and `check` are read-only. `case new` (draft from scratch) and bulk import are not implemented.

## Theory

Theory is a local OKF library (`~/okf-lib` by default, multi-library capable): packs under `packs/`, each with concepts, `index.md` files, `log.md`, `sources`, `generated`, and optional human `verified` records. Ingested concepts start as `draft` and only a human confirmation promotes them to `stable`; trust tiers are derived from current records. Retrieval is lexical and shared with the project web; an optional dense layer can be merged when `@huggingface/transformers` is installed.

Decisions pin the theory node by `pack@sha256:<digest>/<rel>`. A changed pack does not rewrite old decisions; the panel and `check` report a stale or missing version, and `cobweb_show` still shows the current text with a note that the pinned version has changed. Blueprints are no longer a knowledge layer: three existing blueprints stay read-only, are excluded from the graph, search buckets, and `basis`, and `/blueprint` only runs `lint`.

## Retrieval and agent tools

Four tools are registered for models, plus two aliases kept for one version. All accept an optional `library`; the `cobweb_*` tools accept an optional `root`. Unknown parameters are `E_ARGS`; `generated`, `verified`, and `at` cannot be passed. No tool calls a model, pops a confirmation dialog, or writes a sign-off.

| Tool | Purpose |
|---|---|
| `cobweb_find` | Search project, case, and theory buckets; returns hit cards (title, ref, trust, version, matched field, anchor), not bodies. `scope` = `all` (default) / `project` / `case` / `theory`; filters `family`, `question_key`, `kind`; `include_inferred`; `top` per bucket (default 10, max 30). Empty `query` lists items only with a narrowing filter or scope. |
| `cobweb_show` | Open one node or slice: project concept, project anchor, case overview/failures/checks, case decision `#dN`, case anchor `#aN`, theory node. `section` is a heading or `L<a>-L<b>`; `max_chars` defaults to 2000 (200–8000). Returns declared edges, warnings, and an explicit truncation note. |
| `cobweb_write` | Create, update, or remove a project concept; validates all fields, maintains indexes/log/`basis.json`, and returns the post-write structural check. Omitted fields are kept, `[]` clears, `null` is rejected. `if_match` gives optimistic concurrency. |
| `cobweb_check` | Read-only structural check for `project` (default), `case`, or `all`, plus data readiness counts and gaps. `ok: true` means no `FAIL` in that scope, not that content is true or useful. |
| `scribe_ask` | One-version alias: `cobweb_find` restricted to case + theory. |
| `scribe_show` | One-version alias: `cobweb_show`, also accepting the old `{slug, file}` form. |

`cobweb_find` and `cobweb_show` append user-level `activity` entries (read/search events, never influence); `cobweb_check` writes nothing. `find` scores by the same IDF/coverage implementation as `/cobweb ask`, with title, tag, description, and body weights; it does not rank across buckets and does not judge content.

The plugin registers one bundled skill, `cobweb`, covering the web format, decision rules, the four tools, OKF provenance rules, and what is explicitly out of scope.

## Panel

The native panel is one hand-written browser module (no build step). It registers a right-sidebar tab, a full-width session view, and a composer chip; it no longer embeds `/okf/dash` or the old three-view library panel.

- **Project (orange, writable):** project header, decision timeline with options/choice/why, influences, alternatives, outcome and review (missing fields show “not recorded”), methods and anchors, declared-vs-consulted basis, data readiness, health/drift warnings, recent activity, and a copyable prompt to evaluate and update the web. The prompt never calls a model or produces a score.
- **Cases (green, read-only):** list and filters, overview, decisions, failures, checks, anchors and slices, same-question and adjacent-question groups, declared vs inferred `question_key`, overlay notes, and a jump to the relation page.
- **Theory (blue, read-only):** packs, concept index, role counts, details with sources/trust/digest, which decisions adopted the node and in which role, stale-digest notice, overlay notes, and library management (status, actions, check, retrieval eval, catalog, download, recall, library switch) over `/okf/lib/*`.
- **Search:** one query across the three buckets, with scope and filters; same `question_key` groups sit side by side; no score is displayed; matched field, anchor, trust, and version are shown. Empty results and out-of-vocabulary queries give a next step.
- **Relations:** ego-derived view from `/okf/net/graph`, depth 1–4, edge switches for evidence, citations/navigation, inferred, and personal edges (evidence only by default), node expansion for anchors and case decisions, a layered list plus SVG plus an edge list for keyboard/screen-reader use, evidence/author/time/path details, and overlay add/remove. `aligns_with` edges require evidence; `related` may be personal. Limits: 80 nodes/160 edges, no global force-directed graph, no timeline replay; `role`/`question_key` filters exist server-side and in Search, not as Relation-page controls.

Readable strings live in `zh`/`en` dictionaries; data values are not translated. Styles use the shared `--sb-*` semantic tokens and `aria-*` current-state attributes. The panel only writes user overlay; project, case, and theory writes go through tools or commands.

## Commands

`/cobweb` (default `status`); `/scribe` is the same handler for one version. `/blueprint` keeps only `lint`.

| Command | Action |
|---|---|
| `/cobweb ingest <file\|url> [--span] [--export] [--title T] [--out dir]` | Extract a document or URL into the library (the only path that calls a model) |
| `/cobweb ask <topic>` | Search packs lexically; records a library `influence.jsonl` + `activity.jsonl` event |
| `/cobweb eval [--verbose\|--baseline]` | Fixed 36-question retrieval evaluation |
| `/cobweb map` | Rebuild the library map file |
| `/cobweb lint [deliver]`, `/cobweb verify <path>`, `/cobweb why <path>` | Library output bundle checks and human confirmation |
| `/cobweb viz [pack\|cobweb\|produce] [--out file]` | Render or return a tree view; never writes render output into the project |
| `/cobweb lib …` | Library management (show, catalog, check, act, notes, eval, …) |
| `/cobweb project init\|status\|list\|use` | Create/update `basis.json`, inspect readiness/basis, list registered projects, bind the current session/default project |
| `/cobweb case list\|check\|freeze\|add` | Case discovery/checks and freeze/register (see [Cases](#cases)) |
| `/cobweb link\|note\|pin\|unpin …` | User-level overlay only (`human:<userName>`); never changes project, evidence, or `basis` |
| `/blueprint lint [pack]` | Legacy read-only lint; `build`/`fill`/`case` report that they are retired |

## HTTP endpoints

Routes are registered only when a DSH web host exists. `/okf/net/*` requires `x-scribe: 1`; missing header → 403. `GET` is read-only; `POST /okf/net/overlay` is the only write.

| Route | Purpose |
|---|---|
| `GET /okf/net` | Service info |
| `GET /okf/net/state` | Current project/candidates/bindings, library and case summary |
| `GET /okf/net/project` | Project header, decisions, anchors, basis, readiness, health, activity |
| `GET /okf/net/case?ref=` | Case overview/decisions/anchors (records activity) |
| `GET /okf/net/theory?pack=\|ref=` | Theory pack/node detail (records activity) |
| `GET /okf/net/search` | Unified three-bucket search with filters (records activity) |
| `GET /okf/net/graph` | Ego graph for a root, depth, edge switches, limits |
| `GET /okf/net/anchor?ref=` | Anchor slice |
| `POST /okf/net/overlay` | Add/remove overlay edges/notes/pins (16 KB body limit; server sets `human:local`) |

`/okf/lib/*` serves library management (state, show, catalog, ask, concept, eval, dashboard, check, act). `/okf/dash` remains for one version as a deprecated old dashboard; the client no longer references it. `/okf/viz/*`, `/okf/sample`, and `/okf/tokens.css` are retained. Routes for reports, projects, artifacts, exports, watch, confirm, distill, and budget are not registered.

## Install

In DSH, open **Plugins → Install** and use one of these addresses. The repository root is the plugin package.

| Method | Address | Notes |
|---|---|---|
| npm | `dsh-cobweb@0.3.1` | Published (bare name, owned); old `@lime634/dsh-cobweb@0.3.0` and `@lime634/dsh-scribe` are deprecated |
| Personal DSH index | `https://lime634.github.io/dsh-cobweb/market/index.json` | Plugins → Discover → add index source; [market page](https://lime634.github.io/dsh-cobweb/market/); lists `0.3.1` |
| DSH.SO market | `https://dsh.so/` | Entry submitted (queued for review); search `dsh-cobweb` once listed |
| Release tarball | `file:/absolute/path/lime634-dsh-cobweb-0.3.1.tgz` | Run `npm pack` in this repository; offline/intranet friendly |
| Local directory | `link:/absolute/path/to/dsh-cobweb` | Use while editing the source |
| Git commit | `github:Lime634/dsh-cobweb#v0.3.1` | Repository `Lime634/dsh-cobweb`; old `Lime634/dsh-scribe` links redirect on GitHub |

> **Replacing `dsh-scribe` or the old scoped package in a running profile:** restart DSH web (or reload the plugin) after switching the package. Both clients register sidebar tab kind `scribe`; until the old process is restarted, the old client module stays on screen and the new one fails to activate. On this host the restart was done on 2026-12-20 00:14 and the new client was verified live (including the right-sidebar scroll fix); a clean boot on 3081 was also verified. 0.3.0 was published as `@lime634/dsh-cobweb`; from 0.3.1 the package name is the bare `dsh-cobweb` — do not install both names side by side.

`npm pack` includes runtime files only: `index.js`, `client.js`, `src/`, `skills/`, `cobweb/` (this project's own web, 27 concepts / 5 decisions), `tools/`, `viewer/`, `locale/`, `evals/retrieval-cases.json`, `cordis.patch.yml`, `icon.svg`, READMEs, LICENSE, CHANGELOG, and `docs/{DETAIL,DESIGN,NETWORK}.md`. Tests, plans, and fixtures stay in the repository.

## Configuration and state

`cordis.patch.yml` carries defaults; remaining keys use `DEFAULTS` in `index.js`. Every key can also be set in the DSH profile.

| Key | Default | Meaning |
|---|---|---|
| `libraryDir` | `''` → `~/okf-lib` | Default library for commands and prompt sections |
| `libraries` | unset | Optional multi-library list (paths or `{id,name,path}`), unioned with the registry |
| `cobwebDir` | `cobweb` | Project web directory; must be relative and inside the project |
| `cobwebRecall` / `cobwebTokens` | `true` / `200` | Inject the per-turn project map; token budget (60–2000) |
| `map` / `subagentHints` | `true` / `true` | Global library map; matched-pack hint for sub-agents |
| `provider` / `model` | `deepseek-account` / `deepseek-flash` | Model used by `/cobweb ingest` |
| `maxTokensPerRun` / `maxTokensPerDay` | `50000` / `100000` | Ingest budgets; `0` = unlimited |
| `userName` | `owner` | `human:<name>` for `/cobweb verify` and overlay commands |
| `projections` / `notesDir` | `["okf","notes"]` / `notes` | Output layers and notes directory |
| `auto`, `idleMinutes`, `allowAssistant`, `includeUserClaims`, `maxInputTokens`, `contextTurns`, `maxClaims` | — | Parsed for compatibility; not wired |

State lives under `~/.local/state/dsh-cobweb` (override with `DSH_COBWEB_STATE_DIR` or `XDG_STATE_HOME`): `projects.json`, `bindings.json`, `cases.json`, `overlay/`, and `activity.jsonl`. Library state stays under `<library>/.state/` and `<library>/local/.scribe/local-okf/`; cases and annotations live under `<library>/cases/`. Lock files default to the system temp directory under `dsh-cobweb-locks/`; ingest has its own locks under `<library>/.state/locks/`. Old `DSH_SCRIBE_*` environment variables and a legacy `dsh-scribe` state directory are read only as fallbacks.

## Validation status

- **Tests:** the working workspace runs `npm test` on Node's built-in runner: 77 test files, **658 / 658 passing** (about 43 s) after the rename, `case freeze/add`, and the right-sidebar scroll fix. This repository, without the workspace's `examples/` and `research/` fixtures, runs 655 passing and 3 skipped / 0 failing; CI runs the same suite on Node 20, 22, and 24 and checks `npm pack --dry-run`.
- **Retrieval eval:** a fixed 36-question lexical set. Do not read its Top-5 as agent effectiveness.
- **Network eval:** 12 fixed tasks (T01–T12) answered on a baseline snapshot and a network snapshot, then blind-judged. Findings: theory-flip hypothesis 0/4 (not observed); project-constraint differentiation 0/4; clean differential 2/4 (T05 same question key + new case; T08 trust layer/no ranking), borderline; citations 0 missing and reverse changes/fabrication 0; panel usability (H4) not judged. The two snapshots differ in more than one variable, and the network copy lacked `test/`/`evals/` (35 `E_PATH_MISSING`), so these are directional observations, not a controlled proof.
- **Cost (post-hoc, 2026-12-19):** extracted from the persisted runner sessions after the blind judge. Network: 92 model calls, 164 tool calls, 21.19M total tokens, 10m15s; baseline: 67 model calls, 114 tool calls, 11.96M total tokens, 7m24s. The network arm was **more expensive on all four measures** in this run, so the cost-saving hypothesis is not supported; the arms differ in snapshots/tools/write probes, so this is one-shot and non-controlled. Details: `docs/plans/eval/runs/cost-20261219.md`.
- **GUI walkthrough (AI, 2026-12-19):** a scripted headless-Chromium W1–W8 pass, plus two independent AI reviewers, are archived under `docs/plans/eval/runs/walkthrough-20261219/` (the lead and both reviewers are AIs, not humans). Main paths were discoverable and the boundary copy was present (role labels, trust tiers, “not recorded”, adoption vs consultation, no ranking). The walkthrough found and led to fixes for: code-symbol anchor slices showing the file head instead of the matched symbol; a dead “show more” control; missing `anchorKind.*` and `case.detail.noCites` labels; wrong short hashes for `casefile:sha256:`/`snapshot:sha256:`; no reason shown for stale verifications; a case listing itself as a same-question precedent; two same-title “侧栏与仪表盘…” cases (the new pilot is now `（冻结试点）`; the old 12 cases are unchanged); and copy failure leaving no selectable prompt text (a `显示提示词` textarea and a “do not rewrite a decision in place” prompt rule were added). A late 2026-12-19 follow-up fixed the right-sidebar panel having no scrollbar (the host `.tabBody` is `overflow:hidden` and the `layout=panel` `.net-app` did not scroll; `.net-app` now scrolls itself with the sticky header pinned to the scrollport), along with a narrow-pane graph add-edge form stretched by the longest `select` option and an overflowing prompt fallback box. A clean-boot check on 3081 confirmed all five pages scroll to the end without horizontal overflow. The no-data question “which decision was flipped by theory” still returns lexical hits, now with a fixed lexical-search note and “not recorded” context; retrieval does not judge causation. **Live 3080 note:** the DSH web process there started before the rename and still holds the old pre-rename `dsh-scribe` client module; the new client cannot activate while both register tab kind `scribe` (`sidebarRight: tab kind "scribe" is already registered`). A clean boot (`dsh web --port 3081`) loaded the current client and verified the fixes, including the sidebar scroll; restart `dsh-web` once to show the new client on your URL. This is not H4.
- **Not done:** a **human** GUI walkthrough with 2–3 independent reviewers (W1–W8, at least one newcomer); a controlled/repeated cost comparison (the one-shot post-hoc extraction is in `docs/plans/eval/runs/cost-20261219.md`); cross-machine clone/zip ID stability; interactive end-to-end checks for every command. `cobweb_check` green and tests green are not content or effect evidence.
- **Known tool boundary:** `if_match` / `E_CONFLICT` and `E_DECISIVE_*` work, but placeholder counterfactuals/evidence can pass and re-editing a decision in place only warns (`W_DECISION_CHANGED`). Provenance honesty still depends on the writer. Details are in `docs/plans/eval/runs/judge-20261219/report.md` and in the project's own `cobweb/constraints/provenance-and-trust.md`.

## Boundaries

- **No acceptance chain.** No gates, reports, sign-offs, scoring cards, project workflow, or AI signatures. Structural `ok` is not "passed".
- **No conversation distillation.** `/scribe run` and the idle auto-trigger are gone; `auto`/`idleMinutes` are inert. The only model calls are in `/cobweb ingest` (one per section, at most one repair per section; `--span` is extractive).
- **No automatic summarization of cases, no automatic inference written into shared data.** Inferred annotations and overlay are separate and marked; activity is not influence.
- **No "better" ranking.** Relations and Search show declarations and same-question groups; they do not choose an option. `outcome`/`review` are left empty when unknown, and the panel says "not recorded".
- **Cases and theory are read-only to agents.** `cobweb_write` writes only the project web.
- **No git/public identity.** `project_id` is a local UUID; theory identity is content-addressed; case IDs are local; `basis.git` and `basis.public` are null. A copied project shares the same `project_id`; fork semantics are left for a later version.
- **Node.js ≥ 20**, no runtime dependencies. Optional dense retrieval needs `@huggingface/transformers` and downloads a model; PDF ingestion needs `pdftotext`; docx/pptx extraction needs `unzip`.
- **Web host optional.** Commands, tools, and CLIs work without one; `/okf/net`, the native panel, and `/okf/viz` need a DSH web host.
- **Legacy files remain** under `src/tools/` and `tools/blueprint/` but are not registered; `/okf/dash`, `/blueprint` other subcommands, and `scribe_*` aliases are kept for one version.

## Documentation

- [docs/DETAIL.md](docs/DETAIL.md) — current implementation: schemas, IDs, tools, commands, routes, state, tests, and known gaps.
- [docs/DESIGN.md](docs/DESIGN.md) — decision record for the v0.3 network layer and the earlier project-web refactor, with library research notes and what was deliberately not done.
- [docs/NETWORK.md](docs/NETWORK.md) — the v0.2 design proposal (kept as history, with a landing-status section).
- `docs/plans/` — the independent plan, six part-level specs, evaluation tasks/runs, and fixtures.
- The repository's own [`cobweb/`](cobweb/) is the format example: 27 concepts across seven types and 5 decisions, with `basis.json` and anchors into this code.

## License

[MIT](LICENSE)

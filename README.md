<p align="center" dir="ltr">
  <b>English</b> ·
  <a href="README.zh-CN.md">简体中文</a>
</p>

<p align="center">
  <img src="icon.svg" width="72" height="72" alt="dsh-cobweb">
</p>

<h1 align="center">dsh-cobweb</h1>

<p align="center">
  Project-first memory and a knowledge network<br>
  <sub>DeepSeek Harness plugin · project knowledge web (cobweb/) · general memory · read-only cases and theory · 4 cobweb + 6 memory tools · native two-page panel (Web / Settings)</sub>
</p>

<p align="center">
  <a href="https://github.com/Lime634/dsh-cobweb/actions/workflows/ci.yml"><img alt="CI" src="https://img.shields.io/github/actions/workflow/status/Lime634/dsh-cobweb/ci.yml?branch=main&style=flat-square&label=CI"></a>
  <a href="https://github.com/Lime634/dsh-cobweb/releases"><img alt="Release" src="https://img.shields.io/github/v/release/Lime634/dsh-cobweb?style=flat-square"></a>
  <a href="https://github.com/Lime634/dsh-cobweb/blob/main/LICENSE"><img alt="License: MIT" src="https://img.shields.io/github/license/Lime634/dsh-cobweb?style=flat-square"></a>
  <a href="package.json"><img alt="Node >= 20" src="https://img.shields.io/badge/node-%E2%89%A520-339933?style=flat-square"></a>
  <a href="https://www.deepseek.com/harness/"><img alt="DeepSeek Harness plugin" src="https://img.shields.io/badge/DeepSeek%20Harness-plugin-4b6bfb?style=flat-square"></a>
</p>

dsh-cobweb is a DeepSeek Harness (DSH) plugin. It turns a project into an OKF knowledge web that agents can maintain, and connects **theory** (read-only), **cases** (read-only), and **project decisions** into a derived relation web. It also provides a general memory store that is conservative by default: only candidates confirmed by a human take effect.

- **Project knowledge web**: `<project root>/cobweb/` with seven concept types, structured `Decision` fields, `influences`, anchors, and `basis.json`; agents read and write it through four `cobweb_*` tools.
- **General memory**: `$STATE/memory`, defaulting to `manual`; six `memory_*` tools and `/memory` commands; automatic capture and automatic recall produce candidates or follow configuration, and candidates are confirmed by a human.
- **Derived relations and read-only entry pages**: a native two-page panel (Web / Settings) and read-only HTML entry pages at `/okf/entry`; relations are derived live from declared data and are not an extra store.
- **Two bundled skills**: `cobweb` (project web format and decision rules) and `memory` (general memory usage, candidate confirmation, and panel entry points).

The current release is **0.4.1**; changes are recorded under `[0.4.1]` in [CHANGELOG](CHANGELOG.md).

## Contents

- [Core capabilities](#core-capabilities)
- [Quick start](#quick-start)
- [Two entry points: tools / commands and the panel](#two-entry-points-tools--commands-and-the-panel)
- [Data and storage](#data-and-storage)
- [Configuration](#configuration)
- [Current version and limits](#current-version-and-limits)
- [Development and tests](#development-and-tests)
- [Documentation and records](#documentation-and-records)
- [License](#license)

## Core capabilities

- **Project knowledge web.** `<project root>/cobweb/` records what the project is, how it is composed, which interfaces and procedures it has, what must not be broken, and why a decision was made. Each turn injects only the project web entry and concept titles (about 200 tokens by default), not bodies; with a current message or pinned overlay items, up to five titles and match reasons are added.
- **Decisions and evidence.** A `Decision` carries `question_key`, `options`, `choice`, `why`, and `influences`, with optional `alternatives`, `outcome`, `review`, and `decided_at`. `influences` is the only evidence of influence: it states the role (`decisive` / `constraint` / `option` / `framing` / `post_hoc`), effect, and evidence; `decisive` also requires a counterfactual. Anchors bind concepts or decisions to real code and documents; `implements` links concepts to anchors.
- **Read-only cases and theory.** Theory packs and cases in local OKF libraries (default `~/okf-lib`, multiple libraries supported) are read-only to agents; cases carry `annotations` sidecar inference with verbatim quotes, excluded from declared evidence. Humans freeze, register, and verify cases; verification is not acceptance.
- **General memory.** Stores reusable preferences, facts, lessons, and handoffs across sessions in `$STATE/memory`, never in `cobweb/`. The default `manual` preset neither captures nor recalls automatically; manual reads, writes, and search remain available. The panel can adjust 11 methods individually, switch among five presets, and review candidates and disputes.
- **Relation view.** The two-page panel has **Web** (default), which builds a derived ego relation around the current project, case, or theory, and **Settings**, which holds memory, library, and project. A narrow panel shows a relation list with at most two layers; a wide panel or fullscreen view shows the graph with layers 1–4. Inferred and personal edges, path queries, the edge list, and manual edges live under "Advanced relations and edge types".
- **No automatic judgments.** There is no acceptance, sign-off, scorecard, or "better" ranking; `cobweb_check` checks structure, not truth; relations and search show declarations and same-question groups without choosing for the user.

## Quick start

**Requirements**: DeepSeek Harness (a web host is needed for the panel); Node.js ≥ 20. The plugin has no runtime dependencies. Optional capabilities need matching environments: semantic retrieval requires `@huggingface/transformers` and a downloaded model; PDF ingestion requires `pdftotext`; docx/pptx extraction requires `unzip`.

In DSH, open **Plugins → Install** and use one of the following addresses:

| Method | Address | Notes |
|---|---|---|
| npm | `dsh-cobweb@0.4.1` | Current release; older versions remain available for pinning |
| Personal DSH index | `https://lime634.github.io/dsh-cobweb/market/index.json` | Plugins → Discover → add an index source |
| GitHub tag | `github:Lime634/dsh-cobweb#v0.4.1` | Corresponds to the 0.4.1 release |
| Local directory (development) | `link:/path/to/dsh-cobweb` | For modifying source |
| Release tarball | `file:/path/to/dsh-cobweb-0.4.1.tgz` | For offline or intranet use; generated with `npm pack` |

After replacing an old package or updating to a version that changes server routes, restart DSH web or reload the plugin; client-only changes take effect after refreshing the page. Do not install an old package name together with `dsh-cobweb`.

Shortest path:

1. Initialize the current project's web: `/cobweb project init`, or ask the agent to create `cobweb/` following the `cobweb` skill.
2. Find evidence: `cobweb_find` / `cobweb_show`, or `/cobweb ask "topic"` against the local library.
3. Record decisions: ask the agent to write `Decision` entries, related concepts, and anchors with `cobweb_write`.
4. Open the panel: **Knowledge Network** in the right sidebar → **Web** / **Settings**.
5. Use general memory: `/memory status`, `/memory help`; the default is `manual`, with no configuration needed to start.

## Two entry points: tools / commands and the panel

### Model tools

| Tool | Purpose |
|---|---|
| `cobweb_find` | Lexical search across project, case, and theory buckets; returns hit cards (title, ref, status, trust, match mode, matched paths/anchors), not bodies. Supports `scope`, `family`, `question_key`, `kind`, `path`, `at`, `include_inferred`, and per-bucket `top`. |
| `cobweb_show` | Opens a project concept or anchor, a case overview or decision/anchor, or a theory node; returns slices with body, declared edges, version state, and truncation notices. |
| `cobweb_write` | Creates, updates, or removes project concepts or `Decision` entries; validates fields, references, anchors, and `influences`; maintains indexes, logs, and `basis.json`; supports `if_match` optimistic locking. |
| `cobweb_check` | Read-only structural check for `project` (default), `case`, or `all`, plus data-readiness counts; `ok:true` only means no structural FAIL in that scope. |
| `memory_search` / `memory_read` | Lexical search or read by id across user/project/session tracks; may include candidates, disputed, archived, and expired entries; reads increment `read_count`. |
| `memory_write` / `memory_forget` | Explicit write/update (`direct` or `candidate`), or archive, dispute, and restore; cannot write `verified`, approve candidates, or hard-delete. |
| `memory_status` / `memory_review` | Read-only view of switches, presets, counts, pending items, notices, and budgets, plus candidate/disputed/conflict/expired lists; cannot approve or dismiss. |

One-version aliases: `scribe_ask` ≈ `cobweb_find({ scope: "library" })`, `scribe_show` ≈ `cobweb_show`. `memory_admin` and `memory_causal` are not registered. Tools do not call models, pop confirmation dialogs, or write sign-offs.

### Native panel

The right-sidebar **Knowledge Network** panel is a single hand-written browser module with no build step. It registers a right-sidebar tab, a full-width conversation view, and a composer chip; readable copy lives in zh/en dictionaries, while data values are not translated. The panel has two pages:

- **Web (default)**: loads only the ego relations of the current project or selected root (default 2 layers, 80-node limit, evidence edges only). When the container is narrower than 600px, it shows the relation list with at most two layers; a wide panel or fullscreen view shows the graph with layers 1–4. The primary row keeps relation center, layers, evidence/citation edges, and counts; inferred/personal edges, path queries, the edge list, and manual edges are under "Advanced relations and edge types". `+`/`−` on a node expands inner decisions and anchors; clicking a node or search result opens its `/okf/entry` page in a new tab. Search is on demand: 20 results at a time, up to 100, and an empty query browses only a selected scope.
- **Settings**: three sections, rendering only the active section. **Memory** (default) provides the master switch, five presets, 11 individually adjustable methods, session mode, candidate/dispute review, and read-only notices and conflict/expired lists; **Library** provides pack viewing, checks, recall, adoption, disabling, and adding sources; **Project** provides the current-project card, opening the project page, copying the prompt for the agent to assess or update the project, and the project picker.
- **Memory panel presentation**: method names and options use plain written labels, each with a one-sentence explanation; preset cards show only a name and one sentence, with use cases and trade-offs expandable; status and reset are collapsed after the methods section; currently unavailable options are folded into an expandable list. The panel does not display internal completion counts, read-only ledgers, or pending lists; full status is in `/memory status --json` and project records.
- **Entry pages `/okf/entry`**: read-only server HTML for project overview/concept/decision/anchor, case/decision/anchor, and theory pack/node; safe Markdown, structured fields, relation lists, copyable refs, strict CSP, no external resources; readable with client JavaScript disabled. Entry pages do not write files or log reads.

### Commands

| Command | Purpose |
|---|---|
| `/cobweb status`, `/cobweb project init\|status\|list\|use` | View status; initialize the project web and `basis.json`, view readiness and basis, list or bind projects |
| `/cobweb ask <topic>`, `/cobweb eval [--baseline]` | Search the local library; run the fixed retrieval evaluation |
| `/cobweb ingest <file\|url> [--span]` | Extract a document or URL into the library; the only path that calls a model; up to 24 segments per run, resumable |
| `/cobweb case list\|check\|freeze\|add\|verify` | Discover and check cases; freeze/register cases and record human verification |
| `/cobweb lib …` | Library management: view, catalog, check, actions, reconcile, evaluation, and more |
| `/cobweb link\|note\|pin\|unpin` | Write user-level overlay only; never project, evidence, or `basis` |
| `/cobweb viz [pack\|cobweb]`, `/cobweb lint` | Render relation views; inspect packages |
| `/cobweb map`, `/cobweb verify <path>`, `/cobweb why <path>` | Rebuild the library map; record human verification of a package and inspect the reason |
| `/memory status\|on\|off\|preset\|set\|tools\|mode\|reset` | Memory master switch, presets, custom methods, tool groups, session mode, and reset |
| `/memory add\|update\|forget\|unforget\|handoff\|list\|search\|read` | Explicit memory reads/writes, archive/restore, and handoff |
| `/memory proposals\|review [approve\|dismiss <id>]` | Human approval or dismissal of candidates and disputes (recorded as human confirmation; models cannot approve) |
| `/memory audit\|health\|budgets\|reindex\|migrate\|export\|import\|backup\|backups\|restore\|trash\|purge\|adapters\|home` | Audit, health, budgets, indexes, migration, import/export, backup, and cleanup |
| `/blueprint lint [pack]`, `/scribe …` | Legacy read-only blueprint lint; `/scribe` maps to `/cobweb` for one version |

`/memory help` lists all subcommands; `/cobweb status` is the default `/cobweb` subcommand.

### HTTP endpoints

Registered only when a DSH web host exists. Details, fields, and error codes are in [docs/DETAIL.md](docs/DETAIL.md).

| Route | Purpose |
|---|---|
| `GET/HEAD /okf/net/*` | Panel API: state, project/case/theory views, search, graph, anchors; requires `x-scribe: 1` |
| `POST /okf/net/overlay` | Also requires `x-scribe: 1`; add/remove overlay edges, notes, pins; writes only `$STATE/overlay/`, author fixed as `human:local` |
| `GET/POST /okf/net/memory` | Also requires `x-scribe: 1`; panel-only memory subset: status/controls/review; action whitelist, 16KB limit, author fixed server-side |
| `GET/HEAD /okf/entry` | Read-only entry HTML; no `x-scribe`, no activity log, no file writes |
| `/okf/lib/*` | Library management: state, show, catalog, check, actions, evaluation; writes and full-library scans require `x-scribe: 1` |
| `/okf/viz/*`, `/okf/sample`, `/okf/tokens.css` | Library visualizations, sample pack page, and shared design tokens |

## Data and storage

| Object | Location | Writer | Identity |
|---|---|---|---|
| Project | `<project root>/cobweb/` | `cobweb_write`, `/cobweb project …` | `project:p-<uuid>`, anchors `#aN` |
| Theory | `<library>/packs/**` (OKF) | Library ingestion and human verification; read-only to projects | `theory:<pack>@sha256:<digest>/<rel>` |
| Cases | `<library>/packs/*/cases/*.md` (legacy) or `<library>/cases/<id>/` (new) | Read-only to agents; humans use `case freeze\|add\|verify` | `case:c-<10hex>`, decisions/anchors `#dN` / `#aN` |
| General memory | `$STATE/memory/{user,projects/<key>,sessions/<key>}` | `memory_write`, `/memory`, panel (same write gate) | `memory:<scope>:<id>` |
| User state | `~/.local/state/dsh-cobweb` | Overlay commands/panel, activity log, projects and bindings | overlay, `activity.jsonl`, `projects.json`, etc. |

- **Project knowledge web**: an OKF v0.3 extension (`okf_version: "0.3"`, `cobweb_version: "0.1"`) with seven concept types: `Overview`, `Architecture`, `Element`, `Interface`, `Procedure`, `Constraint`, `Decision`. `basis.json` stores project identity, theory pins, and optional public fields; without git or a public link, identity is a local random `project_id`. Writes serialize per project and merge after read-back; `if_match` rejects stale updates; a failed strict YAML round-trip writes nothing. `Decision` is owned by the agent and can be revised, removed, or retyped in place; `outcome`/`review` are optional records. **Project memory records only the agent's own judgments and artifacts; user messages are task context, not project sources.**
- **Cases**: legacy cases remain inside packs; new case bundles carry snapshot sources and structured decisions. `annotations.json` supplies inferred fields only (verbatim quotes, `inferred: true`) and is excluded from declared evidence, `basis.json`, and trust tiers. `freeze` assembles and validates in a temporary directory before moving into place and rejects symlinked sources; `verify` only appends human verification and promotes to `stable`; it is not acceptance.
- **Theory**: pins the used version as `pack@sha256:<digest>/<rel>`; pack changes never rewrite old decisions, only report stale or missing versions. Blueprints remain as legacy read-only data and do not enter search buckets, graphs, or `basis`.
- **General memory**: states are `active`, `candidate`, `disputed`, `superseded`, `expired`, `archived`; a candidate is neither `active` nor `verified` before confirmation. Only a human (`human:<userName>`) can approve or dismiss, or hard-delete; models cannot self-verify. `$STATE/memory` is separate from `cobweb/` and never writes libraries or cases.
- **State and overrides**: `$STATE` defaults to `~/.local/state/dsh-cobweb` and can be overridden with `DSH_COBWEB_STATE_DIR` or `XDG_STATE_HOME`; library state is under `<library>/.state/`; lock files are in the system temporary directory under `dsh-cobweb-locks/`. Legacy `DSH_SCRIBE_*` environment variables and the old `dsh-scribe` state directory are read as fallback only.
- **Legacy names**: the package is `dsh-cobweb`; `/scribe`, `scribe_ask`/`scribe_show`, `x-scribe: 1`, and `DSH_SCRIBE_*` remain for one-version compatibility; old `@lime634/dsh-cobweb@0.3.0` and `@lime634/dsh-scribe` are deprecated.

## Configuration

`cordis.patch.yml` provides defaults; other keys are in `index.js` `DEFAULTS`, and every key can also be set in the DSH profile.

| Key | Default | Meaning |
|---|---|---|
| `libraryDir` | `""` → `~/okf-lib` | Default knowledge library directory |
| `libraries` | unset | Multiple libraries (paths or `{id,name,path}`), unioned with the registry file |
| `cobwebDir` | `cobweb` | Project knowledge web directory; a relative path inside the project |
| `cobwebRecall` / `cobwebTokens` | `true` / `200` | Inject the project map each turn; budget 60–2000 tokens |
| `map` / `subagentHints` | `true` / `true` | Global library map; targeted hints for subagents |
| `provider` / `model` | `deepseek-account` / `deepseek-flash` | Model used by `/cobweb ingest` |
| `userName` | `owner` | `human:<name>` recorded by human confirmation and overlay commands |
| `memory` | see below | Memory configuration object: `enabled`, `preset`, `toolGroups`, `methods`, `options`, `scopes`, `sessionOverrides`, `capture`; default `manual` |
| `projections` / `notesDir` | `["okf","notes"]` / `notes` | Output layers and notes directory |

The five memory presets are `manual` (default: manual only), `compat` (lightweight: single file + end-of-turn summaries), `balanced` (everyday compromise: multiple files + automatic candidates + automatic recall), `okf` (organized by topic, restrained recall), and `full` (recall as much as possible each turn when critical memories are few). Presets, methods, and scopes can be changed with `/memory preset|set` or the panel; `/memory status --json` shows the full state, and changes are audited. Other legacy keys remain for compatibility; see [docs/DETAIL.md](docs/DETAIL.md).

## Current version and limits

- **Version**: the current release is **0.4.1** (2026-12-27). 0.4.1 updates the Memory panel copy and progressive disclosure, adaptive Web layout and grouped advanced relations, restructures both READMEs with a `0.n.x` README maintenance rule, and includes hardening for the `/okf/net` read-layer short cache, memory injection acknowledgment, and per-tool registration isolation for `cobweb_*`; the 0.4.0 first memory slice, two-page UI, `/okf/entry`, and `memory` skill remain. Earlier changes are in [CHANGELOG](CHANGELOG.md).
- **General memory is a first slice, not a full settings UI**: only 11 methods are individually adjustable (manual writes, automatic chat capture, storage format, scope, automatic recall, recall after compaction, recall format, per-turn limits, active search, retention decay, write rules and approval). Other methods are always on or only partially available; unwired and unimplemented items do not get fake controls. Not implemented: approval waterfall, model-summary capture, background reflection, semantic/graph/causal retrieval, external/team sync, cloud backup, entry editing/hard-delete/backup-restore UI; `memory_admin` and `memory_causal` are not registered.
- **The panel and relation view are slices**: no client-side cache or virtual scrolling; the `/okf/net` read layer uses a 5-second TTL and file-mtime cache that is invalidated after overlay writes; the graph is limited to 80 nodes / 160 edges and has no global force layout or timeline replay; search returns 20 per batch up to 100 with no offset/cursor; `/okf/entry` is read-only; `/okf/net/project|case|theory` remain public read-only endpoints that the Web page no longer calls.
- **Read-only and no ranking**: cases and theory are read-only to agents; `cobweb_write` writes only the project web. Retrieval and relations show lexical matches and declarations without ranking "better", auto-summarizing cases, or writing inference into shared data; inferred annotations and overlay are labeled separately, and read logs are not influence.
- **No acceptance**: there are no gates, reports, sign-offs, scorecards, project processes, or AI signatures; structural `ok` and passing tests do not prove content correctness or effectiveness. Tools check shape, not truth; whether provenance is honest depends on the writer.
- **No conversation distillation**: `/cobweb ingest` is the only path that calls a model; there is no idle auto-trigger. `outcome`/`review` are optional records with no review process.
- **Identity**: without git or a public link, `project_id` is a local UUID and `basis.git` / `basis.public` are empty; copying a project shares the same `project_id`, and fork semantics are left for a later version.

## Development and tests

```bash
npm test            # Node built-in test runner; no runtime dependencies
npm pack --dry-run  # check package contents
```

CI runs the same test suite and package-content check on Node.js 20/22/24. Tests prove behavior assertions only; quantitative retrieval and network evaluation records live in [CHANGELOG](CHANGELOG.md) and [docs/plans/eval](docs/plans/eval/) and are not proof of effectiveness or correctness. The published package contains runtime files, `skills/`, the project's own `cobweb/` example, and current documentation; tests, plans, and fixtures stay in the repository.

## Documentation and records

- [CHANGELOG.md](CHANGELOG.md) — per-version changes, tests, and release verification.
- [docs/DETAIL.md](docs/DETAIL.md) — current implementation: schemas, IDs, tools, commands, routes, state, and known gaps.
- [docs/DESIGN.md](docs/DESIGN.md), [docs/NETWORK.md](docs/NETWORK.md) — design decisions and historical proposals.
- [docs/plans/](docs/plans/) — implementation records for memory coverage/first slice, the memory panel, the two-page UI and panel guide, panel copy and adaptive layout, and README restructuring.
- [cobweb/](cobweb/) — this project's own knowledge web (example concepts, decisions, constraints, and `basis.json`); [skills/](skills/) — the two bundled skills.
- [CONTRIBUTING.md](https://github.com/Lime634/dsh-cobweb/blob/main/CONTRIBUTING.md) — contribution and commit conventions; [CODE_OF_CONDUCT.md](https://github.com/Lime634/dsh-cobweb/blob/main/CODE_OF_CONDUCT.md).

**README maintenance rule**: at every `0.n.x` minor release, both READMEs are rewritten as a whole for the current capabilities rather than accumulating historical edits; implementation records, verification data, and historical decisions stay in `CHANGELOG.md`, `docs/plans/`, and the project's `cobweb/`. The README keeps only user-facing facts; apart from configuration and necessary runtime requirements, it does not include specific machine or environment data. 0.4.1 applied this rewrite ahead of the next minor release; 0.4.y patches only sync facts and links, and a full rewrite resumes at 0.5.0. Steps are in [README maintenance rule](cobweb/procedures/readme-minor-release.md).

## License

[MIT](https://github.com/Lime634/dsh-cobweb/blob/main/LICENSE) © Lime634

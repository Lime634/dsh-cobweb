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
  <sub>DeepSeek Harness plugin · project-first memory · read-only cases and theory · 4 tools · native two-page panel (Web + Settings)</sub>
</p>

<p align="center">
  <a href="https://github.com/Lime634/dsh-cobweb/actions/workflows/ci.yml"><img alt="CI" src="https://img.shields.io/github/actions/workflow/status/Lime634/dsh-cobweb/ci.yml?branch=main&style=flat-square&label=CI"></a>
  <a href="https://github.com/Lime634/dsh-cobweb/releases"><img alt="Release" src="https://img.shields.io/github/v/release/Lime634/dsh-cobweb?style=flat-square"></a>
  <a href="https://github.com/Lime634/dsh-cobweb/blob/main/LICENSE"><img alt="License: MIT" src="https://img.shields.io/github/license/Lime634/dsh-cobweb?style=flat-square"></a>
  <a href="package.json"><img alt="Node >= 20" src="https://img.shields.io/badge/node-%E2%89%A520-339933?style=flat-square"></a>
  <a href="https://www.deepseek.com/harness/"><img alt="DeepSeek Harness plugin" src="https://img.shields.io/badge/DeepSeek%20Harness-plugin-4b6bfb?style=flat-square"></a>
</p>

dsh-cobweb is a DeepSeek Harness (DSH) plugin for **project-first agent memory**. A project's own `<project root>/cobweb/` is an OKF v0.3 extension that agents read and maintain while changing the project. Around it, the plugin keeps a local OKF library of theory packs, a read-only case corpus, and user-level notes, and connects the three through declared data plus derived views:

- **Theory** (`~/okf-lib/packs/`, read-only): OKF concept packs pinned by content digest.
- **Cases** (`~/okf-lib/cases/`, read-only): legacy cases in packs plus a new OKF case package format with a verbatim-quote `annotations` sidecar.
- **Project** (`<project root>/cobweb/`, writable): seven concept types, structured `Decision` fields, anchors, `basis.json`, and `influences` that cite theory and cases.

The network is not a separate graph store. Edges are derived from declarations (`influences`, `implements`, `superseded_by`, `anchors`, shared `question_key`) and from user-level overlay notes; nothing is ranked automatically and nothing is called "better" without recorded evidence.

> **0.4.0 is released on GitHub and the personal index** — GitHub tag [`v0.4.0`](https://github.com/Lime634/dsh-cobweb/releases/tag/v0.4.0) (asset `dsh-cobweb-0.4.0.tgz`), and the [personal DSH plugin index](https://lime634.github.io/dsh-cobweb/market/) (0.4.0 via a pinned git commit; the npm 0.3.1 entry is kept as fallback). DSH.SO entry is queued for review. **npm:** `dsh-cobweb@0.4.0` is **not on npm yet** — `npm publish` from this host returned E404 and `npm whoami` E401 (the local token has no publish permission), so npm `latest` remains [`dsh-cobweb@0.3.1`](https://www.npmjs.com/package/dsh-cobweb). A maintainer with publish rights can complete that channel by running `npm publish` in the release checkout. 0.4.0 adds the **general-memory first slice** (11 WIRED controls, 5 presets, 6 `memory_*` tools, `/memory`, optional recall/injection and turn-end capture), the **Memory panel** (Settings → Memory) over the panel-only `/okf/net/memory`, the **two-page Web/Settings UI** with read-only `/okf/entry` pages, the bundled **`memory` skill**, and the **P0 cleanup** (old dead pages removed; internal completion accounting removed from the finished panel and kept in `/memory status --json` and project records). It also includes the 2026-12-23 hardening/de-user-sourcing pass. The old scoped [`@lime634/dsh-cobweb@0.3.0`](https://www.npmjs.com/package/@lime634/dsh-cobweb) and old name [`@lime634/dsh-scribe`](https://www.npmjs.com/package/@lime634/dsh-scribe) (0.2.1 / 0.0.0-stage) are deprecated — use `dsh-cobweb` (npm 0.3.1 now; 0.4.0 via GitHub/index). Known boundaries: the memory runtime is a first slice (only 11 individually switchable methods; 12 design items excluded; no approval waterfall, model-summary capture, semantic/graph/causal recall, external/team/sync/cloud/self-update); no acceptance or ranking. See [Install](#install) and [CHANGELOG.md](CHANGELOG.md).

## Renamed from dsh-scribe

On 2026-12-19 the project was fully renamed from `dsh-scribe` to `dsh-cobweb`. The old `dsh-cobweb` prototype (an earlier, abandoned project) was moved aside to `dsh-cobweb-old-20261219` and is not part of this codebase. One-version compatibility is kept where existing sessions or clients may depend on old names:

| Surface | 0.4.0 |
|---|---|
| Package | `dsh-cobweb` (bare name since 0.3.1); `@lime634/dsh-cobweb@0.3.0` and old name `@lime634/dsh-scribe` are deprecated |
| Command | `/cobweb` primary; `/scribe` kept as a one-version alias to the same handler |
| Tools | `cobweb_find`, `cobweb_show`, `cobweb_write`, `cobweb_check`; `scribe_ask` / `scribe_show` kept as one-version aliases |
| State directory | `~/.local/state/dsh-cobweb` (old `dsh-scribe` fallback read only) |
| Environment | `DSH_COBWEB_*` primary; old `DSH_SCRIBE_*` variables are read only as fallbacks |
| Generated-by | `dsh-cobweb/<version>` |
| HTTP header | `x-scribe: 1` kept; prompt-section ids `scribe:library` and `scribe:library-map` kept |
| Removed names | `/scribe run`, `scribe_list`, `scribe_lint`, `scribe_case`, `scribe_build`, `scribe_fill`, and the six acceptance tools are not registered |

`/blueprint` now keeps only `lint`. See [CHANGELOG.md](CHANGELOG.md) for the full delta (0.3.1 was a package-name/docs patch; 0.4.0 includes the 2026-12-23 hardening/de-user-sourcing pass plus the 2026-12-26 memory, two-page UI and panel work).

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
- **Per-turn project map.** A prompt section injects the web's entry point and concept titles (about 200 tokens by default), not concept bodies; when there is a current user message or project-overlay pins, it also carries up to 5 related/pinned slices (at most 3 pins, the rest from the current message's lexical hits; titles + hit reason only, sharing the map budget). A project with markers but no web yet gets a one-line instruction to build one.
- **Read-only cases.** Twelve legacy cases in packs are joined by a new `<library>/cases/<id>/` OKF package format (snapshot files under `assets/src/`, anchors into source, `case.md` with structured decisions). `annotations.json` supplies inferred `question_key`s, anchors, and alternatives with verbatim quotes; it never overwrites a case or changes its trust tier. A case-only library (only `cases/`, no `packs/`) can still be discovered, frozen, and confirmed.
- **Human confirmation for cases.** `/cobweb case verify <c-id> [--by human:<id>]` confirms only an in-library new-style case: appends a `human:` verified record, moves `draft → stable`, and writes the case `log.md`; legacy and external cases stay read-only. This is human confirmation, not acceptance.
- **Decisions belong to the agent.** A decision can be revised, deleted, or retyped in place (definition fields are editable; `deprecated` can be reverted; `superseded_by` is optional/editable); `outcome`/`review` are optional later records, not a review workflow. Project memory records only the agent's own judgments and artifacts; user messages are task context, not a project source.
- **Theory with digests.** Local OKF packs keep their concepts, sources, and trust tiers. Decisions pin the theory version they actually used (`pack@digest`); a stale or missing version is shown, not silently rewritten.
- **One lexical search.** Project concepts, case decisions/anchors, and theory nodes are searched by the same implementation and returned as three buckets. `cobweb_find` points at cards (with `status`; filterable by project `path`/`at`); `cobweb_show` opens a slice.
- **Resumable ingest.** `/cobweb ingest` handles at most 24 sections per run by default; overflow or failed sections are recorded and reported explicitly, and re-ingesting the same document resumes from the first unprocessed section. Only a complete, failure-free document with the same hash is skipped.
- **Native panel (two pages).** The right-sidebar panel has two pages: **Web** (the relation view, default) and **Settings** (Memory, Library, Project; default Memory). The Web page loads only the current project's state and ego graph by default (root = current project, depth 2, limit 80), searches on demand (20 results first, +20 per “load more”, capped at 100; an empty query needs a scope), and opens nodes/results as read-only `/okf/entry` HTML pages in a new tab. The Settings page mounts only the current section. The old six-page components (`ProjectPage`, `CaseDetail`, `CasesPage`, `TheoryPage`, `SearchPage`) were removed per the P0 decision and are not current UI.
- **No acceptance, no automatic judgment.** There are no reports, gates, sign-offs, scoring cards, or project workflow. `cobweb_check` validates structure, not truth; no feature chooses a "best" option or ranks cases as better.

### Two-page panel and entry HTML pages (2026-12-26, 0.4.0)

The panel was consolidated from six pages into **two pages — Web and Settings** — and entry details moved out of the panel into read-only server-rendered HTML pages:

- **Web (default):** one ego graph for the current project by default (`depth 2`, `limit 80`, `evidence` edges only), with optional depth 1–3 and edge switches, node `+`/`−` expansion of decisions/anchors, advanced relation tools (path, edge list, copy, overlay add/remove), and search on demand. It **does not preload** the project/case/theory full tables.
- **Search on demand:** a submitted query starts at `top=20`; “load more” re-requests `min(100, top + 20)`; an empty query is allowed only with a scope (browse by scope). Search still has no offset/cursor. Clicking a result opens its entry page or re-centers the graph on the entry's root (project, case, or theory pack).
- **Settings:** three subsections — **Memory** (default; master gate, 5 presets, 11 WIRED controls, per-session mode, candidate/dispute approve or dismiss, dependencies/conflicts notices; no completion/coverage accounting, pending list, or read-only method ledger in the product panel — status stays in `/memory status --json` and project records), **Library** (the library-management actions over `/okf/lib`), and **Project** (current project card, open project page, AgentAsk, project picker). Only the current subsection is mounted; this is not a full 91/80-item settings page.
- **Entry pages (`GET /okf/entry?ref=<ref>&project=<pid>&library=<lib>`):** read-only SSR HTML for `project:<pid>` (overview) and project concepts/decisions/anchors, `case:<id>` with `#dN`/`#aN`, and `theory:<pack>` with `@digest/<rel>`. Safe Markdown, structured fields, relation lists, internal links preserving `ref` + `project` + `library` (+ `theme`), copyable ref, strict CSP, no external resources, and friendly 400/404 HTML. It requires no `x-scribe`, records no activity, and writes nothing; it does not call `buildSearch`/`buildGraph`/`buildProject`, and reuses `buildCase`/`buildTheory`/`buildAnchor` and `loadProjectCached` (readiness only on the project overview).
- **Known boundaries:** no cache and no virtual scroll; search stops at 100 with no offset; the graph list is capped at 80 nodes/160 edges; `/okf/entry` is read-only (no editing/comment/approval); the old six-page components were removed per the P0 decision (the legacy boundary assertions were updated). `/okf/entry` is a new server route, so a running `dsh-web` must be restarted to serve it; client-only page changes need only a refresh. See [16 two-page UI](docs/plans/16-two-page-web-ui.md).

### General memory (first slice, 2026-12-26, 0.4.0)

Beyond the project knowledge web, the plugin now ships a **general memory** subsystem (`src/memory/`), implementing the first slice from [12 coverage](docs/plans/12-memory-coverage-v1.md) → [13 switches](docs/plans/13-memory-switches-v1.md) → [14 first-slice record](docs/plans/14-memory-first-slice.md):

- **Default `manual`**: `memory.enabled` defaults to true, `preset=manual`; no auto-capture, no auto-injection, no `session/event` subscription, no background/network. `balanced` is only a recommended highlight until explicitly selected (`/memory preset balanced`).
- **91-method registry / 5 presets**: 40 implemented / 34 partial / 17 design (80 configurable M/O: 31 / 32 / 17; `CTL-04/05/10` are partial for the panel/HTTP subset; `CTL-09` moved to implemented with the bundled memory skill/guide); **only 11 WIRED methods can be changed by `/memory set` and actually change behavior** (CAP-01/02, STO-01/02, INJ-01/04/05/06/08, LIF-01, WRT-01). Of the remaining implemented methods, 24 M/O are always-on/command-only with no switch (7 invariants + 2 interfaces `CTL-02`/`CTL-09` are always-on; 30 unwired partial and 17 design are read-only/unimplemented): `set` and config overrides are rejected, and presets that change them land in `pending:unwired`. Unimplemented methods, unsupported values (`STO-01=okf`, `INJ-05=full-or-near-full`) and unimplemented tool groups (`memory_admin`/`memory_causal`) go to explicit `pending`; no fake tools are registered.
- **Non-blocking notices for dependencies/conflicts (13 codes in `src/memory/relations.js`, plus first-slice gap notices kept in `/memory status`)**: 13 codes cover the 11 WIRED combinations (e.g. `INJ-04` on while `INJ-01` off, `INJ-01` on while `INJ-08` off, synchronous capture without the LIF-07 queue, `INJ-05` summary values that only yield a map/snippets, write policy off, all scopes off). They appear in `/memory status`, `preset`, `set`, `status --json` (`memory.notices`), and `memory_status`; they **never change resolved values, block a save, or enter `pending`**. `pending` still means unimplemented/unwired/unsupported; the full 13 §9 dependency table and hard rejection/auto-fix are not implemented.
- **6 model tools**: `memory_search` / `memory_read` / `memory_write` / `memory_forget` / `memory_status` / `memory_review`; they cannot write `verified`, approve proposals, or hard-delete.
- **Two bundled skills**: `cobweb` (project web, OKF/decision rules, and the memory-vs-cobweb split) and `memory` (CTL-09: when and how to read/write, the six tools, `direct` vs `candidate`, human confirmation, the Settings → Memory panel guide, and current limits). The memory skill is curated for agents; the human guide is this section plus [17](docs/plans/17-memory-skill-and-panel-guide.md).
- **`/memory` command**: gate/preset/custom/tool groups/session mode, explicit read/write, candidate → human confirmation, audit/health/budgets, export/import/backup/migrate/trash/help. Only `human:<userName>` can approve/dismiss.
- **Local storage**: `$STATE/memory/{user,projects/<key>,sessions/<key>}`; `single-md` / `multi-md` (one primary form per scope); backup/restore, migration, export/import; secret-pattern redaction before write; never writes `cobweb/`, the library, or cases.
- **Injection and turn-end capture (off by default)**: `memory:recall` only injects `active`, non-expired entries (map + snippets, 800/6 candidate budget, per-session dedupe, re-inject after compaction); `turn/end` with `completed` produces a deterministic excerpt candidate (not a model summary). Candidate/disputed/superseded/expired/archived entries are never auto-injected.
- **Panel buttons (Settings → Memory subsection, product view)**: the Settings page's Memory subsection offers a clickable master gate, 5 presets, 11 WIRED method controls, per-session `auto/write-only/off`, and candidate/dispute approve (inline confirm)/dismiss; notices (only dependencies/conflicts; first-slice gaps filtered), conflicts and expired items are shown read-only, and an empty notice list is omitted. The finished panel does **not** show internal completion counts, read-only always-on/unwired/design ledgers, pending lists, method implementation status/source, or first-slice wording; that status is in `/memory status --json` and the project records. It is not a full 91/80-item settings page: buttons go through the same service write gate and human-confirmation path, as another entry point beside `/memory`; the panel-only `GET/POST /okf/net/memory` uses `x-scribe: 1`, 16 KB, and a server-fixed `human:<userName>` actor, with no general HTTP/RPC API; the panel GET omits the completion ledger and returns `controls={methods,presets,sessionModes}`. `WRT-01` exposes `explicit=direct/candidate/off` and `auto=candidate/off`; `risky` is read-only and preserved. If the current value came from history/config (e.g. `explicit=ask`), the panel requires choosing an available value before saving instead of silently changing it. See [15 panel first slice](docs/plans/15-memory-panel.md) and [17 §6](docs/plans/17-memory-skill-and-panel-guide.md).
- **Not implemented**: the full 91/80-item settings page, a general memory HTTP/RPC/admin API or clients beyond the panel, approval waterfall, model-summary capture/background/reflection, semantic/graph/causal retrieval, external/team/sync/cloud/self-update, entry editing/hard-delete/backup-restore/migration UI. Existing OKF switches (`cobwebRecall`/`cobwebTokens`/`map`/`subagentHints`/library recall) remain independent and are not merged into `/memory`. `cobweb_*` and `/cobweb` are unchanged; the panel is the two-page UI above, and the old six-page components were removed per the P0 decision.

## How the three objects coordinate

| Object | Where it lives | Who writes it | Identity |
|---|---|---|---|
| Theory | `<library>/packs/**` (OKF) | Library ingest and human confirmation; the project network only reads it | `theory:<pack>@sha256:<digest>/<rel>` |
| Case | `<library>/packs/*/cases/*.md` (legacy) or `<library>/cases/<id>/` | Read-only for agents; a person freezes/registers a case with `/cobweb case freeze\|add` | `case:c-<10hex>` plus `#dN` / `#aN` anchors |
| Project | `<project root>/cobweb/` | `cobweb_write` and `/cobweb project …`; `basis.json` holds the pins | `project:p-<uuid>`, anchors `#aN` |

**Declared links.** A project `Decision` carries `question_key`, `options`, `choice`, `why`, `influences[]`, optional `alternatives`, `outcome`, `review`, and `decided_at`. Each influence names a node (`theory:` / `case:` / project concept), a role (`decisive` / `constraint` / `option` / `framing` / `post_hoc`), an effect, and evidence; a `decisive` influence additionally requires a counterfactual and evidence. Anchors (`at: path#Lx-Ly` or a symbol) bind a concept or decision to real code or documents, and `implements` connects a concept to an anchor.

**What counts as influence.** Only `influences` count. A `refs` citation, a search hit, or an opened page does not. `activity.jsonl` records what was read or searched; overlay notes and edges live under the user's state directory and are never written into the project, evidence, or `basis.json`.

**What the network derives.** The Web page and `/okf/net/graph` build an ego view around a root (current project, case, theory, or pack) at depth 1–4 (the Web page selector offers 1–3). Edges cover evidence (`influences`, `implements`, `superseded_by`), citations/navigation (refs and links), inferred relations, and personal overlay edges. `same_question` edges are computed only when citations/navigation are enabled; there is no persisted graph index, no global force-directed graph, and no `derived_from` edge in this version.

**A typical loop.** Before changing architecture, an agent searches (`cobweb_find`), opens the relevant decisions and cases (`cobweb_show`), and checks constraints. When it makes a choice, it writes a `Decision` with the question key, the options it actually considered, the choice, and the theory/case/project nodes that constrained or framed it — leaving what it does not know empty. After the work, it updates the affected concepts and anchors; when a decision changes it can be revised/deleted directly, or a new decision can be written while the old one is marked `deprecated` + `superseded_by`. A person can freeze the work as a new case and confirm it with `/cobweb case verify <c-id>`.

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

Writes are serialized per project, use read-modify-write with optimistic `if_match`, and reject stale updates with `E_CONFLICT`; lock keys are canonicalized by `realpath` so symlink aliases share one lock, and stale-lock takeover uses a takeover gate + tombstone + nonce check. Before writing, a strict YAML round-trip check rejects values that cannot be read back losslessly (`E_YAML_ROUNDTRIP`, zero writes).

A `Decision` is the agent's own judgment and can be revised, deleted, or retyped in place (`cobweb_write`'s `remove:true` also applies to a Decision; `deprecated` can be reverted; `superseded_by` is optional/editable). Field changes are recorded in `log.md` (e.g. `+outcome`, `~body`); alternatively a new decision file can be written while the old one is marked `deprecated` + `superseded_by` (create the new file first, then update the old one), but that is no longer the only way; `decided_at` is never filled in automatically. `outcome`/`review` are optional later records, not a review workflow. **Project memory records only the agent's own judgments and artifacts; user messages are task context, not a project source** — do not write user requests/quotes into `Constraint`/`Decision`/`why`/`influences`/`refs`. An `influences[].version` may be omitted: `theory`, `case`, and external `project` targets are pinned automatically; an influence on the current project's own `project:` node is left blank (writing the decision itself changes the project digest). `if_match`, `E_CONFLICT`, and the `decisive` field checks work; the tools validate shape, not truth.

## Cases

Two read-only generations coexist:

- **Legacy cases** stay untouched in `<library>/packs/*/cases/*.md` (12 cases; four carry six decisions total, the ui-design pack has eight cases with no decisions). Their IDs are derived from `legacy:<pack>/<rel>`.
- **New case packages** live at `<library>/cases/<id>/` with `index.md`, `case.md`, and `assets/src/**`. `case.md` has a `case_id`, frontmatter decisions, failures, checks, anchors, `sources`, and a `snapshot` listing copied files and a fingerprint. Anchors point into copied sources, so a case keeps its evidence even if the library moves.

`<library>/cases/annotations.json` is an inferred sidecar for the legacy 12: 35 `question_key` entries, 40 anchors, and 6 decisions' options/alternatives, each with a verbatim quote and `inferred: true`. It does not enter declared evidence, `basis.json`, or trust tiers; the panel shows declared and inferred columns separately.

A person creates cases with:

```text
/cobweb case freeze <source> [--case draft.md] [--id c-…] [--linked] [--source-url <url>] [--include <relpath>]…
/cobweb case add <external-dir> [--case file]
/cobweb case verify <c-id> [--by human:<id>]
/cobweb case list
/cobweb case check
```

`freeze` copies anchor and source targets into `assets/src/`, rewrites paths, computes the snapshot fingerprint, writes `status: draft`, removes any old `verified`, validates in a temporary directory, and only then renames it into place; any symlink on the source path is rejected (`E_CASE_SOURCE`, zero writes). `--linked` copies nothing: anchors must be URLs and the draft must carry a non-local source. `add` only registers an already-built external case directory in user state. `verify` confirms only an in-library new-style case (`<library>/cases/<id>/case.md`): appends a `human:<id>` verified record, moves `draft → stable`, writes the case `log.md`, keeps unknown fields, existing `verified` records, and the body intact, and does not refresh `generated`; legacy and externally registered cases stay read-only (`E_CASE_NOT_NEW`). `list` and `check` are read-only. This is human confirmation, not acceptance. `case new` (draft from scratch) and bulk import are not implemented.

## Theory

Theory is a local OKF library (`~/okf-lib` by default, multi-library capable): packs under `packs/`, each with concepts, `index.md` files, `log.md`, `sources`, `generated`, and optional human `verified` records. Ingested concepts start as `draft` and only a human confirmation promotes them to `stable`; trust tiers are derived from current records. Retrieval is lexical and shared with the project web; an optional dense layer can be merged when `@huggingface/transformers` is installed.

Decisions pin the theory node by `pack@sha256:<digest>/<rel>`. A changed pack does not rewrite old decisions; the panel and `check` report a stale or missing version, and `cobweb_show` still shows the current text with a note that the pinned version has changed. Blueprints are no longer a knowledge layer: three existing blueprints stay read-only, are excluded from the graph, search buckets, and `basis`, and `/blueprint` only runs `lint`.

## Retrieval and agent tools

**Four `cobweb_*` tools + two one-version aliases + six `memory_*` tools** (12 total) are registered for models. `cobweb_*`/`scribe_*` accept optional `library` and `root`; `memory_*` operate on `$STATE/memory` and are not library-scoped. Unknown parameters are `E_ARGS`; `generated` and `verified` cannot be passed; `at` is accepted only by `cobweb_find` as an anchor filter and is `E_ARGS` for the other tools. No tool calls a model, pops a confirmation dialog, or writes a sign-off.

| Tool | Purpose |
|---|---|
| `cobweb_find` | Search project, case, and theory buckets; returns hit cards (title, ref/read, status, trust, version, matched field, matched paths/anchors), not bodies. `scope` = `all` (default) / `project` / `case` / `theory`; filters `family`, `question_key`, `kind`, `path`, `at`; `include_inferred`; `top` per bucket (default 10, max 30). `path`/`at` filter the project bucket only (`path` matches concept `paths` and the path part of anchor `at`; `at` matches the full anchor `at` or a path prefix; leading `./` normalized, directory-boundary prefix match). Empty `query` lists items only with a narrowing filter or scope; a query that is not a valid reference falls back to lexical search with a note; a valid but missing reference only notes "reference not found" and does not fall back. |
| `cobweb_show` | Open one node or slice: project concept, project anchor, case overview/failures/checks, case decision `#dN`, case anchor `#aN`, theory node. `section` is a heading or `L<a>-L<b>`; `max_chars` defaults to 2000 (200–8000). Returns declared edges, warnings, and an explicit truncation note. |
| `cobweb_write` | Create, update, or remove a project concept; validates all fields, maintains indexes/log/`basis.json`, and returns the post-write structural check. Omitted fields are kept, `[]` clears, `null` is rejected. `if_match` gives optimistic concurrency; `remove:true` also applies to a Decision; a Decision can be revised, deleted, or retyped in place (`deprecated` can be reverted, `superseded_by` is editable, and field-level changes are logged); a strict YAML round-trip check runs before writing (`E_YAML_ROUNDTRIP`). |
| `cobweb_check` | Read-only structural check for `project` (default), `case`, or `all`, plus data readiness counts and gaps. `ok: true` means no `FAIL` in that scope, not that content is true or useful. |
| `scribe_ask` | One-version alias: `cobweb_find` restricted to case + theory. |
| `scribe_show` | One-version alias: `cobweb_show`, also accepting the old `{slug, file}` form. |

`cobweb_find` and `cobweb_show` append user-level `activity` entries (read/search events, never influence); `cobweb_check` writes nothing. `find` scores by the same IDF/coverage implementation as `/cobweb ask`, with title, tag, description, and body weights; it does not rank across buckets and does not judge content. `deprecated` items are not hidden and cards carry `status` (`null` when the record has none); the per-turn map excludes `deprecated` and notes "N deprecated (omitted)".

**Memory tools (first slice, 6):**

| Tool | Purpose |
|---|---|
| `memory_search` | Lexical search across user/project/session; returns only `active`, non-expired by default; `include` adds candidate/disputed/superseded/archived/rejected/all; `include_expired`; `mode` is lexical only in this slice. |
| `memory_read` | Read full entry + metadata by id/ref; increments `read_count`. |
| `memory_write` | Explicit write/update; `mode=direct|candidate`; governed by WRT-01; `supersedes`/`valid_until`; cannot set `verified`/`status`; cannot write `cobweb/`. |
| `memory_forget` | Archive / dispute / restore; hard delete only via `/memory purge <id> --yes`. |
| `memory_status` | Read-only: gate/preset/implementation counts/entry counts/pending/notices/budgets/last injection/audit/issues. |
| `memory_review` | Read-only: pending candidates/disputes/conflicts/expired list or inspect; cannot approve/dismiss. |

`memory_admin`/`memory_causal` are not implemented and are not registered.

The plugin registers two bundled skills: `cobweb` (web format, decision rules, the four cobweb tools, OKF provenance rules, the cobweb-vs-memory split, and what is explicitly out of scope) and `memory` (CTL-09: general-memory usage, candidate/human-confirmation flow, Settings → Memory panel guide, and current limits; it never writes `cobweb/`).

## Panel

The native panel is one hand-written browser module (no build step). It registers a right-sidebar tab, a full-width session view, and a composer chip; it no longer embeds `/okf/dash` or the old three-view library panel. The panel has **two pages: Web and Settings** (`web` is the default; a page mounts on first visit, and the inactive page is hidden). Readable strings live in `zh`/`en` dictionaries; data values are not translated. Styles use the shared `--sb-*` semantic tokens and `aria-*` current-state attributes.

- **Web (default), graph:** one ego graph from `/okf/net/graph` for the current project by default (depth 2, `limit 80`, evidence edges only); depth 1–3 and edge switches for evidence, citations/navigation, inferred, and personal edges. Node `+`/`−` expands decisions/anchors; the node list, layered list, simplified SVG, and edge list cover keyboard/screen-reader use; evidence/author/time/path details are shown. The advanced card has path finding, edge list/copy, and overlay add/remove (`aligns_with` requires evidence; `related` may be personal). Limits: 80 nodes/160 edges, no global force-directed graph, no timeline replay; `role`/`question_key` filters exist server-side, not as Web controls.
- **Web, search:** on demand only. The form submits `top=20`; “load more” re-requests `min(100, top + 20)`. An empty query with scope `all` is rejected inline; choosing a scope browses it. Results show scope counts, type, title, `question_key`, snippet, short ref; opening a result goes to `/okf/entry`, and “center on” re-centers the graph on its root (project/case/theory). No score; the lexical note is shown.
- **Web, entry links:** node clicks, search result “open”, and the project card's “open project page” all open `/okf/entry?ref=…&project=…` (plus `library` when multi-library) in a new tab with `noopener`. The graph itself has no inline detail pane.
- **Settings:** three subsections — **Memory** (default; master gate with inline confirm, 5 presets, 11 WIRED methods, per-session mode, candidates, read-only notices/unwired/design), **Library** (state, show, catalog, act, check, eval, download, recall, library switch over `/okf/lib/*`), **Project** (current project card with open-page/go-to-Web, AgentAsk prompt copy, project picker). Only the current subsection is mounted.
- **Entry HTML pages:** `/okf/entry` is read-only server-rendered HTML (project overview/concept/decision/anchor, case/decision/anchor, theory pack/node) with Safe Markdown, structured fields, relation lists, copyable ref, and internal links that preserve `ref`, `project`, `library`, and `theme`. 400/404 are friendly HTML; strict CSP, no external resources, no `x-scribe`, no activity, no writes. The page is readable without client JS.
- **Not current UI:** the old `ProjectPage`, `CaseDetail`, `CasesPage`, `TheoryPage`, and `SearchPage` components were removed from `client.js` per the P0 decision (the legacy boundary assertions were updated). `/okf/net/project|case|theory` are still public read-only endpoints but are not called by the Web page.

The panel only writes user overlay; project, case, and theory writes go through tools or commands, and the `/okf/entry` pages never write. When a refresh fails but old data exists, the page keeps that data and shows a retryable notice at the top saying stale data is being displayed; while refreshing, the root and pages expose `aria-busy` plus a small status line without blocking actions. Keyboard ←/→/Home/End on the two-tab tablist lands focus on the new tab (the page-title effect no longer steals it); mouse clicks still focus the page title.

## Commands

`/cobweb` (default `status`); `/scribe` is the same handler for one version. `/blueprint` keeps only `lint`. `/memory` is the general-memory / switch / human-confirmation entry (default `status`; see `/memory help`).

| Command | Action |
|---|---|
| `/cobweb ingest <file\|url> [--span] [--export] [--title T] [--out dir]` | Extract a document or URL into the library (the only path that calls a model); at most 24 sections per run by default, overflow/failures recorded explicitly, and re-ingesting the same document resumes from the first unprocessed section |
| `/cobweb ask <topic>` | Search packs lexically; records a library `influence.jsonl` + `activity.jsonl` event |
| `/cobweb eval [--verbose\|--baseline]` | Fixed 36-question retrieval evaluation |
| `/cobweb map` | Rebuild the library map file |
| `/cobweb lint [deliver]`, `/cobweb verify <path>`, `/cobweb why <path>` | Library output bundle checks and human confirmation |
| `/cobweb viz [pack\|cobweb\|produce] [--out file]` | Render or return a tree view; never writes render output into the project |
| `/cobweb lib …` | Library management (show, catalog, check, act, notes, eval, …) |
| `/cobweb project init\|status\|list\|use` | Create/update `basis.json` (under the project write lock), inspect readiness/basis, list registered projects, bind the current session/default project |
| `/cobweb case list\|check\|freeze\|add\|verify` | Case discovery/checks, freeze/register, and human confirmation (see [Cases](#cases)); `verify` confirms only in-library new-style cases |
| `/cobweb link\|note\|pin\|unpin …` | User-level overlay only (`human:<userName>`); never changes project, evidence, or `basis` |
| `/blueprint lint [pack]` | Legacy read-only lint; `build`/`fill`/`case` report that they are retired |

## HTTP endpoints

Routes are registered only when a DSH web host exists. `/okf/net` is registered as a prefix **raw handler** (not a `resource` that only answers GET/HEAD), so `POST /okf/net/overlay` and `POST /okf/net/memory` are actually reachable; `GET`/`HEAD` are read-only (HEAD has no body), `POST` is accepted for overlay and memory; request bodies are capped at 16 KB (`E_BODY_TOO_LARGE`); errors are uniform JSON without stack traces. `/okf/net/*` requires `x-scribe: 1`; missing header → 403. `/okf/net/memory` is a panel-only subset: `GET ?session=&cwd=` returns state/controls/review; `POST` accepts only the `enabled/preset/set/mode/approve/dismiss/reset` allowlist and its listed fields, rejecting `actor/verified/status` and other unknown keys; the actor is server-fixed to `human:<userName>`; `E_NOT_READY` maps to 503, and other error mappings are in [15](docs/plans/15-memory-panel.md).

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
| `GET /okf/net/memory?session=&cwd=` | Memory panel state: master gate/presets/11 WIRED controls/session mode/candidate review, dependency/conflict notices only (read-only, no side effects; no completion ledger, pending list, or method implementation status — use `/memory status --json` for those) |
| `POST /okf/net/memory?session=&cwd=` | Memory panel actions: `enabled/preset/set/mode/approve/dismiss/reset`; 16 KB, field allowlist, fixed actor; success returns the complete fresh state |
| `POST /okf/net/overlay` | Add/remove overlay edges/notes/pins (reachable through the raw handler; 16 KB body limit, 400 `E_BODY_TOO_LARGE` beyond; server sets `human:local`) |
| `GET /okf/entry?ref=&project=&library=` | Read-only entry HTML page: project overview/concept/decision/anchor, case/decision/anchor, theory pack/node (no `x-scribe`, no activity, no writes; 400/404 friendly HTML) |

`/okf/entry` is a separate `resource` prefix registered like `/okf/viz` (same library selection via `library` and `withLibrary`). It renders HTML, not JSON: Safe Markdown, structured fields, relation lists, internal links preserving `ref`/`project`/`library`/`theme`, strict CSP, no external resources. It needs no `x-scribe` and has no write path; errors are friendly HTML (400 bad/missing ref, 404 unknown, 500 generic without stack/internal paths/notes). It is read-only and does not record activity; a running `dsh-web` must be restarted to load the route.

`/okf/lib/*` serves library management (state, show, catalog, ask, concept, eval, dashboard, check, act). Write actions require `x-scribe: 1`; `ask`/`concept`/`eval` are GETs that write the ledger or scan the whole library, so they also require `x-scribe: 1` (403 without the header, no ledger write). In the two-page UI, these actions live in Settings → Library. `/okf/dash` remains for one version as a deprecated old dashboard; the client no longer references it. `/okf/viz/*`, `/okf/sample`, and `/okf/tokens.css` are retained. Routes for reports, projects, artifacts, exports, watch, confirm, distill, and budget are not registered.

## Install

In DSH, open **Plugins → Install** and use one of these addresses. The repository root is the plugin package.

| Method | Address | Notes |
|---|---|---|
| npm | `dsh-cobweb@0.3.1` | npm `latest`; **0.4.0 not on npm yet** (`npm publish` from this host → E404/E401; local token lacks publish permission). Maintainers: run `npm publish` in the release checkout with a publish right token. Old `@lime634/dsh-cobweb@0.3.0` and `@lime634/dsh-scribe` are deprecated |
| Personal DSH index | `https://lime634.github.io/dsh-cobweb/market/index.json` | Plugins → Discover → add index source; [market page](https://lime634.github.io/dsh-cobweb/market/); lists `0.4.0` (git source pinned to the `v0.4.0` commit) and `0.3.1` (npm) |
| DSH.SO market | `https://dsh.so/` | Entry submitted (queued for review); search `dsh-cobweb` once listed |
| Release tarball | `file:/absolute/path/dsh-cobweb-0.4.0.tgz` | Run `npm pack` in this repository; offline/intranet friendly |
| Local directory | `link:/absolute/path/to/dsh-cobweb` | Use while editing the source |
| Git tag/commit | `github:Lime634/dsh-cobweb#v0.4.0` | Repository `Lime634/dsh-cobweb`; this is how 0.4.0 is installed while npm 0.4.0 is pending; old `Lime634/dsh-scribe` links redirect on GitHub |

> **Replacing `dsh-scribe` or the old scoped package in a running profile:** restart DSH web (or reload the plugin) after switching the package. Both clients register sidebar tab kind `scribe`; until the old process is restarted, the old client module stays on screen and the new one fails to activate. On this host the restart was done on 2026-12-20 00:14 and the new client was verified live (including the right-sidebar scroll fix); a clean boot on 3081 was also verified. 0.3.0 was published as `@lime634/dsh-cobweb`; from 0.3.1 the package name is the bare `dsh-cobweb` — do not install both names side by side.

`npm pack` includes runtime files only: `index.js`, `client.js`, `src/`, `skills/`, `cobweb/` (this project's own web, 47 concepts / 19 decisions), `tools/`, `viewer/`, `locale/`, `evals/retrieval-cases.json`, `cordis.patch.yml`, `icon.svg`, READMEs, LICENSE, CHANGELOG, and `docs/{DETAIL,DESIGN,NETWORK}.md`. Tests, plans, and fixtures stay in the repository.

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
| `userName` | `owner` | `human:<name>` for `/cobweb verify`, `/cobweb case verify`, overlay commands, and `/memory approve` (`case verify --by human:<id>` overrides) |
| `memory` | see below | First-slice memory object: `enabled/preset/toolGroups/methods/options/scopes/sessionOverrides/capture`; defaults to `manual`, `memory_review` on, `memory_admin`/`memory_causal` off |
| `projections` / `notesDir` | `["okf","notes"]` / `notes` | Output layers and notes directory |
| `auto`, `idleMinutes`, `allowAssistant`, `includeUserClaims`, `maxInputTokens`, `contextTurns`, `maxClaims` | — | Parsed for compatibility; not wired |

State lives under `~/.local/state/dsh-cobweb` (override with `DSH_COBWEB_STATE_DIR` or `XDG_STATE_HOME`): `projects.json`, `bindings.json`, `cases.json`, `overlay/`, and `activity.jsonl`. First-slice memory lives in `memory/` (`user/`, `projects/`, `sessions/`, `settings.json`, `audit.jsonl`, `injections.jsonl`, `backups/`, `trash/`). Library state stays under `<library>/.state/` and `<library>/local/.scribe/local-okf/`; cases and annotations live under `<library>/cases/`. Lock files default to the system temp directory under `dsh-cobweb-locks/`; ingest has its own locks under `<library>/.state/locks/`. Old `DSH_SCRIBE_*` environment variables and a legacy `dsh-scribe` state directory are read only as fallbacks.

## Validation status

- **Tests:** the working workspace runs `npm test` on Node's built-in runner: 92 test files, **808 / 808 passing** (run on 2026-12-26; 0 fail, 0 skip; includes regressions for locks/YAML/Decision revision and deletion/case ingest resume/retrieval-memory/panel accessibility, the memory first-slice catalog/store/service/tools-command/inject-capture/wiring/relations and memory-panel regressions, the two-page panel wiring assertions, and the 16 `entry-page` contract tests; earlier memory-panel snapshots below were 89 files / 783 tests). Without the workspace's `examples/` and `research/` fixtures, the 3 fixture-dependent tests are skipped; CI runs the same suite on Node 20, 22, and 24 and checks `npm pack --dry-run`. Green tests prove behavioral assertions only, not correct content or effect.
- **Retrieval eval:** a fixed 36-question lexical set. Do not read its Top-5 as agent effectiveness.
- **Network eval:** 12 fixed tasks (T01–T12) answered on a baseline snapshot and a network snapshot, then blind-judged. Findings: theory-flip hypothesis 0/4 (not observed); project-constraint differentiation 0/4; clean differential 2/4 (T05 same question key + new case; T08 trust layer/no ranking), borderline; citations 0 missing and reverse changes/fabrication 0; panel usability (H4) not judged. The two snapshots differ in more than one variable, and the network copy lacked `test/`/`evals/` (35 `E_PATH_MISSING`), so these are directional observations, not a controlled proof.
- **Cost (post-hoc, 2026-12-19):** extracted from the persisted runner sessions after the blind judge. Network: 92 model calls, 164 tool calls, 21.19M total tokens, 10m15s; baseline: 67 model calls, 114 tool calls, 11.96M total tokens, 7m24s. The network arm was **more expensive on all four measures** in this run, so the cost-saving hypothesis is not supported; the arms differ in snapshots/tools/write probes, so this is one-shot and non-controlled. Details: `docs/plans/eval/runs/cost-20261219.md`.
- **GUI walkthrough (AI, 2026-12-19 record; 3080 was later restarted onto `dsh-cobweb`, and current restart status is in the 2026-12-26 memory-panel bullet below):** a scripted headless-Chromium W1–W8 pass, plus two independent AI reviewers, are archived under `docs/plans/eval/runs/walkthrough-20261219/` (the lead and both reviewers are AIs, not humans). Main paths were discoverable and the boundary copy was present (role labels, trust tiers, “not recorded”, adoption vs consultation, no ranking). The walkthrough found and led to fixes for: code-symbol anchor slices showing the file head instead of the matched symbol; a dead “show more” control; missing `anchorKind.*` and `case.detail.noCites` labels; wrong short hashes for `casefile:sha256:`/`snapshot:sha256:`; no reason shown for stale verifications; a case listing itself as a same-question precedent; two same-title “侧栏与仪表盘…” cases (the new pilot is now `（冻结试点）`; the old 12 cases are unchanged); and copy failure leaving no selectable prompt text (a `显示提示词` textarea; the “do not rewrite a decision in place” prompt rule added then was changed in the 2026-12-23 de-user-sourcing pass to “a Decision is the agent's own judgment and can be revised/deleted/retyped; user messages are not a project source”). A late 2026-12-19 follow-up fixed the right-sidebar panel having no scrollbar (the host `.tabBody` is `overflow:hidden` and the `layout=panel` `.net-app` did not scroll; `.net-app` now scrolls itself with the sticky header pinned to the scrollport), along with a narrow-pane graph add-edge form stretched by the longest `select` option and an overflowing prompt fallback box. A clean-boot check on 3081 confirmed all five pages scroll to the end without horizontal overflow (there were five pages then; a 6th Memory page was added on 2026-12-26; the panel is now the two pages Web/Settings, see [16](docs/plans/16-two-page-web-ui.md)). The no-data question “which decision was flipped by theory” still returns lexical hits, now with a fixed lexical-search note and “not recorded” context; retrieval does not judge causation. **Live 3080 note:** the DSH web process there started before the rename and still holds the old pre-rename `dsh-scribe` client module; the new client cannot activate while both register tab kind `scribe` (`sidebarRight: tab kind "scribe" is already registered`). A clean boot (`dsh web --port 3081`) loaded the current client and verified the fixes, including the sidebar scroll; restart `dsh-web` once to show the new client on your URL. This is not H4.
- **Memory first slice (2026-12-26):** 7 new `test/memory-*.test.js` files (including `memory-relations.test.js` for the 13 notices) + updated `test/glue.test.js` (12 tools / 4 commands / default manual with no `session/event` subscription); an independent code review was done before the notices increment (no blockers; 762/762 at that snapshot). After the 15:48 restart, this 3080 session successfully made read-only `memory_status` / `memory_search` / `memory_review` calls on the first-slice build; the notices patch was written after that restart and needs the next restart to load. No memory writing/capture walkthrough or real-use review yet. Green tests do not establish recall quality or that presets are useful.
- **Memory panel buttons (2026-12-26, first-slice subset):** the 6th page “Memory” (now the Settings → Memory subsection) and `/okf/net/memory` (`src/memory/panel.js`, `src/net/api.js` routing, `client.js` MemoryPage, 14 tests in `test/memory-panel.test.js`); full suite 89 files / 783 tests. Browser walkthrough on a clean-boot 3081: six tabs switch, Memory loads real state, reversible master-gate/preset/`CAP-01`/session-mode/WRT-01 save and reset work and were restored (settings back to config defaults, `manual`, `auto`), local range rejection and refresh-discard were checked, 420 px narrow width had no horizontal overflow, and keyboard roving worked; real memory entries were not written, and approve/dismiss is covered only by temp-dataDir tests (real pending items were all design; no candidate was created). At handoff 3080 was still the old process: a fresh session could load the new `client.js`, but `/okf/net/memory` needs a `dsh-web` restart; the old five pages are preserved. A delayed restart of `dsh-web` is scheduled after handoff and self-checks the endpoint (`/tmp/dsh-web-panel-restart.log`); after it fires, refresh the page (same-profile cookies survive a restart; a new token is only needed if the browser has no cookie). Independent review (no blocker; S2/N1/N2/N5 fixed, S1/S3 documented) is recorded in [15](docs/plans/15-memory-panel.md).
- **Two-page UI and entry pages (2026-12-26):** new `test/entry-page.test.js` (16 tests) and a rewritten `test/client-wiring.test.js` (22); `test/glue-web.test.js` now expects `/okf/entry` in the route list; full suite **90 files / 800 tests**. On 3080, the project entry page opened from Settings in a new tab returned 200 (137,674 bytes, title `项目 dsh-cobweb · 蛛网页`, 0 `[object Object]`), with internal links carrying `ref` + `project`. Headless Chromium at 1400×900 showed the graph columns at the default 600 px panel content width (no horizontal overflow; `scrollWidth == clientWidth == 624`), the relation list + narrow hint at 314 px content width (panel 338, no overflow), Settings subnavs working with the Memory section loading real state, the project picker showing `· 43 概念`, and AgentAsk left-aligned. The graph/list breakpoint is a container query on `.net-app`'s content width (600 px): the 600 px default panel shows the graph; 320–350 px panels show the list. This was a lead walkthrough only — not an independent review, not H4, not acceptance. See [16](docs/plans/16-two-page-web-ui.md).
- **Not done:** a **human** GUI walkthrough with 2–3 independent reviewers (W1–W8, at least one newcomer); a controlled/repeated cost comparison (the one-shot post-hoc extraction is in `docs/plans/eval/runs/cost-20261219.md`); cross-machine clone/zip ID stability; interactive end-to-end checks for every command. `cobweb_check` green and tests green are not content or effect evidence.
- **Known tool boundary:** `if_match` / `E_CONFLICT` and `E_DECISIVE_*` work, but placeholder counterfactuals/evidence can still pass — the tools validate shape, not truth; provenance honesty still depends on the writer. A Decision can be revised, deleted, or retyped in place, with field-level changes logged; `outcome`/`review` are optional records, not a review workflow. The 2026-12-19 evaluation's warning-only in-place edits and the short-lived append-only/immutability attempt are history and no longer describe current behavior; details are in `docs/plans/eval/runs/judge-20261219/report.md` and in the project's own `cobweb/constraints/provenance-and-trust.md`.

## Boundaries

- **No acceptance chain.** No gates, reports, sign-offs, scoring cards, project workflow, or AI signatures. Structural `ok` is not "passed".
- **The memory first slice is not full coverage.** 40 implemented / 34 partial / 17 design (`CTL-04/05/10` became partial for the panel/HTTP subset; `CTL-09` became implemented with the bundled memory skill/guide); only 11 WIRED methods are individually switchable, while 24 implemented methods are always-on/command-only, 9 invariants/interfaces (7 I + 2 X) are always-on, and 30 unwired partial + 17 design stay read-only; the memory panel is only the Settings → Memory subsection (not a full 91/80-item settings page, and no general HTTP API; the finished panel does not display the completion ledger or pending list), `memory_admin`/`memory_causal`, approval waterfall, semantic/graph/causal retrieval, external/team/sync/cloud/self-update, and model-summary capture/background/reflection are not implemented; `balanced` is partially implemented; some `okf`/`full` values fall back to `pending`. Dependencies/conflicts/first-slice gaps have only 13 non-blocking notices, not the full 13 §9 table or hard rejection. Do not claim 12/13 targets as present; see [14](docs/plans/14-memory-first-slice.md), [15](docs/plans/15-memory-panel.md).
- **The two-page UI and entry pages are a slice, not a full settings/entry system.** No cache and no virtual scroll; the Web graph is capped at 80 nodes/160 edges; search stops at 100 with no offset/cursor (load more re-requests a larger `top`); `/okf/entry` is read-only server-rendered HTML (no editing/comment/approval, no client-side data loading) and a running `dsh-web` must be restarted to load the route; the old six-page components were removed per the P0 decision (legacy boundary assertions were updated), and `/okf/net/project|case|theory` remain public read-only endpoints though the Web page no longer calls them. Settings has only Memory/Library/Project, not the full 91/80-item settings page. See [16](docs/plans/16-two-page-web-ui.md).
- **Project memory records only the agent's own judgments and artifacts.** User messages are task context, not a project source; do not write user requests/quotes/authorizations into `Constraint`/`Decision`/`why`/`influences`/`refs`. Decisions belong to the agent and can be revised/deleted/retyped; `outcome`/`review` are optional records, not a review/acceptance workflow.
- **No conversation distillation.** `/scribe run` and the idle auto-trigger are gone; `auto`/`idleMinutes` are inert. The only model calls are in `/cobweb ingest` (one per section, at most one repair per section; `--span` is extractive); at most 24 sections are handled per run by default, overflow/failures are recorded explicitly instead of silently dropping the rest, and re-ingesting the same document resumes from the first unprocessed section.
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
- The repository's own [`cobweb/`](cobweb/) is the format example: 47 concepts across seven types and 19 decisions, with `basis.json` and anchors into this code.
- [docs/plans/14-memory-first-slice.md](docs/plans/14-memory-first-slice.md) — memory first-slice record (what landed, what did not, how switches actually behave, tests and limits).

## License

[MIT](https://github.com/Lime634/dsh-cobweb/blob/main/LICENSE)

# Coding-agent rules for @annoto/ims-lti

Rules live here; every `CLAUDE.md` is a one-line `@AGENTS.md` import. Edit this file, never the
import. A rule that applies to one folder goes in a nested `AGENTS.md` there, with its own
one-line `CLAUDE.md` beside it.

## What this repo is

`@annoto/ims-lti` is a Node.js library for building LTI 1.0/1.1 Tool Providers: it validates launch requests signed with OAuth 1.0 HMAC-SHA1, rejects replayed nonces, and implements the Outcomes (grade passback) and Content extensions. It is published to npm; Annoto's own LTI integration services depend on it, and so do outside users, so every release is someone's production code.

It exists for the legacy LTI 1.x protocol only, and only security fixes are made here. A feature, a refactor, or newer-protocol work (LTI 1.3 / Advantage) is raised with the user before any work starts.

It began as a fork of `omsmith/ims-lti`, but the `upstream` remote no longer has any relation to it.

## Layout

| Package / folder                                                              | Role                                                                                               | Depends on                                                                     |
| ----------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `src/ims-lti.js`                                                              | Package entry (`main`): assembles the public exports                                               | every other `src/` module                                                      |
| `src/provider.js`                                                             | `Provider`: validates a launch (parameters, OAuth signature, nonce) and exposes its fields         | `hmac-sha1`, `memory-nonce-store`, `errors`, `extensions`                      |
| `src/hmac-sha1.js`                                                            | OAuth 1.0 HMAC-SHA1 request signer and verifier                                                    | `utils`, Node `crypto`                                                         |
| `src/nonce-store.js`, `src/memory-nonce-store.js`, `src/redis-nonce-store.js` | The nonce-store interface and its in-memory and Redis implementations                              | `nonce-store`; the Redis store takes a client the caller supplies              |
| `src/extensions/outcomes.js`                                                  | `OutcomeService`: LTI 1.1 Basic Outcomes, sent as signed XML POSTs to the consumer's grade service | `hmac-sha1`, `errors`, `utils`, `xml2js`, `xmlbuilder`, `uuid`, Node `http(s)` |
| `src/extensions/content.js`                                                   | Content extension: redirects that return content to the consumer                                   | `errors`                                                                       |
| `src/errors.js`, `src/utils.js`                                               | Error classes; shared helpers                                                                      | —                                                                              |
| `src/consumer.js`                                                             | `Consumer` placeholder that throws "Not Implemented"                                               | —                                                                              |
| `test/`                                                                       | mocha + should specs, one per module; `test/shared.js` holds shared behaviours                     | `src/`, `redis` (dev)                                                          |

Extensions build on the core (`hmac-sha1`, `errors`, `utils`); the core reaches them only through `src/extensions/index.js`, which `provider.js` loads to attach each extension to a launch. A helper used by more than one module goes in `src/utils.js`, and a new error class in `src/errors.js`.

## Public contracts

- The published npm package `@annoto/ims-lti`: what `main` (`src/ims-lti.js`) exports — `Provider`, `Consumer`, `OutcomeService`, `Errors`, `Stores`, `Extensions`, `supported_versions`, `version` — and the `files` it ships (`src`).
- The `Provider` API: the constructor `(consumer_key, consumer_secret, nonceStore, signature_method)`, `valid_request(req, [body], callback)`, `parse_request`, `has_role`, and the launch fields it sets (`body`, `student`, `outcome_service`, `ext_content`, …). Names are snake_case, inherited from the original library; new public members follow them.
- `OutcomeService`'s `send_*` and `supports_result_data` methods, and the Basic Outcomes XML they send to the consumer.
- The `NonceStore` interface consumers subclass: `isNew(nonce, timestamp, callback)` and `setUsed(nonce, timestamp, callback)`.
- `Extensions.Content.redirector`, which consumers replace to control redirects.
- The `(err, result)` callback convention and the error classes in `Errors`, which consumers match on.
- The runtime: Node.js LTS releases and newer. That is the only guarantee, and `package.json` declares no `engines` field.

Changing any of them is a behavior change, never a refactor. Before changing a shared module, grep its consumers across the repo; a signature change enumerates every call site.

## Docs

| Folder                       | What it holds                                                      |
| ---------------------------- | ------------------------------------------------------------------ |
| [docs/adr/](docs/adr/)       | Architecture decision records, immutable once `Accepted`.          |
| [docs/design/](docs/design/) | Design specs for a feature or subsystem.                           |
| [docs/plans/](docs/plans/)   | Implementation plans, task by task.                                |
| [docs/guides/](docs/guides/) | Guides, indexed by [docs/guides/README.md](docs/guides/README.md). |

Guides and READMEs mirror rules and code for humans: when a change makes one wrong — or a code comment or JSDoc — correct it in the same change.

ADRs, design specs and plans are decision records, not mirrors of the code. They change through the workflow that owns them — a ruling, or a deviation recorded where that workflow says — never just because the code drifted; a stale claim no ruling covers is reported to the doc's owner.

- **ADR** — a `Proposed` one is a draft, revised in place; an `Accepted` one is not rewritten — a changed decision is a new ADR that supersedes it, and the old one's status becomes `Superseded`. Deviating from any ADR is the user's call.
- **Design spec** — changes to record a ruling on the design, including an accepted deviation from it.
- **Plan** — revised in place until building starts; from then on its body stays as written and deviations go in its `## Addendum`.

Rules live in `AGENTS.md` files, never only in a doc: a doc may explain a rule, but no rule depends on reading one.

## Common tasks

| Command            | Effect                                                                                                      |
| ------------------ | ----------------------------------------------------------------------------------------------------------- |
| `npm ci`           | Install dependencies from `package-lock.json`; its `postinstall` deletes `xml2js/lib/xml2js.bc.js`          |
| `npm test`         | Run the mocha suite under nyc coverage                                                                      |
| `npm run lint`     | Run eslint over the repo (`eslint:recommended`, configured in `package.json`)                               |
| `npm run prettier` | Rewrite all of `src/` with prettier; not part of a fix — the write hook formats each file you edit          |
| `npm run verify`   | Lint, then test                                                                                             |
| `npm run coverage` | Upload the nyc report to Coveralls — it sends data to an outside service, so run it only when the user asks |

`npm run verify` is the aggregate check. It does not check formatting. `test/RedisNonceStore.js` needs a `redis-server` listening on localhost.

---

## Git

- Never include the Claude Code session link (`Claude-Session:` trailer, `https://claude.ai/code/session_...`) in commit messages, PR bodies, or issue and review comments.
- The `Co-Authored-By` trailer names `Agent`, never the full model/email.
- A PR body ends with `Co-Authored-By: Agent`, never with a "Generated with Claude Code" line or any other tool attribution.
- Issue and PR bodies, comments, and review replies are markdown as the forge renders it — headings, lists, links. Never wrap the whole text in a code fence; fence only code and command output inside it. A file named there is a permalink — its URL on the forge at a commit SHA (`git rev-parse HEAD`), with `#L<n>` for a line: the forge resolves a relative link against the page's own URL, where it leads nowhere, and shows a bare path as plain text.
- Run a push as a call of its own, with no other command in the same call — not chained, not in a script. A call that names a protected branch elsewhere, such as opening a PR against it, can match the protected-branch deny rows and block the push outright.

### Git Commit Conventions

Commits follow Conventional Commits

```
type(scope): short description
```

| Type       | When to use                                                                             |
| ---------- | --------------------------------------------------------------------------------------- |
| `feat`     | New feature or capability                                                               |
| `fix`      | Bug fix                                                                                 |
| `refactor` | Code change with no functional difference                                               |
| `test`     | Adding or fixing tests                                                                  |
| `chore`    | Maintenance, dependency updates                                                         |
| `devops`   | Infrastructure, CI/CD, agent config and dev tooling, migrations, deployment, DB scripts |
| `docs`     | Documentation only — READMEs, guides, design specs, ADRs, plans                         |

Scope identifies the affected package(s) or area.
Scope is optional for changes that span the whole repo or don't map cleanly to a single package.

**Rules**

- Description is lowercase, no trailing period.
- Use imperative mood: "add", "fix", "remove" — not "added" or "fixes".
- If a commit spans more than 2 scopes, omit the scope, keep only the type, and use a multi-line commit for details.

**Multi-line commits**

Prefer multi-line format whenever a commit includes multiple distinct changes — not just for PR squash merges. Use a single-line message only when the commit does exactly one thing.

Add a body listing the individual changes as bullet points. Omit iterative `type(scope)` bullets that only refine or clean up work introduced earlier in the same PR — include only bullets that add distinct value.

**Bullet prefix rule:** if every bullet has the same `type(scope)` as the subject line, omit `type(scope):` from all bullets and write only the description. If any bullet differs, include `type(scope):` on all bullets.

### Git Branch Rules

- **Protected branches: `main` — commits land there only via PRs or automated tooling, never manually.** Always work on a feature branch and open a PR.
- Branch naming: `feat/<description>`, `fix/<issue-number>-<description>`, `refactor/<issue-number>-<description>`, `docs/<issue-number>-<description>`, `devops/<description>`.

### Issues

Issues carry the label of their kind: `bug` for a defect or regression, `enhancement` for a feature or behavior change; `refactor` (cleanup with no behavior change) and `documentation` (docs-only work) are created the first time an issue needs them. Title: one specific line naming the area and the symptom, capability, or target.

### Pull Requests

- Label the PR to match the issue it closes, adding `security`, `breaking`, etc. when they apply.
- The PR body closes its issue (`Closes #<n>`).

---

## House rules

### Workflow rules

- **When the user asks a question, discuss first** — don't jump to implementation or edits as a response.
- **Be direct and concise** — no pleasantries, no preamble, no filler. Disclaimers and caveats stay short; the response goes to the main answer. Asked to explain something, give the high-level summary unless depth is asked for. Shorthand the reader has to ask about is not concise: the follow-up costs more than the words it saved.
- **Name the actual thing.** A reply names a thing as the code or the issue does — the key, field, function or file — never by a label coined while working: "`retry_after_ms` (the backoff knob)", not "the backoff knob".
- **Communicate in plain English.** The simplest everyday words that carry the idea; a technical term you introduce or refer to gets a few words of definition the first time it appears. Tables, lists and headings follow this as much as prose; compressed formats are where coined labels slip in. State each fact once.
- **Name a file by its path.** In a reply to the user, a file is its path in backticks, relative to the folder the session started in, with `:line` when a line matters — `src/server/routes.ts:42`. The terminal resolves that path against the starting folder, even after the session moves into a worktree, and opens it on click, at the line; it opens no markdown link to a relative path. So a file in a worktree carries the worktree's folder — `.claude/worktrees/<name>/src/server/routes.ts:42`.
- **Report an edit, don't paste it.** What changed, where (its path), and why — the user reads the file.
- **Feedback in chunks.** Review findings or suggestions you volunteer in an interactive conversation come in chunks of up to five points, saying how many remain. A skill's prescribed report is presented as that skill says, and an unattended run sends the whole report in one message.
- **Ask before adding a dependency.** Prefer what the repo already has.
- **Ask before generating `.md` docs**, unless explicitly instructed otherwise.
- **A document is as long as its task needs.** Cover the substance; no filler sections, restated summaries, or boilerplate. A skill's or template's required sections are substance — the rule governs what fills them and what is added beyond them.
- **Search the web for current docs when a task depends on an external fact** — a dependency, framework, API, tool, platform service, or a standard or spec (e.g. OWASP, WCAG). Training data is stale; verify against the installed or adopted version before applying advice.
- **If a rule conflicts with a task, ask** — don't silently bypass.
- **TDD is mandatory for features, fixes, and behavior changes** — the `tdd` skill's full cycle (RED, GREEN, PROVE RED, REFACTOR).
- **`npm run verify` must pass before committing.** Before reporting a PR ready, run it again plus whichever manual checks Common tasks names.

### Technical rules

- **Design principles: DRY, KISS, YAGNI, SOLID — in that order of frequency.** Don't abstract until the second duplicate. Don't add config knobs, hooks, or generics for a use case that isn't in the diff. An established codebase pattern is not over-engineering: repeating it for new code is expected; flag as YAGNI only abstractions nothing in the codebase uses.
- **Tests live under `test/`, one PascalCase file per module — `test/Provider.js` for `src/provider.js` — with shared behaviours in `test/shared.js`.** Every new public function, type, or component ships with tests in the same commit; cover the happy path, the documented edge cases (empty, null, error), and failure paths. Tests exercise real logic.
- **Document non-obvious logic only.** A short comment explaining _why_ (invariant, workaround, protocol quirk, ADR reference) is welcome. Don't restate _what_ the code does.
- **Never count what the text lists.** "The three options", "both callbacks", "these five steps" — in a doc, a comment, a docstring, or a commit body — go stale the moment an item is added or removed. Let the list carry its length.
- **When a code question is really an architecture question, read the ADR before editing.** A boundary or a shape that looks wrong was decided, not overlooked.
- **Follow existing code patterns.** Different areas may differ in style — adapt. When existing code and these rules disagree, the rules win for the code you write; existing code changes only where the fix needs it.

### Checks and evidence

Each of these exists because its absence ships something wrong.

- **Every claim in a report is audited against a tool result from this session.** Report only work you can point to evidence for, and say explicitly what is not yet verified. Outcomes faithfully: a failing test with its output, a skipped step named, and what is done and verified stated plainly, without hedging.
- Every guard, gate, or check must be provably able to fail: break what it guards, watch it go red, revert. A check you cannot demonstrate red is not a check.
- Catches fail closed. A tool error, an empty result, or a skipped step never reads as "no findings".
- Numbers in commit messages and PR bodies are prose; evidence is the command that ran and its exit status.

## Security

When writing or reviewing code, check for the following. The categories follow the [OWASP Top 10:2025](https://top10.owasp.org/2025/); look an item up there for depth. Severity: **HIGH** = blocker,
**MEDIUM** = should fix, **LOW** = consider fixing but always notify the team.

### HIGH — Blockers

- **Hardcoded credentials or API keys** (A07 Authentication Failures) in source code or committed config files.
- **Sensitive data exposure** (A01 Broken Access Control; written to logs, A09 Security Logging and Alerting Failures): secrets, tokens, or PII written to logs, included in error output, or returned beyond what the caller needs.
- **Untrusted input reaching a shell, a query, a parser, or a filesystem path unvalidated** (A05 Injection; path traversal, A01 Broken Access Control) — injection and path traversal. Parameterize queries; sanitize any path built from input.
- **Missing input validation** (A05 Injection): launch parameters and the XML a consumer's outcome service sends back are untrusted until checked — validate them before use, and never let them reach a URL, a header, or an XML document unescaped.
- **Tenant isolation** (A01 Broken Access Control): every read, write, cache key, queue message, file path, and outbound call is bound to the requesting tenant (`oauth_consumer_key`) and enforced where the data is owned — whatever the isolation model: a shared schema, a schema or database per tenant, or separate deployments. A missing check lets one tenant read or modify another's data. Cross-tenant access exists only through an explicit, documented mechanism.

### MEDIUM — Should fix

- **Cryptographic failures** (A04 Cryptographic Failures): weak algorithms, hardcoded IVs, home-rolled crypto, insufficient key lengths, missing key management; secrets encrypted at rest and in transit across all layers, including infrastructure.
- **Unhandled errors** (A10 Mishandling of Exceptional Conditions) — an async error not caught (a floating promise, a missing `await`); an uncaught rejection, panic, or exception that leaks a stack trace or internal state to a caller.
- **Insecure defaults** (A02 Security Misconfiguration): a shipped default — a config option, a feature toggle, an exposed surface — is the secure choice, and the user opts out. In a published library or SDK, every default is each consumer's production config.
- **Authentication failures** (A07 Authentication Failures): credential verification bypassed or weakened — token checks (signature, issuer, audience, algorithm, expiry), session handling, or API key validation.
- **SSRF** (Server-Side Request Forgery; A01 Broken Access Control): a caller-controlled URL used in a server-side request without allowlisting or validation.
- **Integrity of external payloads** (A08 Software or Data Integrity Failures): webhook callbacks, OAuth or SSO launches, and third-party responses are verified (signature, HMAC, JWT validation) before trust; internal queue messages are inside the trusted boundary.

### LOW — Consider

- **Vulnerable or outdated components** (A03 Software Supply Chain Failures): when adding or upgrading a dependency, verify it has no known CVEs and is actively maintained.
- **Verbose error messages** (A10 Mishandling of Exceptional Conditions) that reveal implementation structure to clients.

## Code conventions

### General

- No magic numbers or strings — named constants.
- No commented-out code. A `TODO` / `FIXME` references a ticket or states a clear action.
- No logging or debug prints in shipped code — the library reports through the callback or a thrown error.
- Prefer early return over nested conditionals; split a function with many branches.
- When an internal function takes more than two parameters, two of the same type, or any boolean, it takes one named argument object instead. A public method keeps the positional shape of its siblings, and an existing public signature changes only by adding an optional argument at the end, before the callback.
- Lint every file you touch before finishing (`npx --no-install eslint <file>`); lint errors are often real bugs — a missing await, an unhandled error, a wrong import.

### JavaScript

- CommonJS (`require` / `module.exports`) with no build step: `src/` ships as written, so it uses only what the oldest supported Node.js LTS runs.
- Async work takes a Node-style callback `(err, result)`, never a promise. The callback is always the last positional argument, after any argument object, and isn't counted by the argument-object rule above. A failure calls back `(err, false)` with an error class from `src/errors.js`. A function that takes a callback never throws: it catches and reports through the callback, as the `send_*` methods in `src/extensions/outcomes.js` do. Synchronous argument checks in a constructor throw instead (`ConsumerError`, `ParameterError`).
- A callback the caller may leave out defaults to a no-op function.
- Public methods and fields use `snake_case`; internal methods add a leading underscore: `_valid_oauth`, `_send_request`.
- The `decaffeinate suggestions` header comments, `__guard__`, `initClass` and the immediately invoked functions are left over from an automated CoffeeScript conversion. New code doesn't copy them, and a fix doesn't clean them up beyond the lines it touches.
- Tests assert with `should` (`value.should.equal(x)`); behaviour shared between implementations, such as the nonce stores, is written once in `test/shared.js`.

## Permissions when running unattended

This section applies when you run as a subagent, in a background task, or in a non-interactive session — anywhere a permission prompt has no one to answer it. An interactive session simply asks; a denied call there means the user declined, so adjust the approach rather than retry it.

Unattended, a denied tool call is a silent failure mid-workflow. A call must pass both the tools the session has and the project's permission lists (`.claude/settings.json` for Claude Code — `permissions.allow` is auto-approved, `permissions.deny` is blocked). Read them at the start and plan around them.

- Each piped variant of a shell command needs its own allow entry: `Bash(git log*)` does not cover `git log | head`.
- Fetch only allowed domains; call only allowed MCP tools; check the deny list for path restrictions before editing.
- When a needed tool is missing, try a permitted alternative; if none exists, stop and report — do not retry the denied call.
- At the end of your work, list any tool you needed but could not use, so the user can extend the settings:

```
MISSING PERMISSIONS:
  - <Tool>(<pattern>): <why needed>
```

# Changelog

## Unreleased

## 0.3.1 - 2026-12-22

- New identity: a new logo, palette and typeface across the dashboard, the
  exported report, the website and the practice site. Red marks what you do,
  blue what the machine repeats.
- Clicking a link while teaching or in manual control no longer shows a
  navigation error in the dashboard.

## 0.3.0 - 2026-12-22

### Try it and connect it

- `npx free-computer-use demo` opens the dashboard and replays a ready-made
  procedure on a bundled local simulator, with no model key, clone or `.env`.
  Its data lives in a temporary folder that is deleted when the demo stops.
- MCP: `list_procedures` finds saved procedures and reads parameter values from
  a request; `run_procedure` replays one. The person sees the values with each
  approval. Procedures with secret parameters are refused over MCP.
- `agent procedures export <id> --playwright` and the dashboard's **Playwright
  script** link write a procedure as a standalone script. Values are asked for
  at run time, and steps that may send or publish something ask in the terminal.
- The package also installs a `free-computer-use` command, the same as `agent`.

### Providers

- Provider registry for the Claude API, DeepSeek, OpenAI, any OpenAI-compatible
  endpoint, and the Claude Code and Codex CLIs, with a per-task provider and
  model choice in the CLI and dashboard.
- Real connection tests (`agent providers test`, dashboard **Test connection**),
  write-only key storage in the macOS Keychain or a private file, retries with
  `retry-after`, error hints, Claude prompt caching, refusal handling, fallback
  providers and escalation to a stronger model.
- The Claude subscription route runs Claude Code with `--safe-mode` and needs
  2.1.310 or newer.
- The Claude Code and Codex CLI routes retry a timed-out call or an answer that
  is not JSON once. `FCU_CLI_TIMEOUT_MS` raises the 60 s limit per call.

### Procedures

- Durable procedures with names, descriptions, typed parameters, versions, run
  history and success rate; rename, edit, duplicate, restore, delete, export and
  import from the dashboard and `agent procedures`.
- Teach mode: record a demonstration, write steps in English or French, or save
  a completed run. When stuck, a run can pause and record a human demonstration
  of the failing step.
- `require "text"` (`exige`) in written steps checks the starting page; when
  it is missing, for example when signed out, the run pauses for you.
- Requests in other words or in French find a procedure and fill in its
  parameters; only missing values are asked for.
- Replays try recorded alternative targets first, repair a single changed step
  with the model, and save the repair as a new version.
- Local Play Console simulator and a Google Play release tutorial. The
  simulator can ask for a developer account first (`?accounts=2`) and block a
  submission with a policy error (`?blocked=1`).

### Vision and repairs

- Opt-in vision fallback (`FCU_VISION=1`): late repairs send a viewport
  screenshot with form fields masked, and the model can click a point. Points
  are never saved into procedures or learned workflows.
- Uploads aimed at a button that opens the file chooser now work.
- A step that times out says whether the control was disabled and quotes the
  page's error message.
- A repair that restates the following steps no longer runs them twice, and a
  repair that drops a duplicate step lets the completion checks decide.
- A procedure replay with two broken steps plans the rest from the current page
  instead of repairing step by step, and still requires the procedure's checks.
  Each new version keeps the old targets as alternatives, step by step, even
  when a repair added or dropped a step.
- Success texts can list the same text in another language. After a re-plan,
  the verified translation is added to the saved check; the model cannot
  replace that check.
- `npm run benchmark:procedures` measures a first run, replays, a minor UI
  change and a French UI against the Play simulator with a real model.

### Safety

- More sensitive-action wording (deploy, roll out, release to production, share,
  invite, change access) in English and French. Approvals show what is on the
  page.
- Sign-in pages, "Verify it's you" and 2-Step Verification pages pause the run
  for the user.

### Site, README and demos

- The project site and README lead with procedures, the Google Play walkthrough,
  measured replays and live provider evidence.
- New recorded demo: a Play release procedure written once, then replayed from a
  French request with zero model calls (`scripts/capture-procedure-video.ts`).
  The incident investigation was recorded again on the current dashboard.

## 0.2.23 - 2026-09-27

### Security

- Redact OAuth `state`, OpenID Connect `nonce`, and common CSRF/XSRF and session
  identifier query values from traces, provider prompts, and history output.
- Apply the same protection to URL fragments and older saved traces displayed by
  the CLI or dashboard.

## 0.2.22 - 2026-09-27

### Reliability

- Reuse learned workflows when a single-page app needs a short, bounded wait
  to hydrate its controls.
- Record observed page changes after each action and avoid sleeping after a
  zero-timeout verification check.

### Security

- Reject malformed UTF-8 dashboard JSON bytes instead of storing replacement
  characters; preserve valid Unicode split across network chunks.

## 0.2.21 - 2026-09-27

### Fixed

- Preserve Unicode characters when JSON dashboard requests split a UTF-8
  character across network chunks, while enforcing the 64 KiB limit on raw bytes.

## 0.2.20 - 2026-09-27

### Reliability

- Contain synchronous event-listener exceptions and async listener rejections
  so browser tasks continue and other listeners still receive events.

## 0.2.19 - 2026-09-27

### Reliability

- Keep browser tasks running when an event subscriber throws, and continue
  delivering the event to other listeners.

## 0.2.18 - 2026-09-27

### Security

- Keep blocked background text out of repair fragments around visible dialogs.
- Include visible content from open shadow roots in targeted repair fragments,
  while preserving hidden-content and sensitive-value filtering.

### Fixed

- Preserve visible descendants that override hidden ancestor visibility, and
  exclude collapsed content from observations and repair context.

## 0.2.17 - 2026-09-27

### Fixed

- Include open shadow-root markup in reported DOM size and compression metrics.

## 0.2.16 - 2026-09-27

### Security

- Respect assigned slot ancestors when filtering hidden or inert content from
  observation, repair context, and text, table, link, and record extraction.

### Fixed

- Preserve visible slotted content during text extraction when hidden slot
  branches are omitted.

## 0.2.15 - 2026-09-27

### Security

- Resolve shadow-root labels when classifying and fingerprinting sensitive
  controls, and cancel entry if a label changes while approval is pending.
- Redact labeled payment values and omit hidden shadow content from extraction
  and repair context, including content outside an open modal.

### Fixed

- Apply the same composed-tree visibility rules to text, table, link and record
  extraction so open shadow roots respect hidden and inert ancestors.

## 0.2.14 - 2026-09-27

### Security

- Scope profile filling to a single unambiguous form.
- Evaluate visible action text with accessible labels before approving risky
  browser actions.

### Reliability

- Skip replay when learned-workflow completion checks already pass.
- Keep the agent and approval queue recoverable after trace-store and listener
  errors.
- Validate provider token usage against reserved output and reported input
  counts.

## 0.2.13 - 2026-09-27

### Security

- Detect sensitive fields from common labels and hints, require approval before
  text entry, and recheck the target after approval.
- Mask sensitive form values in record extraction and accessibility snapshots,
  including textareas and selects.
- Require approval for image-based form submission controls.

### Fixed

- Verify form submissions against the clicked or Enter-activated submitter's
  effective action and method, including `formaction` and `formmethod`.
- Search the full text source before applying an extraction result limit.
- Bound streamed model responses before parsing.

### Performance

- Index learned-workflow and chronological run-history lookups.

## 0.2.12 - 2026-09-27

### Fixed

- Ignore page-controlled or duplicate DOM references during browser target
  resolution, and recover when page-owned reference state is malformed.

- Validate the observed role and accessible name before resolving a stored DOM
  path, including duplicate form controls.

## 0.2.11 - 2026-09-27

### Fixed

- Ignore malformed or incompatible learned workflows so tasks can fall back to
  the planner instead of failing or replaying a mismatched cache record.

## 0.2.10 - 2026-09-27

### Fixed

- Report the installed package version in the MCP server initialization
  handshake.

## 0.2.9 - 2026-09-27

### Fixed

- Give repeated state/action loops one bounded provider repair chance before
  stopping, without retrying the same loop indefinitely.

### Performance

- Check independent task completion conditions concurrently.

## 0.2.8 - 2026-09-27

### Fixed

- Keep compressed table summaries valid JSON, mark omitted rows and report
  truncation instead of presenting partial tables as complete.

## 0.2.7 - 2026-09-27

### Fixed

- Bound page title, URL, heading and warning summaries so oversized page
  metadata cannot consume planner context before interactive controls.

## 0.2.6 - 2026-09-27

### Fixed

- Keep unchanged controls and page data in follow-up planner context when a
  compact page diff would omit them. Use diffs only when they contain the full
  current snapshot needed by the next stateless provider call.

## 0.2.5 - 2026-09-27

### Changed

- Planner responses no longer repeat the task goal. The runtime keeps the
  validated original goal, preserving the 4,000-character limit while leaving
  more output budget for steps, actions and checks.

## 0.2.4 - 2026-09-27

### Fixed

- Enforce the shared 4,000-character task-goal limit in the agent API before
  browser startup or trace creation, matching CLI, dashboard and MCP behavior.

## 0.2.3 - 2026-09-27

### Fixed

- Accept planner goals up to the same 4,000-character limit as the dashboard
  and MCP task APIs.

## 0.2.2 - 2026-09-26

### Fixed

- Keep the planner page context within its configured character budget, including
  recent tabs and extracted evidence from earlier pages.
- Bound retained extraction previews and serialize only compact slices of
  structured results.

## 0.2.1 - 2026-09-26

### Changed

- “First/top N links” tasks now accept any available count up to the requested
  limit instead of failing when the page contains fewer links.
- The local HTTP proxy retries one bodyless GET/HEAD after a reused-socket
  reset; requests that could cause side effects are never replayed.
- The HTTP proxy drops requests canceled during DNS lookup and aborts in-flight
  upstream HTTP requests when the browser disconnects.

### Security

- Redact recognized GitHub, GitLab and Slack token prefixes from prompts, traces
  and history output.

## 0.2.0 - 2026-09-26

### Added

- Deterministic, provider-free extraction of visible page text and links.
- Bounded extraction of the first 1–1000 visible links, with exact-count
  verification.

### Changed

- Zero-timeout selector checks return immediately instead of waiting through a
  polling interval.

### Fixed

- Element verification evaluates all matching elements, avoiding a false
  failure when a later match satisfies the condition.

## 0.1.0

### Added

- Local Playwright browser workspace with explicit origin permissions, sensitive
  action confirmation, result checks and compatible workflow replay.
- API-key provider routes and local Codex / Claude Code subscription CLI routes.
- Local dashboard, command-line diagnostics, synthetic practice lab and public
  evidence reports.
- Support, provider, security, local-data and reproducible validation guides.

### Security and privacy

- Browser profiles, traces, workflows and downloads stay in local storage, which
  is not encrypted and has no automatic expiry.
- Provider support and tested platform limits are listed in
  [the support matrix](docs/SUPPORT_MATRIX.md).

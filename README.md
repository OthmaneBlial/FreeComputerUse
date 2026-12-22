<h1 align="center">FreeComputerUse</h1>

<p align="center"><strong>A browser agent you teach once. It replays the task on your machine without calling the model.</strong></p>

https://github.com/user-attachments/assets/1ae17065-d5f6-47c7-abd1-488428061bb5

```bash
npx free-computer-use demo
```

<p align="center">
  <a href="https://www.npmjs.com/package/free-computer-use"><img alt="npm version" src="https://img.shields.io/npm/v/free-computer-use?style=flat-square&labelColor=15171c&color=2743d8"></a>
  <a href="https://github.com/OthmaneBlial/FreeComputerUse/releases/latest"><img alt="Latest GitHub release" src="https://img.shields.io/github/v/release/OthmaneBlial/FreeComputerUse?style=flat-square&labelColor=15171c&color=2743d8"></a>
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-2743d8?style=flat-square&labelColor=15171c"></a>
  <img alt="Node.js 22.13 or newer" src="https://img.shields.io/badge/Node.js-22.13%2B-2743d8?style=flat-square&labelColor=15171c">
</p>

The demo needs Node.js 22.13+ and Google Chrome. It opens the dashboard and replays a saved procedure on a small website that runs on your computer. There is no key, account, clone or `.env` file, and its data is deleted when you stop it.

<!-- npm-pending -->
> **npm still serves 0.2.23, which has no demo.** Until 0.3.0 is there, run the same demo from the GitHub release:
>
> ```bash
> npx -y --package https://github.com/OthmaneBlial/FreeComputerUse/releases/download/v0.3.0/free-computer-use-0.3.0.tgz free-computer-use demo
> ```
<!-- /npm-pending -->

[Why](#why-it-is-different) · [Teach and replay](#teach-and-replay) · [Features](#features) · [MCP](#use-it-from-claude-code-codex-or-cursor) · [Benchmark](#measured) · [Comparison](#compared-with-other-tools) · [Security](#security) · [FAQ](#faq) · [Website](https://othmaneblial.github.io/FreeComputerUse/)

## Why it is different

Many browser agents ask a model what to do at every step, on every run. That makes sense the first time. It is a waste the fiftieth time you publish a release, download an invoice or fill in the same form.

FreeComputerUse saves the task as a **procedure**: readable steps with named values.

- **Replays cost nothing.** While the page still matches, no model is called.
- **A changed page is a small repair.** If a button was renamed, the model fixes that step and the fix is saved.
- **You keep the last word.** Publishing, paying and deleting ask you every time, even in a procedure you recorded.

## Teach and replay

![The dashboard records a task, finds it again from a new request, replays it with zero model calls, then repairs one renamed button](docs/media/teach-and-replay.gif)

**1. Teach it** in any of four ways:

| | |
| --- | --- |
| **Show it** | Press **Teach me** and do the task in the live browser. |
| **Write it** | List the steps in plain words. |
| **Keep a run** | Save a task that a model completed. |
| **Show one step** | When a step fails, do it yourself. Your action is saved. |

**2. Ask for it** in other words:

```text
Publish the app "Snake Arena" to production with ./build/snake-1.5.aab
```

It finds the procedure, reads the app and the file from the sentence, and asks only for what is missing.

**3. Replay it.** Playwright runs the steps on your machine, and a check at the end confirms the result.

The recording above is a real session on the bundled Play Console simulator, which is not Google software. That request ran 9 browser actions with 0 model calls. After the site renamed a button, the next run used 2 model calls and repaired 1 step. The run after that was back to 0. [How it was recorded](scripts/capture-launch-video.ts) · [Teaching guide](docs/TEACH.md)

## Features

| | |
| --- | --- |
| **Procedures** | Named values, alternative labels, a success check, versions you can restore, JSON import and export |
| **Smart replay** | Saved alternatives first, then a model repair of the step that failed |
| **Playwright export** | A readable script with no secrets or saved values in it. It asks before sensitive steps |
| **MCP server** | Claude Code, Codex or Cursor can list and run your procedures |
| **Goals in plain words** | Without a procedure, a model plans typed actions in small batches |
| **Live dashboard** | Watch the browser, take control, pause, edit the plan, read the log and the cost |
| **Approvals** | New sites and sensitive steps wait for you |
| **Your choice of model** | Claude, DeepSeek, OpenAI, any OpenAI-compatible API, or a signed-in Claude Code or Codex CLI |
| **Retries and fallback** | Backup providers, escalation to a stronger model, and limits on calls, tokens and cost |
| **No-key reading** | Extract text, links or a table from a page without any model |
| **Files and sessions** | Uploads, checked downloads, iframes, tabs, and a browser profile that keeps you signed in |
| **Optional vision** | A masked screenshot as the last resort, off by default |
| **Reports and history** | Each run is stored locally, with a result you can save as HTML |

## Install

```bash
npm install --global free-computer-use
FCU_BROWSER_CHANNEL=chrome free-computer-use ui
```

Open **http://127.0.0.1:4318**. Teaching, replaying and reading pages work without a key. Add one when you want a model to plan or repair:

```bash
free-computer-use providers set-key deepseek
```

<details>
<summary>Run from source</summary>

```bash
git clone https://github.com/OthmaneBlial/FreeComputerUse.git
cd FreeComputerUse
npm ci
FCU_BROWSER_CHANNEL=chrome npm run dev
```

</details>

More detail: [install and permissions](docs/INSTALL.md) · [troubleshooting](docs/TROUBLESHOOTING.md)

## Use it from Claude Code, Codex or Cursor

Teach a task in the dashboard, then let your coding agent run it.

**Claude Code**

```bash
claude mcp add free-computer-use --env FCU_BROWSER_CHANNEL=chrome --env FCU_DATA_DIR="$HOME/.free-computer-use" -- npx -y free-computer-use mcp
```

**Codex**

```bash
codex mcp add free-computer-use --env FCU_BROWSER_CHANNEL=chrome --env FCU_DATA_DIR="$HOME/.free-computer-use" -- npx -y free-computer-use mcp
```

**Cursor**, in `~/.cursor/mcp.json`. Use a full path for the data folder:

```json
{
  "mcpServers": {
    "free-computer-use": {
      "command": "npx",
      "args": ["-y", "free-computer-use", "mcp"],
      "env": {
        "FCU_BROWSER_CHANNEL": "chrome",
        "FCU_DATA_DIR": "/Users/you/.free-computer-use"
      }
    }
  }
}
```

Teach into the same folder:

```bash
FCU_BROWSER_CHANNEL=chrome FCU_DATA_DIR="$HOME/.free-computer-use" npx free-computer-use ui
```

Then ask: *"List my saved procedures and run the release one for Snake Arena."* Approvals still go to you, so the host must support MCP form elicitation. Without it, sensitive steps are refused. [All six tools and their limits](docs/MCP.md)

## What people can use it for

- **Release an app.** Upload a bundle, add the notes and send it for review. [Google Play walkthrough](docs/GOOGLE_PLAY.md)
- **Download recurring documents.** Filter invoices, open the right one and check the file that arrived.
- **Fill in the same internal form** with new values each time.
- **Collect facts from pages.** Prices, tables and links, returned as a table or an HTML report.
- **Start a Playwright script** by doing the task instead of writing selectors.

[Goals to copy, with their checked results](docs/USEFUL_EXAMPLES.md)

## Measured

The same release, nine times, on the local simulator: explore, replay, change the interface, switch the interface language and back. A run counts only if the simulator holds the new version in review.

| Model, 25 October 2026 | Correct runs | First run | After a UI change | First run in another language | The other six replays |
| --- | :---: | ---: | ---: | ---: | ---: |
| DeepSeek Flash API, 3 trials | 27 of 27 | 8–9 calls | 3–4 calls | 6–8 calls | **0 calls** |
| Claude Code, `claude-opus-5-5` | 9 of 9 | 9 calls | 4 calls | 7 calls | **0 calls** |
| Codex CLI, `gpt-6.1-sol` | 9 of 9 | 12 calls | 3 calls | 9 calls | **0 calls** |

With DeepSeek, nine runs cost $0.0052 to $0.0057 in total. A first run took about 46 s and a replay 2.6 to 2.8 s. This is one task on one simulator, so it does not predict success on other websites. [Method, raw results and failures](docs/BENCHMARKS.md#procedures-and-token-savings)

## Compared with other tools

Checked against each project's own documentation on 22 December 2026.

| | FreeComputerUse | [browser-use](https://github.com/browser-use/browser-use) 1.0 | [Stagehand](https://docs.stagehand.dev) v4 | [Playwright](https://playwright.dev) |
| --- | --- | --- | --- | --- |
| **Made for** | Repeating your own web tasks | Open-ended tasks, from Python | Building browser automation in code | Tests and scripts in code |
| **Teach by doing** | Yes, in a dashboard | Separate project, [workflow-use](https://github.com/browser-use/workflow-use) | Not in its docs index | Yes, [codegen](https://playwright.dev/docs/codegen) writes code |
| **Repeat without a model** | Yes, on your machine | [History replay was removed in 1.0](https://github.com/browser-use/browser-use/blob/main/MIGRATING.md#removed-in-10) | [Cached actions](https://docs.stagehand.dev/v4/best-practices/caching), on Browserbase browsers only | Yes, scripts never call one |
| **When the page changes** | Repairs the step and saves a version | The model works it out on each run | `act()` falls back to the model | You fix it, or the [healer agent](https://playwright.dev/docs/test-agents) does |
| **Human approval** | Built in for sensitive steps | [You add a tool](https://docs.browser-use.com/open-source/tools) | [You add it in code](https://docs.stagehand.dev/v4/cookbooks/approve-form-submission) | You write it |
| **License** | MIT | MIT | MIT | Apache-2.0 |

**Choose something else when it fits better.** browser-use is stronger for open-ended tasks and hosted browsers. Stagehand suits a product you are coding. Playwright is the right tool for a test suite. The closest project is workflow-use, which also records a workflow and replays it without a model; its README describes it as very early and not for production.

## How it works

```mermaid
flowchart LR
  A[Your request] --> B{Saved procedure?}
  B -- yes --> C[Replay steps with Playwright]
  B -- no --> D[Model plans typed actions]
  D --> C
  C --> E{Step still matches?}
  E -- no --> F[Model repairs that step]
  F --> C
  E -- yes --> G{Sensitive?}
  G -- yes --> H[You approve]
  G -- no --> I[Check the result]
  H --> I
```

The model only sees a compressed view of the page and only returns actions from a fixed list. It cannot run shell commands or JavaScript. [Architecture](docs/ARCHITECTURE.md)

## Models

| Route | Setup | Tested live |
| --- | --- | --- |
| DeepSeek API | `providers set-key deepseek` | Yes, benchmark above |
| Claude Pro or Max plan | Sign in to Claude Code, `LLM_PROVIDER=claude-subscription` | Yes, benchmark above |
| ChatGPT plan | Sign in to Codex CLI, `LLM_PROVIDER=codex-subscription` | Yes, benchmark above |
| Claude API | `providers set-key anthropic` | Not yet, contract tests only |
| OpenAI API | `providers set-key openai` and `OPENAI_MODEL` | Not yet, contract tests only |
| xAI, Gemini, Mistral, OpenRouter and others | `LLM_PROVIDER=openai-compatible` | Not yet, contract tests only |

`free-computer-use providers test <id>` sends one real request to check yours. [Provider guide](docs/PROVIDERS.md)

## Security

- The browser, its profile, history and downloads stay on your computer. Your goal and the page context needed to plan go to the provider you choose.
- Sensitive steps ask on every run. A recording is never a standing approval.
- Passwords become values that are asked for again. They are never saved in a procedure or an export.
- Keys go to the macOS Keychain or a private file.
- Normal mode asks before each new site and blocks private network addresses. Ultra mode is opt-in and skips those checks.

Sensitive-step detection uses rules and can miss a deceptive page. Local data is not encrypted. Read the [security boundaries](SECURITY.md), [threat model](docs/THREAT_MODEL.md) and [local data guide](docs/LOCAL_DATA.md) before using personal accounts.

## Limits

- Tested on macOS with Chrome. Windows and Linux are unverified; [reports are welcome](https://github.com/OthmaneBlial/FreeComputerUse/issues).
- It does not solve CAPTCHAs or 2-Step Verification. It pauses so that you can.
- Request matching is word-based, so an unusual wording may not find a procedure.
- On the real Google Play Console, only the signed-out start was checked. The full release ran on the simulator.
- Open-ended tasks can fail, and the results depend on the model and the site.

## FAQ

<details>
<summary><b>Is it really free?</b></summary>

The software is MIT licensed and has no paid tier. If you use a model API, you pay its provider. Replays that need no repair call no model.
</details>

<details>
<summary><b>What happens when a website changes?</b></summary>

Saved alternatives are tried first. If none match, the model repairs that step and the fix becomes a new version, which you can undo. With no model configured, the run stops, or pauses so you can show the step.
</details>

<details>
<summary><b>Can it publish or pay for something without me?</b></summary>

Steps it recognises as sensitive wait for your approval on every run. The detection uses rules, so watch runs on important accounts.
</details>

<details>
<summary><b>Can I use the result without FreeComputerUse?</b></summary>

Yes. Export the procedure as a [Playwright script](docs/TEACH.md#export-to-playwright). It needs only Node.js and the `playwright` package.
</details>

<details>
<summary><b>Does it collect usage data?</b></summary>

The project has no telemetry. It contacts the websites you open and the model provider you configure.
</details>

## Contributing

Start with a [good first issue](https://github.com/OthmaneBlial/FreeComputerUse/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22), a test on Windows or Linux, or a task that failed for you. [How to contribute](CONTRIBUTING.md) · [Changelog](CHANGELOG.md) · [Support matrix](docs/SUPPORT_MATRIX.md)

If it saves you a repeated task, a star helps other people find it.

[MIT License](LICENSE)

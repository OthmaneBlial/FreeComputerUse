# Launch plan: 22 December 2026 to 20 January 2027

Goal: 1,000 GitHub stars from 72. That is about 31 a day, so one good front page matters more than thirty small posts. It is a target, not a forecast.

Nothing here has been posted. Every draft uses only results recorded in this repository. If you edit a number, check it against [the benchmark](../docs/BENCHMARKS.md).

**Rules for every post**

- Never buy, trade or ask for stars or upvotes. Hacker News and Product Hunt both object to it.
- Say that you made it. Post from your own account and stay for the replies.
- The drafts speak as you. Change any sentence about your own experience that is not true, and put the text in your own words. Hacker News in particular wants comments written by a person.
- One place a day. Rewrite the text for each place instead of pasting the same post.
- If someone reports a bug, open an issue, fix it, then reply with the link.

## Before you post anything

- [ ] **Publish to npm.** Until then `npx free-computer-use demo` fails for strangers, because npm still serves 0.2.23. Create a granular token with read and write access to `free-computer-use` on npmjs.com, then store it (the command asks for the value):

  ```bash
  security add-generic-password -U -a npmjs -s codex.npmjs.org.auth-token -w
  ```

- [ ] **Decide on 0.3.1.** The 0.3.0 package was built before the new logo and colours, and before the fix for a false navigation error in Teach mode. The film shows the new look. Publish 0.3.1 before Show HN so that the demo matches it.
- [ ] Run `npx free-computer-use demo` from an empty folder and watch it finish.
- [ ] Delete the `npm-pending` blocks in `README.md` and `docs/index.html`.
- [ ] Try the demo on one other computer, ideally Linux or Windows. Neither has been tested.

## Calendar

| Date | Do | Done when |
| --- | --- | --- |
| Tue 22 Dec | Release, README, film, site, five starter issues | Finished, except npm |
| Wed 23 Dec | Publish to npm and work through the list above | The npx command works for a stranger |
| Thu 24 to Sat 26 Dec | No posts. Few people are reading | |
| Sun 27 Dec | Ask three people who automate browsers to try it while you watch. Ask for problems, not stars | Three lists of problems |
| Mon 28 to Wed 30 Dec | Fix the worst problem from each list | Fixes released |
| Thu 31 Dec to Fri 1 Jan | Rest. Read each community's current rules | Rules checked |
| Sat 2 Jan | Send the MCP directory and first two list entries | Links saved below |
| Sun 3 Jan | Rehearse the answers under Show HN. Test every link signed out | |
| Mon 4 Jan | Buffer for a last fix. No new features | Clean install works |
| **Tue 5 Jan** | **Show HN**, about 15:00 in Paris (9:00 in New York). Keep the day free | Every question answered |
| Wed 6 Jan | X thread with the film. Keep answering on HN | |
| Thu 7 Jan | LinkedIn with the vertical cut | |
| Fri 8 Jan | r/ClaudeAI | |
| Sat 9 to Sun 10 Jan | Fix what the week uncovered and release it | Changelog entry |
| Mon 11 Jan | dev.to article | |
| Tue 12 Jan | r/Playwright | |
| Wed 13 Jan | Remaining awesome-list entries | |
| Thu 14 Jan | **Product Hunt** | Every comment answered |
| Fri 15 Jan | r/opensource | |
| Sat 16 to Sun 17 Jan | Review and merge starter-issue pull requests | Contributors thanked in the changelog |
| Mon 18 Jan | X post: one real task that a user taught, with their permission | |
| Tue 19 Jan | Short post on what broke and what changed since Show HN | |
| Wed 20 Jan | Count the stars and where they came from. Keep the one channel that worked | Next month's plan |

Check each day in GitHub under Insights, Traffic: visitors, referrers and stars. If people visit and leave, change the top of the README. If nobody visits, change the title and the channel.

If Show HN gets no attention, do not post it again the next day. Hacker News sometimes allows a later repost, so read its FAQ first, and spend the week on the dev.to article and the MCP directories.

## Show HN

[Guidelines](https://news.ycombinator.com/showhn.html), read on 22 December 2026: people must be able to try it, you must be there to discuss it, and you must not ask friends to upvote or comment. Link the repository, not the website, because landing pages are not allowed.

**Title**

> Show HN: Teach a browser task once, then replay it with no model calls

**URL**: `https://github.com/OthmaneBlial/FreeComputerUse`

**First comment**

> I kept paying a model to work out the same web tasks again. Releasing an app, for example: the pages and buttons are the same each time, and only the version, file and notes change.
>
> FreeComputerUse records the task while you do it, turns the parts that change into named values, and replays it with Playwright on your computer. While the page still matches, no model is called. If a button is renamed, it first tries the alternatives it saved, then asks a model to repair that one step and saves the fix as a new version.
>
> You can try it without a key or an account. You need Node 22.13+ and Chrome:
>
>     npx free-computer-use demo
>
> The demo runs on a small simulator on your machine, not on a real website.
>
> What I measured: one release task on that simulator, nine runs per trial, with page changes in between. With Claude Code the first run took 9 model calls, the run after a page change took 4, and the replays took 0. That is one task on one simulator, so please don't read it as a success rate for the web.
>
> What it does not do well: matching a request to a saved task is word-based, so unusual wording can miss. It does not solve CAPTCHAs or 2-step verification. I have only tested macOS with Chrome.
>
> Steps that publish, pay or delete ask you every time, even in a recorded task. Those checks are rules, and a deceptive page could get past them.
>
> It is MIT, in TypeScript. You can also run saved tasks from Claude Code, Codex or Cursor over MCP, or export one as a Playwright script. I would like to know which tasks you would teach it, and where the replay breaks.

**Answers to have ready**

| Question | Answer |
| --- | --- |
| Isn't this Playwright codegen? | Codegen is great for tests and writes code you maintain. This keeps named values, finds the task from a sentence, repairs a step when the page changes and asks before sensitive ones. You can still export a Playwright script. |
| How is it different from workflow-use? | It is the closest project. It also records and replays without a model. Its README calls it very early. This one adds a dashboard, approvals and MCP. |
| Do my pages go to a model? | Not on a matching replay. Planning and repair send the goal and the page context they need to the provider you chose. |
| Why not let the agent do it each time? | For a task you do once, do that. This is for the tenth time. |
| Is it safe on my real account? | Start with something harmless. Read the threat model, because local data is not encrypted and approval detection can miss things. |

## Reddit

**I could not read these communities' rules.** Reddit was not accessible to the tool that wrote this plan. Before each post, open the rules in the sidebar and check self-promotion, required flair, account age and any weekly project thread. If a rule forbids the post, skip it.

### r/ClaudeAI

**Title**: I made an MCP server that lets Claude Code replay browser tasks I taught it once

> I built this, it is free and MIT licensed.
>
> I use Claude Code for most things, but having it work out the same website every time was slow. So I made a tool where I do the task once in a browser, and it saves the steps with named values. Claude Code then calls `list_procedures` and `run_procedure` over MCP.
>
> When the page has not changed, the replay itself makes no model calls. Claude still reads the request and calls the tool, of course. Before anything is published or sent, you get an approval form. If the client has no form support, that step is refused.
>
> ```
> claude mcp add free-computer-use --env FCU_BROWSER_CHANNEL=chrome --env FCU_DATA_DIR="$HOME/.free-computer-use" -- npx -y free-computer-use mcp
> ```
>
> I measured it on a local simulator with one release task: 9 model calls the first time, 0 on replays, 4 after I changed the page. Only tested on macOS with Chrome so far.
>
> Code and film: https://github.com/OthmaneBlial/FreeComputerUse
>
> Which browser task do you keep asking Claude to do again?

### r/Playwright

**Title**: Recording a browser task by doing it, then exporting it as a Playwright script. What would you change in the output?

> I built an open-source recorder on top of Playwright and I would like a critical look at the scripts it writes.
>
> You do the task in a normal page. It saves each target with its role, label and text, plus alternatives, so that a renamed button does not break it at once. Values such as a version or file path become parameters, and the exported script asks for them when it runs. It also asks in the terminal before a step that may publish or send something.
>
> It is meant for repeated personal or office tasks. For a test suite, codegen and normal Playwright code are the better choice.
>
> You can try it on a local simulator with no account:
>
> ```
> npx free-computer-use demo
> ```
>
> Repository: https://github.com/OthmaneBlial/FreeComputerUse
>
> Would you trust fallback locators like these, or would you rather have the script fail?

### r/opensource

**Title**: FreeComputerUse: teach a browser task once and repeat it on your own machine (MIT)

> I maintain this project. It records a web task while you do it and replays it locally with Playwright. A model is only needed to plan something new or repair a step when a page changes, and you choose the provider.
>
> The browser profile, history and files stay on your computer. There is no hosted version and no account.
>
> It needs help in places where I cannot test well. Linux and Windows are unverified, and the dashboard has no dark theme. I opened five small issues with clear steps for a first contribution:
>
> https://github.com/OthmaneBlial/FreeComputerUse/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22
>
> If you try the demo and it fails, the error text is as useful to me as a pull request.

## X

Attach `docs/media/freecomputeruse-film.mp4` to the first post.

1. > Your AI agent works out the same website again every time you ask.
   >
   > So I built one you teach once. Do the task in front of it, and it repeats it on your computer with 0 model calls.
   >
   > Open source. The demo needs no API key.

2. > You do the task. It writes down the steps and turns what changes, like the version, file and notes, into blanks.
   >
   > Next time you ask in a sentence. It finds the steps and fills in what it can.

3. > Websites change. When a button is renamed, the model repairs that one step and the fix is saved.
   >
   > In the recorded run, that took 2 model calls. The next run was back to 0.

4. > It asks before it publishes, pays or deletes. Every time, even in a task you recorded yourself.

5. > You can call your tasks from Claude Code, Codex or Cursor over MCP, or export a Playwright script.
   >
   > npx free-computer-use demo
   >
   > https://github.com/OthmaneBlial/FreeComputerUse

6. > Limits: tested on macOS with Chrome only. It won't solve CAPTCHAs. My benchmark is one task on a local simulator, so try it on yours and tell me what breaks.

## LinkedIn

Attach `docs/media/freecomputeruse-vertical.mp4`. Put the repository link in the post.

> Releasing an app is the same clicks each time. Only the version changes.
>
> I tried giving that to an AI agent. It worked, but it worked out the whole website again on every run, and I paid for that each time.
>
> So I built FreeComputerUse. You do a web task once while it watches. After that you ask for it in a sentence, and it repeats the steps on your own computer. No model is called while the page stays the same. If a button changes, a model repairs that step.
>
> It stops and asks you before it publishes, pays or deletes anything.
>
> It is free and open source, and the demo runs without an account or an API key. So far I have tested it on macOS with Chrome, so reports from Windows and Linux would help a lot.
>
> https://github.com/OthmaneBlial/FreeComputerUse
>
> Which web task would you be happy never to click through again?

## Product Hunt

Limits from its [launch guide](https://www.producthunt.com/launch/preparing-for-launch) and [help page](https://help.producthunt.com/posting/how-to-post-a-product), checked on 22 December 2026: tagline 60 characters, description 260 characters, gallery images 1270×760. Ask for feedback, never for upvotes.

- **Name**: FreeComputerUse
- **Tagline**: Teach a browser task once, replay it without AI calls
- **Description**: Do a web task once and FreeComputerUse saves the steps. Ask for it again in a sentence and it repeats them on your computer. If a page changes, a model repairs that step. It asks before anything is sent. Open source, and the demo needs no API key.
- **Topics**: Open Source, Developer Tools, Artificial Intelligence
- **Gallery**: the film, the teach-and-replay GIF, then dashboard screenshots at 1270×760

**First comment**

> Hi, I'm Othmane. I made this because my agent kept working out the same website from the start, and I kept paying for it.
>
> Now I do the task once and it repeats the steps on my computer. It calls a model only to plan something new or to repair a step when a page changes.
>
> You can try it in a minute if you have Node and Chrome: `npx free-computer-use demo`. It runs on a local simulator, so you don't need an account.
>
> It is early. I have tested macOS with Chrome, and it can't get past CAPTCHAs. What would you teach it first, and what would stop you from trusting it with that task?

## dev.to article

Paste into the editor. Upload the GIF as the cover or first image.

```markdown
---
title: My browser agent kept solving the same page, so I made it remember
published: false
tags: opensource, ai, playwright, typescript
---

Browser agents are good at websites they have never seen. They look at the page, ask a model what to do, click, and look again.

They do the same on the fiftieth visit. If you release an app every week, the agent finds the "Create new release" button every week, and you pay for it every week.

I built [FreeComputerUse](https://github.com/OthmaneBlial/FreeComputerUse) to keep what was learned the first time. It is MIT licensed and written in TypeScript on top of Playwright.

## Record what you mean, not where you clicked

A recorder that saves coordinates or long CSS selectors breaks quickly. I save what a person would say about the target: its role, its name, its label, and a few alternatives.

The values you typed are kept apart from the steps. "snake-1.4.aab" becomes `file` and "Bug fixes" becomes `notes`. The saved task is the list of steps with blanks.

## Find the task again without a model

When you type a new request, the app compares its words with the tasks you saved. "Deploy" and "release" count as the same word. It then reads the values it can from the sentence and asks for the rest.

This is simple, and that has a cost. An unusual wording can find nothing. I prefer that to running the wrong task on someone's account.

## Repair one step, not the whole task

On replay, Playwright runs the steps and checks each result. When a target is missing, the app tries the saved alternatives. If they fail too, it shows the model the current page and the failed step, and asks for a fix to that step.

A fix that works is saved as a new version. You can restore the old one.

## What I measured

I ran the same release nine times on a local simulator, with changes to the interface in between. A run counted only if the simulator held the new version at the end.

| Model | Correct runs | First run | After a UI change | Other replays |
| --- | :---: | ---: | ---: | ---: |
| DeepSeek Flash API, 3 trials | 27 of 27 | 8-9 calls | 3-4 calls | 0 calls |
| Claude Code, claude-opus-5-5 | 9 of 9 | 9 calls | 4 calls | 0 calls |
| Codex CLI, gpt-6.1-sol | 9 of 9 | 12 calls | 3 calls | 0 calls |

With DeepSeek, a first run took about 46 seconds and a replay under 3 seconds.

This is one task on one simulator. It shows that the memory works. It does not tell you how often it will succeed on your website. The [method and the failures](https://github.com/OthmaneBlial/FreeComputerUse/blob/main/docs/BENCHMARKS.md) are in the repository.

## A recording is not permission

If I record a task that ends with "Publish", should the replay publish by itself? I decided it should not. Steps that publish, pay or delete ask every time.

The check uses rules, so a deceptive page could get past it. That is written in the threat model, and it is why I suggest starting with a harmless task.

## Try it

You need Node 22.13 or newer and Chrome. The demo uses a local simulator, so there is no key and no account:

    npx free-computer-use demo

You can also call saved tasks from Claude Code, Codex or Cursor over MCP, or export one as a Playwright script.

I have only tested macOS with Chrome. If you try it on Linux or Windows, [tell me what happened](https://github.com/OthmaneBlial/FreeComputerUse/issues/5), even if it just worked.
```

## Awesome lists and directories

Read each guide again on the day. Send one entry per pull request and say that you maintain the project.

| List | Section | How |
| --- | --- | --- |
| [awesome-web-agents](https://github.com/steel-dev/awesome-web-agents) | AI Web Automation Tools | Pull request titled `Add: FreeComputerUse`, at the bottom of the section. The template asks for your affiliation. Neutral wording only |
| [awesome-browser-automation](https://github.com/angrykoala/awesome-browser-automation) | Tools, AI, alphabetical | Pull request with a short reason. Low-effort and automated entries are rejected |
| [awesome-mcp-servers](https://github.com/punkpeye/awesome-mcp-servers) | Browser automation | Needs a listing on [Glama](https://glama.ai/mcp/servers) and a link back to it from this README or the website. Create the listing first, and decide whether you want that link |
| [awesome-playwright](https://github.com/mxschmitt/awesome-playwright) | AI & Agents | Pull request |
| [awesome-claude-code](https://github.com/hesreallyhim/awesome-claude-code) | Tooling | Its published guide asks for the "recommend a resource" issue form and no pull request. Confirm this in the repository |

**Entry for awesome-web-agents and awesome-browser-automation**

```markdown
- [FreeComputerUse](https://github.com/OthmaneBlial/FreeComputerUse) - Local browser agent that records a task, replays it with Playwright without model calls, and repairs single steps when a page changes.
```

**Entry for awesome-mcp-servers** (add the list's own language and platform icons)

```markdown
- [OthmaneBlial/FreeComputerUse](https://github.com/OthmaneBlial/FreeComputerUse) - Lists and runs browser tasks that you taught by doing them once. Runs locally with Playwright and asks for approval before sensitive steps.
```

**Entry for awesome-playwright**

```markdown
- [FreeComputerUse](https://github.com/OthmaneBlial/FreeComputerUse) - Records a browser task by demonstration, replays it, and exports it as a Playwright script.
```

**Text for the awesome-claude-code form**

> An MCP server and local dashboard. You do a browser task once, and Claude Code can then list it and run it with new values. Matching replays make no model calls of their own, and sensitive steps ask the person for approval.

## Files to attach

| File | Use |
| --- | --- |
| [`docs/media/freecomputeruse-film.mp4`](../docs/media/freecomputeruse-film.mp4) | X, Product Hunt, dev.to. 70 s, 1920×1080 |
| [`docs/media/freecomputeruse-vertical.mp4`](../docs/media/freecomputeruse-vertical.mp4) | LinkedIn, Shorts, Reels. 29 s, 1080×1920 |
| [`docs/media/teach-and-replay.gif`](../docs/media/teach-and-replay.gif) | Reddit, dev.to. Silent, 2.1 MB |
| [`docs/social-preview.png`](../docs/social-preview.png) | Link cards. 1280×640 |

# MCP integration

FreeComputerUse can run as a local Model Context Protocol server over `stdio`.
It does not open an HTTP listener. A compatible MCP host starts the process and
exposes six tools:

| Tool | Purpose |
| --- | --- |
| `list_procedures` | List saved procedures, or rank them against a request and read its parameter values locally. |
| `run_procedure` | Replay one procedure with parameter values; the model is only called to repair a step. |
| `start_task` | Start one user-requested task with the configured provider and normal safety policy. |
| `inspect_page` | Read the latest observed page for a task; does not navigate or act. |
| `follow_task` | Follow progress and receive a human approval request when needed; reports the verified result. |
| `stop_task` | Stop an active task without changing permissions. |

`start_task` accepts only a goal and an HTTP(S) URL. It does not accept an
approval policy, Ultra mode, arbitrary action list or permission override. The
existing Agent handles site access and sensitive-action approvals. The MCP
server asks the host to collect a human decision through form elicitation; it
has no `approve` tool. Missing, invalid, declined or expired responses reject
the pending operation. Approval expires after ten minutes, and only one browser
task can run at a time.

`run_procedure` takes a procedure id and text values. The approval prompt shows
the procedure name and every value, including the path of a file it would
upload, so check them before you confirm. Procedures with a secret parameter
are refused, because the value would pass through the host's model; run those
from the dashboard or the terminal. Teach procedures in the dashboard with the
same `FCU_DATA_DIR` so the server can find them.

The host must support local `stdio` servers and form elicitation. Page content
is untrusted. FreeComputerUse sends task/page context to the provider configured
in its local environment; results also pass through the MCP host. Browser
profiles, history and downloads stay in the configured local data directory.
Do not add API keys to an MCP config or share the MCP process with an
untrusted host.

## Install from npm

Claude Code, with procedures and history in one dedicated folder:

```sh
claude mcp add free-computer-use --env FCU_BROWSER_CHANNEL=chrome --env FCU_DATA_DIR="$HOME/.free-computer-use" -- npx -y free-computer-use mcp
```

Teach procedures into the same folder with
`FCU_BROWSER_CHANNEL=chrome FCU_DATA_DIR="$HOME/.free-computer-use" npx free-computer-use ui`.
Close the dashboard browser before a host runs a task: two processes cannot use
one browser profile at the same time.

For other hosts, install the published package globally:

```sh
npm install --global free-computer-use@0.3.0
```

Create a dedicated working directory for the MCP process and put provider
settings in its `.env` file. The process reads `.env` from its configured
working directory; use the [provider setup guide](PROVIDERS.md), and do not put
API keys in the host configuration. Set `FCU_DATA_DIR` to a separate dedicated
local directory for browser state and history.

```json
{
  "mcpServers": {
    "free-computer-use": {
      "command": "agent",
      "args": ["mcp"],
      "cwd": "/absolute/path/to/free-computer-use-config",
      "env": {
        "FCU_BROWSER_CHANNEL": "chrome",
        "FCU_DATA_DIR": "/absolute/path/to/free-computer-use-data"
      }
    }
  }
}
```

Replace both paths with local absolute paths. If the desktop host cannot find
global npm commands on its `PATH`, set `command` to the absolute path of the
installed `agent` executable. Restart the host after changing its configuration.

## Run from a source checkout

Use Node.js 22.13 or later, npm and an installed browser. The full suite passed
on macOS 26.6/Apple Silicon with system Chrome 154.0.8037.57 on Node 22.13.0
and 25.9.0. Other platforms and browser combinations remain unverified.

```sh
git clone https://github.com/OthmaneBlial/FreeComputerUse.git
cd FreeComputerUse
npm ci
npm run build
```

Add the local command to the MCP host's server configuration. Replace both
paths with the absolute path to your checkout:

```json
{
  "mcpServers": {
    "free-computer-use": {
      "command": "node",
      "args": ["/absolute/path/FreeComputerUse/dist/cli/index.js", "mcp"],
      "cwd": "/absolute/path/FreeComputerUse",
      "env": {
        "FCU_BROWSER_CHANNEL": "chrome",
        "FCU_DATA_DIR": "/absolute/path/free-computer-use-data"
      }
    }
  }
}
```

The `.env` file is read from `cwd`; follow [provider setup](PROVIDERS.md) to
configure a provider. The `FCU_DATA_DIR` must be a dedicated local directory,
not the workspace or a shared system directory. Restart the host after changing
its MCP configuration.

When asked to approve a site or sensitive action, inspect the displayed origin
and operation. Explicitly confirm only actions you intended. A refusal stops
the pending action. To stop a running task, call `stop_task`.

## Validation status

The local tests use the official TypeScript MCP client SDK. They cover bounded
tool discovery, finding and replaying a saved procedure from a French request, task execution against synthetic local pages, site and
sensitive-form approvals, refusal before the site receives a request, malformed
URL rejection, and the modern `stdio` transport. A live UI check also connected
the built CLI to MCP Inspector 2.8.0 over `stdio`, displayed the site's form
elicitation and declined it. The task failed safely with zero model calls and
zero requests to the local fixture. On 26 September 2026, the published
`free-computer-use@0.2.0` package was installed in a fresh prefix on Node
22.13.0; the official TypeScript MCP client connected to `agent mcp` over
`stdio` and listed all four tools. That package smoke verifies launch and tool
discovery, not task execution or approvals through the published package.
Compatibility with other desktop agent hosts remains unverified.

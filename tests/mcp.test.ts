import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import { InMemoryTransport, type ElicitRequest } from '@modelcontextprotocol/server';
import { createServer } from 'node:http';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { Agent } from '../src/agent/Agent.js';
import { PlanSchema } from '../src/actions/schema.js';
import { TraceStore } from '../src/history/TraceStore.js';
import type { LLMProvider } from '../src/llm/LLMProvider.js';
import { createMcpRuntime } from '../src/mcp/index.js';
import { saveReleaseProcedure } from '../src/demo/index.js';
import { WorkflowEngine } from '../src/workflows/WorkflowEngine.js';
import { FixtureProvider } from '../fixtures/FixtureProvider.js';
import { startFixtures } from '../fixtures/server.js';

async function connect(createAgent: (url: string) => Promise<{ agent: Agent; store: TraceStore }>, decide: 'approve' | 'reject' = 'approve', openStore?: () => TraceStore) {
  const runtime = createMcpRuntime(createAgent, openStore), server = runtime.createServer();
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await server.connect(serverTransport);
  const client = new Client({ name: 'free-computer-use-tests', version: '1.0.0' }, {
    capabilities: { elicitation: {} },
  });
  const prompts: ElicitRequest[] = [];
  client.setRequestHandler('elicitation/create', async request => {
    prompts.push(request);
    return { action: 'accept', content: { confirmed: decide === 'approve' } };
  });
  try {
    await client.connect(clientTransport);
  } catch (error) {
    await client.close(); await server.close(); await runtime.close();
    throw error;
  }
  return { runtime, server, client, prompts };
}

function parseText(result: Awaited<ReturnType<Client['callTool']>>) {
  const block = result.content.find(item => item.type === 'text');
  assert.ok(block && block.type === 'text');
  try { return JSON.parse(block.text) as Record<string, unknown>; }
  catch { throw new Error(`Expected JSON tool result, received: ${block.text}`); }
}

test('MCP exposes bounded tools and runs a verified task after human site approval', { timeout: 45_000 }, async () => {
  const fixture = await startFixtures();
  const provider: LLMProvider = {
    name: 'mcp-fixture',
    plan: async context => PlanSchema.parse({
      goal: context.goal, steps: ['Filter and inspect the local product table'],
      actions: [
        { type: 'fill', target: { label: 'Search products' }, value: 'keyboard' },
        { type: 'extract', target: { css: 'table' }, format: 'table', key: 'products' },
      ],
      completion: [{ type: 'input_value_equals', target: { label: 'Search products' }, value: 'keyboard' }], continue: false,
    }),
    repair: async () => { throw new Error('Unexpected repair'); },
  };
  const connected = await connect(async url => {
    const store = new TraceStore(':memory:');
    return { store, agent: new Agent({ store, provider, browser: { allowedOrigins: [new URL(url).origin] } }) };
  });
  try {
    const { version } = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8')) as { version: string };
    assert.equal(connected.client.getServerVersion()?.version, version);
    const tools = await connected.client.listTools();
    assert.deepEqual(tools.tools.map(tool => tool.name).sort(), ['follow_task', 'inspect_page', 'list_procedures', 'run_procedure', 'start_task', 'stop_task']);
    const started = parseText(await connected.client.callTool({ name: 'start_task', arguments: { goal: 'Filter products and read the table', url: fixture.url + '/catalogue' } }));
    const taskId = started.taskId as string;
    assert.match(taskId, /^[0-9a-f-]{36}$/);
    const followed = parseText(await connected.client.callTool({ name: 'follow_task', arguments: { taskId } }));
    assert.equal(followed.status, 'completed');
    assert.equal(connected.prompts.length, 1);
    assert.match(connected.prompts[0]!.params.message, /Allow browser access/);
    assert.match(JSON.stringify(followed.extractions), /keyboard/);
    const inspected = parseText(await connected.client.callTool({ name: 'inspect_page', arguments: { taskId } }));
    assert.match(String(inspected.page), /Product catalogue/);
  } finally {
    await connected.client.close(); await connected.server.close(); await connected.runtime.close(); await fixture.close();
  }
});

test('MCP elicits a second human approval before submitting a sensitive form', { timeout: 45_000 }, async () => {
  const fixture = await startFixtures(), provider = new FixtureProvider();
  const connected = await connect(async url => {
    const store = new TraceStore(':memory:');
    const agent = new Agent({
      store, provider, vault: { profile: { firstName: 'Alex', lastName: 'Example', email: 'alex@example.test', country: 'France', message: 'Synthetic test message' }, files: {} },
      browser: { allowedOrigins: [new URL(url).origin] },
    });
    return { agent, store };
  });
  try {
    const started = parseText(await connected.client.callTool({ name: 'start_task', arguments: {
      goal: 'Fill the contact form and send my message using my profile.', url: fixture.url + '/demo',
    } }));
    const followed = parseText(await connected.client.callTool({ name: 'follow_task', arguments: { taskId: started.taskId as string } }));
    assert.equal(followed.status, 'completed');
    assert.equal(connected.prompts.length, 2);
    assert.match(connected.prompts[0]!.params.message, /Allow browser access/);
    assert.match(connected.prompts[1]!.params.message, /Potentially irreversible control: Send message/);
    assert.equal(provider.planCalls, 1);
  } finally {
    await connected.client.close(); await connected.server.close(); await connected.runtime.close(); await fixture.close();
  }
});

test('MCP finds a taught procedure from a French request and replays it after three human approvals', { timeout: 60_000 }, async () => {
  const fixture = await startFixtures(), workDir = await mkdtemp(join(tmpdir(), 'fcu-mcp-procedures-'));
  const openStore = () => new TraceStore(join(workDir, 'history.sqlite'));
  const bundle = join(workDir, 'snake-1.5.aab');
  await writeFile(bundle, 'versionCode=15\nversionName=1.5\n');
  const store = openStore(), engine = new WorkflowEngine(store);
  const { id } = saveReleaseProcedure(engine, fixture.url);
  const secret = engine.create({ name: 'Sign in', startUrl: fixture.url + '/login', parameters: [{ name: 'password', kind: 'secret' }],
    plan: { goal: 'Sign in', steps: ['Sign in'], actions: [{ type: 'fill', target: { label: 'Password' }, value: '{{params.password}}' }], completion: [{ type: 'text_exists', value: 'Welcome' }], continue: false } }, 'taught');
  store.close();
  const createAgent = async (url: string) => {
    const store = openStore();
    return { store, agent: new Agent({ store, browser: { allowedOrigins: [new URL(url).origin] } }) };
  };
  const release = () => fixture.play.apps[0]!.releases.find(item => item.versionCode === 15 && item.status === 'in_review');
  try {
    const refusing = await connect(createAgent, 'reject', openStore);
    try {
      const listed = parseText(await refusing.client.callTool({ name: 'list_procedures', arguments: { request: `Publie la version 1.5 de l'app "Snake Arena" avec ${bundle}` } }));
      const [match] = listed.matches as { procedureId: string; values: Record<string, string>; missing: string[] }[];
      assert.equal(match?.procedureId, id);
      assert.deepEqual(match.values, { app: 'Snake Arena', version: '1.5', bundle });
      assert.deepEqual(match.missing, ['notes']);
      const incomplete = await refusing.client.callTool({ name: 'run_procedure', arguments: { procedureId: id, parameters: match.values } });
      assert.equal(incomplete.isError, true); assert.match(JSON.stringify(incomplete.content), /Missing parameter\(s\): notes/);
      const hidden = await refusing.client.callTool({ name: 'run_procedure', arguments: { procedureId: secret.id, parameters: { password: 'x' } } });
      assert.equal(hidden.isError, true); assert.match(JSON.stringify(hidden.content), /secret value/);
      const started = parseText(await refusing.client.callTool({ name: 'run_procedure', arguments: { procedureId: id, parameters: { ...match.values, notes: 'Fixes' } } }));
      assert.equal(parseText(await refusing.client.callTool({ name: 'follow_task', arguments: { taskId: started.taskId as string } })).status, 'failed');
      assert.equal(refusing.prompts.length, 1);
      assert(refusing.prompts[0]!.params.message.includes(bundle), 'The person sees which local file would be uploaded');
      assert.equal(release(), undefined);
    } finally { await refusing.client.close(); await refusing.server.close(); await refusing.runtime.close(); }
    const connected = await connect(createAgent, 'approve', openStore);
    try {
      const started = parseText(await connected.client.callTool({ name: 'run_procedure', arguments: { procedureId: id, parameters: { app: 'Snake Arena', version: '1.5', bundle, notes: 'Fixes' } } }));
      const followed = parseText(await connected.client.callTool({ name: 'follow_task', arguments: { taskId: started.taskId as string } }));
      assert.equal(followed.status, 'completed', JSON.stringify(followed)); assert.equal(followed.modelCalls, 0);
      assert.equal(connected.prompts.length, 3);
      assert.equal(release()?.notes, 'Fixes');
    } finally { await connected.client.close(); await connected.server.close(); await connected.runtime.close(); }
  } finally { await fixture.close(); await rm(workDir, { recursive: true, force: true }); }
});

test('MCP refuses malformed URLs and a declined site approval reaches no site', { timeout: 30_000 }, async () => {
  let visits = 0;
  const site = createServer((_request, response) => { visits++; response.end('<h1>Local approval fixture</h1>'); });
  await new Promise<void>(resolve => site.listen(0, '127.0.0.1', resolve));
  const siteUrl = `http://127.0.0.1:${(site.address() as { port: number }).port}`;
  const connected = await connect(async url => {
    const store = new TraceStore(':memory:');
    return { store, agent: new Agent({ store, browser: { allowedOrigins: [new URL(url).origin] } }) };
  }, 'reject');
  try {
    const invalid = await connected.client.callTool({ name: 'start_task', arguments: { goal: 'Read a page', url: 'file:///etc/passwd' } });
    assert.equal(invalid.isError, true);
    const started = parseText(await connected.client.callTool({ name: 'start_task', arguments: { goal: 'Read the local page', url: siteUrl } }));
    const taskId = started.taskId as string;
    const followed = parseText(await connected.client.callTool({ name: 'follow_task', arguments: { taskId } }));
    assert.equal(followed.status, 'failed');
    assert.equal(connected.prompts.length, 1);
    assert.equal(visits, 0);
  } finally {
    await connected.client.close(); await connected.server.close(); await connected.runtime.close();
    await new Promise<void>(resolve => site.close(() => resolve()));
  }
});

test('the installed CLI serves modern MCP over stdio without opening an HTTP endpoint', { timeout: 45_000 }, async () => {
  let visits = 0;
  const site = createServer((_request, response) => { visits++; response.end('<h1>Stdio approval fixture</h1>'); });
  await new Promise<void>(resolve => site.listen(0, '127.0.0.1', resolve));
  const siteUrl = `http://127.0.0.1:${(site.address() as { port: number }).port}`;
  const workDir = await mkdtemp(join(tmpdir(), 'fcu-mcp-stdio-'));
  const dataDir = join(workDir, 'data');
  const client = new Client({ name: 'free-computer-use-stdio-tests', version: '1.0.0' }, {
    capabilities: { elicitation: {} }, versionNegotiation: { mode: 'auto' },
  });
  const prompts: ElicitRequest[] = [];
  client.setRequestHandler('elicitation/create', async request => {
    prompts.push(request);
    return { action: 'accept', content: { confirmed: false } };
  });
  const transport = new StdioClientTransport({
    command: resolve('node_modules/.bin/tsx'), args: [resolve('src/cli/index.ts'), 'mcp'], cwd: workDir,
    env: { PATH: process.env.PATH ?? '', HOME: process.env.HOME ?? '', FCU_DATA_DIR: dataDir, FCU_BROWSER_CHANNEL: 'chrome' },
  });
  try {
    await client.connect(transport);
    const tools = await client.listTools();
    assert.deepEqual(tools.tools.map(tool => tool.name).sort(), ['follow_task', 'inspect_page', 'list_procedures', 'run_procedure', 'start_task', 'stop_task']);
    const started = parseText(await client.callTool({ name: 'start_task', arguments: { goal: 'Read the local page', url: siteUrl } }));
    const followed = parseText(await client.callTool({ name: 'follow_task', arguments: { taskId: started.taskId as string } }));
    assert.equal(followed.status, 'failed');
    assert.equal(prompts.length, 1);
    assert.equal(visits, 0);
  } finally {
    await client.close();
    await rm(workDir, { recursive: true, force: true });
    await new Promise<void>(resolve => site.close(() => resolve()));
  }
});

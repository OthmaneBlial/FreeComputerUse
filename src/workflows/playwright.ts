import type { z } from 'zod';
import type { Action,Condition,SemanticTarget,Target } from '../actions/schema.js';
import { irreversible,secretField } from '../actions/policy.js';
import { VariableResolver } from '../profile/VariableResolver.js';
import type { ProcedureFileSchema } from './WorkflowEngine.js';

const reference=/\{\{\s*(params|profile|files)\.([\w-]+)\s*\}\}/g;
const key=(group:string,name:string)=>group==='params'?name:`${group}.${name}`;
const property=(name:string)=>/^[A-Za-z_]\w*$/.test(name)?`params.${name}`:`params[${JSON.stringify(name)}]`;
/** A JavaScript expression for a text that may contain {{params.name}}. */
function text(value:string){
  const whole=/^\{\{\s*(params|profile|files)\.([\w-]+)\s*\}\}$/.exec(value);if(whole)return property(key(whole[1]!,whole[2]!));
  if(!value.match(reference))return JSON.stringify(value);
  let result='',last=0;const literal=(part:string)=>part.replace(/[\\`]|\$(?=\{)/g,'\\$&');
  for(const found of value.matchAll(reference)){result+=literal(value.slice(last,found.index))+'${'+property(key(found[1]!,found[2]!))+'}';last=found.index+found[0].length;}
  return '`'+result+literal(value.slice(last))+'`';
}
const oneLine=(value:string)=>value.replace(/\s+/g,' ').trim();
/** The same lookups, in the same order, as SelectorEngine.candidates. */
function locators(target:SemanticTarget){
  const root=target.frame?`page.frames()[${target.frame}]`:'page',css=(attribute:string,value:string)=>`${root}.locator(\`[${attribute}=\${JSON.stringify(${text(value)})}]\`)`,list:string[]=[];
  if(target.role)list.push(`${root}.getByRole(${JSON.stringify(target.role)}${target.name?`, { name: ${text(target.name)}, exact: true }`:''})`);
  if(target.label)list.push(`${root}.getByLabel(${text(target.label)}, { exact: true })`);
  else if(target.name&&(!target.role||['textbox','combobox','spinbutton','upload'].includes(target.role)))list.push(`${root}.getByLabel(${text(target.name)}, { exact: true })`);
  if(target.placeholder)list.push(`${root}.getByPlaceholder(${text(target.placeholder)}, { exact: true })`);
  if(target.testId)list.push(`${root}.getByTestId(${text(target.testId)})`);
  if(target.id)list.push(css('id',target.id));
  if(target.attributeName)list.push(css('name',target.attributeName));
  if(target.text)list.push(`${root}.getByText(${text(target.text)}, { exact: true })`);
  if(target.css)list.push(`${root}.locator(${text(target.css)})`);
  if(target.name&&!target.role)list.push(`named(${root}, ${text(target.name)})`);
  return list;
}
const helpers:Record<string,string>={
  find:`// Returns the first candidate that matches exactly one element. Later candidates are other names for the same control.
async function find(candidates, timeout = 10000) {
  for (const deadline = Date.now() + timeout; ;) {
    for (const candidate of candidates()) if (await candidate.count() === 1) return candidate;
    if (Date.now() > deadline) throw new Error('No single element matches: ' + candidates().join(' | '));
    await page.waitForTimeout(100);
  }
}`,
  named:`// Finds a control by its accessible name when the step does not say what kind of control it is.
function named(root, name) {
  return ['button', 'link', 'menuitem', 'tab', 'option', 'checkbox', 'radio', 'switch', 'treeitem', 'textbox', 'combobox', 'spinbutton']
    .map(role => root.getByRole(role, { name, exact: true })).reduce((all, next) => all.or(next));
}`,
  until:`async function until(what, check, timeout = 10000) {
  for (const deadline = Date.now() + timeout; ;) {
    if (await Promise.resolve().then(check).catch(() => false)) return;
    if (Date.now() > deadline) throw new Error('Not reached: ' + what);
    await page.waitForTimeout(100);
  }
}`,
  visible:`async function visible(...texts) {
  for (const text of texts) for (const frame of page.frames()) if (await frame.getByText(text).filter({ visible: true }).count()) return true;
  return false;
}`,
  click:`async function click(target) {
  if (!await target.evaluate(element => element.matches('a[target="_blank"]'))) return target.click();
  [page] = await Promise.all([page.waitForEvent('popup'), target.click()]);
}`,
  upload:`async function upload(target, file) {
  if (await target.evaluate(element => element instanceof HTMLInputElement && element.type === 'file')) return target.setInputFiles(file);
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), target.click()]);
  await chooser.setFiles(file);
}`,
  download:`async function download(target) {
  const [file] = await Promise.all([page.waitForEvent('download'), target.click()]);
  const path = 'downloads/' + basename(file.suggestedFilename());
  await file.saveAs(path);
  downloads.push(basename(path));
  console.log('Saved ' + path);
}`,
  approve:`// This step may send, publish, pay or delete something, so it asks every time.
async function approve(step) {
  if (!process.stdin.isTTY) throw new Error('Run this script in a terminal to approve: ' + step);
  const reader = createInterface({ input: process.stdin, output: process.stdout });
  const answer = await reader.question('Approve: ' + step + '? [y/N] ');
  reader.close();
  if (!/^y(es)?$/i.test(answer.trim())) throw new Error('Not approved: ' + step);
}`,
};
/** Writes an exported procedure as a standalone script. Values are asked for at run time and sensitive steps still need a person. */
export function toPlaywright(file:z.infer<typeof ProcedureFileSchema>){
  const procedure=JSON.parse(new VariableResolver().redact(JSON.stringify(file.procedure))) as typeof file.procedure;
  const secrets=new Set(procedure.parameters.filter(param=>param.kind==='secret').map(param=>param.name)),needed=new Map(procedure.parameters.map(param=>[param.name,param.required]));
  const body:string[]=[],skipped=new Set<string>();
  const find=(target:Target,alternatives:SemanticTarget[]=[],timeout?:number)=>{
    if(typeof target==='string')throw new Error('Procedures need semantic targets');
    const list=[...new Set([target,...alternatives].flatMap(locators))];
    return `await find(() => [${list.length>1?`\n  ${list.join(',\n  ')},\n`:list[0]??''}]${timeout?`, ${timeout}`:''})`;
  };
  const named=(target:Target|undefined)=>typeof target==='object'?target.name??target.label??target.text??target.placeholder:undefined;
  const check=(condition:Condition,timeout?:number)=>{
    const target='target'in condition?find(condition.target,[],500):'',extracted='key'in condition&&condition.key?`[results[${JSON.stringify(condition.key)}]]`:'Object.values(results)';
    let what=condition.type.replaceAll('_',' '),test:string|undefined;
    switch(condition.type){
      case 'text_exists':{const texts=[condition.value,...condition.alternatives??[]].map(text);what=`text ${texts[0]}`;test=`visible(${texts.join(', ')})`;break;}
      case 'text_disappeared':test=`!await visible(${text(condition.value)})`;break;
      case 'url_equals':test=`page.url() === ${text(condition.value)}`;break;
      case 'url_contains':test=`page.url().includes(${text(condition.value)})`;break;
      case 'title_changed':test=`await page.title() !== ${JSON.stringify(condition.value)}`;break;
      case 'element_exists':test=`!!(${target})`;break;
      case 'element_visible':test=`(${target}).isVisible()`;break;
      case 'element_not_visible':test=`!await (${target}).isVisible().catch(() => false)`;break;
      case 'input_value_equals':test=`await (${target}).inputValue() === ${text(condition.value)}`;break;
      case 'checkbox_checked':test=`(${target}).isChecked()`;break;
      case 'tab_count':test=`context.pages().length === ${condition.count}`;break;
      case 'download_created':test=condition.value?`downloads.includes(${JSON.stringify(condition.value)})`:'downloads.length > 0';break;
      case 'extraction_created':test=`${extracted}.some(value => value !== undefined)`;break;
      case 'extraction_contains':test=`JSON.stringify(${extracted}).includes(${text(condition.value)})`;break;
      case 'extraction_count':{const count=`${extracted}.flat().length`;test=`${count} >= ${condition.min}${condition.max===undefined?'':` && ${count} <= ${condition.max}`}`;break;}
      case 'network_response':test=`responses.some(response => response.url().includes(${text(condition.value)})${condition.status?` && response.status() === ${condition.status}`:''})`;break;
    }
    // form_submitted and page_changed rely on evidence only the agent records.
    if(test===undefined){skipped.add(what);return;}
    // An element that is gone is what element_not_visible waits for.
    if(condition.type==='element_not_visible')test=`!await Promise.resolve().then(async () => (${target}).isVisible()).catch(() => false)`;
    body.push(`await until(${what.startsWith('text ')?`'text ' + ${what.slice(5)}`:JSON.stringify(what)}, async () => ${test}${timeout?`, ${timeout}`:''});`);
  };
  const perform=(action:Action)=>{
    const target='target'in action&&action.target?find(action.target,action.alternatives,action.timeoutMs):'page.locator("body")',name=named('target'in action?action.target:undefined);
    const clicks=['click','doubleClick','press','check','uncheck'].includes(action.type);
    // Without a readable name the script cannot tell what a control does, so it asks.
    const names=[name,...(action.alternatives??[]).map(named)].filter((item):item is string=>!!item);
    if(action.sensitive||action.type==='submit'||clicks&&(!names.length||names.some(irreversible))||action.type==='press'&&action.value==='Enter')body.push(`await approve(${text(oneLine(`${action.type} ${name??'an unnamed control'}`))});`);
    switch(action.type){
      case 'navigate':body.push(`await page.goto(${text(action.url)});`);break;
      case 'openTab':body.push('page = await context.newPage();',`await page.goto(${text(action.url)});`);break;
      case 'closeTab':body.push('await page.close();','page = context.pages().at(-1);');break;
      case 'switchTab':body.push(`page = context.pages()[${action.index}];`);break;
      case 'back':body.push('await page.goBack();');break;
      case 'forward':body.push('await page.goForward();');break;
      case 'reload':body.push('await page.reload();');break;
      case 'click':body.push(`await click(${target});`);break;
      case 'doubleClick':body.push(`await (${target}).dblclick();`);break;
      case 'hover':case 'check':case 'uncheck':body.push(`await (${target}).${action.type}();`);break;
      case 'fill':case 'type':{
        let value=action.value;const hint=[name,typeof action.target==='object'?action.target.id??action.target.attributeName:''].join(' ').replace(/([a-z])([A-Z])/g,'$1 $2').replace(/[_-]+/g,' ');
        // A literal password or code never reaches the file; it becomes a value the script asks for.
        if(secretField(hint)&&value&&!value.match(reference)){const secret=hint.toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^_+|_+$/g,'')||'secret';secrets.add(secret);needed.set(secret,true);value=`{{params.${secret}}}`;}
        body.push(`await (${target}).${action.type==='fill'?'fill':'pressSequentially'}(${text(value)});`);break;
      }
      case 'select':body.push(`await (${target}).selectOption(${text(action.value)});`);break;
      case 'press':body.push(`await (${target}).press(${text(action.value)});`);break;
      case 'submit':body.push(`await (${target}).evaluate(element => (element.form ?? element).requestSubmit());`);break;
      case 'upload':body.push(`await upload(${target}, ${text(action.file)});`);break;
      case 'download':body.push(`await download(${target});`);break;
      case 'scroll':body.push(action.target?`await (${target}).scrollIntoViewIfNeeded();`:`await page.mouse.wheel(0, ${action.pixels*(action.direction==='up'?-1:1)});`);break;
      case 'wait':check(action.condition,action.timeoutMs);break;
      case 'extract':{
        const root=action.target?target:'page.locator("body")',filter=action.match?`.filter(item => JSON.stringify(item).toLowerCase().includes(${JSON.stringify(action.match.toLowerCase())}))`:'',limit=action.limit?`.slice(0, ${action.limit})`:'';
        const read=action.format==='table'?`await (${root}).locator('tr').evaluateAll(rows => rows.map(row => [...row.cells].map(cell => cell.innerText.trim())))`
          :action.format==='links'?`await (${root}).locator('a[href]').evaluateAll(links => links.map(link => ({ text: link.innerText.trim(), url: link.href })))`
          :action.format==='records'?`await (${root}).evaluateAll((items, fields) => items.map(item => Object.fromEntries(Object.entries(fields).map(([key, field]) => {
  const node = item.querySelector(field.css);
  return [key, field.attribute === 'text' ? node?.innerText.trim() : node?.[field.attribute]];
}))), ${JSON.stringify(action.fields??{})})`:`(await (${root}).allInnerTexts())`;
        body.push(`results[${JSON.stringify(action.key)}] = (${read})${filter}${limit};`,`console.log(results[${JSON.stringify(action.key)}]);`);break;
      }
    }
    for(const condition of action.verify??[])check(condition);
  };
  body.push(`await page.goto(${text(procedure.startUrl)});`);
  if(procedure.preconditions.length){body.push('','// The page must look like this before the steps start, e.g. signed in.');for(const condition of procedure.preconditions)check(condition);}
  const [first]=procedure.plan.actions,actions=first?.type==='navigate'&&first.url===procedure.startUrl?procedure.plan.actions.slice(1):procedure.plan.actions;
  for(const action of actions){body.push('');perform(action);}
  body.push('','// The procedure only counts as done if this holds.');
  for(const condition of procedure.plan.completion)check(condition);
  for(const item of skipped)body.push(`console.warn(${JSON.stringify(`Not checked by this script: ${item}`)});`);
  body.push(`console.log('Done.');`);
  for(const found of JSON.stringify([procedure.startUrl,procedure.plan.actions,procedure.plan.completion,procedure.preconditions]).matchAll(reference))if(!needed.has(key(found[1]!,found[2]!)))needed.set(key(found[1]!,found[2]!),true);
  const code=body.join('\n'),used=(name:string,source:string)=>new RegExp(`\\b${name}\\(`).test(source);
  const include=new Set<string>();let source=code;
  for(let before=-1;before!==include.size;){before=include.size;for(const [name,helper] of Object.entries(helpers))if(!include.has(name)&&used(name,source)){include.add(name);source+=helper;}}
  const options=[...needed.keys()].filter(name=>!secrets.has(name)),environment=(name:string)=>name.toUpperCase().replace(/[^A-Z0-9]+/g,'_');
  const usage=[...secrets].map(name=>`${environment(name)}="…" `).join('')+'node <this file>'+options.map(name=>` --${name} "…"`).join('');
  return `// ${oneLine(procedure.name)}
// Exported from FreeComputerUse. The steps are fixed: unlike a replay in FreeComputerUse, nothing repairs them when the site changes.
// Install: npm install playwright
// Run:     ${usage}
import { chromium } from 'playwright';
${options.length?`import { parseArgs } from 'node:util';\n`:''}${include.has('download')?`import { basename } from 'node:path';\n`:''}${include.has('approve')?`import { createInterface } from 'node:readline/promises';\n`:''}
${options.length?`const { values: params } = parseArgs({ options: {
${options.map(name=>`  ${JSON.stringify(name)}: { type: 'string' },`).join('\n')}
} });
`:needed.size?'const params = {};\n':''}${[...secrets].map(name=>`params[${JSON.stringify(name)}] = process.env.${environment(name)}; // Kept out of the command line and shell history.\n`).join('')}${needed.size?`for (const name of ${JSON.stringify([...needed].filter(([,required])=>required).map(([name])=>name))}) if (!params[name]) throw new Error('Missing value: ' + name);\n`:''}
const browser = await chromium.launch({ headless: false, channel: 'chrome' });
const context = await browser.newContext();
let page = await context.newPage();
${/\bresults\b/.test(code)?'const results = {};\n':''}${/\bdownloads\b/.test(source)?'const downloads = [];\n':''}${/\bresponses\b/.test(code)?"const responses = [];\ncontext.on('response', response => responses.push(response));\n":''}
${Object.entries(helpers).filter(([name])=>include.has(name)).map(([,helper])=>helper).join('\n\n')}

try {
${code.split('\n').map(line=>line?'  '+line:'').join('\n')}
} finally {
  await browser.close();
}
`;
}

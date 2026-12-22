import {realTasks,practiceTasks} from './examples.js';
const $=id=>document.getElementById(id);let mode='real',category='all',timer;
function message(text){$('toast').textContent=text;$('toast').hidden=false;clearTimeout(timer);timer=setTimeout(()=>$('toast').hidden=true,4000);}
const node=(tag,text,className)=>{const element=document.createElement(tag);if(text)element.textContent=text;if(className)element.className=className;return element;};
function render(){
  $('task-list').replaceChildren();
  const ordered=mode==='real'?realTasks:[...practiceTasks].sort((a,b)=>Number(!!b.featured)-Number(!!a.featured));
  for(const task of ordered.filter(task=>category==='all'||task.category===category)){
    const card=node('article',null,'task'),meta=node('div',null,'meta');
    meta.append(node('span',task.site),task.trial==='passed'?node('span','Completed by the agent','passed'):task.trial==='failed'?node('span','Agent run failed','failed'):node('span',mode==='real'?'Sources checked':'Practice data'));
    card.append(meta,node('h3',task.title),node('p',task.description));
    const details=node('details');details.append(node('summary','Goal and sources'),node('p',task.goal),node('code',task.url),node('p',task.note));
    if(task.sources.length){const links=node('p');for(const [index,url] of task.sources.entries()){const link=node('a',`Source ${index+1}`);link.href=url;link.target='_blank';link.rel='noopener noreferrer';if(index)links.append(', ');links.append(link);}details.append(links);}
    const actions=node('div',null,'task-actions'),copy=node('button','Copy goal'),start=node('a','Open the page');copy.type='button';copy.onclick=async()=>{try{await navigator.clipboard.writeText(task.goal);message('Goal copied. Paste it into “What should happen?” in your dashboard.');}catch{details.open=true;message('Copy the goal from the details.');}};start.href=task.url;start.target='_blank';start.rel='noopener noreferrer';actions.append(copy,start);card.append(details,actions);$('task-list').append(card);
  }
}
const tabs=[...document.querySelectorAll('[role="tab"]')];
function selectTab(tab){
  mode=tab.id==='practice-tab'?'practice':'real';
  for(const item of tabs){const selected=item===tab;item.setAttribute('aria-selected',String(selected));item.tabIndex=selected?0:-1;}
  $('task-list').setAttribute('aria-labelledby',tab.id);render();
}
for(const tab of tabs)tab.onclick=()=>selectTab(tab);
$('example-tabs').addEventListener('keydown',event=>{
  const current=event.target.closest('[role="tab"]');if(!current)return;
  const index=tabs.indexOf(current);let next;
  if(event.key==='ArrowRight')next=tabs[(index+1)%tabs.length];
  else if(event.key==='ArrowLeft')next=tabs[(index+tabs.length-1)%tabs.length];
  else if(event.key==='Home')next=tabs[0];
  else if(event.key==='End')next=tabs.at(-1);
  else return;
  event.preventDefault();selectTab(next);next.focus();
});
for(const button of document.querySelectorAll('[data-category]'))button.onclick=()=>{category=button.dataset.category;for(const peer of document.querySelectorAll('[data-category]'))peer.setAttribute('aria-pressed',String(peer===button));render();};
for(const button of document.querySelectorAll('[data-copy]'))button.onclick=async()=>{try{await navigator.clipboard.writeText($(button.dataset.copy).textContent);message('Copied.');}catch{message('Select the text to copy it.');}};
render();

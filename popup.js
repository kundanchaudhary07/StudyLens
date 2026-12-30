const $=id=>document.getElementById(id);
let s,mode,editing,tab;
const current=()=>s.profiles.find(x=>x.id===$('profiles').value);
let savedTimer,toast;function message(t){clearTimeout(toast);$('message').textContent=t;if(t)toast=setTimeout(()=>$('message').textContent='',3500)}
async function persist(change={}){
  try{if(!await chrome.runtime.sendMessage({type:"study-save",tab,study:s,...change}))throw Error();return true}
  catch{message('Could not save. Check extension storage and reopen StudyLens.');return false}
}
function status(){
  const active=modeOf(s);
  $('status').textContent=active==='off'?'Normal':active==='learn'?'Learning on':'Focus · '+Math.ceil((s.until-Date.now())/60000)+' min left';
}
function choose(m){
  mode=m;
  document.querySelectorAll('[data-mode]').forEach(b=>{
    b.classList.toggle('selected',b.dataset.mode===m);
    b.setAttribute('aria-pressed',String(b.dataset.mode===m));
  });
  $('scope').hidden=m==='off';
  $('duration').hidden=m!=='focus';
  $('hint').textContent={off:'Restore the original YouTube page.',learn:'Keep matching lessons visible until you switch modes.',focus:'YouTube returns to Normal when the timer ends.'}[m];
  $('apply').textContent=m==='focus'?'Start focus in this tab':'Apply to this tab';
}
function topics(saved=''){
  const p=current(),i=Number($('unit').value);
  const list=i===-1?p.units:[p.units[i]];
  $('topic').replaceChildren(new Option('All topics',''));
  for(const t of new Set(list.flatMap(u=>[u.name,...u.topics]).filter(Boolean)))$('topic').add(new Option(t,t));
  $('topic').value=saved;
  if($('topic').selectedIndex<0)$('topic').selectedIndex=0;
}
function units(){
  const p=current();
  $('unit').replaceChildren(new Option('Complete syllabus','-1'));
  p.units.forEach((u,i)=>$('unit').add(new Option([u.label,u.name].filter(Boolean).join(' · '),i)));
  $('unit').value=p.unit;
  topics(p.topic);
}
function home(){
  message('');status();
  if(!s.profiles.length)return editor();
  $('home').hidden=false;$('editor').hidden=true;
  $('profiles').replaceChildren(...s.profiles.map(p=>new Option(p.name,p.id)));
  $('profiles').value=s.active;
  units();choose(modeOf(s));
  $('defaultTab').checked=s.isDefault||!s.hasDefault;
  for(const k of ['minutes','exclude','language'])$(k).value=s[k];
  $('minutes').dispatchEvent(new Event('input'));
  for(const k of ['strict','comments','fill'])$(k).checked=s[k];
}
function row(u){
  const div=document.createElement('div'),a=document.createElement('input'),b=document.createElement('textarea');
  div.textContent=u.label;div.dataset.label=u.label;
  a.value=u.name;a.placeholder='Unit heading';a.setAttribute('aria-label',u.label+' heading');
  b.value=u.topics.join(', ');b.placeholder='Topics';b.setAttribute('aria-label',u.label+' topics');
  div.append(a,b);$('units').append(div);
}
function review(list){
  $('units').replaceChildren();list.forEach(row);$('review').hidden=false;
  $('review').scrollIntoView();message('');
}
function editor(p){
  editing=p;message('');
  $('editor').hidden=false;$('home').hidden=true;
  $('heading').textContent=p?'Edit study profile':'Create your study feed';
  $('name').value=p?.name||'';$('raw').value=p?.raw||'';
  $('cancel').hidden=!s.profiles.length;$('remove').hidden=!p;
  $('review').hidden=true;
  if(p)review(p.units);
  window.scrollTo(0,0);
}
$('add').onclick=()=>editor();
$('edit').onclick=()=>editor(current());
$('cancel').onclick=home;
$('raw').oninput=()=>{$('review').hidden=true};
$('parse').onclick=()=>{
  const list=parse($('raw').value);
  if(!list.length)return message('Paste a syllabus or topic list first.');
  review(list);
};
$('extra').onclick=()=>row({label:'Unit '+($('units').childElementCount+1),name:'',topics:[]});
$('save').onclick=async()=>{
  const name=$('name').value.trim();
  if(!name){$('name').focus();return message('Enter a profile name.')}
  const duplicate=s.profiles.find(p=>p!==editing&&p.name.trim().toLocaleLowerCase()===name.toLocaleLowerCase());
  if(duplicate){$('name').focus();return message('A profile with that name already exists. Choose a different name.')}
  const list=Array.from($('units').children,d=>({label:d.dataset.label,name:d.children[0].value.trim(),topics:split(d.children[1].value)})).filter(u=>clean(u.name)||u.topics.length);
  if(!list.length)return message('Add at least one topic.');
  const p={id:editing?.id||crypto.randomUUID(),name,raw:$('raw').value,units:list,unit:-1,topic:''};
  if(editing)s.profiles[s.profiles.indexOf(editing)]=p;else s.profiles.push(p);
  s.active=p.id;s.mode='learn';s.until=0;
  if(await persist({edit:true,makeDefault:!s.hasDefault})){s.isDefault=!s.hasDefault;s.hasDefault=true;home();message('Learning is on in this tab')}
};
$('remove').onclick=async()=>{
  if(!confirm('Delete this profile from all tabs?'))return;
  s.profiles=s.profiles.filter(p=>p!==editing);
  if(s.active===editing.id){s.active=s.profiles[0]?.id||'';s.mode='off'}
  if(await persist({remove:editing.id})){s=await chrome.runtime.sendMessage({type:'study-read',tab});home()}
};
function localChange(){ $('defaultTab').checked=!s.hasDefault }
$('profiles').onchange=()=>{units();localChange()};
$('unit').onchange=()=>{topics();localChange()};
$('topic').onchange=localChange;
document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>choose(b.dataset.mode));
async function apply(open=false){
  if(mode==='focus'&&(!$('minutes').value||!$('minutes').reportValidity()))return message('Choose 1–240 minutes.');
  const previous=s.active;const p=current();const scopeChanged=p.unit!==Number($('unit').value)||p.topic!==$('topic').value;s.active=p.id;p.unit=Number($('unit').value);p.topic=$('topic').value;
  s.mode=mode;if(mode==='focus')s.minutes=Number($('minutes').value);
  s.until=mode==='focus'?Date.now()+s.minutes*60000:0;
  for(const k of ['strict','comments','fill'])s[k]=$(k).checked;
  for(const k of ['exclude','language'])s[k]=$(k).value.trim();
  if(open){if(!await chrome.runtime.sendMessage({type:'study-open',tab,study:s}))message('Could not open a study tab.');return}
  const makeDefault=$('defaultTab').checked;
  const clearDefault=!makeDefault&&s.isDefault&&previous===p.id&&!scopeChanged;
  if(await persist({makeDefault,clearDefault,previous})){s.isDefault=makeDefault;s.hasDefault=makeDefault||(!clearDefault&&s.hasDefault);status();message('');$('apply').textContent='Settings saved';clearTimeout(savedTimer);savedTimer=setTimeout(()=>{if($('apply').textContent==='Settings saved')choose(mode)},1800)}
};
$('apply').onclick=()=>apply();
$('open').onclick=()=>apply(true);
async function init(){
  const [currentTab]=await chrome.tabs.query({active:true,currentWindow:true});
  tab=currentTab.id;
  s=await chrome.runtime.sendMessage({type:'study-read',tab});
  if(!s)throw Error();
  home();setInterval(status,1000);
}
init().catch(()=>message('Reopen StudyLens to load this tab.'));
document.querySelectorAll('.times button').forEach(b=>b.onclick=()=>{
  $('minutes').value=parseInt(b.textContent);
  $('minutes').dispatchEvent(new Event('input'));
});
$('minutes').oninput=()=>document.querySelectorAll('.times button').forEach(b=>b.classList.toggle('picked',parseInt(b.textContent)===Number($('minutes').value)));

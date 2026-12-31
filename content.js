(()=>{
const cards='ytd-video-renderer,ytd-rich-item-renderer,ytd-compact-video-renderer,ytd-grid-video-renderer,ytd-playlist-renderer,ytd-compact-playlist-renderer,yt-lockup-view-model';
const titles='#video-title,.yt-lockup-metadata-view-model__title,h3 a';
let pending,dispose=()=>{};
const extra=new Map();
let contextInvalidated=false,lifecyclePort=null,lifecycleRecovery=0,recoveryAttempted=false;
function restorePageEffects(){
  dispose();
  pending?.abort();pending=null;extra.clear();
  const html=document.documentElement;
  for(const attr of ['data-sl','data-sl-paused','data-sl-comments','data-sl-focus','data-sl-home','data-sl-history','data-sl-gate'])html?.removeAttribute(attr);
  document.querySelectorAll('[data-sl-checked],[data-sl-hidden]').forEach(card=>{
    card.removeAttribute('data-sl-hidden');
    card.removeAttribute('data-sl-checked');
  });
  document.querySelectorAll('#studylens-feed,#studylens-nav,#studylens-gate').forEach(element=>element.remove());
}
function extensionContextAvailable(){
  try{return !!chrome.runtime?.id&&!!chrome.runtime.getURL('manifest.json')}
  catch{return false}
}
function cleanup(){
  if(contextInvalidated)return;
  contextInvalidated=true;
  clearTimeout(lifecycleRecovery);
  try{chrome.runtime.onMessage.removeListener(onStudyUpdate)}catch{}
  document.removeEventListener('visibilitychange',checkExtensionContext);
  window.removeEventListener('pageshow',checkExtensionContext);
  window.removeEventListener('focus',checkExtensionContext);
  const port=lifecyclePort;lifecyclePort=null;
  try{port?.disconnect()}catch{}
  restorePageEffects();
}
function checkExtensionContext(){
  if(!extensionContextAvailable())cleanup();
}
function connectLifecycle(){
  if(contextInvalidated)return;
  if(!extensionContextAvailable()){cleanup();return}
  try{
    const port=chrome.runtime.connect({name:'studylens-lifecycle'});
    lifecyclePort=port;
    port.onDisconnect.addListener(()=>{
      if(lifecyclePort===port)lifecyclePort=null;
      if(!extensionContextAvailable()){cleanup();return}
      if(!recoveryAttempted){
        recoveryAttempted=true;
        lifecycleRecovery=setTimeout(connectLifecycle,250);
      }
    });
  }catch{
    if(!extensionContextAvailable())cleanup();
  }
}
function node(tag,parent,text=''){
  const el=document.createElement(tag);el.textContent=text;parent.append(el);return el;
}
// In study modes only allow study surfaces and verified watch pages.
function guardPages(rank,items,s,p){
  const html=document.documentElement;
  const notice=document.createElement('div');
  notice.id='studylens-gate';
  const root=notice.attachShadow({mode:'closed'});
  node('style',root,`
    main{display:grid;place-items:center;min-height:100dvh;background:#080e22;color:#fff;font:16px/1.5 system-ui;text-align:center}
    section{max-width:530px;padding:32px}img{width:54px;border-radius:15px}
    h1{font-size:clamp(24px,4vw,34px);letter-spacing:-1px;margin:18px 0 8px}
    p{color:#a6b7d0;margin:0 0 24px;overflow-wrap:anywhere}
    a{display:inline-block;padding:11px 19px;margin:5px;background:#1ce4d3;color:#08162d;text-decoration:none;border-radius:23px;font-weight:650;font-size:14px}
    a+a{background:#142442;color:white}a:focus-visible{outline:2px solid white}
  `);
  const box=node('section',node('main',root));
  const img=node('img',box);img.src=chrome.runtime.getURL('icons/128.png');img.alt='StudyLens';
  const title=node('h1',box),message=node('p',box);
  node('a',box,'Back to study feed').href='/';
  const first=items[0];
  if(first)node('a',box,'Find lessons').href='/results?search_query='+encodeURIComponent(query(first,s.language));
  let last='',timer,blocked=false,waiting=false,disposed=false;
  const pause=v=>{if(!v.paused)v.pause()};
  function check(){
    if(disposed)return;
    const path=location.pathname.replace(/\/+$/,'')||'/';
    const key=path+location.search;
    if(key!==last)last=key;
    const shorts=/^\/shorts(\/|$)/i.test(path)||/\/shorts$/i.test(path);
    let allow=['/','/feed/history','/feed/subscriptions','/results'].includes(path);
    waiting=false;
    if(path==='/watch'){
      const id=new URL(location.href).searchParams.get('v');
      const watch=document.querySelector('ytd-watch-flexy:not([hidden]),ytd-watch-grid:not([hidden])');
      const loaded=watch?.getAttribute('video-id');
      const heading=watch?.querySelector('ytd-watch-metadata h1, #title h1, h1.title')?.textContent.trim();
      const player=watch?.querySelector('.ytp-title-link[href*="watch"]');
      const playerId=player&&new URL(player.href).searchParams.get('v');
      const valid=id&&(loaded===id||(!loaded&&playerId===id))&&heading;
      waiting=!valid;
      allow=!!valid&&!!rank(heading)&&!/#shorts?\b/i.test(heading);
    }
    blocked=!allow;
    html.toggleAttribute('data-sl-gate',blocked);
    if(!blocked){notice.remove();return}
    if(!notice.isConnected&&document.body)document.body.append(notice);
    const text=shorts?'Shorts are paused':waiting?'Checking this lesson…':path==='/watch'?'This video is outside your study scope':'This page is paused during study';
    if(title.textContent!==text){
      title.textContent=text;
      message.textContent=waiting?'Waiting for YouTube to identify this video.':'Your current study profile is '+p.name+'. Continue with a topic from your syllabus.';
    }
    document.querySelectorAll('video,audio').forEach(pause);
  }
  function onPlay(e){
    check();
    if(blocked&&e.target instanceof HTMLMediaElement)pause(e.target);
  }
  function change(){clearTimeout(timer);timer=setTimeout(check,25)}
  const events=['yt-navigate-finish','yt-page-data-updated','yt-navigate-start','yt-page-data-fetched'];
  events.forEach(e=>document.addEventListener(e,change));
  window.addEventListener('popstate',check);
  document.addEventListener('play',onPlay,true);
  document.addEventListener('playing',onPlay,true);
  const watchTimer=setInterval(()=>{if(last!==(location.pathname.replace(/\/+$/,"")||"/")+location.search||location.pathname==='/watch'||blocked)check()},400);
  check();
  return ()=>{
    disposed=true;clearInterval(watchTimer);clearTimeout(timer);
    events.forEach(e=>document.removeEventListener(e,change));
    window.removeEventListener('popstate',check);
    document.removeEventListener('play',onPlay,true);document.removeEventListener('playing',onPlay,true);
    html.removeAttribute('data-sl-gate');notice.remove();
  }
}

function configure(s){
  if(contextInvalidated)return;
  restorePageEffects();
  const p=s?.profiles.find(x=>x.id===s.active);
  if(!p||modeOf(s)==='off')return;
  const html=document.documentElement,rank=classifier(p,s),items=scope(p);
  html.setAttribute('data-sl','');
  const stopGuard=guardPages(rank,items,s,p);
  html.toggleAttribute('data-sl-comments',s.comments);
  html.toggleAttribute('data-sl-focus',s.mode==='focus');
  const panel=document.createElement('div');panel.id='studylens-feed';
  const root=panel.attachShadow({mode:'closed'});
  node('style',root,`
  :host{--text:#08162d;--muted:#53647b;--surface:#f7faff;--line:#e5eaf4;--accent:#006b69}
  :host-context(html[dark]){--text:#f7faff;--muted:#a6b7d0;--surface:#111c35;--line:#233455;--accent:#1ce4d3;color-scheme:dark}
  *{box-sizing:border-box}section{font:14px/1.45 "Segoe UI",system-ui,sans-serif;color:var(--text);padding:22px clamp(14px,2vw,34px) 16px;text-align:left}
  header,.actions,.identity{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
  header{justify-content:space-between;border-bottom:1px solid var(--line);padding-bottom:17px}
  .identity{flex:1;min-width:min(100%,235px);flex-wrap:nowrap}.identity img{width:42px;height:42px;border-radius:12px}
  small{color:var(--muted);font-size:12px;font-weight:550}h2{margin:0;line-height:1.2;font-size:22px;letter-spacing:-.6px;overflow-wrap:anywhere}
  .actions{max-width:100%;flex:0 1 530px;justify-content:flex-end}button[hidden]{display:none}select,button{font:600 13px "Segoe UI",system-ui;color:inherit;border:1px solid var(--line);background:var(--surface);height:39px;padding:0 14px;border-radius:20px;cursor:pointer;max-width:100%}
  select{width:min(230px,100%)}button.main{color:#08162d;background:#1ce4d3;border-color:#1ce4d3}button:hover{filter:brightness(1.1)}button:disabled{opacity:.65}
  .note{display:flex;gap:14px;align-items:center;flex-wrap:wrap;margin:14px 0;color:var(--muted);font-size:13px}
  a{text-decoration:none;color:inherit}.note a{font-weight:600;color:var(--accent)}a:hover{text-decoration:underline}
  article{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,290px),1fr));gap:24px 18px}
  article a{min-width:0}figure{margin:0 0 10px;position:relative;aspect-ratio:16/9;background:var(--surface);border-radius:14px;overflow:hidden}
  figure img{width:100%;height:100%;object-fit:cover}time{position:absolute;right:8px;bottom:7px;background:#000c;color:white;font-size:12px;font-weight:600;padding:2px 6px;border-radius:5px}
  h3{margin:0 0 5px;font-size:16px;font-weight:600;line-height:1.35;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
  article small{font-size:14px;font-weight:400}footer{margin:22px 0 0;font-weight:600;font-size:16px}footer:empty{display:none}
  @media(max-width:620px){.actions{width:100%;justify-content:flex-start}select{flex:1;min-width:110px}}
:host{--menu:#fff;--chosen:#e2fbf8;--hover:#f7faff}:host-context(html[dark]){--menu:#111c35;--chosen:#0a3b47;--hover:#142442}
select{cursor:pointer;min-width:0;transition:border-color .15s;border-radius:11px}
select:hover{border-color:#53647b}

@supports (appearance:base-select){
 select,select::picker(select){appearance:base-select}
 select{display:flex;align-items:center;justify-content:flex-start;gap:8px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
 select::picker-icon{content:"";flex:none;background:currentColor;width:16px;height:16px;margin-left:auto;opacity:.8;mask:url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22black%22%20stroke-width%3D%221.85%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%3E%3Cpath%20d%3D%22m6%209%206%206%206-6%22/%3E%3C/svg%3E") center/contain no-repeat;transition:transform .15s}
 select:open::picker-icon{transform:rotate(180deg);background:var(--accent)}
 select::picker(select){box-sizing:border-box;min-width:anchor-size(width);width:max-content;max-width:min(360px,calc(100vw - 20px));margin-block:9px;max-height:min(260px,42vh);overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;background:var(--menu);color:var(--text);border:1px solid var(--line);border-radius:14px;padding:7px;box-shadow:0 10px 32px #0004;font:500 13px/1.35 "Segoe UI",system-ui}
 option + option{margin-block-start:5px}
 option{padding:10px 11px;min-height:38px;display:flex;align-items:center;gap:10px;border-radius:9px;white-space:normal;overflow-wrap:anywhere;cursor:pointer}
 option:hover,option:focus-visible{background:var(--hover);outline:none}
 option:checked{background:var(--chosen);color:var(--accent);font-weight:650}
 option::checkmark{content:"";order:1;margin-left:auto;width:16px;height:16px;flex:none;background:currentColor;mask:url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22black%22%20stroke-width%3D%221.85%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%3E%3Cpath%20d%3D%22m5%2012%204%204L19%206%22/%3E%3C/svg%3E") center/contain no-repeat}

}
select::before{content:"";display:inline-block;flex:none;width:16px;height:16px;vertical-align:-3px;margin-right:6px;background:currentColor;mask:url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22black%22%20stroke-width%3D%221.85%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%3E%3Cpath%20d%3D%22M6%203h12v18l-6-4-6%204z%22/%3E%3C/svg%3E") center/contain no-repeat}
button.main::before{content:"";display:inline-block;flex:none;width:16px;height:16px;vertical-align:-3px;margin-right:6px;background:currentColor;mask:url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22black%22%20stroke-width%3D%221.85%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%3E%3Cpath%20d%3D%22M17%2010a7%207%200%201%201-14%200%207%207%200%201%201%2014%200m-2%205%206%206%22/%3E%3C/svg%3E") center/contain no-repeat}
button.more::before{content:"";display:inline-block;flex:none;width:16px;height:16px;vertical-align:-3px;margin-right:6px;background:currentColor;mask:url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22black%22%20stroke-width%3D%221.85%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%3E%3Cpath%20d%3D%22M12%203v16m-6-6%206%206%206-6%22/%3E%3C/svg%3E") center/contain no-repeat}
.note a::before{content:"";display:inline-block;flex:none;width:16px;height:16px;vertical-align:-3px;margin-right:6px;background:currentColor;mask:url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22black%22%20stroke-width%3D%221.85%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%3E%3Cpath%20d%3D%22M14%204h6v6M20%204%2010%2014M10%205H5v14h14v-5%22/%3E%3C/svg%3E") center/contain no-repeat}
 .actions button,.actions select{border-radius:11px;padding-inline:12px}.actions select::before{margin:0;color:var(--accent)}.actions{flex-basis:585px}.note a::before{width:14px;height:14px}

button:focus,select:focus,select:open{outline:none;box-shadow:none}
select:focus-visible,select:open{border-color:var(--accent);box-shadow:none}
button:focus-visible{border-color:var(--accent);box-shadow:inset 0 0 0 1px var(--accent)}
button.main:focus-visible{border-color:#006b69;box-shadow:inset 0 0 0 1px #006b69}
option:focus-visible{outline:none;background:var(--hover)}
option:checked:focus-visible{background:var(--chosen)}
@media(forced-colors:active){button:focus-visible,select:focus-visible,option:focus-visible{outline:2px solid Highlight;outline-offset:-2px}}

.pagination:not([hidden]){display:flex;align-items:center;justify-content:center;gap:12px;flex-wrap:wrap;margin:24px 0 12px}
.pagination span{font-size:13px;color:var(--muted)}.pagination span:empty{display:none}
.pagination button{padding:0 23px;height:42px;border-radius:12px}
  [hidden]{display:none!important}
  .library{margin:24px 0}
  .empty{padding:clamp(26px,5vw,60px) 22px;text-align:center;border:1px solid var(--line);border-radius:22px;background:radial-gradient(ellipse at 50% -35%,#18e8db24,transparent 63%),var(--surface)}
  .empty img{width:50px;height:50px;border-radius:15px}
  .empty h3,.historyList h3{font-size:clamp(20px,2vw,26px);letter-spacing:-.6px;margin:14px 0 8px}
  .empty p{font-size:15px;color:var(--muted);margin:0 auto 23px;max-width:480px}
  .suggestions{display:flex;justify-content:center;gap:10px;flex-wrap:wrap}
  .suggestions button{border-radius:24px;height:auto;padding:10px 16px;overflow-wrap:anywhere;border-color:var(--line)}
  .suggestions button:first-child{background:#1ce4d3;color:#08162d;border-color:transparent}
  .suggestions a{color:var(--accent);font-weight:600;padding:10px}
  .historyList a{display:flex;align-items:center;gap:18px;padding:14px 0;border-bottom:1px solid var(--line);font-size:16px;font-weight:600}
  .historyList img{width:min(32%,185px);aspect-ratio:16/9;object-fit:cover;border-radius:12px}
  .historyList span{overflow-wrap:anywhere}
  `);
  const box=node('section',root),head=node('header',box),brand=node('div',head);
  brand.className='identity';
  const icon=node('img',brand);icon.alt='';icon.src=chrome.runtime.getURL('icons/128.png');
  const identity=node('div',brand);
  node('small',identity,'StudyLens  /  '+(s.mode==='focus'?'Focus until '+new Date(s.until).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}):'Learning'));
  node('h2',identity,p.name);
  const actions=node('div',head);actions.className='actions';
  const select=node('select',actions);select.setAttribute('aria-label','Lesson topic');
  const choices=new Map();
  for(const i of items)if(clean(i.topic))choices.set(query(i,s.language),i);
  for(const [q,i] of choices)select.add(new Option(i.topic,q));
  if(!choices.size)select.add(new Option('No topics available',''));
  const allTopics=!p.topic&&choices.size>1;
  if(allTopics)select.prepend(new Option('All topics','',true,true));
  const selectedQuery=()=>select.value||choices.keys().next().value||'';
  const find=node('button',actions,'Find lessons');find.className='main';
  const next=node('button',actions,'Load more');next.className='more';
  const note=node('div',box);note.className='note';
  const info=node('span',note);info.setAttribute('role','status');
  const link=node('a',note,'Search YouTube');
  const grid=node('article',box),foot=node('footer',box);
  let expiry,frame,render,active=true,target,lastUrl,finish,autoTimer,attempted=false,n=0,reason='';
  const matched=new Set(),queue=new Set(),memory=new Map();
  html.setAttribute('data-sl-paused','');
  const bottom=node('div',box);bottom.className='pagination';box.insertBefore(bottom,foot);
  bottom.append(next);
  const feedback=node('span',bottom);feedback.setAttribute('role','status');
  let cursor=0,buffer=[],more=false,exhausted=false;
  const library=node('div',box);library.className='library';box.insertBefore(library,note);
  const empty=node('div',library);empty.className='empty';
  const mark=node('div',empty);mark.className='mark';
  const sign=node('img',mark);sign.alt='';sign.src=chrome.runtime.getURL('icons/128.png');
  const prompt=node('h3',empty),explain=node('p',empty),options=node('div',empty);
  options.className='suggestions';
  const historyList=node('div',library);historyList.className='historyList';
  const histTitle=node('h3',historyList,'Continue studying');
  const rows=node('div',historyList);
  let signature='';
  function historyView(){
    const history=location.pathname==='/feed/history';
    const lessons=new Map();
    if(history&&target){
      for(const c of target.querySelectorAll('[data-sl-checked]:not([data-sl-hidden])')){
        if(!matched.has(c))continue;
        const a=c.querySelector('a[href^="/watch"]');
        if(!a)continue;
        const id=new URL(a.href).searchParams.get('v');
        const title=c.querySelector(titles)?.textContent.trim()||a.title;
        if(id&&/^[-\w]{11}$/.test(id)&&title&&!lessons.has(id))lessons.set(id,{title,href:a.href});
      }
    }
    const key=JSON.stringify([...lessons]);
    if(signature!==key){
      rows.replaceChildren();signature=key;
      for(const [id,lesson] of lessons){
        const a=node('a',rows);a.href=lesson.href;
        if(s.onlineDiscovery){
          const img=node('img',a);img.loading='lazy';img.referrerPolicy='no-referrer';img.alt='';img.src='https://i.ytimg.com/vi/'+id+'/mqdefault.jpg';
        }
        node('span',a,lesson.title);
      }
    }
    historyList.hidden=!history||!lessons.size;
    if(history)n=lessons.size;
    empty.hidden=!!(n||pending||grid.childElementCount||!target);
    if(!empty.hidden){
      prompt.textContent=history?'No matching lessons in recent history':'What would you like to study?';
      explain.textContent=history?'Choose a topic to start a lesson. Your YouTube history stays unchanged.':'Choose a topic from your profile to find lessons on YouTube.';
      if(!options.childElementCount){
        for(const item of [...select.options].slice(0,5)){
          const b=node('button',options,item.textContent);
          b.onclick=()=>{select.value=item.value;select.onchange()};
        }
        const a=node('a',options,'Study feed');a.href='/';a.hidden=!history;
      }
      options.querySelector('a').hidden=!history;
    }
    library.hidden=historyList.hidden&&empty.hidden;
  }
  function queries(){
    const base=selectedQuery();
    if(allTopics&&!select.value)return Array.from(choices.keys());
    const subject=base.replace(/ tutorial(?= |$)/i,'');
    const core=subject.replace(/^(?:fundamentals|basics|introduction) (?:of|to) /i,'');
    return [...new Set([base,subject,core+' for beginners',core+' full course',subject+' practical examples',subject+' lecture',subject+' explained',subject+' advanced tutorial'])];
  }
  function report(){
    if(!active)return;
    historyView();
    note.hidden=!empty.hidden;
    const count=grid.childElementCount;
    const label=n+(n===1?' match':' matches')+(location.pathname==='/feed/history'?' in recent history':' from your feed');
    const text=!s.onlineDiscovery?'Local-only mode: enable online discovery in the popup to search YouTube.':pending&&!more?'Finding lessons…':count?count+' lessons from YouTube search':reason||(n?label:'Choose a topic and select Find lessons.');
    if(info.textContent!==text)info.textContent=text;
    const heading=count&&n?label:'';
    if(foot.textContent!==heading)foot.textContent=heading;
    link.hidden=!s.onlineDiscovery||!selectedQuery();
    if(link.hidden)link.removeAttribute('href');
    else link.href='/results?search_query='+encodeURIComponent(selectedQuery());
    find.textContent=!s.onlineDiscovery?'Online discovery off':pending&&!more?'Searching…':count?'Refresh lessons':'Find lessons';
    find.disabled=!!pending||!s.onlineDiscovery||!selectedQuery();
    bottom.hidden=!count&&!cursor;
    next.disabled=!!pending||exhausted||!s.onlineDiscovery;
    next.textContent=more?'Loading…':exhausted?'End of results':'Load more';
    feedback.textContent=more?'':reason;
    html.toggleAttribute('data-sl-paused',n<6);
  }
  function known(){
    const seen=new Set([...grid.children].map(a=>a.dataset.video));
    for(const card of matched){
      if(!target?.contains(card))continue;
      const a=card.querySelector('a[href^="/watch"]');
      if(a)seen.add(new URL(a.href).searchParams.get('v'));
    }
    return seen;
  }
  function append(videos){
    const seen=known();
    let count=0;
    for(const v of videos){
      if(seen.has(v.id))continue;
      seen.add(v.id);
      if(count>=9){buffer.push(v);continue}
      const a=node('a',grid);a.href='/watch?v='+v.id;a.dataset.video=v.id;
      const fig=node('figure',a),img=node('img',fig);
      img.alt='';img.loading='lazy';img.referrerPolicy='no-referrer';
      if(s.onlineDiscovery)img.src='https://i.ytimg.com/vi/'+v.id+'/mqdefault.jpg';
      if(v.duration)node('time',fig,v.duration);
      node('h3',a,v.title);node('small',a,v.channel);count++;
    }
    return count;
  }
  function reset(){
    pending?.abort();pending=null;grid.replaceChildren();reason='';
    more=false;cursor=0;buffer=[];exhausted=false;report();
  }
  async function search(add=false){
    if(pending)return;
    if(!s.onlineDiscovery||!selectedQuery()){
      reason=!s.onlineDiscovery?'Online lesson discovery is disabled. Enable it in the popup to search YouTube.':'No academic topics are available to search.';
      report();
      return;
    }
    attempted=true;more=add;
    const q=selectedQuery(),selected=select.value?choices.get(q):null,variants=queries();
    const classify=selected?classifier({...p,topic:selected.topic},s):rank;
    const ctrl=new AbortController();pending=ctrl;reason='';report();
    const timeout=setTimeout(()=>ctrl.abort(),16000);
    try{
      let batch=add?buffer.slice():[],index=add?cursor:0;
      const seen=known();
      const fresh=()=>new Set(batch.filter(v=>!seen.has(v.id)).map(v=>v.id)).size;
      let failure=false;
      for(let i=0;i<(add?2:allTopics&&!select.value?2:1)&&index<variants.length&&(!add||fresh()<6);i++){
        const term=variants[index],key=JSON.stringify([select.value,term]);
        let videos=add?extra.get(key):null;
        if(!videos){
          try{
            const destination=new URL('/results',location.origin);
            if(destination.origin!=='https://www.youtube.com')throw Error('Unexpected search origin');
            destination.searchParams.set('search_query',term);
            const res=await fetch(destination.href,{credentials:'omit',referrerPolicy:'no-referrer',signal:ctrl.signal});
            if(!res.ok)throw Error();
            const page=await res.text();
            if(ctrl!==pending)return;
            videos=lessonsFromPage(page,classify);
            if(extra.size>=24)extra.clear();
            extra.set(key,videos);
          }catch{failure=true;break}
        }
        if(!select.value&&index===1&&!add){
          const first=batch;batch=[];
          for(let k=0;k<Math.max(first.length,videos.length);k++){
            if(first[k])batch.push(first[k]);
            if(videos[k])batch.push(videos[k]);
          }
        }else batch.push(...videos);
        index++;
      }
      if(ctrl!==pending)return;
      if(!add&&batch.length){grid.replaceChildren();buffer=[]}
      if(add)buffer=[];
      const added=append(batch);
      if(add||added||!grid.childElementCount)cursor=index;
      exhausted=cursor>=variants.length&&!buffer.length;
      if(added)reason=add?'Added '+added+(added===1?' lesson.':' lessons.'):'';
      else if(failure)reason='Search unavailable. Retry or open YouTube search.';
      else if(exhausted)reason='No more unique matches for this topic.';
      else reason='No new matches in this batch. Try Load more or change the topic.';
    }finally{
      clearTimeout(timeout);
      if(ctrl===pending){pending=null;more=false;report()}
    }
  }
  find.onclick=()=>search();
  next.onclick=()=>search(true);
  select.onchange=()=>{reset();search()};
  // Align to document coordinates so scrolling never moves the feed down.
  let layoutFrame=0,settle=0,late=0;
  const watched=new Set();
  const resize=new ResizeObserver(scheduleLayout);
  function scheduleLayout(){
    if(!layoutFrame&&active&&panel.isConnected)layoutFrame=requestAnimationFrame(layout);
  }
  function layout(){
    layoutFrame=0;
    if(!panel.isConnected||!active)return;
    const rect=panel.getBoundingClientRect();
    if(!rect.width)return;
    const top=rect.top+scrollY;
    const home=location.pathname==='/'||location.pathname==='/feed/subscriptions';
    const candidates=new Set(document.querySelectorAll('#masthead-container,ytd-masthead,ytd-rich-grid-renderer #header,ytd-feed-filter-chip-bar-renderer,#chips-wrapper'));
    // Signed-in YouTube can keep a second opaque strip even with its chips hidden.
    const x=Math.min(innerWidth-2,rect.left+rect.width*.55);
    for(let y=4;y<Math.min(220,innerHeight);y+=24){
      for(let el=document.elementFromPoint(x,y);el&&el!==html&&el!==panel;el=el.parentElement){
        if(!candidates.has(el)&&['fixed','sticky'].includes(getComputedStyle(el).position))candidates.add(el);
      }
    }
    let mast=56,edge=0;
    for(const el of candidates){
      if(!watched.has(el)){watched.add(el);resize.observe(el)}
      const b=el.getBoundingClientRect();
      if(b.width<rect.width*.45||b.height<=0||b.height>200||b.top>180||b.bottom>260)continue;
      if(el.matches('#masthead-container,ytd-masthead'))mast=Math.max(mast,b.bottom);
      if(['fixed','sticky'].includes(getComputedStyle(el).position))edge=Math.max(edge,b.bottom);
    }
    for(const el of watched)if(!el.isConnected){resize.unobserve(el);watched.delete(el)}
    const bottom=Math.max(edge,mast+(home?56:0));
    const pad=Math.max(0,Math.ceil(bottom-top))+'px';
    if(panel.style.paddingTop!==pad)panel.style.paddingTop=pad;
  }
  function align(){
    scheduleLayout();
    clearTimeout(settle);clearTimeout(late);
    settle=setTimeout(scheduleLayout,250);late=setTimeout(scheduleLayout,1500);
  }
  resize.observe(panel);
  window.addEventListener('resize',align);
  document.addEventListener('yt-navigate-finish',align);
  const nav=document.createElement('nav');nav.id='studylens-nav';nav.setAttribute('aria-label','Study navigation');
  for(const [href,label,d] of [
    ['/','Home','M3 10 12 3l9 7v11h-6v-7H9v7H3z'],
    ['/feed/history','History','M3 11a9 9 0 1 1 2 7M3 4v7h6M12 7v6l4 2'],
    ['/feed/subscriptions','Subscriptions','M3 9h18v12H3zM6 6h12M9 3h6M10 12l5 3-5 3z']
  ]){
    const a=node('a',nav);a.href=href;
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
    const line=document.createElementNS(svg.namespaceURI,'path');line.setAttribute('d',d);svg.append(line);
    a.append(svg,label);
  }
  function syncGuide(){
    const guide=document.querySelector('ytd-guide-renderer');
    if(!guide)return;
    if(nav.parentElement!==guide)guide.prepend(nav);
    for(const a of nav.children){
      if(a.pathname===location.pathname)a.setAttribute('aria-current','page');
      else a.removeAttribute('aria-current');
    }
  }
  function mount(){
    if(!active)return;
    syncGuide();
    const path=location.pathname,home=path==='/'||path==='/feed/subscriptions';
    html.toggleAttribute('data-sl-home',home);
    if(lastUrl!==location.href){
      lastUrl=location.href;clearTimeout(autoTimer);autoTimer=0;attempted=false;reset();
    }
    const history=path==='/feed/history';
    html.toggleAttribute('data-sl-history',history);
    const browse=history?document.querySelector('ytd-browse[page-subtype="history"]:not([hidden]),ytd-browse:not([hidden])'):home?document.querySelector('ytd-browse:not([hidden])[page-subtype="home"],ytd-browse:not([hidden])[page-subtype="subscriptions"]')||document.querySelector('ytd-browse:not([hidden])'):null;
    target=history?(browse?.querySelector('#primary')||browse):home?(browse?.querySelector('#primary')||browse?.querySelector('ytd-rich-grid-renderer')):path==='/results'?document.querySelector('ytd-search:not([hidden]) #primary'):null;
    if(target&&panel.parentElement!==target){target.prepend(panel);align()}
    if(!target)panel.remove();
    n=0;
    for(const c of matched){
      if(!c.isConnected)matched.delete(c);
      else if(target?.contains(c))n++;
    }
    if(!target)return;
    report();
    if(s.onlineDiscovery&&s.fill&&path==='/'&&!attempted&&!autoTimer){
      autoTimer=setTimeout(()=>{
        autoTimer=0;
        if(!active||location.pathname!=='/'||!panel.isConnected||attempted||n>=6)return;
        attempted=true;
        search();
      },750);
    }
  }
  function update(){
    if(!active)return;
    if(!render)render=setTimeout(()=>{render=0;mount()},180);
  }
  function check(card){
    if(!active)return;
    if(!card.isConnected||card.parentElement?.closest(cards))return;
    const title=card.querySelector(titles)?.textContent.trim()||card.querySelector('a[href^="/watch"][title]')?.title||'';
    if(!memory.has(title)){if(memory.size>1500)memory.clear();memory.set(title,rank(title))}
    const show=!!memory.get(title)&&!/#shorts?\b/i.test(title)&&!card.querySelector('a[href*="/shorts/"],ytm-shorts-lockup-view-model,ytm-shorts-lockup-view-model-v2');
    card.toggleAttribute('data-sl-hidden',!show);
    card.toggleAttribute('data-sl-checked',true);
    if(show)matched.add(card);else matched.delete(card);
  }
  function drain(){
    frame=0;
    if(!active)return;
    const end=performance.now()+4;
    for(const c of queue){
      queue.delete(c);check(c);
      if(performance.now()>=end)break;
    }
    if(queue.size)frame=requestAnimationFrame(drain);
    update();
  }
  function enqueue(c){
    queue.add(c);
    if(!frame)frame=requestAnimationFrame(drain);
  }
  function collect(el){
    if(el.matches(cards)){enqueue(el);return}
    if(el.childElementCount)el.querySelectorAll(cards).forEach(enqueue);
  }
  const observer=new MutationObserver(records=>{
    if(!active)return;
    for(const r of records){
      const el=r.target.nodeType===1?r.target:r.target.parentElement;
      if(!el)continue;
      if(r.type==='characterData'&&!el.closest(titles))continue;
      if(r.attributeName==='hidden'){
        if(el.matches('ytd-browse,ytd-search'))update();
        continue;
      }
      if(r.type==='attributes'&&!el.matches('a'))continue;
      const c=el.closest(cards);
      if(c){
        if(r.type!=='childList'||el.closest(titles)||!c.hasAttribute('data-sl-checked')||c.hasAttribute('data-sl-hidden')||[...r.addedNodes].some(n=>n.nodeType===1&&(n.matches(titles)||n.querySelector(titles))))enqueue(c);
        continue;
      }
      if(r.type!=='childList')continue;
      for(const n of r.addedNodes)if(n.nodeType===1&&n!==panel){
        if(!nav.isConnected&&(n.matches('ytd-guide-renderer')||n.querySelector('ytd-guide-renderer')))syncGuide();
        collect(n);
        if(n.matches('ytd-masthead,#masthead-container,ytd-browse,ytd-search,#primary,ytd-rich-grid-renderer,ytd-continuation-item-renderer'))update();
      }
      if(r.target===nav.parentElement||el.matches("ytd-guide-renderer"))syncGuide();
      if(r.removedNodes.length&&(!panel.isConnected&&target||[...r.removedNodes].some(n=>matched.has(n))))update();
    }
  });
  function navigate(){
    clearTimeout(finish);finish=setTimeout(()=>{if(active){mount();if(target)collect(target)}},80);
  }
  observer.observe(html,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['href','title','hidden']});
  document.addEventListener('yt-navigate-finish',navigate);
  window.addEventListener('popstate',navigate);
  collect(html);mount();
  if(s.mode==='focus')expiry=setTimeout(()=>dispose(),Math.max(0,s.until-Date.now()));
  dispose=()=>{
    if(!active)return;
    active=false;nav.remove();stopGuard();html.removeAttribute("data-sl-history");
    resize.disconnect();cancelAnimationFrame(layoutFrame);clearTimeout(settle);clearTimeout(late);
    window.removeEventListener('resize',align);document.removeEventListener('yt-navigate-finish',align);
    clearTimeout(autoTimer);html.removeAttribute('data-sl-home');observer.disconnect();cancelAnimationFrame(frame);
    document.removeEventListener('yt-navigate-finish',navigate);window.removeEventListener('popstate',navigate);
    [finish,expiry,render].forEach(clearTimeout);pending?.abort();pending=null;extra.clear();
    panel.remove();
    for(const k of ['data-sl','data-sl-paused','data-sl-comments','data-sl-focus'])html.removeAttribute(k);
    document.querySelectorAll('[data-sl-checked],[data-sl-hidden]').forEach(c=>{c.removeAttribute('data-sl-hidden');c.removeAttribute('data-sl-checked')});
    queue.clear();matched.clear();memory.clear();watched.clear();target=null;
    dispose=()=>{};
  };
}
let received=false;
function onStudyUpdate(msg){
  if(contextInvalidated)return;
  if(msg?.type==='study-update'){received=true;configure(msg.study)}
}
try{
  chrome.runtime.onMessage.addListener(onStudyUpdate);
  document.addEventListener('visibilitychange',checkExtensionContext);
  window.addEventListener('pageshow',checkExtensionContext);
  window.addEventListener('focus',checkExtensionContext);
  connectLifecycle();
  chrome.runtime.sendMessage({type:'study-read'})
    .then(study=>{if(!contextInvalidated&&!received&&study)configure(study)})
    .catch(error=>{
      if(!extensionContextAvailable()||/extension context invalidated/i.test(error?.message||''))cleanup();
    });
}catch(error){
  if(!extensionContextAvailable()||/extension context invalidated/i.test(error?.message||''))cleanup();
}
})();

// Persistent profiles are shared. Each tab has a separate session selection.
importScripts('rules.js');
const session=chrome.storage.session;
const key=id=>'studyTab:'+id;
async function state(id,url=""){
  const {study={},studyDefault}=await chrome.storage.local.get(['study','studyDefault']);
  const profiles=(study.profiles||[])
    .filter(p=>p&&typeof p.id==='string')
    .map(p=>({...p,units:Array.isArray(p.units)?p.units:[],topic:'',unit:-1}));
  let tab=(await session.get(key(id)))[key(id)];
  if(tab?.linked){
    delete tab.linked;
    if(studyDefault&&!/^https:\/\/www\.youtube\.com\/(watch|shorts|live)([?\/]|$)/.test(url))tab={...studyDefault};
    await session.set({[key(id)]:tab});
  }
  if(!tab&&!profiles.length){
    return {...initial,...study,profiles,active:'',mode:'off',until:0,isDefault:false,hasDefault:!!studyDefault};
  }
  if(!tab){
    tab=studyDefault&&profiles.some(p=>p.id===studyDefault.active)
      ?{...studyDefault}:{active:profiles[0]?.id||'',mode:'off',until:0};
    await session.set({[key(id)]:tab});
  }
  if(tab.mode==='focus'&&tab.until<=Date.now()){
    tab={...tab,mode:'off',until:0};
    await session.set({[key(id)]:tab});
  }
  const selection=profiles.find(p=>p.id===tab.active);
  const result={...initial,...study,profiles,active:selection?.id||profiles[0]?.id||'',mode:'off',until:0};
  result.isDefault=!!studyDefault&&studyDefault.active===tab.active&&studyDefault.topic===tab.topic&&studyDefault.unit===tab.unit;
  result.hasDefault=!!studyDefault;
  if(!selection)return result;
  const {unit,topic,...options}=tab;
  Object.assign(result,options);
  selection.unit=unit>=0&&unit<selection.units.length?unit:-1;
  selection.topic=topic||'';
  if(!scope(selection).length)selection.topic='';
  return result;
}
async function notify(id){
  const study=await state(id);
  try{await chrome.tabs.sendMessage(id,{type:'study-update',study})}catch{}
}
async function handle(msg,sender){
  const id=sender.tab?.id??msg.tab;
  if(!Number.isInteger(id))throw Error('Missing tab');
  if(msg.type==='study-read')return state(id,sender.url);
  if(sender.tab||sender.url!==chrome.runtime.getURL('popup.html'))throw Error('Invalid source');
  const {study:s}=msg;
  const {profiles,active,isDefault,hasDefault,...settings}=s;
  const current=profiles.find(p=>p.id===active);
  const tab={...settings,active,unit:current?.unit??-1,topic:current?.topic||''};
  if(msg.type==='study-open'){
    const created=await chrome.tabs.create({url:'about:blank',active:false});
    await session.set({[key(created.id)]:tab});
    await chrome.tabs.update(created.id,{url:'https://www.youtube.com/',active:true});
    return true;
  }
  if(msg.type!=='study-save')throw Error('Invalid action');
  if(msg.edit||msg.remove){
    const {study={}}=await chrome.storage.local.get('study');
    const list=study.profiles||[];
    if(msg.edit){
      const pos=list.findIndex(p=>p.id===active);
      const saved={...current,unit:-1,topic:''};
      if(pos<0)list.push(saved);else list[pos]=saved;
    }
    await chrome.storage.local.set({study:{...study,profiles:list.filter(p=>p.id!==msg.remove),mode:'off',until:0}});
  }
  const {studyDefault:prior}=await chrome.storage.local.get('studyDefault');
  if(msg.makeDefault){
    // Persist the subject, not a running countdown.
    await chrome.storage.local.set({studyDefault:{...tab,mode:tab.mode==='focus'?'learn':tab.mode,until:0}});
  }else if((msg.clearDefault&&prior?.active===msg.previous)||(msg.remove&&prior?.active===msg.remove)){
    await chrome.storage.local.remove('studyDefault');
  }
  if(msg.remove)await session.remove(key(id));
  else await session.set({[key(id)]:tab});
  const ids=[id];
  if(msg.edit||msg.remove){
    for(const [k,value] of Object.entries(await session.get(null))){
      if(!k.startsWith('studyTab:')||value.active!==(msg.remove||active))continue;
      const other=Number(k.slice(9));
      if(other!==id)ids.push(other);
      if(msg.remove)await session.remove(k);
    }
  }
  await Promise.all(ids.map(notify));
  return true;
}
let chain=Promise.resolve();
chrome.runtime.onMessage.addListener((msg,sender,reply)=>{
  if(!['study-read','study-save','study-open'].includes(msg.type))return;
  chain=chain.then(()=>handle(msg,sender)).then(reply,()=>reply(null));
  return true;
});
chrome.tabs.onRemoved.addListener(id=>session.remove(key(id)));
// A linked tab starts with a copy. After creation each tab can change independently.
chrome.tabs.onCreated.addListener(tab=>{
  if(!Number.isInteger(tab.openerTabId))return;
  chain=chain.then(async()=>{
    const source=key(tab.openerTabId),dest=key(tab.id);
    const data=await session.get([source,dest]);
    if(data[source]&&!data[dest])await session.set({[dest]:{...data[source],linked:true}});
  }).catch(()=>{});
});

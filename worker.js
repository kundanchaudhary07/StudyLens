// Persistent profiles are shared. Each tab has a separate session selection.
importScripts('rules.js');
const session=chrome.storage.session;
const key=id=>'studyTab:'+id;
let storageAccessReady;
const isRecord=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const text=(value,max)=>typeof value==='string'?value.slice(0,max):'';
function cleanProfile(value){
  if(!isRecord(value)||typeof value.id!=='string'||!value.id)return null;
  return {
    id:text(value.id,128),
    name:text(value.name,70),
    raw:text(value.raw,24000),
    units:Array.isArray(value.units)?value.units.map(unit=>isRecord(unit)?{
      label:text(unit.label,100),
      name:text(unit.name,240),
      topics:Array.isArray(unit.topics)?unit.topics.filter(topic=>typeof topic==='string').map(topic=>text(topic,240)):[]
    }:null).filter(Boolean):[]
  };
}
function cleanSettings(value){
  const settings=isRecord(value)?value:{};
  return {
    mode:['off','learn','focus'].includes(settings.mode)?settings.mode:'off',
    until:Number.isFinite(settings.until)?settings.until:0,
    minutes:Number.isFinite(settings.minutes)?Math.max(1,Math.min(240,Math.floor(settings.minutes))):initial.minutes,
    fill:settings.fill===true,
    strict:settings.strict!==false,
    comments:settings.comments!==false,
    exclude:text(settings.exclude,500),
    language:text(settings.language,35)
  };
}
async function restrictStorageAccess(){
  if(!storageAccessReady)storageAccessReady=Promise.all([
    chrome.storage.local.setAccessLevel({accessLevel:'TRUSTED_CONTEXTS'}),
    session.setAccessLevel({accessLevel:'TRUSTED_CONTEXTS'})
  ]).catch(error=>{storageAccessReady=undefined;throw error});
  await storageAccessReady;
}
async function openTabIds(current){
  const keys=Object.keys(await session.get(null));
  return [...new Set([current,...keys.filter(k=>/^studyTab:\d+$/.test(k)).map(k=>Number(k.slice(9)))])];
}
async function resetData(id,clearAll){
  const ids=await openTabIds(id);
  if(clearAll)await chrome.storage.local.clear();
  else{
    const {study:storedStudy={}}=await chrome.storage.local.get('study');
    const study=isRecord(storedStudy)?storedStudy:{};
    await chrome.storage.local.set({study:{profiles:Array.isArray(study.profiles)?study.profiles:[]}});
    await chrome.storage.local.remove(['studyDefault','studyPreferences']);
  }
  await session.clear();
  await Promise.all(ids.map(notify));
  return true;
}
async function state(id,url=""){
  await restrictStorageAccess();
  const {study:storedStudy={},studyDefault:storedDefault,studyPreferences:storedPreferences={}}=await chrome.storage.local.get(['study','studyDefault','studyPreferences']);
  const study=isRecord(storedStudy)?storedStudy:{};
  let studyDefault=isRecord(storedDefault)?storedDefault:null;
  const studyPreferences=isRecord(storedPreferences)?storedPreferences:{};
  const profiles=(Array.isArray(study.profiles)?study.profiles:[]).map(cleanProfile).filter(Boolean)
    .map(p=>({...p,topic:'',unit:-1}));
  const savedSettings=cleanSettings(study);
  let tab=(await session.get(key(id)))[key(id)];
  if(!isRecord(tab))tab=undefined;
  if(!isRecord(studyDefault)||!profiles.some(p=>p.id===studyDefault.active))studyDefault=null;
  else studyDefault={...cleanSettings(studyDefault),active:text(studyDefault.active,128),unit:Number.isInteger(studyDefault.unit)?studyDefault.unit:-1,topic:text(studyDefault.topic,240)};
  if(tab?.linked){
    delete tab.linked;
    if(studyDefault&&!/^https:\/\/www\.youtube\.com\/(watch|shorts|live)([?\/]|$)/.test(url))tab={...studyDefault};
    await session.set({[key(id)]:tab});
  }
  if(!tab&&!profiles.length){
    return {...initial,...savedSettings,profiles,active:'',mode:'off',until:0,isDefault:false,hasDefault:!!studyDefault,onlineDiscovery:studyPreferences.onlineDiscovery===true};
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
  const result={...initial,...savedSettings,profiles,active:selection?.id||profiles[0]?.id||'',mode:'off',until:0};
  result.isDefault=!!studyDefault&&studyDefault.active===tab.active&&studyDefault.topic===tab.topic&&studyDefault.unit===tab.unit;
  result.hasDefault=!!studyDefault;
  result.onlineDiscovery=studyPreferences.onlineDiscovery===true;
  if(!selection)return result;
  const options=cleanSettings(tab);
  Object.assign(result,options);
  selection.unit=Number.isInteger(tab.unit)&&tab.unit>=0&&tab.unit<selection.units.length?tab.unit:-1;
  selection.topic=text(tab.topic,240);
  if(!scope(selection).length)selection.topic='';
  return result;
}
async function notify(id){
  const study=await state(id);
  try{await chrome.tabs.sendMessage(id,{type:'study-update',study})}catch{}
}
async function handle(msg,sender){
  await restrictStorageAccess();
  const id=sender?.tab?.id??msg?.tab;
  if(!Number.isInteger(id))throw Error('Missing tab');
  if(msg?.type==='study-read'){
    if(!sender.tab&&sender.url!==chrome.runtime.getURL('popup.html'))throw Error('Invalid source');
    return state(id,sender.url);
  }
  if(sender.tab||sender.url!==chrome.runtime.getURL('popup.html'))throw Error('Invalid source');
  if(msg.type==='study-clear-all')return resetData(id,true);
  if(msg.type==='study-reset-settings')return resetData(id,false);
  if(msg.type==='study-online-setting'){
    await chrome.storage.local.set({studyPreferences:{onlineDiscovery:msg.enabled===true}});
    await Promise.all((await openTabIds(id)).map(notify));
    return true;
  }
  const s=msg.study;
  if(!isRecord(s)||!Array.isArray(s.profiles))throw Error('Invalid study data');
  const profiles=s.profiles.map(cleanProfile).filter(Boolean);
  const active=text(s.active,128);
  const settings=cleanSettings(s);
  const current=profiles.find(p=>p.id===active);
  const source=s.profiles.find(p=>p?.id===active);
  const tab={...settings,active,unit:current&&Number.isInteger(source?.unit)?source.unit:-1,topic:text(source?.topic,240)};
  if(msg.type==='study-open'){
    const created=await chrome.tabs.create({url:'about:blank',active:false});
    await session.set({[key(created.id)]:tab});
    await chrome.tabs.update(created.id,{url:'https://www.youtube.com/',active:true});
    return true;
  }
  if(msg.type!=='study-save')throw Error('Invalid action');
  if(msg.edit||msg.remove){
    const {study:storedStudy={}}=await chrome.storage.local.get('study');
    const study=isRecord(storedStudy)?storedStudy:{};
    const list=(Array.isArray(study.profiles)?study.profiles:[]).map(cleanProfile).filter(Boolean);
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
  if(!['study-read','study-save','study-open','study-online-setting','study-clear-all','study-reset-settings'].includes(msg?.type))return;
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
chrome.runtime.onConnect.addListener((port,sender)=>{
  if(port.name!=='studylens-lifecycle')return;
  if(!sender.tab||!sender.url?.startsWith('https://www.youtube.com/')){
    port.disconnect();
    return;
  }
  port.onMessage.addListener(()=>{});
});

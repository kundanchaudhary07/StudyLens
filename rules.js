const initial = {profiles:[], active:'', mode:'off', until:0, minutes:45, fill:false, strict:true, comments:true, exclude:'', language:'', onlineDiscovery:false};
function modeOf(s){return s.mode==='focus' && s.until<=Date.now() ? 'off':s.mode}
function clean(x){return x.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}+#]+/gu,' ').trim()}
function split(x){return [...new Set(x.split(/[,;•|\n]+/).map(t=>t.trim().replace(/^[-–—*]\s*/,'')).filter(clean))]}
function parse(raw){
  const units=[];
  let unit;
  for(const line of raw.replace(/\s+(?=(?:unit|module|chapter)\s*[-.:]?\s*(?:\d+|[ivxl]+)\b)/gi,'\n').split(/\r?\n/)){
    const row=line.trim();
    if(!row) continue;
    const head=row.match(/^((?:unit|chapter|module)\s*[-.:]?\s*(?:\d+|[ivxl]+))\b[\s.:–—-]*(.*)$/i);
    if(head||!unit){
      unit={label:head?.[1]||'Topics',name:'',topics:[]}; units.push(unit);
    }
    let rest=head?head[2]:row;
    if(!unit.name&&!unit.topics.length&&rest){
      const first=rest.split(/[:;,•|]/)[0].trim();
      if((head&&!/[;,•|]/.test(rest.split(':')[0]))||rest.includes(':')){
        unit.name=first;
        rest=rest.slice(rest.indexOf(first)+first.length).replace(/^\s*:/,'');
      }
    }
    unit.topics=[...new Set([...unit.topics,...split(rest)])];
  }
  return units.filter(u=>u.topics.length||clean(u.name));
}
const aliases=[
 ['kubernetes','k8s'],['aws','amazon web services'],['dsa','data structures and algorithms'],
 ['dbms','database management systems'],['ci cd','cicd'],
 ['oop','oops','object oriented programming'],['ml','machine learning'],['ai','artificial intelligence'],
 ['js','javascript'],['os','operating systems','operating system'],['sre','site reliability engineering'],
 ['pods','pod'],['services','service'],['deployments','deployment'],['containers','container','containerization']
];
const ambiguous=new Set('services service pods pod deployments deployment ingress helm networking introduction basics fundamentals threads memory scheduling security pricing storage architecture arrays trees graphs stacks queues c go r'.split(' '));
function contains(text,phrase){return phrase&&(' '+text+' ').includes(' '+phrase+' ')}
function match(text,phrase){
  if(contains(text,phrase)) return true;
  const group=aliases.find(a=>a.includes(phrase));
  return !!group?.some(t=>contains(text,t));
}
function scope(p){
  return (p.units||[]).flatMap((u,i)=>{
    if(p.unit!==-1&&i!==p.unit)return [];
    if(p.topic&&![u.name,...u.topics].some(t=>clean(t)===clean(p.topic)))return [];
    const list=p.topic?[p.topic]:[...u.topics,u.name];
    return [...new Set(list.filter(Boolean))].map(t=>({topic:t,context:u.name||''}));
  });
}
function safeSearchPart(value){
  return String(value||'')
    .normalize('NFKC')
    .replace(/https?:\/\/\S+|www\.\S+/giu,' ')
    .replace(/\b[\p{L}\p{N}._%+-]+@[\p{L}\p{N}.-]+\.[\p{L}]{2,}\b/gu,' ')
    .replace(/(?:\+?\d[\d ().-]{6,}\d)/gu,' ')
    .replace(/\b\d{8,}\b/gu,' ')
    .replace(/[^\p{L}\p{M}\p{N}+#. -]/gu,' ')
    .replace(/\s+/g,' ')
    .trim()
    .slice(0,80);
}
function query(item,language){
  const topic=safeSearchPart(item.topic),context=safeSearchPart(item.context);
  const prefix=ambiguous.has(clean(topic))&&context&&!contains(clean(context),clean(topic))?context+' ':'';
  const languagePart=safeSearchPart(language);
  return [prefix+topic,'tutorial',languagePart].filter(Boolean).join(' ');
}
function classifier(p,s){
  const list=scope(p).map(x=>({...x,key:clean(x.topic),ctx:clean(x.context)}));
  const blocked=split(s.exclude).map(clean);
  const noise=['comedy','prank','memes','meme','movie trailer','official trailer','official music video','stand up comedy','shorts','roast','funny moments','full movie','salary','salaries','day in the life','reaction','vlog','motivation','giveaway'];
  return title=>{
    const t=clean(title);
    if(!t||blocked.some(x=>contains(t,x))||s.strict&&noise.some(x=>contains(t,x)))return null;
    let best=null;
    const lesson=/\b(tutorial|explained|lecture|course|lab|class|demo|guide|beginner|beginners|revision|example|examples|practical|introduction|lesson|exam|notes)\b/.test(t);
    for(const x of list){
      const context=match(t,x.ctx);
      const exact=contains(t,x.key);
      const words=x.key.split(' ').filter(w=>!['and','of','the','to','in','for','introduction','overview','basics','fundamentals','basic'].includes(w));
      const related=(words.length>1||(words.length===1&&words[0]!==x.key&&!ambiguous.has(words[0])&&lesson))&&words.every(w=>match(t,w));
      if(!match(t,x.key)&&!related)continue;
      if(s.strict&&ambiguous.has(x.key)&&!context&&!lesson)continue;
      const score=(exact?4:2)+(lesson?4:0)+(context?2:0)+(x.key!==x.ctx?2:0)+(s.language&&contains(t,clean(s.language))?1:0);
      if(!best||score>best.score)best={score,topic:x.topic};
    }
    return best;
  };
}

// Only read public video metadata. Never execute remote scripts.
function lessonsFromPage(page,rank){
  const match=page.match(/var ytInitialData\s*=\s*(\{[^\n]*?\})\s*;\s*<\/script>/);
  if(!match)throw Error('Search layout unavailable');
  const data=JSON.parse(match[1]);
  const sections=data.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer?.contents||[];
  const text=x=>x?.simpleText||x?.runs?.map(r=>r.text).join('')||'';
  const results=new Map();
  for(const section of sections)for(const item of section.itemSectionRenderer?.contents||[]){
    const v=item.videoRenderer;
    if(!v||!/^[-_a-zA-Z0-9]{11}$/.test(v.videoId)||v.navigationEndpoint?.commandMetadata?.webCommandMetadata?.url?.startsWith('/shorts/'))continue;
    const title=text(v.title), hit=rank(title);
    if(hit)results.set(v.videoId,{id:v.videoId,title,channel:text(v.ownerText),duration:text(v.lengthText),score:hit.score});
  }
  return [...results.values()].sort((a,b)=>b.score-a.score);
}

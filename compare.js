// Build an immediate greedy route, then search smaller covers within a work limit.
function shoppingRoute(queries,shops){
 const todo=new Set(shops.flatMap(s=>s.matched));
 const missing=queries.filter(q=>!todo.has(q));
 let best=[],budget=150000;
 const left=new Set(todo);
 while(left.size){
  let pick,top=0;
  for(const shop of shops){
   const score=shop.matched.filter(q=>left.has(q)).length;
   if(score>top){top=score;pick=shop}
  }
  best.push(pick);pick.matched.forEach(q=>left.delete(q));
 }
 const seen=new Map();
 function visit(rest,path){
  if(!rest.length){best=path;return}
  if(path.length+1>=best.length)return;
  const key=JSON.stringify(rest);
  if(seen.get(key)<=path.length)return;
  seen.set(key,path.length);
  for(const shop of shops){
   if(--budget<0)return;
   if(!shop.matched.includes(rest[0]))continue;
   visit(rest.filter(q=>!shop.matched.includes(q)),[...path,shop]);
   if(path.length+1>=best.length)return;
  }
 }
 if(todo.size<=64)visit([...todo],[]);
 return {best,missing,optimal:budget>=0&&(todo.size<=64||best.length<=1)};
}
// All matching happens locally. The fragment lets players share a list without a login.
(()=>{
 if(route)return;
 const panel=$('compare'),field=$('basket'),results=$('comparison');
 const api='https://blossommarket.mihaicpm75.workers.dev/public/';
 const words=()=>[...new Set(field.value.split(',').map(s=>normalize(s.trim()).replace(/^blossom:/,'')).filter(Boolean))];
 let busy=false,revision=0;
 function show(realm,warps,queries){
  const box=node('article'),title=node('h3',realm);
  box.append(title);
  if(!warps){
   box.append(node('p','Unavailable • Try refreshing.'));
   return box;
  }
  const trades=warps.flatMap(w=>Object.entries(w.items));
  const owned=new Map();
  for(const w of warps)if(w.addedBy&&w.contributorVerified)owned.set(w.addedBy,(owned.get(w.addedBy)||0)+1);
  box.append(node('small',warps.length+' warps · '+new Set(trades.map(([id])=>id)).size+' items'),
   node('small',trades.filter(([,o])=>o.sell&&o.stock).length+' in stock · '+trades.filter(([,o])=>o.buy).length+' buying'));
  if(!queries.length){
   const ranked=[...owned].sort((a,b)=>b[1]-a[1]);
   if(ranked.length){
    box.append(node('h4','Verified contributors'));
    for(const [name,count] of ranked.slice(0,5)){
     const a=node('a',name+' · '+count);
     a.href='/?realm='+realm.toLowerCase()+'&contributor='+encodeURIComponent(name);
     box.append(a);
    }
   }
   return box;
  }
  const shops=warps.map(w=>{
   const offers=Object.entries(w.items);
   const matched=queries.filter(q=>offers.some(([id,o])=>normalize(id).replace(/^blossom:/,'')===q&&
    ($('basketSide').value==='buy'?o.buy&&!o.full:o.sell&&o.stock)));
   return {name:w.name,matched};
  }).filter(w=>w.matched.length).sort((a,b)=>b.matched.length-a.matched.length);
  const plan=shoppingRoute(queries,shops);
  const titleText=plan.optimal?'Fewest stops':'Suggested route';
  const progress=node('strong');
  box.append(node('h4',titleText+' · '+plan.best.length),progress);
  const pending=new Set(queries);
  const update=()=>progress.textContent=(queries.length-pending.size)+' / '+queries.length+' checked off';
  update();
  const assigned=new Set();
  for(const shop of plan.best){
   const a=node('a',shop.name);
   a.href='/'+realm.toLowerCase()+'/'+encodeURIComponent(shop.name);
   box.append(a);
   for(const q of shop.matched){
    if(assigned.has(q))continue;
    assigned.add(q);
    const label=node('label'),check=node('input');check.type='checkbox';
    check.onchange=()=>{if(check.checked)pending.delete(q);else pending.add(q);update()};
    label.append(check,' '+q);box.append(label);
   }
  }
  if(plan.missing.length)box.append(node('p','Unavailable · '+plan.missing.join(', ')));
  box.append(node('h4',shops.length+' matching warps'));
  for(const shop of shops){
   const a=node('a',shop.name+' · '+shop.matched.length+'/'+queries.length);
   a.href='/'+realm.toLowerCase()+'/'+encodeURIComponent(shop.name);
   const copy=node('button','Copy /pw '+shop.name);
   copy.onclick=async()=>{
    const cmd='/pw '+shop.name;
    try{await navigator.clipboard.writeText(cmd);copy.textContent='Copied'}catch{window.prompt('Copy warp command',cmd)}
   };
   box.append(a,node('small',shop.matched.join(', ')),copy);
  }
  return box;
 }
 async function compare(){
  if(busy)return;
  busy=true;
  const queries=words(),request=revision;
  results.textContent='Loading all four realms…';
  $('runCompare').disabled=true;
  try{
   const data=await Promise.allSettled(realms.map(async button=>{
    const response=await fetch(api+button.textContent.toLowerCase(),{signal:AbortSignal.timeout(12000),cache:'reload'});
    if(!response.ok)throw Error();
    return (await response.json()).warps;
   }));
   if(request!==revision)return;
   results.replaceChildren(...data.map((d,i)=>show(realms[i].textContent,d.value,queries)));
  }finally{busy=false;$('runCompare').disabled=false}
 }
 $('runCompare').onclick=compare;
 $('shareBasket').onclick=async()=>{
  const url=new URL('/',location.origin);
  url.hash=new URLSearchParams({items:field.value,side:$('basketSide').value});
  try{await navigator.clipboard.writeText(url.href);$('shareBasket').textContent='Link copied'}catch{window.prompt('Share this list',url.href)}
 };
 field.oninput=$('basketSide').onchange=()=>{revision++;$('shareBasket').textContent='Copy list link';results.replaceChildren()};
 const hash=new URLSearchParams(location.hash.slice(1));
 if(hash.has('items')){
  panel.open=true;
  field.value=hash.get('items').slice(0,500);
  $('basketSide').value=hash.get('side')==='buy'?'buy':'sell';
  compare();
 }
})();

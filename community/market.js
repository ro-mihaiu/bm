const params=new URLSearchParams(location.search);
const player=params.get('player'),item=params.get('item');
const heading=document.querySelector('#heading'), panels=document.querySelector('#panels'), search=document.querySelector('input');
const pretty=id=>id.replace(/^blossom:/,'').replaceAll('_',' ');
function node(tag,text){const el=document.createElement(tag);el.textContent=text;return el}
function link(text,url){const a=node('a',text);a.href=url;return a}
function section(title,caption,rows){
 const box=node('section','');
 box.append(node('h2',title),node('p',caption));
 if(!rows.length)box.append(node('small','No matching listings.'));
 for(const row of rows){const line=node('div','');line.append(...row);box.append(line)}
 panels.append(box)
}
function warp(w){return link(w.name,'/'+w.realm+'/'+encodeURIComponent(w.name))}
function profile(name){return link(name,'?player='+encodeURIComponent(name))}
function product(id){return link(pretty(id),'?item='+encodeURIComponent(id))}
async function load(realm){
 try{
  const res=await fetch('https://blossommarket.mihaicpm75.workers.dev/public/'+realm,{signal:AbortSignal.timeout(9000)});
  if(!res.ok)throw Error();
  return (await res.json()).warps.map(w=>({...w,realm}))
 }catch{return null}
}
const realms=['cherry','spirit','lotus','tulip'];
async function refresh(){
 const data=await Promise.all(realms.map(load));
 const previousMonth=document.querySelector('#month').value;
 const all=data.flatMap(rows=>rows||[]);
 document.querySelector('#status').textContent=realms.map((name,i)=>name+' · '+(data[i]?data[i].length+' warps':'unavailable')).join('   /   ');
 if(item||player){
  heading.textContent=item?pretty(item):player;
  heading.after(link('← Community','/community/'));
  document.title=heading.textContent+' · BlossomMarket'
 }
 const calendar=document.querySelector('#events'),month=document.querySelector('#month'),dates=document.querySelector('#dates');
 const key=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');
 const upcoming=all.filter(w=>w.eventAt*1000>=Date.now()).sort((a,b)=>a.eventAt-b.eventAt);
 month.value=previousMonth||key(upcoming.length?new Date(upcoming[0].eventAt*1000):new Date());
 calendar.hidden=!!(item||player);
 function drawCalendar(){
  dates.replaceChildren();
  const events=upcoming.filter(w=>w.eventAt*1000>=Date.now()&&(!month.value||key(new Date(w.eventAt*1000))===month.value)&&[w.name,w.realm].some(x=>x.toLowerCase().includes(search.value.toLowerCase())));
  if(!events.length)dates.append(node('p','No upcoming events in the loaded listings this month.'));
  for(const event of events){
   const line=node('div',''),time=new Date(event.eventAt*1000),label=node('time',time.toLocaleString());
   label.dateTime=time.toISOString();line.append(label,warp(event),event.realm);dates.append(line)
  }
 }
 month.onchange=drawCalendar;
 search.hidden=false;
 function render(){
  panels.replaceChildren();drawCalendar();
  const q=search.value.trim().toLowerCase();
  const found=x=>pretty(x||'').toLowerCase().includes(q);
  const rows=all.filter(w=>[w.name,w.owner,w.addedBy,...Object.keys(w.items)].some(found));
  if(item){
   for(const realm of realms){
    const shops=rows.filter(w=>w.realm===realm&&Object.hasOwn(w.items,item));
    section(realm,data[realms.indexOf(realm)]?'Reported availability':'Directory unavailable',shops.map(w=>{
     const o=w.items[item];
     return [warp(w),' · '+[o.sell?(o.stock?'Sells · '+(o.quantity??'In stock'):'Out of stock'):'',o.buy?(o.full?'Buy chest full':'Buys'):''].filter(Boolean).join(' / ')]
    }))
   }
   return
  }
  if(player){
   const added=rows.filter(w=>w.addedBy===player);
   const verified=all.filter(w=>w.addedBy===player&&w.contributorVerified);
   const badges=verified.length?['✓ Verified contributor']:[];
   if(verified.length>=5)badges.push('Five listings');
   if(new Set(verified.map(w=>w.realm)).size===4)badges.push('All four realms');
   if(badges.length)section('Contributor badges','Based on loaded verified listings',badges.map(text=>[node('strong',text)]));
   section('Contributions',added.length+' listings · Unverified names may be shared.',added.map(w=>[warp(w),' · '+w.realm+(w.contributorVerified?' ✓ verified contributor':'')]));
   section('Owned warps','Includes co-owners',rows.filter(w=>[w.owner,...(w.coOwners||'').split(',')].includes(player)).map(w=>[warp(w),' · '+w.realm]));
   return
  }
  const products=new Map(), people=new Map();
  for(const w of all){
   if(w.addedBy&&found(w.addedBy))people.set(w.addedBy,(people.get(w.addedBy)||0)+1);
   for(const id of Object.keys(w.items))if(found(id)){
    const n=products.get(id)||0;
    products.set(id,n+Number(w.updated>Date.now()/1000-604800))
   }
  }
  const ranked=m=>[...m].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]));
  section('Recent activity','Latest listing updates',rows.sort((a,b)=>b.updated-a.updated).slice(0,10).map(w=>[warp(w),' · '+w.realm+' · '+(w.updated?new Date(w.updated*1000).toLocaleDateString():'Unknown date')]));
  section('Popular warps','Ranked by number of ratings',rows.filter(w=>w.votes).sort((a,b)=>b.votes-a.votes).slice(0,10).map(w=>[warp(w),' · '+w.realm+' · '+w.votes+' ratings']));
  section('Trending items','Shops updated in the last seven days that list each item. Filter above to find any item.',ranked(products).slice(0,30).map(([id,n])=>[product(id),' · '+n]));
  section('Contributors','Public names and listing counts',ranked(people).slice(0,30).map(([name,n])=>[profile(name),' · '+n]))
 }
 search.oninput=render;render()
}
const initial=refresh();
if(!player&&!item&&typeof setInterval==="function"){
 let busy=false;
 setInterval(async()=>{
  if(document.hidden||busy)return;
  busy=true;
  try{await refresh()}finally{busy=false}
 },300000);
}
initial
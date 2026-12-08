import { lazy, Suspense, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import {createRoot} from 'react-dom/client';
import {initial, resolve, routes, shopNames, traps, tricks, trophies, type Board, type Move, type Replay, type Route, type Trap, type Trick} from './game';
import './style.css';
const Stage=lazy(()=>import('./stage'));
type Seat={name:string|null;shop:string;ready:boolean;wins:number};
type State={id:string;me:number;seats:Seat[];board:null|Pick<Board,'seq'|'week'|'day'|'holder'|'due'|'history'>&{trophy:string;move?:Move;intel?:Board['intel'][number]};links?:string[]};
const roomId=new URLSearchParams(location.search).get('club')??'';
const incoming=new URLSearchParams(location.hash.slice(1)).get('invite')??'';
const localNames=['You','Nell','Otto'];
const stash=(id:string,key:string)=>{try{localStorage.setItem('bt-seat:'+id,key);localStorage.setItem('bt-last',id);}catch{}};
const read=(key:string)=>{try{return localStorage.getItem(key)??'';}catch{return '';}};
const fmt=(n:number)=>new Intl.DateTimeFormat(undefined,{weekday:'short',hour:'numeric',minute:'2-digit'}).format(n);
function App(){
 const [invite,setInvite]=useState(incoming);
 const [id,setId]=useState(roomId||(!incoming?read('bt-last'):'')),[session,setSession]=useState(()=>read('bt-seat:'+(roomId||read('bt-last'))));
 const [state,setState]=useState<State|null>(null),[demo,setDemo]=useState<Board|null>(null),[error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false);
 const [name,setName]=useState(''),[replay,setReplay]=useState<Replay|null>(null),[playing,setPlaying]=useState(0),[showLinks,setShowLinks]=useState(false);
 const path=(s:string)=>'/api/club/'+id+'/'+s;
 async function api<T,>(url:string,data?:unknown,token=session):Promise<T>{
  const r=await fetch(url,{method:data===undefined?'GET':'POST',headers:{...(token?{Authorization:'Bearer '+token}:{}),...(data!==undefined?{'Content-Type':'application/json'}:{})},body:data===undefined?undefined:JSON.stringify(data),cache:'no-store'});
  const x=await r.json() as T & {error?:string};if(!r.ok)throw new Error(x.error??'Something went wrong.');return x;
 }
 useEffect(()=>{
  if(!session||!id||demo)return;
  let active=true;
  const refresh=()=>{if(document.visibilityState!=='hidden')void api<State>(path('state')).then(x=>{if(active)setState(x);}).catch(e=>{if(active&&!state)setError(e.message);});};
  refresh();const t=setInterval(refresh,15000);document.addEventListener('visibilitychange',refresh);
  return ()=>{active=false;clearInterval(t);document.removeEventListener('visibilitychange',refresh);};
 },[id,session,!!demo,!!state]);
 async function entry(e:FormEvent){
  e.preventDefault();setBusy(true);setError('');
  try{
   const joining=Boolean(roomId&&invite&&!state);
   const x=await api<{session:string;state:State}>(joining?'/api/club/'+roomId+'/join':'/api/clubs',joining?{name,invite}:{name},'');
   stash(x.state.id,x.session);history.replaceState({},'', '/?club='+x.state.id);setInvite('');setId(x.state.id);setSession(x.session);setState(x.state);
  }catch(e){setError(e instanceof Error?e.message:'Unable to open this shop.');}finally{setBusy(false);}
 }
 const current:State|null=demo?{id:'practice',me:0,seats:localNames.map((name,i)=>({name,shop:shopNames[i],wins:demo.wins[i],ready:false})),board:{...demo,trophy:trophies[(demo.week-1)%4],move:undefined,intel:demo.intel[0]}}:state;
 const b=current?.board;
 function openReplay(r:Replay){setReplay(r);setPlaying(x=>x+1);}
 async function submit(move:Move){
  if(!b)return;setError('');setBusy(true);
  try{
   if(demo){
    const moves:Board['moves']={0:move};
    for(const i of [1,2]) moves[i]=demo.holder===i?{kind:'defend',placements:[{route:'Front door',trap:'Guard dog'},{route:'Skylight',trap:'Bell wire'}]}:i===1?{kind:'raid',route:'Front door',trick:'Dog biscuit'}:{kind:'raid',route:'Skylight',trick:'Disguise'};
    const next=resolve({...demo,moves},localNames,Date.now());setDemo(next);openReplay(next.history[0]);
   } else setState(await api<State>(path('move'),{round:b.seq,move}));
  }catch(e){setError(e instanceof Error?e.message:'Could not lock the move.');}finally{setBusy(false);}
 }
 function leave(){setInvite('');setDemo(null);setState(null);setId('');setSession('');setReplay(null);setError('');setName('');history.replaceState({},'','/');try{localStorage.removeItem('bt-last');}catch{}}
 async function copy(link:string,n:number){try{await navigator.clipboard.writeText(link);setNotice('Friend '+n+' link copied.');}catch{setShowLinks(true);setNotice('Select and copy the link below.');}}
 const joining=!!roomId&&!!invite&&!current;
 return <main>
  <header><a href="/" className="wordmark" onClick={e=>{e.preventDefault();leave();}}><span aria-hidden="true">✦</span> BORROWED TROUBLE</a><span className="stamp">{demo?'PRACTICE':current?'PRIVATE CLUB':'THE NIGHT SHIFT'}</span></header>
  {!current ? <>
   <section className="marquee"><div className="marquee-copy"><span className="eyebrow">01 / THE GOLDEN GOOSE</span><h1>Good neighbors.<br/><em>Terrible friends.</em></h1><p>Three shops. One ridiculous trophy. One heist a day.</p></div><img src="/art/shop.webp" alt="A crooked antique shop lit for the night"/></section>
   <section className="panel entry"><div><span className="eyebrow">AFTER HOURS</span><h2>{joining?'Claim your shop':'Open a club'}</h2><p>{joining?'Pick a name to take your seat.':'Invite two friends. Whoever has the trophy after the seventh reveal wins the week.'}</p></div>
   <form onSubmit={entry}><label htmlFor="name">Shopkeeper name</label><input id="name" maxLength={24} autoComplete="nickname" required value={name} onChange={e=>setName(e.target.value)} placeholder="e.g. The Mayor"/><button className="primary" disabled={busy||!name.trim()}>{joining?'Claim seat':'Open a private club'}</button></form>
   {!joining&&<button className="subtle" onClick={()=>{setError('');setDemo(initial(Date.now()+86400000));}}>Play a practice round →</button>}</section>
  </>:<>
   <section className="club-title"><div><span className="eyebrow">{b?'WEEK '+b.week+' / NIGHT '+b.day:'INVITE ONLY'}</span><h1>{b?b.trophy:'Your club is open'}</h1></div><button className="subtle" onClick={leave}>{demo?'Exit practice':'Front page'}</button></section>
   <div className="seats" aria-label="Club members">{current.seats.map((s,i)=><article key={i} className={'seat seat-'+i} aria-label={(s.name??'Empty seat')+(b?.holder===i?', holds the trophy':'')}>
     <span className="seal" aria-hidden="true">{b?.holder===i?'♛':['Ⅰ','Ⅱ','Ⅲ'][i]}</span><div><strong>{s.name??'Open seat'}{i===current.me&&!demo?' (you)':''}</strong><small>{s.ready?'Move locked':b?s.wins+' weekly wins':s.shop}</small></div></article>)}</div>
   {!b?<section className="panel"><span className="eyebrow">TWO MORE SHOPKEEPERS</span><h2>Invite your friends</h2><p>Send each friend their own one-use link. This browser keeps your seat.</p>
    {current.links?.map((key,i)=>{const link=location.origin+'/?club='+id+'#invite='+key;return <div className="invite" key={key}><button className="primary" disabled={!!current.seats[i+1].name} onClick={()=>copy(link,i+1)}>{current.seats[i+1].name?'Seat claimed':'Copy friend '+(i+1)+' link'}</button>{showLinks&&!current.seats[i+1].name&&<input aria-label={'Friend '+(i+1)+' link'} readOnly value={link} onFocus={e=>e.target.select()}/>}</div>;})}
    <p role="status">{notice}</p></section>:<>
    <section className="scene-card">
      <div className="scene-tag">✦ {replay?'THE REPLAY':current.seats[b.holder].shop}</div>
      <Suspense fallback={<img className="shop" src="/art/shop.webp" alt="The Crooked Clock shop"/>}><Stage replay={replay} play={playing} trophy={replay?undefined:b.trophy}/></Suspense>
    </section>
    {replay&&<section className="panel replay"><div className="bar"><h2>Night {replay.day} recap</h2><button className="subtle" onClick={()=>setPlaying(x=>x+1)}>Replay ↻</button></div>
      <ol>{replay.beats.map((beat,i)=><li key={i}>{beat.line}</li>)}</ol>{replay.winner!==undefined&&<p className="win">Week winner: {current.seats[replay.winner].name}</p>}<button className="primary" onClick={()=>setReplay(null)}>Back to tonight</button>
    </section>}
    {!replay&&<section className="panel turn">
      <div className="bar"><div><span className="eyebrow">{demo?'INSTANT REVEAL':'REVEALS '+fmt(b.due)}</span><h2>{b.move?'Your move is locked':b.holder===current.me?'Protect the trophy':'Plan your move'}</h2></div>{b.history[0]&&<button className="subtle" onClick={()=>openReplay(b.history[0])}>Last replay →</button>}</div>
      {b.move?<p>Everyone’s choices stay secret until the reveal. Come back for the replay.</p>:<Turn key={b.seq} defend={b.holder===current.me} onSubmit={submit} busy={busy} intel={b.intel}/>}
    </section>}
    {b.history.length>1&&<details className="panel archive"><summary>Earlier heists</summary>{b.history.slice(1).map(r=><button key={r.id} className="subtle" onClick={()=>openReplay(r)}>Week {r.week} · Night {r.day} →</button>)}</details>}
   </>}
  </>}
  {error&&<p className="error" role="alert">{error}</p>}
  <footer><span>✦</span> A little trouble never hurt anybody.</footer>
 </main>;
}
function Turn({defend,onSubmit,busy,intel}:{defend:boolean;onSubmit:(move:Move)=>void;busy:boolean;intel?:Board['intel'][number]}){
 const [mode,setMode]=useState<'raid'|'scout'>('raid'),[route,setRoute]=useState<Route>('Front door'),[trick,setTrick]=useState<Trick>('Dog biscuit');
 const [r1,R1]=useState<Route>('Front door'),[r2,R2]=useState<Route>('Skylight'),[t1,T1]=useState<Trap>('Guard dog'),[t2,T2]=useState<Trap>('Bell wire');
 const invalid=defend&&(r1===r2||t1===t2);
 const choice=<T extends string,>(label:string,values:readonly T[],value:T,set:(v:T)=>void):ReactNode=><label>{label}<select value={value} onChange={e=>set(e.target.value as T)}>{values.map(v=><option key={v}>{v}</option>)}</select></label>;
 return <form onSubmit={e=>{e.preventDefault();if(!invalid)onSubmit(defend?{kind:'defend',placements:[{route:r1,trap:t1},{route:r2,trap:t2}]}:mode==='raid'?{kind:'raid',route,trick}:{kind:'scout',route});}}>
  {defend?<><p>Set two different traps on two routes. One way in stays open.</p><div className="choices">{choice('First route',routes,r1,R1)}{choice('First trap',traps,t1,T1)}{choice('Second route',routes,r2,R2)}{choice('Second trap',traps,t2,T2)}</div></>:<>
   <div className="tabs" aria-label="Move type"><button type="button" aria-pressed={mode==='raid'} onClick={()=>setMode('raid')}>Raid</button><button type="button" aria-pressed={mode==='scout'} onClick={()=>setMode('scout')}>Scout</button></div>
   <p>{mode==='raid'?'Pick a way in and one trick to get past a trap.':'Skip the raid to see what guarded this route tonight.'}</p>
   {intel&&<p className="intel">Last night: {intel.route} had {intel.trap??'no trap'}. It could change tonight.</p>}
   <div className="choices">{choice('Route',routes,route,setRoute)}{mode==='raid'&&choice('Trick',tricks,trick,setTrick)}</div>
  </>}
  {invalid&&<p className="intel">Choose two different routes and traps.</p>}
  <button className="primary" disabled={invalid||busy}>Lock {defend?'defenses':mode}</button>
 </form>;
}
createRoot(document.getElementById('root')!).render(<App/>);

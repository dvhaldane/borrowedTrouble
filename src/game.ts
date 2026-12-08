export const DAY = 86_400_000;
export const routes = ['Front door', 'Skylight', 'Delivery hatch'] as const;
export const tricks = ['Dog biscuit', 'Magnet', 'Fake delivery', 'Disguise'] as const;
export const traps = ['Guard dog', 'Bell wire', 'Decoy'] as const;
export const counters = { 'Guard dog':'Dog biscuit', 'Bell wire':'Magnet', Decoy:'Disguise' } as const;
export const trophies = ['The Golden Goose','The Cursed Gnome','The Velvet Toilet','The Haunted Lamp'];
export const shopNames = ['The Crooked Clock','Oddments & Sons','The Dusty Attic'];
export type Route=typeof routes[number]; export type Trick=typeof tricks[number]; export type Trap=typeof traps[number];
export type Move={kind:'raid';route:Route;trick:Trick}|{kind:'scout';route:Route}|{kind:'defend';placements:{route:Route;trap:Trap}[]};
export type Beat={actor:number;kind:'approach'|'caught'|'counter'|'decoy'|'clash'|'stolen'|'scout'|'quiet';line:string;route?:Route};
export type Replay={v:1;id:number;week:number;day:number;holder:number;newHolder:number;trophy:string;beats:Beat[];winner?:number};
export type Board={seq:number;week:number;day:number;holder:number;due:number;wins:number[];moves:Record<number,Move>;intel:Record<number,{holder:number;route:Route;trap:Trap|null}>;history:Replay[]};
export const initial=(due:number):Board=>({seq:1,week:1,day:1,holder:0,due,wins:[0,0,0],moves:{},intel:{},history:[]});
const defaultTraps:Extract<Move,{kind:'defend'}>['placements']=[{route:'Front door',trap:'Guard dog'},{route:'Skylight',trap:'Bell wire'}];
export function parseMove(value:unknown,defending:boolean):Move|null {
  if (!value || typeof value!=='object') return null;
  const m=value as Move;
  if(defending && m.kind==='defend' && Array.isArray(m.placements) && m.placements.length===2 && m.placements.every(p=>p && routes.includes(p.route) && traps.includes(p.trap)) && m.placements[0].route!==m.placements[1].route && m.placements[0].trap!==m.placements[1].trap) return {kind:'defend',placements:m.placements.map(({route,trap})=>({route,trap}))};
  if(!defending && m.kind==='scout' && routes.includes(m.route)) return {kind:'scout',route:m.route};
  if(!defending && m.kind==='raid' && routes.includes(m.route) && tricks.includes(m.trick)) return {kind:'raid',route:m.route,trick:m.trick};
  return null;
}
export function resolve(board:Board,names:string[],now:number):Board {
  const {holder,week,day,seq,moves}=board;
  const trophy=trophies[(week-1)%trophies.length];
  const defense=moves[holder];
  const layout=defense?.kind==='defend'?defense.placements:defaultTraps;
  const challengers=[(holder+1)%3,(holder+2)%3]; if(seq%2===0) challengers.reverse();
  const wins=[...board.wins], beats:Beat[]=[], intel:Board['intel']={};
  let newHolder=holder;
  for(const actor of challengers){
    const move=moves[actor]; if(!move || move.kind==='defend') continue;
    const {route}=move, trap=layout.find(p=>p.route===route)?.trap??null;
    if(move.kind==='scout'){
      intel[actor]={holder,route,trap}; beats.push({actor,route,kind:'scout',line:names[actor]+' peeked around and lived to gossip.'}); continue;
    }
    beats.push({actor,route,kind:'approach',line:names[actor]+' tried the '+route.toLowerCase()+'.'});
    if(trap && !(move.trick===counters[trap] || (move.trick==='Fake delivery' && route==='Delivery hatch' && trap==='Guard dog'))){
      beats.push({actor,route,kind:trap==='Decoy'?'decoy':'caught',line:trap==='Decoy'?names[actor]+' carried off a goose-shaped doorstop.':trap==='Guard dog'?'The dog escorted '+names[actor]+' out.':'The bell rang. '+names[actor]+' blamed the wind.'}); continue;
    }
    if(trap) beats.push({actor,route,kind:'counter',line:names[actor]+' got past the '+trap.toLowerCase()+'.'});
    if(newHolder!==holder) beats.push({actor,route,kind:'clash',line:names[actor]+' found a note: “You just missed me.”'});
    else {newHolder=actor; beats.push({actor,route,kind:'stolen',line:names[actor]+' got away with '+trophy+'!'});}
  }
  if(!beats.length) beats.push({actor:holder,kind:'quiet',line:'Not a peep. The shopkeeper finally got some sleep.'});
  const winner=day===7?newHolder:undefined;
  if(winner!==undefined) wins[winner]++;
  const replay:Replay={v:1,id:seq,week,day,holder,newHolder,trophy,beats,winner};
  return {seq:seq+1,week:week+Number(day===7),day:day===7?1:day+1,holder:day===7?week%3:newHolder,due:now+DAY,wins,moves:{},intel:day!==7 && holder===newHolder?intel:{},history:[replay,...board.history].slice(0,21)};
}
export function rollDue(board:Board,names:string[],now:number):Board {
  if(now<board.due)return board;
  // One unattended reveal preserves locked moves; don't award whole weeks for abandoned rooms.
  return resolve(board,names,now);
}

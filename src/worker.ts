import { DurableObject } from 'cloudflare:workers';
import { DAY, initial, parseMove, rollDue, shopNames, trophies, type Board } from './game';

interface Env { TRIOS:DurableObjectNamespace<Trio>; ASSETS:Fetcher }
type Seat={name:string|null;invite:string;session?:string};
type Room={seats:Seat[];board:Board|null;links?:string[]};
const hex=(size:number)=>Array.from(crypto.getRandomValues(new Uint8Array(size)),a=>a.toString(16).padStart(2,'0')).join('');
const sha=async (value:string)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))),v=>v.toString(16).padStart(2,'0')).join('');
const res=(x:unknown,status=200)=>Response.json(x,{status,headers:{'Cache-Control':'no-store','Referrer-Policy':'no-referrer'}});
const error=(message:string,status=400)=>res({error:message},status);
const clean=(x:unknown)=>typeof x==='string'?x.replace(/[\u0000-\u001f\u007f]/g,'').trim().slice(0,24):'';
const body=async (r:Request)=>{const raw=await r.text();if(raw.length>2048)throw new Error(); const parsed=JSON.parse(raw); return parsed && typeof parsed==='object'?parsed:{};};
const roomPattern=/^[a-f0-9]{24}$/; const keyPattern=/^[a-f0-9]{48}$/;
const view=(id:string,room:Room,i:number)=>{const b=room.board;return {
  id,me:i, seats:room.seats.map((s,j)=>({name:s.name,shop:shopNames[j],ready:b?Boolean(b.moves[j]):false,wins:b?.wins[j]??0})),
  board:b?{seq:b.seq,week:b.week,day:b.day,holder:b.holder,due:b.due,trophy:trophies[(b.week-1)%trophies.length],move:b.moves[i],intel:b.intel[i],history:b.history}:null,
  links:i===0&&!b?room.links:undefined
};};
export class Trio extends DurableObject<Env>{
 async fetch(request:Request):Promise<Response>{
  const url=new URL(request.url);const id=url.pathname.split('/')[3];const action=url.pathname.split('/')[4];
  let input:Record<string,unknown>={};
  if(request.method==='POST')try{input=await body(request);}catch{return error('Invalid request.');}
  return this.ctx.blockConcurrencyWhile(async()=>{
    let room=await this.ctx.storage.get<Room>('room');
    if(action==='init' && !room){
      const name=clean(input.name);if(!name)return error('Enter a shopkeeper name.');
      const session=hex(24), links=[hex(24),hex(24)];
      room={seats:[{name,invite:'',session:await sha(session)},...await Promise.all(links.map(async v=>({name:null,invite:await sha(v)})))],board:null,links};
      await this.ctx.storage.put('room',room);
      return res({session,state:view(id,room,0)},201);
    }
    if(!room)return error('This club was not found.',404);
    if(action==='join'){
      const name=clean(input.name),token=String(input.invite??'');if(!name||!keyPattern.test(token))return error('A valid invite and name are required.');
      const hashed=await sha(token),idx=room.seats.findIndex(s=>!s.name&&s.invite===hashed);
      if(idx<0)return error('This invitation has already been claimed or is invalid.',409);
      const session=hex(24);
      room.seats[idx]={name,invite:'',session:await sha(session)};
      if(room.seats.every(s=>s.name)){
        room.board=initial(Date.now()+DAY);delete room.links;
        await this.ctx.storage.setAlarm(room.board.due);
      }
      await this.ctx.storage.put('room',room);
      return res({session,state:view(id,room,idx)},201);
    }
    const token=request.headers.get('Authorization')?.replace(/^Bearer /,'')??'';
    if(!keyPattern.test(token))return error('Open your private seat on this browser.',401);
    const hash=await sha(token),i=room.seats.findIndex(s=>s.session===hash);
    if(i<0)return error('Open your private seat on this browser.',401);
    const now=Date.now();
    if(room.board && now>=room.board.due){
      room.board=rollDue(room.board,room.seats.map(s=>s.name??''),now);
      await this.ctx.storage.put('room',room);
      await this.ctx.storage.setAlarm(room.board.due);
    }
    if(action==='state')return res(view(id,room,i));
    if(action!=='move' || !room.board)return error('The club is not ready.',409);
    if(input.round!==room.board.seq)return error('That round closed. Refresh for the next round.',409);
    const move=parseMove(input.move,i===room.board.holder);
    if(!move)return error('Choose a valid move for your seat.');
    if(room.board.moves[i])return error('Your move is already locked.',409);
    room.board.moves[i]=move;
    await this.ctx.storage.put('room',room);
    if((await this.ctx.storage.getAlarm())===null) await this.ctx.storage.setAlarm(room.board.due);
    return res(view(id,room,i));
  });
 }
 async alarm(){
  const room=await this.ctx.storage.get<Room>('room');
  if(!room?.board)return;
  const now=Date.now(),previous=room.board;
  if(now<previous.due){await this.ctx.storage.setAlarm(previous.due);return;}
  room.board=rollDue(previous,room.seats.map(s=>s.name??''),now);
  await this.ctx.storage.put('room',room);
  if(Object.keys(previous.moves).length)await this.ctx.storage.setAlarm(room.board.due);
 }
}
export default {
 async fetch(request:Request,env:Env):Promise<Response>{
  const url=new URL(request.url);
  if(!url.pathname.startsWith('/api/'))return env.ASSETS.fetch(request);
  if(request.method==='POST'){
    if(request.headers.get('Origin')!==url.origin)return error('Use this game’s own page.',403);
    if(!request.headers.get('Content-Type')?.startsWith('application/json'))return error('Expected JSON.',415);
    const len=Number(request.headers.get('Content-Length')??0);if(len>2048)return error('Request too large.',413);
  }
  if(url.pathname==='/api/clubs' && request.method==='POST'){
    const id=hex(12);
    return env.TRIOS.get(env.TRIOS.idFromName(id)).fetch(new Request(new URL('/api/club/'+id+'/init',url),request));
  }
  const [,api,club,id,action,...remaining]=url.pathname.split('/');
  if(api!=='api'||club!=='club'||!roomPattern.test(id??'')||remaining.length)return error('Not found.',404);
  if(!(action==='state'&&request.method==='GET')&&!(['join','move'].includes(action)&&request.method==='POST'))return error('Not found.',404);
  return env.TRIOS.get(env.TRIOS.idFromName(id)).fetch(request);
 }
} satisfies ExportedHandler<Env>;

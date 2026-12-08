import {describe,expect,it} from 'vitest';
import {DAY,initial,parseMove,resolve,rollDue,type Board} from '../src/game';
const names=['Mara','Finn','Bea'];
const base=()=>initial(1000);
describe('rules',()=>{
 it('checks role, distinct routes and valid tricks',()=>{
  expect(parseMove({kind:'raid',route:'Skylight',trick:'Magnet'},false)).not.toBeNull();
  expect(parseMove({kind:'raid',route:'Skylight',trick:'Magnet'},true)).toBeNull();
  expect(parseMove({kind:'raid',route:'Roof',trick:'Magnet'},false)).toBeNull();
  expect(parseMove({kind:'defend',placements:[{route:'Front door',trap:'Guard dog'},{route:'Front door',trap:'Bell wire'}]},true)).toBeNull();
 });
 it('rotates priority when both raiders clear their route',()=>{
  const b=base();
  b.moves={1:{kind:'raid',route:'Front door',trick:'Dog biscuit'},2:{kind:'raid',route:'Skylight',trick:'Magnet'}};
  expect(resolve(b,names,2000).holder).toBe(1);
  const second=resolve({...b,seq:2},names,2000);
  expect(second.holder).toBe(2);
  expect(second.history[0].beats.filter(b=>b.kind==='stolen')).toHaveLength(1);
  expect(second.history[0].beats.at(-1)?.kind).toBe('clash');
  expect(second.due).toBe(2000+DAY);
 });
 it('never exposes raw moves in replays, offers private scouting on a held trophy',()=>{
  const b=base();b.moves={1:{kind:'scout',route:'Skylight'},2:{kind:'raid',route:'Front door',trick:'Disguise'}};
  const n=resolve(b,names,2000);
  expect(n.holder).toBe(0);
  expect(n.intel[1]).toEqual({holder:0,route:'Skylight',trap:'Bell wire'});
  expect(n.history[0]).not.toHaveProperty('moves');
  expect(n.history[0].beats.some(b=>b.kind==='caught')).toBe(true);
 });
 it('scores the seventh reveal, then rotates the starting holder',()=>{
  const b:Board={...base(),day:7,holder:2};b.moves={1:{kind:'raid',route:'Delivery hatch',trick:'Magnet'}};
  const n=resolve(b,names,1000);
  expect(n.wins).toEqual([0,1,0]);expect(n.week).toBe(2);expect(n.day).toBe(1);
  expect(n.history[0].winner).toBe(1);expect(n.history[0].newHolder).toBe(1);
  expect(n.intel).toEqual({});
 });
 it('resolves at deadline and never fabricates missed weeks',()=>{
  const b=base();expect(rollDue(b,names,999)).toBe(b);
  expect(rollDue(b,names,10*DAY).seq).toBe(2);
 });
});

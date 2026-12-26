import {inspectPickup,decideGear,PACK_SIZE} from '../dist/js/inventory.mjs';
import assert from 'node:assert/strict';
export function resolveLoot(g){
  while(g.pendingGear.length){
    const {old,id,next,storeFull}=inspectPickup(g);
    const equip=old===id||old<0||next.gear[id]>next.gear[old];
    const act=equip?'equip':storeFull?'pass':'store';
    assert.ok(decideGear(g,act,equip&&storeFull&&old>=0?old:-1));
    const carried=g.pack.concat(g.previewGear.worn.filter(id=>id>=0));
    assert.ok(g.pack.length<=PACK_SIZE&&new Set(carried).size===carried.length);
  }
}

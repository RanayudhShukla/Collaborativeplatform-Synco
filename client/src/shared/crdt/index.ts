import { CRDTChar, CRDTPosition, CRDTOperation } from '../types';

export function comparePositions(p1: CRDTPosition, p2: CRDTPosition): number {
  const len1 = p1.pos.length;
  const len2 = p2.pos.length;
  const maxLen = Math.max(len1, len2);
  
  for (let i = 0; i < maxLen; i++) {
    const v1 = p1.pos[i] !== undefined ? p1.pos[i] : 0;
    const v2 = p2.pos[i] !== undefined ? p2.pos[i] : 0;
    
    if (v1 !== v2) {
      return v1 - v2;
    }
  }
  
  if (p1.siteId < p2.siteId) return -1;
  if (p1.siteId > p2.siteId) return 1;
  return 0;
}

export function generatePositionBetween(
  posBefore: number[],
  posAfter: number[],
  siteId: string
): CRDTPosition {
  const newPos: number[] = [];
  let i = 0;
  
  while (true) {
    const vBefore = posBefore[i] !== undefined ? posBefore[i] : 0;
    const vAfter = posAfter[i] !== undefined ? posAfter[i] : (i === 0 ? 10000 : 100);
    
    if (vAfter - vBefore > 1) {
      newPos.push(Math.floor((vBefore + vAfter) / 2));
      break;
    } else {
      newPos.push(vBefore);
      i++;
      if (i > 50) {
        newPos.push(50);
        break;
      }
    }
  }
  
  return { pos: newPos, siteId };
}

export function findInsertIndex(crdtState: CRDTChar[], newPos: CRDTPosition): number {
  let low = 0;
  let high = crdtState.length - 1;
  
  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    const comp = comparePositions(crdtState[mid].position, newPos);
    if (comp < 0) {
      low = mid + 1;
    } else if (comp > 0) {
      high = mid - 1;
    } else {
      return mid;
    }
  }
  return low;
}

export function findCharIndex(crdtState: CRDTChar[], pos: CRDTPosition): number {
  let low = 0;
  let high = crdtState.length - 1;
  
  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    const comp = comparePositions(crdtState[mid].position, pos);
    if (comp < 0) {
      low = mid + 1;
    } else if (comp > 0) {
      high = mid - 1;
    } else {
      return mid;
    }
  }
  return -1;
}

export function crdtToText(crdtState: CRDTChar[]): string {
  return crdtState.map(c => c.char).join('');
}

export function applyOperations(crdtState: CRDTChar[], operations: CRDTOperation[]): CRDTChar[] {
  const state = [...crdtState];
  
  for (const op of operations) {
    if (op.type === 'insert') {
      const idx = findInsertIndex(state, op.position);
      // Double check if it already exists to prevent duplicate insertions from network retries
      if (idx < state.length && comparePositions(state[idx].position, op.position) === 0) {
        continue;
      }
      state.splice(idx, 0, { char: op.char, position: op.position });
    } else if (op.type === 'delete') {
      const idx = findCharIndex(state, op.position);
      if (idx !== -1) {
        state.splice(idx, 1);
      }
    }
  }
  
  return state;
}

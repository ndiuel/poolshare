/** Deterministic tiny identicon: a symmetric 5x5 blockie derived from the address. */

function hashString(value: string): number {
  let hash = 0x811c9dc5;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export interface Identicon {
  cells: boolean[];
  hue: number;
  hue2: number;
}

export function identiconFor(address: string): Identicon {
  const hash = hashString(address || 'poolshare');
  const cells: boolean[] = [];
  for (let column = 0; column < 3; column += 1) {
    for (let row = 0; row < 5; row += 1) {
      const bit = (hash >>> ((column * 5 + row) % 30)) & 1;
      cells[column * 5 + row] = bit === 1;
    }
  }
  return {
    cells,
    hue: hash % 360,
    hue2: (hash >>> 9) % 360,
  };
}

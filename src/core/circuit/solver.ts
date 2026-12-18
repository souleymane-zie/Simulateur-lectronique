/**
 * Solveur électrique DC par analyse nodale.
 *
 * Le circuit est réduit à des éléments simples :
 *  - R : résistance entre deux nœuds ;
 *  - S : source de tension (modèle de Thévenin : tension idéale + résistance série)
 *        entre un nœud et la masse ;
 *  - D : diode linéaire par morceaux (bloquée = très grande résistance,
 *        passante = tension de seuil Vf + résistance Ron).
 *
 * Grâce au modèle de Thévenin → Norton, aucune inconnue supplémentaire n'est
 * nécessaire : on résout G·V = I avec une élimination de Gauss.
 * Le nœud de masse est l'indice GROUND (-1) et n'apparaît pas dans la matrice.
 */

export const GROUND = -1;

/** Conductance minimale vers la masse ajoutée à chaque nœud pour éviter les matrices singulières. */
const GMIN = 1e-12;
const DIODE_OFF_RESISTANCE = 1e9;

export type Element =
  | { kind: 'R'; a: number; b: number; ohms: number }
  | { kind: 'S'; a: number; volts: number; ohms: number }
  | { kind: 'D'; a: number; c: number; vf: number; ron: number };

export interface SolveResult {
  /** Tension de chaque nœud (indice = id du nœud). */
  voltages: Float64Array;
  /** Courant dans chaque élément (même ordre que la liste d'éléments), en ampères. */
  currents: Float64Array;
  /** Pour les diodes : passante ou non. */
  diodeOn: boolean[];
}

function solveLinear(m: Float64Array[], rhs: Float64Array): Float64Array {
  const n = rhs.length;
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let r = col + 1; r < n; r++) if (Math.abs(m[r][col]) > Math.abs(m[pivot][col])) pivot = r;
    if (pivot !== col) {
      [m[pivot], m[col]] = [m[col], m[pivot]];
      [rhs[pivot], rhs[col]] = [rhs[col], rhs[pivot]];
    }
    const p = m[col][col];
    if (Math.abs(p) < 1e-300) continue;
    for (let r = col + 1; r < n; r++) {
      const f = m[r][col] / p;
      if (f === 0) continue;
      for (let c = col; c < n; c++) m[r][c] -= f * m[col][c];
      rhs[r] -= f * rhs[col];
    }
  }
  const x = new Float64Array(n);
  for (let r = n - 1; r >= 0; r--) {
    let s = rhs[r];
    for (let c = r + 1; c < n; c++) s -= m[r][c] * x[c];
    x[r] = m[r][r] !== 0 ? s / m[r][r] : 0;
  }
  return x;
}

const v = (voltages: Float64Array, node: number) => (node === GROUND ? 0 : voltages[node]);

export function solveCircuit(nodeCount: number, elements: Element[]): SolveResult {
  const diodeOn = elements.map(() => false);
  let voltages: Float64Array = new Float64Array(nodeCount);

  for (let iter = 0; iter < 30; iter++) {
    const g = Array.from({ length: nodeCount }, () => new Float64Array(nodeCount));
    const rhs = new Float64Array(nodeCount);
    for (let i = 0; i < nodeCount; i++) g[i][i] += GMIN;

    const stampG = (a: number, b: number, cond: number) => {
      if (a !== GROUND) g[a][a] += cond;
      if (b !== GROUND) g[b][b] += cond;
      if (a !== GROUND && b !== GROUND) {
        g[a][b] -= cond;
        g[b][a] -= cond;
      }
    };
    const inject = (node: number, amps: number) => {
      if (node !== GROUND) rhs[node] += amps;
    };

    elements.forEach((el, i) => {
      switch (el.kind) {
        case 'R':
          stampG(el.a, el.b, 1 / Math.max(el.ohms, 1e-6));
          break;
        case 'S': {
          const cond = 1 / Math.max(el.ohms, 1e-6);
          stampG(el.a, GROUND, cond);
          inject(el.a, el.volts * cond);
          break;
        }
        case 'D':
          if (diodeOn[i]) {
            const cond = 1 / el.ron;
            stampG(el.a, el.c, cond);
            inject(el.a, el.vf * cond);
            inject(el.c, -el.vf * cond);
          } else {
            stampG(el.a, el.c, 1 / DIODE_OFF_RESISTANCE);
          }
          break;
      }
    });

    voltages = nodeCount > 0 ? solveLinear(g, rhs) : new Float64Array(0);

    // Mise à jour de l'état des diodes ; on s'arrête quand plus rien ne change.
    let changed = false;
    elements.forEach((el, i) => {
      if (el.kind !== 'D') return;
      const vd = v(voltages, el.a) - v(voltages, el.c);
      const on = diodeOn[i] ? vd - el.vf > -1e-9 : vd > el.vf + 1e-9;
      if (on !== diodeOn[i]) {
        diodeOn[i] = on;
        changed = true;
      }
    });
    if (!changed) break;
  }

  const currents = new Float64Array(elements.length);
  elements.forEach((el, i) => {
    switch (el.kind) {
      case 'R':
        currents[i] = (v(voltages, el.a) - v(voltages, el.b)) / Math.max(el.ohms, 1e-6);
        break;
      case 'S':
        // Courant fourni par la source vers le nœud.
        currents[i] = (el.volts - v(voltages, el.a)) / Math.max(el.ohms, 1e-6);
        break;
      case 'D': {
        const vd = v(voltages, el.a) - v(voltages, el.c);
        currents[i] = diodeOn[i] ? Math.max(0, (vd - el.vf) / el.ron) : vd / DIODE_OFF_RESISTANCE;
        break;
      }
    }
  });

  return { voltages, currents, diodeOn };
}

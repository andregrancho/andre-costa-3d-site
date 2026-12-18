// Rede do cesto: cordas em losango simuladas (Verlet), presas ao aro. A bola empurra os nós ao passar,
// a rede estica, abana e volta à forma; quando a tabela anda, a rede balança atrás.
// Coordenadas locais do cesto: centro do aro em (0, aroY, 0).

export const LINHAS = 8, CORDAS = 14, COMPRIMENTO = 0.45, R_BAIXO = 0.095;

export function criaRede(aroR, aroY) {
  const n = [];                                            // nós: {p, q (anterior), r (repouso), fixo}
  for (let i = 0; i <= LINHAS; i++) {
    const f = i / LINHAS, rad = (aroR - 0.004) + (R_BAIXO - aroR) * Math.pow(f, 0.85), y = aroY - 0.01 - COMPRIMENTO * f;
    for (let k = 0; k < CORDAS; k++) {
      const a = (k + 0.5 * (i % 2)) / CORDAS * Math.PI * 2;
      const r = [Math.cos(a) * rad, y, Math.sin(a) * rad];
      n.push({p: [...r], q: [...r], r, fixo: i === 0});
    }
  }
  const id = (i, k) => i * CORDAS + ((k % CORDAS) + CORDAS) % CORDAS;
  const lig = [];                                          // cordas em losango: cada nó liga aos dois da linha de baixo
  for (let i = 0; i < LINHAS; i++) for (let k = 0; k < CORDAS; k++) {
    const a = id(i, k), d = i % 2 ? 1 : 0;
    for (const b of [id(i + 1, k - 1 + d), id(i + 1, k + d)]) lig.push([a, b, dist(n[a].r, n[b].r)]);
  }
  return {n, lig};
}
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

// bola: centro em coordenadas locais (ou null); raio; dx: quanto o cesto andou para o lado neste passo (a rede fica para trás)
export function passoRede(rede, bola, raio, dt, dx = 0) {
  dt = Math.min(dt, 1 / 30);
  const sub = Math.max(1, Math.ceil(dt / (1 / 120))), h = dt / sub, G = 9.81, AMORT = 0.985, VOLTA = 0.015;
  for (let s = 0; s < sub; s++) {
    for (const o of rede.n) {
      if (o.fixo) continue;
      const vx = (o.p[0] - o.q[0]) * AMORT - dx / sub * 0.6, vy = (o.p[1] - o.q[1]) * AMORT, vz = (o.p[2] - o.q[2]) * AMORT;
      o.q[0] = o.p[0]; o.q[1] = o.p[1]; o.q[2] = o.p[2];
      o.p[0] += vx; o.p[1] += vy - G * 0.25 * h * h; o.p[2] += vz;           // gravidade reduzida: a corda é leve e já está esticada
      // volta devagar à forma de repouso (faz as vezes da rigidez da corda)
      o.p[0] += (o.r[0] - o.p[0]) * VOLTA; o.p[1] += (o.r[1] - o.p[1]) * VOLTA; o.p[2] += (o.r[2] - o.p[2]) * VOLTA;
    }
    for (let it = 0; it < 4; it++) {
      for (const [a, b, L] of rede.lig) {                  // cordas: não esticam para lá do comprimento (podem encolher)
        const A = rede.n[a], B = rede.n[b], d0 = B.p[0] - A.p[0], d1 = B.p[1] - A.p[1], d2 = B.p[2] - A.p[2], d = Math.hypot(d0, d1, d2);
        if (d <= L || d < 1e-9) continue;
        const k = (d - L) / d, wa = A.fixo ? 0 : B.fixo ? 1 : 0.5, wb = B.fixo ? 0 : A.fixo ? 1 : 0.5;
        A.p[0] += d0 * k * wa; A.p[1] += d1 * k * wa; A.p[2] += d2 * k * wa;
        B.p[0] -= d0 * k * wb; B.p[1] -= d1 * k * wb; B.p[2] -= d2 * k * wb;
      }
      if (bola) for (const o of rede.n) {                  // a bola empurra os nós para fora
        if (o.fixo) continue;
        const e0 = o.p[0] - bola[0], e1 = o.p[1] - bola[1], e2 = o.p[2] - bola[2], d = Math.hypot(e0, e1, e2), lim = raio + 0.012;
        if (d < lim && d > 1e-9) { const k = lim / d; o.p[0] = bola[0] + e0 * k; o.p[1] = bola[1] + e1 * k; o.p[2] = bola[2] + e2 * k; }
      }
    }
  }
}

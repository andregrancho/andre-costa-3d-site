// Lógica do jogo /basket (sem three.js): dificuldade, lançamento, física e partida.
// Mundo em metros: x para os lados, y para cima, z da bola para o cesto.

// ---------- dificuldade e movimento da tabela ----------
export const LARGURA = 1.5;                       // vaivém ±1,5 m
const K_TRI = 0.97, AS_K = Math.asin(K_TRI), DECLIVE = K_TRI / AS_K;  // onda triangular de pontas suaves

export const patamar = pontos => Math.floor(Math.max(0, pontos) / 5);

export const VEL_MAX = 6.0;
// só na horizontal: 0,9 / 1,5 / 2,1 m/s e depois +12 % a cada 5 cestos, até 6 m/s
export function parametrosTabela(p) {
  const vx = p <= 0 ? 0.9 : p === 1 ? 1.5 : p === 2 ? 2.1 : Math.min(VEL_MAX, 2.1 * Math.pow(1.12, p - 2));
  return {vx, vy: 0, ay: 0};
}

const tri = f => Math.asin(K_TRI * Math.sin(f)) / AS_K;   // -1..1, quase velocidade constante, abranda nas pontas

// estado: objeto vazio na primeira chamada; guarda as fases para a tabela não saltar ao mudar de patamar
export function posicaoTabela(t, p, estado) {
  if (estado.t === undefined) { estado.t = t; estado.fx = 0; estado.fy = 0; }
  const dt = Math.max(0, Math.min(0.1, t - estado.t)); estado.t = t;
  const {vx, vy, ay} = parametrosTabela(p);
  estado.fx += vx * dt / (LARGURA * DECLIVE);
  if (ay > 0) estado.fy += vy * dt / (ay * DECLIVE);
  return {x: LARGURA * tri(estado.fx), y: ay > 0 ? ay * tri(estado.fy) : 0};
}

// ---------- do deslize ao lançamento ----------
export const V_REF = 3;               // alturas de ecrã por segundo: o deslize "normal" que acerta
const MIN_PX = 30, MIN_V = 300, JANELA = 0.1;

export class Deslize {
  constructor() { this.a = null; }
  inicio(x, y, t) { this.a = [[x, y, t]]; }
  move(x, y, t) { if (this.a) { this.a.push([x, y, t]); if (this.a.length > 200) this.a.shift(); } }
  cancela() { this.a = null; }
  ativo() { return !!this.a; }
  fim(x, y, t) {
    const a = this.a; this.a = null;
    if (!a) return null;
    a.push([x, y, t]);
    const [x0, y0] = a[0];
    if (Math.hypot(x - x0, y - y0) < MIN_PX) return null;
    let i = a.length - 1;                                  // amostra mais recente com pelo menos 0,1 s de idade
    while (i > 0 && t - a[i][2] < JANELA - 1e-6) i--;
    const dt = Math.max(1 / 120, t - a[i][2]);
    const vx = (x - a[i][0]) / dt, vy = (y - a[i][1]) / dt;
    if (Math.hypot(vx, vy) < MIN_V) return null;
    return {vx, vy, dx: x - x0, dy: y - y0};          // dx, dy: o arrasto inteiro (dá a direção)
  }
}

export const G = 9.81, BOLA_R = 0.12, ARO_R = 0.23, ARO_Y = 3.05;
export const PARTIDA = {x: 0, y: 1.9, z: 0};
const ELEV = 52 * Math.PI / 180, YAW_MAX = 25 * Math.PI / 180, AJUDA_YAW = 2 * Math.PI / 180, ANG_ECRA = 70 * Math.PI / 180;
const ALVO_FIXO = () => ({x: 0, y: ARO_Y, z: 6});

// v: velocidade do deslize no ecrã (px/s; x para a direita, y para baixo); alvoEm(T): onde estará o centro do aro daqui a T s.
// A força é sempre a certa para chegar ao aro: só conta a direção do deslize.
// A câmara olha para +z, por isso a direita do ecrã é -x no mundo.
// mira(dx, dy): para onde aponta o arrasto no ecrã — devolve o x do mundo onde a linha do arrasto cruza a altura do aro,
// no plano do cesto (z = 6). A bola vai exatamente para aí. Sem mira (testes), usa o ângulo do arrasto.
export const X_MAX = 12;
export function lancamento(v, alturaEcra, alvoEm = ALVO_FIXO, mira = null) {
  if (!v || !(alturaEcra > 0)) return null;
  const ax = v.dx ?? v.vx, ay = v.dy ?? v.vy;
  if (!(ay < 0)) return null;
  let X;
  if (mira) { X = mira(ax, ay); if (X == null || !isFinite(X)) return null; }
  else { const alfa = Math.max(-ANG_ECRA, Math.min(ANG_ECRA, Math.atan2(-ax, -ay))); X = 6 * Math.tan(alfa * YAW_MAX / ANG_ECRA); }
  X = Math.max(-X_MAX, Math.min(X_MAX, X));
  const yaw = Math.atan2(X - PARTIDA.x, 6 - PARTIDA.z);
  let T = 0.9, out = null;
  for (let it = 0; it < 3; it++) {
    const a = alvoEm(T);
    const yawA = Math.atan2(a.x - PARTIDA.x, a.z - PARTIDA.z), h = a.y - PARTIDA.y;
    let err = yaw - yawA; if (Math.abs(err) < AJUDA_YAW) err *= 0.3;     // ajuda pequena só muito perto do cesto
    const yw = yawA + err;
    // força sempre a certa: a bola chega à altura do aro quando cruza o plano do cesto, na direção escolhida
    const D = Math.max((a.z - PARTIDA.z) / Math.cos(yw), (h + 0.25) / Math.tan(ELEV));
    const c = Math.cos(ELEV), vel = Math.sqrt(G * D * D / (2 * c * c * (D * Math.tan(ELEV) - h)));
    const vh = vel * c;
    T = D / vh;
    out = {vx: vh * Math.sin(yw), vy: vel * Math.sin(ELEV), vz: vh * Math.cos(yw)};
  }
  return out;
}

// ---------- física da bola ----------
const TABELA_DZ = ARO_R + 0.15, TABELA_L = 0.9, TABELA_BAIXO = -0.29, TABELA_CIMA = 0.76;
const E_ARO = 0.55, E_TABELA = 0.6, E_CHAO = 0.6, SUB = 1 / 240, TEMPO_MAX = 3;

export const novaBola = () => ({p: {...PARTIDA}, v: {x: 0, y: 0, z: 0}, g: G, tempo: 0, marcou: false, porBaixo: false, resolvida: false});

function ressalta(b, nx, ny, nz, e) {
  const vn = b.v.x * nx + b.v.y * ny + b.v.z * nz;
  if (vn >= 0) return false;
  b.v.x -= (1 + e) * vn * nx; b.v.y -= (1 + e) * vn * ny; b.v.z -= (1 + e) * vn * nz;
  return true;
}

// devolve os eventos do passo: 'aro', 'tabela', 'cesto', 'chao', 'falhanco'
export function passo(b, c, dt) {
  const ev = [];
  dt = Math.min(dt, 1 / 30);
  const n = Math.max(1, Math.ceil(dt / SUB)), h = dt / n;
  for (let s = 0; s < n; s++) {
    const y0 = b.p.y;
    b.v.y -= b.g * h;
    b.p.x += b.v.x * h; b.p.y += b.v.y * h; b.p.z += b.v.z * h;
    b.tempo += h;
    // atravessa o plano do aro dentro do aro: a descer conta, a subir estraga o lançamento
    const dx = b.p.x - c.x, dz = b.p.z - c.z, rh = Math.hypot(dx, dz);
    if (rh < ARO_R - BOLA_R + 0.03) {
      if (y0 > c.y && b.p.y <= c.y && b.v.y < 0 && !b.porBaixo && !b.marcou && !b.resolvida) { b.marcou = true; b.resolvida = true; ev.push('cesto'); }
      else if (y0 < c.y && b.p.y >= c.y) b.porBaixo = true;
    }
    // rede: depois de entrar, a bola é travada e encaminhada para o centro (sai por baixo devagar)
    if (b.marcou && b.p.y < c.y && b.p.y > c.y - 0.45) {
      const ex = b.p.x - c.x, ez = b.p.z - c.z;
      b.v.x = (b.v.x - ex * 40 * h) * (1 - 28 * h); b.v.z = (b.v.z - ez * 40 * h) * (1 - 28 * h); b.v.y *= (1 - 4 * h);
      // a rede afunila: o centro da bola não passa da parede da rede (cede um pouco, por isso a margem)
      const f = (c.y - b.p.y) / 0.45, lim = Math.max(0.02, (ARO_R - BOLA_R) * (1 - f) + 0.03 * f), r = Math.hypot(ex, ez);
      if (r > lim) { b.p.x = c.x + ex / r * lim; b.p.z = c.z + ez / r * lim; const vr = (b.v.x * ex + b.v.z * ez) / r; if (vr > 0) { b.v.x -= vr * ex / r; b.v.z -= vr * ez / r; } }
    }
    // aro: o ponto mais próximo no círculo do aro
    if (rh > 1e-6) {
      const qx = c.x + dx / rh * ARO_R, qz = c.z + dz / rh * ARO_R;
      const ex = b.p.x - qx, ey = b.p.y - c.y, ez = b.p.z - qz, d = Math.hypot(ex, ey, ez), lim = BOLA_R + 0.01;
      if (d < lim && d > 1e-6) {
        const nx = ex / d, ny = ey / d, nz = ez / d;
        b.p.x = qx + nx * lim; b.p.y = c.y + ny * lim; b.p.z = qz + nz * lim;
        if (ressalta(b, nx, ny, nz, E_ARO)) ev.push('aro');
      }
    }
    // tabela (face da frente)
    const zt = c.z + TABELA_DZ;
    if (Math.abs(b.p.x - c.x) < TABELA_L && b.p.y > c.y + TABELA_BAIXO && b.p.y < c.y + TABELA_CIMA && b.p.z + BOLA_R > zt && b.p.z < zt + 0.1) {
      b.p.z = zt - BOLA_R;
      if (ressalta(b, 0, 0, -1, E_TABELA)) ev.push('tabela');
    }
    // chão
    if (b.p.y < BOLA_R) {
      b.p.y = BOLA_R;
      if (ressalta(b, 0, 1, 0, E_CHAO)) { ev.push('chao'); b.v.x *= 0.8; b.v.z *= 0.8; }
      if (!b.resolvida) { b.resolvida = true; ev.push('falhanco'); }
    }
    if (!b.resolvida && b.tempo > TEMPO_MAX) { b.resolvida = true; ev.push('falhanco'); }
  }
  return ev;
}

// ---------- partida e recorde ----------
export const novaPartida = () => ({pontos: 0, vidas: 3, acabou: false});
export function cesto(p) {
  if (p.acabou) return {mudouPatamar: false};
  const antes = patamar(p.pontos); p.pontos++;
  return {mudouPatamar: patamar(p.pontos) !== antes};
}
export function falha(p) { if (p.acabou) return; p.vidas--; if (p.vidas <= 0) { p.vidas = 0; p.acabou = true; } }

const CHAVE = 'basket_recorde';
const ls = () => { try { return globalThis.localStorage; } catch (e) { return null; } };
export function lerRecorde(s = ls()) { try { return Math.max(0, parseInt(s.getItem(CHAVE), 10) || 0); } catch (e) { return 0; } }
export function gravaRecorde(n, s = ls()) {
  const ant = lerRecorde(s);
  if (n <= ant) return false;
  try { s.setItem(CHAVE, String(n)); } catch (e) {}
  return true;
}

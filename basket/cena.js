// Cena do /basket: o campo exterior verde do Esgueira, com uma bancada e a parede do clube atrás.
// Tudo em código (sem modelos). Metros: x para os lados, y para cima, z da bola para o cesto.
import {ARO_Y, ARO_R, BOLA_R, PARTIDA} from './jogo.js';
import {criaRede, passoRede} from './rede.js';

export const CESTO_Z = 6;
const BASE_Z = CESTO_Z + ARO_R + 0.15 + 1.2;   // poste 1,2 m atrás da tabela = linha de fundo do campo

// ---------- enquadramento: câmara atrás da bola; abre o ângulo e recua até o vaivém inteiro caber ----------
function cabe(pos, alvo, fov, aspect, pontos, margem) {
  const fy = alvo.y - pos.y, fz = alvo.z - pos.z, n = Math.hypot(fy, fz), f1 = fy / n, f2 = fz / n;
  const t = Math.tan(fov * Math.PI / 360);
  return pontos.every(([x, y, z]) => {
    const dx = x - pos.x, dy = y - pos.y, dz = z - pos.z, prof = dy * f1 + dz * f2;
    if (prof <= 0) return false;
    return Math.abs(dx / prof / (t * aspect)) <= margem && Math.abs((dy * f2 - dz * f1) / prof / t) <= margem;
  });
}
// procura a câmara (distância atrás da bola, altura do olhar, ângulo) que mostra o cesto o maior possível,
// com o vaivém inteiro dentro do ecrã e a bola visível em baixo
// No ecrã ao alto (telemóvel) a câmara roda à volta da bola e segue o cesto em 80 % do vaivém: assim só tem de caber
// o que sobra (±0,3 m) e o cesto fica tão grande como no computador. A bola fica sempre no mesmo sítio do ecrã.
export const SEGUE_ALTO = 0.8;
export function enquadramento(w, h) {
  const aspect = w / Math.max(1, h), BOLA = [[0, PARTIDA.y + BOLA_R, PARTIDA.z], [0, PARTIDA.y - BOLA_R, PARTIDA.z]];
  const segue = aspect < 1 ? SEGUE_ALTO : 0, lat = 1.5 * (1 - segue) + 0.9 + (segue ? 0.15 : -0.4);   // meia tabela; no computador pode cortar a moldura nas pontas
  const PONTOS = [[-lat, 3.05, 6], [lat, 3.05, 6], [-lat, 3.85, 6], [lat, 3.85, 6], [-lat, 2.7, 6], [lat, 2.7, 6]];
  let melhor = null;
  for (let recua = 0; recua <= 2.5; recua += 0.25) {         // a câmara fica perto da bola (até 3,5 m atrás)
    const pos = {x: 0, y: 2.35 + recua * 0.1, z: -1.0 - recua};
    for (let ay = 2.0; ay <= 3.4; ay += 0.1) {
      const alvo = {x: 0, y: ay, z: CESTO_Z};
      for (let fov = 28; fov <= 70; fov += 1) {
        if (!cabe(pos, alvo, fov, aspect, PONTOS, 0.94) || !cabe(pos, alvo, fov, aspect, BOLA, 0.97)) continue;
        const tam = 1 / (Math.tan(fov * Math.PI / 360) * (CESTO_Z - pos.z));     // tamanho do cesto no ecrã
        if (!melhor || tam > melhor.tam + 1e-9) melhor = {fov, pos, alvo, tam, segue};
        break;
      }
    }
  }
  return melhor || {fov: 70, pos: {x: 0, y: 3, z: -8}, alvo: {x: 0, y: 3, z: CESTO_Z}, segue};
}

// ---------- texturas desenhadas em canvas ----------
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }

function texCampo(THREE) {
  // campo 15 × 28 m; a imagem cobre 19 × 32 m (margem verde-escura à volta)
  const [c, g] = canvas(1024, 1724), s = 1024 / 19, L = BASE_Z;
  g.fillStyle = '#1f8a5c'; g.fillRect(0, 0, c.width, c.height);
  // grão do piso
  const im = g.getImageData(0, 0, c.width, c.height), d = im.data;
  for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - 0.5) * 22; d[i] += n * 0.5; d[i + 1] += n; d[i + 2] += n * 0.7; }
  g.putImageData(im, 0, 0);
  // manchas largas (desgaste)
  for (let k = 0; k < 40; k++) { const x = Math.random() * c.width, y = Math.random() * c.height, r = 40 + Math.random() * 140;
    const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(10,40,25,${0.05 + Math.random() * 0.06})`); gr.addColorStop(1, 'rgba(10,40,25,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
  // coordenadas: x do mundo → px; z do mundo → py (linha de fundo L em cima)
  const px = x => (x + 9.5) * s, pz = z => (L + 2 - z) * s;
  g.strokeStyle = '#f4f4ee'; g.lineWidth = 0.06 * s; g.lineCap = 'butt';
  g.strokeRect(px(-7.5), pz(L), 15 * s, 28 * s);                                     // limites
  g.beginPath(); g.moveTo(px(-7.5), pz(L - 14)); g.lineTo(px(7.5), pz(L - 14)); g.stroke();   // meio-campo
  g.beginPath(); g.arc(px(0), pz(L - 14), 1.8 * s, 0, Math.PI * 2); g.stroke();
  for (const sinal of [1, -1]) {                                                       // as duas metades
    const fundo = sinal > 0 ? L : L - 28, aro = fundo - sinal * 1.575;
    const zf = fundo - sinal * 5.8;
    g.beginPath(); g.moveTo(px(-2.45), pz(fundo)); g.lineTo(px(-2.45), pz(zf)); g.lineTo(px(2.45), pz(zf)); g.lineTo(px(2.45), pz(fundo)); g.stroke();
    g.beginPath(); g.arc(px(0), pz(zf), 1.8 * s, sinal > 0 ? 0 : Math.PI, sinal > 0 ? Math.PI : 2 * Math.PI); g.stroke();
    g.beginPath(); g.arc(px(0), pz(aro), 1.25 * s, sinal > 0 ? 0 : Math.PI, sinal > 0 ? Math.PI : 2 * Math.PI); g.stroke();     // meia-lua sem carga
    // linha de 3 pontos: retas laterais a 6,6 m e arco de 6,75 m
    const a = Math.acos(6.6 / 6.75), zr = aro - sinal * 6.75 * Math.sin(a);
    g.beginPath(); g.moveTo(px(-6.6), pz(fundo)); g.lineTo(px(-6.6), pz(zr));
    if (sinal > 0) g.arc(px(0), pz(aro), 6.75 * s, Math.PI - a, a, true); else g.arc(px(0), pz(aro), 6.75 * s, Math.PI + a, -a);
    g.lineTo(px(6.6), pz(fundo)); g.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

function texBola(THREE) {
  // cada pixel da textura corresponde a uma direção na esfera (UV da SphereGeometry); a costura desenha-se onde essa
  // direção cai nas linhas de uma bola a sério: dois círculos máximos (horizontal e vertical) e duas curvas laterais ")(".
  const W = 1024, H = 512, [c, g] = canvas(W, H), im = g.createImageData(W, H), d = im.data;
  const larg = 0.022;                                     // meia-largura da costura (raio = 1)
  for (let j = 0; j < H; j++) {
    const th = (j + 0.5) / H * Math.PI, st = Math.sin(th), y = Math.cos(th);
    for (let i = 0; i < W; i++) {
      const ph = (i + 0.5) / W * Math.PI * 2, x = -Math.cos(ph) * st, z = Math.sin(ph) * st;
      const curva = 0.6 + 0.32 * y * y;                   // as curvas laterais abrem para os polos
      const dist = Math.min(Math.abs(y), Math.abs(x), Math.abs(Math.abs(x) - curva) * 0.9);   // vista de frente (da câmara): risca horizontal, risca vertical e as duas curvas dos lados
      const k = Math.max(0, Math.min(1, (dist - larg) / 0.01));              // 0 na costura, 1 no couro (antialias)
      const pico = ((i * 7919 + j * 104729) % 97) / 97 < 0.33 ? 0.88 : 1.0;   // picotado
      const sombra = 0.8 + 0.2 * Math.min(1, Math.max(0, dist - larg) / 0.05); // escurece junto à costura (fica funda)
      const m = k * sombra * pico, o = (j * W + i) * 4;
      d[o] = 22 + (214 - 22) * m; d[o + 1] = 14 + (96 - 14) * m; d[o + 2] = 10 + (34 - 10) * m; d[o + 3] = 255;
    }
  }
  g.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

function texCeu(THREE) {
  const [c, g] = canvas(4, 512), gr = g.createLinearGradient(0, 0, 0, 512);
  [[0, '#1d2350'], [0.3, '#3d3a7a'], [0.5, '#8c5a92'], [0.64, '#e07a6c'], [0.72, '#f6a766'], [0.76, '#ffd59a'], [1, '#ffd59a']].forEach(([o, k]) => gr.addColorStop(o, k));
  g.fillStyle = gr; g.fillRect(0, 0, 4, 512);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}


// ---------- a cena ----------
export function criaCena(THREE, renderer) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 900);
  const COR_NEBLINA = 0xe9a988;
  scene.fog = new THREE.Fog(COR_NEBLINA, 60, 420);
  const lam = (cor, o = {}) => new THREE.MeshStandardMaterial({color: cor, roughness: 0.85, ...o});

  // céu (cúpula com gradiente) e sol
  const ceu = new THREE.Mesh(new THREE.SphereGeometry(800, 24, 16), new THREE.MeshBasicMaterial({map: texCeu(THREE), side: THREE.BackSide, fog: false, depthWrite: false}));
  ceu.renderOrder = -10; scene.add(ceu);
  const sol = new THREE.DirectionalLight(0xffc08a, 2.6);
  sol.position.set(-30, 22, 40); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048);
  Object.assign(sol.shadow.camera, {left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 120}); sol.shadow.bias = -0.0005;
  scene.add(sol, sol.target, new THREE.HemisphereLight(0xffd9c0, 0x3a4a40, 1.1));
  const disco = new THREE.Mesh(new THREE.CircleGeometry(22, 32), new THREE.MeshBasicMaterial({color: 0xffe2b0, fog: false}));
  disco.position.set(-330, 60, 640); disco.lookAt(0, 0, 0); scene.add(disco);

  // chão: terra clara e o campo verde
  const terra = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), lam(0x8d918a, {roughness: 1}));   // betão à volta do campo
  terra.rotation.x = -Math.PI / 2; terra.position.y = -0.02; terra.receiveShadow = true; scene.add(terra);
  const campo = new THREE.Mesh(new THREE.PlaneGeometry(19, 32), new THREE.MeshStandardMaterial({map: texCampo(THREE), roughness: 0.92}));
  campo.rotation.x = -Math.PI / 2; campo.position.set(0, 0, BASE_Z + 2 - 16); campo.receiveShadow = true; scene.add(campo);
  // rebordo baixo verde-escuro à volta do campo
  const rebordoM = lam(0x17573c);
  for (const [w, d, x, z] of [[19.2, 0.12, 0, BASE_Z + 2.06], [19.2, 0.12, 0, BASE_Z - 30.06], [0.12, 32.2, -9.56, BASE_Z - 14], [0.12, 32.2, 9.56, BASE_Z - 14]]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.28, d), rebordoM); m.position.set(x, 0.14, z); m.castShadow = m.receiveShadow = true; scene.add(m);
  }

  // fundo: uma bancada de betão em degraus atrás do campo e, por cima, a parede com o nome do clube
  {
    const Z0 = BASE_Z + 3.4, DEG = 6, ALT = 0.45, FUNDO = 0.85, LARG = 44;
    const betao = lam(0xc4c0b6, {roughness: 0.95}), espelho = lam(0xa9a59c, {roughness: 0.95});
    for (let i = 0; i < DEG; i++) {
      const piso = new THREE.Mesh(new THREE.BoxGeometry(LARG, ALT * (i + 1), FUNDO), betao);
      piso.position.set(0, ALT * (i + 1) / 2, Z0 + FUNDO * (i + 0.5)); piso.castShadow = piso.receiveShadow = true; scene.add(piso);
      const frente = new THREE.Mesh(new THREE.BoxGeometry(LARG, 0.04, 0.02), espelho);       // aresta mais escura de cada degrau
      frente.position.set(0, ALT * (i + 1) - 0.02, Z0 + FUNDO * i - 0.005); scene.add(frente);
    }
    // cadeiras de plástico: filas verdes e brancas, uma a cada 0,5 m
    const assento = new THREE.BoxGeometry(0.42, 0.08, 0.4), costas = new THREE.BoxGeometry(0.42, 0.36, 0.05);
    const n = Math.floor((LARG - 4) / 0.5), M = new THREE.Matrix4();
    for (let i = 0; i < DEG; i++) {
      const cor = i % 2 ? 0xf2f2ee : 0x1f8a5c;
      const a1 = new THREE.InstancedMesh(assento, lam(cor, {roughness: 0.6}), n), a2 = new THREE.InstancedMesh(costas, lam(cor, {roughness: 0.6}), n);
      for (let k = 0; k < n; k++) {
        const x = -(LARG - 4) / 2 + k * 0.5 + 0.25, y = ALT * (i + 1), z = Z0 + FUNDO * i + 0.35;
        M.makeTranslation(x, y + 0.24, z); a1.setMatrixAt(k, M);
        M.makeTranslation(x, y + 0.42, z + 0.2); a2.setMatrixAt(k, M);
      }
      a1.castShadow = a2.castShadow = true; scene.add(a1, a2);
    }
    // escadas de acesso (corredores sem cadeiras não são precisos: fica simples)
    // parede do fundo: lisa, na cor original, com o emblema do clube ao centro (autorizado pelo presidente do clube)
    const ZP = Z0 + FUNDO * DEG + 0.3, HP = 10, PXM = 4096 / (LARG + 6);          // píxeis por metro na textura
    const [c, g] = canvas(4096, Math.round(HP * PXM));
    const pinta = () => { g.fillStyle = '#f1efe9'; g.fillRect(0, 0, c.width, c.height); };
    pinta();
    // emblema: centrado, entre a bancada (até ~3 m) e o que a câmara vê por cima da tabela (~6 m)
    const EMB_Y = 4.4, EMB_H = 2.8;
    if (typeof Image !== 'undefined') {
      const img = new Image();
      img.onload = () => { const h = EMB_H * PXM, w = h * img.width / img.height;
        pinta(); g.imageSmoothingQuality = 'high'; g.drawImage(img, c.width / 2 - w / 2, (HP - EMB_Y) * PXM - h / 2, w, h); tex.needsUpdate = true; };
      img.src = new URL('./emblema.png', import.meta.url).href;
    }
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const parede = new THREE.Mesh(new THREE.PlaneGeometry(LARG + 6, HP), new THREE.MeshStandardMaterial({map: tex, roughness: 0.9}));
    parede.position.set(0, HP / 2, ZP); parede.rotation.y = Math.PI; parede.receiveShadow = true; scene.add(parede);
    const topo = new THREE.Mesh(new THREE.BoxGeometry(LARG + 6.4, 0.35, 0.5), lam(0xe0ddd5)); topo.position.set(0, HP + 0.17, ZP); scene.add(topo);
    // paredes laterais da bancada
    for (const sx of [-1, 1]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.4, HP, ZP - Z0 + 0.3), lam(0xe9e6df)); l.position.set(sx * (LARG / 2 + 3), HP / 2, (Z0 + ZP) / 2); l.castShadow = l.receiveShadow = true; scene.add(l); }
  }

  // cesto como o da foto: vidro com moldura branca larga, quadrado branco por cima do aro, proteções verdes em baixo e nos
  // cantos de baixo, suporte laranja do aro e rede de corda em losango simulada (rede.js). Sem marcas.
  const cesto = new THREE.Group(), cimo = new THREE.Group();   // cimo: o que sobe e desce
  const rede = criaRede(ARO_R, ARO_Y);
  let redeMalha = null;
  {
    const branco = lam(0xf5f5f1, {roughness: 0.45, metalness: 0.15, emissive: 0x3a3a3a});   // alumínio pintado de branco
    const verde = lam(0x1f8a4c, {roughness: 0.7});                                              // proteções (borracha)
    const zT = ARO_R + 0.15, yT = ARO_Y + 0.235, L = 1.8, H = 1.05;
    const vidro = new THREE.Mesh(new THREE.BoxGeometry(L, H, 0.012), new THREE.MeshPhysicalMaterial({color: 0xe8f4fa, roughness: 0.05, transparent: true, opacity: 0.18, metalness: 0, depthWrite: false}));
    vidro.position.set(0, yT, zT + 0.02); cimo.add(vidro);
    const barra = (w, h, x, y, d = 0.05, z = zT + 0.02, m = branco) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = true; cimo.add(b); return b; };
    // moldura larga à volta do vidro
    barra(L, 0.065, 0, yT + H / 2 - 0.0325); barra(L, 0.065, 0, yT - H / 2 + 0.0325); barra(0.065, H, -L / 2 + 0.0325, yT); barra(0.065, H, L / 2 - 0.0325, yT);
    // quadrado por cima do aro (59 × 45 cm), em fita branca
    const qy = ARO_Y - 0.025, qw = 0.59, qh = 0.45, fi = 0.05;          // lado de baixo do quadrado à altura do aro, centrado com ele
    barra(qw, fi, 0, qy + qh - fi / 2, 0.004, zT + 0.012); barra(qw, fi, 0, qy + fi / 2, 0.004, zT + 0.012);
    barra(fi, qh, -qw / 2 + fi / 2, qy + qh / 2, 0.004, zT + 0.012); barra(fi, qh, qw / 2 - fi / 2, qy + qh / 2, 0.004, zT + 0.012);
    // proteções verdes: a toda a largura em baixo e a subir 35 cm em cada lado, a envolver a borda
    // uma só peça em U: em baixo com a mesma espessura dos lados (8 cm) e cantos de fora arredondados
    {
      const t = 0.08, W = L + 0.06, hs = 0.38, R = 0.12, r = R - t, yb = 0, X = W / 2;
      const sh = new THREE.Shape();
      sh.moveTo(-X, hs); sh.lineTo(-X, R); sh.absarc(-X + R, R, R, Math.PI, Math.PI * 1.5, false);
      sh.lineTo(X - R, yb); sh.absarc(X - R, R, R, Math.PI * 1.5, Math.PI * 2, false);
      sh.lineTo(X, hs); sh.lineTo(X - t, hs); sh.lineTo(X - t, R);
      sh.absarc(X - R, R, r, 0, -Math.PI / 2, true); sh.lineTo(-X + R, t);
      sh.absarc(-X + R, R, r, -Math.PI / 2, -Math.PI, true); sh.lineTo(-X + t, hs); sh.closePath();
      const geo = new THREE.ExtrudeGeometry(sh, {depth: 0.09, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 3, curveSegments: 12});
      const prot = new THREE.Mesh(geo, verde); prot.castShadow = true;
      prot.position.set(0, yT - H / 2 - 0.03, zT + 0.02 - 0.045); cimo.add(prot);
    }
    // aro e suporte laranja
    const aroM = lam(0xe8611f, {metalness: 0.5, roughness: 0.35});
    const aro = new THREE.Mesh(new THREE.TorusGeometry(ARO_R + 0.009, 0.009, 10, 48), aroM); aro.rotation.x = Math.PI / 2; aro.position.y = ARO_Y; aro.castShadow = true;
    const placa = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.2, 0.04), aroM); placa.position.set(0, ARO_Y - 0.07, zT - 0.005);
    const braco = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.03, 0.15), aroM); braco.position.set(0, ARO_Y - 0.01, zT - 0.09);
    const escora = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.025, 0.17), aroM); escora.position.set(0, ARO_Y - 0.08, zT - 0.08); escora.rotation.x = -0.6;
    for (const m of [placa, braco, escora]) m.castShadow = true;
    // ganchos do aro (pequenas argolas onde a rede prende)
    for (let k = 0; k < 14; k++) { const a = (k + 0.5) / 14 * Math.PI * 2, gch = new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.003, 4, 8), aroM); gch.position.set(Math.cos(a) * (ARO_R - 0.002), ARO_Y - 0.012, Math.sin(a) * (ARO_R - 0.002)); gch.rotation.y = -a; cimo.add(gch); }
    cimo.add(aro, placa, braco, escora);
    // rede: cada troço de corda é um cilindro fino (uma só malha instanciada), com um nó em cada cruzamento
    const corda = new THREE.CylinderGeometry(1, 1, 1, 5, 1, true); corda.translate(0, 0.5, 0);
    const cordaM = new THREE.MeshStandardMaterial({color: 0xf7f7f2, roughness: 0.9, emissive: 0x2a2a2a});
    redeMalha = new THREE.InstancedMesh(corda, cordaM, rede.lig.length); redeMalha.castShadow = true; redeMalha.frustumCulled = false;
    const nos = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 4), cordaM, rede.n.length); nos.frustumCulled = false;
    redeMalha.userData.nos = nos;
    cimo.add(redeMalha, nos);
    cesto.add(cimo); cesto.position.z = CESTO_Z; scene.add(cesto);
  }
  const V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), QR = new THREE.Quaternion(), SR = new THREE.Vector3(), MR = new THREE.Matrix4();
  function desenhaRede() {
    rede.lig.forEach(([a, b], i) => {
      const A = rede.n[a].p, B = rede.n[b].p, d0 = B[0] - A[0], d1 = B[1] - A[1], d2 = B[2] - A[2], l = Math.hypot(d0, d1, d2) || 1e-4;
      V1.set(A[0], A[1], A[2]); V2.set(d0 / l, d1 / l, d2 / l); QR.setFromUnitVectors(UP, V2); SR.set(0.0045, l, 0.0045); MR.compose(V1, QR, SR); redeMalha.setMatrixAt(i, MR);
    });
    const nos = redeMalha.userData.nos; QR.set(0, 0, 0, 1); SR.set(0.008, 0.008, 0.008);
    rede.n.forEach((o, i) => { V1.set(o.p[0], o.p[1], o.p[2]); MR.compose(V1, QR, SR); nos.setMatrixAt(i, MR); });
    redeMalha.instanceMatrix.needsUpdate = true; nos.instanceMatrix.needsUpdate = true;
  }

  // bola
  const bola = new THREE.Mesh(new THREE.SphereGeometry(BOLA_R, 32, 20), new THREE.MeshStandardMaterial({map: texBola(THREE), roughness: 0.75}));
  bola.castShadow = true; bola.position.set(PARTIDA.x, PARTIDA.y, PARTIDA.z); scene.add(bola);
  const sombra = new THREE.Mesh(new THREE.CircleGeometry(0.16, 20), new THREE.MeshBasicMaterial({color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false}));
  sombra.rotation.x = -Math.PI / 2; sombra.position.y = 0.01; scene.add(sombra);

  let EQ = null, rumo = 0;
  function poeCamara() {                                    // câmara à volta da bola (pivô em x = 0, z = 0), a olhar para o rumo
    const sn = Math.sin(rumo), cs = Math.cos(rumo), d = -EQ.pos.z;
    camera.position.set(-d * sn, EQ.pos.y, -d * cs); camera.lookAt(EQ.alvo.z * sn, EQ.alvo.y, EQ.alvo.z * cs);
  }
  function enquadra(w, h) {
    EQ = enquadramento(w, h);
    camera.fov = EQ.fov; camera.aspect = w / h; camera.updateProjectionMatrix(); poeCamara();
    renderer.setSize(w, h);
  }
  // pos: {x, y} do cesto (vaivém e sobe-e-desce); devolve o centro do aro no mundo
  function poeCesto(x, y) { cesto.position.x = x; cimo.position.y = y; return {x, y: ARO_Y + y, z: CESTO_Z}; }
  function atualiza(t, dt) {
    // telemóvel ao alto: a câmara acompanha o cesto (suave)
    if (EQ && EQ.segue) { const alvoR = Math.atan2(EQ.segue * cesto.position.x, CESTO_Z); rumo += (alvoR - rumo) * Math.min(1, dt * 5); poeCamara(); }
    // rede: a bola em coordenadas do cesto
    const bl = [bola.position.x - cesto.position.x, bola.position.y - cimo.position.y, bola.position.z - CESTO_Z];
    const perto = Math.abs(bl[0]) < 0.6 && Math.abs(bl[2]) < 0.6 && bl[1] > ARO_Y - 0.9 && bl[1] < ARO_Y + 0.4;
    passoRede(rede, perto && bola.visible ? bl : null, BOLA_R, dt);                // o vaivém da tabela não mexe na rede (pedido do André)
    desenhaRede();
    sombra.position.x = bola.position.x; sombra.position.z = bola.position.z; sombra.material.opacity = 0.3 * Math.max(0.15, 1 - bola.position.y / 5);
  }
  return {scene, camera, cesto, bola, enquadra, poeCesto, atualiza};
}

// Som do /basket, todo gerado no browser (Web Audio): ressaltos, aro, tabela, rede, apito, comboio.
export function criaSom() {
  let AC = null, mestre = null, on = false, audioEl = null, tremG = null, tremF = null, tremP = null, ruidoBuf = null;

  function silencio() {               // wav de 0,5 s em silêncio em loop: no iPhone faz o som tocar com o botão de silêncio ligado
    const n = 4000, b = new ArrayBuffer(44 + n * 2), v = new DataView(b), w = (o, t) => { for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); };
    w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, 8000, true); v.setUint32(28, 16000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true);
    return URL.createObjectURL(new Blob([b], {type: 'audio/wav'}));
  }
  function inicia() {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    if (!AC.createStereoPanner) AC.createStereoPanner = function () { const g = this.createGain(); g.pan = {value: 0, setTargetAtTime() {}}; return g; };
    mestre = AC.createGain(); mestre.gain.value = 0; mestre.connect(AC.destination);
    ruidoBuf = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate); const d = ruidoBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // comboio: ruído grave contínuo, com volume e lado conforme a posição
    const s = AC.createBufferSource(); s.buffer = ruidoBuf; s.loop = true;
    tremF = AC.createBiquadFilter(); tremF.type = 'lowpass'; tremF.frequency.value = 260;
    tremG = AC.createGain(); tremG.gain.value = 0; tremP = AC.createStereoPanner();
    s.connect(tremF); tremF.connect(tremG); tremG.connect(tremP); tremP.connect(mestre); s.start();
    document.addEventListener('visibilitychange', () => { if (!AC) return; if (document.hidden) AC.suspend(); else if (on) { AC.resume(); if (audioEl) audioEl.play().catch(() => {}); } });
  }
  function desbloqueia() {            // tem de correr dentro de um toque ou clique
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
    if (!audioEl) { audioEl = new Audio(silencio()); audioEl.loop = true; audioEl.setAttribute('playsinline', ''); }
    audioEl.play().catch(() => {});
    if (AC) { AC.resume(); const b = AC.createBuffer(1, 1, 22050), src = AC.createBufferSource(); src.buffer = b; src.connect(AC.destination); src.start(0); }
  }
  function liga(v) {
    on = v; if (on && !AC) inicia(); if (on) desbloqueia(); else if (audioEl) audioEl.pause();
    if (AC) mestre.gain.setTargetAtTime(on ? 0.9 : 0, AC.currentTime, 0.12);
  }
  const pronto = () => on && AC && AC.state === 'running';

  function nota(freqs, tipo, dur, vol, corte = 3000, atraso = 0) {
    const t0 = AC.currentTime + atraso, g = AC.createGain(), f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = corte;
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    f.connect(g); g.connect(mestre);
    for (const fr of freqs) { const o = AC.createOscillator(); o.type = tipo; o.frequency.value = fr; o.connect(f); o.start(t0); o.stop(t0 + dur + 0.05); }
  }
  function sopro(dur, vol, tipo, freq, q = 1, atraso = 0) {
    const t0 = AC.currentTime + atraso, s = AC.createBufferSource(); s.buffer = ruidoBuf;
    const f = AC.createBiquadFilter(); f.type = tipo; f.frequency.value = freq; f.Q.value = q;
    const g = AC.createGain(); g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(f); f.connect(g); g.connect(mestre); s.start(t0, Math.random()); s.stop(t0 + dur + 0.05);
  }
  return {
    liga, ligado: () => on, desbloqueia,
    estaATocar: () => !!AC && AC.state === 'running',
    ressalto(k = 1) {                  // bola no chão: baque grave
      if (!pronto()) return; const v = Math.min(1, k);
      const t0 = AC.currentTime, o = AC.createOscillator(), g = AC.createGain();
      o.frequency.setValueAtTime(150, t0); o.frequency.exponentialRampToValueAtTime(55, t0 + 0.12);
      g.gain.setValueAtTime(0.5 * v, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.18); o.connect(g); g.connect(mestre); o.start(t0); o.stop(t0 + 0.2);
      sopro(0.06, 0.12 * v, 'lowpass', 900);
    },
    aro() { if (!pronto()) return; nota([620, 1240, 1870], 'triangle', 0.5, 0.12, 5000); sopro(0.05, 0.1, 'bandpass', 2500, 2); },
    tabela() { if (!pronto()) return; nota([180], 'sine', 0.12, 0.3, 800); sopro(0.09, 0.18, 'bandpass', 1100, 1.2); },
    rede() { if (!pronto()) return; sopro(0.35, 0.22, 'highpass', 2200, 0.7); },
    ponto() { if (!pronto()) return; nota([880], 'sine', 0.5, 0.1, 6000, 0.08); nota([1318.5], 'sine', 0.7, 0.08, 6000, 0.2); },
    falha() { if (!pronto()) return; nota([196], 'triangle', 0.35, 0.09, 1200); },
    apito() { if (!pronto()) return; for (const [a, d] of [[0, 0.25], [0.35, 0.25], [0.7, 0.7]]) { nota([2300, 2330], 'square', d, 0.05, 4200, a); } },
    comboio(pos, camX) {                // pos {x, z} ou null
      if (!AC || !tremG) return; const t = AC.currentTime;
      if (!pos) { tremG.gain.setTargetAtTime(0, t, 0.3); return; }
      const d = Math.hypot(pos.x - camX, pos.z);
      tremG.gain.setTargetAtTime(0.5 * Math.max(0, 1 - d / 260) ** 2, t, 0.2);
      tremP.pan.setTargetAtTime(Math.max(-0.9, Math.min(0.9, (pos.x - camX) / 120)), t, 0.2);
      tremF.frequency.setTargetAtTime(200 + 160 * Math.max(0, 1 - d / 150), t, 0.2);
    }
  };
}

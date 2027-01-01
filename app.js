(() => {
  'use strict';

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // =========================
  // 1. WEB AUDIO SYNTHESIZER
  // =========================
  const soundEngine = {
    enabled: false,
    ctx: null,
    melodyTimer: null,
    noteIndex: 0,
    // Gentle pentatonic festive notes (C5, D5, E5, G5, A5, C6)
    notes: [523.25, 587.33, 659.25, 783.99, 659.25, 880.0, 783.99, 659.25, 587.33, 523.25],

    ensureContext() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) this.ctx = new AudioCtx();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    },

    toggle() {
      this.enabled = !this.enabled;
      if (this.enabled) {
        this.ensureContext();
        this.startMelody();
        this.playPop();
      } else {
        this.stopMelody();
      }
      return this.enabled;
    },

    playPop() {
      if (!this.enabled || !this.ctx) return;
      const now = this.ctx.currentTime;
      const bufferSize = this.ctx.sampleRate * 0.18;
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.25));
      }

      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(650 + Math.random() * 700, now);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      noise.start(now);
    },

    playChime(freq) {
      if (!this.enabled || !this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.045, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.9);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.92);
    },

    startMelody() {
      this.stopMelody();
      this.melodyTimer = window.setInterval(() => {
        const freq = this.notes[this.noteIndex % this.notes.length];
        this.noteIndex += 1;
        this.playChime(freq);
      }, 650);
    },

    stopMelody() {
      if (this.melodyTimer) {
        clearInterval(this.melodyTimer);
        this.melodyTimer = null;
      }
    },
  };

  // =========================
  // 2. CANVAS FIREWORKS & SKY LANTERNS
  // =========================
  const canvas = document.getElementById('sky-canvas');
  const ctx = canvas.getContext('2d');
  let width = 0;
  let height = 0;
  let dpr = 1;

  const rockets = [];
  const particles = [];
  const flashes = [];
  const lanterns = [];
  const petals = [];

  const PALETTES = [
    ['#fff3b0', '#ffd166', '#ff9f1c'], // Vàng Kim - Champagne
    ['#ff4d6d', '#ff8fa3', '#fff0f3'], // Hồng Đào - Đỏ Son
    ['#4cc9f0', '#4895ef', '#b5179e'], // Neon Cyan - Tím
    ['#ffd166', '#ef233c', '#ff7b00'], // Tết Đỏ - Vàng
    ['#72efdd', '#56cfe1', '#fff3b0'], // Ngọc Bích - Vàng Nhạt
    ['#ff595e', '#ffca3a', '#8ac926', '#1982c4', '#c77dff'], // Ngũ Sắc Lễ Hội
    ['#ffffff', '#ffd166', '#a8dadc'], // Bạc - Vàng Trắng
  ];

  const FIREWORK_TYPES = [
    'chrysanthemum',
    'willow',
    'doubleRing',
    'heart',
    'star',
    'strobe',
    'crossette',
  ];

  function randomFrom(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function resizeCanvas() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function seedPetals() {
    petals.length = 0;
    const count = prefersReducedMotion ? 0 : 24;
    for (let i = 0; i < count; i++) {
      petals.push({
        x: Math.random() * width,
        y: Math.random() * height,
        r: 2 + Math.random() * 3.5,
        vy: 0.35 + Math.random() * 0.65,
        vx: -0.35 + Math.random() * 0.7,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  function launchRocket(targetX, targetY, forcedType) {
    const startX = width * (0.18 + Math.random() * 0.64);
    const startY = height + 10;
    const tx = targetX ?? width * (0.14 + Math.random() * 0.72);
    const ty = targetY ?? height * (0.12 + Math.random() * 0.38);
    const palette = randomFrom(PALETTES);
    const type = forcedType ?? randomFrom(FIREWORK_TYPES);

    rockets.push({
      startX,
      startY,
      x: startX,
      y: startY,
      px: startX,
      py: startY,
      tx,
      ty,
      color: palette[0],
      palette,
      type,
      createdAt: performance.now(),
      fastMs: 1500,    // Phóng lên trong 1.5 giây đầu
      slowMs: 650,     // Giảm tốc dần và tắt sáng ở đỉnh
      darkPauseMs: 260, // Ẩn hẳn 1 nhịp ngắn (~0.26s) rồi mới bất ngờ bung nổ
    });
  }

  function addParticle(opts) {
    particles.push({
      x: opts.x,
      y: opts.y,
      px: opts.x,
      py: opts.y,
      vx: opts.vx,
      vy: opts.vy,
      color: opts.color,
      alpha: 1,
      decay: opts.decay ?? 0.015,
      drag: opts.drag ?? 0.982,
      gravity: opts.gravity ?? 0.055,
      size: opts.size ?? 2.2,
      strobe: opts.strobe ?? false,
      splitAt: opts.splitAt ?? 0,
      palette: opts.palette ?? null,
    });
  }

  function explode(x, y, palette, type) {
    soundEngine.playPop();

    flashes.push({
      x,
      y,
      r: 18,
      maxR: type === 'willow' ? 95 : 70,
      alpha: 0.45,
      color: palette[0],
    });

    const scale = prefersReducedMotion ? 0.35 : 1;

    if (type === 'willow') {
      // Liễu rủ vàng kim rơi chậm, đuôi dài óng ánh
      const count = Math.round(72 * scale);
      const willowPalette = ['#fff6cc', '#ffd166', '#ffb703', '#fb8500'];
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.14;
        const speed = 1.4 + Math.random() * 4.4;
        addParticle({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 0.4,
          color: randomFrom(willowPalette),
          decay: 0.0085 + Math.random() * 0.006,
          drag: 0.968,
          gravity: 0.075,
          size: 1.9 + Math.random() * 1.4,
          strobe: Math.random() > 0.55,
        });
      }
      return;
    }

    if (type === 'doubleRing') {
      // Hai vòng tròn đồng tâm 2 màu nổi bật
      const outerCount = Math.round(48 * scale);
      const innerCount = Math.round(28 * scale);
      const outerColor = palette[0];
      const innerColor = palette[1] || '#ffffff';
      const tilt = (Math.random() - 0.5) * 0.4;

      for (let i = 0; i < outerCount; i++) {
        const a = (Math.PI * 2 * i) / outerCount;
        const speed = 4.6 + Math.random() * 0.45;
        addParticle({
          x,
          y,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed * (0.82 + Math.abs(tilt) * 0.25),
          color: outerColor,
          decay: 0.015,
          drag: 0.978,
          gravity: 0.035,
          size: 2.4,
        });
      }
      for (let i = 0; i < innerCount; i++) {
        const a = (Math.PI * 2 * i) / innerCount;
        const speed = 2.4 + Math.random() * 0.3;
        addParticle({
          x,
          y,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed,
          color: innerColor,
          decay: 0.017,
          drag: 0.98,
          gravity: 0.035,
          size: 2.1,
          strobe: true,
        });
      }
      return;
    }

    if (type === 'heart') {
      // Pháo hoa hình trái tim
      const count = Math.round(56 * scale);
      const heartColors = ['#ff4d6d', '#ff758f', '#ffb3c1', '#ffd166'];
      for (let i = 0; i < count; i++) {
        const t = (Math.PI * 2 * i) / count;
        const hx = 16 * Math.pow(Math.sin(t), 3);
        const hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
        const speed = 0.24 + Math.random() * 0.03;
        addParticle({
          x,
          y,
          vx: hx * speed,
          vy: hy * speed,
          color: heartColors[i % heartColors.length],
          decay: 0.012 + Math.random() * 0.005,
          drag: 0.972,
          gravity: 0.025,
          size: 2.5,
          strobe: i % 4 === 0,
        });
      }
      return;
    }

    if (type === 'star') {
      // Pháo hoa hình ngôi sao 5 cánh
      const points = 5;
      const stepsPerEdge = Math.max(4, Math.round(10 * scale));
      const outerR = 5.2;
      const innerR = 2.2;
      const rot = -Math.PI / 2 + (Math.random() - 0.5) * 0.4;
      const verts = [];
      for (let i = 0; i < points * 2; i++) {
        const r = i % 2 === 0 ? outerR : innerR;
        const a = rot + (i * Math.PI) / points;
        verts.push({ x: Math.cos(a) * r, y: Math.sin(a) * r });
      }
      for (let i = 0; i < verts.length; i++) {
        const v1 = verts[i];
        const v2 = verts[(i + 1) % verts.length];
        for (let s = 0; s < stepsPerEdge; s++) {
          const f = s / stepsPerEdge;
          addParticle({
            x,
            y,
            vx: v1.x + (v2.x - v1.x) * f,
            vy: v1.y + (v2.y - v1.y) * f,
            color: palette[i % palette.length],
            decay: 0.014 + Math.random() * 0.005,
            drag: 0.974,
            gravity: 0.03,
            size: 2.3,
            strobe: s === 0,
          });
        }
      }
      return;
    }

    if (type === 'crossette') {
      // Pháo chùm nở kép: 12 tia lớn bay ra rồi tách thành chùm nhỏ trên không
      const count = Math.round(12 * scale);
      for (let i = 0; i < count; i++) {
        const a = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.15;
        const speed = 3.2 + Math.random() * 1.4;
        addParticle({
          x,
          y,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed,
          color: palette[i % palette.length],
          decay: 0.018,
          drag: 0.985,
          gravity: 0.04,
          size: 3.2,
          splitAt: 0.55,
          palette,
        });
      }
      return;
    }

    if (type === 'strobe') {
      // Pháo Mẫu Đơn nhấp nháy kim tuyến đa sắc
      const count = Math.round(78 * scale);
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const speed = 1.2 + Math.random() * 5.4;
        addParticle({
          x,
          y,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed,
          color: randomFrom(palette),
          decay: 0.011 + Math.random() * 0.01,
          drag: 0.978,
          gravity: 0.048,
          size: 2 + Math.random() * 2,
          strobe: true,
        });
      }
      return;
    }

    // Default: Chrysanthemum (Hoa Cúc Cổ Điển nhiều lớp)
    const count = Math.round(64 * scale);
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.18;
      const speed = (i % 2 === 0 ? 3.8 : 2.1) + Math.random() * 1.8;
      addParticle({
        x,
        y,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        color: palette[i % palette.length],
        decay: 0.013 + Math.random() * 0.012,
        drag: 0.982,
        gravity: 0.052,
        size: 1.9 + Math.random() * 1.8,
      });
    }
  }

  function launchBarrage(count = 7) {
    for (let i = 0; i < count; i++) {
      window.setTimeout(() => {
        const type = FIREWORK_TYPES[i % FIREWORK_TYPES.length];
        launchRocket(undefined, undefined, type);
      }, i * 190);
    }
  }

  function spawnLantern(label) {
    lanterns.push({
      x: width * (0.15 + Math.random() * 0.7),
      y: height + 30,
      vy: -(0.55 + Math.random() * 0.45),
      swayOffset: Math.random() * Math.PI * 2,
      scale: 0.85 + Math.random() * 0.35,
      label: label.slice(0, 26),
    });
  }

  function drawLantern(l, t) {
    const x = l.x + Math.sin(t * 0.0012 + l.swayOffset) * 18;
    const y = l.y;
    const w = 26 * l.scale;
    const h = 34 * l.scale;

    ctx.save();
    ctx.translate(x, y);

    const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, h * 1.4);
    glow.addColorStop(0, 'rgba(255, 200, 90, 0.55)');
    glow.addColorStop(1, 'rgba(255, 130, 40, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, h * 1.4, 0, Math.PI * 2);
    ctx.fill();

    const bodyGrad = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
    bodyGrad.addColorStop(0, '#ff6b35');
    bodyGrad.addColorStop(0.65, '#ffbe0b');
    bodyGrad.addColorStop(1, '#fff3b0');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.roundRect(-w / 2, -h / 2, w, h, 9);
    ctx.fill();

    if (l.label) {
      ctx.font = '600 11px "Be Vietnam Pro", sans-serif';
      ctx.fillStyle = 'rgba(255, 244, 214, 0.9)';
      ctx.textAlign = 'center';
      ctx.fillText(l.label, 0, h / 2 + 16);
    }

    ctx.restore();
  }

  let autoTimer = 0;
  function animate(t) {
    ctx.clearRect(0, 0, width, height);

    const isTet = document.documentElement.dataset.theme === 'tet';

    // Floating stars or blossoms
    for (const p of petals) {
      p.y += p.vy;
      p.x += p.vx + Math.sin(t * 0.001 + p.phase) * 0.35;
      if (p.y > height + 10) {
        p.y = -10;
        p.x = Math.random() * width;
      }
      ctx.fillStyle = isTet ? 'rgba(255, 224, 125, 0.55)' : 'rgba(255, 240, 190, 0.38)';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Sky lanterns
    for (let i = lanterns.length - 1; i >= 0; i--) {
      const l = lanterns[i];
      l.y += l.vy;
      drawLantern(l, t);
      if (l.y < -80) lanterns.splice(i, 1);
    }

    // Burst flashes
    for (let i = flashes.length - 1; i >= 0; i--) {
      const fl = flashes[i];
      fl.r += (fl.maxR - fl.r) * 0.24;
      fl.alpha -= 0.045;
      if (fl.alpha <= 0) {
        flashes.splice(i, 1);
        continue;
      }
      const grad = ctx.createRadialGradient(fl.x, fl.y, 1, fl.x, fl.y, fl.r);
      grad.addColorStop(0, fl.color);
      grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.save();
      ctx.globalAlpha = fl.alpha;
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(fl.x, fl.y, fl.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Rockets with luminous trails (1.5s climb -> 0.65s slow-down & fade out -> 0.26s dark pause -> burst)
    const nowMs = performance.now();
    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i];
      r.px = r.x;
      r.py = r.y;

      const elapsed = nowMs - r.createdAt;
      const climbMs = r.fastMs + r.slowMs;
      const totalMs = climbMs + r.darkPauseMs;
      const splitDist = 0.85;
      let progress = 1;
      let speedFactor = 0;
      let rocketAlpha = 0;

      if (elapsed <= r.fastMs) {
        progress = (elapsed / r.fastMs) * splitDist;
        speedFactor = 1;
        rocketAlpha = 1;
      } else if (elapsed <= climbMs) {
        const u = (elapsed - r.fastMs) / r.slowMs;
        progress = splitDist + (1 - splitDist) * (1 - Math.pow(1 - u, 3));
        speedFactor = Math.pow(1 - u, 2);
        // Mờ dần và tắt hẳn trước khi vào nhịp dừng
        rocketAlpha = Math.max(0, 1 - Math.pow(u, 1.5));
      } else {
        // Nhịp ẩn hoàn toàn trên nền trời trước khi bung nổ
        progress = 1;
        speedFactor = 0;
        rocketAlpha = 0;
      }

      r.x = r.startX + (r.tx - r.startX) * progress;
      r.y = r.startY + (r.ty - r.startY) * progress;

      if (rocketAlpha > 0.02) {
        ctx.save();
        ctx.globalAlpha = rocketAlpha;

        ctx.strokeStyle = r.color;
        ctx.lineWidth = 1.6 + speedFactor * 2.2;
        ctx.beginPath();
        ctx.moveTo(r.px, r.py);
        ctx.lineTo(r.x, r.y);
        ctx.stroke();

        ctx.fillStyle = '#fff9db';
        ctx.beginPath();
        ctx.arc(r.x, r.y, 1.6 + speedFactor * 1.1, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();

        // Tia lửa đuôi giảm dần rồi tắt hẳn khi viên pháo dừng
        if (!prefersReducedMotion && Math.random() < speedFactor * 0.75) {
          addParticle({
            x: r.x,
            y: r.y,
            vx: (Math.random() - 0.5) * 0.8,
            vy: Math.random() * 0.8 + 0.3,
            color: '#ffe599',
            decay: 0.06,
            drag: 0.95,
            gravity: 0.03,
            size: 1.4,
          });
        }
      }

      if (elapsed >= totalMs) {
        explode(r.x, r.y, r.palette, r.type);
        rockets.splice(i, 1);
      }
    }

    // Firework particles with glowing streaks & crossette splits
    ctx.lineCap = 'round';
    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.px = pt.x;
      pt.py = pt.y;
      pt.x += pt.vx;
      pt.y += pt.vy;
      pt.vx *= pt.drag;
      pt.vy = pt.vy * pt.drag + pt.gravity;
      pt.alpha -= pt.decay;

      if (pt.splitAt && pt.alpha <= pt.splitAt) {
        pt.splitAt = 0;
        const subCount = prefersReducedMotion ? 4 : 8;
        for (let k = 0; k < subCount; k++) {
          const a = (Math.PI * 2 * k) / subCount + Math.random() * 0.3;
          const sp = 1.6 + Math.random() * 1.4;
          addParticle({
            x: pt.x,
            y: pt.y,
            vx: Math.cos(a) * sp,
            vy: Math.sin(a) * sp,
            color: pt.palette ? randomFrom(pt.palette) : pt.color,
            decay: 0.026 + Math.random() * 0.01,
            drag: 0.96,
            gravity: 0.045,
            size: 1.7,
            strobe: true,
          });
        }
        particles.splice(i, 1);
        continue;
      }

      if (pt.alpha <= 0) {
        particles.splice(i, 1);
        continue;
      }

      const flicker = pt.strobe ? (Math.sin(t * 0.04 + i) > 0 ? 1 : 0.22) : 1;
      ctx.globalAlpha = Math.max(0, pt.alpha * flicker);
      ctx.strokeStyle = pt.color;
      ctx.lineWidth = pt.size;
      ctx.beginPath();
      ctx.moveTo(pt.px, pt.py);
      ctx.lineTo(pt.x, pt.y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    if (!prefersReducedMotion) {
      autoTimer += 1;
      if (autoTimer > 130) {
        autoTimer = 0;
        if (rockets.length < 3) launchRocket();
      }
    }

    requestAnimationFrame(animate);
  }

  resizeCanvas();
  seedPetals();
  window.addEventListener('resize', () => {
    resizeCanvas();
    seedPetals();
  });
  requestAnimationFrame(animate);

  // Click anywhere (except interactive controls) to launch firework
  document.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button, a, input, textarea, dialog')) return;
    launchRocket(e.clientX, e.clientY);
  });

  // =========================
  // 3. COUNTDOWN TO 2027
  // =========================
  const targetDate = new Date('2027-02-06T00:00:00+07:00').getTime();
  const elDays = document.getElementById('cd-days');
  const elHours = document.getElementById('cd-hours');
  const elMins = document.getElementById('cd-mins');
  const elSecs = document.getElementById('cd-secs');
  const elCelebration = document.getElementById('celebration-msg');
  const elHeading = document.getElementById('countdown-heading');
  const finaleOverlay = document.getElementById('finale-overlay');
  const finaleCountdownStage = document.getElementById('finale-countdown-stage');
  const finaleBoomStage = document.getElementById('finale-boom-stage');
  const finaleBigNum = document.getElementById('finale-big-num');
  const finalePersonalWish = document.getElementById('finale-personal-wish');

  let celebrated = false;
  let demoTimer = null;
  let finaleFireworkInterval = null;

  function pad(n) {
    return String(n).padStart(2, '0');
  }

  function stopFinaleLoop() {
    if (demoTimer) {
      clearInterval(demoTimer);
      demoTimer = null;
    }
    if (finaleFireworkInterval) {
      clearInterval(finaleFireworkInterval);
      finaleFireworkInterval = null;
    }
  }

  function triggerCelebration(openOverlay = true) {
    stopFinaleLoop();
    celebrated = true;
    elDays.textContent = '00';
    elHours.textContent = '00';
    elMins.textContent = '00';
    elSecs.textContent = '00';
    elHeading.textContent = 'Giao thừa Tết Đinh Mùi 2027 đã điểm!';
    elCelebration.hidden = false;

    // Grand fireworks & lanterns
    launchBarrage(14);
    ['Cái Gì Cũng Dư!', 'Làm Bài Dư Giờ', 'Đi Thi Dư Điểm', 'Cuối Tháng Dư Tiền'].forEach(
      (txt, idx) => {
        window.setTimeout(() => spawnLantern(txt), idx * 420);
      }
    );

    if (soundEngine.enabled) {
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
        window.setTimeout(() => soundEngine.playChime(freq), idx * 140);
      });
    }

    if (openOverlay) {
      const customTo = new URLSearchParams(window.location.search).get('to')?.trim();
      const customMsg = new URLSearchParams(window.location.search).get('msg')?.trim();
      if (customTo || customMsg) {
        finalePersonalWish.textContent = customMsg
          ? `${customTo ? `Gửi ${customTo}: ` : ''}${customMsg}`
          : `Chúc ${customTo} năm mới 2027 cái gì cũng dư, thật rực rỡ và bình an!`;
        finalePersonalWish.hidden = false;
      } else {
        finalePersonalWish.hidden = true;
      }

      finaleOverlay.hidden = false;
      finaleCountdownStage.hidden = true;
      finaleBoomStage.hidden = false;

      // Keep fireworks bright over the dimmed overlay (canvas has pointer-events: none)
      finaleOverlay.style.zIndex = '35';
      canvas.style.zIndex = '36';

      finaleFireworkInterval = window.setInterval(() => {
        launchRocket();
        if (Math.random() > 0.4) launchRocket();
      }, 650);
    }
  }

  function startFiveSecondDemo() {
    stopFinaleLoop();
    let sec = 5;

    finaleOverlay.hidden = false;
    finaleCountdownStage.hidden = false;
    finaleBoomStage.hidden = true;
    finaleOverlay.style.zIndex = '35';
    canvas.style.zIndex = '36';

    const renderTick = () => {
      elDays.textContent = '00';
      elHours.textContent = '00';
      elMins.textContent = '00';
      elSecs.textContent = pad(sec);
      finaleBigNum.textContent = String(sec);
      finaleBigNum.style.animation = 'none';
      void finaleBigNum.offsetWidth;
      finaleBigNum.style.animation = '';

      launchRocket();
      if (soundEngine.enabled) {
        soundEngine.playChime(440 + (5 - sec) * 70);
      }
    };

    renderTick();
    demoTimer = window.setInterval(() => {
      sec -= 1;
      if (sec <= 0) {
        triggerCelebration(true);
      } else {
        renderTick();
      }
    }, 1000);
  }

  function closeFinaleOverlay(resetCountdown = false) {
    stopFinaleLoop();
    finaleOverlay.hidden = true;
    canvas.style.zIndex = '0';
    if (resetCountdown) {
      celebrated = false;
      elHeading.textContent = 'Đếm ngược đến giao thừa Tết Nguyên Đán Đinh Mùi 2027 (06/02/2027)';
      elCelebration.hidden = true;
      updateCountdown();
    }
  }

  function updateCountdown() {
    if (celebrated || demoTimer) return;
    const diff = targetDate - Date.now();
    if (diff <= 0) {
      triggerCelebration(true);
      return;
    }

    // Tự động hiện đếm ngược 5 giây cuối cùng trước giao thừa rồi bung lời chúc 2027
    if (diff <= 5500) {
      const secLeft = Math.ceil(diff / 1000);
      finaleOverlay.hidden = false;
      finaleCountdownStage.hidden = false;
      finaleBoomStage.hidden = true;
      finaleOverlay.style.zIndex = '35';
      canvas.style.zIndex = '36';
      if (finaleBigNum.textContent !== String(secLeft)) {
        finaleBigNum.textContent = String(secLeft);
        finaleBigNum.style.animation = 'none';
        void finaleBigNum.offsetWidth;
        finaleBigNum.style.animation = '';
        launchRocket();
        if (soundEngine.enabled) {
          soundEngine.playChime(440 + (5 - secLeft) * 70);
        }
      }
    }

    const days = Math.floor(diff / 86400000);
    const hours = Math.floor((diff % 86400000) / 3600000);
    const mins = Math.floor((diff % 3600000) / 60000);
    const secs = Math.floor((diff % 60000) / 1000);

    elDays.textContent = pad(days);
    elHours.textContent = pad(hours);
    elMins.textContent = pad(mins);
    elSecs.textContent = pad(secs);
  }

  updateCountdown();
  window.setInterval(updateCountdown, 1000);

  document.getElementById('btn-fireworks').addEventListener('click', () => {
    launchBarrage(9);
  });

  document.getElementById('btn-simulate').addEventListener('click', () => {
    startFiveSecondDemo();
  });

  document.getElementById('btn-finale-more').addEventListener('click', () => {
    launchBarrage(12);
    spawnLantern('Happy New Year 2027!');
  });

  document.getElementById('btn-finale-lixi').addEventListener('click', () => {
    closeFinaleOverlay(false);
    document.getElementById('lixi').scrollIntoView({ behavior: 'smooth' });
  });

  document.getElementById('btn-finale-close').addEventListener('click', () => {
    closeFinaleOverlay(true);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !finaleOverlay.hidden) {
      closeFinaleOverlay(true);
    }
  });

  // =========================
  // 4. THEME & SOUND CONTROLS
  // =========================
  const themeBtn = document.getElementById('theme-toggle');
  const themeLabel = document.getElementById('theme-label');
  themeBtn.addEventListener('click', () => {
    const html = document.documentElement;
    const next = html.dataset.theme === 'tet' ? 'midnight' : 'tet';
    html.dataset.theme = next;
    themeLabel.textContent = next === 'tet' ? 'Style Giao Thừa' : 'Style Tết Ta';
    launchBarrage(4);
  });

  const soundBtn = document.getElementById('sound-toggle');
  const soundIcon = document.getElementById('sound-icon');
  soundBtn.addEventListener('click', () => {
    const on = soundEngine.toggle();
    soundBtn.setAttribute('aria-pressed', String(on));
    soundIcon.textContent = on ? '🔊' : '🔇';
    showToast(on ? 'Đã bật âm thanh pháo hoa & nhạc xuân' : 'Đã tắt âm thanh');
  });

  // =========================
  // 5. MINI-GAME 1: BỐC LÌ XÌ
  // =========================
  const LIXI_POOL = [
    {
      amount: '😊 1 Tỷ Nụ Cười Rạng Rỡ',
      wish: 'Chúc bạn cả năm 2027 ngày nào cũng có chuyện vui để cười, chuyện buồn tự động tan biến!',
      num: '27',
      color: 'Vàng Kim',
    },
    {
      amount: '🤗 100 Cái Ôm Ấm Áp',
      wish: 'Gửi tặng bạn thật nhiều yêu thương từ gia đình và bạn bè, lúc nào mệt cũng có người ở bên.',
      num: '09',
      color: 'Hồng Đào',
    },
    {
      amount: '🎓 Vía Học Bổng & Full A+',
      wish: 'Thi đâu đỗ đó, đồ án/bài thi trôi êm ru, GPA tăng vèo vèo và rinh ngay học bổng xịn!',
      num: '10',
      color: 'Xanh Ngọc',
    },
    {
      amount: '😴 365 Ngày Ngủ Ngon Không Stress',
      wish: 'Đặt lưng xuống là ngủ sâu, sáng dậy tràn đầy năng lượng, mọi deadline đều nhẹ tênh.',
      num: '08',
      color: 'Xanh Lam Nhạt',
    },
    {
      amount: '✈️ Vé Khám Phá 10 Vùng Đất Mới',
      wish: 'Năm 2027 chân đi không mỏi, chụp toàn ảnh đẹp và gom đầy ắp kỷ niệm thanh xuân!',
      num: '16',
      color: 'Cam San Hô',
    },
    {
      amount: '💖 Gặp Đúng Người Hợp Tần Số',
      wish: 'Người độc thân sớm gặp chân ái; người có đôi thì ngày càng thấu hiểu và ngọt ngào hơn.',
      num: '22',
      color: 'Đỏ Son',
    },
    {
      amount: '💪 Vía Sức Khỏe 10/10',
      wish: 'Ăn ngon miệng, cơ thể dẻo dai, cả năm chẳng bao giờ phải ghé tiệm thuốc!',
      num: '68',
      color: 'Xanh Lá Mạ',
    },
    {
      amount: '🚀 1000 Ý Tưởng Bứt Phá',
      wish: 'Mọi dự định ấp ủ từ 2026 sẽ nở hoa rực rỡ, làm gì cũng gặp quý nhân và đồng đội xịn.',
      num: '88',
      color: 'Tím Lavender',
    },
    {
      amount: '🍜 365 Bữa Ăn Ngon Không Lo Tăng Cân',
      wish: 'Đi đâu cũng gặp quán tủ, ăn món gì cũng đỉnh, tâm hồn lúc nào cũng no nê hạnh phúc!',
      num: '19',
      color: 'Vàng Kem',
    },
    {
      amount: '🌟 1 Năm Bình An & Tự Do',
      wish: 'Không cần chạy đua với ai, chỉ cần mỗi ngày của năm 2027 đều nhẹ nhàng và đúng ý bạn muốn.',
      num: '01',
      color: 'Trắng Ngọc Trai',
    },
  ];

  const lixiDialog = document.getElementById('lixi-dialog');
  const elLixiAmount = document.getElementById('lixi-modal-title');
  const elLixiWish = document.getElementById('lixi-modal-wish');
  const elLixiNum = document.getElementById('lixi-lucky-num');
  const elLixiColor = document.getElementById('lixi-lucky-color');

  function openRandomLixi() {
    const pick = LIXI_POOL[Math.floor(Math.random() * LIXI_POOL.length)];
    elLixiAmount.textContent = pick.amount;
    elLixiWish.textContent = pick.wish;
    elLixiNum.textContent = pick.num;
    elLixiColor.textContent = pick.color;

    if (!lixiDialog.open) {
      lixiDialog.showModal();
    }
    launchBarrage(4);
  }

  document.getElementById('envelopes-grid').addEventListener('click', (e) => {
    const btn = e.target.closest('.envelope');
    if (!btn) return;
    openRandomLixi();
  });

  document.getElementById('close-lixi').addEventListener('click', () => lixiDialog.close());
  document.getElementById('btn-lixi-again').addEventListener('click', () => openRandomLixi());

  // Fallback light-dismiss on backdrop click for browsers without closedby="any"
  lixiDialog.addEventListener('click', (e) => {
    if (e.target === lixiDialog) lixiDialog.close();
  });

  // =========================
  // 6. MINI-GAME 2: GIEO QUẺ 2027
  // =========================
  const FORTUNES = [
    {
      rank: 'ĐẠI CÁT',
      name: 'Quẻ Kim Long Xuất Hải',
      money: 'Tiền bạc rủng rỉnh, có khoản thưởng hoặc cơ hội thu nhập bất ngờ giữa năm.',
      career: 'Bứt phá rõ rệt, dễ được tin tưởng giao dự án lớn hoặc thăng tiến.',
      love: 'Đào hoa nở rộ, người độc thân dễ gặp người hợp tần số; người có đôi thêm gắn kết.',
      health: 'Năng lượng tràn đầy — chỉ cần nhớ ngủ đủ giấc và uống đủ nước!',
    },
    {
      rank: 'THƯỢNG CÁT',
      name: 'Quẻ Xuân Hoa Khai Nở',
      money: 'Ổn định và tăng đều, biết cách tích lũy nên cuối năm dư dả đáng kể.',
      career: 'Gặp đồng đội ăn ý, học thêm kỹ năng mới giúp công việc nhẹ nhàng hơn hẳn.',
      love: 'Ấm áp, bình yên, nhiều chuyến đi chơi đáng nhớ cùng người thân thương.',
      health: 'Tinh thần thư thái, rất hợp bắt đầu một thói quen thể thao mới.',
    },
    {
      rank: 'ĐẠI CÁT',
      name: 'Quẻ Thuận Buồm Xuôi Gió',
      money: 'Đầu tư vào bản thân sinh lời cực mạnh, tài lộc vượng nhất vào mùa thu.',
      career: 'Ý tưởng sáng tạo liên tục, dám thử cái mới sẽ thắng lớn.',
      love: 'Chân thành mang lại quả ngọt, nhận được nhiều sự quan tâm bất ngờ.',
      health: 'Rất tốt, hạn chế thức khuya lướt điện thoại là hoàn hảo 10/10.',
    },
    {
      rank: 'TRUNG THƯỢNG CÁT',
      name: 'Quẻ An Khang Phúc Lộc',
      money: 'Không lo thiếu thốn, cứ bình tĩnh làm chắc từng bước là tiền tự tìm tới.',
      career: 'Nửa đầu năm tích lũy lực, nửa cuối năm thu hoạch rực rỡ.',
      love: 'Gia đạo hòa thuận, bạn bè luôn sẵn sàng hỗ trợ khi cần.',
      health: 'Cơ thể khỏe khoắn, tâm trí lạc quan giúp giải quyết mọi áp lực nhẹ tênh.',
    },
  ];

  const fortuneTube = document.getElementById('fortune-tube');
  const fortuneResult = document.getElementById('fortune-result');
  const btnDrawFortune = document.getElementById('btn-draw-fortune');

  function renderFortune(q) {
    fortuneResult.replaceChildren();

    const header = document.createElement('div');
    header.className = 'fortune-header';

    const title = document.createElement('h3');
    title.className = 'fortune-name';
    title.textContent = q.name;

    const rank = document.createElement('span');
    rank.className = 'fortune-rank';
    rank.textContent = q.rank;

    header.append(title, rank);

    const grid = document.createElement('div');
    grid.className = 'fortune-aspects';

    const items = [
      ['💰 Tài Lộc', q.money],
      ['🚀 Sự Nghiệp', q.career],
      ['💖 Tình Duyên', q.love],
      ['🌿 Sức Khỏe', q.health],
    ];

    for (const [label, desc] of items) {
      const box = document.createElement('div');
      box.className = 'aspect-item';
      const strong = document.createElement('strong');
      strong.textContent = label;
      const text = document.createTextNode(desc);
      box.append(strong, text);
      grid.append(box);
    }

    fortuneResult.append(header, grid);
  }

  btnDrawFortune.addEventListener('click', () => {
    fortuneTube.classList.remove('shaking');
    void fortuneTube.offsetWidth;
    fortuneTube.classList.add('shaking');
    btnDrawFortune.disabled = true;

    window.setTimeout(() => {
      const pick = FORTUNES[Math.floor(Math.random() * FORTUNES.length)];
      renderFortune(pick);
      launchBarrage(3);
      btnDrawFortune.disabled = false;
    }, 560);
  });

  // =========================
  // 7. SKY LANTERN WISHES
  // =========================
  const lanternForm = document.getElementById('lantern-form');
  const inputLanternName = document.getElementById('lantern-name');
  const inputLanternWish = document.getElementById('lantern-wish');

  if (!prefersReducedMotion) {
    spawnLantern('Chúc Mừng 2027');
  }

  lanternForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const wishText = inputLanternWish.value.trim();
    if (!wishText) return;
    const nameText = inputLanternName.value.trim();
    const label = nameText ? `${nameText}: ${wishText}` : wishText;

    spawnLantern(label);
    launchRocket();
    inputLanternWish.value = '';
    showToast('🏮 Đèn trời mang điều ước của bạn đang bay lên!');
  });

  // =========================
  // 8. PERSONALIZED CARD & SHARE LINK
  // =========================
  const inputTo = document.getElementById('card-to');
  const inputFrom = document.getElementById('card-from');
  const inputMsg = document.getElementById('card-msg');
  const previewTo = document.getElementById('preview-to-text');
  const previewFrom = document.getElementById('preview-from-text');
  const previewMsg = document.getElementById('preview-msg-text');
  const personalBanner = document.getElementById('personal-banner');
  const heroSubtitle = document.getElementById('hero-subtitle');

  const PRESETS = {
    friend:
      'Chúc bạn hiền năm 2027 tiền vô như nước, tình duyên nở rộ, kèo nào cũng đi không bao giờ bùng!',
    family:
      'Chúc gia đình mình năm mới 2027 dồi dào sức khỏe, an khang thịnh vượng, lúc nào cũng tràn ngập tiếng cười!',
    love:
      'Cảm ơn vì đã đồng hành trong 2026. Chúc chúng ta năm 2027 thật nhiều hạnh phúc, bình an và thêm nhiều kỷ niệm đẹp!',
    work:
      'Chúc năm mới 2027 công việc hanh thông, KPI vượt mốc, thưởng Tết rủng rỉnh và luôn giữ vững năng lượng tích cực!',
  };

  function syncPreview() {
    previewTo.textContent = inputTo.value.trim() || 'Bạn Hiền';
    previewFrom.textContent = inputFrom.value.trim() || 'Người bạn dễ thương';
    previewMsg.textContent =
      inputMsg.value.trim() ||
      'Chúc năm mới 2027 sức khỏe dồi dào, tiền vô như nước, mọi dự định đều thành công rực rỡ!';
  }

  [inputTo, inputFrom, inputMsg].forEach((el) => el.addEventListener('input', syncPreview));

  document.querySelectorAll('.chip[data-preset]').forEach((chip) => {
    chip.addEventListener('click', () => {
      const key = chip.dataset.preset;
      if (PRESETS[key]) {
        inputMsg.value = PRESETS[key];
        syncPreview();
      }
    });
  });

  function buildShareUrl() {
    const url = new URL(window.location.href);
    url.search = '';
    const to = inputTo.value.trim();
    const from = inputFrom.value.trim();
    const msg = inputMsg.value.trim();
    if (to) url.searchParams.set('to', to);
    if (from) url.searchParams.set('from', from);
    if (msg) url.searchParams.set('msg', msg);
    return url.toString();
  }

  function applyPersonalizationFromUrl() {
    const params = new URLSearchParams(window.location.search);
    const to = params.get('to')?.trim();
    const from = params.get('from')?.trim();
    const msg = params.get('msg')?.trim();

    if (to) inputTo.value = to;
    if (from) inputFrom.value = from;
    if (msg) inputMsg.value = msg;
    syncPreview();

    if (to || from || msg) {
      const who = to ? `Gửi ${to}` : 'Lời chúc đặc biệt';
      const sender = from ? ` — từ ${from}` : '';
      personalBanner.textContent = `💌 ${who}${sender}`;
      personalBanner.hidden = false;
      if (msg) {
        heroSubtitle.textContent = msg;
      }
    }
  }

  applyPersonalizationFromUrl();

  document.getElementById('btn-copy-link').addEventListener('click', async () => {
    const shareUrl = buildShareUrl();
    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast('🔗 Đã sao chép link thiệp! Gửi cho bạn bè ngay nhé.');
    } catch {
      window.prompt('Sao chép link thiệp của bạn:', shareUrl);
    }
  });

  document.getElementById('btn-preview-link').addEventListener('click', () => {
    const shareUrl = buildShareUrl();
    window.history.replaceState({}, '', shareUrl);
    applyPersonalizationFromUrl();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    launchBarrage(6);
    showToast('✨ Đã áp dụng lời chúc lên trang chính!');
  });

  // =========================
  // 9. TOAST HELPER
  // =========================
  const toastEl = document.getElementById('toast');
  let toastTimer = null;

  function showToast(message) {
    toastEl.textContent = message;
    toastEl.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      toastEl.hidden = true;
    }, 3000);
  }
})();

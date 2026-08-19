(() => {
  const canvases = document.querySelectorAll('[data-ambient]');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

  const palette = {
    ink: 'oklch(.10 0 0)',
    white: 'oklch(.98 0 0)',
    green: 'oklch(.78 .18 140)',
    deepGreen: 'oklch(.36 .10 140)',
    cyan: 'oklch(.78 .15 210)',
    blue: 'oklch(.58 .18 252)',
    orange: 'oklch(.72 .18 48)'
  };

  const init = (canvas) => {
    const host = canvas.parentElement;
    const ctx = canvas.getContext('2d', { alpha: true, desynchronized: true });
    const mode = canvas.dataset.ambient;
    let width = 1;
    let height = 1;
    let dpr = 1;
    let frame = 0;
    let active = true;
    let pointerX = 0;
    let pointerY = 0;
    let targetX = 0;
    let targetY = 0;
    let wonderCanvas;
    let wonderCtx;
    let wonderImage;
    let wonderGridWidth = 0;
    let wonderGridHeight = 0;
    let lastWonderFrame = -Infinity;

    const resize = () => {
      const rect = host.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      dpr = Math.min(devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      draw(0);
    };

    const clear = () => ctx.clearRect(0, 0, width, height);

    const wonderPalette = [
      [3, 28, 38],
      [27, 108, 168],
      [90, 210, 244],
      [234, 249, 255]
    ];

    const smoothstep = (a, b, value) => {
      const x = Math.max(0, Math.min(1, (value - a) / (b - a)));
      return x * x * (3 - 2 * x);
    };

    const mix = (a, b, amount) => a + (b - a) * amount;

    const plasmaValue = (x, y, time) => {
      const speed = time * .00018;
      const zoom = 2.55;
      const px = (x - .5) * zoom;
      const py = (y - .5) * zoom;
      const primary = Math.sin(px * 3.1 + speed * 1.15 + Math.sin(py * 2.3 - speed) * 1.2);
      const secondary = Math.sin(py * 3.7 - speed * .8 + Math.cos(px * 2.1 + speed * .6));
      const detail = Math.sin((px + py) * 5.2 + speed * 1.45) * .35;
      const ripple = Math.sin(Math.hypot(px + .35, py - .15) * 7.2 - speed * 1.25) * .24;
      const wave = Math.sin(y * 10 - speed * 1.8) * .12;
      let value = .5 + (primary + secondary + detail + ripple) * .16 + wave;
      value += (Math.sin((x * 173 + y * 97 + 1) * 12.9898) * 43758.5453 % 1) * .018;
      value = (value - .5) * 1.15 + .5 + 12 / 255;
      value *= .24 + .76 * smoothstep(.18, 1.05, x + y * .28);
      return Math.max(0, Math.min(1, value));
    };

    const plasmaColor = (value) => {
      const scaled = value * (wonderPalette.length - 1);
      const index = Math.min(wonderPalette.length - 2, Math.floor(scaled));
      const amount = scaled - index;
      return wonderPalette[index].map((channel, channelIndex) =>
        Math.round(mix(channel, wonderPalette[index + 1][channelIndex], amount))
      );
    };

    const ensureWonder = (cellSize) => {
      const nextWidth = Math.max(1, Math.ceil(width / cellSize));
      const nextHeight = Math.max(1, Math.ceil(height / cellSize));
      if (nextWidth === wonderGridWidth && nextHeight === wonderGridHeight) return;
      wonderGridWidth = nextWidth;
      wonderGridHeight = nextHeight;
      wonderCanvas = document.createElement('canvas');
      wonderCanvas.width = wonderGridWidth;
      wonderCanvas.height = wonderGridHeight;
      wonderCtx = wonderCanvas.getContext('2d', { alpha: false });
      wonderImage = wonderCtx.createImageData(wonderGridWidth, wonderGridHeight);
    };

    const renderPlasmaSource = (time, cellSize) => {
      ensureWonder(cellSize);
      const data = wonderImage.data;
      for (let y = 0; y < wonderGridHeight; y += 1) {
        for (let x = 0; x < wonderGridWidth; x += 1) {
          const value = plasmaValue(x / wonderGridWidth, y / wonderGridHeight, time);
          const color = plasmaColor(value);
          const offset = (y * wonderGridWidth + x) * 4;
          data[offset] = color[0];
          data[offset + 1] = color[1];
          data[offset + 2] = color[2];
          data[offset + 3] = 255;
        }
      }
      wonderCtx.putImageData(wonderImage, 0, 0);
    };

    const wonderVignette = (intensity = .38) => {
      const vignette = ctx.createRadialGradient(width * .5, height * .46, Math.min(width, height) * .2, width * .5, height * .46, Math.max(width, height) * .72);
      vignette.addColorStop(0, 'oklch(.03 0 0 / 0)');
      vignette.addColorStop(1, `oklch(.03 0 0 / ${intensity})`);
      ctx.fillStyle = vignette;
      ctx.fillRect(0, 0, width, height);
    };

    const wonderPixel = (time) => {
      renderPlasmaSource(time, 4);
      ctx.fillStyle = 'oklch(.12 .045 215)';
      ctx.fillRect(0, 0, width, height);
      ctx.save();
      ctx.globalAlpha = .9;
      ctx.imageSmoothingEnabled = true;
      ctx.filter = 'blur(12px)';
      ctx.drawImage(wonderCanvas, -18, -18, width + 36, height + 36);
      ctx.restore();
      ctx.save();
      ctx.globalAlpha = .25;
      ctx.globalCompositeOperation = 'screen';
      ctx.filter = 'blur(9px)';
      ctx.drawImage(wonderCanvas, 0, 0, width, height);
      ctx.restore();
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(wonderCanvas, 0, 0, width, height);
      ctx.restore();
      wonderVignette();
    };

    const wonderHexdump = (time, studioVariant = false) => {
      const cellSize = width < 600 ? 11 : 13;
      renderPlasmaSource(time, cellSize);
      ctx.fillStyle = 'oklch(.055 0 0)';
      ctx.fillRect(0, 0, width, height);
      ctx.save();
      ctx.globalAlpha = .22;
      ctx.imageSmoothingEnabled = true;
      ctx.filter = 'blur(14px)';
      ctx.drawImage(wonderCanvas, 0, 0, width, height);
      ctx.restore();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `600 ${Math.max(7, cellSize - 4)}px Jura, sans-serif`;
      const data = wonderImage.data;
      for (let y = 0; y < wonderGridHeight; y += 1) {
        for (let x = 0; x < wonderGridWidth; x += 1) {
          const offset = (y * wonderGridWidth + x) * 4;
          const luminance = (data[offset] * .2126 + data[offset + 1] * .7152 + data[offset + 2] * .0722) / 255;
          const digit = Math.min(15, Math.floor(luminance * 16)).toString(16).toUpperCase();
          const pulse = .32 + luminance * .34 + Math.sin(time * .002 + x * .25 + y * .18) * .09;
          ctx.fillStyle = studioVariant
            ? luminance > .7
              ? `oklch(.82 .18 140 / ${pulse})`
              : `oklch(.55 .13 142 / ${Math.max(.09, pulse * .68)})`
            : luminance > .7
              ? `oklch(.72 .20 248 / ${pulse})`
              : `oklch(.53 .18 255 / ${Math.max(.09, pulse * .68)})`;
          ctx.fillText(digit, (x + .5) * cellSize, (y + .5) * cellSize);
        }
      }
      wonderVignette(.58);
    };

    const contour = (time) => {
      const size = Math.min(width, height);
      const cx = width * .78 + pointerX * 22;
      const cy = height * .45 + pointerY * 16;
      ctx.lineWidth = 1;
      for (let ring = 0; ring < 8; ring += 1) {
        const radius = size * (.12 + ring * .075);
        ctx.beginPath();
        for (let step = 0; step <= 96; step += 1) {
          const angle = step / 96 * Math.PI * 2;
          const drift = Math.sin(angle * 3 + time * .00028 + ring * .7) * 9
            + Math.sin(angle * 5 - time * .00018) * 4;
          const x = cx + Math.cos(angle) * (radius + drift);
          const y = cy + Math.sin(angle) * (radius * .72 + drift);
          step ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        }
        ctx.strokeStyle = `oklch(.10 0 0 / ${.08 + ring * .014})`;
        ctx.stroke();
      }
      const angle = time * .00032;
      const radius = size * .345;
      const x = cx + Math.cos(angle) * radius;
      const y = cy + Math.sin(angle) * radius * .72;
      ctx.fillStyle = palette.green;
      ctx.fillRect(x - 6, y - 6, 12, 12);
    };

    const signal = (time) => {
      const base = height * .58;
      ctx.lineWidth = 1.15;
      for (let line = 0; line < 30; line += 1) {
        ctx.beginPath();
        for (let x = -40; x <= width + 40; x += 14) {
          const lift = Math.sin(x * .006 + time * .00034 + line * .17) * (28 + line * .8);
          const fold = Math.sin(x * .012 - time * .00016 + line * .31) * 15;
          const y = base + line * 8 + lift + fold + pointerY * 18;
          x === -40 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        }
        const cyanLine = line % 7 === 0;
        ctx.strokeStyle = cyanLine
          ? 'oklch(.63 .20 255 / .30)'
          : `oklch(.83 .18 140 / ${.055 + line * .003})`;
        ctx.stroke();
      }
      const scanX = (time * .075) % (width + 220) - 110;
      const scan = ctx.createLinearGradient(scanX - 90, 0, scanX + 90, 0);
      scan.addColorStop(0, 'oklch(.83 .18 140 / 0)');
      scan.addColorStop(.5, 'oklch(.83 .18 140 / .08)');
      scan.addColorStop(1, 'oklch(.83 .18 140 / 0)');
      ctx.fillStyle = scan;
      ctx.fillRect(scanX - 90, 0, 180, height);
    };

    const poster = (time) => {
      const items = 8;
      for (let i = 0; i < items; i += 1) {
        const phase = time * (.00011 + i * .000006) + i * 1.7;
        const x = width * (.08 + (i % 4) * .27) + Math.sin(phase) * 34 + pointerX * (8 + i);
        const y = height * (.12 + Math.floor(i / 4) * .56) + Math.cos(phase * 1.3) * 30;
        const w = 70 + (i % 3) * 38;
        const h = 44 + ((i + 1) % 3) * 34;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(Math.sin(phase) * .12);
        ctx.lineWidth = 2;
        ctx.strokeStyle = i % 3 === 0 ? 'oklch(.72 .18 48 / .55)' : 'oklch(.09 0 0 / .22)';
        ctx.strokeRect(-w / 2, -h / 2, w, h);
        if (i === 1 || i === 6) {
          ctx.fillStyle = 'oklch(.97 0 0 / .16)';
          ctx.fillRect(-w / 2, -h / 2, w, h);
        }
        ctx.restore();
      }
      ctx.beginPath();
      ctx.moveTo(0, height * .73);
      ctx.bezierCurveTo(width * .28, height * .62, width * .55, height * .88, width, height * .69);
      ctx.strokeStyle = 'oklch(.09 0 0 / .26)';
      ctx.lineWidth = 2;
      ctx.stroke();
    };

    const precision = (time) => {
      ctx.lineWidth = 1;
      for (let i = 0; i < 9; i += 1) {
        const y = height * (.2 + i * .075);
        ctx.beginPath();
        ctx.moveTo(-20, y);
        ctx.bezierCurveTo(
          width * .28, y + Math.sin(time * .00018 + i) * 30,
          width * .68, y - Math.cos(time * .00016 + i * .7) * 46,
          width + 20, y + Math.sin(time * .0002 + i) * 20
        );
        ctx.strokeStyle = `oklch(.36 .10 140 / ${.035 + i * .012})`;
        ctx.stroke();
      }
      const travel = (time * .00005) % 1;
      const x = width * travel;
      const y = height * (.54 + Math.sin(travel * Math.PI * 3) * .08);
      ctx.strokeStyle = 'oklch(.48 .18 252 / .32)';
      ctx.beginPath();
      ctx.moveTo(x - 18, y);
      ctx.lineTo(x + 18, y);
      ctx.moveTo(x, y - 18);
      ctx.lineTo(x, y + 18);
      ctx.stroke();
      ctx.fillStyle = palette.blue;
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fill();
    };

    const protocol = (time) => {
      const columns = width < 600 ? 5 : 8;
      const rows = 4;
      const points = [];
      for (let row = 0; row < rows; row += 1) {
        for (let col = 0; col < columns; col += 1) {
          const phase = row * .8 + col * .55;
          points.push({
            x: width * (.06 + col / (columns - 1) * .88) + Math.sin(time * .00016 + phase) * 14 + pointerX * 10,
            y: height * (.18 + row / (rows - 1) * .64) + Math.cos(time * .00013 + phase) * 18 + pointerY * 8
          });
        }
      }
      ctx.lineWidth = 1;
      for (let row = 0; row < rows; row += 1) {
        ctx.beginPath();
        for (let col = 0; col < columns; col += 1) {
          const point = points[row * columns + col];
          col ? ctx.lineTo(point.x, point.y) : ctx.moveTo(point.x, point.y);
        }
        ctx.strokeStyle = row % 2 ? 'oklch(.78 .15 210 / .11)' : 'oklch(.82 .18 140 / .12)';
        ctx.stroke();
      }
      points.forEach((point, index) => {
        if (index % 3) return;
        ctx.fillStyle = index % 2 ? 'oklch(.78 .15 210 / .42)' : 'oklch(.82 .18 140 / .48)';
        ctx.fillRect(point.x - 2, point.y - 2, 4, 4);
      });
      const scanY = (time * .06) % (height + 100) - 50;
      ctx.strokeStyle = 'oklch(.82 .18 140 / .28)';
      ctx.beginPath();
      ctx.moveTo(0, scanY);
      ctx.lineTo(width, scanY);
      ctx.stroke();
    };

    const draw = (time) => {
      clear();
      pointerX += (targetX - pointerX) * .035;
      pointerY += (targetY - pointerY) * .035;
      if (mode === 'contour') contour(time);
      if (mode === 'signal') signal(time);
      if (mode === 'poster') poster(time);
      if (mode === 'precision') precision(time);
      if (mode === 'protocol') protocol(time);
      if (mode === 'wonder-pixel') wonderPixel(time);
      if (mode === 'wonder-hexdump') wonderHexdump(time);
      if (mode === 'wonder-hexdump-studio') wonderHexdump(time, true);
    };

    const loop = (time) => {
      const isWonder = mode === 'wonder-pixel' || mode === 'wonder-hexdump' || mode === 'wonder-hexdump-studio';
      if (active && (!isWonder || time - lastWonderFrame >= 32)) {
        draw(time);
        lastWonderFrame = time;
      }
      frame = requestAnimationFrame(loop);
    };

    const start = () => {
      cancelAnimationFrame(frame);
      if (reduceMotion.matches) {
        draw(0);
      } else {
        frame = requestAnimationFrame(loop);
      }
    };

    host.addEventListener('pointermove', (event) => {
      const rect = host.getBoundingClientRect();
      targetX = (event.clientX - rect.left) / rect.width - .5;
      targetY = (event.clientY - rect.top) / rect.height - .5;
    }, { passive: true });
    host.addEventListener('pointerleave', () => { targetX = 0; targetY = 0; }, { passive: true });
    new ResizeObserver(resize).observe(host);
    new IntersectionObserver(([entry]) => { active = entry.isIntersecting; }, { threshold: .01 }).observe(host);
    reduceMotion.addEventListener('change', start);
    resize();
    start();
  };

  canvases.forEach(init);
})();

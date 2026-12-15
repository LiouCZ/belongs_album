(function () {
  const opening = document.querySelector(".philosophy-opening");
  const portrait = document.querySelector(".brand-illustration");
  const sketch = document.querySelector(".story-sketch");
  const introduction = document.querySelector(".philosophy-introduction");
  const hosts = [...document.querySelectorAll(".story-ornament")];
  if (!opening || !portrait || !sketch || !introduction || hosts.length !== 2) return;
  const canvases = hosts.map((host) => {
    const canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    host.append(canvas);
    return canvas;
  });
  const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

  function curve(start, segments) {
    const points = [{ ...start, distance: 0 }];
    let from = start;
    for (const [a, b, end] of segments) {
      for (let step = 1; step <= 80; step += 1) {
        const t = step / 80;
        const u = 1 - t;
        const x = u ** 3 * from.x + 3 * u * u * t * a.x + 3 * u * t * t * b.x + t ** 3 * end.x;
        const y = u ** 3 * from.y + 3 * u * u * t * a.y + 3 * u * t * t * b.y + t ** 3 * end.y;
        const previous = points[points.length - 1];
        points.push({ x, y, distance: previous.distance + Math.hypot(x - previous.x, y - previous.y) });
      }
      from = end;
    }
    return { points, length: points[points.length - 1].distance };
  }

  function pointAt(path, distance) {
    const points = path.points;
    let low = 1;
    let high = points.length - 1;
    while (low < high) {
      const middle = Math.floor((low + high) / 2);
      if (points[middle].distance < distance) low = middle + 1;
      else high = middle;
    }
    const a = points[low - 1];
    const b = points[low];
    const length = b.distance - a.distance || 1;
    const t = clamp((distance - a.distance) / length, 0, 1);
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, tx: (b.x - a.x) / length, ty: (b.y - a.y) / length };
  }

  // A single chased link, drawn at print resolution and reused along the curve.
  // The opposing hooks taper at the tips and meet around a pierced teardrop.
  function silverLink(texture) {
    const tile = document.createElement('canvas');
    tile.width = 360;
    tile.height = 480;
    const ctx = tile.getContext('2d');
    ctx.scale(4, 4);
    ctx.translate(0, 60);
    const hook = new Path2D('M62 0 C83 -15 77 -42 58 -51 C37 -62 15 -48 13 -26 C23 -45 40 -50 54 -40 C67 -31 67 -13 52 0 Z');
    const drop = new Path2D('M0 0 C24 -2 39 -13 53 -12 Q66 -11 72 0 Q66 11 53 12 C39 13 24 2 0 0 Z M20 0 C36 -1 53 -13 60 0 C53 13 36 1 20 0 Z');
    const metal = ctx.createLinearGradient(10, -45, 76, -12);
    for (const [stop, color] of [[0, '#535958'], [.18, '#e6e1d4'], [.35, '#fffdf4'], [.55, '#999e97'], [.8, '#eee8d7'], [1, '#737970']]) {
      metal.addColorStop(stop, color);
    }
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    function chase(shape) {
      ctx.strokeStyle = '#242c2e';
      ctx.lineWidth = 2.6;
      ctx.stroke(shape);
      ctx.fillStyle = metal;
      ctx.fill(shape, 'evenodd');
    }
    for (const side of [1, -1]) {
      ctx.save();
      ctx.scale(1, side);
      chase(hook);
      ctx.strokeStyle = '#fffcee';
      ctx.lineWidth = 2;
      ctx.stroke(new Path2D('M18 -36 C35 -63 79 -55 72 -19'));
      ctx.strokeStyle = '#495053';
      ctx.stroke(new Path2D('M28 -43 C51 -53 75 -25 54 -2'));
      ctx.restore();
    }
    chase(drop);
    ctx.strokeStyle = '#fff9e8';
    ctx.lineWidth = 1.8;
    ctx.stroke(new Path2D('M9 0 C34 -3 52 -21 67 -3 M37 4 Q53 11 59 2'));
    // Let the photographed silver texture break up the polished edges only.
    ctx.globalCompositeOperation = 'source-atop';
    ctx.globalAlpha = .26;
    ctx.drawImage(texture, -3, -65, 92, 124);
    return tile;
  }

  function desktopSpine(scene, left, gap, width) {
    const h = scene.height;
    // Follow the sketch margin, then taper into the whitespace under the quote.
    return curve({ x: left - gap * .43, y: width / 2 + 10 }, [
      [{ x: left - gap * 1.08, y: h * .18 }, { x: left - gap * .03, y: h * .32 }, { x: left - gap * .51, y: h * .52 }],
      [{ x: left - gap * .88, y: h * .68 }, { x: left - gap * .92, y: h - 108 }, { x: left - gap * .34, y: h - 55 }],
      [{ x: left + 65, y: h + 12 }, { x: left + 220, y: h - 106 }, { x: left + 394, y: h - 65 }],
      [{ x: left + 496, y: h - 41 }, { x: left + 554, y: h - 30 }, { x: left + 648, y: h - 76 }],
    ]);
  }

  function infinityPath(scene, width) {
    const h = scene.height;
    const x = scene.width / 2;
    const y = h / 2;
    const a = Math.min(x - width * .62 - 9, 232);
    const b = Math.min(h / 2 - width * .58 - 6, a * .39);
    const loopStart = { x: x - a, y };
    // Four mirrored arcs meet tangentially, with two passes through the centre.
    const turn = 1.44 * b;
    const slope = 1.2 * b;
    const mid = { x, y };
    const path = curve(loopStart, [
      [{ x: x - a, y: y + turn }, { x: x - a * .53, y: y + slope }, mid],
      [{ x: x + a * .53, y: y - slope }, { x: x + a, y: y - turn }, { x: x + a, y }],
      [{ x: x + a, y: y + turn }, { x: x + a * .53, y: y + slope }, mid],
      [{ x: x - a * .53, y: y - slope }, { x: x - a, y: y - turn }, loopStart],
    ]);
    const crossings = path.points.filter(p => p.x === x && p.y === y);
    return {
      ...path, crossing: crossings[1].distance,
      turn: (crossings[0].distance + crossings[1].distance) / 2,
    };
  }

  function drawBones(context, image, path, width, progress) {
    const aspect = image.width / image.height;
    const thickness = (t) => width * (1 - .8 * Math.pow(t, 1.26));
    const end = path.length;
    const front = progress * (end + width * .55);
    const bridgeStart = path.crossing == null ? Infinity : path.crossing - width;
    let bridged = false;
    // The tip of one teardrop seats in the previous link's shoulders.
    let distance = width * aspect / 2;
    while (distance < Math.min(front, end)) {
      if (!bridged && front > bridgeStart && distance >= path.turn) {
        // Cut a narrow channel through the lower strand before laying the upper links.
        context.save();
        context.globalCompositeOperation = 'destination-out';
        context.lineWidth = thickness(path.crossing / path.length) + 4;
        context.lineCap = 'round';
        context.beginPath();
        for (let d = bridgeStart; d <= Math.min(front, path.crossing + width); d += 1) {
          const p = pointAt(path, d);
          context.lineTo(p.x, p.y);
        }
        context.stroke();
        context.restore();
        bridged = true;
      }
      const height = thickness(distance / path.length);
      const unitWidth = height * aspect;
      const reveal = smooth((front - distance) / unitWidth);
      const point = pointAt(path, distance);
      // A bend travels along the newest joints and settles behind the tip.
      const phase = (front - distance) / width;
      const wave = Math.sin(phase * 1.55) * Math.exp(-phase * .36) * (1 - smooth((progress - .8) / .2));
      const shift = height * .09 * wave;
      context.save();
      context.globalAlpha = reveal;
      context.translate(point.x - point.ty * shift, point.y + point.tx * shift);
      context.rotate(Math.atan2(point.ty, point.tx) - .09 * wave);
      context.drawImage(image, -unitWidth / 2, -height / 2, unitWidth, height);
      context.restore();
      const nextHeight = thickness(Math.min(1, (distance + unitWidth * .78) / path.length));
      distance += (height + nextHeight) * .5 * aspect * .78;
    }
  }

  const smooth = (t) => {
    const x = clamp(t, 0, 1);
    return x * x * (3 - 2 * x);
  };

  // Draw by distance so even a tight spiral unwinds at a steady speed.
  function trace(ctx, path, progress, width, color) {
    if (progress <= 0) return;
    const distance = path.length * Math.min(progress, 1);
    const end = pointAt(path, distance);
    ctx.beginPath();
    ctx.moveTo(path.points[0].x, path.points[0].y);
    for (const point of path.points) {
      if (point.distance >= distance) break;
      ctx.lineTo(point.x, point.y);
    }
    ctx.lineTo(end.x, end.y);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }

  // From the petiole notch to the crown. Each pair describes a curved
  // valley and a sharp tooth. The five lobes share a single continuous edge.
  const margin = [
    [0, .21, .28, .16], [.22, .14, .43, .12], [.37, .09, .55, .055],
    [.49, .02, .67, -.04], [.61, -.065, .79, -.22], [.71, -.2, .75, -.32],
    [.61, -.28, .49, -.38], [.6, -.4, .71, -.54], [.62, -.51, .7, -.66],
    [.63, -.61, .655, -.79], [.54, -.72, .5, -.77], [.48, -.71, .29, -.6],
    [.36, -.74, .3, -.89], [.26, -.81, .17, -.99], [.135, -.93, 0, -1.105],
  ];

  function drawLeaf(ctx, size, age, index) {
    if (age <= 0) return;
    const length = smooth(age / .67);
    const open = smooth((age - .1) / .68);
    const hand = index % 2 ? -1 : 1;
    ctx.save();
    ctx.globalAlpha = smooth(age / .24);
    ctx.rotate(hand * (.35 * (1 - open) - .055 * Math.sin(age * Math.PI)));
    ctx.scale(.09 + .91 * open, .04 + .96 * length);
    const half = (side) => {
      const spread = .6 + .4 * smooth((age - (side === hand ? .24 : .13)) / .54);
      const x = side * size * spread * (1 + side * hand * .035);
      return margin.map(([a, b, c, d]) => [x * a, size * b, x * c, size * (d + .05 * side * c)]);
    };
    const left = half(-1);
    const right = half(1);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    for (const segment of left) ctx.quadraticCurveTo(...segment);
    for (let i = right.length - 1; i >= 0; i -= 1) {
      const [, , x, y] = right[i - 1] || [0, 0, 0, 0];
      ctx.quadraticCurveTo(right[i][0], right[i][1], x, y);
    }
    ctx.closePath();
    const wash = ctx.createLinearGradient(-size * .72, -size * .25, size * .68, -size * .58);
    wash.addColorStop(0, '#dce6c866');
    wash.addColorStop(.36, '#a1b99a44');
    wash.addColorStop(.53, '#597d6b99');
    wash.addColorStop(.82, '#bdcfaf66');
    wash.addColorStop(1, '#f4f1ea55');
    ctx.fillStyle = wash;
    ctx.fill();
    ctx.strokeStyle = '#e2e7d5';
    ctx.lineWidth = size > 44 ? 1.15 : .9;
    ctx.stroke();
    ctx.clip();

    // Five ribs with feathered cuts, like a burin lifting off the silver.
    const ribs = [[0, -1.1], [-.65, -.76], [.65, -.73], [-.78, -.24], [.79, -.18]];
    for (const [i, [x, y]] of ribs.entries()) {
      const reveal = smooth((age - .11 - i * .055) / .49);
      const angle = Math.atan2(y, x);
      const reach = Math.hypot(x, y) * size;
      const bow = (i % 2 ? 1 : -1) * size * .065;
      ctx.save();
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(reach * reveal / 2, bow * reveal, reach * reveal, 2 * bow * reveal * (1 - reveal));
      ctx.strokeStyle = i ? '#e2e9d6da' : '#fff9e9';
      ctx.lineWidth = i ? .8 : 1.15;
      ctx.stroke();
      const cuts = size < 36 ? 3 : 5;
      for (let k = 0; k < cuts; k += 1) {
        const t = .22 + k * .62 / cuts;
        const detail = smooth((age - .35 - t * .4) / .31);
        if (!detail) continue;
        const base = 2 * bow * t * (1 - t);
        for (const side of [-1, 1]) {
          const span = size * (.31 - .13 * t) * detail;
          ctx.beginPath();
          ctx.moveTo(t * reach, base);
          ctx.quadraticCurveTo(t * reach + span * .67, base + side * span * .28,
            t * reach + span * .85, base + side * span);
          ctx.lineWidth = .55;
          ctx.strokeStyle = side === hand ? '#f5f0dcb5' : '#e6eedb80';
          ctx.stroke();
        }
      }
      ctx.restore();
    }
    ctx.restore();
  }

  function drawCurl(ctx, origin, radius, side, age) {
    if (age <= 0) return;
    ctx.save();
    ctx.translate(origin.x, origin.y);
    ctx.rotate(Math.atan2(origin.ty, origin.tx));
    ctx.scale(radius, radius * side);
    // The tip coils inward while the root follows the direction of the shoot.
    const curl = new Path2D('M0 0 C1 .08 1.45 2.1 2.85 1.86 C4.62 1.55 4.02 -.74 2.72 -.32 C1.62 .04 2.2 1.32 2.96 .97 C3.4 .76 3.22 .25 2.93 .36');
    ctx.strokeStyle = '#dbe4ccea';
    ctx.lineCap = 'round';
    ctx.lineWidth = .95 / radius;
    ctx.setLineDash([13 * smooth(age), 15]);
    ctx.stroke(curl);
    ctx.restore();
  }

  function drawVine(ctx, path, size, bottom, right, desktop, progress) {
    const shoot = progress / .8;
    const ink = ctx.createLinearGradient(0, 0, desktop ? 0 : ctx.canvas.clientWidth, desktop ? bottom : 0);
    ink.addColorStop(0, '#a4b29a55');
    ink.addColorStop(.18, '#e6e9d2');
    ink.addColorStop(.62, '#bdcfaf');
    ink.addColorStop(1, '#efeeda');
    trace(ctx, path, shoot, desktop ? 1.65 : 1.3, ink);
    if (progress <= 0) return;
    const tip = pointAt(path, path.length * Math.min(1, shoot));
    ctx.save();
    ctx.globalAlpha = smooth(progress * 16) * smooth((.85 - progress) * 12);
    ctx.beginPath();
    ctx.arc(tip.x, tip.y, 1.7, 0, 2 * Math.PI);
    ctx.strokeStyle = '#fff8d9';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();

    // Each petiole sprouts only after the growing tip reaches its node.
    const nodes = desktop ? [.09, .31, .53, .865] : [.135, .425, .71];
    for (const [i, fraction] of nodes.entries()) {
      const age = (progress - fraction * .8) / .29;
      if (age <= 0) continue;
      const p = pointAt(path, path.length * fraction);
      const lower = desktop && i === 3;
      const span = lower ? 29 : size * (desktop ? [.82, 1.08, .94] : [.91, .85, 1])[i];
      const angle = desktop ? [1.05, -1.02, 1.94, -.64][i] : [-.54, 2.7, .48][i];
      const attach = {
        x: p.x + span * (desktop ? [.5, -.5, .42, -.78] : [.3, -.26, .37])[i],
        y: p.y + span * (desktop ? [.5, .58, .45, -.28] : [-.31, .33, -.25])[i],
      };
      if (desktop && !lower) attach.x = clamp(attach.x, right + 15 + span * 1.16, ctx.canvas.clientWidth - 7 - span * 1.16);
      if (lower) attach.y = bottom + 55;
      const branch = curve(p, [[
        { x: p.x + p.tx * span * .4, y: p.y + p.ty * span * .4 },
        { x: attach.x - Math.sin(angle) * span * .28, y: attach.y + Math.cos(angle) * span * .28 }, attach,
      ]]);
      trace(ctx, branch, smooth(age * 4), 1.05, '#e1e7d0');
      ctx.save();
      ctx.translate(attach.x, attach.y);
      ctx.rotate(angle);
      drawLeaf(ctx, span, clamp((age - .24) / .76, 0, 1), i);
      ctx.restore();
    }
    const curls = desktop ? [.16, .39, .59, .81, .955] : [.24, .555, .86];
    for (const [i, fraction] of curls.entries()) {
      const origin = pointAt(path, path.length * fraction);
      const radius = desktop ? (fraction > .8 ? 12 : size * .36) : Math.min(10, path.length * .03);
      drawCurl(ctx, origin, radius, i % 2 ? -1 : 1, (progress - fraction * .8) / .22);
    }
  }

  function prepare(index, anchor, top, bottom, width) {
    const host = hosts[index];
    const canvas = canvases[index];
    const height = Math.max(1, bottom - top);
    Object.assign(host.style, { left: `${-anchor.x}px`, top: `${top - anchor.y}px`, width: `${width}px`, height: `${height}px` });
    const ratio = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(8000000 / (width * height)));
    canvas.width = Math.ceil(width * ratio);
    canvas.height = Math.ceil(height * ratio);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas unavailable");
    context.scale(ratio, ratio);
    context.imageSmoothingQuality = "high";
    const protectedAreas = [sketch, introduction, portrait].map((element) => {
      const box = element.getBoundingClientRect();
      return { x: box.x - 12, y: box.y - top - 12, width: box.width + 24, height: box.height + 24 };
    });
    return { context, top, width, height, protectedAreas };
  }

  function clearContent(scene) {
    const { context, protectedAreas } = scene;
    context.save();
    context.globalCompositeOperation = "destination-out";
    context.fillStyle = "black";
    for (const box of protectedAreas) {
      context.fillRect(box.x, box.y, box.width, box.height);
    }
    context.restore();
  }

  async function load(name) {
    const image = new Image();
    image.src = `assets/brand-story/${name}-cutout.png`;
    await image.decode();
    return image;
  }

  async function initialize() {
    const bone = silverLink(await load("snake-bone"));
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const models = hosts.map((host) => ({ host, progress: 0, elapsed: 0, lastTime: null, visible: false }));
    let frame = 0;
    let layoutFrame = 0;

    function paint(model) {
      const { scene, path, progress } = model;
      scene.context.clearRect(0, 0, scene.width, scene.height);
      if (model === models[0]) drawBones(scene.context, bone, path, model.size, progress);
      else drawVine(scene.context, path, model.size, model.portraitBottom, model.portraitRight, model.desktop, progress);
      clearContent(scene);
    }

    function render() {
      layoutFrame = 0;
      const width = document.documentElement.clientWidth;
      const openingBox = opening.getBoundingClientRect();
      const imageBox = sketch.getBoundingClientRect();
      const portraitBox = portrait.getBoundingClientRect();
      const introBox = introduction.getBoundingClientRect();
      const desktop = width >= 1024;
      const boneScene = prepare(0, openingBox, desktop ? imageBox.y - 16 : introBox.bottom + 12, portraitBox.y - 12, width);
      const vineScene = prepare(1, portraitBox, desktop ? imageBox.y + 72 : portraitBox.bottom + 12, portraitBox.bottom + 100, width);
      const gap = Math.min(imageBox.x - 12, 310);
      const boneWidth = desktop ? clamp(gap * .32, 32, 78) : clamp(width * .098, 32, 47);
      const bonePath = desktop
        ? desktopSpine(boneScene, imageBox.x, gap, boneWidth)
        : infinityPath(boneScene, boneWidth);
      let vinePath;
      let leafSize;
      if (desktop) {
        const right = portraitBox.right;
        const space = Math.min(width - right - 12, 310);
        const figureTop = portraitBox.y - vineScene.top;
        const figureBottom = portraitBox.bottom - vineScene.top;
        vinePath = curve({ x: right + space * 0.55, y: 16 }, [
          [{ x: right + space * 0.9, y: 140 }, { x: right + space * 0.08, y: figureTop - 160 }, { x: right + space * 0.55, y: figureTop + 65 }],
          [{ x: right + space * 0.9, y: figureTop + 190 }, { x: right + space * 0.68, y: figureBottom + 70 }, { x: right + space * 0.14, y: figureBottom + 58 }],
          [{ x: right - 70, y: figureBottom + 15 }, { x: right - 250, y: figureBottom + 78 }, { x: right - 420, y: figureBottom + 45 }],
        ]);
        leafSize = clamp(space * .265, 25, 74);
      } else {
        const v = vineScene.height;
        vinePath = curve({ x: 18, y: v * .54 }, [
          [{ x: width * .19, y: v * .96 }, { x: width * .29, y: v * .31 }, { x: width * .46, y: v * .34 }],
          [{ x: width * .62, y: v * .35 }, { x: width * .7, y: v * .95 }, { x: width - 22, y: v * .41 }],
        ]);
        leafSize = width < 500 ? 32 : 34;
      }
      Object.assign(models[0], { scene: boneScene, path: bonePath, size: boneWidth });
      Object.assign(models[1], {
        scene: vineScene, path: vinePath, size: leafSize, desktop,
        portraitBottom: portraitBox.bottom - vineScene.top,
        portraitRight: portraitBox.right,
      });
      for (const model of models) {
        paint(model);
        model.host.dataset.ornamentState = "ready";
      }
    }

    function schedule() {
      if (!layoutFrame) layoutFrame = requestAnimationFrame(render);
    }

    function scheduleGrowth() {
      if (!frame && !document.hidden && models.some((model) => model.visible && model.progress < 1)) {
        frame = requestAnimationFrame(grow);
      }
    }

    function grow(now) {
      frame = 0;
      for (const model of models) {
        if (!model.visible || model.progress === 1) continue;
        if (model.lastTime === null) model.lastTime = now;
        // Limit large decorative canvases to 30fps; stop scheduling after completion.
        if (now - model.lastTime < 32) continue;
        model.elapsed += now - model.lastTime;
        model.lastTime = now;
        model.progress = clamp(model.elapsed / 5000, 0, 1);
        paint(model);
        if (model.progress === 1) model.host.dataset.growthState = "complete";
      }
      scheduleGrowth();
    }

    let visibility;
    function finish() {
      cancelAnimationFrame(frame);
      frame = 0;
      visibility?.disconnect();
      for (const model of models) {
        model.progress = 1;
        model.elapsed = 5000;
        model.lastTime = null;
        model.host.dataset.growthState = "complete";
        paint(model);
      }
    }

    models.forEach((model) => { model.host.dataset.growthState = "waiting"; });
    render();
    if (motion.matches || !window.IntersectionObserver) finish();
    else {
      visibility = new IntersectionObserver((entries) => {
        for (const entry of entries) {
          const model = models.find((candidate) => candidate.host === entry.target);
          model.visible = entry.isIntersecting;
          model.lastTime = null;
          if (model.visible && model.progress < 1) model.host.dataset.growthState = "growing";
        }
        scheduleGrowth();
      });
      models.forEach((model) => visibility.observe(model.host));
    }
    motion.addEventListener("change", (event) => { if (event.matches) finish(); });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        cancelAnimationFrame(frame);
        frame = 0;
        models.forEach((model) => { model.lastTime = null; });
      } else scheduleGrowth();
    });
    window.addEventListener("resize", schedule, { passive: true });
    if (window.ResizeObserver) {
      const observer = new ResizeObserver(schedule);
      observer.observe(opening);
      observer.observe(portrait);
    }
    document.fonts?.ready.then(schedule);
  }
  initialize().catch(() => hosts.forEach((host) => { host.dataset.ornamentState = "unavailable"; }));
})();

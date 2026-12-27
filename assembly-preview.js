(() => {
  'use strict';

  const stage = document.getElementById('process');
  const sticky = stage.querySelector('.process-sticky');
  const canvas = document.getElementById('preview-canvas');
  const context = canvas.getContext('2d');
  if (!context) return;

  const size = canvas.width;
  const grillStart = .84;
  const grillEnd = .99;
  const grillReveal = document.createElement('canvas');
  grillReveal.width = size;
  grillReveal.height = size;
  const grillContext = grillReveal.getContext('2d');
  const art = 'assets/assembly-preview/';
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const progressBar = document.getElementById('progress');
  const steps = [...stage.querySelectorAll('.steps li')];
  const stageFields = ['stage-label', 'stage-title', 'stage-accent', 'stage-description']
    .map(id => document.getElementById(id));
  const captions = [
    ['ШАУРМА С ГРИЛЯ', 'Шаурма.', 'С пылу с жару.', 'Начинаем с тонкого лаваша, который подрумянится на гриле.'],
    ['НАЧИНКА', 'Сочная', 'начинка.', 'Выкладываем курицу с гриля, свежие томаты и хрустящие овощи.'],
    ['СОУС', 'Щедро', 'с соусом.', 'Добавляем фирменный соус, чтобы каждый укус был сочным.'],
    ['ГРИЛЬ', 'Золотистый', 'лаваш.', 'Заворачиваем лаваш вокруг начинки и подрумяниваем шаурму на гриле.']
  ];

  const clamp = value => Math.max(0, Math.min(1, value));
  function ease(value) {
    const t = clamp(value);
    return t * t * (3 - 2 * t);
  }

  function loadImage(file) {
    const image = new Image();
    image.src = art + file;
    return image.decode().then(() => image);
  }

  // The keyframes share a camera angle. Split the approved storyboard
  // into three square shots so the photography itself stays unwarped.
  function shot(image, index = 0, count = 1) {
    const target = document.createElement('canvas');
    target.width = size;
    target.height = size;
    const width = image.naturalWidth / count;
    const inset = count === 1 ? 0 : 2;
    target.getContext('2d').drawImage(image, width * index + inset, 0,
      width - inset * 2, image.naturalHeight, 0, 0, size, size);
    return target;
  }

  function ingredientLayers(exploded) {
    const cucumberSlices = [
      [.339, .372, .123, .027, -.18],
      [.497, .333, .158, .031, -.13],
      [.658, .341, .112, .029, -.05],
      [.539, .369, .091, .028, .12]
    ];
    function cucumberPath(ctx, left, top) {
      ctx.beginPath();
      cucumberSlices.forEach(([x, y, rx, ry, angle]) => {
        ctx.moveTo((x + rx * Math.cos(angle)) * size - left, (y + rx * Math.sin(angle)) * size - top);
        ctx.ellipse(x * size - left, y * size - top, rx * size, ry * size, angle, 0, Math.PI * 2);
      });
    }
    const specs = [
      { bounds: [.17, .45, .83, .65], landing: .652, start: .025, settle: .245,
        outline: [[.19,.54],[.25,.49],[.43,.46],[.64,.46],[.80,.51],[.82,.57],[.69,.62],[.51,.65],[.28,.63],[.18,.59]] },
      { bounds: [.22, .36, .80, .48], landing: .620, start: .075, settle: .295,
        outline: [[.23,.43],[.37,.39],[.40,.36],[.57,.38],[.65,.38],[.79,.41],[.76,.46],[.58,.48],[.40,.48],[.25,.46]] },
      { bounds: [.20, .28, .81, .435], landing: .597, start: .125, settle: .348,
        outline: [[.21,.34],[.24,.32],[.36,.30],[.53,.285],[.76,.295],[.80,.315],
          [.80,.36],[.73,.395],[.57,.41],[.45,.40],[.31,.43],[.23,.425],[.205,.40]] },
      { bounds: [.15, .19, .84, .36], landing: .565, start: .175, settle: .404,
        outline: [[.16,.29],[.22,.24],[.24,.20],[.41,.21],[.54,.21],[.72,.22],[.80,.21],[.79,.26],[.83,.30],[.78,.33],[.63,.34],[.48,.33],[.30,.35],[.17,.33]] },
      { bounds: [.23, .075, .77, .205], landing: .554, start: .232, settle: .446,
        outline: [[.23,.075],[.77,.075],[.77,.20],[.23,.20]] }
    ];
    const source = exploded.getContext('2d');
    return specs.map(({ bounds, outline, landing, start, settle }) => {
      const [left, top, right, bottom] = bounds.map(value => Math.round(size * value));
      const patch = source.getImageData(left, top, right - left, bottom - top);
      for (let y = 0; y < patch.height; y++) {
        for (let x = 0; x < patch.width; x++) {
          const index = (y * patch.width + x) * 4;
          const value = Math.max(patch.data[index], patch.data[index + 1], patch.data[index + 2]);
          const edge = Math.min(x, y, patch.width - 1 - x, patch.height - 1 - y);
          patch.data[index + 3] = 255 * ease((value - 42) / 61) * clamp(edge / 5);
          const r = patch.data[index], g = patch.data[index + 1], b = patch.data[index + 2];
          const sourceY = (top + y) / size;
          if (start === .125) {
            patch.data[index + 3] = 255 * ease((value - 22) / 40) * clamp(edge / 3);
          }
          // Remove neighbouring tomato fragments above the chicken and below the cucumber.
          const redTomato = r > 90 && r > g * 1.65 && r > b * 1.8;
          if ((start === .025 && sourceY < .49 && redTomato)
              || (start === .125 && redTomato)) patch.data[index + 3] = 0;
        }
      }
      const layer = document.createElement('canvas');
      layer.width = patch.width;
      layer.height = patch.height;
      const layerContext = layer.getContext('2d');
      layerContext.putImageData(patch, 0, 0);
      layerContext.globalCompositeOperation = 'destination-in';
      layerContext.beginPath();
      outline.forEach(([x, y], index) => {
        layerContext[index ? 'lineTo' : 'moveTo'](x * size - left, y * size - top);
      });
      layerContext.closePath();
      if (start === .125) cucumberPath(layerContext, left, top);
      layerContext.fill();
      if (start === .175) {
        layerContext.globalCompositeOperation = 'destination-out';
        cucumberPath(layerContext, left, top);
        layerContext.fill();
      }
      layerContext.globalCompositeOperation = 'source-over';
      return { image: layer, left, top, landing: landing * size, start, settle };
    });
  }

  function drawIngredients(layers, progress) {
    layers.forEach(({ image, left, top, landing, start, settle }, index) => {
      const t = ease((progress - start) / (settle - start));
      const width = image.width * (1 - .09 * t);
      // Keep each ingredient's proportions while it settles onto the lavash.
      const height = image.height * (1 - .09 * t);
      const x = left + (image.width - width) / 2 + Math.sin(t * Math.PI) * (index % 2 ? 6 : -6);
      const y = top + (landing - top) * t;
      context.drawImage(image, x, y, width, height);
    });
  }

  function drawShot(image, alpha = 1) {
    if (alpha <= 0) return;
    context.globalAlpha = alpha;
    context.drawImage(image, 0, 0);
    context.globalAlpha = 1;
  }

  function makeFoldAssets(empty, loaded, finished) {
    const texture = document.createElement('canvas');
    texture.width = 288;
    texture.height = 192;
    texture.getContext('2d').drawImage(empty, size * .25, size * .665, size * .48, size * .145,
      0, 0, texture.width, texture.height);

    const filling = document.createElement('canvas');
    filling.width = size;
    filling.height = size;
    const mask = filling.getContext('2d');
    mask.drawImage(loaded, 0, 0);
    mask.globalCompositeOperation = 'destination-in';
    mask.filter = 'blur(3px)';
    mask.beginPath();
    const outline = [[.166,.714],[.202,.676],[.235,.603],[.31,.576],[.39,.548],
      [.47,.557],[.54,.532],[.63,.547],[.72,.579],[.777,.622],[.779,.654],
      [.82,.68],[.803,.72],[.713,.743],[.603,.761],[.444,.773],[.279,.765],[.19,.751]];
    outline.forEach(([x, y], i) => {
      if (i === 0) mask.moveTo(x * size, y * size);
      else mask.lineTo(x * size, y * size);
    });
    mask.closePath();
    mask.fill();
    const toasted = document.createElement('canvas');
    toasted.width = texture.width;
    toasted.height = texture.height;
    toasted.getContext('2d').drawImage(finished, size * .50, size * .455, size * .37, size * .108,
      0, 0, toasted.width, toasted.height);

    const blendedTexture = document.createElement('canvas');
    blendedTexture.width = texture.width;
    blendedTexture.height = texture.height;
    return { texture, filling, toasted, finished, blendedTexture };
  }

  function foldPoint(along, across, side, curl, closed) {
    const openTaper = Math.sqrt(1 - .84 * (2 * along - 1) ** 2);
    const rolledTaper = 1 - .38 * along ** 8;
    const radius = (.151 - .012 * along) * (openTaper + (rolledTaper - openTaper) * closed);
    const fullAngle = Math.PI * curl;
    const angle = fullAngle * across;
    const arc = curl > .001 ? radius * Math.sin(angle) / curl : radius * Math.PI * across;
    const height = curl > .001 ? radius * (1 - Math.cos(angle)) / curl : 0;
    const frontX = .28 - .012 * closed;
    const rearX = .71 + .158 * closed;
    const frontY = .77 + .023 * closed;
    const rearY = .61 - .082 * closed;
    return {
      x: (frontX + (rearX - frontX) * along + side * arc * .90) * size,
      y: (frontY + (rearY - frontY) * along + side * arc * .39 - height * .74) * size
    };
  }

  function textureTriangle(texture, a, b, c, u, v, du, dv, shade) {
    const xx = (b.x - a.x) / du;
    const xy = (b.y - a.y) / du;
    const yx = (c.x - a.x) / dv;
    const yy = (c.y - a.y) / dv;

    context.save();
    const centerX = (a.x + b.x + c.x) / 3;
    const centerY = (a.y + b.y + c.y) / 3;
    context.beginPath();
    for (const [index, p] of [a, b, c].entries()) {
      // Overlap neighboring triangle edges by a fraction of a pixel.
      const length = Math.hypot(p.x - centerX, p.y - centerY) || 1;
      const x = p.x + (p.x - centerX) * .65 / length;
      const y = p.y + (p.y - centerY) * .65 / length;
      if (index === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    }
    context.closePath();
    context.clip();
    context.transform(xx, xy, yx, yy, a.x - xx * u - yx * v, a.y - xy * u - yy * v);
    context.drawImage(texture, 0, 0);
    context.resetTransform();
    context.fillStyle = shade;
    context.fillRect(0, 0, size, size);
    context.restore();
  }

  function drawLavashSide(texture, side, curl, closed) {
    const lengthDivisions = 10;
    const widthDivisions = 9;
    const du = texture.width / lengthDivisions;
    const dv = texture.height / widthDivisions;
    const mesh = Array.from({ length: lengthDivisions + 1 }, (_, x) =>
      Array.from({ length: widthDivisions + 1 }, (_, y) =>
        foldPoint(x / lengthDivisions, y / widthDivisions, side, curl, closed)));

    for (let x = lengthDivisions - 1; x >= 0; x--) {
      for (let y = 0; y < widthDivisions; y++) {
        const a = mesh[x][y], b = mesh[x + 1][y];
        const c = mesh[x][y + 1], d = mesh[x + 1][y + 1];
        const curve = Math.cos((y + .5) / widthDivisions * Math.PI * curl);
        const darkness = .055 + .19 * (1 - curve) / 2 + (side < 0 ? .045 : 0);
        const shade = `rgba(71,29,6,${darkness})`;
        textureTriangle(texture, a, b, c, x * du, y * dv, du, dv, shade);
        textureTriangle(texture, d, c, b, (x + 1) * du, (y + 1) * dv, -du, -dv, shade);
      }
    }
  }

  function drawOpening(image, left, right, closed, blend) {
    if (blend <= 0) return;
    const divisions = 26;
    const profile = [];
    for (let i = 0; i <= divisions; i++) {
      profile.push(foldPoint(0, i / divisions, -1, left, closed));
    }
    for (let i = divisions; i >= 0; i--) {
      profile.push(foldPoint(0, i / divisions, 1, right, closed));
    }
    const x = Math.min(...profile.map(point => point.x));
    const y = Math.min(...profile.map(point => point.y));
    const width = Math.max(...profile.map(point => point.x)) - x;
    const height = Math.max(...profile.map(point => point.y)) - y;
    if (width < 1 || height < 1) return;

    context.save();
    context.globalAlpha = blend;
    context.beginPath();
    context.moveTo(profile[0].x, profile[0].y);
    for (const point of profile.slice(1)) context.lineTo(point.x, point.y);
    context.closePath();
    context.clip();
    context.fillStyle = '#6e3d25';
    context.fillRect(x, y, width, height);
    // Sample just the filling from the plated photo and project it inside
    // the opening defined by the bread itself. The photo's silhouette never overlays the mesh.
    context.drawImage(image, size * .206, size * .575, size * .219, size * .193,
      x + width * .035, y + height * .025, width * .93, height * .95);
    context.globalAlpha = 1;
    context.strokeStyle = '#ad6f38';
    context.lineWidth = size * .007;
    context.stroke();
    context.restore();
  }

  function drawFold(backdrop, loaded, assets, progress) {
    const seat = ease((progress - .485) / .075);
    const right = ease((progress - .49) / .30);
    const left = ease((progress - .55) / (grillStart - .55));
    const closed = (right + left) / 2;
    const opening = ease((Math.min(left, right) - .70) / .29);
    drawShot(backdrop);
    const shadow = context.createRadialGradient(size * .52, size * .72, 0, size * .52, size * .72, size * .35);
    shadow.addColorStop(0, 'rgba(0,0,0,.7)');
    shadow.addColorStop(1, 'rgba(0,0,0,0)');
    context.fillStyle = shadow;
    context.fillRect(0, 0, size, size);
    const textureContext = assets.blendedTexture.getContext('2d');
    textureContext.drawImage(assets.texture, 0, 0);
    textureContext.globalAlpha = ease((progress - .76) / (grillStart - .76));
    textureContext.drawImage(assets.toasted, 0, 0);
    textureContext.globalAlpha = 1;
    drawLavashSide(assets.blendedTexture, -1, left, closed);
    context.save();
    context.globalAlpha = 1 - opening;
    context.translate(size * (.49 - .09 * closed), size * (.695 - .052 * closed));
    context.rotate(-.27 * closed);
    context.scale(1 - .44 * closed, 1 - .24 * closed);
    context.drawImage(assets.filling, -size * .49, -size * .695);
    context.restore();
    drawLavashSide(assets.blendedTexture, 1, right, closed);
    drawOpening(assets.finished, left, right, closed, opening);
    drawShot(loaded, 1 - seat);
  }

  function drawSteam(seconds, intensity) {
    if (intensity <= 0 || reduceMotion.matches) return;
    context.save();
    context.globalCompositeOperation = 'screen';
    const originX = size * .56;
    const originY = size * .49;
    for (let plume = 0; plume < 5; plume++) {
      const phase = ((seconds * .23 + plume * .207) % 1 + 1) % 1;
      const opacity = Math.sin(phase * Math.PI) ** 2 * intensity;
      if (opacity < .01) continue;
      const rise = phase * size * .21;
      const drift = Math.sin(phase * 2.8 + plume * 2.2) * (7 + phase * 14);
      const x = originX + (plume - 2) * 17 + drift;
      const y = originY - rise;
      const trail = 25 + phase * 51;
      const gradient = context.createLinearGradient(x, y - trail, x, y + 9);
      gradient.addColorStop(0, 'rgba(255,230,197,0)');
      gradient.addColorStop(.55, 'rgba(255,230,197,.28)');
      gradient.addColorStop(1, 'rgba(255,230,197,0)');
      context.globalAlpha = opacity;
      context.strokeStyle = gradient;
      context.lineWidth = 3 + phase * 7;
      context.lineCap = 'round';
      context.filter = 'blur(3px)';
      context.beginPath();
      context.moveTo(x, y);
      context.bezierCurveTo(x + 13, y - trail * .23, x - 24, y - trail * .62, x - 8, y - trail);
      context.stroke();
    }
    context.restore();
  }

  function drawGrilledPhoto(photo, progress) {
    const reveal = ease((progress - grillStart) / (grillEnd - grillStart));
    if (reveal <= 0) return;
    if (reveal === 1) {
      drawShot(photo);
      return;
    }

    // Reveal the finished surface after the fold, with a soft sweep
    // so the change in texture does not read as a cut.
    const feather = size * .105;
    const edge = size * (1.18 - reveal * 1.36);
    const gradient = grillContext.createLinearGradient(edge - feather, 0, edge + feather, size * .09);
    gradient.addColorStop(0, '#0000');
    gradient.addColorStop(.24, '#0002');
    gradient.addColorStop(.76, '#000d');
    gradient.addColorStop(1, '#000');
    grillContext.clearRect(0, 0, size, size);
    grillContext.drawImage(photo, 0, 0);
    grillContext.globalCompositeOperation = 'destination-in';
    grillContext.fillStyle = gradient;
    grillContext.fillRect(0, 0, size, size);
    grillContext.globalCompositeOperation = 'source-over';
    drawShot(grillReveal);
  }

  function startPreview(exploded, empty, loaded, backdrop, finished) {
    const layers = ingredientLayers(exploded);
    const foldAssets = makeFoldAssets(empty, loaded, finished);
    let closedFold = null;
    let activeStep = 0;
    let frameId = 0;
    let lastProgress = -1;
    let lastFrameTime = null;
    let visualProgress = null;
    let steamClock = 0;

    function updateText(progress) {
      const next = progress < .11 ? 0 : progress < .46 ? 1 : progress < grillStart ? 2 : 3;
      progressBar.style.transform = 'scaleX(' + progress + ')';
      if (activeStep === next) return;
      activeStep = next;
      captions[next].forEach((caption, index) => { stageFields[index].textContent = caption; });
      steps.forEach((step, index) => {
        step.classList.toggle('active', index === next);
        if (index === next) step.setAttribute('aria-current', 'step');
        else step.removeAttribute('aria-current');
      });
    }

    function draw(progress, time) {
      if (progress < .49) {
        drawShot(empty);
        drawIngredients(layers, progress);
        drawShot(exploded, 1 - ease(progress / .08));
        drawShot(loaded, ease((progress - .37) / .12));
      } else if (progress < grillStart) {
        drawFold(backdrop, loaded, foldAssets, progress);
      } else if (progress < grillEnd) {
        if (!closedFold) {
          drawFold(backdrop, loaded, foldAssets, grillStart);
          closedFold = document.createElement('canvas');
          closedFold.width = size;
          closedFold.height = size;
          closedFold.getContext('2d').drawImage(canvas, 0, 0);
        }
        drawShot(closedFold);
        drawGrilledPhoto(finished, progress);
      } else {
        drawShot(finished);
      }
      drawSteam(time, ease((progress - .88) / .12));
    }

    function render(now) {
      frameId = 0;
      const bounds = stage.getBoundingClientRect();
      const top = parseFloat(getComputedStyle(sticky).top) || 0;
      const distance = Math.max(1, stage.offsetHeight - sticky.offsetHeight);
      // Finish the assembly before the sticky section leaves the screen.
      const target = reduceMotion.matches ? 1 : clamp((top - bounds.top) / (distance * .80));
      if (visualProgress === null || reduceMotion.matches || Math.abs(target - visualProgress) < .001) {
        visualProgress = target;
      } else {
        const finishing = visualProgress >= grillStart - .03 && target >= grillStart - .03;
        visualProgress += (target - visualProgress) * (finishing ? .19 : .32);
      }
      const progress = visualProgress;
      const steam = !reduceMotion.matches && progress > .88 && bounds.bottom > top
        && bounds.top < window.innerHeight && !document.hidden;
      if (steam && lastFrameTime !== null) steamClock += clamp((now - lastFrameTime) / 1000);
      lastFrameTime = steam ? now : null;
      if (lastProgress !== progress || steam) {
        draw(progress, steamClock);
        updateText(progress);
        lastProgress = progress;
      }
      if (steam || progress !== target) schedule();
    }

    function schedule() {
      if (!frameId && !document.hidden) frameId = requestAnimationFrame(render);
    }

    // Paint before hiding the fallback, even when the tab starts in the background.
    render(performance.now());
    canvas.parentElement.classList.add('is-ready');
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    document.addEventListener('visibilitychange', schedule);
    reduceMotion.addEventListener('change', schedule);
    schedule();
  }

  Promise.all(['storyboard.jpg', 'lavash.jpg', 'filling.jpg', 'fold-backdrop.jpg'].map(loadImage))
    .then(([board, empty, loaded, backdrop]) => startPreview(shot(board, 0, 3), shot(empty), shot(loaded),
      shot(backdrop), shot(board, 2, 3)))
    .catch(error => console.warn('Не удалось загрузить превью сборки шаурмы.', error));
})();

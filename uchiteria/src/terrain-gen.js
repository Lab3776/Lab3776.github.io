(() => {
  // workspace/ningyo-no-ouchi/terrain-gen.ts
  var WaterType = {
    None: 0,
    Sea: 1,
    River: 2,
    Lake: 3
  };
  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }
  function lerp(a, b, t) {
    return a + (b - a) * t;
  }
  function smoothstep(edge0, edge1, x) {
    if (edge0 === edge1)
      return x < edge0 ? 0 : 1;
    const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  }
  function smoothMax(a, b, k) {
    const h = Math.max(k - Math.abs(a - b), 0) / k;
    return Math.max(a, b) + h * h * k * 0.25;
  }
  function distToSegment(px, py, ax, ay, bx, by) {
    const abx = bx - ax;
    const aby = by - ay;
    const lenSq = abx * abx + aby * aby;
    if (lenSq < 0.00000001) {
      const dx = px - ax;
      const dy = py - ay;
      return Math.sqrt(dx * dx + dy * dy);
    }
    const t = clamp(((px - ax) * abx + (py - ay) * aby) / lenSq, 0, 1);
    const dx = px - (ax + abx * t);
    const dy = py - (ay + aby * t);
    return Math.sqrt(dx * dx + dy * dy);
  }
  function normalizeSeed(seed) {
    let h = 2166136261 >>> 0;
    if (typeof seed === "number") {
      const n = Number.isFinite(seed) ? Math.floor(seed) : 0;
      h ^= n & 255;
      h = Math.imul(h, 16777619);
      h ^= n >>> 8 & 255;
      h = Math.imul(h, 16777619);
      h ^= n >>> 16 & 255;
      h = Math.imul(h, 16777619);
      h ^= n >>> 24 & 255;
      h = Math.imul(h, 16777619);
    } else {
      for (let i = 0;i < seed.length; i++) {
        h ^= seed.charCodeAt(i);
        h = Math.imul(h, 16777619);
      }
    }
    h ^= h >>> 16;
    h = Math.imul(h, 2246822507);
    h ^= h >>> 13;
    h = Math.imul(h, 3266489909);
    h ^= h >>> 16;
    return h >>> 0;
  }

  class PRNG {
    state;
    constructor(seed) {
      this.state = seed >>> 0;
    }
    next() {
      this.state = this.state + 1831565813 >>> 0;
      let t = Math.imul(this.state ^ this.state >>> 15, 1 | this.state);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    }
    range(min, max) {
      return min + (max - min) * this.next();
    }
    int(min, maxInclusive) {
      return Math.floor(this.range(min, maxInclusive + 1));
    }
  }
  var GRAD_COUNT = 16;
  var GRAD_X = new Float32Array(GRAD_COUNT);
  var GRAD_Y = new Float32Array(GRAD_COUNT);
  for (let i = 0;i < GRAD_COUNT; i++) {
    const angle = i / GRAD_COUNT * Math.PI * 2;
    GRAD_X[i] = Math.cos(angle);
    GRAD_Y[i] = Math.sin(angle);
  }

  class Noise2D {
    perm;
    constructor(rng) {
      const p = new Uint8Array(256);
      for (let i = 0;i < 256; i++)
        p[i] = i;
      for (let i = 255;i > 0; i--) {
        const j = Math.floor(rng.next() * (i + 1));
        const tmp = p[i];
        p[i] = p[j];
        p[j] = tmp;
      }
      this.perm = new Uint8Array(512);
      for (let i = 0;i < 512; i++) {
        this.perm[i] = p[i & 255];
      }
    }
    sample(x, y) {
      const xi = Math.floor(x);
      const yi = Math.floor(y);
      const xf = x - xi;
      const yf = y - yi;
      const X = xi & 255;
      const Y = yi & 255;
      const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10);
      const v = yf * yf * yf * (yf * (yf * 6 - 15) + 10);
      const aa = this.perm[this.perm[X] + Y] & 15;
      const ab = this.perm[this.perm[X] + Y + 1] & 15;
      const ba = this.perm[this.perm[X + 1] + Y] & 15;
      const bb = this.perm[this.perm[X + 1] + Y + 1] & 15;
      const d00 = GRAD_X[aa] * xf + GRAD_Y[aa] * yf;
      const d10 = GRAD_X[ba] * (xf - 1) + GRAD_Y[ba] * yf;
      const d01 = GRAD_X[ab] * xf + GRAD_Y[ab] * (yf - 1);
      const d11 = GRAD_X[bb] * (xf - 1) + GRAD_Y[bb] * (yf - 1);
      const x1 = d00 + (d10 - d00) * u;
      const x2 = d01 + (d11 - d01) * u;
      return (x1 + (x2 - x1) * v) * 1.41421356;
    }
    fbm(x, y, octaves = 4, lacunarity = 2, gain = 0.5) {
      let sum = 0;
      let amp = 1;
      let freq = 1;
      let norm = 0;
      for (let i = 0;i < octaves; i++) {
        sum += this.sample(x * freq, y * freq) * amp;
        norm += amp;
        freq *= lacunarity;
        amp *= gain;
      }
      return clamp(sum / norm, -1, 1);
    }
    ridged(x, y, octaves = 4, lacunarity = 2.05, gain = 0.5) {
      let sum = 0;
      let amp = 1;
      let freq = 1;
      let weight = 1;
      let norm = 0;
      for (let i = 0;i < octaves; i++) {
        let signal = 1 - Math.abs(this.sample(x * freq, y * freq));
        signal = signal * signal * weight;
        weight = clamp(signal * 1.6, 0.15, 1);
        sum += signal * amp;
        norm += amp;
        freq *= lacunarity;
        amp *= gain;
      }
      return clamp(sum / norm, 0, 1);
    }
  }

  class MinHeap {
    nodes = [];
    costs = [];
    get size() {
      return this.nodes.length;
    }
    push(node, cost) {
      let i = this.nodes.length;
      this.nodes.push(node);
      this.costs.push(cost);
      while (i > 0) {
        const parent = i - 1 >> 1;
        if (this.costs[parent] <= cost)
          break;
        this.nodes[i] = this.nodes[parent];
        this.costs[i] = this.costs[parent];
        i = parent;
      }
      this.nodes[i] = node;
      this.costs[i] = cost;
    }
    pop() {
      const top = this.nodes[0];
      const lastNode = this.nodes.pop();
      const lastCost = this.costs.pop();
      if (this.nodes.length > 0) {
        let i = 0;
        const len = this.nodes.length;
        while (true) {
          const left = (i << 1) + 1;
          const right = left + 1;
          let smallest = i;
          if (left < len && this.costs[left] < lastCost)
            smallest = left;
          if (right < len && this.costs[right] < (smallest === i ? lastCost : this.costs[left])) {
            smallest = right;
          }
          if (smallest === i)
            break;
          this.nodes[i] = this.nodes[smallest];
          this.costs[i] = this.costs[smallest];
          i = smallest;
        }
        this.nodes[i] = lastNode;
        this.costs[i] = lastCost;
      }
      return top;
    }
  }
  var DIR4_X = [1, -1, 0, 0];
  var DIR4_Y = [0, 0, 1, -1];
  var DIR8_X = [1, -1, 0, 0, 1, 1, -1, -1];
  var DIR8_Y = [0, 0, 1, -1, 1, -1, 1, -1];
  var DIR8_DIST = [1, 1, 1, 1, Math.SQRT2, Math.SQRT2, Math.SQRT2, Math.SQRT2];
  function smoothPolyline(points, iterations) {
    let pts = points;
    for (let iter = 0;iter < iterations; iter++) {
      if (pts.length <= 2)
        break;
      const next = [pts[0]];
      for (let i = 1;i < pts.length - 1; i++) {
        next.push({
          x: 0.25 * pts[i - 1].x + 0.5 * pts[i].x + 0.25 * pts[i + 1].x,
          y: 0.25 * pts[i - 1].y + 0.5 * pts[i].y + 0.25 * pts[i + 1].y
        });
      }
      next.push(pts[pts.length - 1]);
      pts = next;
    }
    return pts;
  }
  function resamplePolyline(points, step) {
    if (points.length <= 1)
      return points.slice();
    const out = [points[0]];
    let accum = 0;
    for (let i = 1;i < points.length; i++) {
      const a = points[i - 1];
      const b = points[i];
      const segLen = Math.hypot(b.x - a.x, b.y - a.y);
      if (segLen < 0.000001)
        continue;
      let dist = step - accum;
      while (dist <= segLen) {
        const t = dist / segLen;
        out.push({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) });
        dist += step;
      }
      accum = segLen - (dist - step);
    }
    const last = points[points.length - 1];
    const prev = out[out.length - 1];
    if (Math.hypot(last.x - prev.x, last.y - prev.y) > 0.0001) {
      out.push(last);
    }
    return out;
  }
  function sampleBilinear(map, width, height, x, y) {
    const cx = clamp(x, 0, width - 1.001);
    const cy = clamp(y, 0, height - 1.001);
    const x0 = Math.floor(cx);
    const y0 = Math.floor(cy);
    const x1 = Math.min(x0 + 1, width - 1);
    const y1 = Math.min(y0 + 1, height - 1);
    const tx = cx - x0;
    const ty = cy - y0;
    const v00 = map[y0 * width + x0];
    const v10 = map[y0 * width + x1];
    const v01 = map[y1 * width + x0];
    const v11 = map[y1 * width + x1];
    return lerp(lerp(v00, v10, tx), lerp(v01, v11, tx), ty);
  }
  function forEach4ConnectedLine(x0, y0, x1, y1, cb) {
    let cx = x0;
    let cy = y0;
    cb(cx, cy);
    const dx = Math.abs(x1 - x0);
    const dy = Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx - dy;
    while (cx !== x1 || cy !== y1) {
      const e2 = err * 2;
      if (e2 > -dy) {
        err -= dy;
        cx += sx;
        cb(cx, cy);
      }
      if (cx === x1 && cy === y1)
        break;
      if (e2 < dx) {
        err += dx;
        cy += sy;
        cb(cx, cy);
      }
    }
  }
  function resolveOptions(options) {
    const width = Math.max(64, Math.floor(options?.width ?? 192));
    const height = Math.max(64, Math.floor(options?.height ?? 192));
    const scale = Math.min(width, height) / 192;
    return {
      width,
      height,
      seaLevel: options?.seaLevel ?? 0,
      mountainHeight: options?.mountainHeight ?? 24,
      islandRadiusRatio: clamp(options?.islandRadiusRatio ?? 0.39, 0.28, 0.44),
      lakeRadius: options?.lakeRadius ?? 11.5 * scale,
      minFlatCandidates: Math.max(1, Math.floor(options?.minFlatCandidates ?? 4)),
      flatPatchRadius: Math.max(3, Math.round(options?.flatPatchRadius ?? Math.max(4, 6 * scale))),
      includeOutflowRiver: options?.includeOutflowRiver ?? true,
      includeTributary: options?.includeTributary ?? true,
      maxRetries: Math.max(1, Math.floor(options?.maxRetries ?? 8))
    };
  }
  function generateAttempt(originalSeed, normalizedSeed, attemptSeed, attemptNumber, opts) {
    const { width, height, seaLevel, mountainHeight } = opts;
    const total = width * height;
    const minDim = Math.min(width, height);
    const scale = minDim / 192;
    const cx = (width - 1) * 0.5;
    const cy = (height - 1) * 0.5;
    const baseRadius = minDim * opts.islandRadiusRatio;
    const borderMargin = Math.max(7, Math.round(minDim * 0.065));
    const rng = new PRNG(attemptSeed);
    const coastNoise = new Noise2D(rng);
    const ridgeNoise = new Noise2D(rng);
    const detailNoise = new Noise2D(rng);
    const meanderNoise = new Noise2D(rng);
    const heightMap = new Float32Array(total);
    const waterLevelMap = new Float32Array(total);
    const waterDepthMap = new Float32Array(total);
    const waterTypeMap = new Uint8Array(total);
    const landFactorMap = new Float32Array(total);
    const islandTilt = rng.range(0, Math.PI * 2);
    const cosTilt = Math.cos(islandTilt);
    const sinTilt = Math.sin(islandTilt);
    const aspectX = rng.range(0.92, 1.08);
    const aspectY = 1 / aspectX;
    const h2Amp = rng.range(0.03, 0.075);
    const h2Phase = rng.range(0, Math.PI * 2);
    const h3Amp = rng.range(0.025, 0.065);
    const h3Phase = rng.range(0, Math.PI * 2);
    const h4Amp = rng.range(0.015, 0.04);
    const h4Phase = rng.range(0, Math.PI * 2);
    const warpAmp = minDim * 0.052;
    const warpFreq = 2.1 / minDim;
    const evalLandFactor = (x, y) => {
      const wx = x + coastNoise.fbm(x * warpFreq + 11.3, y * warpFreq + 4.7, 3) * warpAmp;
      const wy = y + coastNoise.fbm(x * warpFreq + 31.7, y * warpFreq + 19.1, 3) * warpAmp;
      const dx = wx - cx;
      const dy = wy - cy;
      const rx = (dx * cosTilt + dy * sinTilt) * aspectX;
      const ry = (-dx * sinTilt + dy * cosTilt) * aspectY;
      const dist = Math.sqrt(rx * rx + ry * ry);
      const theta = Math.atan2(ry, rx);
      const radiusMod = 1 + h2Amp * Math.cos(2 * theta + h2Phase) + h3Amp * Math.cos(3 * theta + h3Phase) + h4Amp * Math.cos(4 * theta + h4Phase) + coastNoise.fbm(wx * (3.6 / minDim) + 7.1, wy * (3.6 / minDim) - 5.3, 3) * 0.09;
      const targetR = baseRadius * radiusMod;
      let lf = 1 - dist / targetR;
      const edgeDist = Math.min(x, width - 1 - x, y, height - 1 - y);
      if (edgeDist < borderMargin + 8) {
        const edgeT = smoothstep(borderMargin, borderMargin + 8, edgeDist);
        lf = lerp(-0.35, lf, edgeT);
      }
      return lf;
    };
    for (let y = 0;y < height; y++) {
      for (let x = 0;x < width; x++) {
        landFactorMap[y * width + x] = evalLandFactor(x, y);
      }
    }
    const baseAngle = rng.range(0, Math.PI * 2);
    const placeInsideLand = (angle, distRatio, minLandFactor) => {
      let r = baseRadius * distRatio;
      for (let step = 0;step < 12; step++) {
        const px = clamp(cx + Math.cos(angle) * r, borderMargin + 6, width - 1 - borderMargin - 6);
        const py = clamp(cy + Math.sin(angle) * r, borderMargin + 6, height - 1 - borderMargin - 6);
        const lf = landFactorMap[Math.round(py) * width + Math.round(px)];
        if (lf >= minLandFactor)
          return { x: px, y: py };
        r *= 0.88;
      }
      return {
        x: cx + Math.cos(angle) * baseRadius * 0.25,
        y: cy + Math.sin(angle) * baseRadius * 0.25
      };
    };
    const mainPeakPos = placeInsideLand(baseAngle, rng.range(0.35, 0.45), 0.35);
    const sub1Angle = baseAngle + rng.range(0.52, 0.82);
    const sub2Angle = baseAngle - rng.range(0.52, 0.82);
    const sub1Pos = placeInsideLand(sub1Angle, rng.range(0.34, 0.46), 0.3);
    const sub2Pos = placeInsideLand(sub2Angle, rng.range(0.32, 0.44), 0.3);
    const peakSpecs = [
      {
        x: mainPeakPos.x,
        y: mainPeakPos.y,
        radius: baseRadius * rng.range(0.42, 0.48),
        targetHeight: mountainHeight,
        isPrimary: true
      },
      {
        x: sub1Pos.x,
        y: sub1Pos.y,
        radius: baseRadius * rng.range(0.31, 0.37),
        targetHeight: mountainHeight * rng.range(0.64, 0.76),
        isPrimary: false
      },
      {
        x: sub2Pos.x,
        y: sub2Pos.y,
        radius: baseRadius * rng.range(0.28, 0.34),
        targetHeight: mountainHeight * rng.range(0.52, 0.64),
        isPrimary: false
      }
    ];
    const lakeAngle = baseAngle + Math.PI + rng.range(-0.48, 0.48);
    const lakeCenter = placeInsideLand(lakeAngle, rng.range(0.14, 0.26), 0.48);
    const lakeOrient = rng.range(0, Math.PI * 2);
    const r1 = opts.lakeRadius * rng.range(0.92, 1.1);
    const r2 = r1 * rng.range(0.68, 0.84);
    const lobeOffset = r1 * rng.range(0.45, 0.72);
    const lakeSpec = {
      cx: lakeCenter.x,
      cy: lakeCenter.y,
      lobe2x: lakeCenter.x + Math.cos(lakeOrient) * lobeOffset,
      lobe2y: lakeCenter.y + Math.sin(lakeOrient) * lobeOffset,
      r1,
      r2,
      angle: lakeOrient,
      aspect: rng.range(0.76, 0.94),
      warpAmp: r1 * 0.26,
      warpFreq: 0.085 / Math.max(0.5, scale)
    };
    const cosL = Math.cos(lakeSpec.angle);
    const sinL = Math.sin(lakeSpec.angle);
    const evalLakeField = (x, y) => {
      const wx = x + detailNoise.fbm(x * lakeSpec.warpFreq + 17.2, y * lakeSpec.warpFreq - 9.4, 2) * lakeSpec.warpAmp;
      const wy = y + detailNoise.fbm(x * lakeSpec.warpFreq - 23.8, y * lakeSpec.warpFreq + 14.6, 2) * lakeSpec.warpAmp;
      const dx1 = wx - lakeSpec.cx;
      const dy1 = wy - lakeSpec.cy;
      const rx1 = dx1 * cosL + dy1 * sinL;
      const ry1 = (-dx1 * sinL + dy1 * cosL) / lakeSpec.aspect;
      const d1 = Math.sqrt(rx1 * rx1 + ry1 * ry1) / lakeSpec.r1;
      const dx2 = wx - lakeSpec.lobe2x;
      const dy2 = wy - lakeSpec.lobe2y;
      const d2 = Math.sqrt(dx2 * dx2 + dy2 * dy2) / lakeSpec.r2;
      const k = 0.25;
      const h = clamp(0.5 + 0.5 * (d2 - d1) / k, 0, 1);
      return lerp(d2, d1, h) - k * h * (1 - h);
    };
    const anchors = [];
    const anchorConfigs = [
      { angle: lakeAngle + rng.range(0.55, 0.9), distRatio: 0.44, tag: "lakeside" },
      { angle: lakeAngle - rng.range(0.55, 0.9), distRatio: 0.44, tag: "lakeside" },
      { angle: baseAngle + Math.PI * 0.62 + rng.range(-0.15, 0.15), distRatio: 0.62, tag: "coastal" },
      { angle: baseAngle - Math.PI * 0.62 + rng.range(-0.15, 0.15), distRatio: 0.62, tag: "coastal" },
      { angle: lakeAngle + rng.range(-0.35, 0.35), distRatio: 0.64, tag: "coastal" }
    ];
    for (const cfg of anchorConfigs) {
      const pos = placeInsideLand(cfg.angle, cfg.distRatio, 0.24);
      const distToPeak = Math.hypot(pos.x - peakSpecs[0].x, pos.y - peakSpecs[0].y);
      const lfLake = evalLakeField(pos.x, pos.y);
      if (distToPeak > peakSpecs[0].radius * 0.72 && lfLake > 1.45) {
        anchors.push({
          x: pos.x,
          y: pos.y,
          radius: (opts.flatPatchRadius + 5.5) * rng.range(0.95, 1.15),
          preferredTag: cfg.tag
        });
      }
    }
    const mFreq = 3.2 / minDim;
    const hillFreq = 4.5 / minDim;
    const fineFreq = 11 / minDim;
    const valleyStartX = lerp(peakSpecs[0].x, lakeSpec.cx, 0.18);
    const valleyStartY = lerp(peakSpecs[0].y, lakeSpec.cy, 0.18);
    const valleyWidth = 14 * scale;
    for (let y = 0;y < height; y++) {
      for (let x = 0;x < width; x++) {
        const idx = y * width + x;
        const lf = landFactorMap[idx];
        if (lf <= 0) {
          const depthT = smoothstep(0, -0.55, lf);
          const bedNoise = detailNoise.fbm(x * hillFreq, y * hillFreq, 2) * 0.35;
          heightMap[idx] = seaLevel - 0.3 - depthT * 4.4 + bedNoise * depthT;
          continue;
        }
        const coastRise = smoothstep(0, 0.14, lf) * 1.45;
        const inlandRise = smoothstep(0.12, 0.75, lf) * 1.95;
        let flatSuppress = 0;
        for (let a = 0;a < anchors.length; a++) {
          const an = anchors[a];
          const adx = x - an.x;
          const ady = y - an.y;
          const da = Math.sqrt(adx * adx + ady * ady);
          const s = 1 - smoothstep(an.radius * 0.45, an.radius * 1.15, da);
          if (s > flatSuppress)
            flatSuppress = s;
        }
        const rollingHills = (detailNoise.fbm(x * hillFreq + 4.2, y * hillFreq - 8.1, 3) * 0.5 + 0.5) * 2.3 * smoothstep(0.08, 0.32, lf) * (1 - 0.82 * flatSuppress);
        const wx = x + ridgeNoise.fbm(x * mFreq * 0.7, y * mFreq * 0.7, 2) * (10 * scale);
        const wy = y + ridgeNoise.fbm(x * mFreq * 0.7 + 19.4, y * mFreq * 0.7 - 12.1, 2) * (10 * scale);
        let mEnvelope = 0;
        for (let p = 0;p < peakSpecs.length; p++) {
          const pk = peakSpecs[p];
          const pdx = wx - pk.x;
          const pdy = wy - pk.y;
          const d = Math.sqrt(pdx * pdx + pdy * pdy) / pk.radius;
          if (d < 1.15) {
            const base = Math.pow(clamp(1 - d, 0, 1), 1.55) * pk.targetHeight;
            mEnvelope = smoothMax(mEnvelope, base, 2.2);
          }
        }
        for (let p = 1;p < peakSpecs.length; p++) {
          const pk = peakSpecs[p];
          const sd = distToSegment(wx, wy, peakSpecs[0].x, peakSpecs[0].y, pk.x, pk.y);
          const ridgeW = baseRadius * 0.22;
          if (sd < ridgeW) {
            const ridgeH = Math.pow(1 - sd / ridgeW, 1.75) * pk.targetHeight * 0.78;
            mEnvelope = smoothMax(mEnvelope, ridgeH, 2);
          }
        }
        let mHeight = 0;
        if (mEnvelope > 0.01) {
          const ridge = ridgeNoise.ridged(wx * mFreq + 3.1, wy * mFreq + 7.7, 4);
          const peakCore = smoothstep(mountainHeight * 0.55, mountainHeight, mEnvelope);
          const detailFactor = lerp(0.7 + 0.42 * ridge, 0.88 + 0.24 * ridge, peakCore);
          const coastFade = smoothstep(0.04, 0.24, lf);
          mHeight = mEnvelope * detailFactor * coastFade;
          const vd = distToSegment(x, y, valleyStartX, valleyStartY, lakeSpec.cx, lakeSpec.cy);
          if (vd < valleyWidth) {
            const vFactor = 1 - smoothstep(0, valleyWidth, vd);
            mHeight *= 1 - 0.16 * vFactor;
          }
        }
        const micro = detailNoise.fbm(x * fineFreq - 13.5, y * fineFreq + 21.2, 2) * 0.22 * smoothstep(0.05, 0.2, lf) * (1 - 0.8 * flatSuppress);
        heightMap[idx] = seaLevel + coastRise + inlandRise + rollingHills + mHeight + micro;
      }
    }
    let currentMaxH = -Infinity;
    for (let i = 0;i < total; i++) {
      if (heightMap[i] > currentMaxH)
        currentMaxH = heightMap[i];
    }
    const peakBaseline = seaLevel + 3;
    const targetPeakAbs = seaLevel + mountainHeight;
    if (currentMaxH > peakBaseline + 2 && Math.abs(currentMaxH - targetPeakAbs) > 0.8) {
      const boost = (targetPeakAbs - peakBaseline) / (currentMaxH - peakBaseline);
      for (let i = 0;i < total; i++) {
        if (heightMap[i] > peakBaseline) {
          const excess = heightMap[i] - peakBaseline;
          const blend = smoothstep(0, 4, excess);
          heightMap[i] = peakBaseline + excess * lerp(1, boost, blend);
        }
      }
    }
    const rimHeights = [];
    const lakeFieldMap = new Float32Array(total);
    for (let y = 0;y < height; y++) {
      for (let x = 0;x < width; x++) {
        const idx = y * width + x;
        const lfLake = evalLakeField(x, y);
        lakeFieldMap[idx] = lfLake;
        if (lfLake >= 0.96 && lfLake <= 1.25 && landFactorMap[idx] > 0.18) {
          rimHeights.push(heightMap[idx]);
        }
      }
    }
    rimHeights.sort((a, b) => a - b);
    const rimP25 = rimHeights.length > 0 ? rimHeights[Math.floor(rimHeights.length * 0.25)] : seaLevel + 2.8;
    const lakeWaterLevel = clamp(rimP25 - 0.15, seaLevel + 2, seaLevel + 4.2);
    const maxLakeDepth = rng.range(2.3, 3.2);
    for (let y = 0;y < height; y++) {
      for (let x = 0;x < width; x++) {
        const idx = y * width + x;
        const lfLake = lakeFieldMap[idx];
        if (lfLake < 1 && landFactorMap[idx] > 0.22) {
          const depthT = Math.pow(clamp(1 - lfLake, 0, 1), 0.72);
          const bedNoise = detailNoise.fbm(x * fineFreq, y * fineFreq, 2) * 0.2;
          const depth = Math.max(0.32, depthT * maxLakeDepth + bedNoise * depthT);
          heightMap[idx] = lakeWaterLevel - depth;
          waterTypeMap[idx] = WaterType.Lake;
          waterLevelMap[idx] = lakeWaterLevel;
        } else if (lfLake >= 1 && lfLake < 1.65 && landFactorMap[idx] > 0.16) {
          const rimT = 1 - smoothstep(1, 1.65, lfLake);
          const minRim = lakeWaterLevel + 0.22 + (1 - rimT) * 0.45;
          if (heightMap[idx] < minRim) {
            heightMap[idx] = lerp(heightMap[idx], minRim, smoothstep(1.65, 1.05, lfLake));
          }
        }
      }
    }
    keepLargestLakeComponent(width, height, heightMap, waterTypeMap, waterLevelMap, lakeWaterLevel);
    const initialSeaMask = new Uint8Array(total);
    markBoundarySea(width, height, heightMap, waterTypeMap, seaLevel, initialSeaMask);
    const rivers = [];
    const mainSpring = selectMountainSpring(width, height, heightMap, waterTypeMap, initialSeaMask, peakSpecs[0], lakeSpec, lakeWaterLevel, mountainHeight);
    const inflowRaw = findWeightedRiverPath(width, height, heightMap, waterTypeMap, initialSeaMask, meanderNoise, mainSpring.x, mainSpring.y, (idx) => waterTypeMap[idx] === WaterType.Lake, lakeSpec.cx, lakeSpec.cy, minDim, { avoidRiver: false, allowSea: false, uphillWeight: 26, meanderStrength: 0.42 });
    let inflowCarvedCells = new Uint8Array(total);
    if (inflowRaw.length >= 4) {
      const inflowPath = buildMonotonicRiverSamples(inflowRaw, width, height, heightMap, waterTypeMap, lakeWaterLevel, 1.05 * scale, 2.15 * scale, WaterType.Lake, null, Math.max(4, mountainHeight * 0.25));
      if (inflowPath.points.length >= 3) {
        carveRiver(inflowPath.points, width, height, heightMap, waterTypeMap, waterLevelMap, initialSeaMask, 0.78, 3.8 * scale, inflowCarvedCells);
        rivers.push({
          kind: "inflow",
          points: inflowPath.points,
          sourceElevation: inflowPath.points[0].waterLevel,
          mouthElevation: inflowPath.points[inflowPath.points.length - 1].waterLevel
        });
      }
    }
    if (opts.includeTributary && peakSpecs.length > 1) {
      const tribPeak = peakSpecs[1];
      const tribTarget = rivers.length > 0 && rivers[0].points.length > 6 ? rivers[0].points[Math.floor(rivers[0].points.length * 0.55)] : { x: lakeSpec.cx, y: lakeSpec.cy };
      const tribSpring = selectMountainSpring(width, height, heightMap, waterTypeMap, initialSeaMask, tribPeak, { cx: tribTarget.x, cy: tribTarget.y }, lakeWaterLevel, tribPeak.targetHeight);
      const tribRaw = findWeightedRiverPath(width, height, heightMap, waterTypeMap, initialSeaMask, meanderNoise, tribSpring.x, tribSpring.y, (idx) => waterTypeMap[idx] === WaterType.Lake || inflowCarvedCells[idx] === 1 && waterLevelMap[idx] < heightMap[tribSpring.y * width + tribSpring.x] - 2, tribTarget.x, tribTarget.y, minDim, { avoidRiver: false, allowSea: false, uphillWeight: 26, meanderStrength: 0.35 });
      if (tribRaw.length >= 4) {
        const endCell = tribRaw[tribRaw.length - 1];
        const endIdx = endCell.y * width + endCell.x;
        const mouthTargetLevel = waterTypeMap[endIdx] === WaterType.Lake || waterTypeMap[endIdx] === WaterType.River ? waterLevelMap[endIdx] : lakeWaterLevel;
        const tribPath = buildMonotonicRiverSamples(tribRaw, width, height, heightMap, waterTypeMap, mouthTargetLevel, 0.9 * scale, 1.45 * scale, waterTypeMap[endIdx] === WaterType.Lake ? WaterType.Lake : WaterType.River, null, 2.5);
        if (tribPath.points.length >= 3) {
          carveRiver(tribPath.points, width, height, heightMap, waterTypeMap, waterLevelMap, initialSeaMask, 0.62, 3 * scale);
          rivers.push({
            kind: "tributary",
            points: tribPath.points,
            sourceElevation: tribPath.points[0].waterLevel,
            mouthElevation: tribPath.points[tribPath.points.length - 1].waterLevel
          });
        }
      }
    }
    if (opts.includeOutflowRiver) {
      const outflowStart = selectLakeOutflowStart(width, height, heightMap, waterTypeMap, peakSpecs[0], lakeSpec, rivers[0]);
      if (outflowStart) {
        const distInitialSea = computeDistanceToMask(width, height, initialSeaMask);
        const outflowRaw = findWeightedRiverPath(width, height, heightMap, waterTypeMap, initialSeaMask, meanderNoise, outflowStart.x, outflowStart.y, (idx) => initialSeaMask[idx] === 1, cx, cy, minDim, {
          avoidRiver: true,
          avoidLakeAfterStart: true,
          allowSea: true,
          uphillWeight: 32,
          meanderStrength: 0.4,
          heuristicDistMap: distInitialSea,
          heuristicWeight: 0.9
        });
        if (outflowRaw.length >= 4) {
          const outflowPath = buildMonotonicRiverSamples(outflowRaw, width, height, heightMap, waterTypeMap, seaLevel, 1.75 * scale, 2.65 * scale, WaterType.Sea, lakeWaterLevel, Math.max(0.5, lakeWaterLevel - seaLevel));
          if (outflowPath.points.length >= 3) {
            carveRiver(outflowPath.points, width, height, heightMap, waterTypeMap, waterLevelMap, initialSeaMask, 0.88, 4.2 * scale);
            rivers.push({
              kind: "outflow",
              points: outflowPath.points,
              sourceElevation: outflowPath.points[0].waterLevel,
              mouthElevation: outflowPath.points[outflowPath.points.length - 1].waterLevel
            });
          }
        }
      }
    }
    const finalSeaMask = new Uint8Array(total);
    markBoundarySea(width, height, heightMap, waterTypeMap, seaLevel, finalSeaMask);
    for (let i = 0;i < total; i++) {
      if (finalSeaMask[i] === 1) {
        waterTypeMap[i] = WaterType.Sea;
        waterLevelMap[i] = seaLevel;
        if (heightMap[i] >= seaLevel - 0.12) {
          heightMap[i] = seaLevel - 0.12;
        }
      } else if (waterTypeMap[i] === WaterType.None) {
        if (heightMap[i] < seaLevel + 0.18) {
          heightMap[i] = seaLevel + 0.18;
        }
      }
    }
    enforceWaterBanks(width, height, heightMap, waterTypeMap, waterLevelMap, seaLevel);
    stabilizeFlatAnchors(width, height, heightMap, waterTypeMap, anchors, opts.flatPatchRadius, seaLevel, mountainHeight);
    enforceWaterBanks(width, height, heightMap, waterTypeMap, waterLevelMap, seaLevel);
    for (let i = 0;i < total; i++) {
      const wt = waterTypeMap[i];
      if (wt === WaterType.None) {
        if (heightMap[i] < seaLevel + 0.12)
          heightMap[i] = seaLevel + 0.12;
        waterLevelMap[i] = heightMap[i];
        waterDepthMap[i] = 0;
      } else {
        if (wt === WaterType.Sea) {
          waterLevelMap[i] = seaLevel;
        }
        if (heightMap[i] > waterLevelMap[i] - 0.15) {
          heightMap[i] = waterLevelMap[i] - 0.15;
        }
        waterDepthMap[i] = waterLevelMap[i] - heightMap[i];
      }
    }
    const peaks = extractActualPeaks(width, height, heightMap, peakSpecs);
    const lakeInfo = extractLakeInfo(width, height, heightMap, waterTypeMap, lakeWaterLevel, lakeSpec);
    const flatCandidates = detectFlatCandidates(width, height, heightMap, waterTypeMap, opts.flatPatchRadius, seaLevel, mountainHeight, minDim);
    const stats = computeStats(heightMap, waterTypeMap, attemptNumber);
    const terrain = {
      seed: originalSeed,
      normalizedSeed,
      width,
      height,
      seaLevel,
      heightMap,
      waterLevelMap,
      waterDepthMap,
      waterTypeMap,
      peaks,
      lake: lakeInfo,
      rivers,
      flatCandidates,
      stats,
      validation: { ok: true, issues: [] },
      getIndex(x, y) {
        return y * width + x;
      },
      getHeight(x, y) {
        const cx = clamp(Math.floor(x), 0, width - 1);
        const cy = clamp(Math.floor(y), 0, height - 1);
        return heightMap[cy * width + cx];
      },
      getWaterLevel(x, y) {
        const cx = clamp(Math.floor(x), 0, width - 1);
        const cy = clamp(Math.floor(y), 0, height - 1);
        return waterLevelMap[cy * width + cx];
      },
      getWaterDepth(x, y) {
        const cx = clamp(Math.floor(x), 0, width - 1);
        const cy = clamp(Math.floor(y), 0, height - 1);
        return waterDepthMap[cy * width + cx];
      },
      getWaterType(x, y) {
        const cx = clamp(Math.floor(x), 0, width - 1);
        const cy = clamp(Math.floor(y), 0, height - 1);
        return waterTypeMap[cy * width + cx];
      },
      isWater(x, y) {
        return this.getWaterType(x, y) !== WaterType.None;
      },
      isLand(x, y) {
        return this.getWaterType(x, y) === WaterType.None;
      }
    };
    terrain.validation = validateTerrain(terrain, opts);
    return terrain;
  }
  function keepLargestLakeComponent(width, height, heightMap, waterTypeMap, waterLevelMap, lakeWaterLevel) {
    const total = width * height;
    const visited = new Uint8Array(total);
    const queue = new Int32Array(total);
    let bestComp = [];
    const allComps = [];
    for (let i = 0;i < total; i++) {
      if (waterTypeMap[i] !== WaterType.Lake || visited[i])
        continue;
      let head = 0;
      let tail = 0;
      queue[tail++] = i;
      visited[i] = 1;
      const comp = [];
      while (head < tail) {
        const cur = queue[head++];
        comp.push(cur);
        const x = cur % width;
        const y = cur / width | 0;
        for (let d = 0;d < 4; d++) {
          const nx = x + DIR4_X[d];
          const ny = y + DIR4_Y[d];
          if (nx < 0 || nx >= width || ny < 0 || ny >= height)
            continue;
          const nIdx = ny * width + nx;
          if (!visited[nIdx] && waterTypeMap[nIdx] === WaterType.Lake) {
            visited[nIdx] = 1;
            queue[tail++] = nIdx;
          }
        }
      }
      allComps.push(comp);
      if (comp.length > bestComp.length)
        bestComp = comp;
    }
    for (const comp of allComps) {
      if (comp === bestComp)
        continue;
      for (const idx of comp) {
        waterTypeMap[idx] = WaterType.None;
        heightMap[idx] = lakeWaterLevel + 0.25;
        waterLevelMap[idx] = heightMap[idx];
      }
    }
  }
  function markBoundarySea(width, height, heightMap, waterTypeMap, seaLevel, outSeaMask) {
    const total = width * height;
    const queue = new Int32Array(total);
    let head = 0;
    let tail = 0;
    const tryPush = (x, y) => {
      const idx = y * width + x;
      if (outSeaMask[idx])
        return;
      const wt = waterTypeMap[idx];
      if (wt === WaterType.Lake || wt === WaterType.River)
        return;
      if (heightMap[idx] <= seaLevel || wt === WaterType.Sea) {
        outSeaMask[idx] = 1;
        queue[tail++] = idx;
      }
    };
    for (let x = 0;x < width; x++) {
      tryPush(x, 0);
      tryPush(x, height - 1);
    }
    for (let y = 1;y < height - 1; y++) {
      tryPush(0, y);
      tryPush(width - 1, y);
    }
    while (head < tail) {
      const cur = queue[head++];
      const x = cur % width;
      const y = cur / width | 0;
      for (let d = 0;d < 4; d++) {
        const nx = x + DIR4_X[d];
        const ny = y + DIR4_Y[d];
        if (nx < 0 || nx >= width || ny < 0 || ny >= height)
          continue;
        tryPush(nx, ny);
      }
    }
  }
  function selectMountainSpring(width, height, heightMap, waterTypeMap, seaMask, peak, target, lakeWaterLevel, peakScaleHeight) {
    const dirAngle = Math.atan2(target.cy - peak.y, target.cx - peak.x);
    const desiredElev = lakeWaterLevel + peakScaleHeight * 0.48;
    const minElev = lakeWaterLevel + Math.max(4.5, peakScaleHeight * 0.28);
    let bestScore = -Infinity;
    let bestX = Math.round(peak.x + Math.cos(dirAngle) * peak.radius * 0.35);
    let bestY = Math.round(peak.y + Math.sin(dirAngle) * peak.radius * 0.35);
    const minR = Math.max(3, Math.floor(peak.radius * 0.16));
    const maxR = Math.max(minR + 4, Math.floor(peak.radius * 0.52));
    for (let r = minR;r <= maxR; r += 1) {
      for (let aStep = -12;aStep <= 12; aStep++) {
        const a = dirAngle + aStep / 12 * 0.95;
        const x = Math.round(peak.x + Math.cos(a) * r);
        const y = Math.round(peak.y + Math.sin(a) * r);
        if (x < 3 || x >= width - 3 || y < 3 || y >= height - 3)
          continue;
        const idx = y * width + x;
        if (seaMask[idx] || waterTypeMap[idx] !== WaterType.None)
          continue;
        const h = heightMap[idx];
        if (h < minElev)
          continue;
        const elevPenalty = Math.abs(h - desiredElev) * 0.65;
        const anglePenalty = Math.abs(aStep / 12) * 2;
        const avgNeighbors = (heightMap[idx - 1] + heightMap[idx + 1] + heightMap[idx - width] + heightMap[idx + width]) * 0.25;
        const valleyBonus = (avgNeighbors - h) * 4.5;
        const score = -elevPenalty - anglePenalty + valleyBonus;
        if (score > bestScore) {
          bestScore = score;
          bestX = x;
          bestY = y;
        }
      }
    }
    return {
      x: clamp(bestX, 2, width - 3),
      y: clamp(bestY, 2, height - 3)
    };
  }
  function selectLakeOutflowStart(width, height, heightMap, waterTypeMap, mainPeak, lakeSpec, inflowRiver) {
    const awayAngle = Math.atan2(lakeSpec.cy - mainPeak.y, lakeSpec.cx - mainPeak.x);
    const inflowMouth = inflowRiver && inflowRiver.points.length > 0 ? inflowRiver.points[inflowRiver.points.length - 1] : null;
    let bestScore = -Infinity;
    let bestPt = null;
    for (let y = 2;y < height - 2; y++) {
      for (let x = 2;x < width - 2; x++) {
        const idx = y * width + x;
        if (waterTypeMap[idx] !== WaterType.None)
          continue;
        let touchesLake = false;
        for (let d = 0;d < 4; d++) {
          if (waterTypeMap[(y + DIR4_Y[d]) * width + (x + DIR4_X[d])] === WaterType.Lake) {
            touchesLake = true;
            break;
          }
        }
        if (!touchesLake)
          continue;
        if (inflowMouth) {
          const dIn = Math.hypot(x - inflowMouth.x, y - inflowMouth.y);
          if (dIn < lakeSpec.r1 * 0.95)
            continue;
        }
        const angle = Math.atan2(y - lakeSpec.cy, x - lakeSpec.cx);
        let dAngle = Math.abs(angle - awayAngle);
        if (dAngle > Math.PI)
          dAngle = Math.PI * 2 - dAngle;
        const score = -dAngle * 3.5 - heightMap[idx] * 1.8;
        if (score > bestScore) {
          bestScore = score;
          bestPt = { x, y };
        }
      }
    }
    return bestPt;
  }
  function findWeightedRiverPath(width, height, heightMap, waterTypeMap, seaMask, meanderNoise, startX, startY, isGoal, goalHintX, goalHintY, minDim, cfg) {
    const total = width * height;
    const startIdx = startY * width + startX;
    const gScore = new Float32Array(total);
    gScore.fill(Infinity);
    const parent = new Int32Array(total);
    parent.fill(-1);
    const closed = new Uint8Array(total);
    const meanderCache = new Float32Array(total);
    meanderCache.fill(-1);
    const hWeight = cfg.heuristicWeight ?? 0.55;
    const hMap = cfg.heuristicDistMap;
    const evalHeuristic = (x, y, idx) => {
      if (hMap)
        return hMap[idx] * hWeight;
      const dx = goalHintX - x;
      const dy = goalHintY - y;
      return Math.sqrt(dx * dx + dy * dy) * hWeight;
    };
    const heap = new MinHeap;
    gScore[startIdx] = 0;
    heap.push(startIdx, evalHeuristic(startX, startY, startIdx));
    const mFreq = 5.5 / minDim;
    let reachedIdx = -1;
    while (heap.size > 0) {
      const cur = heap.pop();
      if (closed[cur])
        continue;
      closed[cur] = 1;
      if (cur !== startIdx && isGoal(cur)) {
        reachedIdx = cur;
        break;
      }
      const cx = cur % width;
      const cy = cur / width | 0;
      const curH = heightMap[cur];
      const curG = gScore[cur];
      for (let d = 0;d < 8; d++) {
        const nx = cx + DIR8_X[d];
        const ny = cy + DIR8_Y[d];
        if (nx <= 1 || nx >= width - 2 || ny <= 1 || ny >= height - 2)
          continue;
        const nIdx = ny * width + nx;
        if (closed[nIdx])
          continue;
        const goalNow = isGoal(nIdx);
        if (!goalNow) {
          if (!cfg.allowSea && seaMask[nIdx])
            continue;
          if (cfg.avoidLakeAfterStart && waterTypeMap[nIdx] === WaterType.Lake)
            continue;
        }
        const nh = heightMap[nIdx];
        const dh = nh - curH;
        const ds = DIR8_DIST[d];
        let nNoise = meanderCache[nIdx];
        if (nNoise < 0) {
          nNoise = meanderNoise.sample(nx * mFreq + 5.1, ny * mFreq - 3.7) * 0.5 + 0.5;
          meanderCache[nIdx] = nNoise;
        }
        let stepCost = ds * (1 + cfg.meanderStrength * nNoise);
        if (!goalNow) {
          if (dh > 0) {
            stepCost += dh * cfg.uphillWeight + dh * dh * (cfg.uphillWeight * 1.1);
          } else {
            stepCost += Math.max(-0.35, dh * 0.12);
          }
          stepCost += Math.max(0, nh) * 0.14 * ds;
          if (cfg.avoidRiver && waterTypeMap[nIdx] === WaterType.River) {
            stepCost += 120;
          }
        }
        const tentativeG = curG + Math.max(0.15, stepCost);
        if (tentativeG < gScore[nIdx]) {
          gScore[nIdx] = tentativeG;
          parent[nIdx] = cur;
          const hCost = goalNow ? 0 : evalHeuristic(nx, ny, nIdx);
          heap.push(nIdx, tentativeG + hCost);
        }
      }
    }
    if (reachedIdx === -1)
      return [];
    const rev = [];
    let trace = reachedIdx;
    while (trace !== -1) {
      rev.push({ x: trace % width, y: trace / width | 0 });
      trace = parent[trace];
    }
    rev.reverse();
    return rev;
  }
  function buildMonotonicRiverSamples(rawPoints, width, height, heightMap, waterTypeMap, mouthWaterLevel, startWidth, endWidth, mouthWaterType, forceStartLevel, minDropTotal) {
    const smoothed = smoothPolyline(rawPoints, 2);
    const resampled = resamplePolyline(smoothed, 0.42);
    if (resampled.length < 3)
      return { points: [] };
    let cutIndex = resampled.length - 1;
    for (let i = 2;i < resampled.length; i++) {
      const ix = clamp(Math.round(resampled[i].x), 0, width - 1);
      const iy = clamp(Math.round(resampled[i].y), 0, height - 1);
      const wt = waterTypeMap[iy * width + ix];
      if (wt === mouthWaterType) {
        cutIndex = Math.min(resampled.length - 1, i + 2);
        break;
      }
    }
    const clipped = resampled.slice(0, cutIndex + 1);
    const n = clipped.length;
    const rawZ = new Float32Array(n);
    for (let i = 0;i < n; i++) {
      rawZ[i] = sampleBilinear(heightMap, width, height, clipped[i].x, clipped[i].y);
    }
    const startZ = forceStartLevel !== null ? forceStartLevel : Math.max(mouthWaterLevel + minDropTotal, rawZ[0] - 0.3);
    const monoZ = new Float32Array(n);
    monoZ[0] = startZ;
    for (let i = 1;i < n; i++) {
      const terrainCap = rawZ[i] - 0.25;
      monoZ[i] = Math.min(monoZ[i - 1], Math.max(mouthWaterLevel, terrainCap));
    }
    monoZ[n - 1] = mouthWaterLevel;
    const waterZ = new Float32Array(n);
    const totalDrop = Math.max(0.01, startZ - mouthWaterLevel);
    const curveExp = forceStartLevel !== null ? 1.15 : 1.75;
    waterZ[0] = startZ;
    for (let i = 1;i < n - 1; i++) {
      const u = i / (n - 1);
      const graded = mouthWaterLevel + totalDrop * Math.pow(1 - u, curveExp);
      const blended = 0.65 * monoZ[i] + 0.35 * graded;
      const upperBound = Math.min(waterZ[i - 1], monoZ[i] + 0.45);
      const minRemain = mouthWaterLevel + (1 - u) * Math.min(0.25, totalDrop * 0.15);
      waterZ[i] = clamp(blended, minRemain, upperBound);
    }
    waterZ[n - 1] = mouthWaterLevel;
    for (let pass = 0;pass < 3; pass++) {
      for (let i = 1;i < n - 1; i++) {
        waterZ[i] = 0.25 * waterZ[i - 1] + 0.5 * waterZ[i] + 0.25 * waterZ[i + 1];
      }
      waterZ[0] = startZ;
      waterZ[n - 1] = mouthWaterLevel;
      for (let i = 1;i < n; i++) {
        if (waterZ[i] > waterZ[i - 1])
          waterZ[i] = waterZ[i - 1];
        if (waterZ[i] < mouthWaterLevel)
          waterZ[i] = mouthWaterLevel;
      }
    }
    const samples = [];
    for (let i = 0;i < n; i++) {
      const u = i / (n - 1);
      const w = lerp(startWidth, endWidth, Math.pow(u, 0.75));
      samples.push({
        x: clipped[i].x,
        y: clipped[i].y,
        waterLevel: waterZ[i],
        width: w
      });
    }
    return { points: samples };
  }
  function carveRiver(samples, width, height, heightMap, waterTypeMap, waterLevelMap, seaMask, depthScale, bankExtra, recordMask) {
    if (samples.length < 2)
      return;
    for (let s = 1;s < samples.length; s++) {
      const p0 = samples[s - 1];
      const p1 = samples[s];
      const x0 = clamp(Math.round(p0.x), 1, width - 2);
      const y0 = clamp(Math.round(p0.y), 1, height - 2);
      const x1 = clamp(Math.round(p1.x), 1, width - 2);
      const y1 = clamp(Math.round(p1.y), 1, height - 2);
      const wz = Math.min(p0.waterLevel, p1.waterLevel);
      const depth = Math.max(0.45, p1.width * 0.42 * depthScale);
      forEach4ConnectedLine(x0, y0, x1, y1, (x, y) => {
        const idx = y * width + x;
        if (waterTypeMap[idx] === WaterType.Lake || seaMask[idx]) {
          heightMap[idx] = Math.min(heightMap[idx], wz - depth * 0.7);
          return;
        }
        if (waterTypeMap[idx] === WaterType.River) {
          waterLevelMap[idx] = Math.min(waterLevelMap[idx], wz);
        } else {
          waterTypeMap[idx] = WaterType.River;
          waterLevelMap[idx] = wz;
        }
        heightMap[idx] = Math.min(heightMap[idx], waterLevelMap[idx] - depth);
        if (recordMask)
          recordMask[idx] = 1;
      });
    }
    for (let s = 0;s < samples.length; s++) {
      const pt = samples[s];
      const rw = pt.width;
      const bankR = rw + bankExtra;
      const maxChannelDepth = Math.max(0.45, rw * 0.46 * depthScale);
      const minX = Math.max(1, Math.floor(pt.x - bankR - 1));
      const maxX = Math.min(width - 2, Math.ceil(pt.x + bankR + 1));
      const minY = Math.max(1, Math.floor(pt.y - bankR - 1));
      const maxY = Math.min(height - 2, Math.ceil(pt.y + bankR + 1));
      for (let y = minY;y <= maxY; y++) {
        const dy = y - pt.y;
        for (let x = minX;x <= maxX; x++) {
          const dx = x - pt.x;
          const dSq = dx * dx + dy * dy;
          if (dSq > bankR * bankR)
            continue;
          const d = Math.sqrt(dSq);
          const idx = y * width + x;
          if (d <= rw) {
            const crossT = 1 - d / rw * (d / rw);
            const bedZ = pt.waterLevel - maxChannelDepth * (0.4 + 0.6 * crossT);
            if (waterTypeMap[idx] === WaterType.Lake || seaMask[idx]) {
              heightMap[idx] = Math.min(heightMap[idx], bedZ);
              continue;
            }
            if (waterTypeMap[idx] === WaterType.River) {
              waterLevelMap[idx] = Math.min(waterLevelMap[idx], pt.waterLevel);
            } else {
              waterTypeMap[idx] = WaterType.River;
              waterLevelMap[idx] = pt.waterLevel;
            }
            heightMap[idx] = Math.min(heightMap[idx], Math.min(bedZ, waterLevelMap[idx] - 0.25));
            if (recordMask)
              recordMask[idx] = 1;
          } else if (waterTypeMap[idx] === WaterType.None && !seaMask[idx]) {
            const u = (d - rw) / (bankR - rw);
            const valleyRise = 0.22 + Math.pow(u, 1.35) * (2.6 + rw * 0.7);
            const targetBank = pt.waterLevel + valleyRise;
            if (heightMap[idx] > targetBank) {
              const blend = 1 - smoothstep(0, 1, u);
              heightMap[idx] = lerp(heightMap[idx], targetBank, blend * 0.85);
            }
          }
        }
      }
    }
  }
  function enforceWaterBanks(width, height, heightMap, waterTypeMap, waterLevelMap, seaLevel) {
    for (let pass = 0;pass < 2; pass++) {
      for (let y = 1;y < height - 1; y++) {
        for (let x = 1;x < width - 1; x++) {
          const idx = y * width + x;
          if (waterTypeMap[idx] !== WaterType.None)
            continue;
          let maxAdjWater = -Infinity;
          for (let d = 0;d < 8; d++) {
            const nIdx = (y + DIR8_Y[d]) * width + (x + DIR8_X[d]);
            const nwt = waterTypeMap[nIdx];
            if (nwt === WaterType.River || nwt === WaterType.Lake) {
              if (waterLevelMap[nIdx] > maxAdjWater) {
                maxAdjWater = waterLevelMap[nIdx];
              }
            }
          }
          if (maxAdjWater > -Infinity) {
            const minBank = Math.max(seaLevel + 0.18, maxAdjWater + 0.14);
            if (heightMap[idx] < minBank) {
              heightMap[idx] = minBank;
            }
          }
        }
      }
    }
  }
  function stabilizeFlatAnchors(width, height, heightMap, waterTypeMap, anchors, patchRadius, seaLevel, mountainHeight) {
    const safeR = patchRadius + 2;
    const blendR = patchRadius + 6;
    const maxAllowedElev = seaLevel + Math.min(7, mountainHeight * 0.32);
    for (const an of anchors) {
      const ax = clamp(Math.round(an.x), blendR + 1, width - blendR - 2);
      const ay = clamp(Math.round(an.y), blendR + 1, height - blendR - 2);
      let valid = true;
      let sumH = 0;
      let count = 0;
      let minH = Infinity;
      let maxH = -Infinity;
      for (let dy = -safeR;dy <= safeR && valid; dy++) {
        for (let dx = -safeR;dx <= safeR; dx++) {
          if (dx * dx + dy * dy > safeR * safeR)
            continue;
          const idx = (ay + dy) * width + (ax + dx);
          if (waterTypeMap[idx] !== WaterType.None) {
            valid = false;
            break;
          }
          const h = heightMap[idx];
          if (h > maxAllowedElev + 2.5) {
            valid = false;
            break;
          }
          sumH += h;
          count++;
          if (h < minH)
            minH = h;
          if (h > maxH)
            maxH = h;
        }
      }
      if (!valid || count === 0)
        continue;
      if (maxH - minH <= 1.05)
        continue;
      const targetH = clamp(sumH / count, seaLevel + 0.65, maxAllowedElev);
      for (let dy = -blendR;dy <= blendR; dy++) {
        for (let dx = -blendR;dx <= blendR; dx++) {
          const dist = Math.hypot(dx, dy);
          if (dist > blendR)
            continue;
          const x = ax + dx;
          const y = ay + dy;
          const idx = y * width + x;
          if (waterTypeMap[idx] !== WaterType.None)
            continue;
          let nearWater = false;
          for (let wy = -2;wy <= 2 && !nearWater; wy++) {
            for (let wx = -2;wx <= 2; wx++) {
              const nx = x + wx;
              const ny = y + wy;
              if (nx >= 0 && nx < width && ny >= 0 && ny < height) {
                if (waterTypeMap[ny * width + nx] !== WaterType.None) {
                  nearWater = true;
                  break;
                }
              }
            }
          }
          if (nearWater)
            continue;
          const t = 1 - smoothstep(patchRadius * 0.75, blendR, dist);
          heightMap[idx] = lerp(heightMap[idx], targetH, t * 0.88);
        }
      }
    }
  }
  function extractActualPeaks(width, height, heightMap, peakSpecs) {
    const peaks = [];
    const minPeakSeparation = Math.max(8, Math.round(Math.min(width, height) * 0.06));
    const minSepSq = minPeakSeparation * minPeakSeparation;
    for (const spec of peakSpecs) {
      const searchR = spec.isPrimary ? Math.max(6, Math.round(spec.radius * 0.45)) : Math.max(4, Math.round(spec.radius * 0.28));
      const cx = clamp(Math.round(spec.x), 1, width - 2);
      const cy = clamp(Math.round(spec.y), 1, height - 2);
      let bestH = -Infinity;
      let bestX = cx;
      let bestY = cy;
      for (let dy = -searchR;dy <= searchR; dy++) {
        for (let dx = -searchR;dx <= searchR; dx++) {
          if (dx * dx + dy * dy > searchR * searchR)
            continue;
          const x = cx + dx;
          const y = cy + dy;
          if (x < 0 || x >= width || y < 0 || y >= height)
            continue;
          let tooClose = false;
          for (const prev of peaks) {
            const pdx = x - prev.x;
            const pdy = y - prev.y;
            if (pdx * pdx + pdy * pdy < minSepSq) {
              tooClose = true;
              break;
            }
          }
          if (tooClose)
            continue;
          const h = heightMap[y * width + x];
          if (h > bestH) {
            bestH = h;
            bestX = x;
            bestY = y;
          }
        }
      }
      if (bestH > -Infinity) {
        peaks.push({ x: bestX, y: bestY, elevation: bestH, isPrimary: spec.isPrimary });
      }
    }
    peaks.sort((a, b) => b.elevation - a.elevation);
    if (peaks.length > 0) {
      for (let i = 0;i < peaks.length; i++)
        peaks[i].isPrimary = i === 0;
    }
    return peaks;
  }
  function computeDistanceToMask(width, height, mask) {
    const total = width * height;
    const dist = new Int16Array(total);
    dist.fill(32000);
    const queue = new Int32Array(total);
    let head = 0;
    let tail = 0;
    for (let i = 0;i < total; i++) {
      if (mask[i] === 1) {
        dist[i] = 0;
        queue[tail++] = i;
      }
    }
    while (head < tail) {
      const cur = queue[head++];
      const nextDist = dist[cur] + 1;
      const x = cur % width;
      const y = cur / width | 0;
      for (let d = 0;d < 4; d++) {
        const nx = x + DIR4_X[d];
        const ny = y + DIR4_Y[d];
        if (nx < 0 || nx >= width || ny < 0 || ny >= height)
          continue;
        const nIdx = ny * width + nx;
        if (dist[nIdx] > nextDist) {
          dist[nIdx] = nextDist;
          queue[tail++] = nIdx;
        }
      }
    }
    return dist;
  }
  function extractLakeInfo(width, height, heightMap, waterTypeMap, lakeWaterLevel, fallbackSpec) {
    let sumX = 0;
    let sumY = 0;
    let count = 0;
    let minBed = Infinity;
    let minX = width;
    let minY = height;
    let maxX = -1;
    let maxY = -1;
    for (let y = 0;y < height; y++) {
      for (let x = 0;x < width; x++) {
        const idx = y * width + x;
        if (waterTypeMap[idx] === WaterType.Lake) {
          sumX += x;
          sumY += y;
          count++;
          if (heightMap[idx] < minBed)
            minBed = heightMap[idx];
          if (x < minX)
            minX = x;
          if (y < minY)
            minY = y;
          if (x > maxX)
            maxX = x;
          if (y > maxY)
            maxY = y;
        }
      }
    }
    if (count === 0) {
      return {
        center: { x: fallbackSpec.cx, y: fallbackSpec.cy },
        waterLevel: lakeWaterLevel,
        minBedElevation: lakeWaterLevel,
        cellCount: 0,
        bounds: { minX: 0, minY: 0, maxX: 0, maxY: 0 }
      };
    }
    return {
      center: { x: sumX / count, y: sumY / count },
      waterLevel: lakeWaterLevel,
      minBedElevation: minBed,
      cellCount: count,
      bounds: { minX, minY, maxX, maxY }
    };
  }
  function computeDistanceToWater(width, height, waterTypeMap, targetType) {
    const total = width * height;
    const dist = new Int16Array(total);
    dist.fill(32000);
    const queue = new Int32Array(total);
    let head = 0;
    let tail = 0;
    for (let i = 0;i < total; i++) {
      const wt = waterTypeMap[i];
      if (targetType === "any" ? wt !== WaterType.None : wt === targetType) {
        dist[i] = 0;
        queue[tail++] = i;
      }
    }
    while (head < tail) {
      const cur = queue[head++];
      const nextDist = dist[cur] + 1;
      const x = cur % width;
      const y = cur / width | 0;
      for (let d = 0;d < 4; d++) {
        const nx = x + DIR4_X[d];
        const ny = y + DIR4_Y[d];
        if (nx < 0 || nx >= width || ny < 0 || ny >= height)
          continue;
        const nIdx = ny * width + nx;
        if (dist[nIdx] > nextDist) {
          dist[nIdx] = nextDist;
          queue[tail++] = nIdx;
        }
      }
    }
    return dist;
  }
  function detectFlatCandidates(width, height, heightMap, waterTypeMap, patchRadius, seaLevel, mountainHeight, minDim) {
    const distAnyWater = computeDistanceToWater(width, height, waterTypeMap, "any");
    const distLake = computeDistanceToWater(width, height, waterTypeMap, WaterType.Lake);
    const distRiver = computeDistanceToWater(width, height, waterTypeMap, WaterType.River);
    const distSea = computeDistanceToWater(width, height, waterTypeMap, WaterType.Sea);
    const slopeMap = new Float32Array(width * height);
    for (let y = 1;y < height - 1; y++) {
      for (let x = 1;x < width - 1; x++) {
        const idx = y * width + x;
        const h = heightMap[idx];
        let maxS = 0;
        for (let d = 0;d < 4; d++) {
          const s = Math.abs(heightMap[(y + DIR4_Y[d]) * width + (x + DIR4_X[d])] - h);
          if (s > maxS)
            maxS = s;
        }
        slopeMap[idx] = maxS;
      }
    }
    const maxElev = seaLevel + Math.min(7.5, mountainHeight * 0.35);
    const minElev = seaLevel + 0.45;
    const maxHeightRange = 1.65;
    const maxPatchSlope = 0.42;
    const rawCandidates = [];
    const margin = patchRadius + 3;
    const maxCheckR = Math.min(15, Math.floor(minDim * 0.085));
    for (let y = margin;y < height - margin; y += 3) {
      for (let x = margin;x < width - margin; x += 3) {
        const cIdx = y * width + x;
        if (distAnyWater[cIdx] < patchRadius + 2)
          continue;
        const centerH = heightMap[cIdx];
        if (centerH < minElev || centerH > maxElev)
          continue;
        let minH = Infinity;
        let maxH = -Infinity;
        let maxS = 0;
        let sumH = 0;
        let count = 0;
        let ok = true;
        for (let dy = -patchRadius;dy <= patchRadius && ok; dy++) {
          for (let dx = -patchRadius;dx <= patchRadius; dx++) {
            if (dx * dx + dy * dy > patchRadius * patchRadius)
              continue;
            const idx = (y + dy) * width + (x + dx);
            if (waterTypeMap[idx] !== WaterType.None) {
              ok = false;
              break;
            }
            const h = heightMap[idx];
            if (h < minH)
              minH = h;
            if (h > maxH)
              maxH = h;
            const s = slopeMap[idx];
            if (s > maxS)
              maxS = s;
            sumH += h;
            count++;
          }
        }
        if (!ok || count === 0)
          continue;
        const heightRange = maxH - minH;
        if (heightRange > maxHeightRange || maxS > maxPatchSlope)
          continue;
        const meanH = sumH / count;
        let usableRadius = patchRadius;
        const limitR = Math.min(maxCheckR, distAnyWater[cIdx] - 1);
        for (let r = patchRadius + 1;r <= limitR; r++) {
          let ringOk = true;
          const steps = r * 4;
          for (let k = 0;k < steps; k++) {
            const a = k / steps * Math.PI * 2;
            const rx = Math.round(x + Math.cos(a) * r);
            const ry = Math.round(y + Math.sin(a) * r);
            if (rx < 1 || rx >= width - 1 || ry < 1 || ry >= height - 1) {
              ringOk = false;
              break;
            }
            const rIdx = ry * width + rx;
            if (waterTypeMap[rIdx] !== WaterType.None || Math.abs(heightMap[rIdx] - meanH) > 1.6 || slopeMap[rIdx] > 0.5) {
              ringOk = false;
              break;
            }
          }
          if (ringOk)
            usableRadius = r;
          else
            break;
        }
        const dLake = distLake[cIdx];
        const dRiver = distRiver[cIdx];
        const dSea = distSea[cIdx];
        let tag = "meadow";
        if (dLake <= patchRadius + 12)
          tag = "lakeside";
        else if (dRiver <= patchRadius + 10)
          tag = "riverside";
        else if (dSea <= patchRadius + 12)
          tag = "coastal";
        const flatScore = (maxHeightRange - heightRange) * 28 + (maxPatchSlope - maxS) * 45;
        const sizeScore = (usableRadius - patchRadius) * 6;
        const scenicScore = tag === "lakeside" ? 16 : tag === "riverside" ? 12 : tag === "coastal" ? 11 : 7;
        rawCandidates.push({
          x,
          y,
          elevation: meanH,
          usableRadius,
          heightRange,
          maxSlope: maxS,
          tag,
          score: flatScore + sizeScore + scenicScore
        });
      }
    }
    rawCandidates.sort((a, b) => b.score - a.score);
    const minSpacing = Math.max(patchRadius * 3.2, minDim * 0.14);
    const selected = [];
    const usedTags = new Set;
    while (selected.length < 6 && rawCandidates.length > 0) {
      let bestIdx = -1;
      let bestAdjusted = -Infinity;
      for (let i = 0;i < rawCandidates.length; i++) {
        const c = rawCandidates[i];
        let tooClose = false;
        for (const s of selected) {
          if (Math.hypot(c.x - s.x, c.y - s.y) < minSpacing) {
            tooClose = true;
            break;
          }
        }
        if (tooClose)
          continue;
        const diversityBonus = usedTags.has(c.tag) ? 0 : 14;
        const adj = c.score + diversityBonus;
        if (adj > bestAdjusted) {
          bestAdjusted = adj;
          bestIdx = i;
        }
      }
      if (bestIdx === -1)
        break;
      const chosen = rawCandidates[bestIdx];
      selected.push(chosen);
      usedTags.add(chosen.tag);
    }
    return selected;
  }
  function computeStats(heightMap, waterTypeMap, attempts) {
    const total = heightMap.length;
    let landCells = 0;
    let seaCells = 0;
    let riverCells = 0;
    let lakeCells = 0;
    let minElevation = Infinity;
    let maxElevation = -Infinity;
    let landElevSum = 0;
    for (let i = 0;i < total; i++) {
      const h = heightMap[i];
      if (h < minElevation)
        minElevation = h;
      if (h > maxElevation)
        maxElevation = h;
      const wt = waterTypeMap[i];
      if (wt === WaterType.None) {
        landCells++;
        landElevSum += h;
      } else if (wt === WaterType.Sea) {
        seaCells++;
      } else if (wt === WaterType.River) {
        riverCells++;
      } else if (wt === WaterType.Lake) {
        lakeCells++;
      }
    }
    return {
      landCells,
      seaCells,
      riverCells,
      lakeCells,
      landRatio: (landCells + riverCells + lakeCells) / total,
      minElevation,
      maxElevation,
      meanLandElevation: landCells > 0 ? landElevSum / landCells : 0,
      attempts
    };
  }
  function validateTerrain(terrain, options) {
    const opts = resolveOptions(options);
    const { width, height, seaLevel, heightMap, waterLevelMap, waterDepthMap, waterTypeMap } = terrain;
    const total = width * height;
    const issues = [];
    for (let i = 0;i < total; i++) {
      const h = heightMap[i];
      const wl = waterLevelMap[i];
      const wd = waterDepthMap[i];
      if (!Number.isFinite(h) || !Number.isFinite(wl) || !Number.isFinite(wd)) {
        issues.push("Non-finite elevation/water value detected");
        break;
      }
      const wt = waterTypeMap[i];
      if (wt === WaterType.None) {
        if (wd !== 0 || h <= seaLevel) {
          issues.push("Dry land cell has invalid depth or elevation <= seaLevel");
          break;
        }
      } else {
        if (wd <= 0 || wl <= h) {
          issues.push("Water cell has non-positive depth");
          break;
        }
      }
    }
    let borderOk = true;
    for (let x = 0;x < width; x++) {
      if (waterTypeMap[x] !== WaterType.Sea || waterTypeMap[(height - 1) * width + x] !== WaterType.Sea) {
        borderOk = false;
        break;
      }
    }
    for (let y = 0;y < height && borderOk; y++) {
      if (waterTypeMap[y * width] !== WaterType.Sea || waterTypeMap[y * width + (width - 1)] !== WaterType.Sea) {
        borderOk = false;
        break;
      }
    }
    if (!borderOk) {
      issues.push("Island touches map boundary (outer border is not fully Sea)");
    }
    if (terrain.stats.landRatio < 0.3 || terrain.stats.landRatio > 0.68) {
      issues.push(`Island area ratio out of range: ${terrain.stats.landRatio.toFixed(3)}`);
    }
    const minPeakHeight = seaLevel + opts.mountainHeight * 0.85;
    if (terrain.stats.maxElevation < minPeakHeight) {
      issues.push(`Peak elevation too low: ${terrain.stats.maxElevation.toFixed(2)} < ${minPeakHeight.toFixed(2)}`);
    }
    const minLakeCells = Math.max(40, Math.floor(Math.PI * opts.lakeRadius * opts.lakeRadius * 0.45));
    if (terrain.lake.cellCount < minLakeCells) {
      issues.push(`Lake too small: ${terrain.lake.cellCount} < ${minLakeCells}`);
    }
    let lakeTouchesSea = false;
    for (let y = 1;y < height - 1 && !lakeTouchesSea; y++) {
      for (let x = 1;x < width - 1; x++) {
        if (waterTypeMap[y * width + x] !== WaterType.Lake)
          continue;
        for (let d = 0;d < 8; d++) {
          if (waterTypeMap[(y + DIR8_Y[d]) * width + (x + DIR8_X[d])] === WaterType.Sea) {
            lakeTouchesSea = true;
            break;
          }
        }
      }
    }
    if (lakeTouchesSea) {
      issues.push("Lake directly touches Sea cells");
    }
    const inflow = terrain.rivers.find((r) => r.kind === "inflow");
    if (!inflow || inflow.points.length < 3) {
      issues.push("Missing mountain-to-lake inflow river");
    } else {
      const minSourceElev = terrain.lake.waterLevel + opts.mountainHeight * 0.22;
      if (inflow.sourceElevation < minSourceElev) {
        issues.push(`Inflow river source not high enough on mountain: ${inflow.sourceElevation.toFixed(2)}`);
      }
      if (!isPolylineMonotonic(inflow.points)) {
        issues.push("Inflow river waterLevel is not monotonically non-increasing");
      }
      const startPt = inflow.points[0];
      if (!isRiverConnectedToTarget(width, height, waterTypeMap, Math.round(startPt.x), Math.round(startPt.y), WaterType.Lake)) {
        issues.push("Inflow river cells are not 4-connected from mountain source to Lake");
      }
    }
    if (opts.includeOutflowRiver) {
      const outflow = terrain.rivers.find((r) => r.kind === "outflow");
      if (!outflow || outflow.points.length < 3) {
        issues.push("Missing lake-to-sea outflow river");
      } else {
        if (!isPolylineMonotonic(outflow.points)) {
          issues.push("Outflow river waterLevel is not monotonically non-increasing");
        }
        const startPt = outflow.points[0];
        const touchesLake = isRiverConnectedToTarget(width, height, waterTypeMap, Math.round(startPt.x), Math.round(startPt.y), WaterType.Lake);
        const touchesSea = isRiverConnectedToTarget(width, height, waterTypeMap, Math.round(startPt.x), Math.round(startPt.y), WaterType.Sea);
        if (!touchesLake || !touchesSea) {
          issues.push("Outflow river cells do not connect Lake to Sea");
        }
      }
    }
    if (terrain.flatCandidates.length < opts.minFlatCandidates) {
      issues.push(`Too few flat candidates: ${terrain.flatCandidates.length} < ${opts.minFlatCandidates}`);
    }
    return { ok: issues.length === 0, issues };
  }
  function isPolylineMonotonic(points) {
    for (let i = 1;i < points.length; i++) {
      if (points[i].waterLevel > points[i - 1].waterLevel + 0.0001) {
        return false;
      }
    }
    return true;
  }
  function isRiverConnectedToTarget(width, height, waterTypeMap, startX, startY, targetWaterType) {
    const total = width * height;
    const visited = new Uint8Array(total);
    const queue = new Int32Array(total);
    let head = 0;
    let tail = 0;
    for (let dy = -1;dy <= 1; dy++) {
      for (let dx = -1;dx <= 1; dx++) {
        const x = clamp(startX + dx, 0, width - 1);
        const y = clamp(startY + dy, 0, height - 1);
        const idx = y * width + x;
        if (waterTypeMap[idx] === WaterType.River && !visited[idx]) {
          visited[idx] = 1;
          queue[tail++] = idx;
        }
      }
    }
    while (head < tail) {
      const cur = queue[head++];
      const x = cur % width;
      const y = cur / width | 0;
      for (let d = 0;d < 4; d++) {
        const nx = x + DIR4_X[d];
        const ny = y + DIR4_Y[d];
        if (nx < 0 || nx >= width || ny < 0 || ny >= height)
          continue;
        const nIdx = ny * width + nx;
        if (waterTypeMap[nIdx] === targetWaterType)
          return true;
        if (waterTypeMap[nIdx] === WaterType.River && !visited[nIdx]) {
          visited[nIdx] = 1;
          queue[tail++] = nIdx;
        }
      }
    }
    return false;
  }
  function generateTerrain(seed, options) {
    const opts = resolveOptions(options);
    const baseSeed = normalizeSeed(seed);
    let bestTerrain = null;
    for (let attempt = 1;attempt <= opts.maxRetries; attempt++) {
      const attemptSeed = attempt === 1 ? baseSeed : normalizeSeed(`${baseSeed}:retry:${attempt}`);
      const terrain = generateAttempt(seed, baseSeed, attemptSeed, attempt, opts);
      if (terrain.validation.ok) {
        return terrain;
      }
      if (bestTerrain === null || terrain.validation.issues.length < bestTerrain.validation.issues.length) {
        bestTerrain = terrain;
      }
    }
    return bestTerrain;
  }

  // ../../tmp/tg-entry.ts
  window.TerrainGen = { generateTerrain, validateTerrain, WaterType };
})();

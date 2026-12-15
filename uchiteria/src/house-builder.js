/* うちてりあ 10段階 外装・内装・家具ビルダー
   Tier 1 テクスチャ/マテリアル・InstancedMesh を活用し、
   テント -> 小屋 -> 平屋(柵) -> 広い平屋 -> 二階建て(塀) -> 広い二階建て ->
   お屋敷(中庭) -> 大邸宅 -> 小さなお城 -> お城(バラ園・遠い正門・3F大空間)
   を軽量かつ高精細に構築する。 */
(function (root, factory) {
  "use strict";
  root.UchiteriaHouse = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var STAGES = [
    { id:0, name:"テント",       need:6,   w:5.0,  d:4.2,  floors:1, floorH:[2.7],           siteR:4.6,  extW:3.4,  extD:2.6, extZOff:0.0,  gateZ:4.0 },
    { id:1, name:"小屋",         need:10,  w:6.8,  d:4.8,  floors:1, floorH:[2.8],           siteR:5.8,  extW:4.8,  extD:3.6, extZOff:-0.4, gateZ:4.8 },
    { id:2, name:"平屋のおうち", need:14,  w:9.2,  d:5.8,  floors:1, floorH:[3.0],           siteR:7.8,  extW:6.4,  extD:4.4, extZOff:-0.8, gateZ:6.4 },
    { id:3, name:"広い平屋",     need:18,  w:12.4, d:6.8,  floors:1, floorH:[3.0],           siteR:9.8,  extW:8.8,  extD:5.0, extZOff:-1.2, gateZ:8.2 },
    { id:4, name:"二階建て",     need:24,  w:11.6, d:6.8,  floors:2, floorH:[3.0, 2.9],      siteR:10.6, extW:7.6,  extD:5.0, extZOff:-1.6, gateZ:9.0 },
    { id:5, name:"広い二階建て", need:30,  w:14.6, d:7.6,  floors:2, floorH:[3.1, 3.0],      siteR:12.4, extW:9.6,  extD:5.6, extZOff:-2.2, gateZ:10.6 },
    { id:6, name:"お屋敷",       need:38,  w:18.4, d:8.8,  floors:2, floorH:[3.6, 3.3],      siteR:15.0, extW:11.6, extD:6.0, extZOff:-4.0, gateZ:13.0 },
    { id:7, name:"大邸宅",       need:48,  w:22.0, d:9.6,  floors:2, floorH:[4.0, 3.5],      siteR:17.5, extW:13.8, extD:6.6, extZOff:-5.2, gateZ:15.2 },
    { id:8, name:"小さなお城",   need:60,  w:26.0, d:10.4, floors:3, floorH:[4.4, 3.6, 3.4], siteR:19.8, extW:15.2, extD:7.4, extZOff:-6.0, gateZ:17.2 },
    { id:9, name:"お城",         need:999, w:32.0, d:11.6, floors:3, floorH:[5.2, 4.0, 3.8], siteR:22.0, extW:17.2, extD:8.6, extZOff:-7.0, gateZ:19.5 }
  ];

  function floorBaseY(stageIdx, floor) {
    var st = STAGES[stageIdx] || STAGES[0];
    var y = 0;
    for (var i = 0; i < floor && i < st.floorH.length; i++) y += st.floorH[i];
    return y;
  }
  function floorHeightAt(stageIdx, floor) {
    var st = STAGES[stageIdx] || STAGES[0];
    return st.floorH[Math.min(floor, st.floorH.length - 1)] || 3.0;
  }
  function totalInteriorHeight(stageIdx) {
    var st = STAGES[stageIdx] || STAGES[0];
    var y = 0;
    for (var i = 0; i < st.floorH.length; i++) y += st.floorH[i];
    return y;
  }

  /* 各段階・各階の間仕切りX座標（ドールハウス断面で奥側を仕切り、手前は開いて通行・視認性を両立） */
  function getRoomPartitions(stageIdx, floor) {
    if (stageIdx <= 1) return [];
    if (stageIdx === 2) return floor === 0 ? [1.4] : [];
    if (stageIdx === 3) return floor === 0 ? [-1.8, 2.4] : [];
    if (stageIdx === 4) return floor === 0 ? [-1.8] : [0.0];
    if (stageIdx === 5) return floor === 0 ? [-2.6, 2.4] : [-2.4, 2.4];
    if (stageIdx === 6) return floor === 0 ? [-3.8, 3.8] : [-4.6, 0.0, 4.6];
    if (stageIdx === 7) return floor === 0 ? [-4.8, 4.8] : [-5.5, 0.0, 5.5];
    if (stageIdx === 8) {
      if (floor === 0) return [-5.8, 5.8];
      if (floor === 1) return [-6.5, 0.0, 6.5];
      return [-6.2, 6.2];
    }
    // stage 9: お城 (w=32)
    if (floor === 0) return [-7.6, 7.6];
    if (floor === 1) return [-8.4, -2.8, 2.8, 8.4];
    return [-8.2, 8.2];
  }

  /* 階段ウェイポイント（0<->1, 1<->2 の多層対応） */
  function getStairPoints(stageIdx, fromFloor, toFloor) {
    var st = STAGES[stageIdx] || STAGES[0];
    var w = st.w, d = st.d;
    if (stageIdx >= 6 && Math.min(fromFloor, toFloor) === 0) {
      // お屋敷〜お城: 中央大階段
      return {
        low: { x: 0, z: -d / 2 + 2.8, floor: 0 },
        high: { x: 0, z: -d / 2 + 1.3, floor: 1 }
      };
    }
    if (Math.min(fromFloor, toFloor) === 1) {
      // 2F <-> 3F: 右寄り石階段
      var sx2 = w / 2 - 2.0;
      return {
        low: { x: sx2, z: d / 2 - 1.4, floor: 1 },
        high: { x: sx2, z: -d / 2 + 1.5, floor: 2 }
      };
    }
    // 一般二階建て: 右端木階段
    var sx = w / 2 - 1.0;
    return {
      low: { x: sx, z: d / 2 - 1.0, floor: 0 },
      high: { x: sx, z: -d / 2 + 1.2, floor: 1 }
    };
  }

  function createBuilder(THREE, gfx, helpers) {
    var mat = helpers.mat;
    var box = helpers.box;
    var cyl = helpers.cyl;
    var sph = helpers.sph;
    var cone = helpers.cone;

    function addMesh(geo, material, x, y, z, parent, cast, recv) {
      var m = new THREE.Mesh(geo, material);
      m.position.set(x || 0, y || 0, z || 0);
      m.castShadow = cast !== false;
      m.receiveShadow = recv !== false;
      if (parent) parent.add(m);
      return m;
    }

    function tbox(w, h, d, material, x, y, z, parent, cast, recv) {
      return addMesh(new THREE.BoxGeometry(w, h, d), material, x, y, z, parent, cast, recv);
    }

    function rbox(w, h, d, material, x, y, z, parent, rad) {
      return addMesh(gfx.roundedBoxGeo(w, h, d, rad || 0.05), material, x, y, z, parent, true, true);
    }

    function addInstanced(geo, material, items, parent, cast, recv) {
      if (!items.length) return null;
      var im = new THREE.InstancedMesh(geo, material, items.length);
      var dummy = new THREE.Object3D();
      var hasColor = items[0] && items[0].c !== undefined;
      var col = new THREE.Color();
      for (var i = 0; i < items.length; i++) {
        var it = items[i];
        dummy.position.set(it.x || 0, it.y || 0, it.z || 0);
        dummy.rotation.set(it.rx || 0, it.ry || 0, it.rz || 0);
        dummy.scale.set(it.sx || 1, it.sy || 1, it.sz || 1);
        dummy.updateMatrix();
        im.setMatrixAt(i, dummy.matrix);
        if (hasColor) {
          col.setHex(it.c);
          im.setColorAt(i, col);
        }
      }
      im.castShadow = cast !== false;
      im.receiveShadow = recv !== false;
      parent.add(im);
      return im;
    }

    function roofPrism(w, h, d, material, x, y, z, parent) {
      var shape = new THREE.Shape();
      shape.moveTo(-w / 2, 0);
      shape.lineTo(w / 2, 0);
      shape.lineTo(0, h);
      shape.closePath();
      var geo = new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false });
      geo.translate(0, 0, -d / 2);
      var m = new THREE.Mesh(geo, material);
      m.position.set(x, y, z);
      m.castShadow = true;
      m.receiveShadow = true;
      parent.add(m);
      return m;
    }

    function addExtWindow(parent, x, y, z, ry, scale, windowMats, arched, shuttersColor, stoneSill) {
      var g = new THREE.Group();
      g.position.set(x, y, z);
      g.rotation.y = ry || 0;
      g.scale.setScalar(scale || 1);
      var frameMat = mat(0xfdfaf3, 0.72);
      tbox(0.78, 0.94, 0.09, frameMat, 0, 0, 0, g);
      if (arched) {
        var af = addMesh(new THREE.CylinderGeometry(0.39, 0.39, 0.09, 14), frameMat, 0, 0.47, 0, g);
        af.rotation.x = Math.PI / 2;
      }
      var wm = new THREE.MeshStandardMaterial({
        color: 0xaad8ee, roughness: 0.14, metalness: 0.15,
        emissive: 0xffbe5c, emissiveIntensity: 0
      });
      var glass = addMesh(new THREE.BoxGeometry(0.62, 0.78, 0.1), wm, 0, 0, 0.015, g, false, false);
      if (arched) {
        var ag = addMesh(new THREE.CylinderGeometry(0.31, 0.31, 0.1, 14), wm, 0, 0.39, 0.015, g, false, false);
        ag.rotation.x = Math.PI / 2;
      }
      windowMats.push(wm);
      tbox(0.06, 0.82, 0.12, frameMat, 0, 0, 0.02, g, false, false);
      tbox(0.64, 0.06, 0.12, frameMat, 0, 0.04, 0.02, g, false, false);
      if (shuttersColor) {
        var sm = mat(shuttersColor, 0.82);
        tbox(0.24, 0.92, 0.06, sm, -0.52, 0, 0.03, g);
        tbox(0.24, 0.92, 0.06, sm, 0.52, 0, 0.03, g);
      } else if (stoneSill) {
        tbox(0.92, 0.14, 0.24, mat(0xe6dfd0, 0.78), 0, -0.52, 0.08, g);
      } else {
        // flower box
        tbox(0.84, 0.17, 0.25, mat(0x9a6d45, 0.85), 0, -0.55, 0.11, g);
        var fcols = [0xf28bb4, 0xf5c542, 0xff8a75];
        for (var i = 0; i < 3; i++) {
          sph(0.11, fcols[i], -0.26 + i * 0.26, -0.4, 0.13, g, 1, 0.8, 1);
        }
      }
      parent.add(g);
      return g;
    }

    function addExtDoor(parent, x, y, z, ry, color, scale, windowMats) {
      var g = new THREE.Group();
      g.position.set(x, y, z);
      g.rotation.y = ry || 0;
      g.scale.setScalar(scale || 1);
      var frameMat = mat(0xfdfaf3, 0.7);
      var doorMat = gfx.getTexMat("woodSiding", { color: color || 0xb85f3e, rx: 1, ry: 2, rough: 0.72, bump: "woodSidingBump", bumpScale: 0.02 });
      tbox(1.06, 1.72, 0.12, frameMat, 0, 0.86, 0, g);
      tbox(0.88, 1.58, 0.14, doorMat, 0, 0.79, 0.02, g);
      var arch = addMesh(new THREE.CylinderGeometry(0.44, 0.44, 0.14, 16), doorMat, 0, 1.58, 0.02, g);
      arch.rotation.x = Math.PI / 2;
      var archF = addMesh(new THREE.CylinderGeometry(0.53, 0.53, 0.11, 16), frameMat, 0, 1.58, 0, g);
      archF.rotation.x = Math.PI / 2;
      addMesh(new THREE.SphereGeometry(0.065, 10, 8), mat(0xe8be54, 0.25), 0.28, 0.82, 0.13, g);
      var wm = new THREE.MeshStandardMaterial({
        color: 0xaad8ee, roughness: 0.15, metalness: 0.15,
        emissive: 0xffbe5c, emissiveIntensity: 0
      });
      var win = addMesh(new THREE.CircleGeometry(0.18, 14), wm, 0, 1.32, 0.1, g, false, false);
      windowMats.push(wm);
      parent.add(g);
      return g;
    }

    function addLampPost(parent, x, y, z, windowMats, tall, addLight) {
      var g = new THREE.Group();
      g.position.set(x, y, z);
      var h = tall ? 2.3 : 1.55;
      var ironMat = mat(0x3a4046, 0.42);
      addMesh(new THREE.CylinderGeometry(0.08, 0.12, 0.28, 8), ironMat, 0, 0.14, 0, g);
      addMesh(new THREE.CylinderGeometry(0.045, 0.06, h, 8), ironMat, 0, h * 0.5 + 0.12, 0, g);
      var lampMat = new THREE.MeshStandardMaterial({
        color: 0xfff5d6, roughness: 0.25, emissive: 0xffc46b, emissiveIntensity: 0.2
      });
      addMesh(new THREE.SphereGeometry(tall ? 0.22 : 0.18, 12, 10), lampMat, 0, h + 0.24, 0, g, false, false);
      addMesh(new THREE.ConeGeometry(tall ? 0.26 : 0.22, 0.18, 8), ironMat, 0, h + 0.44, 0, g);
      windowMats.push(lampMat);
      var pl = null;
      if (addLight) {
        pl = new THREE.PointLight(0xffc46b, 0, tall ? 18 : 12);
        pl.position.y = h + 0.35;
        g.add(pl);
      }
      parent.add(g);
      return pl;
    }

    function addFountain(parent, x, y, z, tiers, waterMat) {
      var g = new THREE.Group();
      g.position.set(x, y, z);
      var stone = gfx.getTexMat("stoneWall", { color: 0xf0ebe0, rx: 2, ry: 1, rough: 0.72, bump: "stoneWallBump", bumpScale: 0.025 });
      var r0 = tiers >= 3 ? 2.7 : (tiers === 2 ? 2.1 : 1.55);
      // outer rim + basin (keep stone base clearly below water surface to prevent Z-fighting)
      addMesh(new THREE.CylinderGeometry(r0, r0 + 0.18, 0.34, 24), stone, 0, 0.17, 0, g);
      var rim = addMesh(new THREE.TorusGeometry(r0 - 0.06, 0.17, 10, 28), stone, 0, 0.44, 0, g);
      rim.rotation.x = Math.PI / 2;
      var wMat = new THREE.MeshStandardMaterial({ color: 0x4fc0e8, roughness: 0.12, metalness: 0.18, transparent: true, opacity: 0.88 });
      addMesh(new THREE.CylinderGeometry(r0 - 0.16, r0 - 0.16, 0.06, 24), wMat, 0, 0.42, 0, g, false, true);
      // central pedestal + bowls
      var hAcc = 0.45;
      for (var t = 0; t < tiers; t++) {
        var pr = 0.28 - t * 0.05;
        var ph = 0.78 - t * 0.1;
        addMesh(new THREE.CylinderGeometry(pr * 0.8, pr, ph, 14), stone, 0, hAcc + ph * 0.5, 0, g);
        hAcc += ph;
        var br = (r0 * 0.56) * Math.pow(0.68, t);
        addMesh(new THREE.CylinderGeometry(br, br * 0.38, 0.2, 18), stone, 0, hAcc + 0.04, 0, g);
        addMesh(new THREE.CylinderGeometry(br * 0.84, br * 0.84, 0.04, 18), wMat, 0, hAcc + 0.19, 0, g, false, false);
        hAcc += 0.18;
      }
      // top finial + sparkling spray
      addMesh(new THREE.SphereGeometry(0.18, 12, 10), stone, 0, hAcc + 0.15, 0, g);
      var sprayMat = new THREE.MeshStandardMaterial({ color: 0xe6f9ff, roughness: 0.15, transparent: true, opacity: 0.72 });
      var spray = addMesh(new THREE.ConeGeometry(0.35, 0.85, 10), sprayMat, 0, hAcc + 0.55, 0, g, false, false);
      spray.rotation.x = Math.PI;
      g.userData.fountainSpray = spray;
      parent.add(g);
      return g;
    }

    function addGardenTree(parent, x, y, z, scale) {
      var s = scale || 1;
      var trunkMat = mat(0x7c5335, 0.92);
      addMesh(new THREE.CylinderGeometry(0.1 * s, 0.16 * s, 1.0 * s, 8), trunkMat, x, y + 0.5 * s, z, parent);
      addMesh(new THREE.SphereGeometry(0.65 * s, 12, 10), mat(0x4fa357, 0.88), x, y + 1.35 * s, z, parent);
      addMesh(new THREE.SphereGeometry(0.42 * s, 10, 8), mat(0x69bc65, 0.88), x + 0.32 * s, y + 1.08 * s, z + 0.18 * s, parent);
    }

    function addRoseArch(parent, x, y, z, ry) {
      var g = new THREE.Group();
      g.position.set(x, y, z);
      g.rotation.y = ry || 0;
      var white = mat(0xfbf7f0, 0.7);
      var green = mat(0x3f8b4b, 0.85);
      // pillars
      tbox(0.14, 2.3, 0.14, white, -1.65, 1.15, 0, g);
      tbox(0.14, 2.3, 0.14, white, 1.65, 1.15, 0, g);
      tbox(0.14, 2.3, 0.14, white, -1.65, 1.15, 0.65, g);
      tbox(0.14, 2.3, 0.14, white, 1.65, 1.15, 0.65, g);
      // arch top
      var arch = addMesh(new THREE.TorusGeometry(1.65, 0.11, 8, 20, Math.PI), white, 0, 2.25, 0.32, g);
      var vine = addMesh(new THREE.TorusGeometry(1.68, 0.22, 8, 20, Math.PI), green, 0, 2.28, 0.32, g);
      // roses dotted along arch
      var rCols = [0xd9385a, 0xf47ca4, 0xfff3d8, 0xf25c78];
      for (var i = 0; i <= 10; i++) {
        var a = (i / 10) * Math.PI;
        addMesh(new THREE.SphereGeometry(0.12, 8, 7), mat(rCols[i % rCols.length], 0.7),
          Math.cos(a) * 1.72, 2.28 + Math.sin(a) * 1.72, 0.32 + (i % 2 ? 0.18 : -0.18), g, false, false);
      }
      parent.add(g);
    }

    /* ======================================================================
       EXTERIOR BUILDER (10 STAGES)
       ====================================================================== */
    function buildHouseExterior(ctx) {
      var stIdx = ctx.stage;
      var st = STAGES[stIdx] || STAGES[0];
      var houseGroup = new THREE.Group();
      var windowMats = [];
      var lamps = [];
      var fountains = [];

      var baseY = ctx.baseY;
      houseGroup.position.set(ctx.x, baseY, ctx.z);
      houseGroup.rotation.y = ctx.ry || 0;

      var W = st.extW, D = st.extD, R = st.siteR, zOff = st.extZOff, gateZ = st.gateZ;

      // ---- 1. Site foundation / terrace / lawn / gravel path ----
      if (stIdx >= 6) {
        // Grand stone terrace (extends downward so slopes or reclaimed seaside look like real castle masonry!)
        var stoneTerraceMat = gfx.getTexMat("stoneWall", {
          color: stIdx >= 8 ? 0xe5dfd2 : 0xeae2d2, rx: Math.round(R * 0.9), ry: 2,
          rough: 0.84, bump: "stoneWallBump", bumpScale: 0.05
        });
        var terraceH = stIdx >= 8 ? 3.8 : 2.8;
        addMesh(new THREE.CylinderGeometry(R, R + 0.85, terraceH, 40), stoneTerraceMat, 0, -terraceH / 2 + 0.18, 0, houseGroup, false, true);
        // top manicured lawn surface
        var lawnMat = gfx.getTexMat("grassDetail", { color: stIdx >= 8 ? 0x67b857 : 0x72c25d, rx: Math.round(R * 0.7), ry: Math.round(R * 0.7), rough: 0.94 });
        addMesh(new THREE.CylinderGeometry(R - 0.18, R - 0.18, 0.12, 40), lawnMat, 0, 0.18, 0, houseGroup, false, true);
      } else {
        // Warm earth/stone foundation disc + lawn
        var baseMat = gfx.getTexMat("gravelPath", { color: 0xe8dcc2, rx: 5, ry: 5, rough: 0.92, bump: "gravelPathBump", bumpScale: 0.025 });
        addMesh(new THREE.CylinderGeometry(R * 0.94, R * 1.02, 1.4, 32), baseMat, 0, -0.58, 0, houseGroup, false, true);
        if (stIdx >= 2) {
          var yardMat = gfx.getTexMat("grassDetail", { color: 0x76c45f, rx: 6, ry: 6, rough: 0.95 });
          addMesh(new THREE.CylinderGeometry(R * 0.9, R * 0.9, 0.08, 32), yardMat, 0, 0.13, 0, houseGroup, false, true);
        }
      }

      // Main approach path from front door to gate
      var doorLocalZ = zOff + D / 2;
      var pathMat = gfx.getTexMat("gravelPath", {
        color: stIdx >= 8 ? 0xe8e1d2 : 0xe2d6be, rx: stIdx >= 8 ? 2 : 1, ry: Math.max(2, Math.round((gateZ - doorLocalZ) * 0.6)),
        rough: 0.86, bump: "gravelPathBump", bumpScale: 0.03
      });
      if (stIdx >= 4) {
        var pathLen = Math.max(2.0, gateZ - doorLocalZ + 1.4);
        var pathW = stIdx >= 9 ? 3.2 : (stIdx >= 7 ? 2.6 : (stIdx >= 6 ? 2.2 : 1.55));
        tbox(pathW, 0.09, pathLen, pathMat, 0, 0.22, doorLocalZ + pathLen / 2 - 0.4, houseGroup, false, true);
      } else {
        // Stepping stones for tent / cabin / cottage / hiraya
        var stepCount = stIdx >= 3 ? 6 : 5;
        for (var si = 0; si < stepCount; si++) {
          var stn = addMesh(new THREE.CylinderGeometry(0.42, 0.46, 0.09, 10), pathMat,
            (si % 2 ? 0.2 : -0.2), 0.19, doorLocalZ + 0.65 + si * ((gateZ - doorLocalZ - 0.5) / stepCount), houseGroup, false, true);
          stn.scale.z = 0.78;
        }
      }

      // ---- 2. Perimeter Enclosure (evolves dramatically per stage!) ----
      // Stage 2-3: Wooden Fence (平屋・広い平屋)
      if (stIdx === 2 || stIdx === 3) {
        var fenceMat = gfx.getTexMat("woodSiding", { color: stIdx === 3 ? 0xf6efe2 : 0xfff8ee, rx: 1, ry: 1, rough: 0.82 });
        var fr = R - 0.45;
        var segs = stIdx === 3 ? 38 : 30;
        var posts = [], caps = [], rails = [];
        for (var fi = 0; fi < segs; fi++) {
          var ang = (fi / segs) * Math.PI * 2;
          var diffFront = Math.abs(((ang - Math.PI / 2 + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
          if (diffFront < 0.22) continue; // front gate opening
          var fx = Math.cos(ang) * fr, fz = Math.sin(ang) * fr;
          var ryF = -ang + Math.PI / 2;
          posts.push({ x: fx, y: 0.52, z: fz, ry: ryF });
          caps.push({ x: fx, y: 0.96, z: fz, ry: ryF });
          var nextAng = ((fi + 1) / segs) * Math.PI * 2;
          var diffNext = Math.abs(((nextAng - Math.PI / 2 + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
          if (diffNext >= 0.22) {
            var midA = ang + Math.PI / segs;
            var span = 2 * fr * Math.sin(Math.PI / segs);
            rails.push({ x: Math.cos(midA) * fr, y: 0.42, z: Math.sin(midA) * fr, ry: -midA + Math.PI / 2, sx: span });
            rails.push({ x: Math.cos(midA) * fr, y: 0.72, z: Math.sin(midA) * fr, ry: -midA + Math.PI / 2, sx: span });
          }
        }
        addInstanced(new THREE.BoxGeometry(0.11, 0.76, 0.08), fenceMat, posts, houseGroup);
        addInstanced(new THREE.ConeGeometry(0.08, 0.15, 4), fenceMat, caps, houseGroup);
        addInstanced(new THREE.BoxGeometry(1, 0.08, 0.05), fenceMat, rails, houseGroup);
        // Gate pillars for wider hiraya (stage 3)
        if (stIdx === 3) {
          var gpMat = gfx.getTexMat("woodSiding", { color: 0xb68252, rx: 1, ry: 2, rough: 0.8 });
          [-1.55, 1.55].forEach(function (gx) {
            tbox(0.32, 1.35, 0.32, gpMat, gx, 0.82, gateZ - 0.2, houseGroup);
            tbox(0.42, 0.14, 0.42, mat(0x7c5335, 0.8), gx, 1.54, gateZ - 0.2, houseGroup);
          });
        }
      }

      // Stage 4-5: Concrete Block Wall + Gate (のび太・しんちゃん家風のブロック塀＆門扉！)
      if (stIdx === 4 || stIdx === 5) {
        var bwMat = gfx.getTexMat("blockWall", { color: stIdx === 5 ? 0xeae2d4 : 0xdedad2, rx: 2, ry: 1, rough: 0.88, bump: "blockWallBump", bumpScale: 0.04 });
        var capMat = mat(stIdx === 5 ? 0xc29e76 : 0xbcb8b0, 0.78);
        var wr = R - 0.55;
        var wSegs = stIdx === 5 ? 36 : 30;
        var wallH = stIdx === 5 ? 1.28 : 1.15;
        var wPanels = [], wCaps = [], wHedges = [];
        for (var wi = 0; wi < wSegs; wi++) {
          var a0 = (wi / wSegs) * Math.PI * 2;
          var a1 = ((wi + 1) / wSegs) * Math.PI * 2;
          var am = (a0 + a1) * 0.5;
          var diffF = Math.abs(((am - Math.PI / 2 + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
          if (diffF < 0.21) continue;
          var spanW = 2 * wr * Math.sin(Math.PI / wSegs) + 0.06;
          var wx = Math.cos(am) * wr, wz = Math.sin(am) * wr, wyRot = -am + Math.PI / 2;
          wPanels.push({ x: wx, y: 0.16 + wallH * 0.5, z: wz, ry: wyRot, sx: spanW });
          wCaps.push({ x: wx, y: 0.16 + wallH + 0.06, z: wz, ry: wyRot, sx: spanW + 0.04 });
          if (stIdx === 5 && wi % 2 === 0) {
            // trimmed hedge inside block wall
            wHedges.push({ x: Math.cos(am) * (wr - 0.55), y: 0.55, z: Math.sin(am) * (wr - 0.55), ry: wyRot, sx: spanW * 0.85 });
          }
        }
        addInstanced(new THREE.BoxGeometry(1, wallH, 0.24), bwMat, wPanels, houseGroup);
        addInstanced(new THREE.BoxGeometry(1, 0.11, 0.32), capMat, wCaps, houseGroup);
        if (wHedges.length) {
          addInstanced(new THREE.BoxGeometry(1, 0.78, 0.45), mat(0x3f8d4b, 0.9), wHedges, houseGroup);
        }
        // Suburban gate pillars + open slatted gate leaves + nameplate
        var gateMat = mat(0x525d68, 0.42);
        [-1.65, 1.65].forEach(function (gx) {
          tbox(0.46, 1.62, 0.46, bwMat, gx, 0.96, gateZ - 0.35, houseGroup);
          tbox(0.56, 0.14, 0.56, capMat, gx, 1.82, gateZ - 0.35, houseGroup);
          var leafG = new THREE.Group();
          leafG.position.set(gx + (gx < 0 ? 0.28 : -0.28), 0.76, gateZ - 0.55);
          leafG.rotation.y = gx < 0 ? 1.15 : -1.15;
          tbox(0.85, 0.07, 0.06, gateMat, 0, 0.46, 0, leafG);
          tbox(0.85, 0.07, 0.06, gateMat, 0, -0.44, 0, leafG);
          [-0.36, -0.12, 0.12, 0.36].forEach(function (bx) {
            tbox(0.05, 0.92, 0.05, gateMat, bx, 0, 0, leafG);
          });
          houseGroup.add(leafG);
        });
        // nameplate on right pillar
        tbox(0.28, 0.16, 0.04, mat(0xfbf7f0, 0.6), 1.65, 1.25, gateZ - 0.1, houseGroup, false, false);
        lamps.push(addLampPost(houseGroup, -1.65, 1.88, gateZ - 0.35, windowMats, false, false));
      }

      // Stage 6-7: Estate Stone Wall + Wrought Iron Fence + Grand Gate (お屋敷・大邸宅)
      if (stIdx === 6 || stIdx === 7) {
        var esMat = gfx.getTexMat("stoneWall", { color: 0xefe7d8, rx: 2, ry: 1, rough: 0.78, bump: "stoneWallBump", bumpScale: 0.035 });
        var ironMat = mat(0x2f353d, 0.35);
        var goldMat = mat(0xe6be58, 0.25);
        var er = R - 0.65;
        var eSegs = stIdx === 7 ? 42 : 36;
        var lowWalls = [], pillars = [], railsTop = [], railsMid = [], bars = [];
        for (var ei = 0; ei < eSegs; ei++) {
          var ea0 = (ei / eSegs) * Math.PI * 2;
          var ea1 = ((ei + 1) / eSegs) * Math.PI * 2;
          var eam = (ea0 + ea1) * 0.5;
          var ediff = Math.abs(((eam - Math.PI / 2 + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
          if (ediff < 0.2) continue;
          var espan = 2 * er * Math.sin(Math.PI / eSegs) + 0.05;
          var ex = Math.cos(eam) * er, ez = Math.sin(eam) * er, erot = -eam + Math.PI / 2;
          lowWalls.push({ x: ex, y: 0.56, z: ez, ry: erot, sx: espan });
          railsTop.push({ x: ex, y: 1.62, z: ez, ry: erot, sx: espan });
          railsMid.push({ x: ex, y: 1.05, z: ez, ry: erot, sx: espan });
          if (ei % 3 === 0) {
            pillars.push({ x: Math.cos(ea0) * er, y: 1.08, z: Math.sin(ea0) * er, ry: -ea0 + Math.PI / 2 });
          }
          for (var bi = -1; bi <= 1; bi++) {
            var ba = eam + bi * (Math.PI / eSegs) * 0.55;
            bars.push({ x: Math.cos(ba) * er, y: 1.32, z: Math.sin(ba) * er, ry: -ba + Math.PI / 2 });
          }
        }
        addInstanced(new THREE.BoxGeometry(1, 0.78, 0.34), esMat, lowWalls, houseGroup);
        addInstanced(new THREE.BoxGeometry(0.46, 1.82, 0.46), esMat, pillars, houseGroup);
        addInstanced(new THREE.BoxGeometry(1, 0.06, 0.06), ironMat, railsTop, houseGroup);
        addInstanced(new THREE.BoxGeometry(1, 0.05, 0.05), ironMat, railsMid, houseGroup);
        addInstanced(new THREE.CylinderGeometry(0.025, 0.025, 0.75, 6), ironMat, bars, houseGroup);
        // Grand Estate Gate Pillars + Arch
        var gw = stIdx === 7 ? 2.4 : 2.0;
        [-gw, gw].forEach(function (gx) {
          tbox(0.88, 2.55, 0.88, esMat, gx, 1.46, gateZ - 0.25, houseGroup);
          tbox(1.06, 0.2, 1.06, esMat, gx, 2.8, gateZ - 0.25, houseGroup);
          addMesh(new THREE.SphereGeometry(0.22, 12, 10), goldMat, gx, 3.06, gateZ - 0.25, houseGroup);
          // open wrought iron gate leaf
          var lf = tbox(gw * 0.72, 1.85, 0.08, ironMat, gx + (gx < 0 ? 0.55 : -0.55), 1.15, gateZ - 1.1, houseGroup);
          lf.rotation.y = gx < 0 ? 1.1 : -1.1;
        });
        if (stIdx === 7) {
          var archG = addMesh(new THREE.TorusGeometry(gw, 0.09, 8, 24, Math.PI), ironMat, 0, 2.75, gateZ - 0.25, houseGroup);
          addMesh(new THREE.SphereGeometry(0.18, 10, 8), goldMat, 0, 2.75 + gw, gateZ - 0.25, houseGroup);
        }
      }

      // Stage 8-9: Castle Curtain Wall + Corner Turrets + Distant Gatehouse (城壁＆遠い正門！)
      if (stIdx >= 8) {
        var cwMat = gfx.getTexMat("stoneWall", {
          color: stIdx === 9 ? 0xf2ece0 : 0xe9e1d0, rx: 2, ry: 2,
          rough: 0.82, bump: "stoneWallBump", bumpScale: 0.045
        });
        var roofBlue = gfx.getTexMat("roofTile", {
          color: stIdx === 9 ? 0x456fb2 : 0x567ab0, rx: 3, ry: 2,
          rough: 0.65, bump: "roofTileBump", bumpScale: 0.03
        });
        var goldMatC = mat(0xf0c75a, 0.25);
        var cr = R - 0.85;
        var cSegs = stIdx === 9 ? 44 : 38;
        var cwH = stIdx === 9 ? 2.65 : 2.15;
        var cPanels = [], cMerlons = [];
        for (var ci = 0; ci < cSegs; ci++) {
          var ca0 = (ci / cSegs) * Math.PI * 2;
          var ca1 = ((ci + 1) / cSegs) * Math.PI * 2;
          var camA = (ca0 + ca1) * 0.5;
          var cdiff = Math.abs(((camA - Math.PI / 2 + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
          if (cdiff < 0.22) continue; // Gatehouse opening
          var cspan = 2 * cr * Math.sin(Math.PI / cSegs) + 0.08;
          var cx = Math.cos(camA) * cr, cz = Math.sin(camA) * cr, crot = -camA + Math.PI / 2;
          cPanels.push({ x: cx, y: 0.2 + cwH * 0.5, z: cz, ry: crot, sx: cspan });
          // battlements (crenels)
          for (var m = -1; m <= 1; m += 2) {
            var ma = camA + m * (Math.PI / cSegs) * 0.45;
            cMerlons.push({ x: Math.cos(ma) * cr, y: 0.2 + cwH + 0.24, z: Math.sin(ma) * cr, ry: -ma + Math.PI / 2 });
          }
        }
        addInstanced(new THREE.BoxGeometry(1, cwH, 0.72), cwMat, cPanels, houseGroup);
        addInstanced(new THREE.BoxGeometry(0.52, 0.48, 0.76), cwMat, cMerlons, houseGroup);

        // Perimeter Bastion Turrets (4 or 6 towers around curtain wall)
        var bastionAngles = stIdx === 9
          ? [0.68, 2.46, 3.62, 5.8, -Math.PI / 2]
          : [0.75, 2.39, 3.85, 5.57];
        bastionAngles.forEach(function (ba) {
          var bx = Math.cos(ba) * cr, bz = Math.sin(ba) * cr;
          var bh = stIdx === 9 ? 4.4 : 3.4;
          addMesh(new THREE.CylinderGeometry(0.95, 1.08, bh, 14), cwMat, bx, 0.2 + bh / 2, bz, houseGroup);
          addMesh(new THREE.ConeGeometry(1.22, 1.9, 14), roofBlue, bx, 0.2 + bh + 0.95, bz, houseGroup);
          addMesh(new THREE.SphereGeometry(0.14, 10, 8), goldMatC, bx, 0.2 + bh + 1.98, bz, houseGroup);
        });

        // Distant Front Gatehouse (twin guard towers + stone arch + banners!)
        var ghG = new THREE.Group();
        ghG.position.set(0, 0.2, gateZ - 0.5);
        houseGroup.add(ghG);
        var gwHalf = stIdx === 9 ? 2.55 : 2.1;
        var gtH = stIdx === 9 ? 5.1 : 3.9;
        [-gwHalf, gwHalf].forEach(function (gx) {
          addMesh(new THREE.CylinderGeometry(1.05, 1.18, gtH, 16), cwMat, gx, gtH / 2, 0, ghG);
          addMesh(new THREE.ConeGeometry(1.38, 2.1, 16), roofBlue, gx, gtH + 1.05, 0, ghG);
          addMesh(new THREE.SphereGeometry(0.15, 10, 8), goldMatC, gx, gtH + 2.18, 0, ghG);
          // banner flag
          tbox(0.8, 0.44, 0.04, mat(0xd94b6b, 0.75), gx + (gx < 0 ? -0.42 : 0.42), gtH + 1.85, 0, ghG);
          addExtWindow(ghG, gx, gtH * 0.58, 1.06, 0, 0.65, windowMats, true, null, true);
        });
        // Gate bridge lintel + battlements + archway
        tbox(gwHalf * 2, 1.45, 1.35, cwMat, 0, gtH * 0.68, 0, ghG);
        for (var gm = -2; gm <= 2; gm++) {
          tbox(0.45, 0.45, 0.3, cwMat, gm * 0.9, gtH * 0.68 + 0.92, 0.56, ghG);
        }
        // Raised portcullis iron grill peek
        var portMat = mat(0x2f343c, 0.35);
        tbox(gwHalf * 1.5, 0.62, 0.1, portMat, 0, gtH * 0.48, 0.1, ghG);
        // Crest shield above gate
        addMesh(new THREE.CylinderGeometry(0.45, 0.32, 0.14, 6), goldMatC, 0, gtH * 0.68 + 0.05, 0.72, ghG).rotation.x = Math.PI / 2;

        // Stone Arch Bridge outside gate if a moat/river sits near the front
        if (ctx.hasMoat) {
          var brZ = gateZ + 2.1;
          tbox(3.8, 0.28, 3.6, pathMat, 0, 0.24, brZ, houseGroup, true, true);
          [-1.8, 1.8].forEach(function (bx) {
            tbox(0.28, 0.78, 3.6, cwMat, bx, 0.65, brZ, houseGroup);
            tbox(0.42, 0.98, 0.42, cwMat, bx, 0.78, brZ + 1.65, houseGroup);
          });
        }
      }

      // ---- 3. Garden & Yard Props (scaled to each stage!) ----
      // Everyday props for stages 0-5 (mailbox, garden plot, wood pile, clothesline, flower beds)
      if (stIdx <= 5) {
        var lampPl = addLampPost(houseGroup, -1.9, 0.16, Math.min(gateZ - 0.6, doorLocalZ + 2.2), windowMats, false, true);
        if (lampPl) lamps.push(lampPl);
        // Mailbox
        var mb = new THREE.Group();
        mb.position.set(1.9, 0.16, Math.min(gateZ - 0.5, doorLocalZ + 2.3));
        houseGroup.add(mb);
        cyl(0.05, 0.05, 0.85, 0x8a5a36, 0, 0.42, 0, mb, 8);
        rbox(0.52, 0.34, 0.36, mat(0xe25646, 0.55), 0, 0.98, 0, mb, 0.05);
        box(0.05, 0.28, 0.05, 0xf5c542, 0.3, 1.18, 0, mb);
        // Vegetable garden
        var garden = new THREE.Group();
        garden.position.set(W / 2 + 1.9, 0.18, zOff + 0.4);
        houseGroup.add(garden);
        tbox(2.3, 0.18, 1.7, mat(0x734b2b, 0.95), 0, 0, 0, garden);
        for (var gi = 0; gi < 4; gi++) {
          for (var gj = 0; gj < 3; gj++) {
            sph(0.17, gj % 2 ? 0x62b85b : 0x8ad06a, -0.82 + gi * 0.55, 0.2, -0.5 + gj * 0.5, garden, 1, 0.75, 1);
          }
        }
        // Wood pile (stages 0-3)
        if (stIdx <= 3) {
          var pile = new THREE.Group();
          pile.position.set(-W / 2 - 1.7, 0.18, zOff - 0.4);
          houseGroup.add(pile);
          [[0, 0.16, 0], [0.42, 0.16, 0.1], [-0.42, 0.16, -0.05], [0.2, 0.44, 0], [-0.2, 0.44, 0.08]].forEach(function (l) {
            var log = cyl(0.15, 0.15, 1.0, 0x9c6e44, l[0], l[1], l[2], pile, 10);
            log.rotation.x = Math.PI / 2;
          });
        }
        // Yard trees for stages 3-5
        if (stIdx >= 3) {
          addGardenTree(houseGroup, -R * 0.62, 0.15, zOff - 1.2, 0.95);
          addGardenTree(houseGroup, R * 0.62, 0.15, zOff - 1.4, 0.9);
        }
        // Flower beds by porch
        [[-W / 2 + 0.6, doorLocalZ + 0.55], [W / 2 - 0.6, doorLocalZ + 0.55]].forEach(function (p) {
          tbox(1.5, 0.22, 0.68, mat(0x885a38, 0.88), p[0], 0.26, p[1], houseGroup);
          for (var i = 0; i < 6; i++) {
            sph(0.12, [0xf28bb4, 0xf5c542, 0xff8a75, 0xffffff][i % 4],
              p[0] - 0.58 + i * 0.23, 0.45, p[1] + (i % 2 ? 0.13 : -0.13), houseGroup, 1, 0.8, 1);
          }
        });
      }

      // Stage 6-7: Mansion Courtyard (中庭) & Grand Estate Fountain Plaza
      if (stIdx === 6 || stIdx === 7) {
        var fz = stIdx === 7 ? 4.4 : 3.4;
        var ftn = addFountain(houseGroup, 0, 0.22, fz, stIdx === 7 ? 2 : 1, ctx.freshWaterMat);
        fountains.push(ftn);
        // Paved courtyard circle around fountain
        addMesh(new THREE.CylinderGeometry(stIdx === 7 ? 4.5 : 3.6, stIdx === 7 ? 4.6 : 3.7, 0.08, 28), pathMat, 0, 0.22, fz, houseGroup, false, true);
        // Symmetrical lamps & avenue trees
        [-3.2, 3.2].forEach(function (lx) {
          var lp = addLampPost(houseGroup, lx, 0.22, gateZ - 2.4, windowMats, true, lx < 0);
          if (lp) lamps.push(lp);
          addGardenTree(houseGroup, lx * 2.1, 0.22, fz + 2.5, 1.05);
          addGardenTree(houseGroup, lx * 2.3, 0.22, fz - 2.0, 1.1);
        });
        // Formal clipped hedges + flower beds flanking courtyard
        var hedgeMat = mat(0x3a8847, 0.88);
        [-6.0, 6.0].forEach(function (hx) {
          tbox(3.0, 0.55, 0.5, hedgeMat, hx, 0.48, fz + 1.8, houseGroup);
          tbox(3.0, 0.55, 0.5, hedgeMat, hx, 0.48, fz - 1.6, houseGroup);
          for (var fi = 0; fi < 5; fi++) {
            sph(0.16, [0xe85a7a, 0xf6b8d0, 0xfff3d8, 0xf5c542][fi % 4],
              hx - 1.1 + fi * 0.55, 0.42, fz + 0.1, houseGroup, 1.2, 0.8, 1.2);
          }
        });
      }

      // Stage 8-9: Castle Grand Approach + Fountain Plaza + Formal Rose Garden (バラ園！)
      if (stIdx >= 8) {
        var fzC = stIdx === 9 ? 7.6 : 6.2;
        var ftnC = addFountain(houseGroup, 0, 0.22, fzC, stIdx === 9 ? 3 : 2, ctx.freshWaterMat);
        fountains.push(ftnC);
        // Grand stone plaza circle around fountain
        addMesh(new THREE.CylinderGeometry(stIdx === 9 ? 4.8 : 3.9, stIdx === 9 ? 4.9 : 4.0, 0.09, 32), pathMat, 0, 0.22, fzC, houseGroup, false, true);

        // Avenue lamp posts along the long approach
        var lampZs = stIdx === 9 ? [1.2, 5.2, 10.6, 15.2] : [2.0, 7.6, 13.0];
        lampZs.forEach(function (lz, idx) {
          [-2.5, 2.5].forEach(function (lx) {
            var lp = addLampPost(houseGroup, lx, 0.22, lz, windowMats, true, idx === 1 && lx < 0);
            if (lp) lamps.push(lp);
          });
        });

        // Rose Garden (both sides of the long approach!)
        var hedgeItems = [], bushItems = [], roseBloomItems = [];
        var rosePalette = [0xd62d4f, 0xf26b96, 0xfff5e4, 0xf7b74a, 0xe84868];
        var sides = [-1, 1];
        var gardenRows = stIdx === 9 ? [3.6, 8.2, 12.8] : [4.2, 9.4];
        sides.forEach(function (side) {
          gardenRows.forEach(function (rz, rIdx) {
            var gx = side * (stIdx === 9 ? 7.6 : 6.4);
            var gw = stIdx === 9 ? 5.6 : 4.4;
            var gd = 3.2;
            // dark soil bed
            tbox(gw - 0.5, 0.14, gd - 0.5, mat(0x6b4a32, 0.96), gx, 0.26, rz, houseGroup, false, true);
            // trimmed boxwood hedge border (instanced)
            hedgeItems.push({ x: gx, y: 0.45, z: rz - gd / 2, sx: gw, sy: 0.52, sz: 0.34 });
            hedgeItems.push({ x: gx, y: 0.45, z: rz + gd / 2, sx: gw, sy: 0.52, sz: 0.34 });
            hedgeItems.push({ x: gx - gw / 2, y: 0.45, z: rz, sx: 0.34, sy: 0.52, sz: gd });
            hedgeItems.push({ x: gx + gw / 2, y: 0.45, z: rz, sx: 0.34, sy: 0.52, sz: gd });
            // rose bushes + colorful blooms (instanced -> huge visual density, only 2 draw calls!)
            var cols = stIdx === 9 ? 5 : 4;
            for (var bx = 0; bx < cols; bx++) {
              for (var bz = 0; bz < 2; bz++) {
                var px = gx - (gw * 0.36) + (bx / Math.max(1, cols - 1)) * (gw * 0.72);
                var pz = rz + (bz === 0 ? -0.68 : 0.68);
                bushItems.push({ x: px, y: 0.54, z: pz, sx: 0.46, sy: 0.38, sz: 0.46 });
                for (var fl = 0; fl < 3; fl++) {
                  var ang = (bx * 2.1 + bz * 1.3 + fl * 2.1);
                  roseBloomItems.push({
                    x: px + Math.cos(ang) * 0.22,
                    y: 0.78 + (fl % 2) * 0.1,
                    z: pz + Math.sin(ang) * 0.22,
                    sx: 0.13, sy: 0.11, sz: 0.13,
                    c: rosePalette[(bx + bz + fl + rIdx) % rosePalette.length]
                  });
                }
              }
            }
          });
          // Rose arches spanning approach / garden walkways in Stage 9
          if (stIdx === 9) {
            addRoseArch(houseGroup, side * 7.6, 0.22, 5.9, 0);
            addRoseArch(houseGroup, side * 7.6, 0.22, 10.5, 0);
          }
        });
        if (stIdx === 9) {
          addRoseArch(houseGroup, 0, 0.22, 13.6, 0);
          // Tall cypress / manicured trees lining outer gardens
          [-13.5, 13.5].forEach(function (tx) {
            [2.0, 6.8, 11.6].forEach(function (tz) {
              addMesh(new THREE.CylinderGeometry(0.14, 0.2, 0.9, 8), mat(0x7a5232, 0.9), tx, 0.65, tz, houseGroup);
              addMesh(new THREE.ConeGeometry(0.75, 3.1, 10), mat(0x347c48, 0.88), tx, 2.55, tz, houseGroup);
            });
          });
        }
        addInstanced(new THREE.BoxGeometry(1, 1, 1), mat(0x378544, 0.88), hedgeItems, houseGroup);
        addInstanced(new THREE.SphereGeometry(1, 8, 7), mat(0x2f753d, 0.9), bushItems, houseGroup);
        addInstanced(new THREE.SphereGeometry(1, 7, 6), new THREE.MeshStandardMaterial({ roughness: 0.68 }), roseBloomItems, houseGroup, false, false);
      }

      // ---- 4. Main Building Structure (Stages 0..9) ----
      var bldg = new THREE.Group();
      bldg.position.set(0, 0.22, zOff);
      houseGroup.add(bldg);

      // Stage 0: Tent
      if (stIdx === 0) {
        var shapeT = new THREE.Shape();
        shapeT.moveTo(-1.75, 0); shapeT.lineTo(1.75, 0); shapeT.lineTo(0, 2.2); shapeT.closePath();
        var geoT = new THREE.ExtrudeGeometry(shapeT, { depth: 2.7, bevelEnabled: false });
        geoT.translate(0, 0, -1.35);
        addMesh(geoT, gfx.getTexMat("fabric", { color: 0xf2a65a, rx: 3, ry: 3, rough: 0.9 }), 0, 0, 0, bldg);
        [-0.85, 0.85].forEach(function (sx) {
          var stripe = tbox(0.18, 2.52, 2.74, mat(0xfff4e0, 0.9), sx, 1.04, 0, bldg);
          stripe.rotation.z = sx > 0 ? 0.67 : -0.67;
        });
        var openT = addMesh(new THREE.CircleGeometry(0.65, 3), mat(0x5b3f28, 0.95), 0, 0.64, 1.37, bldg, false, false);
        openT.rotation.z = Math.PI;
        cyl(0.04, 0.04, 2.6, 0x8a5a36, 0, 1.1, 1.5, bldg, 8);
        cyl(0.03, 0.03, 0.8, 0x8a5a36, 0, 2.3, 0, bldg, 6);
        cone(0.3, 0.55, 0xe25646, 0.3, 2.45, 0, bldg, 4).rotation.z = -Math.PI / 2;
        // Campfire
        var fire = new THREE.Group();
        fire.position.set(2.3, 0, 2.0);
        bldg.add(fire);
        for (var i = 0; i < 7; i++) {
          var a = (i / 7) * Math.PI * 2;
          sph(0.17, 0x9b8f80, Math.cos(a) * 0.52, 0.1, Math.sin(a) * 0.52, fire, 1, 0.7, 1);
        }
        cone(0.3, 0.72, 0xf58236, 0, 0.42, 0, fire, 9);
        cone(0.18, 0.52, 0xf8cf4c, 0, 0.46, 0, fire, 9);
        var fl = new THREE.PointLight(0xff9a4d, 0.75, 9);
        fl.position.y = 0.85;
        fire.add(fl);
        houseGroup.userData.fire = fire;
        houseGroup.traverse(function (o) { o.userData.house = true; });
        return { group: houseGroup, windowMats: windowMats, lamps: lamps, fountains: fountains };
      }

      // Wall & roof materials by stage
      var wallPalette = [0, 0xd9b98a, 0xfff3de, 0xfff0d6, 0xfff4df, 0xf8efe2, 0xf6ecf8, 0xf9f5ee, 0xf0e9dc, 0xf5f0e6];
      var roofPalette = [0, 0x8a6445, 0xd46248, 0xc4584c, 0x4e799e, 0x3f6e62, 0x6f5ea3, 0x4c6b94, 0x4e73ab, 0x3b65a8];
      var wallTexKey = stIdx === 1 ? "woodSiding" : (stIdx >= 8 ? "stoneWall" : "plaster");
      var wallBumpKey = stIdx === 1 ? "woodSidingBump" : (stIdx >= 8 ? "stoneWallBump" : "plasterBump");
      var wallMat = gfx.getTexMat(wallTexKey, {
        color: wallPalette[stIdx], rx: Math.max(2, Math.round(W * 0.4)), ry: Math.max(1, st.floors),
        rough: stIdx >= 8 ? 0.82 : 0.88, bump: wallBumpKey, bumpScale: stIdx >= 8 ? 0.04 : 0.02
      });
      var roofMat = gfx.getTexMat("roofTile", {
        color: roofPalette[stIdx], rx: Math.max(3, Math.round(W * 0.5)), ry: 3,
        rough: 0.68, bump: "roofTileBump", bumpScale: 0.035
      });
      var trimMat = mat(0xfdfaf3, 0.72);
      var goldMatB = mat(0xf0c75a, 0.25);

      var extFloorH = stIdx >= 9 ? 2.65 : (stIdx >= 8 ? 2.35 : (stIdx >= 6 ? 2.15 : 1.9));
      var bodyH = extFloorH * st.floors + (stIdx >= 6 ? 0.4 : 0);

      // Stone plinth under house body
      tbox(W + 0.35, 0.38, D + 0.35, gfx.getTexMat("stoneWall", { color: 0xd8d0c2, rx: 4, ry: 1, rough: 0.88 }), 0, 0.19, 0, bldg);
      // Main house body
      tbox(W, bodyH, D, wallMat, 0, 0.38 + bodyH / 2, 0, bldg);

      // Horizontal cornice belts between floors
      for (var fli = 1; fli < st.floors; fli++) {
        tbox(W + 0.26, 0.18, D + 0.26, trimMat, 0, 0.38 + extFloorH * fli, 0, bldg);
      }
      tbox(W + 0.3, 0.22, D + 0.3, trimMat, 0, 0.38 + bodyH, 0, bldg);

      // Cabin timber beams (stage 1)
      if (stIdx === 1) {
        [-W / 2 + 0.1, W / 2 - 0.1].forEach(function (tx) {
          tbox(0.2, bodyH, 0.12, mat(0x7c5335, 0.88), tx, 0.38 + bodyH / 2, D / 2 + 0.03, bldg);
        });
      }

      // Main Roof
      var roofH = stIdx >= 9 ? 3.2 : (stIdx >= 8 ? 2.6 : (stIdx >= 6 ? 2.2 : 1.55));
      roofPrism(W + 1.0, roofH, D + 0.9, roofMat, 0, 0.38 + bodyH, 0, bldg);
      // Gable triangles
      [D / 2 - 0.02, -D / 2 + 0.02].forEach(function (gz) {
        var gs = new THREE.Shape();
        gs.moveTo(-W / 2, 0); gs.lineTo(W / 2, 0); gs.lineTo(0, roofH * 0.94); gs.closePath();
        var gm = addMesh(new THREE.ShapeGeometry(gs), wallMat, 0, 0.38 + bodyH, gz, bldg, false, true);
        if (gz < 0) gm.rotation.y = Math.PI;
      });

      // Chimney (stages 2+)
      if (stIdx >= 2) {
        var chMat = gfx.getTexMat("stoneWall", { color: stIdx >= 8 ? 0xded7c8 : 0xc67e6a, rx: 1, ry: 2, rough: 0.86 });
        var chX = W * 0.32, chY = 0.38 + bodyH + roofH * 0.58;
        tbox(0.62, 1.45, 0.62, chMat, chX, chY, -0.3, bldg);
        tbox(0.8, 0.18, 0.8, mat(0x9a6d5a, 0.82), chX, chY + 0.78, -0.3, bldg);
        houseGroup.userData.chimney = new THREE.Vector3(chX, 0.22 + chY + 0.95, zOff - 0.3);
      }

      // Front Door + Grand Entry Porch / Pediment
      var doorScale = stIdx >= 8 ? 1.38 : (stIdx >= 6 ? 1.18 : 1.0);
      addExtDoor(bldg, 0, 0.38, D / 2 + 0.04, 0, stIdx >= 8 ? 0x6b3a4a : (stIdx >= 6 ? 0x5c4678 : 0xb85e3c), doorScale, windowMats);

      if (stIdx >= 2 && stIdx <= 5) {
        // Porch awning + steps
        tbox(2.6, 0.18, 1.15, mat(0xd4b68c, 0.88), 0, 0.28, D / 2 + 0.62, bldg);
        var pr = tbox(2.9, 0.11, 1.35, roofMat, 0, 2.32, D / 2 + 0.68, bldg);
        pr.rotation.x = 0.28;
        [-1.2, 1.2].forEach(function (px) {
          addMesh(new THREE.CylinderGeometry(0.07, 0.07, 1.95, 8), trimMat, px, 1.32, D / 2 + 1.12, bldg);
        });
      }
      if (stIdx === 3) {
        // Engawa (縁側) along right front of wide hiraya (サザエさん家テイスト)
        tbox(3.4, 0.22, 1.05, gfx.getTexMat("woodFloor", { color: 0xd9a86e, rx: 3, ry: 1, rough: 0.78 }), W * 0.27, 0.34, D / 2 + 0.56, bldg);
      }
      if (stIdx === 4 || stIdx === 5) {
        // 2F Balcony
        var bw = stIdx === 5 ? 3.8 : 2.6;
        var by = 0.38 + extFloorH + 0.12;
        tbox(bw, 0.14, 0.92, trimMat, 0, by, D / 2 + 0.48, bldg);
        tbox(bw, 0.08, 0.08, trimMat, 0, by + 0.68, D / 2 + 0.9, bldg);
        var balN = Math.round(bw * 3);
        for (var bi2 = 0; bi2 <= balN; bi2++) {
          tbox(0.06, 0.6, 0.06, trimMat, -bw / 2 + 0.1 + (bi2 / balN) * (bw - 0.2), by + 0.36, D / 2 + 0.9, bldg);
        }
      }
      if (stIdx >= 6) {
        // Classical portico columns + grand steps for Mansion / Estate / Castle
        var pw = stIdx >= 9 ? 4.8 : (stIdx >= 8 ? 4.0 : 3.4);
        var ph = stIdx >= 9 ? extFloorH * 1.45 : extFloorH * 1.15;
        // Grand stone entry stairs
        for (var stp = 0; stp < 3; stp++) {
          tbox(pw + 0.8 - stp * 0.3, 0.16, 0.55, trimMat, 0, 0.1 + stp * 0.13, D / 2 + 1.85 - stp * 0.48, bldg);
        }
        [-pw / 2, -pw / 5, pw / 5, pw / 2].forEach(function (cx) {
          addMesh(new THREE.CylinderGeometry(0.18, 0.22, ph, 12), trimMat, cx, 0.38 + ph / 2, D / 2 + 1.05, bldg);
        });
        tbox(pw + 0.7, 0.28, 1.5, trimMat, 0, 0.38 + ph + 0.14, D / 2 + 0.7, bldg);
        roofPrism(pw + 0.9, stIdx >= 8 ? 1.45 : 1.05, 1.6, roofMat, 0, 0.38 + ph + 0.28, D / 2 + 0.7, bldg);
      }

      // Front & Side Windows across all floors
      var winXs = W >= 14 ? [-W / 2 + 1.6, -W * 0.26, W * 0.26, W / 2 - 1.6]
        : (W >= 8.5 ? [-W / 2 + 1.3, -1.9, 1.9, W / 2 - 1.3] : [-W / 2 + 1.15, W / 2 - 1.15]);
      var shutterC = stIdx >= 6 ? (stIdx >= 8 ? null : 0x5c7296) : (stIdx >= 4 ? 0x628b68 : null);
      for (var wf = 0; wf < st.floors; wf++) {
        var wy = 0.38 + wf * extFloorH + extFloorH * 0.54;
        var wsc = stIdx >= 8 ? 1.15 : 0.95;
        var isCastleSill = stIdx >= 8;
        winXs.forEach(function (wx) {
          if (wf === 0 && Math.abs(wx) < (stIdx >= 6 ? 2.2 : 1.15)) return;
          addExtWindow(bldg, wx, wy, D / 2 + 0.05, 0, wsc, windowMats, stIdx >= 6, shutterC, isCastleSill);
        });
        // center windows on upper floors
        if (wf >= 1) {
          addExtWindow(bldg, 0, wy, D / 2 + 0.05, 0, wsc * 1.05, windowMats, stIdx >= 6, shutterC, isCastleSill);
        }
        // side windows
        [-1, 1].forEach(function (s) {
          addExtWindow(bldg, s * (W / 2 + 0.05), wy, 0, s * Math.PI / 2, wsc * 0.92, windowMats, stIdx >= 6, shutterC, isCastleSill);
        });
      }

      // Stage 6-7: Mansion / Grand Estate Courtyard Wings (U-shape wings hugging courtyard!)
      if (stIdx === 6 || stIdx === 7) {
        var wingW = stIdx === 7 ? 3.6 : 2.8;
        var wingD = stIdx === 7 ? 6.4 : 5.0;
        var wingH = bodyH * 0.78;
        [-1, 1].forEach(function (s) {
          var wx = s * (W / 2 + wingW / 2 - 0.25);
          var wz = D / 2 + wingD / 2 - 1.8;
          tbox(wingW, wingH, wingD, wallMat, wx, 0.38 + wingH / 2, wz, bldg);
          roofPrism(wingW + 0.65, 1.35, wingD + 0.6, roofMat, wx, 0.38 + wingH, wz, bldg);
          addExtWindow(bldg, wx, 0.38 + extFloorH * 0.54, wz + wingD / 2 + 0.05, 0, 0.92, windowMats, true, shutterC);
          if (stIdx === 7) {
            addExtWindow(bldg, wx, 0.38 + extFloorH * 1.42, wz + wingD / 2 + 0.05, 0, 0.85, windowMats, true, shutterC);
          }
          // inner courtyard-facing windows
          addExtWindow(bldg, wx - s * (wingW / 2 + 0.05), 0.38 + extFloorH * 0.54, wz + 0.4, -s * Math.PI / 2, 0.88, windowMats, true, shutterC);
        });
      }

      // Stage 8-9: Castle Wings + 4 Corner Towers + Central Grand Spire Keep!
      if (stIdx >= 8) {
        var towerR = stIdx === 9 ? 1.55 : 1.25;
        var towerH = bodyH + (stIdx === 9 ? 3.2 : 2.1);
        // Side castle wings (Stage 9 gets full palace wings)
        if (stIdx === 9) {
          [-1, 1].forEach(function (s) {
            var wW = 4.4, wD = 6.2, wH = bodyH * 0.74;
            var wx = s * (W / 2 + wW / 2 - 0.3);
            tbox(wW, wH, wD, wallMat, wx, 0.38 + wH / 2, 0.6, bldg);
            roofPrism(wW + 0.7, 1.9, wD + 0.7, roofMat, wx, 0.38 + wH, 0.6, bldg);
            addExtWindow(bldg, wx, 0.38 + extFloorH * 0.55, 0.6 + wD / 2 + 0.05, 0, 1.0, windowMats, true, null, true);
            addExtWindow(bldg, wx, 0.38 + extFloorH * 1.55, 0.6 + wD / 2 + 0.05, 0, 0.95, windowMats, true, null, true);
            // outer wing turret
            var otx = s * (W / 2 + wW + 0.15);
            addMesh(new THREE.CylinderGeometry(1.15, 1.28, wH + 2.2, 16), wallMat, otx, 0.38 + (wH + 2.2) / 2, 0.6, bldg);
            addMesh(new THREE.ConeGeometry(1.52, 2.5, 16), roofMat, otx, 0.38 + wH + 2.2 + 1.25, 0.6, bldg);
            addMesh(new THREE.SphereGeometry(0.16, 10, 8), goldMatB, otx, 0.38 + wH + 4.85, 0.6, bldg);
          });
        }
        // 4 Main Corner Towers around keep
        [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(function (pair) {
          var sx = pair[0], sz = pair[1];
          var tx = sx * (W / 2 + 0.35), tz = sz * (D / 2 + 0.15);
          addMesh(new THREE.CylinderGeometry(towerR * 0.92, towerR, towerH, 16), wallMat, tx, 0.38 + towerH / 2, tz, bldg);
          addMesh(new THREE.CylinderGeometry(towerR * 1.04, towerR * 0.96, 0.42, 16), wallMat, tx, 0.38 + towerH + 0.1, tz, bldg);
          addMesh(new THREE.ConeGeometry(towerR * 1.28, stIdx === 9 ? 3.2 : 2.4, 16), roofMat, tx, 0.38 + towerH + (stIdx === 9 ? 1.8 : 1.4), tz, bldg);
          var finialY = 0.38 + towerH + (stIdx === 9 ? 3.55 : 2.75);
          addMesh(new THREE.SphereGeometry(0.18, 10, 8), goldMatB, tx, finialY, tz, bldg);
          tbox(0.9, 0.48, 0.04, mat(0xf28bb4, 0.7), tx + sx * 0.48, finialY - 0.35, tz, bldg);
          if (sz > 0) {
            addExtWindow(bldg, tx, 0.38 + extFloorH * 1.1, tz + towerR * 0.94, 0, 0.72, windowMats, true, null, true);
            addExtWindow(bldg, tx, 0.38 + extFloorH * 2.2, tz + towerR * 0.92, 0, 0.72, windowMats, true, null, true);
          }
        });
        // Central Royal Spire / Clock Keep rising above main roof!
        var spireBaseY = 0.38 + bodyH + roofH * 0.62;
        var spireW = stIdx === 9 ? 4.4 : 3.2;
        var spireH = stIdx === 9 ? 5.2 : 3.4;
        tbox(spireW, spireH, spireW, wallMat, 0, spireBaseY + spireH / 2, -0.2, bldg);
        addMesh(new THREE.ConeGeometry(spireW * 0.76, stIdx === 9 ? 4.2 : 2.9, 8), roofMat, 0, spireBaseY + spireH + (stIdx === 9 ? 2.1 : 1.45), -0.2, bldg);
        var topY = spireBaseY + spireH + (stIdx === 9 ? 4.35 : 3.05);
        addMesh(new THREE.SphereGeometry(0.24, 12, 10), goldMatB, 0, topY, -0.2, bldg);
        addMesh(new THREE.CylinderGeometry(0.05, 0.05, 1.3, 8), goldMatB, 0, topY + 0.6, -0.2, bldg);
        tbox(1.25, 0.65, 0.05, mat(0xd9385a, 0.7), 0.65, topY + 0.92, -0.2, bldg);
        // Rose stained-glass window on central spire
        var sgMat = new THREE.MeshStandardMaterial({
          map: gfx.textures.stainedGlass, roughness: 0.2, metalness: 0.1,
          emissive: 0xffd27a, emissiveIntensity: 0.2
        });
        addMesh(new THREE.CircleGeometry(spireW * 0.28, 20), sgMat, 0, spireBaseY + spireH * 0.56, -0.2 + spireW / 2 + 0.04, bldg, false, false);
        windowMats.push(sgMat);
      }

      houseGroup.traverse(function (o) { o.userData.house = true; });
      return { group: houseGroup, windowMats: windowMats, lamps: lamps, fountains: fountains };
    }

    /* ======================================================================
       INTERIOR BUILDER (10 STAGES, REALISTIC ROOMS, VARYING CEILING HEIGHTS, 3F)
       ====================================================================== */
    function buildHouseInterior(ctx) {
      var stIdx = ctx.stage;
      var st = STAGES[stIdx] || STAGES[0];
      var w = st.w, d = st.d, floors = st.floors;
      var inGroup = new THREE.Group();
      var inFloors = [];
      var inWindowMats = [];
      var ceilingLights = [];

      var totalH = totalInteriorHeight(stIdx);

      // Base diorama platform under the dollhouse
      var basePlatMat = stIdx >= 8
        ? gfx.getTexMat("stoneWall", { color: 0xded6c6, rx: 6, ry: 1, rough: 0.85 })
        : gfx.getTexMat("grassDetail", { color: 0x629652, rx: 6, ry: 6, rough: 0.94 });
      addMesh(new THREE.BoxGeometry(w + 2.6, 0.75, d + 2.4), basePlatMat, 0, -0.46, 0, inGroup, false, true);

      var woodFloorMat = gfx.getTexMat("woodFloor", {
        color: 0xffffff, rx: Math.max(2, Math.round(w / 2.6)), ry: Math.max(2, Math.round(d / 2.6)),
        rough: 0.68, bump: "woodFloorBump", bumpScale: 0.022
      });
      var marbleFloorMat = gfx.getTexMat("marbleTile", {
        color: 0xffffff, rx: Math.max(3, Math.round(w / 2.4)), ry: Math.max(2, Math.round(d / 2.4)),
        rough: 0.34, metal: 0.06, bump: "marbleTileBump", bumpScale: 0.015
      });
      var carpetMat = gfx.getTexMat("carpetRoyal", { color: 0xffffff, rx: 1, ry: Math.max(2, Math.round(d * 0.45)), rough: 0.92 });
      var trimMat = mat(0xfdf9f2, 0.68);
      var goldMat = mat(0xecc25c, 0.25);
      var woodTrimMat = mat(0xb88b5b, 0.76);

      var wpKeysByStage = [
        ["plaster"],
        ["woodSiding"],
        ["wallpaperWarm"],
        ["wallpaperWarm"],
        ["wallpaperWarm", "wallpaperMint"],
        ["wallpaperWarm", "wallpaperBlue"],
        ["wallpaperRoyal", "wallpaperLavender"],
        ["wallpaperRoyal", "wallpaperBlue"],
        ["wallpaperRoyal", "wallpaperLavender", "wallpaperBlue"],
        ["wallpaperRoyal", "wallpaperLavender", "wallpaperBlue"]
      ];
      var wpColorsByStage = [
        [0xf2b97e],
        [0xe6cfa8],
        [0xfff4e2],
        [0xfff2dc],
        [0xfff5e6, 0xebf6e8],
        [0xfff5e6, 0xeaf2fb],
        [0xfbf5ea, 0xf3eaf8],
        [0xfaf4e8, 0xeef3fb],
        [0xf7f0e2, 0xf2eaf7, 0xeaf2fb],
        [0xf8f1e2, 0xf3ebf8, 0xeef4fc]
      ];
      var roofColors = [0xf2a65a, 0x8a6445, 0xd46248, 0xc4584c, 0x4e799e, 0x3f6e62, 0x6f5ea3, 0x4c6b94, 0x4e73ab, 0x3b65a8];

      var aoMat = new THREE.MeshBasicMaterial({
        map: gfx.textures.roomAO, transparent: true, depthWrite: false, opacity: 0.75, side: THREE.DoubleSide
      });

      for (var f = 0; f < floors; f++) {
        var y = floorBaseY(stIdx, f);
        var fh = floorHeightAt(stIdx, f);
        var wpKeys = wpKeysByStage[stIdx];
        var wpCols = wpColorsByStage[stIdx];
        var wpKey = wpKeys[f % wpKeys.length];
        var wpCol = wpCols[f % wpCols.length];

        var wallMat = gfx.getTexMat(wpKey, {
          color: wpCol, rx: Math.max(2, Math.round(w / 2.8)), ry: Math.max(1, Math.round(fh / 2.6)),
          rough: 0.86, bump: wpKey === "woodSiding" ? "woodSidingBump" : "plasterBump", bumpScale: 0.015
        });

        // ---- Floor slab ----
        var useMarble = (stIdx >= 6 && f === 0) || (stIdx >= 8 && f === 2);
        var flMat = useMarble ? marbleFloorMat : woodFloorMat;
        var flSlab = tbox(w, 0.22, d, flMat, 0, y - 0.11, 0, inGroup, false, true);

        // Royal red carpet runner on Castle 1F Grand Hall
        if (stIdx >= 8 && f === 0) {
          tbox(stIdx === 9 ? 4.4 : 3.4, 0.025, d - 0.6, carpetMat, 0, y + 0.014, 0, inGroup, false, true);
        }
        // Subtle floor front trim (dollhouse cutaway edge)
        tbox(w + 0.36, 0.24, 0.14, stIdx >= 6 ? trimMat : woodTrimMat, 0, y - 0.11, d / 2 + 0.07, inGroup, false, false);

        // Raycast hit plane for placing/moving furniture on this floor
        var hit = new THREE.Mesh(new THREE.BoxGeometry(w, 0.12, d), new THREE.MeshBasicMaterial({ visible: false }));
        hit.position.set(0, y + 0.02, 0);
        hit.userData.floor = f;
        inGroup.add(hit);
        inFloors.push(hit);

        // ---- Back & Side Walls ----
        tbox(w + 0.36, fh, 0.22, wallMat, 0, y + fh / 2, -d / 2 - 0.11, inGroup, false, true);
        [-1, 1].forEach(function (s) {
          tbox(0.22, fh, d, wallMat, s * (w / 2 + 0.11), y + fh / 2, 0, inGroup, false, true);
        });

        // Wainscoting + Baseboard + Crown molding (realistic room finish!)
        var wainH = stIdx >= 8 ? 1.15 : (stIdx >= 6 ? 0.95 : 0.78);
        if (stIdx >= 2) {
          tbox(w, wainH, 0.05, trimMat, 0, y + wainH / 2, -d / 2 + 0.025, inGroup, false, true);
          tbox(w, 0.1, 0.08, stIdx >= 8 ? goldMat : woodTrimMat, 0, y + wainH + 0.03, -d / 2 + 0.03, inGroup, false, false);
          // Crown molding near ceiling
          tbox(w + 0.1, 0.16, 0.12, trimMat, 0, y + fh - 0.08, -d / 2 + 0.06, inGroup, false, false);
          // Soft AO strip along back-wall / floor crease
          var aoPlane = addMesh(new THREE.PlaneGeometry(w, 0.85), aoMat, 0, y + 0.012, -d / 2 + 0.44, inGroup, false, false);
          aoPlane.rotation.x = -Math.PI / 2;
        }

        // ---- Room Partitions (realistic floor plan with open arched walkways!) ----
        var parts = getRoomPartitions(stIdx, f);
        var clearH = fh - 0.24; // keep below next floor slab to prevent Z-fighting
        parts.forEach(function (px) {
          // Back partial wall (leaves front half open so dollhouse stays visible & navigable)
          var partDepth = d * 0.52;
          var partZ = -d / 2 + partDepth / 2;
          tbox(0.24, clearH, partDepth, wallMat, px, y + clearH / 2, partZ, inGroup, false, true);
          // Decorative front pillar / arch framing the partition edge
          var pillarColor = stIdx >= 8 ? 0xf3ecde : 0xfbf7f0;
          var pillarMat = stIdx >= 8 ? gfx.getTexMat("stoneWall", { color: pillarColor, rx: 1, ry: 3, rough: 0.7 }) : trimMat;
          tbox(0.36, clearH, 0.36, pillarMat, px, y + clearH / 2, -d / 2 + partDepth + 0.06, inGroup, true, true);
          // Top transom beam across front half (sits cleanly under ceiling)
          var openSpan = d - partDepth - 0.12;
          var beamH = stIdx >= 8 && f === 0 ? 0.62 : 0.34;
          tbox(0.24, beamH, openSpan, trimMat, px, y + clearH - beamH / 2, -d / 2 + partDepth + openSpan / 2, inGroup, false, false);
          if (stIdx >= 6) {
            tbox(0.5, 0.16, 0.5, goldMat, px, y + clearH - 0.16, -d / 2 + partDepth + 0.06, inGroup, false, false);
            tbox(0.48, 0.2, 0.48, pillarMat, px, y + 0.1, -d / 2 + partDepth + 0.06, inGroup, false, false);
          }
        });

        // ---- Back-Wall Windows (scaled to room width & ceiling height) ----
        var winCount = w >= 28 ? 6 : (w >= 20 ? 5 : (w >= 14 ? 4 : (w >= 9 ? 3 : 2)));
        var winW = stIdx >= 8 ? 1.55 : 1.12;
        var winH = Math.min(fh * 0.54, stIdx >= 8 && f === 0 ? 2.85 : 1.48);
        var winY = y + Math.max(1.55, fh * 0.54);
        var curtainCols = [0xf2a7c3, 0xe8a0b8, 0x8fb8de, 0xb78ed6, 0x9b2d42];
        var curColor = stIdx >= 8 ? 0x9e2d42 : (stIdx >= 6 ? 0x7b63a8 : curtainCols[f % 3]);
        var curMat = gfx.getTexMat("fabric", { color: curColor, rx: 1, ry: 2, rough: 0.88 });

        for (var wi = 0; wi < winCount; wi++) {
          var wx = (wi - (winCount - 1) / 2) * (w / (winCount + 0.35));
          // avoid overlapping central grand stair on 1F (stages 6-9) or front door on left
          if (f === 0 && stIdx >= 6 && Math.abs(wx) < 2.2) continue;
          if (f === 0 && stIdx < 6 && wx < -w / 2 + 2.0) continue;
          // avoid overlapping partition walls
          var nearPart = parts.some(function (px) { return Math.abs(px - wx) < winW * 0.72; });
          if (nearPart) continue;

          var wg = new THREE.Group();
          wg.position.set(wx, winY, -d / 2 + 0.05);
          inGroup.add(wg);
          tbox(winW + 0.18, winH + 0.18, 0.08, trimMat, 0, 0, 0, wg, false, false);
          var wm = new THREE.MeshStandardMaterial({
            color: 0xbfe3f2, roughness: 0.15, metalness: 0.1,
            emissive: 0x8ecae6, emissiveIntensity: 0.35
          });
          addMesh(new THREE.BoxGeometry(winW, winH, 0.09), wm, 0, 0, 0.01, wg, false, false);
          if (stIdx >= 6) {
            var agW = addMesh(new THREE.CylinderGeometry(winW / 2, winW / 2, 0.09, 14), wm, 0, winH / 2, 0.01, wg, false, false);
            agW.rotation.x = Math.PI / 2;
            var afW = addMesh(new THREE.CylinderGeometry(winW / 2 + 0.09, winW / 2 + 0.09, 0.07, 14), trimMat, 0, winH / 2, 0, wg, false, false);
            afW.rotation.x = Math.PI / 2;
          }
          inWindowMats.push(wm);
          tbox(0.07, winH, 0.11, trimMat, 0, 0, 0.02, wg, false, false);
          tbox(winW, 0.07, 0.11, trimMat, 0, 0, 0.02, wg, false, false);
          // Curtains + rod
          [-1, 1].forEach(function (s) {
            var cur = tbox(0.34, winH + 0.32, 0.08, curMat, s * (winW / 2 + 0.14), 0.02, 0.09, wg, false, false);
            cur.rotation.z = 0.04 * s;
          });
          addMesh(new THREE.CylinderGeometry(0.04, 0.04, winW + 0.85, 8), stIdx >= 6 ? goldMat : woodTrimMat,
            0, winH / 2 + (stIdx >= 6 ? winW * 0.45 : 0.2), 0.1, wg, false, false).rotation.z = Math.PI / 2;
        }

        // ---- Castle 3F Rose Stained Glass Window ----
        if (stIdx >= 8 && f === 2) {
          var sgIn = new THREE.MeshStandardMaterial({
            map: gfx.textures.stainedGlass, roughness: 0.2,
            emissive: 0xffd27a, emissiveIntensity: 0.35
          });
          addMesh(new THREE.CircleGeometry(1.35, 24), sgIn, 0, y + fh * 0.56, -d / 2 + 0.06, inGroup, false, false);
          var sgRim = addMesh(new THREE.TorusGeometry(1.38, 0.1, 8, 24), goldMat, 0, y + fh * 0.56, -d / 2 + 0.08, inGroup, false, false);
          inWindowMats.push(sgIn);
        }

        // ---- Fireplace Mantel on Back Wall (Mansion & Castle left dining wing) ----
        if (stIdx >= 6 && f === 0) {
          var fpX = -w * 0.37;
          var fpMat = gfx.getTexMat("stoneWall", { color: 0xeee6d8, rx: 2, ry: 2, rough: 0.72 });
          var fpG = new THREE.Group();
          fpG.position.set(fpX, y, -d / 2 + 0.32);
          inGroup.add(fpG);
          tbox(2.1, 1.55, 0.58, fpMat, 0, 0.78, 0, fpG);
          tbox(2.38, 0.18, 0.72, trimMat, 0, 1.6, 0.04, fpG);
          tbox(1.15, 0.95, 0.42, mat(0x2a2422, 0.95), 0, 0.48, 0.15, fpG, false, false);
          var emberMat = new THREE.MeshStandardMaterial({ color: 0xff943d, emissive: 0xff6b22, emissiveIntensity: 0.85, roughness: 0.5 });
          addMesh(new THREE.ConeGeometry(0.32, 0.62, 8), emberMat, 0, 0.38, 0.2, fpG, false, false);
          addMesh(new THREE.ConeGeometry(0.2, 0.44, 8), new THREE.MeshBasicMaterial({ color: 0xffe488 }), 0.14, 0.34, 0.24, fpG, false, false);
        }

        // ---- Chandeliers / Ceiling Fixtures (Stages 4+) ----
        if (stIdx >= 4) {
          var chXs = stIdx >= 9 ? (f === 0 ? [-11.5, 0, 11.5] : [-11.5, 0, 11.5])
            : (stIdx >= 6 ? [-w * 0.3, 0, w * 0.3] : [0]);
          chXs.forEach(function (cx, cIdx) {
            var chG = new THREE.Group();
            chG.position.set(cx, y + fh, 0);
            inGroup.add(chG);
            var isGrand = stIdx >= 8 && f === 0 && cx === 0;
            var drop = isGrand ? 1.35 : (stIdx >= 6 ? 0.85 : 0.48);
            addMesh(new THREE.CylinderGeometry(0.035, 0.035, drop, 8), goldMat, 0, -drop / 2, 0, chG, false, false);
            var ringR = isGrand ? 1.15 : (stIdx >= 6 ? 0.62 : 0.32);
            var ringM = addMesh(new THREE.TorusGeometry(ringR, 0.055, 8, 20), goldMat, 0, -drop, 0, chG, false, false);
            ringM.rotation.x = Math.PI / 2;
            var bulbMat = new THREE.MeshStandardMaterial({ color: 0xfff6d8, emissive: 0xffcf70, emissiveIntensity: 0.55 });
            var bulbs = isGrand ? 8 : (stIdx >= 6 ? 6 : 3);
            for (var bi = 0; bi < bulbs; bi++) {
              var ba = (bi / bulbs) * Math.PI * 2;
              addMesh(new THREE.SphereGeometry(isGrand ? 0.12 : 0.08, 8, 7), bulbMat,
                Math.cos(ba) * ringR, -drop + 0.1, Math.sin(ba) * ringR, chG, false, false);
            }
            // Keep real PointLights strictly bounded (<= 2 total across interior for mobile speed!)
            var pl = null;
            if ((isGrand || (stIdx >= 6 && f === 0 && cx === 0))) {
              pl = new THREE.PointLight(0xffd28a, 0.4, w * 0.9);
              pl.position.set(0, -drop - 0.3, 0);
              chG.add(pl);
            }
            ceilingLights.push({ light: pl, bulbMat: bulbMat });
          });
        }

        // ---- Roof Cutaway on Top Floor ----
        if (f === floors - 1) {
          var roofInMat = gfx.getTexMat("roofTile", {
            color: roofColors[stIdx], rx: Math.max(4, Math.round(w * 0.45)), ry: 2,
            rough: 0.72, bump: "roofTileBump", bumpScale: 0.03
          });
          var peakH = stIdx >= 8 ? 2.8 : (stIdx >= 6 ? 2.1 : 1.55);
          var backPanel = tbox(w + 0.9, 0.18, Math.hypot(d / 2, peakH), roofInMat, 0, y + fh + peakH * 0.48, -d / 4, inGroup, false, false);
          backPanel.rotation.x = Math.atan2(peakH, d / 2);
          var frontPanel = tbox(w + 0.9, 0.18, 1.35, roofInMat, 0, y + fh + peakH - 0.25, d / 2 - 0.4, inGroup, false, false);
          frontPanel.rotation.x = -Math.atan2(peakH, d / 2);
          tbox(w + 1.0, 0.24, 0.38, roofInMat, 0, y + fh + peakH, 0, inGroup, false, false);
          // Castle cutaway decorative spires atop roof
          if (stIdx >= 8) {
            [-w / 2, w / 2].forEach(function (tx) {
              addMesh(new THREE.ConeGeometry(1.15, 2.6, 12), roofInMat, tx, y + fh + 1.5, -d / 2, inGroup, false, false);
              addMesh(new THREE.SphereGeometry(0.18, 10, 8), goldMat, tx, y + fh + 2.9, -d / 2, inGroup, false, false);
            });
            addMesh(new THREE.ConeGeometry(1.6, 3.3, 12), roofInMat, 0, y + fh + peakH + 1.5, -0.2, inGroup, false, false);
            addMesh(new THREE.SphereGeometry(0.22, 10, 8), goldMat, 0, y + fh + peakH + 3.25, -0.2, inGroup, false, false);
          }
          // Gable ends
          [-1, 1].forEach(function (s) {
            var gs = new THREE.Shape();
            gs.moveTo(-d / 2, 0); gs.lineTo(d / 2, 0); gs.lineTo(0, peakH); gs.closePath();
            var gm = addMesh(new THREE.ShapeGeometry(gs), wallMat, s * (w / 2 + 0.11), y + fh, 0, inGroup, false, false);
            gm.rotation.y = s > 0 ? -Math.PI / 2 : Math.PI / 2;
          });
        }
      }

      // ---- Ground Floor Entrance Door ----
      var doorX = stIdx >= 6 ? -w / 2 + 1.45 : -w / 2 + 0.95;
      var doorG = new THREE.Group();
      doorG.position.set(doorX, 0, -d / 2 + 0.08);
      inGroup.add(doorG);
      var inDoorH = stIdx >= 8 ? 2.6 : 2.15;
      var inDoorW = stIdx >= 8 ? 1.35 : 0.95;
      tbox(inDoorW + 0.16, inDoorH + 0.12, 0.09, trimMat, 0, (inDoorH + 0.12) / 2, 0, doorG, false, false);
      tbox(inDoorW, inDoorH, 0.11, mat(stIdx >= 8 ? 0x6b3a4a : 0xc26844, 0.72), 0, inDoorH / 2, 0.02, doorG, false, false);
      addMesh(new THREE.SphereGeometry(0.065, 10, 8), goldMat, inDoorW * 0.34, inDoorH * 0.48, 0.11, doorG, false, false);
      tbox(1.35, 0.04, 0.78, mat(0xd95648, 0.92), doorX, 0.02, -d / 2 + 0.78, inGroup, false, true);

      // ---- Stairs (1F->2F and 2F->3F) ----
      if (floors >= 2) {
        var h0 = floorHeightAt(stIdx, 0);
        if (stIdx >= 6) {
          // Grand Central Imperial Staircase (両開き大階段 / グラン・エスカリエ!)
          var stepsLow = 7;
          var landingY = h0 * 0.56;
          var stairW = stIdx === 9 ? 2.8 : 2.2;
          var stepMat = stIdx >= 8 ? marbleFloorMat : woodFloorMat;
          for (var s1 = 0; s1 < stepsLow; s1++) {
            var sy = (s1 + 0.5) * (landingY / stepsLow);
            var sz = -d / 2 + 3.2 - s1 * 0.36;
            tbox(stairW, landingY / stepsLow, 0.42, stepMat, 0, sy, sz, inGroup, true, true);
            if (stIdx >= 8) {
              tbox(stairW * 0.62, 0.03, 0.43, carpetMat, 0, sy + (landingY / stepsLow) * 0.5 + 0.015, sz, inGroup, false, false);
            }
          }
          // Mid landing
          tbox(stairW + 1.8, 0.22, 1.35, stepMat, 0, landingY, -d / 2 + 0.72, inGroup, true, true);
          // Upper split flights left & right to 2F gallery
          var stepsHi = 5;
          [-1, 1].forEach(function (side) {
            for (var s2 = 0; s2 < stepsHi; s2++) {
              var uy = landingY + (s2 + 1) * ((h0 - landingY) / stepsHi);
              var ux = side * (stairW * 0.5 + 0.45 + s2 * 0.46);
              tbox(0.5, 0.18, 1.1, stepMat, ux, uy - 0.09, -d / 2 + 0.68, inGroup, true, true);
              if (stIdx >= 8) {
                tbox(0.51, 0.025, 0.68, carpetMat, ux, uy + 0.015, -d / 2 + 0.68, inGroup, false, false);
              }
            }
          });
          // Balustrade rails & golden finials
          [-stairW / 2 - 0.1, stairW / 2 + 0.1].forEach(function (rx) {
            addMesh(new THREE.CylinderGeometry(0.08, 0.1, 0.95, 10), trimMat, rx, 0.48, -d / 2 + 3.35, inGroup);
            addMesh(new THREE.SphereGeometry(0.12, 10, 8), goldMat, rx, 1.0, -d / 2 + 3.35, inGroup);
          });
        } else {
          // Standard 2F wooden staircase on right side
          var stairX = w / 2 - 0.95;
          var steps = 9;
          for (var si2 = 0; si2 < steps; si2++) {
            tbox(1.35, 0.16, 0.52, woodTrimMat, stairX, 0.18 + si2 * (h0 / steps), d / 2 - 0.65 - si2 * ((d - 1.5) / steps), inGroup);
          }
          var railLen = Math.hypot(h0, d - 1.5);
          var rail = addMesh(new THREE.CylinderGeometry(0.045, 0.045, railLen, 8), mat(0x9a6d45, 0.78),
            stairX - 0.72, h0 / 2 + 0.68, 0.1, inGroup);
          rail.rotation.x = -Math.atan2(d - 1.5, h0);
        }
      }

      // 2F -> 3F Staircase (Stages 8-9)
      if (floors >= 3) {
        var y1 = floorBaseY(stIdx, 1);
        var h1 = floorHeightAt(stIdx, 1);
        var sx3 = w / 2 - 1.95;
        var st3N = 10;
        for (var s3 = 0; s3 < st3N; s3++) {
          var sy3 = y1 + 0.18 + s3 * (h1 / st3N);
          var sz3 = d / 2 - 1.1 - s3 * ((d - 2.3) / st3N);
          tbox(1.5, 0.18, 0.55, marbleFloorMat, sx3, sy3, sz3, inGroup);
          tbox(0.95, 0.025, 0.56, carpetMat, sx3, sy3 + 0.1, sz3, inGroup, false, false);
        }
        var rail3Len = Math.hypot(h1, d - 2.3);
        var rail3 = addMesh(new THREE.CylinderGeometry(0.05, 0.05, rail3Len, 8), goldMat,
          sx3 - 0.8, y1 + h1 / 2 + 0.72, 0.05, inGroup);
        rail3.rotation.x = -Math.atan2(d - 2.3, h1);
      }

      // Tent bunting
      if (stIdx === 0) {
        for (var bi3 = 0; bi3 < 7; bi3++) {
          var bx = -w / 2 + 0.6 + bi3 * (w - 1.2) / 6;
          var flag = cone(0.17, 0.34, [0xf28bb4, 0xf5c542, 0x8ecae6, 0x8fce6e][bi3 % 4],
            bx, floorHeightAt(0, 0) - 0.5 - Math.sin((bi3 / 6) * Math.PI) * 0.24, -d / 2 + 0.35, inGroup, 3);
          flag.rotation.x = Math.PI;
        }
      }

      return { group: inGroup, floors: inFloors, windowMats: inWindowMats, ceilingLights: ceilingLights };
    }

    /* ======================================================================
       RICH TIER 1 FURNITURE BUILDER (Rounded bevels + textures + contact shadow)
       ====================================================================== */
    function buildFurnitureMesh(f, stageIdx, lampLights) {
      var g = new THREE.Group();
      var id = f.type;
      var woodM = gfx.getTexMat("woodFloor", { color: 0xdab080, rx: 1, ry: 1, rough: 0.72 });
      var darkWoodM = mat(0x885c3a, 0.78);
      var goldM = mat(0xeec258, 0.25);
      var fabPink = gfx.getTexMat("fabric", { color: 0xf28db4, rx: 2, ry: 2, rough: 0.9 });
      var fabMint = gfx.getTexMat("fabric", { color: 0x7cb8a2, rx: 2, ry: 2, rough: 0.9 });

      if (id === "bed") {
        gfx.addContactShadow(g, 1.35, 2.25);
        rbox(1.12, 0.28, 2.02, woodM, 0, 0.22, 0, g, 0.04);
        rbox(1.14, 0.9, 0.14, woodM, 0, 0.64, -0.96, g, 0.04);
        rbox(1.02, 0.22, 1.88, mat(0xfffcf8, 0.88), 0, 0.46, 0, g, 0.07);
        rbox(1.05, 0.16, 1.24, fabPink, 0, 0.57, 0.3, g, 0.06);
        rbox(1.06, 0.07, 0.26, mat(0xf9cde0, 0.9), 0, 0.62, -0.28, g, 0.03);
        var pillow = rbox(0.68, 0.17, 0.42, mat(0xfff8fa, 0.9), 0, 0.61, -0.68, g, 0.07);
        pillow.rotation.x = -0.14;
        // legs
        [[-0.48, -0.92], [0.48, -0.92], [-0.48, 0.92], [0.48, 0.92]].forEach(function (l) {
          addMesh(new THREE.CylinderGeometry(0.05, 0.045, 0.22, 8), darkWoodM, l[0], 0.11, l[1], g);
        });
        // plush toy
        sph(0.14, 0xf5c542, 0.28, 0.68, 0.55, g, 1, 0.85, 1);
      } else if (id === "table") {
        gfx.addContactShadow(g, 2.3, 1.45);
        addMesh(new THREE.CylinderGeometry(0.8, 0.8, 0.09, 24), woodM, 0, 0.78, 0, g);
        addMesh(new THREE.CylinderGeometry(0.09, 0.15, 0.74, 12), darkWoodM, 0, 0.38, 0, g);
        addMesh(new THREE.CylinderGeometry(0.62, 0.68, 0.15, 22), gfx.getTexMat("fabric", { color: 0xffffff, rx: 2, ry: 2, rough: 0.9 }), 0, 0.76, 0, g);
        [-0.42, 0.42].forEach(function (px) {
          addMesh(new THREE.CylinderGeometry(0.21, 0.16, 0.05, 14), mat(0xffffff, 0.25), px, 0.86, 0, g);
          sph(0.11, 0xf2a65a, px, 0.92, 0, g, 1, 0.6, 1);
        });
        addMesh(new THREE.CylinderGeometry(0.07, 0.09, 0.22, 10), mat(0x8ecae6, 0.2), 0, 0.95, 0, g);
        sph(0.11, 0xf28bb4, 0, 1.14, 0, g);
        [-1, 1].forEach(function (s) {
          var ch = new THREE.Group();
          ch.position.set(1.02 * s, 0, 0);
          ch.rotation.y = s > 0 ? -Math.PI / 2 : Math.PI / 2;
          g.add(ch);
          rbox(0.52, 0.08, 0.5, woodM, 0, 0.46, 0, ch, 0.03);
          rbox(0.52, 0.62, 0.08, woodM, 0, 0.82, -0.22, ch, 0.03);
          [[-0.2, -0.18], [0.2, -0.18], [-0.2, 0.18], [0.2, 0.18]].forEach(function (l) {
            cyl(0.035, 0.035, 0.46, 0x8a5a36, l[0], 0.23, l[1], ch, 8);
          });
          rbox(0.46, 0.07, 0.44, mat(0xe2604f, 0.85), 0, 0.53, 0, ch, 0.03);
        });
      } else if (id === "bath") {
        gfx.addContactShadow(g, 2.0, 1.25);
        var porcelain = mat(0xffffff, 0.18);
        var tub = addMesh(new THREE.CylinderGeometry(0.62, 0.5, 0.72, 22), porcelain, 0, 0.44, 0, g);
        tub.scale.set(1.45, 1, 0.85);
        var rim = addMesh(new THREE.TorusGeometry(0.6, 0.075, 10, 26), mat(0xf6b8d0, 0.25), 0, 0.82, 0, g);
        rim.rotation.x = Math.PI / 2;
        rim.scale.set(1.45, 0.85, 1);
        var water = addMesh(new THREE.CylinderGeometry(0.55, 0.55, 0.06, 20),
          new THREE.MeshStandardMaterial({ color: 0x76c6e8, roughness: 0.1, metalness: 0.15, transparent: true, opacity: 0.88 }), 0, 0.78, 0, g, false, false);
        water.scale.set(1.42, 1, 0.82);
        [[-0.6, -0.3], [0.6, -0.3], [-0.6, 0.3], [0.6, 0.3]].forEach(function (l) {
          addMesh(new THREE.SphereGeometry(0.095, 10, 8), goldM, l[0], 0.09, l[1], g);
        });
        var chrome = mat(0xd4dce2, 0.2);
        addMesh(new THREE.CylinderGeometry(0.045, 0.045, 0.55, 10), chrome, -0.82, 1.05, 0, g);
        var sp = addMesh(new THREE.CylinderGeometry(0.04, 0.04, 0.4, 10), chrome, -0.64, 1.3, 0, g);
        sp.rotation.z = Math.PI / 2;
        [[-0.4, 0.15], [0.1, -0.2], [0.45, 0.18], [-0.05, 0.28]].forEach(function (b) {
          sph(0.13, 0xffffff, b[0], 0.88, b[1], g, 1, 0.7, 1);
        });
        sph(0.13, 0xf5c542, 0.55, 0.9, -0.15, g, 1, 0.85, 1.15);
        sph(0.09, 0xf5c542, 0.55, 1.04, -0.05, g);
        cone(0.05, 0.12, 0xf58a3c, 0.55, 1.02, 0.06, g, 8).rotation.x = Math.PI / 2;
      } else if (id === "sofa") {
        gfx.addContactShadow(g, 2.1, 1.15);
        rbox(1.9, 0.46, 0.9, fabMint, 0, 0.4, 0, g, 0.08);
        rbox(1.9, 0.74, 0.26, mat(0x69a48e, 0.9), 0, 0.84, -0.35, g, 0.08);
        [-1, 1].forEach(function (s) { rbox(0.28, 0.6, 0.9, mat(0x69a48e, 0.9), 0.86 * s, 0.62, 0, g, 0.08); });
        [-0.45, 0.45].forEach(function (cx) { rbox(0.78, 0.19, 0.72, mat(0x94cab5, 0.9), cx, 0.71, 0.04, g, 0.07); });
        var c1 = rbox(0.42, 0.42, 0.16, mat(0xf5c542, 0.88), -0.55, 0.92, -0.16, g, 0.06); c1.rotation.z = 0.15;
        var c2 = rbox(0.42, 0.42, 0.16, mat(0xf28bb4, 0.88), 0.55, 0.92, -0.16, g, 0.06); c2.rotation.z = -0.12;
        [[-0.8, -0.32], [0.8, -0.32], [-0.8, 0.32], [0.8, 0.32]].forEach(function (l) {
          cyl(0.045, 0.04, 0.2, 0x8a5a36, l[0], 0.1, l[1], g, 8);
        });
      } else if (id === "shelf") {
        gfx.addContactShadow(g, 1.55, 0.72);
        rbox(1.42, 2.02, 0.44, woodM, 0, 1.01, 0, g, 0.03);
        var bookCols = [0xe2604f, 0x4f9dd9, 0xf5c542, 0x65b95e, 0x9b7ed9, 0xf28bb4, 0x3f9d8f];
        for (var sh = 0; sh < 3; sh++) {
          tbox(1.26, 0.07, 0.38, darkWoodM, 0, 0.42 + sh * 0.6, 0.05, g);
          var bx = -0.55;
          while (bx < 0.5) {
            var bw = 0.09 + (((bx * 37 + sh * 13) % 1) + 1) % 1 * 0.06;
            var bh = 0.36 + (((bx * 53 + sh * 7) % 1) + 1) % 1 * 0.14;
            box(bw, bh, 0.26, bookCols[Math.abs(Math.floor(bx * 10 + sh * 3)) % bookCols.length],
              bx + bw / 2, 0.46 + sh * 0.6 + bh / 2, 0.06, g);
            bx += bw + 0.015;
          }
        }
        sph(0.14, 0xf28bb4, -0.45, 2.14, 0, g);
        cyl(0.09, 0.07, 0.16, 0xe2604f, 0.45, 2.08, 0, g, 10);
        sph(0.13, 0x65b95e, 0.45, 2.26, 0, g);
      } else if (id === "lamp") {
        gfx.addContactShadow(g, 0.72, 0.72);
        addMesh(new THREE.CylinderGeometry(0.2, 0.24, 0.07, 14), goldM, 0, 0.04, 0, g);
        addMesh(new THREE.CylinderGeometry(0.035, 0.035, 1.38, 8), darkWoodM, 0, 0.74, 0, g);
        var shadeMat = new THREE.MeshStandardMaterial({
          color: 0xffe4a8, roughness: 0.85, emissive: 0xffc46b, emissiveIntensity: 0.28, side: THREE.DoubleSide
        });
        addMesh(new THREE.CylinderGeometry(0.2, 0.34, 0.44, 16, 1, true), shadeMat, 0, 1.6, 0, g);
        addMesh(new THREE.SphereGeometry(0.11, 10, 8), new THREE.MeshBasicMaterial({ color: 0xfff5d4 }), 0, 1.52, 0, g, false, false);
        // Limit active PointLights for mobile GPU safety (first 3 lamps cast real light, all glow nicely)
        var pl = null;
        if (lampLights.length < 3) {
          pl = new THREE.PointLight(0xffc46b, 0, 8.5);
          pl.position.y = 1.55;
          g.add(pl);
        }
        lampLights.push({ light: pl, shadeMat: shadeMat });
      } else if (id === "rug") {
        var rMat1 = gfx.getTexMat("fabric", { color: 0xe8889e, rx: 3, ry: 3, rough: 0.94 });
        var rug = addMesh(new THREE.CylinderGeometry(1.0, 1.0, 0.04, 28), rMat1, 0, 0.02, 0, g, false, true);
        rug.scale.set(1, 1, 0.72);
        var inner = addMesh(new THREE.CylinderGeometry(0.72, 0.72, 0.046, 28), mat(0xf6c8d4, 0.92), 0, 0.025, 0, g, false, true);
        inner.scale.set(1, 1, 0.72);
        var center = addMesh(new THREE.CylinderGeometry(0.38, 0.38, 0.052, 24), mat(0xfff3dd, 0.92), 0, 0.03, 0, g, false, true);
        center.scale.set(1, 1, 0.72);
      } else if (id === "plant") {
        gfx.addContactShadow(g, 0.78, 0.78);
        addMesh(new THREE.CylinderGeometry(0.26, 0.19, 0.42, 14), mat(0xc96b48, 0.72), 0, 0.21, 0, g);
        addMesh(new THREE.CylinderGeometry(0.29, 0.29, 0.09, 14), mat(0xb85838, 0.72), 0, 0.44, 0, g);
        cyl(0.035, 0.05, 0.56, 0x6b8f4e, 0, 0.72, 0, g, 8);
        sph(0.34, 0x4da653, 0, 1.18, 0, g, 1, 0.9, 1);
        sph(0.25, 0x65b95e, 0.24, 0.98, 0.1, g);
        sph(0.25, 0x3d8f4f, -0.24, 1.0, -0.08, g);
        sph(0.2, 0x8fce6e, 0.05, 1.42, -0.05, g);
      }

      g.position.set(f.x, floorBaseY(stageIdx, f.floor || 0), f.z);
      g.rotation.y = f.rot || 0;
      g.traverse(function (o) { o.userData.fid = f.id; });
      return g;
    }

    return {
      buildHouseExterior: buildHouseExterior,
      buildHouseInterior: buildHouseInterior,
      buildFurnitureMesh: buildFurnitureMesh
    };
  }

  return {
    STAGES: STAGES,
    floorBaseY: floorBaseY,
    floorHeightAt: floorHeightAt,
    totalInteriorHeight: totalInteriorHeight,
    getRoomPartitions: getRoomPartitions,
    getStairPoints: getStairPoints,
    createBuilder: createBuilder
  };
});

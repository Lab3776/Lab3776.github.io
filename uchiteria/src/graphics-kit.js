/* うちてりあ Tier 1 グラフィック基盤
   外部アセット不要・ビルド不要で、プロシージャル環境マップ(IBL)・
   タイリングテクスチャ・スカイドーム・水面シェーダー・面取りジオメトリを提供する。 */
(function (root, factory) {
  "use strict";
  root.UchiteriaGfx = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  function createGfxKit(THREE, renderer, opts) {
    opts = opts || {};
    var lowEnd = !!opts.lowEnd;
    var maxAniso = 1;
    try {
      if (renderer && renderer.capabilities && renderer.capabilities.getMaxAnisotropy) {
        maxAniso = Math.min(lowEnd ? 1 : 4, renderer.capabilities.getMaxAnisotropy());
      }
    } catch (e) {}

    function mkCanvas(w, h) {
      var c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      return c;
    }

    function toTex(canvas, isColor, repeat) {
      var t = new THREE.CanvasTexture(canvas);
      if (repeat !== false) {
        t.wrapS = THREE.RepeatWrapping;
        t.wrapT = THREE.RepeatWrapping;
      }
      if (isColor && THREE.SRGBColorSpace !== undefined) {
        t.colorSpace = THREE.SRGBColorSpace;
      }
      t.anisotropy = maxAniso;
      t.needsUpdate = true;
      return t;
    }

    function seededRng(s) {
      var a = s >>> 0;
      return function () {
        a |= 0;
        a = (a + 0x6d2b79f5) | 0;
        var t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }

    /* ---- 1. Procedural IBL Environment Map ---- */
    function createEnvMap() {
      if (lowEnd || !THREE.PMREMGenerator || !renderer) return null;
      try {
        var pmrem = new THREE.PMREMGenerator(renderer);
        if (pmrem.compileEquirectangularShader) pmrem.compileEquirectangularShader();
        var envScene = new THREE.Scene();
        envScene.background = new THREE.Color(0xcce6f5);
        var sky = new THREE.Mesh(
          new THREE.SphereGeometry(20, 16, 12),
          new THREE.MeshBasicMaterial({ color: 0xdff2ff, side: THREE.BackSide })
        );
        envScene.add(sky);
        var ground = new THREE.Mesh(
          new THREE.PlaneGeometry(40, 40),
          new THREE.MeshBasicMaterial({ color: 0x8ea878, side: THREE.DoubleSide })
        );
        ground.rotation.x = -Math.PI / 2;
        ground.position.y = -6;
        envScene.add(ground);
        var sunPanel = new THREE.Mesh(
          new THREE.PlaneGeometry(14, 14),
          new THREE.MeshBasicMaterial({ color: 0xfff8e6, side: THREE.DoubleSide })
        );
        sunPanel.position.set(10, 12, 8);
        sunPanel.lookAt(0, 0, 0);
        envScene.add(sunPanel);
        var fillPanel = new THREE.Mesh(
          new THREE.PlaneGeometry(16, 10),
          new THREE.MeshBasicMaterial({ color: 0xcbe4ff, side: THREE.DoubleSide })
        );
        fillPanel.position.set(-12, 6, -8);
        fillPanel.lookAt(0, 0, 0);
        envScene.add(fillPanel);
        var warmPanel = new THREE.Mesh(
          new THREE.PlaneGeometry(12, 8),
          new THREE.MeshBasicMaterial({ color: 0xffe4c4, side: THREE.DoubleSide })
        );
        warmPanel.position.set(0, 4, 14);
        warmPanel.lookAt(0, 0, 0);
        envScene.add(warmPanel);
        var rt = pmrem.fromScene(envScene, 0.04);
        pmrem.dispose();
        return rt.texture;
      } catch (e) {
        return null;
      }
    }

    /* ---- 2. Procedural Textures ---- */
    var textures = {};

    // Wood floor (warm oak planks + bump)
    (function () {
      var c = mkCanvas(256, 256), g = c.getContext("2d");
      var b = mkCanvas(256, 256), bg = b.getContext("2d");
      var r = seededRng(101);
      g.fillStyle = "#cfa06c";
      g.fillRect(0, 0, 256, 256);
      bg.fillStyle = "#b0b0b0";
      bg.fillRect(0, 0, 256, 256);
      var rows = 8, rh = 256 / rows;
      for (var y = 0; y < rows; y++) {
        var off = (y % 2) * 84 + Math.floor(r() * 32);
        for (var k = -1; k < 3; k++) {
          var x0 = off + k * 128;
          var shade = Math.floor((r() - 0.5) * 24);
          var cr = Math.min(255, Math.max(0, 206 + shade));
          var cg = Math.min(255, Math.max(0, 158 + Math.floor(shade * 0.85)));
          var cb = Math.min(255, Math.max(0, 108 + Math.floor(shade * 0.65)));
          g.fillStyle = "rgb(" + cr + "," + cg + "," + cb + ")";
          g.fillRect(x0, y * rh, 128, rh);
          // fine grain streaks
          for (var s = 0; s < 10; s++) {
            g.fillStyle = r() > 0.5 ? "rgba(110,70,35,0.08)" : "rgba(255,235,205,0.08)";
            g.fillRect(x0, y * rh + r() * rh, 128, 1 + r() * 2);
          }
          // seam
          g.fillStyle = "rgba(85,52,26,0.34)";
          g.fillRect(x0, y * rh, 2, rh);
          bg.fillStyle = "#484848";
          bg.fillRect(x0, y * rh, 2, rh);
        }
        g.fillStyle = "rgba(85,52,26,0.36)";
        g.fillRect(0, y * rh, 256, 2);
        bg.fillStyle = "#404040";
        bg.fillRect(0, y * rh, 256, 2);
      }
      textures.woodFloor = toTex(c, true);
      textures.woodFloorBump = toTex(b, false);
    })();

    // Marble checker tile (mansion / castle)
    (function () {
      var c = mkCanvas(256, 256), g = c.getContext("2d");
      var b = mkCanvas(256, 256), bg = b.getContext("2d");
      var r = seededRng(202);
      bg.fillStyle = "#c8c8c8";
      bg.fillRect(0, 0, 256, 256);
      var sz = 64;
      for (var y = 0; y < 4; y++) {
        for (var x = 0; x < 4; x++) {
          var alt = (x + y) % 2 === 0;
          g.fillStyle = alt ? "#f5efe6" : "#dfd8ce";
          g.fillRect(x * sz, y * sz, sz, sz);
          // subtle marble veins
          g.strokeStyle = alt ? "rgba(175,165,155,0.18)" : "rgba(255,255,255,0.22)";
          g.lineWidth = 1.2;
          g.beginPath();
          var vx = x * sz + r() * sz, vy = y * sz;
          g.moveTo(vx, vy);
          g.bezierCurveTo(
            x * sz + r() * sz, y * sz + sz * 0.35,
            x * sz + r() * sz, y * sz + sz * 0.7,
            x * sz + r() * sz, y * sz + sz
          );
          g.stroke();
          g.strokeStyle = "rgba(140,130,118,0.35)";
          g.lineWidth = 1.5;
          g.strokeRect(x * sz + 0.5, y * sz + 0.5, sz - 1, sz - 1);
          bg.strokeStyle = "#666666";
          bg.lineWidth = 2;
          bg.strokeRect(x * sz + 0.5, y * sz + 0.5, sz - 1, sz - 1);
        }
      }
      textures.marbleTile = toTex(c, true);
      textures.marbleTileBump = toTex(b, false);
    })();

    // Royal carpet (castle grand hall / grand stairs)
    (function () {
      var c = mkCanvas(256, 256), g = c.getContext("2d");
      var r = seededRng(303);
      g.fillStyle = "#9c2a3a";
      g.fillRect(0, 0, 256, 256);
      // woven texture
      for (var i = 0; i < 650; i++) {
        g.fillStyle = r() > 0.5 ? "rgba(255,215,180,0.05)" : "rgba(40,8,14,0.08)";
        g.fillRect(r() * 256, r() * 256, 3, 2);
      }
      // golden border stripes on left/right edges
      g.fillStyle = "#e3be68";
      g.fillRect(10, 0, 10, 256);
      g.fillRect(236, 0, 10, 256);
      g.fillStyle = "#b88a34";
      g.fillRect(24, 0, 4, 256);
      g.fillRect(228, 0, 4, 256);
      // subtle medallion repeat
      g.strokeStyle = "rgba(235,198,112,0.28)";
      g.lineWidth = 2;
      for (var y = 32; y < 256; y += 64) {
        g.beginPath();
        g.moveTo(128, y - 16);
        g.lineTo(148, y);
        g.lineTo(128, y + 16);
        g.lineTo(108, y);
        g.closePath();
        g.stroke();
      }
      textures.carpetRoyal = toTex(c, true);
    })();

    // Cut stone wall (castle walls, stone terrace, castle towers)
    (function () {
      var c = mkCanvas(256, 256), g = c.getContext("2d");
      var b = mkCanvas(256, 256), bg = b.getContext("2d");
      var r = seededRng(404);
      g.fillStyle = "#cfc5b4";
      g.fillRect(0, 0, 256, 256);
      bg.fillStyle = "#4a4a4a";
      bg.fillRect(0, 0, 256, 256);
      var rows = 8, rh = 256 / rows;
      for (var y = 0; y < rows; y++) {
        var cols = 4, cw = 256 / cols;
        var off = (y % 2) * (cw * 0.5);
        for (var x = -1; x <= cols; x++) {
          var bx = x * cw + off;
          var by = y * rh;
          var d = Math.floor((r() - 0.5) * 26);
          var cr = Math.min(255, Math.max(0, 232 + d));
          var cg = Math.min(255, Math.max(0, 224 + d));
          var cb = Math.min(255, Math.max(0, 208 + Math.floor(d * 0.9)));
          g.fillStyle = "rgb(" + cr + "," + cg + "," + cb + ")";
          g.fillRect(bx + 2, by + 2, cw - 4, rh - 4);
          // top highlight / bottom shadow for relief
          g.fillStyle = "rgba(255,255,255,0.22)";
          g.fillRect(bx + 2, by + 2, cw - 4, 3);
          g.fillStyle = "rgba(95,85,72,0.16)";
          g.fillRect(bx + 2, by + rh - 5, cw - 4, 3);
          // speckle
          for (var p = 0; p < 14; p++) {
            g.fillStyle = r() > 0.5 ? "rgba(120,110,95,0.09)" : "rgba(255,252,245,0.1)";
            g.fillRect(bx + 3 + r() * (cw - 6), by + 3 + r() * (rh - 6), 2, 2);
          }
          var bv = Math.min(245, Math.max(150, 205 + d));
          bg.fillStyle = "rgb(" + bv + "," + bv + "," + bv + ")";
          bg.fillRect(bx + 2, by + 2, cw - 4, rh - 4);
        }
      }
      textures.stoneWall = toTex(c, true);
      textures.stoneWallBump = toTex(b, false);
    })();

    // Concrete block wall (Japanese suburban 2F house fence wall)
    (function () {
      var c = mkCanvas(256, 256), g = c.getContext("2d");
      var b = mkCanvas(256, 256), bg = b.getContext("2d");
      var r = seededRng(505);
      g.fillStyle = "#b8b3aa";
      g.fillRect(0, 0, 256, 256);
      bg.fillStyle = "#484848";
      bg.fillRect(0, 0, 256, 256);
      var rows = 6, rh = 256 / rows, cw = 64;
      for (var y = 0; y < rows; y++) {
        var off = (y % 2) * 32;
        for (var x = -1; x < 5; x++) {
          var bx = x * cw + off, by = y * rh;
          var d = Math.floor((r() - 0.5) * 14);
          var v = 216 + d;
          g.fillStyle = "rgb(" + v + "," + (v - 3) + "," + (v - 8) + ")";
          g.fillRect(bx + 2, by + 2, cw - 4, rh - 4);
          for (var p = 0; p < 16; p++) {
            g.fillStyle = r() > 0.5 ? "rgba(90,85,78,0.08)" : "rgba(255,255,255,0.08)";
            g.fillRect(bx + 2 + r() * (cw - 4), by + 2 + r() * (rh - 4), 2, 2);
          }
          bg.fillStyle = "#c8c8c8";
          bg.fillRect(bx + 2, by + 2, cw - 4, rh - 4);
        }
      }
      textures.blockWall = toTex(c, true);
      textures.blockWallBump = toTex(b, false);
    })();

    // Plaster / stucco wall
    (function () {
      var c = mkCanvas(256, 256), g = c.getContext("2d");
      var b = mkCanvas(256, 256), bg = b.getContext("2d");
      var r = seededRng(606);
      g.fillStyle = "#fbf7f0";
      g.fillRect(0, 0, 256, 256);
      bg.fillStyle = "#909090";
      bg.fillRect(0, 0, 256, 256);
      for (var i = 0; i < 900; i++) {
        var x = r() * 256, y = r() * 256, rad = 3 + r() * 11;
        g.fillStyle = r() > 0.5 ? "rgba(255,255,255,0.07)" : "rgba(175,155,130,0.055)";
        g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2); g.fill();
        bg.fillStyle = r() > 0.5 ? "rgba(220,220,220,0.12)" : "rgba(110,110,110,0.12)";
        bg.beginPath(); bg.arc(x, y, rad * 0.7, 0, Math.PI * 2); bg.fill();
      }
      textures.plaster = toTex(c, true);
      textures.plasterBump = toTex(b, false);
    })();

    // Roof tiles / slate shingles
    (function () {
      var c = mkCanvas(256, 256), g = c.getContext("2d");
      var b = mkCanvas(256, 256), bg = b.getContext("2d");
      var r = seededRng(707);
      g.fillStyle = "#e6e2dc";
      g.fillRect(0, 0, 256, 256);
      bg.fillStyle = "#505050";
      bg.fillRect(0, 0, 256, 256);
      var rows = 8, cols = 8, rh = 32, cw = 32;
      for (var y = 0; y < rows; y++) {
        var off = (y % 2) * (cw * 0.5);
        for (var x = -1; x <= cols; x++) {
          var bx = x * cw + off, by = y * rh;
          var d = Math.floor((r() - 0.5) * 20);
          var v = 236 + d;
          var grad = g.createLinearGradient(0, by, 0, by + rh);
          grad.addColorStop(0, "rgb(" + Math.min(255, v + 12) + "," + Math.min(255, v + 12) + "," + Math.min(255, v + 12) + ")");
          grad.addColorStop(0.75, "rgb(" + v + "," + v + "," + v + ")");
          grad.addColorStop(1, "rgb(" + (v - 42) + "," + (v - 42) + "," + (v - 42) + ")");
          g.fillStyle = grad;
          g.beginPath();
          g.moveTo(bx + 1, by);
          g.lineTo(bx + cw - 1, by);
          g.lineTo(bx + cw - 1, by + rh - 6);
          g.quadraticCurveTo(bx + cw * 0.5, by + rh + 2, bx + 1, by + rh - 6);
          g.closePath();
          g.fill();

          var bgrad = bg.createLinearGradient(0, by, 0, by + rh);
          bgrad.addColorStop(0, "#757575");
          bgrad.addColorStop(0.85, "#e8e8e8");
          bgrad.addColorStop(1, "#303030");
          bg.fillStyle = bgrad;
          bg.fillRect(bx + 1, by + 1, cw - 2, rh - 2);
        }
      }
      textures.roofTile = toTex(c, true);
      textures.roofTileBump = toTex(b, false);
    })();

    // Wood siding (cabin / wooden fence)
    (function () {
      var c = mkCanvas(256, 256), g = c.getContext("2d");
      var b = mkCanvas(256, 256), bg = b.getContext("2d");
      var r = seededRng(808);
      var rows = 8, rh = 32;
      for (var y = 0; y < rows; y++) {
        var d = Math.floor((r() - 0.5) * 18);
        var grad = g.createLinearGradient(0, y * rh, 0, (y + 1) * rh);
        grad.addColorStop(0, "rgb(" + (242 + d) + "," + (236 + d) + "," + (226 + d) + ")");
        grad.addColorStop(0.85, "rgb(" + (224 + d) + "," + (216 + d) + "," + (205 + d) + ")");
        grad.addColorStop(1, "rgb(175,165,150)");
        g.fillStyle = grad;
        g.fillRect(0, y * rh, 256, rh);
        for (var s = 0; s < 12; s++) {
          g.fillStyle = "rgba(120,90,60,0.06)";
          g.fillRect(0, y * rh + r() * rh, 256, 1.5);
        }
        var bgrad = bg.createLinearGradient(0, y * rh, 0, (y + 1) * rh);
        bgrad.addColorStop(0, "#707070");
        bgrad.addColorStop(0.85, "#dedede");
        bgrad.addColorStop(1, "#383838");
        bg.fillStyle = bgrad;
        bg.fillRect(0, y * rh, 256, rh);
      }
      textures.woodSiding = toTex(c, true);
      textures.woodSidingBump = toTex(b, false);
    })();

    // Wallpapers (replaces hundreds of tiny dot meshes with 1 crisp texture)
    function makeWallpaper(bgHex, stripeHex, motifHex, royal) {
      var c = mkCanvas(256, 256), g = c.getContext("2d");
      g.fillStyle = bgHex;
      g.fillRect(0, 0, 256, 256);
      g.fillStyle = stripeHex;
      for (var x = 0; x < 256; x += 32) {
        g.fillRect(x, 0, 12, 256);
      }
      g.fillStyle = motifHex;
      for (var y = 16; y < 256; y += 32) {
        for (var x2 = 16; x2 < 256; x2 += 32) {
          var ox = ((y / 32) % 2) * 16;
          var px = (x2 + ox) % 256;
          if (royal) {
            g.beginPath();
            g.moveTo(px, y - 7);
            g.lineTo(px + 6, y);
            g.lineTo(px, y + 7);
            g.lineTo(px - 6, y);
            g.closePath();
            g.fill();
          } else {
            g.beginPath();
            g.arc(px, y, 3.2, 0, Math.PI * 2);
            g.fill();
          }
        }
      }
      return toTex(c, true);
    }
    textures.wallpaperWarm = makeWallpaper("#fdf1df", "rgba(235,205,165,0.22)", "rgba(255,255,255,0.45)", false);
    textures.wallpaperMint = makeWallpaper("#e3f1df", "rgba(175,212,170,0.22)", "rgba(255,255,255,0.48)", false);
    textures.wallpaperBlue = makeWallpaper("#e2edf8", "rgba(168,198,230,0.24)", "rgba(255,255,255,0.48)", false);
    textures.wallpaperRoyal = makeWallpaper("#f3ecdf", "rgba(218,198,155,0.28)", "rgba(215,180,100,0.32)", true);
    textures.wallpaperLavender = makeWallpaper("#efe6f7", "rgba(204,184,230,0.26)", "rgba(255,255,255,0.45)", true);

    // Grass / terrain micro-detail (neutral white-centered multiplier so vertexColors shine)
    (function () {
      var c = mkCanvas(256, 256), g = c.getContext("2d");
      var r = seededRng(909);
      g.fillStyle = "#efefef";
      g.fillRect(0, 0, 256, 256);
      for (var i = 0; i < 1600; i++) {
        var v = Math.floor(218 + r() * 37);
        g.fillStyle = "rgb(" + v + "," + v + "," + v + ")";
        g.fillRect(r() * 256, r() * 256, 2 + r() * 3, 2 + r() * 3);
      }
      for (var j = 0; j < 260; j++) {
        g.fillStyle = r() > 0.5 ? "rgba(255,255,255,0.14)" : "rgba(140,140,140,0.1)";
        g.beginPath();
        g.arc(r() * 256, r() * 256, 2 + r() * 6, 0, Math.PI * 2);
        g.fill();
      }
      textures.grassDetail = toTex(c, true);
    })();

    // Cobblestone / gravel approach path
    (function () {
      var c = mkCanvas(256, 256), g = c.getContext("2d");
      var b = mkCanvas(256, 256), bg = b.getContext("2d");
      var r = seededRng(1010);
      g.fillStyle = "#c9bfa8";
      g.fillRect(0, 0, 256, 256);
      bg.fillStyle = "#555555";
      bg.fillRect(0, 0, 256, 256);
      var rows = 8, cols = 6, rh = 256 / rows, cw = 256 / cols;
      for (var y = 0; y < rows; y++) {
        var off = (y % 2) * (cw * 0.5);
        for (var x = -1; x <= cols; x++) {
          var cx = x * cw + off + cw * 0.5;
          var cy = y * rh + rh * 0.5;
          var d = Math.floor((r() - 0.5) * 24);
          g.fillStyle = "rgb(" + (232 + d) + "," + (223 + d) + "," + (206 + d) + ")";
          g.beginPath();
          g.ellipse(cx, cy, cw * 0.43, rh * 0.4, 0, 0, Math.PI * 2);
          g.fill();
          bg.fillStyle = "#d5d5d5";
          bg.beginPath();
          bg.ellipse(cx, cy, cw * 0.42, rh * 0.39, 0, 0, Math.PI * 2);
          bg.fill();
        }
      }
      textures.gravelPath = toTex(c, true);
      textures.gravelPathBump = toTex(b, false);
    })();

    // Soft fabric weave
    (function () {
      var c = mkCanvas(128, 128), g = c.getContext("2d");
      g.fillStyle = "#f2f2f2";
      g.fillRect(0, 0, 128, 128);
      for (var y = 0; y < 128; y += 4) {
        g.fillStyle = "rgba(0,0,0,0.04)";
        g.fillRect(0, y, 128, 1);
      }
      for (var x = 0; x < 128; x += 4) {
        g.fillStyle = "rgba(255,255,255,0.08)";
        g.fillRect(x, 0, 1, 128);
      }
      textures.fabric = toTex(c, true);
    })();

    // Stained glass (castle grand windows)
    (function () {
      var c = mkCanvas(128, 128), g = c.getContext("2d");
      var grad = g.createRadialGradient(64, 64, 6, 64, 64, 64);
      grad.addColorStop(0, "#fff4b8");
      grad.addColorStop(0.35, "#f4a7c8");
      grad.addColorStop(0.68, "#7ec6ec");
      grad.addColorStop(1, "#5d7ac4");
      g.fillStyle = grad;
      g.fillRect(0, 0, 128, 128);
      g.strokeStyle = "#483e54";
      g.lineWidth = 4;
      for (var a = 0; a < 8; a++) {
        var ang = (a / 8) * Math.PI * 2;
        g.beginPath();
        g.moveTo(64, 64);
        g.lineTo(64 + Math.cos(ang) * 64, 64 + Math.sin(ang) * 64);
        g.stroke();
      }
      [22, 42, 60].forEach(function (rad) {
        g.beginPath();
        g.arc(64, 64, rad, 0, Math.PI * 2);
        g.stroke();
      });
      textures.stainedGlass = toTex(c, true, false);
    })();

    // Soft contact shadow blob (character & furniture grounding)
    (function () {
      var c = mkCanvas(128, 128), g = c.getContext("2d");
      var grad = g.createRadialGradient(64, 64, 8, 64, 64, 62);
      grad.addColorStop(0, "rgba(38,24,14,0.34)");
      grad.addColorStop(0.55, "rgba(38,24,14,0.16)");
      grad.addColorStop(1, "rgba(38,24,14,0)");
      g.fillStyle = grad;
      g.fillRect(0, 0, 128, 128);
      textures.softShadow = toTex(c, false, false);
    })();

    // Soft room AO gradient (wall-floor & ceiling crease)
    (function () {
      var c = mkCanvas(64, 128), g = c.getContext("2d");
      var grad = g.createLinearGradient(0, 0, 0, 128);
      grad.addColorStop(0, "rgba(45,28,18,0.22)");
      grad.addColorStop(0.35, "rgba(45,28,18,0.06)");
      grad.addColorStop(1, "rgba(45,28,18,0)");
      g.fillStyle = grad;
      g.fillRect(0, 0, 64, 128);
      textures.roomAO = toTex(c, false, false);
    })();

    /* ---- 3. Material Factory with Cache ---- */
    var matCache = {};
    function getTexMat(key, cfg) {
      cfg = cfg || {};
      var color = cfg.color !== undefined ? cfg.color : 0xffffff;
      var rx = cfg.rx || 1, ry = cfg.ry || 1;
      var rough = cfg.rough !== undefined ? cfg.rough : 0.85;
      var metal = cfg.metal !== undefined ? cfg.metal : 0;
      var bumpKey = cfg.bump || "";
      var bumpScale = cfg.bumpScale !== undefined ? cfg.bumpScale : 0.04;
      var cacheId = [key, color, rx, ry, rough, metal, bumpKey, bumpScale, cfg.side || 0].join("|");
      if (matCache[cacheId]) return matCache[cacheId];

      var params = { color: color, roughness: rough, metalness: metal };
      if (cfg.side) params.side = cfg.side;
      if (key && textures[key]) {
        var t = textures[key];
        if (rx !== 1 || ry !== 1) {
          t = t.clone();
          t.repeat.set(rx, ry);
          t.needsUpdate = true;
        }
        params.map = t;
      }
      if (!lowEnd && bumpKey && textures[bumpKey]) {
        var bt = textures[bumpKey];
        if (rx !== 1 || ry !== 1) {
          bt = bt.clone();
          bt.repeat.set(rx, ry);
          bt.needsUpdate = true;
        }
        params.bumpMap = bt;
        params.bumpScale = bumpScale;
      }
      var m = new THREE.MeshStandardMaterial(params);
      matCache[cacheId] = m;
      return m;
    }

    /* ---- 4. Sky Dome Shader ---- */
    function createSkyDome() {
      var uniforms = {
        uTopColor: { value: new THREE.Color(0x5bb2e6) },
        uMidColor: { value: new THREE.Color(0x9fd8f2) },
        uHorizonColor: { value: new THREE.Color(0xdcf3fa) },
        uSunDir: { value: new THREE.Vector3(0.4, 0.7, 0.3).normalize() },
        uSunColor: { value: new THREE.Color(0xfff4d4) },
        uSunGlow: { value: 0.45 }
      };
      var vs = [
        "varying vec3 vWorldDir;",
        "void main(){",
        "  vec4 wp = modelMatrix * vec4(position, 1.0);",
        "  vWorldDir = normalize(position);",
        "  gl_Position = projectionMatrix * viewMatrix * wp;",
        "}"
      ].join("\n");
      var fs = [
        "uniform vec3 uTopColor;",
        "uniform vec3 uMidColor;",
        "uniform vec3 uHorizonColor;",
        "uniform vec3 uSunDir;",
        "uniform vec3 uSunColor;",
        "uniform float uSunGlow;",
        "varying vec3 vWorldDir;",
        "void main(){",
        "  vec3 d = normalize(vWorldDir);",
        "  float h = clamp(d.y, 0.0, 1.0);",
        "  vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.24, h));",
        "  col = mix(col, uTopColor, smoothstep(0.2, 0.85, h));",
        "  float sunDot = max(dot(d, normalize(uSunDir)), 0.0);",
        "  float halo = pow(sunDot, 12.0) * 0.35 + pow(sunDot, 120.0) * 0.65;",
        "  col += uSunColor * halo * uSunGlow;",
        "  gl_FragColor = vec4(col, 1.0);",
        "}"
      ].join("\n");
      var mat = new THREE.ShaderMaterial({
        uniforms: uniforms,
        vertexShader: vs,
        fragmentShader: fs,
        side: THREE.BackSide,
        depthWrite: false,
        fog: false
      });
      var mesh = new THREE.Mesh(new THREE.SphereGeometry(370, 28, 18), mat);
      mesh.renderOrder = -10;
      mesh.frustumCulled = false;
      return { mesh: mesh, uniforms: uniforms };
    }

    /* ---- 5. Animated Water Shaders (Sea + Fresh Water) ---- */
    function createSeaMaterial() {
      var uniforms = {
        uTime: { value: 0 },
        uDeepColor: { value: new THREE.Color(0x1f7ea8) },
        uShallowColor: { value: new THREE.Color(0x45b8d4) },
        uSunDir: { value: new THREE.Vector3(0.4, 0.7, 0.3).normalize() },
        uSunColor: { value: new THREE.Color(0xfff2d8) },
        uFogColor: { value: new THREE.Color(0xcfeef7) },
        uFogNear: { value: 120.0 },
        uFogFar: { value: 320.0 },
        uNight: { value: 0.0 }
      };
      var vs = [
        "uniform float uTime;",
        "varying vec3 vWorldPos;",
        "varying float vFogDepth;",
        "void main(){",
        "  vec4 wp = modelMatrix * vec4(position, 1.0);",
        "  float w = sin(wp.x * 0.14 + uTime * 1.1) * 0.04 + cos(wp.z * 0.12 - uTime * 0.9) * 0.04;",
        "  wp.y += w;",
        "  vWorldPos = wp.xyz;",
        "  vec4 mv = viewMatrix * wp;",
        "  vFogDepth = -mv.z;",
        "  gl_Position = projectionMatrix * mv;",
        "}"
      ].join("\n");
      var fs = [
        "uniform float uTime;",
        "uniform vec3 uDeepColor;",
        "uniform vec3 uShallowColor;",
        "uniform vec3 uSunDir;",
        "uniform vec3 uSunColor;",
        "uniform vec3 uFogColor;",
        "uniform float uFogNear;",
        "uniform float uFogFar;",
        "uniform float uNight;",
        "varying vec3 vWorldPos;",
        "varying float vFogDepth;",
        "void main(){",
        "  vec2 p = vWorldPos.xz;",
        "  float r = length(p);",
        "  float w1 = sin(dot(p, vec2(0.11, 0.07)) + uTime * 0.85);",
        "  float w2 = sin(dot(p, vec2(-0.09, 0.14)) - uTime * 0.72 + w1 * 0.8);",
        "  float w3 = sin(dot(p, vec2(0.24, -0.19)) + uTime * 1.15 + w2 * 0.7);",
        "  float w4 = sin(dot(p, vec2(-0.31, -0.23)) - uTime * 0.95);",
        "  vec3 n = normalize(vec3((w1 * 0.35 + w3 * 0.3) * 0.032, 1.0, (w2 * 0.35 + w4 * 0.25) * 0.032));",
        "  vec3 V = normalize(cameraPosition - vWorldPos);",
        "  vec3 L = normalize(uSunDir);",
        "  vec3 H = normalize(L + V);",
        "  float shallow = 1.0 - smoothstep(48.0, 108.0, r);",
        "  vec3 base = mix(uDeepColor, uShallowColor, shallow);",
        "  base *= mix(1.0, 0.36, uNight);",
        "  float fresnel = pow(1.0 - max(dot(n, V), 0.0), 3.0);",
        "  vec3 skyTint = mix(vec3(0.76, 0.94, 1.0), vec3(0.18, 0.26, 0.46), uNight);",
        "  vec3 col = mix(base, skyTint, fresnel * 0.42);",
        "  float spec = pow(max(dot(n, H), 0.0), 72.0) * (1.0 - uNight * 0.65);",
        "  float sparkle = pow(max(dot(n, H), 0.0), 20.0) * 0.14 * (1.0 - uNight * 0.7);",
        "  col += uSunColor * (spec * 0.9 + sparkle);",
        "  float streak = smoothstep(0.68, 0.98, (w2 + w3) * 0.5) * 0.024;",
        "  col += vec3(0.88, 0.97, 1.0) * streak * (1.0 - uNight * 0.65);",
        "  float fogF = smoothstep(uFogNear, uFogFar, vFogDepth);",
        "  col = mix(col, uFogColor, fogF);",
        "  gl_FragColor = vec4(col, 0.92);",
        "}"
      ].join("\n");
      var mat = new THREE.ShaderMaterial({
        uniforms: uniforms,
        vertexShader: vs,
        fragmentShader: fs,
        transparent: true,
        depthWrite: false
      });
      return { material: mat, uniforms: uniforms };
    }

    function createFreshWaterMaterial() {
      var uniforms = {
        uTime: { value: 0 },
        uColor: { value: new THREE.Color(0x3ab0de) },
        uSunDir: { value: new THREE.Vector3(0.4, 0.7, 0.3).normalize() },
        uSunColor: { value: new THREE.Color(0xfff2d8) },
        uFogColor: { value: new THREE.Color(0xcfeef7) },
        uFogNear: { value: 120.0 },
        uFogFar: { value: 320.0 },
        uNight: { value: 0.0 }
      };
      var vs = [
        "varying vec3 vWorldPos;",
        "varying float vFogDepth;",
        "void main(){",
        "  vec4 wp = modelMatrix * vec4(position, 1.0);",
        "  vWorldPos = wp.xyz;",
        "  vec4 mv = viewMatrix * wp;",
        "  vFogDepth = -mv.z;",
        "  gl_Position = projectionMatrix * mv;",
        "}"
      ].join("\n");
      var fs = [
        "uniform float uTime;",
        "uniform vec3 uColor;",
        "uniform vec3 uSunDir;",
        "uniform vec3 uSunColor;",
        "uniform vec3 uFogColor;",
        "uniform float uFogNear;",
        "uniform float uFogFar;",
        "uniform float uNight;",
        "varying vec3 vWorldPos;",
        "varying float vFogDepth;",
        "void main(){",
        "  vec2 p = vWorldPos.xz;",
        "  float r1 = sin(dot(p, vec2(0.55, 0.38)) + uTime * 1.6);",
        "  float r2 = sin(dot(p, vec2(-0.42, 0.68)) - uTime * 1.3 + r1 * 0.65);",
        "  float r3 = sin(dot(p, vec2(1.05, -0.72)) + uTime * 2.1 + r2 * 0.5);",
        "  vec3 n = normalize(vec3((r1 + r3 * 0.5) * 0.055, 1.0, (r2 - r3 * 0.4) * 0.055));",
        "  vec3 V = normalize(cameraPosition - vWorldPos);",
        "  vec3 L = normalize(uSunDir);",
        "  vec3 H = normalize(L + V);",
        "  vec3 col = uColor * mix(1.0, 0.35, uNight);",
        "  float fres = pow(1.0 - max(dot(n, V), 0.0), 2.5);",
        "  col = mix(col, mix(vec3(0.78, 0.95, 1.0), vec3(0.2, 0.28, 0.48), uNight), fres * 0.42);",
        "  float spec = pow(max(dot(n, H), 0.0), 56.0) * (1.0 - uNight * 0.65);",
        "  col += uSunColor * spec * 0.82;",
        "  col += vec3(0.9, 0.98, 1.0) * smoothstep(0.68, 0.98, (r2 + r3) * 0.5) * 0.07 * (1.0 - uNight * 0.6);",
        "  float fogF = smoothstep(uFogNear, uFogFar, vFogDepth);",
        "  col = mix(col, uFogColor, fogF);",
        "  gl_FragColor = vec4(col, 0.86);",
        "}"
      ].join("\n");
      var mat = new THREE.ShaderMaterial({
        uniforms: uniforms,
        vertexShader: vs,
        fragmentShader: fs,
        transparent: true,
        side: THREE.DoubleSide
      });
      return { material: mat, uniforms: uniforms };
    }

    /* ---- 6. Rounded Box Geometry Helper (cached) ---- */
    var rboxCache = {};
    function roundedBoxGeo(w, h, d, r) {
      var rad = Math.min(r || 0.06, w * 0.35, h * 0.35, d * 0.35);
      var key = w.toFixed(3) + "_" + h.toFixed(3) + "_" + d.toFixed(3) + "_" + rad.toFixed(3);
      if (rboxCache[key]) return rboxCache[key];
      if (rad < 0.015 || lowEnd) {
        var g0 = new THREE.BoxGeometry(w, h, d);
        rboxCache[key] = g0;
        return g0;
      }
      var iw = Math.max(0.01, w - rad * 2);
      var ih = Math.max(0.01, h - rad * 2);
      var id = Math.max(0.01, d - rad * 2);
      var shape = new THREE.Shape();
      var x = -iw / 2, y = -ih / 2;
      shape.moveTo(x, y - rad);
      shape.lineTo(x + iw, y - rad);
      shape.quadraticCurveTo(x + iw + rad, y - rad, x + iw + rad, y);
      shape.lineTo(x + iw + rad, y + ih);
      shape.quadraticCurveTo(x + iw + rad, y + ih + rad, x + iw, y + ih + rad);
      shape.lineTo(x, y + ih + rad);
      shape.quadraticCurveTo(x - rad, y + ih + rad, x - rad, y + ih);
      shape.lineTo(x - rad, y);
      shape.quadraticCurveTo(x - rad, y - rad, x, y - rad);
      var geo = new THREE.ExtrudeGeometry(shape, {
        depth: id,
        bevelEnabled: true,
        bevelSegments: 2,
        steps: 1,
        bevelSize: rad,
        bevelThickness: rad,
        curveSegments: 3
      });
      geo.center();
      rboxCache[key] = geo;
      return geo;
    }

    /* ---- 7. Contact Shadow Helper ---- */
    var contactShadowGeo = new THREE.PlaneGeometry(1, 1);
    contactShadowGeo.rotateX(-Math.PI / 2);
    var contactShadowMat = new THREE.MeshBasicMaterial({
      map: textures.softShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.72
    });
    function addContactShadow(parent, sx, sz, y) {
      var m = new THREE.Mesh(contactShadowGeo, contactShadowMat);
      m.scale.set(sx, 1, sz);
      m.position.y = y !== undefined ? y : 0.015;
      m.renderOrder = 1;
      parent.add(m);
      return m;
    }

    var envMap = createEnvMap();

    return {
      envMap: envMap,
      textures: textures,
      getTexMat: getTexMat,
      createSkyDome: createSkyDome,
      createSeaMaterial: createSeaMaterial,
      createFreshWaterMaterial: createFreshWaterMaterial,
      roundedBoxGeo: roundedBoxGeo,
      addContactShadow: addContactShadow
    };
  }

  return { createGfxKit: createGfxKit };
});

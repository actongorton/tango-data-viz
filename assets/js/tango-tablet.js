/* global AFRAME */
/*
 * Draws a research participant's recorded tablet poses as Google Tango Tablet
 * Development Kits. Each part of the tablet is one THREE.InstancedMesh, so a
 * 2,000-pose recording costs a dozen draw calls instead of thousands of entities.
 *
 * Tablet frame (metres): x to the right, y up (camera strip along the top edge),
 * +z out of the back. The rear cameras look along +z, which is where the recorded
 * poses point at the inspection items. The screen faces -z, toward the person
 * holding it.
 *
 * Sizes follow the recorded data (196.33 x 119.77 x 15.36 mm) and the layout
 * follows Google's "Tango Tablet Development Kit hardware" diagram; colours follow
 * photos of the actual unit (matte black body, gloss-black camera strip).
 */
(function () {
  var THREE = AFRAME.THREE;

  var W = 0.19633, H = 0.11977, D = 0.01536;
  var BACK = D / 2, FRONT = -D / 2;

  // Rear lenses, in the tablet frame (see the hardware diagram).
  var BAND_Y = H / 2 - 0.0125;
  var RGB_LENS = [-W * 0.264, BAND_Y, BACK];   // RGB-IR colour/depth camera
  var FISHEYE_LENS = [-W * 0.005, BAND_Y, BACK]; // motion-tracking (SLAM) camera

  // Colour camera: about +/-31.5 deg by +/-19 deg (an estimate, not a measured value).
  var VIEW_HALF_H = 31.5, VIEW_HALF_V = 19, VIEW_DEPTH = 0.3;
  // Fisheye motion-tracking camera: a wide ~170 deg lens (press specs give 170-180 deg).
  var TRACK_HALF = 85, TRACK_RADIUS = 0.12;
  // Playback speed of the logs: about two poses a second were recorded.
  var POSES_PER_SECOND = 2;

  function roundedRect(w, h, r) {
    var s = new THREE.Shape(), x = -w / 2, y = -h / 2;
    s.moveTo(x + r, y);
    s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
    s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
    s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
    return s;
  }

  // Trapezoid with softened lower corners: the gloss-black camera strip and the back panel.
  function trapezoid(topW, botW, top, bottom, r) {
    var s = new THREE.Shape();
    s.moveTo(-topW / 2, top);
    s.lineTo(topW / 2, top);
    s.lineTo(botW / 2 + r, bottom + r);
    s.quadraticCurveTo(botW / 2, bottom, botW / 2 - r, bottom);
    s.lineTo(-botW / 2 + r, bottom);
    s.quadraticCurveTo(-botW / 2, bottom, -botW / 2 - r, bottom + r);
    s.lineTo(-topW / 2, top);
    return s;
  }

  function flat(shape, z, flip) {
    var g = new THREE.ShapeGeometry(shape, 12);
    if (flip) { g.rotateY(Math.PI); }
    g.translate(0, 0, z);
    return g;
  }

  function disc(r, x, y, z) {
    var g = new THREE.CircleGeometry(r, 24);
    g.translate(x, y, z);
    return g;
  }

  function ring(r0, r1, x, y, z) {
    var g = new THREE.RingGeometry(r0, r1, 32);
    g.translate(x, y, z);
    return g;
  }

  function logoTexture() {
    var c = document.createElement('canvas');
    c.width = 512; c.height = 320;
    var g = c.getContext('2d');
    g.strokeStyle = g.fillStyle = '#b9bcc0';
    g.lineWidth = 6;
    // cube with three connector nodes
    var cx = 256, cy = 110, s = 38;
    g.beginPath();
    g.moveTo(cx, cy - s); g.lineTo(cx + s, cy - s / 2); g.lineTo(cx + s, cy + s / 2);
    g.lineTo(cx, cy + s); g.lineTo(cx - s, cy + s / 2); g.lineTo(cx - s, cy - s / 2); g.closePath();
    g.moveTo(cx - s, cy - s / 2); g.lineTo(cx, cy); g.lineTo(cx + s, cy - s / 2);
    g.moveTo(cx, cy); g.lineTo(cx, cy + s);
    g.stroke();
    [[cx, cy - s, cx, cy - s - 44], [cx - s, cy + s / 2, cx - s - 40, cy + s / 2 + 24],
      [cx + s, cy + s / 2, cx + s + 40, cy + s / 2 + 24]].forEach(function (l) {
      g.beginPath(); g.moveTo(l[0], l[1]); g.lineTo(l[2], l[3]); g.stroke();
      g.beginPath(); g.arc(l[2], l[3], 9, 0, Math.PI * 2); g.stroke();
    });
    g.textAlign = 'center';
    g.font = '300 50px Helvetica, Arial, sans-serif';
    g.fillText('Project Tango', cx, 240);
    g.font = '300 30px Helvetica, Arial, sans-serif';
    g.fillText('Development Kit', cx, 284);
    var t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }

  function buildParts() {
    var bevel = 0.0028;
    var body = new THREE.ExtrudeGeometry(roundedRect(W - 2 * bevel, H - 2 * bevel, 0.011), {
      depth: D - 2 * bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel,
      bevelSegments: 3, curveSegments: 10
    });
    body.translate(0, 0, -(D - 2 * bevel) / 2);

    var bandY = BAND_Y;                   // centre line of the rear camera strip
    var lensZ = BACK + 0.0011;

    var mat = function (o) { return new THREE.MeshStandardMaterial(o); };
    return [
      // matte black shell
      { geo: body, mat: mat({ color: '#25262a', roughness: 0.85, metalness: 0.05 }) },
      // back: slightly glossier recessed panel (from the photos)
      { geo: flat(trapezoid(W * 0.80, W * 0.84, H / 2 - 0.029, -H / 2 + 0.011, 0.010), BACK + 0.0003),
        mat: mat({ color: '#2e2f33', roughness: 0.55, metalness: 0.05 }) },
      // back: gloss-black camera strip along the top edge
      { geo: flat(trapezoid(W * 0.93, W * 0.78, H / 2 - 0.0025, H / 2 - 0.0225, 0.006), BACK + 0.0006),
        mat: mat({ color: '#08090a', roughness: 0.18, metalness: 0.2 }) },
      // RGB-IR camera, flash and a small sensor window (left of centre)
      { geo: disc(0.0022, -W * 0.264, bandY, lensZ), mat: mat({ color: '#050506', roughness: 0.05 }) },
      { geo: ring(0.0022, 0.0031, -W * 0.264, bandY, lensZ - 0.0002), mat: mat({ color: '#4a4d52', roughness: 0.4, metalness: 0.6 }) },
      { geo: flat(roundedRect(0.0042, 0.0042, 0.001), lensZ), mat: mat({ color: '#d9d3b8', emissive: '#3a3628', roughness: 0.3 }),
        offset: [-W * 0.215, bandY] },
      { geo: disc(0.0012, -W * 0.17, bandY, lensZ), mat: mat({ color: '#141416', roughness: 0.2 }) },
      // fisheye motion-tracking camera: large lens with a silver ring
      { geo: disc(0.0046, -W * 0.005, bandY, lensZ + 0.0002), mat: mat({ color: '#030405', roughness: 0.02, metalness: 0.3 }) },
      { geo: ring(0.0046, 0.0068, -W * 0.005, bandY, lensZ), mat: mat({ color: '#a3a8ae', roughness: 0.25, metalness: 0.9 }) },
      // IR depth projector (right of centre)
      { geo: disc(0.0019, W * 0.252, bandY, lensZ + 0.0001), mat: mat({ color: '#6b6f75', roughness: 0.2, metalness: 0.5 }) },
      { geo: ring(0.0019, 0.0032, W * 0.252, bandY, lensZ), mat: mat({ color: '#c4c7cb', roughness: 0.3, metalness: 0.8 }) },
      // back logo
      { geo: (function () { var g = new THREE.PlaneGeometry(0.052, 0.0325); g.translate(0, -0.006, BACK + 0.0008); return g; })(),
        mat: new THREE.MeshBasicMaterial({ map: logoTexture(), transparent: true, depthWrite: false }) },
      // front: 7" 16:10 display, lit a cool grey so the facing direction reads at a glance
      { geo: flat(roundedRect(0.1508, 0.0943, 0.0015), FRONT - 0.0004, true),
        mat: mat({ color: '#0c1622', emissive: '#27425f', emissiveIntensity: 0.9, roughness: 0.15 }) },
      // front-facing camera above the display
      { geo: (function () { var g = disc(0.0016, 0, H / 2 - 0.0075, 0); g.rotateY(Math.PI); g.translate(0, 0, FRONT - 0.0004); return g; })(),
        mat: mat({ color: '#050506', roughness: 0.05 }) }
    ].map(function (p) {
      if (p.offset) { p.geo.translate(p.offset[0], p.offset[1], 0); }
      return p;
    });
  }

  // Colour camera: a frustum from the RGB-IR lens.
  function viewCone() {
    var hw = VIEW_DEPTH * Math.tan(VIEW_HALF_H * Math.PI / 180);
    var hh = VIEW_DEPTH * Math.tan(VIEW_HALF_V * Math.PI / 180);
    var o = RGB_LENS;
    var z = BACK + VIEW_DEPTH;
    var c = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].map(function (p) { return [o[0] + p[0], o[1] + p[1], z]; });
    var seg = [];
    c.forEach(function (p, i) { seg.push(o, p, p, c[(i + 1) % 4]); });
    return seg;
  }

  // Motion-tracking camera: a wide dome from the fisheye lens (rays plus two rims).
  function trackingDome() {
    var o = FISHEYE_LENS, seg = [], N = 20, d2r = Math.PI / 180;
    function pt(polar, az) {
      var r = TRACK_RADIUS * Math.sin(polar * d2r);
      return [o[0] + r * Math.cos(az), o[1] + r * Math.sin(az), o[2] + TRACK_RADIUS * Math.cos(polar * d2r)];
    }
    [TRACK_HALF, TRACK_HALF / 2].forEach(function (polar) {
      for (var i = 0; i < N; i++) { seg.push(pt(polar, i / N * 2 * Math.PI), pt(polar, (i + 1) / N * 2 * Math.PI)); }
    });
    for (var j = 0; j < 8; j++) { seg.push(o, pt(TRACK_HALF, j / 8 * 2 * Math.PI)); }
    return seg;
  }

  function lineSet(matrices, shape, color, opacity) {
    var v = new THREE.Vector3(), pts = new Float32Array(matrices.length * shape.length * 3), k = 0;
    matrices.forEach(function (mx) {
      for (var i = 0; i < shape.length; i++) {
        v.fromArray(shape[i]).applyMatrix4(mx);
        pts[k++] = v.x; pts[k++] = v.y; pts[k++] = v.z;
      }
    });
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pts, 3));
    return new THREE.LineSegments(g, new THREE.LineBasicMaterial({
      color: color, transparent: true, opacity: opacity, depthWrite: false
    }));
  }

  AFRAME.registerComponent('tango-path', {
    schema: {
      showAll: { default: false },      // every pose at once (the overview)
      showView: { default: true },      // colour-camera outline
      showTracking: { default: true }   // motion-tracking (fisheye) outline
    },

    init: function () {
      this.parts = buildParts();
      this.cone = viewCone();
      this.dome = trackingDome();
      this.positions = [];
      this.quats = [];
      this.fp = { on: false, index: 0, playing: false, speed: 1 };
      this.yFlip = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);

      // overview: every pose as instanced tablets and merged outlines
      this.all = new THREE.Group();
      // playback: one tablet at the current pose, with its own outlines
      this.current = new THREE.Group();
      this.parts.forEach(function (part) { this.current.add(new THREE.Mesh(part.geo, part.mat)); }, this);
      this.curCone = lineSet([new THREE.Matrix4()], this.cone, '#e0443c', 0.9);
      this.curDome = lineSet([new THREE.Matrix4()], this.dome, '#1f9fb4', 0.7);
      this.current.add(this.curCone, this.curDome);
      this.current.visible = false;
      this.trail = null;

      this.root = new THREE.Group();
      this.root.add(this.all, this.current);
      this.el.setObject3D('tablets', this.root);
    },

    update: function () { this.refresh(); },

    refresh: function () {
      var d = this.data, has = this.positions.length > 0;
      this.all.visible = d.showAll;
      if (this.coneLines) { this.coneLines.visible = d.showView; }
      if (this.domeLines) { this.domeLines.visible = d.showTracking; }
      this.current.visible = has && !this.fp.on;
      this.curCone.visible = d.showView;
      this.curDome.visible = d.showTracking;
      if (this.trail) { this.trail.visible = !d.showAll; }
    },

    // poses: [{position: [x, y, z], rotation: [x, y, z] (degrees, A-Frame order)}]
    setPoses: function (poses) {
      this.clear();
      if (!poses.length) { return; }

      var m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ');
      var p = new THREE.Vector3(), s = new THREE.Vector3(1, 1, 1), d2r = Math.PI / 180;
      var positions = this.positions = [], quats = this.quats = [];
      var matrices = poses.map(function (pose) {
        e.set(pose.rotation[0] * d2r, pose.rotation[1] * d2r, pose.rotation[2] * d2r, 'YXZ');
        q.setFromEuler(e);
        p.fromArray(pose.position);
        positions.push(p.clone()); quats.push(q.clone());
        return m.compose(p, q, s).clone();
      });

      var all = this.all;
      this.parts.forEach(function (part) {
        var mesh = new THREE.InstancedMesh(part.geo, part.mat, matrices.length);
        matrices.forEach(function (mx, i) { mesh.setMatrixAt(i, mx); });
        mesh.instanceMatrix.needsUpdate = true;
        mesh.computeBoundingSphere();
        all.add(mesh);
      });
      this.coneLines = lineSet(matrices, this.cone, '#e0443c', 0.18);
      this.domeLines = lineSet(matrices, this.dome, '#1f9fb4', 0.08);
      all.add(this.coneLines, this.domeLines);

      // the walk so far, drawn up to the current pose
      var tg = new THREE.BufferGeometry().setFromPoints(positions);
      this.trail = new THREE.Line(tg, new THREE.LineBasicMaterial({ color: '#2b5fd9', transparent: true, opacity: 0.75 }));
      this.trail.frustumCulled = false;
      this.root.add(this.trail);

      this.fp.playing = false;
      this.setIndex(0);
    },

    // ---- Playback ----
    setIndex: function (i) {
      var n = this.positions.length;
      this.fp.index = n ? Math.max(0, Math.min(n - 1, i)) : 0;
      this.applyPose();
      this.el.emit('fp-change', this.fpState());
    },

    setPlaying: function (on) {
      this.fp.playing = !!on && this.positions.length > 1;
      if (this.fp.playing && this.fp.index >= this.positions.length - 1) { this.fp.index = 0; }
      this.el.emit('fp-change', this.fpState());
    },

    setSpeed: function (x) { this.fp.speed = x; },

    fpState: function () {
      return { on: this.fp.on, playing: this.fp.playing, index: Math.round(this.fp.index), total: this.positions.length };
    },

    // interpolated pose of the tablet at the current (fractional) index
    poseAt: function (pos, q) {
      var i = this.fp.index, i0 = Math.floor(i), i1 = Math.min(i0 + 1, this.positions.length - 1), t = i - i0;
      q.slerpQuaternions(this.quats[i0], this.quats[i1], t);
      pos.lerpVectors(this.positions[i0], this.positions[i1], t);
    },

    applyPose: function () {
      if (!this.positions.length) { this.refresh(); return; }
      var pos = new THREE.Vector3(), q = new THREE.Quaternion();
      this.poseAt(pos, q);
      this.current.position.copy(pos);
      this.current.quaternion.copy(q);
      if (this.trail) { this.trail.geometry.setDrawRange(0, Math.floor(this.fp.index) + 1); }
      if (this.fp.on) {
        var o = this.fp.cam.object3D;
        o.position.copy(pos).add(new THREE.Vector3().fromArray(RGB_LENS).applyQuaternion(q));
        // the rear camera looks along the tablet's +z; an A-Frame camera looks along -z
        o.quaternion.copy(q).multiply(this.yFlip);
      }
      this.refresh();
    },

    tick: function (time, dt) {
      if (!this.fp.playing || !dt) { return; }
      var last = this.positions.length - 1;
      var next = this.fp.index + Math.min(dt, 100) / 1000 * POSES_PER_SECOND * this.fp.speed;
      if (next >= last) { next = last; this.fp.playing = false; }
      var before = Math.round(this.fp.index);
      this.fp.index = next;
      this.applyPose();
      if (Math.round(next) !== before || !this.fp.playing) { this.el.emit('fp-change', this.fpState()); }
    },

    // ---- First-person mode: look through the colour camera of the current pose ----
    enterFirstPerson: function (camEl) {
      if (this.fp.on || !camEl) { return; }
      var o = camEl.object3D;
      this.fp.cam = camEl;
      this.fp.saved = { position: o.position.clone(), quaternion: o.quaternion.clone(), fov: camEl.getAttribute('camera').fov };
      camEl.setAttribute('look-controls', 'enabled', false);
      camEl.setAttribute('wasd-controls', 'enabled', false);
      camEl.setAttribute('camera', 'fov', 2 * VIEW_HALF_V);
      this.fp.on = true;
      this.applyPose();
      this.el.emit('fp-change', this.fpState());
    },

    exitFirstPerson: function () {
      if (!this.fp.on) { return; }
      var camEl = this.fp.cam, sv = this.fp.saved;
      this.fp.on = false;
      camEl.object3D.position.copy(sv.position);
      camEl.object3D.quaternion.copy(sv.quaternion);
      camEl.setAttribute('camera', 'fov', sv.fov);
      camEl.setAttribute('look-controls', 'enabled', true);
      camEl.setAttribute('wasd-controls', 'enabled', true);
      this.refresh();
      this.el.emit('fp-change', this.fpState());
    },

    clear: function () {
      var all = this.all;
      all.children.slice().forEach(function (c) {
        all.remove(c);
        if (c.isInstancedMesh) { c.dispose(); } else if (c.geometry) { c.geometry.dispose(); c.material.dispose(); }
      });
      if (this.trail) { this.root.remove(this.trail); this.trail.geometry.dispose(); this.trail.material.dispose(); }
      this.trail = this.coneLines = this.domeLines = null;
      this.positions = []; this.quats = [];
      this.fp.playing = false; this.fp.index = 0;
      this.refresh();
    },

    remove: function () {
      this.clear();
      this.el.removeObject3D('tablets');
    }
  });
})();

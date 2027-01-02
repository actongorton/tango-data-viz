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

  // Camera view drawn in front of each tablet: roughly the colour camera's field of view.
  var VIEW_HALF_H = 31.5, VIEW_HALF_V = 19, VIEW_DEPTH = 0.25;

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

    var bandY = H / 2 - 0.0125;          // centre line of the rear camera strip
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

  function viewCone() {
    var hw = VIEW_DEPTH * Math.tan(VIEW_HALF_H * Math.PI / 180);
    var hh = VIEW_DEPTH * Math.tan(VIEW_HALF_V * Math.PI / 180);
    var o = [-W * 0.005, H / 2 - 0.0125, BACK];
    var z = BACK + VIEW_DEPTH;
    var c = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].map(function (p) { return [o[0] + p[0], o[1] + p[1], z]; });
    var seg = [];
    c.forEach(function (p, i) { seg.push(o, p, p, c[(i + 1) % 4]); });
    return seg;
  }

  AFRAME.registerComponent('tango-path', {
    schema: {
      showView: { default: true }
    },

    init: function () {
      this.parts = buildParts();
      this.cone = viewCone();
      this.group = new THREE.Group();
      this.el.setObject3D('tablets', this.group);
      this.poses = [];
    },

    update: function () {
      if (this.coneLines) { this.coneLines.visible = this.data.showView; }
    },

    // poses: [{position: [x, y, z], rotation: [x, y, z] (degrees, A-Frame order)}]
    setPoses: function (poses) {
      this.clear();
      this.poses = poses;
      if (!poses.length) { return; }

      var m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ');
      var p = new THREE.Vector3(), s = new THREE.Vector3(1, 1, 1), d2r = Math.PI / 180;
      var matrices = poses.map(function (pose) {
        e.set(pose.rotation[0] * d2r, pose.rotation[1] * d2r, pose.rotation[2] * d2r, 'YXZ');
        q.setFromEuler(e);
        p.fromArray(pose.position);
        return m.compose(p, q, s).clone();
      });

      var group = this.group;
      this.parts.forEach(function (part) {
        var mesh = new THREE.InstancedMesh(part.geo, part.mat, matrices.length);
        matrices.forEach(function (mx, i) { mesh.setMatrixAt(i, mx); });
        mesh.instanceMatrix.needsUpdate = true;
        mesh.computeBoundingSphere();
        group.add(mesh);
      });

      // every pose's camera view, merged into one line set
      var v = new THREE.Vector3(), pts = new Float32Array(matrices.length * this.cone.length * 3), k = 0, cone = this.cone;
      matrices.forEach(function (mx) {
        for (var i = 0; i < cone.length; i++) {
          v.fromArray(cone[i]).applyMatrix4(mx);
          pts[k++] = v.x; pts[k++] = v.y; pts[k++] = v.z;
        }
      });
      var lg = new THREE.BufferGeometry();
      lg.setAttribute('position', new THREE.BufferAttribute(pts, 3));
      this.coneLines = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({
        color: '#e0443c', transparent: true, opacity: 0.18, depthWrite: false
      }));
      this.coneLines.visible = this.data.showView;
      group.add(this.coneLines);
    },

    clear: function () {
      var group = this.group;
      group.children.slice().forEach(function (c) {
        group.remove(c);
        if (c.isInstancedMesh) { c.dispose(); } else if (c.geometry) { c.geometry.dispose(); c.material.dispose(); }
      });
      this.coneLines = null;
    },

    remove: function () {
      this.clear();
      this.el.removeObject3D('tablets');
    }
  });
})();

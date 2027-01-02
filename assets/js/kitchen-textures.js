/* global AFRAME, THREE */
// kitchen-textures: puts the Bevier Kitchen surfaces on the SketchUp model.
// The textures in assets/textures/ were built from photos taken in the kitchen
// in December 2016. The model has no UV coordinates, so each face is mapped
// from its world position (box mapping) at the texture's real-world size.
(function () {
  var loader = new THREE.TextureLoader();

  function texture(src) {
    var t = loader.load(src);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }

  // Give a mesh world-space UVs, with vertical faces in group 0 and
  // horizontal faces (wall tops) in group 1.
  function boxMap(mesh, size) {
    mesh.updateWorldMatrix(true, false);
    var g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry;
    var pos = g.attributes.position, n = pos.count;
    var m = mesh.matrixWorld, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    var e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
    var side = [], top = [];
    for (var i = 0; i < n; i += 3) {
      a.fromBufferAttribute(pos, i).applyMatrix4(m);
      b.fromBufferAttribute(pos, i + 1).applyMatrix4(m);
      c.fromBufferAttribute(pos, i + 2).applyMatrix4(m);
      var nrm = e1.subVectors(b, a).cross(e2.subVectors(c, a)).normalize();
      var tri = [a.clone(), b.clone(), c.clone()];
      var uv = tri.map(function (p) {
        if (Math.abs(nrm.y) > 0.7) return [p.x / size, p.z / size];
        return [(Math.abs(nrm.x) > Math.abs(nrm.z) ? p.z : p.x) / size, p.y / size];
      });
      (Math.abs(nrm.y) > 0.7 ? top : side).push({ i: i, uv: uv });
    }
    // Reorder triangles so each group is contiguous.
    var order = side.concat(top), P = new Float32Array(n * 3), U = new Float32Array(n * 2);
    order.forEach(function (t, k) {
      for (var v = 0; v < 3; v++) {
        var s = t.i + v, d = k * 3 + v;
        P[d * 3] = pos.getX(s); P[d * 3 + 1] = pos.getY(s); P[d * 3 + 2] = pos.getZ(s);
        U[d * 2] = t.uv[v][0]; U[d * 2 + 1] = t.uv[v][1];
      }
    });
    var out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(P, 3));
    out.setAttribute('uv', new THREE.BufferAttribute(U, 2));
    out.computeVertexNormals();
    out.addGroup(0, side.length * 3, 0);
    out.addGroup(side.length * 3, top.length * 3, 1);
    mesh.geometry.dispose();
    mesh.geometry = out;
  }

  AFRAME.registerComponent('kitchen-textures', {
    schema: {
      wall: { default: 'assets/textures/wall-glazed-block.jpg' },
      wallSize: { default: 0.813 },      // 4 courses of 8 in block
      walkin: { default: 'assets/textures/walkin-stainless.jpg' },
      walkinSize: { default: 1.2 },
      walkinMesh: { default: 'Mesh3' }   // the two walk-in coolers
    },
    init: function () {
      var d = this.data;
      var cap = new THREE.MeshStandardMaterial({ color: 0x8c8a86, roughness: 0.9 });
      var wall = new THREE.MeshStandardMaterial({ map: texture(d.wall), roughness: 0.35, side: THREE.DoubleSide });
      var steel = new THREE.MeshStandardMaterial({ map: texture(d.walkin), roughness: 0.5, side: THREE.DoubleSide });
      this.el.addEventListener('model-loaded', function (e) {
        e.detail.model.traverse(function (o) {
          if (!o.isMesh) return;
          var isWalkin = o.name === d.walkinMesh;
          boxMap(o, isWalkin ? d.walkinSize : d.wallSize);
          o.material = [isWalkin ? steel : wall, cap];
        });
      });
    }
  });
})();

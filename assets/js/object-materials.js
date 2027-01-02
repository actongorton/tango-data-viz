/* Materials for the inspection-item models.
 *
 * The OBJ files in assets/objects were exported from the Unity app
 * ("Restaurant Inspections App v2" in Dropbox) without their .mtl files,
 * so A-Frame drew them plain white. This component restores what Unity
 * used: the original textures (assets/objects/textures, converted from the
 * Unity .tga/.png files) and the colours from the Unity/SketchUp materials.
 *
 * Usage: <a-entity obj-model="obj: #chef-obj" object-materials="chef">
 * Each preset maps an OBJ material name (its `usemtl`) to material settings;
 * "*" applies to any name not listed.
 */
(function () {
  var T = 'assets/objects/textures/';
  var CRATE = 'assets/objects/CrateOfFruit/Crate of Fruit/';

  var PRESETS = {
    // Chef/Textures/04 Chef.tga, material "04 Chef" (smoothness 0.1)
    chef: { '*': { map: T + 'chef.jpg', roughness: 0.9 } },
    // TrashCan/Textures/TrashCan_albedo + _normal, material TrashCanMat
    trashcan: { '*': { map: T + 'trashcan-albedo.jpg', normalMap: T + 'trashcan-normal.jpg', color: [0.8, 0.8, 0.8], roughness: 0.5 } },
    // Mouse/Meshes/Textures/Mouse_Texture.tga; LOD1 is a lower-detail copy
    mouse: { '*': { map: T + 'mouse.jpg', color: [0.8, 0.8, 0.8], roughness: 0.9 }, hide: ['Mouse_LOD1'] },
    // Puddles Set/Textures/Puddles.tga (alpha gives the shape), Puddles_Water
    puddle: { '*': { map: T + 'puddles.png', color: [0.78, 0.86, 0.92], transparent: true, opacity: 0.88, roughness: 0.05, depthWrite: false, doubleSided: true } },
    // Cans&Products/Materials/LAB_CHEMICALCANS01_A_D.png (ChemicalCan01_A)
    chemicalbottle: { '*': { map: T + 'chemical-can.jpg', roughness: 0.6 } },
    // Crate of Fruit.dae: SketchUp materials and their textures
    fruitcrate: {
      ID6: { map: CRATE + 'Wood_Bamboo_Medium.jpg', roughness: 0.8 },
      ID31: { map: CRATE + 'Vegetation_Bark_Maple2.jpg', roughness: 0.8 },
      ID42: { color: [0.671, 0.690, 0.800] },
      ID50: { map: CRATE + 'Vegetation_Bark_Walnut.jpg', roughness: 0.8 },
      ID72: { color: [1, 1, 1] },
      ID77: { map: CRATE + 'jablko_2.JPG', roughness: 0.5 },
      ID109: { map: CRATE + 'hruska_2.JPG', roughness: 0.5 },
      ID176: { map: CRATE + 'jablko.JPG', roughness: 0.5 }
    },
    // toilet paper.dae (no UVs, colours only)
    toiletpaper: {
      ID4: { color: [1, 1, 1] }, ID36: { color: [1, 1, 1] },
      ID11: { color: [0.545, 0.533, 0.604] }, ID12: { color: [0, 0, 0] },
      ID14: { color: [1, 0.98, 0.98] }, ID106: { color: [1, 0.98, 0.98] },
      ID20: { color: [0.6, 0.478, 0.357] }, ID26: { color: [0.6, 0.478, 0.357] },
      ID245: { color: [0.89, 0.882, 0.871] },
      '*': { color: [0.95, 0.95, 0.95] }
    },
    // mop bucket.obj lost its UVs and groups; brushed-metal colour from
    // mop bucket/Metal_Brushed.jpg
    bucket: { '*': { color: [0.514, 0.549, 0.608], metalness: 0.3, roughness: 0.45 } },
    // Colours below are the .mtl files exported with these models
    bleach: {
      Color_I03: { color: [0.396, 0.396, 1] }, BackColor: { color: [0.671, 0.690, 0.8] },
      Color_I06: { color: [0, 0, 0.8] }, FrontColor: { color: [1, 1, 1] }, Color_000: { color: [1, 1, 1] }
    },
    pipe: {
      _1: { color: [0.063, 0.502, 0.059] }, Color_C03: { color: [1, 0.698, 0.396] },
      Colors_In_Model_2: { color: [0.192, 0.192, 0.192] }
    },
    wrench: { Color_005: { color: [0.447, 0.447, 0.447], metalness: 0.6, roughness: 0.4 }, Color_009: { color: [0.05, 0.05, 0.05] } },
    tomato: {
      Spt_Texture_01: { color: [1, 0, 0], roughness: 0.4 }, Spt_Texture_02: { color: [0.098, 0.2, 0] },
      Spt_Texture_03: { color: [0.176, 0.2, 0.157] }
    },
    thermometer: {
      FrontColor: { color: [1, 1, 1] }, BackColor: { color: [0.671, 0.690, 0.8] },
      _1: { color: [1, 0.051, 0.145] }, _inner: { color: [0.392, 0.584, 0.929] },
      outer_Glass_Blue: { color: [0.392, 0.584, 0.929], transparent: true, opacity: 0.4 }
    },
    waterdrop: { '*': { color: [0.392, 0.584, 0.929], transparent: true, opacity: 0.6, roughness: 0.05 } }
  };

  var loader = null;
  var cache = {};
  function texture(url, srgb) {
    var key = url + (srgb ? '|s' : '|l');
    if (!cache[key]) {
      loader = loader || new THREE.TextureLoader();
      var t = loader.load(encodeURI(url));
      t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = 4;
      cache[key] = t;
    }
    return cache[key];
  }

  function build(spec) {
    var m = new THREE.MeshStandardMaterial({
      roughness: spec.roughness !== undefined ? spec.roughness : 0.7,
      metalness: spec.metalness || 0,
      transparent: !!spec.transparent,
      opacity: spec.opacity !== undefined ? spec.opacity : 1,
      depthWrite: spec.depthWrite !== undefined ? spec.depthWrite : true,
      side: spec.doubleSided ? THREE.DoubleSide : THREE.FrontSide
    });
    if (spec.color) m.color.setRGB(spec.color[0], spec.color[1], spec.color[2], THREE.SRGBColorSpace);
    if (spec.map) m.map = texture(spec.map, true);
    if (spec.normalMap) m.normalMap = texture(spec.normalMap, false);
    return m;
  }

  AFRAME.registerComponent('object-materials', {
    schema: { type: 'string' },
    init: function () {
      this.apply = this.apply.bind(this);
      this.el.addEventListener('model-loaded', this.apply);
      if (this.el.getObject3D('mesh')) this.apply();
    },
    remove: function () { this.el.removeEventListener('model-loaded', this.apply); },
    apply: function () {
      var preset = PRESETS[this.data];
      var root = this.el.getObject3D('mesh');
      if (!preset || !root) return;
      var made = {};
      function pick(name) {
        var spec = preset[name] || preset['*'];
        if (!spec) return null;
        var key = preset[name] ? name : '*';
        return made[key] || (made[key] = build(spec));
      }
      root.traverse(function (node) {
        if (preset.hide && preset.hide.indexOf(node.name) !== -1) { node.visible = false; return; }
        if (!node.isMesh) return;
        if (Array.isArray(node.material)) {
          node.material = node.material.map(function (old) { return pick(old.name) || old; });
        } else {
          node.material = pick(node.material.name) || node.material;
        }
      });
    }
  });
})();

// 归属工单：11（阶段 3 第 20 课瞭望塔）
(function (root) {
  "use strict";

  const assetCache = new WeakMap();

  function ensureAssets(THREE) {
    const existing = assetCache.get(THREE);
    if (existing) return existing;

    const StdMat = THREE.MeshStandardMaterial;
    const ToyMat = THREE.MeshPhysicalMaterial || StdMat;
    const hasCone = typeof THREE.ConeGeometry === "function";

    const assets = {
      materials: {
        stone: new StdMat({ color: 0xe6d3ae, roughness: 0.76 }),
        stoneDark: new StdMat({ color: 0xbda47a, roughness: 0.82 }),
        wood: new StdMat({ color: 0xc68646, roughness: 0.72 }),
        woodDark: new StdMat({ color: 0x865027, roughness: 0.8 }),
        roofTile: new ToyMat({ color: 0xdf7634, roughness: 0.5, clearcoat: 0.16 }),
        brass: new ToyMat({ color: 0xf0be43, roughness: 0.3, metalness: 0.42, clearcoat: 0.4 }),
        brassDark: new ToyMat({ color: 0xb58322, roughness: 0.38, metalness: 0.45 }),
        lens: new ToyMat({
          color: 0x8be2ff,
          roughness: 0.14,
          clearcoat: 0.8,
          emissive: 0x2a9df4,
          emissiveIntensity: 0.45
        })
      },
      geometry: {
        box: new THREE.BoxGeometry(1, 1, 1),
        base: new THREE.CylinderGeometry(0.24, 0.28, 0.14, 8),
        pillar: new THREE.CylinderGeometry(0.026, 0.03, 0.42, 8),
        roof: hasCone
          ? new THREE.ConeGeometry(0.29, 0.2, 4)
          : new THREE.CylinderGeometry(0.04, 0.29, 0.2, 4),
        finial: new THREE.SphereGeometry(0.032, 10, 8),
        scopePost: new THREE.CylinderGeometry(0.018, 0.022, 0.12, 8),
        scopeBody: new THREE.CylinderGeometry(0.028, 0.02, 0.18, 12),
        scopeCollar: new THREE.CylinderGeometry(0.034, 0.032, 0.045, 12),
        lensCap: new THREE.CylinderGeometry(0.029, 0.029, 0.014, 12)
      }
    };
    assetCache.set(THREE, assets);
    return assets;
  }

  function defaultPart(THREE, group, geo, material, scale, position, rotation = [0, 0, 0], shadow = true) {
    const mesh = new THREE.Mesh(geo, material);
    mesh.scale.set(...scale);
    mesh.position.set(...position);
    mesh.rotation.set(...rotation);
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  }

  /**
   * Build a 3D toy-town wooden-stone watch-tower with canopy roof, railings, and swiveling brass telescope.
   * Never reads or reveals scout results so the world does not leak look() answers before execution.
   */
  root.CodeQuestWorldProps.register("watch-tower", function buildWatchTower(ctx) {
    const { THREE } = ctx;
    const assets = ensureAssets(THREE);
    const mat = ctx.materials || {};
    const addPart = typeof ctx.part === "function"
      ? ctx.part
      : (g, geo, m, s, p, r, sh) => defaultPart(THREE, g, geo, m, s, p, r, sh);
    const addAmbient = typeof ctx.addAmbient === "function" ? ctx.addAmbient : () => {};

    const stoneMat = mat.stone || assets.materials.stone;
    const stoneDarkMat = mat.stoneDark || assets.materials.stoneDark;
    const woodMat = mat.wood || assets.materials.wood;
    const woodDarkMat = mat.woodDark || assets.materials.woodDark;
    const roofMat = mat.roofOrange || assets.materials.roofTile;
    const brassMat = mat.gold || assets.materials.brass;

    const group = new THREE.Group();
    group.userData = { kind: "watch-tower" };

    // Stone plinth base + trim ring
    addPart(group, assets.geometry.base, stoneMat, [1, 1, 1], [0, 0.07, 0]);
    addPart(group, assets.geometry.box, stoneDarkMat, [0.42, 0.035, 0.42], [0, 0.15, 0]);

    // Four timber tower legs + diagonal X-braces on all four sides
    const legOffsets = [
      [-0.145, -0.145],
      [0.145, -0.145],
      [-0.145, 0.145],
      [0.145, 0.145]
    ];
    for (const [lx, lz] of legOffsets) {
      addPart(group, assets.geometry.pillar, woodDarkMat, [1, 1, 1], [lx, 0.35, lz]);
    }
    for (const zSide of [0.145, -0.145]) {
      addPart(group, assets.geometry.box, woodMat, [0.34, 0.022, 0.02], [0, 0.34, zSide], [0, 0, 0.64]);
      addPart(group, assets.geometry.box, woodMat, [0.34, 0.022, 0.02], [0, 0.34, zSide], [0, 0, -0.64]);
    }
    for (const xSide of [-0.145, 0.145]) {
      addPart(group, assets.geometry.box, woodMat, [0.02, 0.022, 0.34], [xSide, 0.34, 0], [0.64, 0, 0], false);
      addPart(group, assets.geometry.box, woodMat, [0.02, 0.022, 0.34], [xSide, 0.34, 0], [-0.64, 0, 0], false);
    }

    // Access ladder on the -Z side
    addPart(group, assets.geometry.box, woodDarkMat, [0.018, 0.39, 0.018], [-0.045, 0.34, -0.19]);
    addPart(group, assets.geometry.box, woodDarkMat, [0.018, 0.39, 0.018], [0.045, 0.34, -0.19]);
    for (let i = 0; i < 4; i += 1) {
      addPart(group, assets.geometry.box, woodMat, [0.095, 0.015, 0.015], [0, 0.21 + i * 0.085, -0.19], [0, 0, 0], false);
    }

    // Elevated lookout deck platform
    addPart(group, assets.geometry.box, woodMat, [0.42, 0.045, 0.42], [0, 0.54, 0]);
    addPart(group, assets.geometry.box, woodDarkMat, [0.45, 0.022, 0.45], [0, 0.515, 0]);

    // Four-sided wooden railings & canopy support posts
    const railY = 0.645;
    addPart(group, assets.geometry.box, woodMat, [0.4, 0.024, 0.024], [0, railY, 0.19]);
    addPart(group, assets.geometry.box, woodMat, [0.4, 0.024, 0.024], [0, railY, -0.19]);
    addPart(group, assets.geometry.box, woodMat, [0.024, 0.024, 0.4], [0.19, railY, 0]);
    addPart(group, assets.geometry.box, woodMat, [0.024, 0.024, 0.4], [-0.19, railY, 0]);
    for (const [lx, lz] of legOffsets) {
      addPart(group, assets.geometry.box, woodDarkMat, [0.028, 0.27, 0.028], [lx * 1.24, 0.69, lz * 1.24]);
    }
    for (const [bx, bz] of [[0, 0.19], [0, -0.19], [0.19, 0], [-0.19, 0]]) {
      addPart(group, assets.geometry.box, woodMat, [0.02, 0.095, 0.02], [bx, 0.6, bz], [0, 0, 0], false);
    }

    // Pitched canopy roof + gold finial
    addPart(group, assets.geometry.box, woodDarkMat, [0.42, 0.026, 0.42], [0, 0.825, 0]);
    addPart(group, assets.geometry.roof, roofMat, [1, 1, 1], [0, 0.93, 0], [0, Math.PI / 4, 0]);
    addPart(group, assets.geometry.finial, brassMat, [1, 1, 1], [0, 1.04, 0], [0, 0, 0], false);

    // Swiveling brass lookout telescope mounted on the deck
    const telescopeGroup = new THREE.Group();
    telescopeGroup.userData = { role: "watch-tower-telescope" };
    telescopeGroup.position.set(0, 0.565, 0.06);

    addPart(telescopeGroup, assets.geometry.scopePost, woodDarkMat, [1, 1, 1], [0, 0.055, 0]);
    addPart(telescopeGroup, assets.geometry.box, assets.materials.brassDark, [0.048, 0.024, 0.032], [0, 0.112, 0], [0, 0, 0], false);
    addPart(telescopeGroup, assets.geometry.scopeBody, brassMat, [1, 1, 1], [0, 0.128, 0.03], [Math.PI / 2 - 0.14, 0, 0]);
    addPart(telescopeGroup, assets.geometry.scopeCollar, assets.materials.brassDark, [0.82, 0.75, 0.82], [0, 0.121, -0.025], [Math.PI / 2 - 0.14, 0, 0], false);
    addPart(telescopeGroup, assets.geometry.scopeCollar, brassMat, [1, 1, 1], [0, 0.138, 0.11], [Math.PI / 2 - 0.14, 0, 0]);
    addPart(telescopeGroup, assets.geometry.lensCap, assets.materials.lens, [1, 1, 1], [0, 0.142, 0.134], [Math.PI / 2 - 0.14, 0, 0], false);

    group.add(telescopeGroup);
    addAmbient(telescopeGroup, (obj, base, t) => {
      obj.rotation.y = (base ? base.ry : 0) + Math.sin(t * 0.85) * 0.58;
    });

    return group;
  });
})(typeof globalThis !== "undefined" ? globalThis : window);

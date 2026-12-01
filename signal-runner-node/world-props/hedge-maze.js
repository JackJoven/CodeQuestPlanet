// 归属工单：13（阶段 5 花园树篱墙：hedge-maze）
(function (root) {
  "use strict";

  const assetCache = new WeakMap();

  function ensureAssets(THREE) {
    let cached = assetCache.get(THREE);
    if (cached) return cached;

    const StdMat = THREE.MeshStandardMaterial;
    const ToyMat = THREE.MeshPhysicalMaterial || StdMat;

    cached = {
      materials: {
        stoneCurb: new StdMat({ color: 0xe6d4b3, roughness: 0.72 }),
        stoneTrim: new StdMat({ color: 0xc9b288, roughness: 0.78 }),
        hedgeDark: new ToyMat({ color: 0x2d8f44, roughness: 0.62, clearcoat: 0.12 }),
        hedgeMid: new ToyMat({ color: 0x3eb352, roughness: 0.58, clearcoat: 0.15 }),
        hedgeLight: new ToyMat({ color: 0x62cc58, roughness: 0.54, clearcoat: 0.18 }),
        flowerYellow: new ToyMat({ color: 0xffe047, roughness: 0.36, clearcoat: 0.35 }),
        flowerPink: new ToyMat({ color: 0xff7aa8, roughness: 0.38, clearcoat: 0.32 }),
        flowerCenter: new StdMat({ color: 0xf48c25, roughness: 0.5 })
      },
      geometry: {
        box: new THREE.BoxGeometry(1, 1, 1),
        sphere: new THREE.SphereGeometry(0.5, 10, 8)
      }
    };
    assetCache.set(THREE, cached);
    return cached;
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
   * Build a dual-tier manicured emerald topiary hedge wall with low stone curb and tiny yellow/pink blossoms.
   */
  root.CodeQuestWorldProps.register("hedge-maze", function buildHedgeMaze(ctx, prop) {
    const { THREE } = ctx;
    const assets = ensureAssets(THREE);
    const mat = ctx?.materials || {};
    const addPart = typeof ctx?.part === "function"
      ? ctx.part
      : (g, geo, m, s, p, r, sh) => defaultPart(THREE, g, geo, m, s, p, r, sh);

    const group = new THREE.Group();
    group.userData = { kind: "hedge-maze" };

    // Low stepped stone garden curb framing the hedge tile
    addPart(group, assets.geometry.box, mat.stone || assets.materials.stoneCurb, [0.64, 0.048, 0.64], [0, 0.024, 0]);
    addPart(group, assets.geometry.box, assets.materials.stoneTrim, [0.58, 0.022, 0.58], [0, 0.056, 0]);

    // Lower manicured deep-emerald hedge tier + soft rounded corner lobes
    addPart(group, assets.geometry.box, assets.materials.hedgeDark, [0.55, 0.20, 0.55], [0, 0.16, 0]);
    [
      [-0.21, -0.21],
      [0.21, -0.21],
      [-0.21, 0.21],
      [0.21, 0.21]
    ].forEach(([cx, cz]) => {
      addPart(group, assets.geometry.sphere, assets.materials.hedgeMid, [0.168, 0.145, 0.168], [cx, 0.178, cz]);
    });

    // Upper sculpted topiary tier + rounded foliage crown tufts
    addPart(group, assets.geometry.box, assets.materials.hedgeMid, [0.44, 0.145, 0.44], [0, 0.33, 0]);
    addPart(group, assets.geometry.box, assets.materials.hedgeLight, [0.34, 0.052, 0.34], [0, 0.425, 0]);
    addPart(group, assets.geometry.sphere, assets.materials.hedgeLight, [0.22, 0.11, 0.22], [0, 0.455, 0]);
    addPart(group, assets.geometry.sphere, assets.materials.hedgeMid, [0.15, 0.095, 0.15], [-0.14, 0.415, 0.11]);
    addPart(group, assets.geometry.sphere, assets.materials.hedgeMid, [0.15, 0.095, 0.15], [0.14, 0.415, -0.11]);

    // Tiny yellow and pink garden blossoms dotted around the top & ledge tiers
    const seed = Math.abs(Math.round(Number(prop?.at?.x || 0) * 3 + Number(prop?.at?.y || 0) * 5)) % 2;
    const flowers = seed === 0
      ? [
          { pos: [-0.17, 0.265, 0.252], color: "yellow" },
          { pos: [0.14, 0.265, 0.256], color: "pink" },
          { pos: [0.252, 0.265, -0.10], color: "yellow" },
          { pos: [-0.252, 0.265, 0.09], color: "pink" },
          { pos: [-0.10, 0.472, -0.06], color: "yellow", center: true },
          { pos: [0.11, 0.472, 0.08], color: "pink", center: true }
        ]
      : [
          { pos: [-0.12, 0.265, 0.256], color: "pink" },
          { pos: [0.17, 0.265, 0.252], color: "yellow" },
          { pos: [-0.252, 0.265, -0.12], color: "yellow" },
          { pos: [0.252, 0.265, 0.11], color: "pink" },
          { pos: [0.09, 0.472, -0.09], color: "pink", center: true },
          { pos: [-0.11, 0.472, 0.08], color: "yellow", center: true }
        ];

    flowers.forEach(({ pos: [fx, fy, fz], color, center }) => {
      const petalMat = color === "pink" ? assets.materials.flowerPink : assets.materials.flowerYellow;
      addPart(group, assets.geometry.sphere, petalMat, [0.052, 0.042, 0.052], [fx, fy, fz], [0, 0, 0], false);
      if (center) {
        addPart(group, assets.geometry.sphere, assets.materials.flowerCenter, [0.024, 0.024, 0.024], [fx, fy + 0.018, fz], [0, 0, 0], false);
      }
    });

    return group;
  });
})(typeof globalThis !== "undefined" ? globalThis : window);

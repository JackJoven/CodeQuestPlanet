// 归属工单：06（v2.3 阶段 1 互动花田道具：farm-plot）
(function (root) {
  "use strict";

  let cached = null;
  let cachedThree = null;

  function ensureAssets(THREE) {
    if (cached && cachedThree === THREE) return cached;
    cachedThree = THREE;
    const StdMat = THREE.MeshStandardMaterial;

    cached = {
      materials: {
        soilBase: new StdMat({ color: 0x623b20, roughness: 0.92 }),
        soilRidge: new StdMat({ color: 0x804f2c, roughness: 0.88 }),
        woodBorder: new StdMat({ color: 0xb57941, roughness: 0.78 }),
        stemGreen: new StdMat({ color: 0x45b639, roughness: 0.56 }),
        leafGreen: new StdMat({ color: 0x6ce04b, roughness: 0.48 }),
        flowerYellow: new StdMat({ color: 0xffd43b, roughness: 0.4, emissive: 0x7a5400, emissiveIntensity: 0.14 }),
        flowerCenter: new StdMat({ color: 0xff8c24, roughness: 0.45 })
      },
      geometry: {
        box: new THREE.BoxGeometry(1, 1, 1),
        ridge: new THREE.CylinderGeometry(0.044, 0.048, 0.46, 10),
        stem: new THREE.CylinderGeometry(0.012, 0.015, 0.095, 8),
        leaf: new THREE.BoxGeometry(0.056, 0.018, 0.028),
        blossom: new THREE.SphereGeometry(0.032, 10, 8),
        center: new THREE.SphereGeometry(0.016, 8, 6)
      }
    };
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

  function addSoilBed(addPart, assets, mat, group) {
    const { geometry, materials } = assets;
    const borderMat = mat.wood || materials.woodBorder;

    addPart(group, geometry.box, materials.soilBase, [0.54, 0.028, 0.50], [0, 0.024, 0]);
    [-0.14, 0, 0.14].forEach((z) => {
      addPart(group, geometry.ridge, materials.soilRidge, [1, 1, 0.62], [0, 0.042, z], [0, 0, Math.PI / 2]);
    });

    // Low wooden garden border rails
    addPart(group, geometry.box, borderMat, [0.56, 0.036, 0.032], [0, 0.026, -0.255]);
    addPart(group, geometry.box, borderMat, [0.56, 0.036, 0.032], [0, 0.026, 0.255]);
    addPart(group, geometry.box, borderMat, [0.032, 0.036, 0.50], [-0.265, 0.026, 0]);
    addPart(group, geometry.box, borderMat, [0.032, 0.036, 0.50], [0.265, 0.026, 0]);
  }

  function addSproutsAndFlowers(addPart, assets, group) {
    const { geometry, materials } = assets;
    const rows = [-0.14, 0, 0.14];
    const cols = [-0.15, 0, 0.15];

    rows.forEach((z, rowIndex) => {
      cols.forEach((x, colIndex) => {
        const yaw = ((rowIndex + colIndex) % 2 === 0 ? 1 : -1) * 0.35;
        addPart(group, geometry.stem, materials.stemGreen, [1, 1, 1], [x, 0.095, z]);
        addPart(group, geometry.leaf, materials.leafGreen, [1, 1, 1], [x - 0.025, 0.118, z], [0, yaw, 0.38]);
        addPart(group, geometry.leaf, materials.leafGreen, [1, 1, 1], [x + 0.025, 0.122, z], [0, yaw, -0.38]);
        if ((rowIndex + colIndex) % 2 === 0) {
          addPart(group, geometry.blossom, materials.flowerYellow, [1.1, 0.72, 1.1], [x, 0.155, z]);
          addPart(group, geometry.center, materials.flowerCenter, [1, 0.9, 1], [x, 0.172, z], [0, 0, 0], false);
        }
      });
    });
  }

  /**
   * Build a 3D flower/seedling plot that stays plowed until seed collection & optional arrival complete.
   */
  root.CodeQuestWorldProps.register("farm-plot", function buildFarmPlot(ctx, prop, runtime) {
    const { THREE } = ctx;
    const assets = ensureAssets(THREE);
    const mat = ctx.materials || {};
    const addPart = typeof ctx.part === "function"
      ? ctx.part
      : (g, geo, m, s, p, r, sh) => defaultPart(THREE, g, geo, m, s, p, r, sh);

    const collectedCount = prop?.collectedCount
      ?? runtime?.liveState?.collectedKeys?.length
      ?? runtime?.simState?.collected?.size
      ?? 0;
    const unlockAt = Number(prop?.unlockAt || prop?.requiredCollected || 1);
    const goalPad = prop?.goalPad;
    const playerX = runtime?.liveState?.x ?? runtime?.simState?.x;
    const playerY = runtime?.liveState?.y ?? runtime?.simState?.y;
    const atGoalPad = Boolean(
      goalPad
      && Number.isFinite(Number(playerX))
      && Number.isFinite(Number(playerY))
      && Number(playerX) === Number(goalPad.x)
      && Number(playerY) === Number(goalPad.y)
    );
    const arrived = Boolean(runtime?.simState?.completed || atGoalPad);
    const requireArrival = Boolean(prop?.requireArrival);
    const bloomed = collectedCount >= unlockAt && (!requireArrival || arrived);

    const group = new THREE.Group();
    group.userData.kind = "farm-plot";
    group.userData.bloomed = bloomed;
    group.userData.unlockAt = unlockAt;
    group.userData.collectedCount = collectedCount;
    group.userData.arrived = arrived;

    addSoilBed(addPart, assets, mat, group);
    if (bloomed) {
      addSproutsAndFlowers(addPart, assets, group);
    }

    return group;
  });
})(typeof globalThis !== "undefined" ? globalThis : window);

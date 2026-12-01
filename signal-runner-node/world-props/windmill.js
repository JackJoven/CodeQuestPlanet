// 归属工单：01（v2.3 农场旋转风车道具：windmill）
(function (root) {
  "use strict";

  let cached = null;
  let cachedThree = null;

  function ensureAssets(THREE) {
    if (cached && cachedThree === THREE) return cached;
    cachedThree = THREE;
    cached = {
      materials: {
        stone: new THREE.MeshStandardMaterial({ color: 0xe8d5b0, roughness: 0.72 }),
        stoneDark: new THREE.MeshStandardMaterial({ color: 0xc4aa7e, roughness: 0.76 }),
        wallCream: new THREE.MeshStandardMaterial({ color: 0xfbe8c4, roughness: 0.62 }),
        roofOrange: new THREE.MeshStandardMaterial({ color: 0xe5843c, roughness: 0.5 }),
        wood: new THREE.MeshStandardMaterial({ color: 0xc98a4b, roughness: 0.74 }),
        woodDark: new THREE.MeshStandardMaterial({ color: 0x8f5a2f, roughness: 0.8 }),
        windowBlue: new THREE.MeshStandardMaterial({ color: 0x5aa7e6, roughness: 0.45 }),
        sailCream: new THREE.MeshStandardMaterial({ color: 0xfffaf0, roughness: 0.62 }),
        gold: new THREE.MeshStandardMaterial({ color: 0xffc93c, roughness: 0.35, metalness: 0.2 })
      },
      geometry: {
        box: new THREE.BoxGeometry(1, 1, 1),
        base: new THREE.CylinderGeometry(0.23, 0.26, 0.14, 16),
        tower: new THREE.CylinderGeometry(0.145, 0.215, 0.42, 16),
        roof: new THREE.ConeGeometry(0.195, 0.22, 16),
        hub: new THREE.CylinderGeometry(0.038, 0.038, 0.09, 12),
        finial: new THREE.SphereGeometry(0.032, 10, 8)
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

  function resolvePlots(prop, runtime) {
    return prop?.plots
      || runtime?.liveState?.town?.plots
      || runtime?.simState?.town?.plots
      || runtime?.mission?.town?.plots
      || [];
  }

  function areAllPlotsWorked(plots) {
    return Array.isArray(plots)
      && plots.length > 0
      && plots.every((plot) => plot?.state === "seeded" || plot?.state === "harvested");
  }

  function resolveCollectedCount(prop, runtime) {
    return prop?.collectedCount
      ?? runtime?.liveState?.collectedKeys?.length
      ?? runtime?.simState?.collected?.size
      ?? 0;
  }

  function isGoalSpinReady(prop, runtime) {
    if (Boolean(prop?.spinOnComplete && runtime?.simState?.completed)) {
      return true;
    }
    const goalPad = prop?.goalPad;
    if (!goalPad) return false;
    const playerX = runtime?.liveState?.x ?? runtime?.simState?.x;
    const playerY = runtime?.liveState?.y ?? runtime?.simState?.y;
    const atGoal = Number.isFinite(Number(playerX))
      && Number.isFinite(Number(playerY))
      && Number(playerX) === Number(goalPad.x)
      && Number(playerY) === Number(goalPad.y);
    if (!atGoal) return false;
    return resolveCollectedCount(prop, runtime) >= Number(prop?.requiredCollected || 1);
  }

  /**
   * Build a 3D toy-town windmill whose sails accelerate on worked plots or goal arrival.
   */
  root.CodeQuestWorldProps.register("windmill", function buildWindmill(ctx, prop, runtime) {
    const { THREE } = ctx;
    const assets = ensureAssets(THREE);
    const mat = ctx.materials || {};
    const addPart = typeof ctx.part === "function"
      ? ctx.part
      : (g, geo, m, s, p, r, sh) => defaultPart(THREE, g, geo, m, s, p, r, sh);
    const addAmbient = typeof ctx.addAmbient === "function" ? ctx.addAmbient : () => {};

    const stoneMat = mat.stone || assets.materials.stone;
    const stoneDarkMat = mat.stoneDark || assets.materials.stoneDark;
    const wallMat = mat.wallCream || assets.materials.wallCream;
    const roofMat = mat.roofOrange || assets.materials.roofOrange;
    const woodMat = mat.wood || assets.materials.wood;
    const woodDarkMat = mat.woodDark || assets.materials.woodDark;
    const windowMat = mat.roofBlue || assets.materials.windowBlue;
    const goldMat = mat.gold || assets.materials.gold;

    const plots = resolvePlots(prop, runtime);
    const fastSpin = areAllPlotsWorked(plots) || isGoalSpinReady(prop, runtime);
    const spinSpeed = fastSpin ? 3.8 : 1.05;

    const group = new THREE.Group();
    group.userData.kind = "windmill";
    group.userData.fastSpin = fastSpin;

    // Stone base and cream tapered tower
    addPart(group, assets.geometry.base, stoneMat, [1, 1, 1], [0, 0.07, 0]);
    addPart(group, assets.geometry.tower, wallMat, [1, 1, 1], [0, 0.35, 0]);
    addPart(group, assets.geometry.roof, roofMat, [1, 1, 1], [0, 0.67, 0]);
    addPart(group, assets.geometry.finial, goldMat, [1, 1, 1], [0, 0.785, 0], [0, 0, 0], false);

    // Door + upper window on front (+Z) face
    addPart(group, assets.geometry.box, stoneDarkMat, [0.12, 0.026, 0.06], [0, 0.013, 0.245]);
    addPart(group, assets.geometry.box, woodDarkMat, [0.09, 0.145, 0.025], [0, 0.085, 0.215]);
    addPart(group, assets.geometry.box, goldMat, [0.016, 0.016, 0.016], [0.025, 0.085, 0.232], [0, 0, 0], false);
    addPart(group, assets.geometry.box, windowMat, [0.07, 0.07, 0.025], [0, 0.26, 0.185], [0, 0, 0], false);
    addPart(group, assets.geometry.box, woodMat, [0.09, 0.02, 0.032], [0, 0.22, 0.19]);

    // Rotating 4-blade timber & canvas sails
    const rotorGroup = new THREE.Group();
    rotorGroup.userData.role = "windmill-rotor";
    rotorGroup.userData.spinSpeed = spinSpeed;
    rotorGroup.position.set(0, 0.47, 0.195);

    addPart(rotorGroup, assets.geometry.hub, woodDarkMat, [1, 1, 1], [0, 0, 0.01], [Math.PI / 2, 0, 0]);
    addPart(rotorGroup, assets.geometry.finial, goldMat, [0.85, 0.85, 0.85], [0, 0, 0.055], [0, 0, 0], false);

    for (let i = 0; i < 4; i += 1) {
      const blade = new THREE.Group();
      blade.rotation.z = (i * Math.PI) / 2;
      addPart(blade, assets.geometry.box, woodDarkMat, [0.022, 0.29, 0.018], [0, 0.145, 0.02]);
      addPart(blade, assets.geometry.box, assets.materials.sailCream, [0.085, 0.20, 0.01], [0.048, 0.175, 0.026]);
      addPart(blade, assets.geometry.box, woodMat, [0.085, 0.014, 0.014], [0.048, 0.11, 0.028], [0, 0, 0], false);
      addPart(blade, assets.geometry.box, woodMat, [0.085, 0.014, 0.014], [0.048, 0.24, 0.028], [0, 0, 0], false);
      rotorGroup.add(blade);
    }

    group.add(rotorGroup);
    addAmbient(rotorGroup, (obj, _base, t) => {
      obj.rotation.z = -t * spinSpeed;
    });

    return group;
  });
})(typeof globalThis !== "undefined" ? globalThis : window);

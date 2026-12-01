// 归属工单：03（农田 3D 道具 crop-plot，清晰区分六种状态）
(function (root) {
  "use strict";

  let cachedAssets = null;

  function ensureAssets(THREE) {
    if (cachedAssets && cachedAssets.THREE === THREE) {
      return cachedAssets;
    }

    const materials = {
      soilBase: new THREE.MeshStandardMaterial({ color: 0x5b371e, roughness: 0.92, metalness: 0 }),
      soilRidge: new THREE.MeshStandardMaterial({ color: 0x784a2a, roughness: 0.88, metalness: 0 }),
      sprout: new THREE.MeshStandardMaterial({ color: 0x7ae84f, roughness: 0.45, metalness: 0 }),
      unripeStalk: new THREE.MeshStandardMaterial({ color: 0x43b038, roughness: 0.56, metalness: 0 }),
      unripeLeaf: new THREE.MeshStandardMaterial({ color: 0x6cd44a, roughness: 0.54, metalness: 0 }),
      ripeStalk: new THREE.MeshStandardMaterial({ color: 0xebb12c, roughness: 0.45, metalness: 0 }),
      ripeEar: new THREE.MeshStandardMaterial({
        color: 0xffd24a,
        roughness: 0.36,
        metalness: 0.05,
        emissive: 0x7a4f00,
        emissiveIntensity: 0.16
      }),
      stubble: new THREE.MeshStandardMaterial({ color: 0xd9b86c, roughness: 0.78, metalness: 0 }),
      bundle: new THREE.MeshStandardMaterial({ color: 0xf4bc38, roughness: 0.46, metalness: 0 }),
      bundleTie: new THREE.MeshStandardMaterial({ color: 0x9c4d21, roughness: 0.76, metalness: 0 }),
      wasted: new THREE.MeshStandardMaterial({ color: 0xa6967c, roughness: 0.94, metalness: 0 }),
      wastedDark: new THREE.MeshStandardMaterial({ color: 0x7a6b56, roughness: 0.95, metalness: 0 })
    };

    const geometries = {
      soilBed: new THREE.BoxGeometry(0.56, 0.028, 0.52),
      soilRidge: new THREE.CylinderGeometry(0.05, 0.05, 0.48, 10),
      sproutBud: new THREE.SphereGeometry(0.028, 10, 8),
      unripeStalk: new THREE.CylinderGeometry(0.014, 0.018, 0.16, 8),
      unripeBlade: new THREE.BoxGeometry(0.02, 0.14, 0.032),
      ripeStalk: new THREE.CylinderGeometry(0.018, 0.025, 0.37, 8),
      ripeEar: new THREE.SphereGeometry(0.045, 10, 8),
      stubble: new THREE.CylinderGeometry(0.018, 0.022, 0.08, 8),
      bundleBody: new THREE.CylinderGeometry(0.058, 0.058, 0.25, 12),
      bundleFlare: new THREE.ConeGeometry(0.078, 0.11, 12),
      bundleTie: new THREE.CylinderGeometry(0.066, 0.066, 0.038, 12),
      wastedStrip: new THREE.BoxGeometry(0.034, 0.016, 0.34)
    };

    cachedAssets = { THREE, materials, geometries };
    return cachedAssets;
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

  function resolveVisualState(plot) {
    const rawState = typeof plot?.state === "string" ? plot.state : "empty";
    if (rawState === "empty") return "empty";
    if (rawState === "harvested") return "harvested";
    if (rawState === "wasted") return "wasted";
    if (plot?.ripe === true) return "ripe";
    if (rawState === "seeded") return "seeded";
    return "unripe";
  }

  function addSoilBed(addPart, assets, group, flattened = false) {
    const { geometries, materials } = assets;
    addPart(group, geometries.soilBed, materials.soilBase, [1, flattened ? 0.8 : 1, 1], [0, 0.036, 0]);
    const ridgeScale = [flattened ? 0.44 : 0.62, 1, 1.12];
    const ridgeY = flattened ? 0.045 : 0.05;
    [-0.15, 0, 0.15].forEach((z) => {
      addPart(group, geometries.soilRidge, materials.soilRidge, ridgeScale, [0, ridgeY, z], [0, 0, Math.PI / 2]);
    });
  }

  function addSeededSprouts(addPart, assets, group) {
    const { geometries, materials } = assets;
    [-0.15, 0, 0.15].forEach((z) => {
      [-0.15, 0, 0.15].forEach((x) => {
        addPart(group, geometries.sproutBud, materials.sprout, [1.2, 0.9, 1.2], [x, 0.088, z]);
      });
    });
  }

  function addUnripeSeedlings(addPart, assets, group) {
    const { geometries, materials } = assets;
    const spots = [
      [-0.14, -0.15, 0.1],
      [0.14, -0.15, -0.35],
      [-0.14, 0.15, 0.45],
      [0.14, 0.15, -0.15]
    ];
    spots.forEach(([x, z, yaw]) => {
      addPart(group, geometries.unripeStalk, materials.unripeStalk, [1, 1, 1], [x, 0.145, z]);
      addPart(group, geometries.unripeBlade, materials.unripeLeaf, [1, 1, 1], [x - 0.022, 0.145, z], [0, yaw, 0.24]);
      addPart(group, geometries.unripeBlade, materials.unripeLeaf, [1, 0.92, 1], [x + 0.022, 0.14, z + 0.01], [0.08, yaw + 0.5, -0.24]);
    });
  }

  function addRipeWheat(addPart, assets, group) {
    const { geometries, materials } = assets;
    const clumps = [
      [-0.16, -0.15, -0.08, -0.1],
      [0.0, -0.16, 0.04, -0.12],
      [0.16, -0.15, 0.08, -0.08],
      [-0.17, 0.0, -0.1, 0.02],
      [0.17, 0.0, 0.1, -0.02],
      [-0.16, 0.15, -0.08, 0.1],
      [0.0, 0.16, -0.04, 0.12],
      [0.16, 0.15, 0.08, 0.08]
    ];
    clumps.forEach(([x, z, leanX, leanZ], index) => {
      const heightScale = index % 2 === 0 ? 1.04 : 0.96;
      addPart(
        group,
        geometries.ripeStalk,
        materials.ripeStalk,
        [1, heightScale, 1],
        [x, 0.245, z],
        [leanZ, 0, -leanX]
      );
      addPart(
        group,
        geometries.ripeEar,
        materials.ripeEar,
        [0.95, 2.2, 0.95],
        [x + leanX * 0.28, 0.435 + (heightScale - 1) * 0.18, z + leanZ * 0.28],
        [0.65 + leanZ, (index * 0.6) % Math.PI, -0.55 - leanX]
      );
    });
  }

  function addHarvestedWheat(THREE, addPart, assets, group) {
    const { geometries, materials } = assets;
    const stubbles = [
      [-0.16, -0.15, 0.15],
      [0.0, -0.15, -0.12],
      [0.16, -0.15, 0.18],
      [-0.16, 0.0, -0.16],
      [-0.16, 0.15, 0.12],
      [-0.02, 0.0, 0.1]
    ];
    stubbles.forEach(([x, z, tilt], index) => {
      addPart(
        group,
        geometries.stubble,
        materials.stubble,
        [1, 1, 1],
        [x, 0.095, z],
        [tilt, index * 0.7, -tilt * 0.8]
      );
    });

    const bundleGroup = new THREE.Group();
    bundleGroup.position.set(0.09, 0.132, 0.11);
    bundleGroup.rotation.y = 0.35;
    addPart(bundleGroup, geometries.bundleBody, materials.bundle, [1, 1, 1], [0, 0, 0], [0, 0, Math.PI / 2]);
    addPart(bundleGroup, geometries.bundleFlare, materials.bundle, [1, 1, 1], [0.08, 0, 0], [0, 0, Math.PI / 2]);
    addPart(bundleGroup, geometries.bundleFlare, materials.bundle, [1, 1, 1], [-0.08, 0, 0], [0, 0, -Math.PI / 2]);
    addPart(bundleGroup, geometries.bundleTie, materials.bundleTie, [1, 1, 1], [0, 0, 0], [0, 0, Math.PI / 2]);
    group.add(bundleGroup);
  }

  function addWastedGrass(addPart, assets, group) {
    const { geometries, materials } = assets;
    const strips = [
      [-0.09, 0.072, -0.06, 0.08, 0.45, 0.1],
      [0.07, 0.078, -0.04, -0.08, -0.7, -0.1],
      [-0.02, 0.084, 0.05, 0.11, 1.25, 0.08],
      [0.11, 0.076, 0.07, -0.1, -1.35, 0.12],
      [-0.11, 0.088, 0.09, 0.09, 0.85, -0.11],
      [0.02, 0.092, -0.1, -0.11, -0.25, 0.09],
      [-0.01, 0.098, 0.0, 0.12, 1.72, -0.08],
      [0.05, 0.086, 0.02, -0.07, 2.2, 0.09]
    ];
    strips.forEach(([x, y, z, rx, ry, rz], index) => {
      addPart(
        group,
        geometries.wastedStrip,
        index % 2 === 0 ? materials.wasted : materials.wastedDark,
        [1, 1, 1],
        [x, y, z],
        [rx, ry, rz]
      );
    });
  }

  root.CodeQuestWorldProps.register("crop-plot", function buildCropPlot(ctx, prop) {
    const { THREE } = ctx;
    const assets = ensureAssets(THREE);
    const addPart = typeof ctx.part === "function"
      ? ctx.part
      : (group, geo, material, scale, position, rotation, shadow) =>
        defaultPart(THREE, group, geo, material, scale, position, rotation, shadow);

    const plot = prop?.plot || prop || {};
    const visualState = resolveVisualState(plot);
    const group = new THREE.Group();
    group.userData.plotState = visualState;
    if (plot.id !== undefined) group.userData.plotId = plot.id;

    addSoilBed(addPart, assets, group, visualState === "wasted");

    if (visualState === "seeded") {
      addSeededSprouts(addPart, assets, group);
    } else if (visualState === "unripe") {
      addUnripeSeedlings(addPart, assets, group);
    } else if (visualState === "ripe") {
      addRipeWheat(addPart, assets, group);
    } else if (visualState === "harvested") {
      addHarvestedWheat(THREE, addPart, assets, group);
    } else if (visualState === "wasted") {
      addWastedGrass(addPart, assets, group);
    }

    return group;
  });
})(typeof globalThis !== "undefined" ? globalThis : window);

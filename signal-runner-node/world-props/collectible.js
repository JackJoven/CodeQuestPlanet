// 归属工单：06（v2.3 阶段 1 小镇物资收集物 3D 道具：collectible）
(function (root) {
  "use strict";

  let cached = null;
  let cachedThree = null;

  const SUPPORTED_KINDS = new Set(["wood", "seed", "bread", "letter"]);

  function ensureAssets(THREE) {
    if (cached && cachedThree === THREE) return cached;
    cachedThree = THREE;
    const ToyMat = THREE.MeshPhysicalMaterial || THREE.MeshStandardMaterial;
    const StdMat = THREE.MeshStandardMaterial;
    const hasTorus = typeof THREE.TorusGeometry === "function";
    const hasCone = typeof THREE.ConeGeometry === "function";

    cached = {
      materials: {
        gold: new ToyMat({ color: 0xffc93c, roughness: 0.3, clearcoat: 0.75, metalness: 0.18 }),
        goldHalo: new StdMat({ color: 0xffe680, roughness: 0.35, emissive: 0xa66e00, emissiveIntensity: 0.25 }),
        collectedRing: new StdMat({ color: 0x8fd6ff, roughness: 0.35, emissive: 0x1a8fd0, emissiveIntensity: 0.22 }),
        woodBlock: new ToyMat({
          color: 0xffc436,
          roughness: 0.28,
          clearcoat: 0.85,
          clearcoatRoughness: 0.2,
          emissive: 0x996000,
          emissiveIntensity: 0.22
        }),
        woodPlank: new StdMat({ color: 0xe39b3b, roughness: 0.56 }),
        woodStrap: new StdMat({ color: 0x9c5721, roughness: 0.72 }),
        burlap: new StdMat({ color: 0xdab272, roughness: 0.86 }),
        burlapDark: new StdMat({ color: 0xb98a4a, roughness: 0.88 }),
        rope: new StdMat({ color: 0x9a4f22, roughness: 0.78 }),
        sproutGreen: new ToyMat({ color: 0x4cc43b, roughness: 0.45, clearcoat: 0.2 }),
        leafLight: new ToyMat({ color: 0x84eb54, roughness: 0.42, clearcoat: 0.22 }),
        basketWood: new StdMat({ color: 0xc48244, roughness: 0.74 }),
        basketDark: new StdMat({ color: 0x8f5324, roughness: 0.8 }),
        clothCream: new StdMat({ color: 0xfff5de, roughness: 0.82 }),
        breadGold: new ToyMat({ color: 0xf4b338, roughness: 0.46, clearcoat: 0.25 }),
        breadScore: new StdMat({ color: 0xffe296, roughness: 0.55 }),
        paperCream: new StdMat({ color: 0xfff9ec, roughness: 0.65 }),
        paperFold: new StdMat({ color: 0xe5d3b0, roughness: 0.7 }),
        waxRed: new ToyMat({ color: 0xe82e42, roughness: 0.28, clearcoat: 0.8, emissive: 0x700a18, emissiveIntensity: 0.22 }),
        waxLight: new StdMat({ color: 0xff6b7a, roughness: 0.35 })
      },
      geometry: {
        box: new THREE.BoxGeometry(1, 1, 1),
        sphere: new THREE.SphereGeometry(0.5, 14, 10),
        cylinder: new THREE.CylinderGeometry(0.5, 0.5, 1, 16),
        cone: hasCone ? new THREE.ConeGeometry(0.5, 1, 14) : new THREE.CylinderGeometry(0.05, 0.5, 1, 14),
        collectedBase: new THREE.CylinderGeometry(0.205, 0.205, 0.024, 24),
        goldBase: new THREE.CylinderGeometry(0.195, 0.225, 0.044, 24),
        ring: hasTorus ? new THREE.TorusGeometry(0.20, 0.015, 8, 28) : new THREE.CylinderGeometry(0.21, 0.21, 0.016, 20),
        handleArc: hasTorus
          ? new THREE.TorusGeometry(0.15, 0.014, 8, 20, Math.PI)
          : new THREE.BoxGeometry(0.30, 0.026, 0.026)
      },
      hasTorus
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

  function addWoodCollectible(addPart, assets, itemGroup) {
    const { geometry, materials } = assets;
    addPart(itemGroup, geometry.box, materials.woodBlock, [0.22, 0.11, 0.22], [0, -0.055, 0]);
    addPart(itemGroup, geometry.box, materials.woodStrap, [0.232, 0.022, 0.232], [0, -0.055, 0], [0, 0, 0], false);
    addPart(itemGroup, geometry.box, materials.woodPlank, [0.24, 0.068, 0.088], [0, 0.028, -0.052]);
    addPart(itemGroup, geometry.box, materials.woodPlank, [0.24, 0.068, 0.088], [0, 0.028, 0.052]);
    addPart(itemGroup, geometry.box, materials.woodBlock, [0.092, 0.072, 0.24], [0, 0.094, 0]);
  }

  function addSeedCollectible(addPart, assets, itemGroup) {
    const { geometry, materials } = assets;
    addPart(itemGroup, geometry.sphere, materials.burlap, [0.24, 0.24, 0.22], [0, -0.02, 0]);
    addPart(itemGroup, geometry.cylinder, materials.burlapDark, [0.18, 0.045, 0.18], [0, -0.105, 0]);
    addPart(itemGroup, geometry.cylinder, materials.rope, [0.088, 0.032, 0.088], [0, 0.076, 0]);
    addPart(itemGroup, geometry.cone, materials.burlap, [0.145, 0.06, 0.145], [0, 0.104, 0], [Math.PI, 0, 0]);
    addPart(itemGroup, geometry.cylinder, materials.sproutGreen, [0.02, 0.095, 0.02], [0, 0.148, 0]);
    addPart(itemGroup, geometry.sphere, materials.leafLight, [0.095, 0.028, 0.052], [-0.048, 0.182, 0], [0, 0, 0.44]);
    addPart(itemGroup, geometry.sphere, materials.sproutGreen, [0.095, 0.028, 0.052], [0.048, 0.186, 0], [0, 0, -0.42]);
  }

  function addBreadCollectible(addPart, assets, itemGroup) {
    const { geometry, materials, hasTorus } = assets;
    addPart(itemGroup, geometry.cylinder, materials.basketWood, [0.29, 0.11, 0.26], [0, -0.055, 0]);
    addPart(itemGroup, geometry.cylinder, materials.clothCream, [0.24, 0.02, 0.21], [0, 0.004, 0], [0, 0, 0], false);
    if (hasTorus) {
      addPart(itemGroup, geometry.ring, materials.basketDark, [0.74, 0.68, 0.85], [0, 0.005, 0], [Math.PI / 2, 0, 0]);
      addPart(itemGroup, geometry.handleArc, materials.basketDark, [1, 1, 1], [0, 0.01, 0]);
    } else {
      addPart(itemGroup, geometry.handleArc, materials.basketDark, [1, 1, 1], [0, 0.15, 0]);
    }
    addPart(itemGroup, geometry.sphere, materials.breadGold, [0.135, 0.085, 0.095], [-0.056, 0.036, 0.014], [0.12, 0.32, 0.24]);
    addPart(itemGroup, geometry.box, materials.breadScore, [0.056, 0.014, 0.016], [-0.06, 0.072, 0.018], [0.12, 0.32, 0.24], false);
    addPart(itemGroup, geometry.sphere, materials.breadGold, [0.135, 0.085, 0.095], [0.056, 0.042, -0.014], [-0.1, -0.28, -0.22]);
    addPart(itemGroup, geometry.box, materials.breadScore, [0.056, 0.014, 0.016], [0.06, 0.078, -0.012], [-0.1, -0.28, -0.22], false);
  }

  function addLetterCollectible(addPart, assets, itemGroup) {
    const { geometry, materials } = assets;
    addPart(itemGroup, geometry.box, materials.paperCream, [0.28, 0.19, 0.034], [0, 0.01, 0], [0.16, 0, -0.04]);
    addPart(itemGroup, geometry.box, materials.paperFold, [0.145, 0.014, 0.012], [-0.056, 0.052, 0.02], [0.16, 0, -0.52], false);
    addPart(itemGroup, geometry.box, materials.paperFold, [0.145, 0.014, 0.012], [0.056, 0.052, 0.02], [0.16, 0, 0.52], false);
    addPart(itemGroup, geometry.cylinder, materials.waxRed, [0.082, 0.022, 0.082], [0, 0.022, 0.022], [Math.PI / 2 + 0.16, 0, 0]);
    addPart(itemGroup, geometry.cylinder, materials.waxLight, [0.048, 0.025, 0.048], [0, 0.022, 0.024], [Math.PI / 2 + 0.16, 0, 0], false);
  }

  /**
   * Build a 3D toy-town collectible (wood, seed, bread, or letter) or its collected ground pad.
   */
  root.CodeQuestWorldProps.register("collectible", function buildCollectible(ctx, prop) {
    const { THREE } = ctx;
    const assets = ensureAssets(THREE);
    const mat = ctx.materials || {};
    const addPart = typeof ctx.part === "function"
      ? ctx.part
      : (g, geo, m, s, p, r, sh) => defaultPart(THREE, g, geo, m, s, p, r, sh);
    const addAmbient = typeof ctx.addAmbient === "function" ? ctx.addAmbient : () => {};

    const rawKind = prop?.collectibleKind;
    const collectibleKind = SUPPORTED_KINDS.has(rawKind) ? rawKind : "wood";
    const collected = Boolean(prop?.collected);
    const goldMat = mat.gold || assets.materials.gold;

    const group = new THREE.Group();
    group.userData.kind = "collectible";
    group.userData.collectibleKind = collectibleKind;
    group.userData.collected = collected;

    if (collected) {
      addPart(group, assets.geometry.collectedBase, goldMat, [1, 1, 1], [0, 0.045, 0], [0, 0, 0], false);
      const ringRot = assets.hasTorus ? [Math.PI / 2, 0, 0] : [0, 0, 0];
      addPart(group, assets.geometry.ring, assets.materials.collectedRing, [0.82, 0.82, 0.82], [0, 0.062, 0], ringRot, false);
      return group;
    }

    addPart(group, assets.geometry.goldBase, goldMat, [1, 1, 1], [0, 0.055, 0], [0, 0, 0], true);
    const haloRot = assets.hasTorus ? [Math.PI / 2, 0, 0] : [0, 0, 0];
    addPart(group, assets.geometry.ring, assets.materials.goldHalo, [1.06, 1.06, 1.06], [0, 0.075, 0], haloRot, false);

    const itemGroup = new THREE.Group();
    itemGroup.userData.role = "collectible-item";
    itemGroup.userData.collectibleKind = collectibleKind;
    itemGroup.position.set(0, 0.30, 0);

    if (collectibleKind === "wood") {
      addWoodCollectible(addPart, assets, itemGroup);
    } else if (collectibleKind === "seed") {
      addSeedCollectible(addPart, assets, itemGroup);
    } else if (collectibleKind === "bread") {
      addBreadCollectible(addPart, assets, itemGroup);
    } else {
      addLetterCollectible(addPart, assets, itemGroup);
    }

    group.add(itemGroup);
    const phase = Number(prop?.at?.x || 0) * 3.1 + Number(prop?.at?.y || 0) * 1.7;
    addAmbient(itemGroup, (obj, base, t) => {
      obj.position.y = base.y + Math.sin(t * 2.1 + phase) * 0.042;
      obj.rotation.y = base.ry + t * 0.95;
    });

    return group;
  });
})(typeof globalThis !== "undefined" ? globalThis : window);

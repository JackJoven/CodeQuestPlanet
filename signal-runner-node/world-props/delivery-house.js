// 归属工单：06（v2.3 阶段 1 配送小屋道具：delivery-house，支持渐进搭建与整体竣工）
(function (root) {
  "use strict";

  let cached = null;
  let cachedThree = null;

  function makeRoofShape(THREE) {
    const shape = new THREE.Shape();
    shape.moveTo(-0.5, 0);
    shape.lineTo(0.5, 0);
    shape.lineTo(0, 0.58);
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 1,
      bevelEnabled: true,
      bevelSize: 0.03,
      bevelThickness: 0.03,
      bevelSegments: 2
    });
    geo.translate(0, 0, -0.5);
    geo.rotateY(Math.PI / 2);
    geo.computeVertexNormals();
    return geo;
  }

  function ensureAssets(THREE) {
    if (cached && cachedThree === THREE) return cached;
    cachedThree = THREE;
    const StdMat = THREE.MeshStandardMaterial;
    const ToyMat = THREE.MeshPhysicalMaterial || StdMat;
    const roofGeo = typeof THREE.Shape === "function" && typeof THREE.ExtrudeGeometry === "function"
      ? makeRoofShape(THREE)
      : new THREE.BoxGeometry(1, 1, 1);

    cached = {
      materials: {
        foundation: new StdMat({ color: 0xe6d3ad, roughness: 0.72 }),
        stone: new StdMat({ color: 0xe8d5b0, roughness: 0.7 }),
        stoneDark: new StdMat({ color: 0xc2aa7c, roughness: 0.76 }),
        wallCream: new StdMat({ color: 0xfbe8c4, roughness: 0.62 }),
        roofOrange: new StdMat({ color: 0xe5843c, roughness: 0.5 }),
        roofBlue: new StdMat({ color: 0x5aa7e6, roughness: 0.48 }),
        wood: new StdMat({ color: 0xc98a4b, roughness: 0.74 }),
        woodDark: new StdMat({ color: 0x7c4a24, roughness: 0.8 }),
        windowBlue: new StdMat({ color: 0x5aa7e6, roughness: 0.45 }),
        gold: new ToyMat({ color: 0xffc93c, roughness: 0.3, clearcoat: 0.7, metalness: 0.2 }),
        goldBadge: new StdMat({
          color: 0xffe46b,
          roughness: 0.24,
          emissive: 0xffb703,
          emissiveIntensity: 0.72
        }),
        leafGreen: new StdMat({ color: 0x4fb43c, roughness: 0.6 }),
        flowerPink: new StdMat({ color: 0xff7aa8, roughness: 0.48 }),
        smoke: new StdMat({
          color: 0xffffff,
          roughness: 0.92,
          transparent: true,
          opacity: 0.88
        })
      },
      geometry: {
        box: new THREE.BoxGeometry(1, 1, 1),
        cylinder: new THREE.CylinderGeometry(0.5, 0.5, 1, 14),
        sphere: new THREE.SphereGeometry(0.5, 12, 10),
        roof: roofGeo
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

  function addStakesFoundation(addPart, assets, mat, group) {
    addPart(group, assets.geometry.box, assets.materials.foundation, [0.48, 0.036, 0.44], [0, 0.018, 0]);
    addPart(group, assets.geometry.box, mat.stone || assets.materials.stone, [0.38, 0.012, 0.34], [0, 0.04, 0], [0, 0, 0], false);
    const woodMat = mat.wood || assets.materials.wood;
    const woodDarkMat = mat.woodDark || assets.materials.woodDark;
    [
      [-0.19, -0.17],
      [0.19, -0.17],
      [-0.19, 0.17],
      [0.19, 0.17]
    ].forEach(([sx, sz]) => {
      addPart(group, assets.geometry.cylinder, woodDarkMat, [0.044, 0.17, 0.044], [sx, 0.085, sz]);
      addPart(group, assets.geometry.box, woodMat, [0.058, 0.026, 0.058], [sx, 0.176, sz]);
    });
  }

  function addWallBody(addPart, assets, mat, group, hasRoof) {
    const stoneDarkMat = mat.stoneDark || assets.materials.stoneDark;
    const wallMat = mat.wallCream || assets.materials.wallCream;
    const woodMat = mat.wood || assets.materials.wood;

    addPart(group, assets.geometry.box, stoneDarkMat, [0.42, 0.036, 0.38], [0, 0.018, 0]);
    addPart(group, assets.geometry.box, wallMat, [0.34, 0.25, 0.30], [0, 0.16, 0]);

    if (!hasRoof) {
      addPart(group, assets.geometry.box, woodMat, [0.36, 0.026, 0.045], [0, 0.295, 0.125]);
      addPart(group, assets.geometry.box, woodMat, [0.36, 0.026, 0.045], [0, 0.295, -0.125]);
      addPart(group, assets.geometry.box, woodMat, [0.045, 0.026, 0.30], [-0.155, 0.295, 0]);
      addPart(group, assets.geometry.box, woodMat, [0.045, 0.026, 0.30], [0.155, 0.295, 0]);
    }
  }

  function addRoofAndChimney(addPart, ctx, assets, mat, group, roofColor) {
    const roofGeo = ctx.geometry?.roof || assets.geometry.roof;
    const roofMat = roofColor === "blue"
      ? (mat.roofBlue || assets.materials.roofBlue)
      : (mat.roofOrange || assets.materials.roofOrange);
    const stoneMat = mat.stone || assets.materials.stone;
    const stoneDarkMat = mat.stoneDark || assets.materials.stoneDark;

    addPart(group, roofGeo, roofMat, [0.43, 0.32, 0.41], [0, 0.282, 0]);
    addPart(group, assets.geometry.box, stoneDarkMat, [0.068, 0.145, 0.068], [-0.10, 0.425, -0.06]);
    addPart(group, assets.geometry.box, stoneMat, [0.084, 0.024, 0.084], [-0.10, 0.505, -0.06]);
  }

  function addCompleteDetails(addPart, addAmbient, assets, mat, group) {
    const stoneMat = mat.stone || assets.materials.stone;
    const woodMat = mat.wood || assets.materials.wood;
    const woodDarkMat = mat.woodDark || assets.materials.woodDark;
    const windowMat = mat.roofBlue || assets.materials.windowBlue;
    const goldMat = mat.gold || assets.materials.gold;

    // Door & glowing gold plaque above entrance
    addPart(group, assets.geometry.box, stoneMat, [0.115, 0.024, 0.06], [0.065, 0.024, 0.185]);
    addPart(group, assets.geometry.box, woodDarkMat, [0.088, 0.145, 0.024], [0.065, 0.108, 0.156]);
    addPart(group, assets.geometry.box, goldMat, [0.018, 0.018, 0.018], [0.092, 0.105, 0.172], [0, 0, 0], false);
    addPart(group, assets.geometry.box, woodMat, [0.092, 0.056, 0.02], [0.065, 0.222, 0.162]);
    addPart(group, assets.geometry.box, assets.materials.goldBadge, [0.066, 0.036, 0.018], [0.065, 0.222, 0.174], [0, 0, 0], false);

    // Blue window & flower box on front left
    addPart(group, assets.geometry.box, windowMat, [0.075, 0.075, 0.022], [-0.085, 0.18, 0.156], [0, 0, 0], false);
    addPart(group, assets.geometry.box, woodDarkMat, [0.11, 0.032, 0.038], [-0.085, 0.132, 0.172]);
    addPart(group, assets.geometry.sphere, assets.materials.leafGreen, [0.048, 0.034, 0.038], [-0.115, 0.156, 0.176], [0, 0, 0], false);
    addPart(group, assets.geometry.sphere, assets.materials.leafGreen, [0.048, 0.034, 0.038], [-0.055, 0.156, 0.176], [0, 0, 0], false);
    addPart(group, assets.geometry.sphere, assets.materials.flowerPink, [0.032, 0.032, 0.032], [-0.085, 0.166, 0.18], [0, 0, 0], false);
    addPart(group, assets.geometry.sphere, assets.materials.flowerPink, [0.028, 0.028, 0.028], [-0.112, 0.168, 0.18], [0, 0, 0], false);

    // Rising white chimney smoke via addAmbient
    const puffs = [
      { radius: 0.052, phase: 0.0 },
      { radius: 0.064, phase: 0.34 },
      { radius: 0.046, phase: 0.68 }
    ];
    const baseY = 0.54;
    puffs.forEach((cfg, index) => {
      const puff = addPart(
        group,
        assets.geometry.sphere,
        assets.materials.smoke,
        [cfg.radius, cfg.radius * 0.85, cfg.radius],
        [-0.10 + (index - 1) * 0.012, baseY + index * 0.05, -0.06],
        [0, 0, 0],
        false
      );
      addAmbient(puff, (obj, base, t) => {
        const cycle = (t * 0.48 + cfg.phase) % 1;
        obj.position.y = baseY + cycle * 0.14;
        obj.position.x = base.x + Math.sin(t * 2.2 + index) * 0.014;
        const scalePulse = cfg.radius * (0.75 + Math.sin(cycle * Math.PI) * 0.42);
        obj.scale.set(scalePulse, scalePulse * 0.85, scalePulse);
      });
    });
  }

  /**
   * Build the 3D delivery cottage prop (progressive stages for v2.3 or instant complete for v2.2).
   */
  root.CodeQuestWorldProps.register("delivery-house", function buildDeliveryHouse(ctx, prop, runtime) {
    const { THREE } = ctx;
    const assets = ensureAssets(THREE);
    const mat = ctx.materials || {};
    const addPart = typeof ctx.part === "function"
      ? ctx.part
      : (g, geo, m, s, p, r, sh) => defaultPart(THREE, g, geo, m, s, p, r, sh);
    const addAmbient = typeof ctx.addAmbient === "function" ? ctx.addAmbient : () => {};

    const collectedCount = prop?.collectedCount
      ?? runtime?.liveState?.collectedKeys?.length
      ?? runtime?.simState?.collected?.size
      ?? 0;
    const required = Number(prop?.requiredWood || runtime?.mission?.required || 3);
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
    const progressive = Boolean(prop?.progressive);
    const roofColor = prop?.roofColor === "blue" ? "blue" : "orange";

    let stage = "stakes";
    if (collectedCount >= required && arrived) {
      stage = "complete";
    } else if (progressive) {
      if (collectedCount >= 2) stage = "roof";
      else if (collectedCount >= 1) stage = "wall";
    }

    const group = new THREE.Group();
    group.userData.kind = "delivery-house";
    group.userData.stage = stage;
    group.userData.progressive = progressive;
    group.userData.collectedCount = collectedCount;
    group.userData.required = required;
    group.userData.arrived = arrived;
    group.userData.roofColor = roofColor;

    if (stage === "stakes") {
      addStakesFoundation(addPart, assets, mat, group);
      return group;
    }

    const hasRoof = stage === "roof" || stage === "complete";
    addWallBody(addPart, assets, mat, group, hasRoof);
    if (hasRoof) {
      addRoofAndChimney(addPart, ctx, assets, mat, group, roofColor);
    }
    if (stage === "complete") {
      addCompleteDetails(addPart, addAmbient, assets, mat, group);
    }

    return group;
  });
})(typeof globalThis !== "undefined" ? globalThis : window);

// 归属工单：13（阶段 6 消防站与着火冒烟小屋：fire-station）
(function (root) {
  "use strict";

  const assetCache = new WeakMap();

  function makeRoofShape(THREE) {
    const shape = new THREE.Shape();
    shape.moveTo(-0.5, 0);
    shape.lineTo(0.5, 0);
    shape.lineTo(0, 0.56);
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

  function makeFallbackRoofGeometry(THREE) {
    const geo = new THREE.BoxGeometry(1, 0.56, 1);
    if (typeof geo.translate === "function") geo.translate(0, 0.28, 0);
    return geo;
  }

  function ensureAssets(THREE) {
    let cached = assetCache.get(THREE);
    if (cached) return cached;

    const StdMat = THREE.MeshStandardMaterial;
    const ToyMat = THREE.MeshPhysicalMaterial || StdMat;
    const BasicMat = THREE.MeshBasicMaterial || StdMat;
    const hasCone = typeof THREE.ConeGeometry === "function";
    const roofGeo = typeof THREE.Shape === "function" && typeof THREE.ExtrudeGeometry === "function"
      ? makeRoofShape(THREE)
      : makeFallbackRoofGeometry(THREE);

    cached = {
      materials: {
        stone: new StdMat({ color: 0xe4d3b2, roughness: 0.72 }),
        stationRed: new ToyMat({ color: 0xe23d3d, roughness: 0.44, clearcoat: 0.28 }),
        roofRed: new ToyMat({ color: 0xc92a2a, roughness: 0.46, clearcoat: 0.22 }),
        wallWhite: new ToyMat({ color: 0xfbf7ee, roughness: 0.56, clearcoat: 0.14 }),
        wallCream: new StdMat({ color: 0xe6cdb0, roughness: 0.72 }),
        doorPanel: new StdMat({ color: 0xd9e4f0, roughness: 0.52 }),
        doorTrim: new StdMat({ color: 0x8f9bb0, roughness: 0.6 }),
        windowBlue: new StdMat({ color: 0x5aa7e6, roughness: 0.42 }),
        woodDark: new StdMat({ color: 0x54331d, roughness: 0.85 }),
        roofCharred: new StdMat({ color: 0x3e3232, roughness: 0.88 }),
        sootStreak: new StdMat({ color: 0x2a2426, roughness: 0.94 }),
        goldBell: new ToyMat({
          color: 0xffcf40,
          roughness: 0.26,
          metalness: 0.35,
          clearcoat: 0.75
        }),
        sirenRed: new ToyMat({
          color: 0xff3b30,
          roughness: 0.2,
          clearcoat: 0.8,
          emissive: 0xff2200,
          emissiveIntensity: 0.95
        }),
        sirenAura: new BasicMat({
          color: 0xff6b57,
          transparent: true,
          opacity: 0.42,
          depthWrite: false
        }),
        flameOrange: new StdMat({
          color: 0xff7b1a,
          roughness: 0.25,
          emissive: 0xff4d00,
          emissiveIntensity: 0.92
        }),
        flameYellow: new StdMat({
          color: 0xffe047,
          roughness: 0.2,
          emissive: 0xffaa00,
          emissiveIntensity: 0.9
        }),
        smokeDark: new StdMat({
          color: 0x6d7480,
          roughness: 0.94,
          transparent: true,
          opacity: 0.82
        }),
        smokeLight: new StdMat({
          color: 0x9aa3b0,
          roughness: 0.94,
          transparent: true,
          opacity: 0.74
        })
      },
      geometry: {
        box: new THREE.BoxGeometry(1, 1, 1),
        sphere: new THREE.SphereGeometry(0.5, 12, 10),
        cylinder: new THREE.CylinderGeometry(0.5, 0.5, 1, 14),
        cone: hasCone
          ? new THREE.ConeGeometry(0.5, 1, 12)
          : new THREE.CylinderGeometry(0.08, 0.5, 1, 12),
        roof: roofGeo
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

  function buildSmokingCottage(addPart, addAmbient, ctx, assets, group) {
    const roofGeo = ctx?.geometry?.roof || assets.geometry.roof;

    // Stone base, scorched cottage walls, and soot-darkened roof
    addPart(group, assets.geometry.box, assets.materials.stone, [0.48, 0.036, 0.42], [0, 0.018, 0]);
    addPart(group, assets.geometry.box, assets.materials.wallCream, [0.34, 0.22, 0.28], [0, 0.145, 0]);
    addPart(group, roofGeo, assets.materials.roofCharred, [0.42, 0.24, 0.36], [0, 0.255, 0]);
    addPart(group, assets.geometry.box, assets.materials.sootStreak, [0.14, 0.075, 0.14], [-0.04, 0.355, 0], [0, 0, 0], false);

    // Scorched door, soot window frame, and glowing ember windows
    addPart(group, assets.geometry.box, assets.materials.woodDark, [0.082, 0.13, 0.022], [0.075, 0.10, 0.142]);
    addPart(group, assets.geometry.box, assets.materials.sootStreak, [0.108, 0.095, 0.018], [-0.075, 0.16, 0.139], [0, 0, 0], false);
    addPart(group, assets.geometry.box, assets.materials.flameOrange, [0.084, 0.072, 0.022], [-0.075, 0.16, 0.144], [0, 0, 0], false);
    addPart(group, assets.geometry.box, assets.materials.flameYellow, [0.048, 0.038, 0.024], [-0.075, 0.16, 0.146], [0, 0, 0], false);
    addPart(group, assets.geometry.box, assets.materials.flameOrange, [0.02, 0.068, 0.068], [0.172, 0.16, 0], [0, 0, 0], false);

    // Animated flickering flames licking from the roof ridge
    const flames = [
      { x: -0.05, y: 0.38, z: 0.03, sx: 0.085, sy: 0.12, mat: assets.materials.flameOrange, phase: 0.0 },
      { x: 0.03, y: 0.39, z: -0.02, sx: 0.072, sy: 0.11, mat: assets.materials.flameYellow, phase: 1.7 },
      { x: -0.01, y: 0.41, z: 0.01, sx: 0.058, sy: 0.095, mat: assets.materials.flameYellow, phase: 3.1 }
    ];
    flames.forEach((f) => {
      const flameMesh = addPart(group, assets.geometry.cone, f.mat, [f.sx, f.sy, f.sx], [f.x, f.y, f.z], [0, 0, 0], false);
      flameMesh.userData.role = "fire-station-flame";
      addAmbient(flameMesh, (obj, _base, t) => {
        const flicker = 0.84 + Math.sin(t * 9.5 + f.phase) * 0.22;
        obj.scale.set(f.sx * (0.9 + Math.cos(t * 7.2 + f.phase) * 0.12), f.sy * flicker, f.sx);
      });
    });

    // Rising smoke plume via addAmbient
    const puffs = [
      { radius: 0.085, phase: 0.0, mat: assets.materials.smokeDark },
      { radius: 0.105, phase: 0.33, mat: assets.materials.smokeLight },
      { radius: 0.095, phase: 0.66, mat: assets.materials.smokeDark }
    ];
    const baseY = 0.45;
    puffs.forEach((cfg, idx) => {
      const puff = addPart(
        group,
        assets.geometry.sphere,
        cfg.mat,
        [cfg.radius, cfg.radius * 0.85, cfg.radius],
        [(idx - 1) * 0.025, baseY + idx * 0.07, 0],
        [0, 0, 0],
        false
      );
      puff.userData.role = "fire-station-smoke";
      addAmbient(puff, (obj, base, t) => {
        const cycle = (t * 0.55 + cfg.phase) % 1;
        obj.position.y = baseY + cycle * 0.22;
        obj.position.x = base.x + Math.sin(t * 2.4 + idx) * 0.025;
        const pulse = cfg.radius * (0.78 + Math.sin(cycle * Math.PI) * 0.46);
        obj.scale.set(pulse, pulse * 0.85, pulse);
      });
    });
  }

  function buildStation(addPart, addAmbient, ctx, assets, group) {
    const mat = ctx?.materials || {};
    const roofGeo = ctx?.geometry?.roof || assets.geometry.roof;

    // Stone apron + red lower bay floor + crisp white upper floor + waist trim
    addPart(group, assets.geometry.box, mat.stone || assets.materials.stone, [0.60, 0.034, 0.52], [0, 0.017, 0]);
    addPart(group, assets.geometry.box, assets.materials.stationRed, [0.48, 0.155, 0.36], [0, 0.112, -0.02]);
    addPart(group, assets.geometry.box, assets.materials.wallWhite, [0.50, 0.02, 0.38], [0, 0.188, -0.02]);
    addPart(group, assets.geometry.box, assets.materials.wallWhite, [0.49, 0.11, 0.37], [0, 0.245, -0.02]);

    // Twin garage bays on front (+Z) face with double shutter slats & upper windows
    [-0.11, 0.11].forEach((dx) => {
      addPart(group, assets.geometry.box, assets.materials.doorTrim, [0.165, 0.135, 0.02], [dx, 0.102, 0.162]);
      addPart(group, assets.geometry.box, assets.materials.doorPanel, [0.14, 0.115, 0.018], [dx, 0.098, 0.168], [0, 0, 0], false);
      addPart(group, assets.geometry.box, assets.materials.doorTrim, [0.138, 0.012, 0.02], [dx, 0.125, 0.172], [0, 0, 0], false);
      addPart(group, assets.geometry.box, assets.materials.doorTrim, [0.138, 0.012, 0.02], [dx, 0.085, 0.172], [0, 0, 0], false);
      addPart(group, assets.geometry.box, assets.materials.windowBlue, [0.095, 0.056, 0.02], [dx, 0.245, 0.168], [0, 0, 0], false);
    });

    // Small red fire hydrant beside the garage apron
    addPart(group, assets.geometry.cylinder, assets.materials.stationRed, [0.044, 0.085, 0.044], [-0.265, 0.072, 0.18]);
    addPart(group, assets.geometry.sphere, assets.materials.roofRed, [0.048, 0.036, 0.048], [-0.265, 0.115, 0.18], [0, 0, 0], false);

    // Red pitched roof
    addPart(group, roofGeo, assets.materials.roofRed, [0.54, 0.22, 0.44], [0, 0.30, -0.02]);

    // Open 4-post cupola belfry + suspended brass bell + red spire cap
    addPart(group, assets.geometry.box, assets.materials.stationRed, [0.17, 0.024, 0.17], [0, 0.41, -0.02]);
    [
      [-0.062, -0.082],
      [0.062, -0.082],
      [-0.062, 0.042],
      [0.062, 0.042]
    ].forEach(([px, pz]) => {
      addPart(group, assets.geometry.box, assets.materials.wallWhite, [0.026, 0.118, 0.026], [px, 0.47, pz]);
    });
    addPart(group, assets.geometry.cone, assets.materials.goldBell, [0.078, 0.078, 0.078], [0, 0.478, -0.02], [0, 0, 0], false);
    addPart(group, assets.geometry.sphere, assets.materials.goldBell, [0.026, 0.026, 0.026], [0, 0.438, -0.02], [0, 0, 0], false);
    addPart(group, assets.geometry.box, assets.materials.wallWhite, [0.168, 0.022, 0.168], [0, 0.534, -0.02]);
    addPart(group, assets.geometry.cone, assets.materials.roofRed, [0.195, 0.09, 0.195], [0, 0.58, -0.02]);

    // Pulsing red emergency alarm lamp on spire peak via addAmbient
    addPart(group, assets.geometry.sphere, assets.materials.sirenRed, [0.052, 0.052, 0.052], [0, 0.635, -0.02], [0, 0, 0], false);
    const sirenAura = addPart(
      group,
      assets.geometry.sphere,
      assets.materials.sirenAura,
      [0.095, 0.095, 0.095],
      [0, 0.635, -0.02],
      [0, 0, 0],
      false
    );
    sirenAura.userData.role = "fire-station-siren";
    addAmbient(sirenAura, (obj, _base, t) => {
      const pulse = 0.68 + (0.5 + 0.5 * Math.sin(t * 5.0)) * 0.62;
      obj.scale.set(0.095 * pulse, 0.095 * pulse, 0.095 * pulse);
    });
  }

  function buildSavedCottage(addPart, ctx, assets, group) {
    const roofGeo = ctx?.geometry?.roof || assets.geometry.roof;

    // Stone base, clean whitewashed cottage walls, and bright restored red roof
    addPart(group, assets.geometry.box, assets.materials.stone, [0.48, 0.036, 0.42], [0, 0.018, 0]);
    addPart(group, assets.geometry.box, assets.materials.wallWhite, [0.34, 0.22, 0.28], [0, 0.145, 0]);
    addPart(group, roofGeo, assets.materials.roofRed, [0.42, 0.24, 0.36], [0, 0.255, 0]);

    // Timber door, bright sky-blue windows, and celebratory gold roof emblem
    addPart(group, assets.geometry.box, assets.materials.woodDark, [0.082, 0.13, 0.022], [0.075, 0.10, 0.142]);
    addPart(group, assets.geometry.box, assets.materials.windowBlue, [0.084, 0.072, 0.022], [-0.075, 0.16, 0.144], [0, 0, 0], false);
    addPart(group, assets.geometry.box, assets.materials.windowBlue, [0.02, 0.068, 0.068], [0.172, 0.16, 0], [0, 0, 0], false);
    addPart(group, assets.geometry.sphere, assets.materials.goldBell, [0.048, 0.048, 0.048], [0, 0.41, 0], [0, 0, 0], false);
  }

  /**
   * Build the red-and-white toy-town fire station or its smoking burning-cottage variant.
   */
  root.CodeQuestWorldProps.register("fire-station", function buildFireStation(ctx, prop, runtime) {
    const { THREE } = ctx;
    const assets = ensureAssets(THREE);
    const addPart = typeof ctx?.part === "function"
      ? ctx.part
      : (g, geo, m, s, p, r, sh) => defaultPart(THREE, g, geo, m, s, p, r, sh);
    const addAmbient = typeof ctx?.addAmbient === "function"
      ? ctx.addAmbient
      : (typeof runtime?.addAmbient === "function" ? runtime.addAmbient : () => {});

    const vis = runtime?.simState?.algorithmVisual;
    const pathFound = Boolean(Array.isArray(vis?.path) && vis.path.length > 1);
    const completed = Boolean(runtime?.simState?.completed);
    const rawSmoking = Boolean(prop?.smoking);
    const extinguished = Boolean(rawSmoking && prop?.syncAlgorithm && (completed || pathFound));
    const smoking = rawSmoking && !extinguished;

    const group = new THREE.Group();
    group.userData = extinguished
      ? { kind: "fire-station", smoking: false, extinguished: true }
      : { kind: "fire-station", smoking };

    if (extinguished) {
      buildSavedCottage(addPart, ctx, assets, group);
    } else if (smoking) {
      buildSmokingCottage(addPart, addAmbient, ctx, assets, group);
    } else {
      buildStation(addPart, addAmbient, ctx, assets, group);
    }

    return group;
  });
})(typeof globalThis !== "undefined" ? globalThis : window);

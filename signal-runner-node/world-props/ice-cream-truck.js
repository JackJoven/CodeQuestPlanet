// 归属工单：13（阶段 6 冰淇淋车：ice-cream-truck）
(function (root) {
  "use strict";

  const assetCache = new WeakMap();

  function ensureAssets(THREE) {
    let cached = assetCache.get(THREE);
    if (cached) return cached;

    const StdMat = THREE.MeshStandardMaterial;
    const ToyMat = THREE.MeshPhysicalMaterial || StdMat;
    const hasCone = typeof THREE.ConeGeometry === "function";

    cached = {
      materials: {
        bodyBlue: new ToyMat({ color: 0x6ec6ff, roughness: 0.42, clearcoat: 0.35 }),
        bodyPink: new ToyMat({ color: 0xff8ab8, roughness: 0.42, clearcoat: 0.35 }),
        bodyCream: new ToyMat({ color: 0xfff8ec, roughness: 0.52, clearcoat: 0.2 }),
        windowSky: new ToyMat({ color: 0x3b6e9c, roughness: 0.25, clearcoat: 0.7 }),
        tireDark: new StdMat({ color: 0x2c3140, roughness: 0.84 }),
        hubWhite: new StdMat({ color: 0xf6f8fc, roughness: 0.45 }),
        bumperSilver: new StdMat({ color: 0xd5deeb, roughness: 0.38, metalness: 0.25 }),
        headlight: new StdMat({
          color: 0xfff08a,
          roughness: 0.22,
          emissive: 0xffcf40,
          emissiveIntensity: 0.65
        }),
        waffleCone: new StdMat({ color: 0xe3a857, roughness: 0.68 }),
        scoopPink: new ToyMat({ color: 0xff7eb3, roughness: 0.38, clearcoat: 0.3 }),
        scoopMint: new ToyMat({ color: 0x8ef0d0, roughness: 0.38, clearcoat: 0.3 }),
        cherryRed: new ToyMat({ color: 0xeb2f49, roughness: 0.24, clearcoat: 0.75 }),
        cherryStem: new StdMat({ color: 0x5c361a, roughness: 0.8 })
      },
      geometry: {
        box: new THREE.BoxGeometry(1, 1, 1),
        cylinder: new THREE.CylinderGeometry(0.5, 0.5, 1, 14),
        sphere: new THREE.SphereGeometry(0.5, 12, 10),
        cone: hasCone
          ? new THREE.ConeGeometry(0.5, 1, 12)
          : new THREE.CylinderGeometry(0.08, 0.5, 1, 12)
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
   * Build a pastel cream/sky-blue/pink striped ice-cream truck with awning counter, wheels, roof cone sculpture, and gentle bounce.
   */
  root.CodeQuestWorldProps.register("ice-cream-truck", function buildIceCreamTruck(ctx, prop, runtime) {
    const { THREE } = ctx;
    const assets = ensureAssets(THREE);
    const addPart = typeof ctx?.part === "function"
      ? ctx.part
      : (g, geo, m, s, p, r, sh) => defaultPart(THREE, g, geo, m, s, p, r, sh);
    const addAmbient = typeof ctx?.addAmbient === "function"
      ? ctx.addAmbient
      : (typeof runtime?.addAmbient === "function" ? runtime.addAmbient : () => {});

    const vis = prop?.syncAlgorithm ? runtime?.simState?.algorithmVisual : null;
    const route = Array.isArray(vis?.route) ? vis.route : [];
    const celebrating = Boolean(
      prop?.syncAlgorithm
      && (route.length > 0 || Boolean(runtime?.simState?.completed))
    );

    const group = new THREE.Group();
    group.userData = celebrating
      ? { kind: "ice-cream-truck", celebrating: true, routeLength: route.length }
      : { kind: "ice-cream-truck" };

    // Chassis undercarriage + four grounded rubber tires with crisp white hubcaps
    addPart(group, assets.geometry.box, assets.materials.tireDark, [0.42, 0.024, 0.22], [0, 0.068, 0]);
    [
      [-0.155, 0.062, 0.145],
      [0.155, 0.062, 0.145],
      [-0.155, 0.062, -0.145],
      [0.155, 0.062, -0.145]
    ].forEach(([wx, wy, wz]) => {
      addPart(group, assets.geometry.cylinder, assets.materials.tireDark, [0.124, 0.044, 0.124], [wx, wy, wz], [Math.PI / 2, 0, 0]);
      addPart(
        group,
        assets.geometry.cylinder,
        assets.materials.hubWhite,
        [0.064, 0.048, 0.064],
        [wx, wy, wz],
        [Math.PI / 2, 0, 0],
        false
      );
    });

    // Bouncing van body group
    const body = new THREE.Group();
    body.userData.role = "ice-cream-truck-body";

    // Pastel sky-blue / pink / cream striped cargo van + stepped front cab nose (+X)
    addPart(body, assets.geometry.box, assets.materials.bodyBlue, [0.51, 0.092, 0.275], [0, 0.122, 0]);
    addPart(body, assets.geometry.box, assets.materials.bodyPink, [0.51, 0.066, 0.278], [0, 0.20, 0]);
    addPart(body, assets.geometry.box, assets.materials.bodyCream, [0.40, 0.096, 0.272], [-0.045, 0.281, 0]);
    addPart(body, assets.geometry.box, assets.materials.bodyCream, [0.095, 0.088, 0.258], [0.175, 0.274, 0]);
    addPart(body, assets.geometry.box, assets.materials.bodyBlue, [0.39, 0.028, 0.255], [-0.045, 0.342, 0]);
    addPart(body, assets.geometry.box, assets.materials.bodyBlue, [0.09, 0.024, 0.242], [0.175, 0.328, 0]);

    // Front windshield, side cab window, silver grille/bumper, headlights & tail lights
    addPart(body, assets.geometry.box, assets.materials.windowSky, [0.024, 0.082, 0.21], [0.224, 0.274, 0], [0, 0, 0], false);
    addPart(body, assets.geometry.box, assets.materials.windowSky, [0.072, 0.07, 0.02], [0.175, 0.274, 0.132], [0, 0, 0], false);
    addPart(body, assets.geometry.box, assets.materials.bumperSilver, [0.036, 0.036, 0.288], [0.262, 0.092, 0]);
    addPart(body, assets.geometry.box, assets.materials.bumperSilver, [0.02, 0.038, 0.11], [0.256, 0.145, 0], [0, 0, 0], false);
    addPart(body, assets.geometry.sphere, assets.materials.headlight, [0.034, 0.034, 0.034], [0.256, 0.145, 0.09], [0, 0, 0], false);
    addPart(body, assets.geometry.sphere, assets.materials.headlight, [0.034, 0.034, 0.034], [0.256, 0.145, -0.09], [0, 0, 0], false);
    addPart(body, assets.geometry.box, assets.materials.bumperSilver, [0.028, 0.032, 0.28], [-0.258, 0.092, 0]);
    addPart(body, assets.geometry.sphere, assets.materials.cherryRed, [0.026, 0.026, 0.026], [-0.256, 0.145, 0.095], [0, 0, 0], false);
    addPart(body, assets.geometry.sphere, assets.materials.cherryRed, [0.026, 0.026, 0.026], [-0.256, 0.145, -0.095], [0, 0, 0], false);

    // Side serving window, counter ledge, miniature treat cup, and 5-slat striped awning (+Z side)
    addPart(body, assets.geometry.box, assets.materials.windowSky, [0.22, 0.092, 0.02], [-0.045, 0.265, 0.136], [0, 0, 0], false);
    addPart(body, assets.geometry.box, assets.materials.bodyCream, [0.24, 0.022, 0.052], [-0.045, 0.21, 0.158]);
    addPart(body, assets.geometry.cylinder, assets.materials.waffleCone, [0.028, 0.026, 0.028], [0.015, 0.232, 0.168], [0, 0, 0], false);
    addPart(body, assets.geometry.sphere, assets.materials.scoopPink, [0.03, 0.028, 0.03], [0.015, 0.248, 0.168], [0, 0, 0], false);
    [-0.135, -0.09, -0.045, 0.0, 0.045].forEach((ax, idx) => {
      const awningMat = idx % 2 === 0 ? assets.materials.bodyPink : assets.materials.bodyCream;
      addPart(body, assets.geometry.box, awningMat, [0.046, 0.018, 0.088], [ax, 0.324, 0.174], [0.34, 0, 0], false);
    });

    // Giant roof ice-cream cone sculpture (cream pedestal + waffle cone + pink & mint twin scoops + cherry)
    addPart(body, assets.geometry.cylinder, assets.materials.bodyCream, [0.145, 0.024, 0.145], [-0.045, 0.365, 0]);
    addPart(body, assets.geometry.cone, assets.materials.waffleCone, [0.115, 0.135, 0.115], [-0.035, 0.425, 0], [Math.PI, 0, -0.18]);
    addPart(body, assets.geometry.sphere, assets.materials.scoopPink, [0.128, 0.112, 0.128], [-0.012, 0.505, 0]);
    addPart(body, assets.geometry.sphere, assets.materials.scoopMint, [0.096, 0.086, 0.096], [0.002, 0.57, 0]);
    addPart(body, assets.geometry.sphere, assets.materials.cherryRed, [0.042, 0.042, 0.042], [0.008, 0.62, 0], [0, 0, 0], false);
    addPart(body, assets.geometry.cylinder, assets.materials.cherryStem, [0.008, 0.03, 0.008], [0.013, 0.644, 0], [0, 0, -0.25], false);

    if (celebrating) {
      addPart(body, assets.geometry.sphere, assets.materials.headlight, [0.036, 0.036, 0.036], [-0.14, 0.56, 0.12], [0, 0, 0], false);
      addPart(body, assets.geometry.sphere, assets.materials.headlight, [0.036, 0.036, 0.036], [0.06, 0.58, -0.12], [0, 0, 0], false);
    }

    group.add(body);
    const phase = Number(prop?.at?.x || 0) * 1.7 + Number(prop?.at?.y || 0) * 2.3;
    const bounceAmp = celebrating ? 0.03 : 0.016;
    const bounceFreq = celebrating ? 6.0 : 4.2;
    const tiltAmp = celebrating ? 0.04 : 0.026;
    addAmbient(body, (obj, base, t) => {
      obj.position.y = base.y + Math.abs(Math.sin(t * bounceFreq + phase)) * bounceAmp;
      obj.rotation.z = Math.sin(t * (bounceFreq * 0.5) + phase) * tiltAmp;
    });

    return group;
  });
})(typeof globalThis !== "undefined" ? globalThis : window);

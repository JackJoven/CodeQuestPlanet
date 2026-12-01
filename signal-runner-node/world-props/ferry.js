// 归属工单：12（阶段 4 第 30 课渡口与渡船）
(function (root) {
  "use strict";

  const assetCache = new WeakMap();

  function ensureAssets(THREE) {
    const existing = assetCache.get(THREE);
    if (existing) return existing;

    const StdMat = THREE.MeshStandardMaterial;
    const ToyMat = THREE.MeshPhysicalMaterial || StdMat;
    const BasicMat = THREE.MeshBasicMaterial || StdMat;
    const hasCone = typeof THREE.ConeGeometry === "function";

    const assets = {
      materials: {
        woodPier: new StdMat({ color: 0xc58a4b, roughness: 0.76 }),
        woodDark: new StdMat({ color: 0x7e4e28, roughness: 0.82 }),
        hullWood: new ToyMat({ color: 0xa96231, roughness: 0.62, clearcoat: 0.14 }),
        hullTrim: new StdMat({ color: 0xf8e7c4, roughness: 0.56 }),
        sailBlue: new ToyMat({ color: 0x2d8cf0, roughness: 0.44, clearcoat: 0.16 }),
        sailWhite: new StdMat({ color: 0xffffff, roughness: 0.52 }),
        rope: new StdMat({ color: 0xe8d09a, roughness: 0.84 }),
        lampReady: new ToyMat({
          color: 0x52e58b,
          roughness: 0.22,
          clearcoat: 0.6,
          emissive: 0x16a34a,
          emissiveIntensity: 0.72
        }),
        lampWait: new ToyMat({
          color: 0xfbbf24,
          roughness: 0.36,
          clearcoat: 0.4,
          emissive: 0xb45309,
          emissiveIntensity: 0.32
        }),
        wakeFoam: new BasicMat({
          color: 0xe6f8ff,
          transparent: true,
          opacity: 0.82
        })
      },
      geometry: {
        box: new THREE.BoxGeometry(1, 1, 1),
        piling: new THREE.CylinderGeometry(0.032, 0.036, 0.28, 10),
        bollard: new THREE.CylinderGeometry(0.026, 0.03, 0.09, 10),
        mast: new THREE.CylinderGeometry(0.018, 0.024, 0.52, 10),
        prow: hasCone
          ? new THREE.ConeGeometry(0.115, 0.16, 4)
          : new THREE.CylinderGeometry(0.02, 0.115, 0.16, 4),
        lantern: new THREE.SphereGeometry(0.032, 10, 8)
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

  function resolveDocked(prop, runtime) {
    if (prop && prop.docked !== undefined) return Boolean(prop.docked);
    const ferry = prop?.ferry
      || runtime?.liveState?.town?.ferry
      || runtime?.simState?.town?.ferry
      || runtime?.mission?.town?.ferry
      || null;
    return Boolean(ferry?.docked);
  }

  /**
   * Build a 3D toy-town wooden ferry jetty, signal lamp, hinged gangplank, and striped-sail boat.
   * When docked is true: boat moors tightly by the pier with lowered gangplank and green dock lamp.
   * When docked is false: gangplank raises upright, lamp glows amber, and boat anchors out in harbor with wake foam.
   */
  root.CodeQuestWorldProps.register("ferry", function buildFerry(ctx, prop, runtime) {
    const { THREE } = ctx;
    const assets = ensureAssets(THREE);
    const mat = ctx.materials || {};
    const addPart = typeof ctx.part === "function"
      ? ctx.part
      : (g, geo, m, s, p, r, sh) => defaultPart(THREE, g, geo, m, s, p, r, sh);
    const addAmbient = typeof ctx.addAmbient === "function" ? ctx.addAmbient : () => {};

    const docked = resolveDocked(prop, runtime);
    const woodMat = mat.wood || assets.materials.woodPier;
    const woodDarkMat = mat.woodDark || assets.materials.woodDark;

    const group = new THREE.Group();
    group.userData = { kind: "ferry", docked };

    // 1. Wooden dock jetty (pilings, planks, mooring bollards, dock signal lantern, hinged gangplank)
    const dockGroup = new THREE.Group();
    dockGroup.userData = { role: "ferry-dock" };
    const pilingSpots = [
      [-0.22, -0.18],
      [0.22, -0.18],
      [-0.22, 0.16],
      [0.22, 0.16]
    ];
    for (const [px, pz] of pilingSpots) {
      addPart(dockGroup, assets.geometry.piling, woodDarkMat, [1, 1, 1], [px, -0.04, pz]);
    }
    addPart(dockGroup, assets.geometry.box, woodDarkMat, [0.045, 0.04, 0.44], [-0.22, 0.075, -0.01]);
    addPart(dockGroup, assets.geometry.box, woodDarkMat, [0.045, 0.04, 0.44], [0.22, 0.075, -0.01]);
    for (let i = 0; i < 4; i += 1) {
      addPart(dockGroup, assets.geometry.box, woodMat, [0.54, 0.032, 0.088], [0, 0.105, -0.16 + i * 0.105]);
    }
    // Mooring bollards + rope collars
    addPart(dockGroup, assets.geometry.bollard, woodDarkMat, [1, 1, 1], [-0.21, 0.16, 0.15]);
    addPart(dockGroup, assets.geometry.bollard, woodDarkMat, [1, 1, 1], [0.21, 0.16, 0.15]);
    addPart(dockGroup, assets.geometry.box, assets.materials.rope, [0.075, 0.022, 0.075], [-0.21, 0.145, 0.15], [0, 0, 0], false);
    addPart(dockGroup, assets.geometry.box, assets.materials.rope, [0.075, 0.022, 0.075], [0.21, 0.145, 0.15], [0, 0, 0], false);

    // Dock signal lantern post (green glow when docked, amber when away)
    addPart(dockGroup, assets.geometry.box, woodDarkMat, [0.032, 0.24, 0.032], [-0.22, 0.22, -0.16]);
    const lamp = addPart(
      dockGroup,
      assets.geometry.lantern,
      docked ? assets.materials.lampReady : assets.materials.lampWait,
      [1, 1, 1],
      [-0.22, 0.35, -0.16],
      [0, 0, 0],
      false
    );
    lamp.userData = { role: "ferry-lamp", docked };

    // Hinged wooden boarding gangplank: lowered across to boat when docked, raised upright when away
    const gangplankGroup = new THREE.Group();
    gangplankGroup.userData = { role: "ferry-gangplank", lowered: docked, raised: !docked };
    gangplankGroup.position.set(0, 0.115, 0.16);
    gangplankGroup.rotation.set(docked ? 0.08 : -1.42, 0, 0);
    addPart(gangplankGroup, assets.geometry.box, woodMat, [0.16, 0.024, 0.24], [0, 0, 0.11]);
    addPart(gangplankGroup, assets.geometry.box, woodDarkMat, [0.168, 0.014, 0.02], [0, 0.014, 0.06], [0, 0, 0], false);
    addPart(gangplankGroup, assets.geometry.box, woodDarkMat, [0.168, 0.014, 0.02], [0, 0.014, 0.16], [0, 0, 0], false);
    dockGroup.add(gangplankGroup);

    group.add(dockGroup);

    // 2. Wooden town ferry boat with blue-and-white striped sail
    const boatGroup = new THREE.Group();
    boatGroup.userData = { role: "ferry-boat", docked };

    addPart(boatGroup, assets.geometry.box, assets.materials.hullWood, [0.44, 0.1, 0.26], [0, 0.05, 0]);
    addPart(boatGroup, assets.geometry.box, assets.materials.hullTrim, [0.47, 0.03, 0.285], [0, 0.105, 0]);
    addPart(boatGroup, assets.geometry.prow, assets.materials.hullWood, [1, 1, 1], [0.29, 0.06, 0], [0, 0, -Math.PI / 2]);
    addPart(boatGroup, assets.geometry.box, woodMat, [0.38, 0.022, 0.21], [0, 0.095, 0]);
    addPart(boatGroup, assets.geometry.box, woodDarkMat, [0.06, 0.035, 0.2], [-0.11, 0.12, 0]);
    addPart(boatGroup, assets.geometry.box, woodDarkMat, [0.06, 0.035, 0.2], [0.11, 0.12, 0]);

    // Mast, yard, boom, blue-and-white striped sail, and masthead pennant
    addPart(boatGroup, assets.geometry.mast, woodDarkMat, [1, 1, 1], [0, 0.35, 0]);
    addPart(boatGroup, assets.geometry.box, woodDarkMat, [0.022, 0.022, 0.3], [0, 0.52, 0.02]);
    addPart(boatGroup, assets.geometry.box, woodDarkMat, [0.022, 0.022, 0.32], [0, 0.22, 0.02]);

    addPart(boatGroup, assets.geometry.box, assets.materials.sailBlue, [0.018, 0.095, 0.26], [0.012, 0.47, 0.02]);
    addPart(boatGroup, assets.geometry.box, assets.materials.sailWhite, [0.018, 0.095, 0.28], [0.016, 0.375, 0.02]);
    addPart(boatGroup, assets.geometry.box, assets.materials.sailBlue, [0.018, 0.095, 0.29], [0.012, 0.28, 0.02]);
    addPart(boatGroup, assets.geometry.box, assets.materials.sailBlue, [0.095, 0.042, 0.014], [-0.05, 0.59, 0], [0, 0, 0], false);

    if (docked) {
      boatGroup.position.set(0, 0.04, 0.42);
      boatGroup.rotation.set(0, 0, 0);
      addAmbient(boatGroup, (obj, base, t) => {
        obj.position.y = (base ? base.y : 0.04) + Math.sin(t * 2.1) * 0.014;
        obj.rotation.z = Math.sin(t * 1.7) * 0.042;
        obj.rotation.x = Math.cos(t * 1.3) * 0.022;
      });
    } else {
      // Anchored far out in harbor (offset > 1.0) with V-shaped wake ripple
      boatGroup.position.set(0.42, 0.02, 1.54);
      boatGroup.rotation.set(0, 0.34, 0);
      const wakeGroup = new THREE.Group();
      wakeGroup.userData = { role: "ferry-wake" };
      addPart(wakeGroup, assets.geometry.box, assets.materials.wakeFoam, [0.24, 0.012, 0.06], [-0.34, 0.005, -0.055], [0, 0.16, 0], false);
      addPart(wakeGroup, assets.geometry.box, assets.materials.wakeFoam, [0.24, 0.012, 0.06], [-0.34, 0.005, 0.055], [0, -0.16, 0], false);
      addPart(wakeGroup, assets.geometry.box, assets.materials.wakeFoam, [0.14, 0.01, 0.18], [-0.46, 0.004, 0], [0, 0, 0], false);
      boatGroup.add(wakeGroup);

      addAmbient(boatGroup, (obj, base, t) => {
        obj.position.y = (base ? base.y : 0.02) + Math.sin(t * 1.6) * 0.022;
        obj.position.x = (base ? base.x : 0.42) + Math.sin(t * 0.7) * 0.07;
        obj.rotation.z = Math.sin(t * 1.4) * 0.06;
      });
    }

    group.add(boatGroup);
    return group;
  });
})(typeof globalThis !== "undefined" ? globalThis : window);

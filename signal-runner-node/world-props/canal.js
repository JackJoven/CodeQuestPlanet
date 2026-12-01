// 归属工单：01（v2.3 石砌水渠道具：canal）
(function (root) {
  "use strict";

  let cached = null;
  let cachedThree = null;

  const FLOW_ROTATIONS = {
    E: 0,
    S: -Math.PI / 2,
    W: Math.PI,
    N: Math.PI / 2
  };

  function makeArrowGeometry(THREE) {
    if (typeof THREE.Shape === "function" && typeof THREE.ExtrudeGeometry === "function") {
      const shape = new THREE.Shape();
      shape.moveTo(0.11, 0);
      shape.lineTo(-0.07, 0.095);
      shape.lineTo(-0.035, 0);
      shape.lineTo(-0.07, -0.095);
      shape.closePath();
      const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.018, bevelEnabled: false });
      if (typeof geo.rotateX === "function") geo.rotateX(-Math.PI / 2);
      if (typeof geo.computeVertexNormals === "function") geo.computeVertexNormals();
      return { geo, coneFallback: false };
    }
    if (typeof THREE.ConeGeometry === "function") {
      return { geo: new THREE.ConeGeometry(0.1, 0.18, 4), coneFallback: true };
    }
    return { geo: new THREE.BoxGeometry(0.16, 0.018, 0.1), coneFallback: false };
  }

  function ensureAssets(THREE) {
    if (cached && cachedThree === THREE) return cached;
    cachedThree = THREE;
    const arrowSpec = makeArrowGeometry(THREE);
    cached = {
      materials: {
        bankStone: new THREE.MeshStandardMaterial({ color: 0xe3d1aa, roughness: 0.72 }),
        bankDark: new THREE.MeshStandardMaterial({ color: 0xc2aa7c, roughness: 0.78 }),
        dryBed: new THREE.MeshStandardMaterial({ color: 0xd4be94, roughness: 0.9 }),
        pebble: new THREE.MeshStandardMaterial({ color: 0xa6b0c4, roughness: 0.75 }),
        waterFlow: new THREE.MeshPhysicalMaterial({
          color: 0x38bdf8,
          roughness: 0.14,
          clearcoat: 0.92,
          clearcoatRoughness: 0.08,
          emissive: 0x0284c7,
          emissiveIntensity: 0.34,
          transparent: true,
          opacity: 0.92
        }),
        foam: new THREE.MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0.78,
          depthWrite: false
        }),
        arrowDry: new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.58 }),
        arrowFlow: new THREE.MeshBasicMaterial({
          color: 0xe0fbff,
          transparent: true,
          opacity: 0.94,
          depthWrite: false
        })
      },
      geometry: {
        box: new THREE.BoxGeometry(1, 1, 1),
        pebble: new THREE.DodecahedronGeometry(0.04, 0),
        arrow: arrowSpec.geo
      },
      arrowConeFallback: arrowSpec.coneFallback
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

  function resolveCanalFlowing(prop, runtime) {
    const town = runtime?.liveState?.town
      || runtime?.simState?.town
      || runtime?.mission?.town
      || prop?.town
      || null;
    const gateId = prop?.gateId || town?.requireWaterGate || null;
    const gates = prop?.gates || runtime?.liveState?.gates || runtime?.simState?.gates || null;
    const flowing = prop?.flowing !== undefined
      ? Boolean(prop.flowing)
      : Boolean(gateId && gates?.[gateId]);
    return { gateId, flowing };
  }

  /**
   * Build a 3D stone irrigation canal segment that shows dry pebbles until its water gate opens.
   */
  root.CodeQuestWorldProps.register("canal", function buildCanal(ctx, prop, runtime) {
    const { THREE } = ctx;
    const assets = ensureAssets(THREE);
    const mat = ctx.materials || {};
    const addPart = typeof ctx.part === "function"
      ? ctx.part
      : (g, geo, m, s, p, r, sh) => defaultPart(THREE, g, geo, m, s, p, r, sh);
    const addAmbient = typeof ctx.addAmbient === "function" ? ctx.addAmbient : () => {};

    const bankStone = mat.stone || assets.materials.bankStone;
    const bankDark = mat.stoneDark || assets.materials.bankDark;
    const { gateId, flowing } = resolveCanalFlowing(prop, runtime);
    const rawFlowDir = prop?.flowDir;
    const flowDir = Object.prototype.hasOwnProperty.call(FLOW_ROTATIONS, rawFlowDir) ? rawFlowDir : null;

    const group = new THREE.Group();
    group.userData.kind = "canal";
    group.userData.gateId = gateId;
    group.userData.canalFlowing = flowing;
    group.userData.flowDir = flowDir;

    const channel = new THREE.Group();
    if (!prop?.facing) {
      if (prop?.axis === "z") {
        channel.rotation.y = Math.PI / 2;
      } else if (!prop?.axis && flowDir) {
        channel.rotation.y = FLOW_ROTATIONS[flowDir];
      }
    }
    group.add(channel);

    // Channel floor and left/right stone banks aligned to tile spacing (0.78)
    addPart(channel, assets.geometry.box, assets.materials.dryBed, [0.78, 0.05, 0.52], [0, -0.02, 0]);
    addPart(channel, assets.geometry.box, bankDark, [0.78, 0.14, 0.12], [0, 0.0, -0.28]);
    addPart(channel, assets.geometry.box, bankDark, [0.78, 0.14, 0.12], [0, 0.0, 0.28]);
    addPart(channel, assets.geometry.box, bankStone, [0.78, 0.04, 0.135], [0, 0.075, -0.28]);
    addPart(channel, assets.geometry.box, bankStone, [0.78, 0.04, 0.135], [0, 0.075, 0.28]);

    if (!flowing) {
      const pebbles = [
        [-0.22, 0.015, -0.09, 1.0, 0.55, 0.9],
        [-0.08, 0.014, 0.08, 0.85, 0.5, 0.8],
        [0.06, 0.016, -0.04, 1.1, 0.6, 1.0],
        [0.19, 0.015, 0.09, 0.9, 0.5, 0.85],
        [-0.14, 0.014, 0.01, 0.75, 0.45, 0.75]
      ];
      pebbles.forEach(([px, py, pz, sx, sy, sz], index) => {
        addPart(
          channel,
          assets.geometry.pebble,
          assets.materials.pebble,
          [sx, sy, sz],
          [px, py, pz],
          [0.1, index * 0.7, 0.08],
          false
        );
      });
    } else {
      // Open gate: glowing blue water slab + flowing white surface ripples along local +X
      addPart(channel, assets.geometry.box, assets.materials.waterFlow, [0.78, 0.05, 0.44], [0, 0.025, 0], [0, 0, 0], false);

      for (let i = 0; i < 3; i += 1) {
        const zOffset = (i - 1) * 0.11;
        const ripple = addPart(
          channel,
          assets.geometry.box,
          assets.materials.foam,
          [0.18, 0.01, 0.028],
          [(i - 1) * 0.18, 0.054, zOffset],
          [0, 0, 0],
          false
        );
        addAmbient(ripple, (obj, _base, t) => {
          const span = 0.54;
          const shifted = ((t * 0.45 + i * (span / 3)) % span) - span / 2;
          obj.position.x = shifted;
        });
      }
    }

    if (flowDir) {
      const arrowScale = assets.arrowConeFallback ? [0.18, 1, 1] : [1, 1, 1];
      const arrowRot = assets.arrowConeFallback ? [0, 0, -Math.PI / 2] : [0, 0, 0];
      const arrowMesh = addPart(
        channel,
        assets.geometry.arrow,
        flowing ? assets.materials.arrowFlow : assets.materials.arrowDry,
        arrowScale,
        [0, flowing ? 0.057 : 0.022, 0],
        arrowRot,
        false
      );
      arrowMesh.userData.role = "flow-arrow";
    }

    return group;
  });
})(typeof globalThis !== "undefined" ? globalThis : window);

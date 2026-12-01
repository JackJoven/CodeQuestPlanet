// 归属工单：01（v2.3 跨河木板桥道具：plank-bridge）
(function (root) {
  "use strict";

  let cached = null;
  let cachedThree = null;

  function ensureAssets(THREE) {
    if (cached && cachedThree === THREE) return cached;
    cachedThree = THREE;
    cached = {
      materials: {
        plankLight: new THREE.MeshStandardMaterial({ color: 0xd99b56, roughness: 0.72 }),
        plankWarm: new THREE.MeshStandardMaterial({ color: 0xc5833f, roughness: 0.75 }),
        woodDark: new THREE.MeshStandardMaterial({ color: 0x8a5228, roughness: 0.82 })
      },
      geometry: {
        box: new THREE.BoxGeometry(1, 1, 1),
        post: new THREE.CylinderGeometry(0.032, 0.038, 0.42, 10)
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

  /**
   * Build a warm timber plank bridge with four corner pilings and low side railings.
   */
  root.CodeQuestWorldProps.register("plank-bridge", function buildPlankBridge(ctx, prop) {
    const { THREE } = ctx;
    const assets = ensureAssets(THREE);
    const mat = ctx.materials || {};
    const addPart = typeof ctx.part === "function"
      ? ctx.part
      : (g, geo, m, s, p, r, sh) => defaultPart(THREE, g, geo, m, s, p, r, sh);

    const plankA = mat.wood || assets.materials.plankLight;
    const plankB = assets.materials.plankWarm;
    const darkWood = mat.woodDark || assets.materials.woodDark;

    const group = new THREE.Group();
    group.userData.kind = "plank-bridge";

    const span = new THREE.Group();
    if (!prop?.facing && prop?.axis === "z") {
      span.rotation.y = Math.PI / 2;
    }
    group.add(span);

    // Longitudinal beams under the planks
    [-0.20, 0.20].forEach((z) => {
      addPart(span, assets.geometry.box, darkWood, [0.78, 0.036, 0.058], [0, 0.002, z]);
    });

    // 6 warm wooden planks flush with walkable surface
    const plankCount = 6;
    for (let i = 0; i < plankCount; i += 1) {
      const px = -0.325 + i * 0.13;
      const yLift = i % 2 === 0 ? 0.026 : 0.024;
      addPart(span, assets.geometry.box, i % 2 === 0 ? plankA : plankB, [0.112, 0.026, 0.56], [px, yLift, 0]);
    }

    // Four corner posts extending down into water and up to low railings
    [
      [-0.31, -0.28],
      [0.31, -0.28],
      [-0.31, 0.28],
      [0.31, 0.28]
    ].forEach(([px, pz]) => {
      addPart(span, assets.geometry.post, darkWood, [1, 1, 1], [px, -0.025, pz]);
      addPart(span, assets.geometry.box, plankA, [0.072, 0.022, 0.072], [px, 0.19, pz]);
    });

    // Low side handrails along both sides (leaving X ends open for walking)
    [-0.28, 0.28].forEach((pz) => {
      addPart(span, assets.geometry.box, plankA, [0.66, 0.026, 0.032], [0, 0.14, pz]);
    });

    return group;
  });
})(typeof globalThis !== "undefined" ? globalThis : window);

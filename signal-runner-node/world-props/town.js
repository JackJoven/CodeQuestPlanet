// Toy-town decorative and base world props migrated from world-scene.js (工单 02).
(function (root) {
  "use strict";

  const Props = root.CodeQuestWorldProps;

  function addPineTree(ctx, parent, x, z, scale = 1) {
    const { THREE, geometry, materials } = ctx;
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    group.scale.setScalar(scale);
    const trunk = new THREE.Mesh(geometry.treeTrunk, materials.trunk);
    trunk.position.y = 0.12;
    trunk.scale.set(0.8, 0.7, 0.8);
    trunk.castShadow = true;
    group.add(trunk);
    [[0.3, 1], [0.48, 0.78], [0.64, 0.56]].forEach(([y, s], index) => {
      const cone = new THREE.Mesh(geometry.pineCone, index % 2 ? materials.pineDark : materials.pine);
      cone.position.y = y;
      cone.scale.setScalar(s);
      cone.castShadow = true;
      group.add(cone);
    });
    parent.add(group);
  }

  function buildHouse(ctx, roofMaterial) {
    const { THREE, geometry, materials, part } = ctx;
    const g = new THREE.Group();
    part(g, geometry.box, materials.wallCream, [0.34, 0.26, 0.3], [0, 0.13, 0]);
    part(g, geometry.roof, roofMaterial, [0.42, 0.34, 0.4], [0, 0.26, 0]);
    part(g, geometry.box, materials.woodDark, [0.08, 0.14, 0.02], [0.06, 0.07, 0.155]);
    part(g, geometry.box, materials.roofBlue, [0.07, 0.07, 0.02], [-0.09, 0.15, 0.155], [0, 0, 0], false);
    part(g, geometry.box, materials.stoneDark, [0.06, 0.14, 0.06], [-0.1, 0.42, -0.06]);
    return g;
  }

  function buildKeep(ctx, isCastle) {
    const { THREE, geometry, materials, part } = ctx;
    const g = new THREE.Group();
    const tall = isCastle ? 0.56 : 0.36;
    part(g, geometry.box, materials.stone, [0.34, tall, 0.34], [0, tall / 2, 0]);
    part(g, geometry.box, materials.stoneDark, [0.4, 0.08, 0.4], [0, tall + 0.03, 0]);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) =>
      part(g, geometry.box, materials.stone, [0.1, 0.1, 0.1], [sx * 0.15, tall + 0.12, sz * 0.15]));
    part(g, geometry.box, materials.roofBlue, [0.1, 0.16, 0.02], [0, 0.08, 0.172]);
    if (!isCastle) {
      part(g, geometry.cylinder, materials.cannon, [0.17, 0.32, 0.17], [0, tall + 0.2, 0.04], [Math.PI / 2.6, 0, 0]);
      part(g, geometry.disc, materials.cannonDark, [0.15, 0.15, 0.15], [0, tall + 0.27, 0.19], [-Math.PI / 2.6 + Math.PI / 2 - Math.PI, 0, 0], false);
    } else {
      part(g, geometry.box, materials.wood, [0.03, 0.42, 0.03], [0.2, 0.21, 0.14]);
      part(g, geometry.box, materials.wood, [0.03, 0.42, 0.03], [0.2, 0.21, 0.04]);
      for (let i = 0; i < 4; i += 1) {
        part(g, geometry.box, materials.wood, [0.02, 0.02, 0.1], [0.2, 0.06 + i * 0.1, 0.09], [0, 0, 0], false);
      }
    }
    return g;
  }

  Props.register("house", (ctx) => buildHouse(ctx, ctx.materials.roofOrange));
  Props.register("house-blue", (ctx) => buildHouse(ctx, ctx.materials.roofBlue));
  Props.register("cannon", (ctx) => buildKeep(ctx, false));
  Props.register("castle", (ctx) => buildKeep(ctx, true));

  Props.register("stall", (ctx) => {
    const { THREE, geometry, materials, part } = ctx;
    const g = new THREE.Group();
    part(g, geometry.box, materials.wood, [0.42, 0.14, 0.22], [0, 0.07, 0.04]);
    [[-0.19, -0.1], [0.19, -0.1], [-0.19, 0.13], [0.19, 0.13]].forEach(([x, z]) =>
      part(g, geometry.box, materials.woodDark, [0.03, 0.34, 0.03], [x, 0.17, z]));
    part(g, geometry.box, materials.awning, [0.5, 0.04, 0.34], [0, 0.37, 0.02], [0.22, 0, 0]);
    [[-0.12, materials.produceGreen], [0, materials.produceOrange], [0.12, materials.produceGreen]].forEach(([x, m]) =>
      part(g, geometry.ball, m, [0.08, 0.08, 0.08], [x, 0.17, 0.08]));
    part(g, geometry.box, materials.crate, [0.12, 0.12, 0.12], [0.3, 0.06, 0.12]);
    return g;
  });

  Props.register("field", (ctx) => {
    const { THREE, geometry, materials, part } = ctx;
    const g = new THREE.Group();
    [[-0.15, -0.15], [0.15, -0.15], [-0.15, 0.15], [0.15, 0.15]].forEach(([x, z], i) =>
      part(g, geometry.box, i % 3 ? materials.field : materials.fieldDark, [0.27, 0.05, 0.27], [x, 0.025, z]));
    part(g, geometry.box, materials.crate, [0.1, 0.1, 0.1], [0.24, 0.1, 0.24]);
    return g;
  });

  Props.register("target", (ctx) => {
    const { THREE, geometry, materials, part } = ctx;
    const g = new THREE.Group();
    part(g, geometry.box, materials.woodDark, [0.03, 0.3, 0.03], [-0.07, 0.15, -0.03], [0.15, 0, 0]);
    part(g, geometry.box, materials.woodDark, [0.03, 0.3, 0.03], [0.07, 0.15, -0.03], [0.15, 0, 0]);
    part(g, geometry.cylinder, materials.padBase, [0.32, 0.03, 0.32], [0, 0.28, 0], [Math.PI / 2 - 0.15, 0, 0]);
    part(g, geometry.disc, materials.targetFace, [0.3, 0.3, 0.3], [0, 0.28, 0.018], [-0.15, 0, 0], false);
    return g;
  });

  Props.register("crates", (ctx) => {
    const { THREE, geometry, materials, part } = ctx;
    const g = new THREE.Group();
    part(g, geometry.box, materials.crate, [0.22, 0.22, 0.22], [-0.06, 0.11, 0]);
    part(g, geometry.box, materials.crate, [0.16, 0.16, 0.16], [0.14, 0.08, 0.08], [0, 0.4, 0]);
    part(g, geometry.box, materials.crate, [0.14, 0.14, 0.14], [-0.05, 0.29, 0.01], [0, 0.3, 0]);
    return g;
  });

  Props.register("pines", (ctx) => {
    const { THREE } = ctx;
    const g = new THREE.Group();
    addPineTree(ctx, g, -0.12, -0.06, 0.95);
    addPineTree(ctx, g, 0.12, 0.08, 0.8);
    addPineTree(ctx, g, 0.02, -0.18, 0.7);
    return g;
  });
})(typeof globalThis !== "undefined" ? globalThis : window);

// 归属工单：14（家园岛 3D 小镇展示，只读掌握状态，不进行 DOM 访问）
(function (root) {
  "use strict";

  function makeRoofGeometry(THREE) {
    if (typeof THREE.Shape === "function" && typeof THREE.ExtrudeGeometry === "function") {
      const shape = new THREE.Shape();
      shape.moveTo(-0.5, 0);
      shape.lineTo(0.5, 0);
      shape.lineTo(0, 0.6);
      shape.closePath();
      const roof = new THREE.ExtrudeGeometry(shape, {
        depth: 1,
        bevelEnabled: true,
        bevelSize: 0.04,
        bevelThickness: 0.04,
        bevelSegments: 2
      });
      if (typeof roof.translate === "function") roof.translate(0, 0, -0.5);
      if (typeof roof.rotateY === "function") roof.rotateY(Math.PI / 2);
      if (typeof roof.computeVertexNormals === "function") roof.computeVertexNormals();
      return roof;
    }
    return new THREE.BoxGeometry(1, 0.6, 1);
  }

  function makeRoundedSlab(THREE, width, height, depth) {
    if (typeof THREE.Shape === "function" && typeof THREE.ExtrudeGeometry === "function") {
      const hw = width / 2;
      const hd = depth / 2;
      const r = Math.min(0.18, hw * 0.2, hd * 0.2);
      const shape = new THREE.Shape();
      shape.moveTo(-hw + r, -hd);
      shape.lineTo(hw - r, -hd);
      if (typeof shape.quadraticCurveTo === "function") {
        shape.quadraticCurveTo(hw, -hd, hw, -hd + r);
        shape.lineTo(hw, hd - r);
        shape.quadraticCurveTo(hw, hd, hw - r, hd);
        shape.lineTo(-hw + r, hd);
        shape.quadraticCurveTo(-hw, hd, -hw, hd - r);
        shape.lineTo(-hw, -hd + r);
        shape.quadraticCurveTo(-hw, -hd, -hw + r, -hd);
      } else {
        shape.lineTo(hw, -hd);
        shape.lineTo(hw, hd);
        shape.lineTo(-hw, hd);
      }
      shape.closePath();
      const geo = new THREE.ExtrudeGeometry(shape, {
        depth: height,
        bevelEnabled: true,
        bevelSize: 0.03,
        bevelThickness: 0.03,
        bevelSegments: 2
      });
      if (typeof geo.rotateX === "function") geo.rotateX(-Math.PI / 2);
      if (typeof geo.translate === "function") geo.translate(0, -height / 2, 0);
      if (typeof geo.computeVertexNormals === "function") geo.computeVertexNormals();
      return geo;
    }
    return new THREE.BoxGeometry(width, height, depth);
  }

  function createIslandAssets(THREE) {
    const StdMat = THREE.MeshStandardMaterial;
    const ToyMat = THREE.MeshPhysicalMaterial || StdMat;
    const BasicMat = THREE.MeshBasicMaterial || StdMat;

    const geometries = {
      plinthBase: makeRoundedSlab(THREE, 8.2, 0.28, 7.6),
      plinthRim: makeRoundedSlab(THREE, 8.38, 0.14, 7.78),
      districtPad: makeRoundedSlab(THREE, 2.38, 0.07, 3.24),
      box: new THREE.BoxGeometry(1, 1, 1),
      roof: makeRoofGeometry(THREE),
      cylinder: new THREE.CylinderGeometry(0.5, 0.5, 1, 18),
      disc: typeof THREE.CircleGeometry === "function"
        ? new THREE.CircleGeometry(0.5, 24)
        : new THREE.CylinderGeometry(0.5, 0.5, 0.02, 20),
      ball: new THREE.SphereGeometry(0.5, 12, 10),
      treeTrunk: new THREE.CylinderGeometry(0.045, 0.06, 0.32, 7),
      pineCone: typeof THREE.ConeGeometry === "function"
        ? new THREE.ConeGeometry(0.2, 0.3, 10)
        : new THREE.CylinderGeometry(0.02, 0.2, 0.3, 10),
      gem: typeof THREE.OctahedronGeometry === "function"
        ? new THREE.OctahedronGeometry(0.26, 0)
        : new THREE.BoxGeometry(0.32, 0.32, 0.32),
      lockShackle: typeof THREE.TorusGeometry === "function"
        ? new THREE.TorusGeometry(0.055, 0.016, 8, 16, Math.PI)
        : new THREE.BoxGeometry(0.11, 0.06, 0.03),
      highlightRing: typeof THREE.TorusGeometry === "function"
        ? new THREE.TorusGeometry(0.29, 0.024, 8, 28)
        : new THREE.CylinderGeometry(0.3, 0.3, 0.02, 24)
    };

    const materials = {
      plinthWhite: new ToyMat({ color: 0xfbf7ef, roughness: 0.55, clearcoat: 0.14 }),
      plinthRim: new StdMat({ color: 0xdce6f5, roughness: 0.65 }),
      districtSurface: new StdMat({ color: 0xf2f6fd, roughness: 0.72 }),
      pathStone: new StdMat({ color: 0xe2e8f4, roughness: 0.8 }),
      plotPadBuilt: new StdMat({ color: 0xdcf7e4, roughness: 0.68 }),
      plotPadScaffold: new StdMat({ color: 0xfff1d6, roughness: 0.72 }),
      plotPadLocked: new StdMat({ color: 0xe6ecf7, roughness: 0.8 }),
      lockBody: new ToyMat({ color: 0x8b9bb8, roughness: 0.45, metalness: 0.25 }),
      lockShackle: new ToyMat({ color: 0xc5d0e3, roughness: 0.35, metalness: 0.4 }),
      landmarkDaisLocked: new StdMat({ color: 0xe1e8f5, roughness: 0.75 }),
      landmarkDaisBuilt: new ToyMat({ color: 0xffe8a3, roughness: 0.48, clearcoat: 0.2 }),
      scaffoldWood: new StdMat({ color: 0xd99b56, roughness: 0.75 }),
      scaffoldDark: new StdMat({ color: 0x99602b, roughness: 0.8 }),
      scaffoldFlag: new StdMat({ color: 0xf59e0b, roughness: 0.45 }),
      highlight: new BasicMat({ color: 0x38bdf8, transparent: true, opacity: 0.9 }),
      wallCream: new ToyMat({ color: 0xfbe8c4, roughness: 0.6 }),
      roofOrange: new ToyMat({ color: 0xe5843c, roughness: 0.5 }),
      roofBlue: new ToyMat({ color: 0x5aa7e6, roughness: 0.5 }),
      stone: new ToyMat({ color: 0xf1d9a6, roughness: 0.62 }),
      stoneDark: new ToyMat({ color: 0xd8b67c, roughness: 0.65 }),
      wood: new StdMat({ color: 0xc98a4b, roughness: 0.76 }),
      woodDark: new StdMat({ color: 0x8f5a2f, roughness: 0.8 }),
      cannon: new ToyMat({ color: 0x8e93b8, roughness: 0.35, metalness: 0.2 }),
      cannonDark: new StdMat({ color: 0x2f3354, roughness: 0.6 }),
      awning: new StdMat({ color: 0x5aa9f0, roughness: 0.55 }),
      targetFace: new StdMat({ color: 0xff5a5f, roughness: 0.58 }),
      crate: new StdMat({ color: 0xd9a15f, roughness: 0.74 }),
      field: new ToyMat({ color: 0xf7cc4f, roughness: 0.6 }),
      fieldDark: new ToyMat({ color: 0xeab43c, roughness: 0.6 }),
      produceGreen: new ToyMat({ color: 0x6fcf4a, roughness: 0.5 }),
      produceOrange: new ToyMat({ color: 0xff9a3c, roughness: 0.5 }),
      gold: new ToyMat({ color: 0xffc93c, roughness: 0.32, metalness: 0.25 }),
      pine: new ToyMat({ color: 0x3fbf5a, roughness: 0.55 }),
      pineDark: new ToyMat({ color: 0x2b9a4b, roughness: 0.55 }),
      trunk: new StdMat({ color: 0xa8683a, roughness: 0.7 }),
      padBase: new ToyMat({ color: 0xfff6e6, roughness: 0.5 })
    };

    const districtAccents = [0x5cd3ff, 0xffb84a, 0xbd8cff, 0x62e5b3, 0xff78c8, 0xffe16a].map(
      (color) => new StdMat({ color, roughness: 0.45 })
    );

    return {
      geometries,
      materials,
      districtAccents,
      allGeometries: Object.values(geometries),
      allMaterials: [...Object.values(materials), ...districtAccents]
    };
  }

  function addPart(THREE, group, geo, material, scale, position, rotation = [0, 0, 0], shadow = true) {
    const mesh = new THREE.Mesh(geo, material);
    mesh.scale.set(...scale);
    mesh.position.set(...position);
    mesh.rotation.set(...rotation);
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  }

  function defaultHeadingFor(dir) {
    if (dir === "N") return Math.PI / 2;
    if (dir === "W") return Math.PI;
    if (dir === "S") return -Math.PI / 2;
    return 0;
  }

  function createPropContext(THREE, assets, ambientUpdaters) {
    const part = (group, geo, material, scale, position, rotation = [0, 0, 0], shadow = true) =>
      addPart(THREE, group, geo, material, scale, position, rotation, shadow);

    const addAmbient = (obj, fn) => {
      if (!obj || typeof fn !== "function") return;
      ambientUpdaters.push({
        obj,
        fn,
        base: {
          x: obj.position?.x || 0,
          y: obj.position?.y || 0,
          z: obj.position?.z || 0,
          rx: obj.rotation?.x || 0,
          ry: obj.rotation?.y || 0,
          rz: obj.rotation?.z || 0
        }
      });
    };

    return {
      THREE,
      materials: assets.materials,
      geometry: assets.geometries,
      part,
      addAmbient,
      spacing: 0.78,
      terrainLift: () => 0,
      headingFor: (dxOrDir, dy = 0) =>
        typeof dxOrDir === "string"
          ? defaultHeadingFor(dxOrDir)
          : Math.atan2(-Number(dy || 0), Number(dxOrDir || 0))
    };
  }

  function tagInteractive(node, target) {
    if (!node) return;
    if (!node.userData) node.userData = {};
    node.userData.interactiveTarget = target;
    if (Array.isArray(node.children)) {
      for (const child of node.children) tagInteractive(child, target);
    }
  }

  function buildLockedMarker(THREE, assets, large = false) {
    const g = new THREE.Group();
    const s = large ? 1.45 : 1;
    addPart(THREE, g, assets.geometries.box, assets.materials.lockBody, [0.16 * s, 0.13 * s, 0.08 * s], [0, 0.095 * s, 0]);
    const shackle = addPart(
      THREE,
      g,
      assets.geometries.lockShackle,
      assets.materials.lockShackle,
      [s, s, s],
      [0, 0.16 * s, 0],
      [0, 0, 0],
      false
    );
    shackle.userData.role = "lock-shackle";
    return g;
  }

  function buildScaffoldingFrame(THREE, assets) {
    const g = new THREE.Group();
    g.userData.role = "scaffolding-frame";
    const corners = [
      [-0.14, -0.13],
      [0.14, -0.13],
      [-0.14, 0.13],
      [0.14, 0.13]
    ];
    for (const [cx, cz] of corners) {
      addPart(THREE, g, assets.geometries.box, assets.materials.scaffoldDark, [0.026, 0.24, 0.026], [cx, 0.12, cz]);
    }
    addPart(THREE, g, assets.geometries.box, assets.materials.scaffoldWood, [0.31, 0.024, 0.024], [0, 0.22, -0.13]);
    addPart(THREE, g, assets.geometries.box, assets.materials.scaffoldWood, [0.31, 0.024, 0.024], [0, 0.22, 0.13]);
    addPart(THREE, g, assets.geometries.box, assets.materials.scaffoldWood, [0.024, 0.024, 0.28], [-0.14, 0.22, 0]);
    addPart(THREE, g, assets.geometries.box, assets.materials.scaffoldWood, [0.024, 0.024, 0.28], [0.14, 0.22, 0]);
    addPart(THREE, g, assets.geometries.box, assets.materials.scaffoldWood, [0.32, 0.02, 0.02], [0, 0.12, 0.13], [0, 0, 0.62]);
    addPart(THREE, g, assets.geometries.box, assets.materials.scaffoldFlag, [0.09, 0.055, 0.018], [0.10, 0.26, 0.13], [0, 0, 0], false);
    return g;
  }

  function buildFallbackCottage(THREE, assets) {
    const g = new THREE.Group();
    addPart(THREE, g, assets.geometries.box, assets.materials.wallCream, [0.32, 0.24, 0.28], [0, 0.12, 0]);
    addPart(THREE, g, assets.geometries.roof, assets.materials.roofOrange, [0.4, 0.3, 0.38], [0, 0.24, 0]);
    return g;
  }

  function buildNamedProp(kind, propCtx, propArg, runtime, THREE, assets) {
    const Props = root.CodeQuestWorldProps;
    let built = Props?.build ? Props.build(kind, propCtx, propArg, runtime) : null;
    if (!built && kind !== "house" && Props?.build) {
      built = Props.build("house", propCtx, {}, runtime);
    }
    if (!built) {
      built = buildFallbackCottage(THREE, assets);
    }
    return built;
  }

  function buildHomeIsland(ctx, prop, runtime) {
    const THREE = ctx?.THREE;
    if (!THREE || !THREE.Group || !THREE.Mesh) return null;

    const layout = prop?.layout || runtime?.layout || null;
    if (!layout || !Array.isArray(layout.districts)) return null;

    const assets = createIslandAssets(THREE);
    const ambientUpdaters = [];
    const propCtx = createPropContext(THREE, assets, ambientUpdaters);
    const propRuntime = {
      simState: { completed: true, collected: new Set(), town: { plots: [{ state: "seeded" }] } },
      mission: { required: 3 }
    };

    const island = new THREE.Group();
    island.userData = {
      kind: "home-island",
      ambientUpdaters,
      plotNodes: new Map(),
      landmarkNodes: new Map(),
      ownedDisposables: {
        geometries: assets.allGeometries,
        materials: assets.allMaterials
      }
    };

    // Clean white/cream square plinth + soft rim + central garden cross paths
    const rim = addPart(THREE, island, assets.geometries.plinthRim, assets.materials.plinthRim, [1, 1, 1], [0, -0.1, 0], [0, 0, 0], false);
    rim.userData.role = "plinth-rim";
    const plinth = addPart(THREE, island, assets.geometries.plinthBase, assets.materials.plinthWhite, [1, 1, 1], [0, 0, 0], [0, 0, 0], false);
    plinth.userData.role = "plinth-base";

    const topY = 0.17;
    addPart(THREE, island, assets.geometries.box, assets.materials.pathStone, [7.6, 0.02, 0.24], [0, topY, 0], [0, 0, 0], false);
    addPart(THREE, island, assets.geometries.box, assets.materials.pathStone, [0.18, 0.02, 6.9], [-1.32, topY, 0], [0, 0, 0], false);
    addPart(THREE, island, assets.geometries.box, assets.materials.pathStone, [0.18, 0.02, 6.9], [1.32, topY, 0], [0, 0, 0], false);

    const colCenters = [-2.64, 0, 2.64];
    const rowCenters = [-1.84, 1.84];
    const plotXOffsets = [-0.81, -0.27, 0.27, 0.81];
    const plotZOffsets = [0.06, 0.94];

    layout.districts.slice(0, 6).forEach((district, dIndex) => {
      const col = dIndex % 3;
      const row = Math.floor(dIndex / 3);
      const dx = colCenters[col];
      const dz = rowCenters[row];

      const districtGroup = new THREE.Group();
      districtGroup.position.set(dx, topY, dz);
      districtGroup.userData = {
        role: "home-island-district",
        districtId: district.id,
        districtIndex: dIndex
      };

      // District surface pad + color stripe accent
      addPart(THREE, districtGroup, assets.geometries.districtPad, assets.materials.districtSurface, [1, 1, 1], [0, 0.035, 0], [0, 0, 0], false);
      addPart(THREE, districtGroup, assets.geometries.box, assets.districtAccents[dIndex % assets.districtAccents.length], [2.2, 0.025, 0.08], [0, 0.08, -1.52], [0, 0, 0], false);

      // 8 lesson plots (4 × 2 inside the district)
      const plots = Array.isArray(district.plots) ? district.plots : [];
      plots.slice(0, 8).forEach((plot, pIndex) => {
        const px = plotXOffsets[pIndex % 4];
        const pz = plotZOffsets[Math.floor(pIndex / 4)];
        const plotGroup = new THREE.Group();
        plotGroup.position.set(px, 0.075, pz);
        plotGroup.userData = {
          role: "home-island-plot",
          plotNo: plot.no,
          lessonId: plot.lessonId,
          status: plot.status,
          readout: plot.readout
        };

        const padMat = plot.status === "built"
          ? assets.materials.plotPadBuilt
          : plot.status === "scaffolding"
            ? assets.materials.plotPadScaffold
            : assets.materials.plotPadLocked;
        addPart(THREE, plotGroup, assets.geometries.box, padMat, [0.46, 0.036, 0.46], [0, 0.018, 0]);

        if (plot.status === "built") {
          const propArg = {
            ...(plot.propOptions || {}),
            at: { x: 0, y: 0 },
            facing: "S"
          };
          const model = buildNamedProp(plot.kind, propCtx, propArg, propRuntime, THREE, assets);
          model.scale.setScalar(0.62);
          model.position.set(0, 0.036, 0);
          plotGroup.add(model);
        } else if (plot.status === "scaffolding") {
          const scaffold = buildScaffoldingFrame(THREE, assets);
          scaffold.position.set(0, 0.036, 0);
          plotGroup.add(scaffold);
        } else {
          const lock = buildLockedMarker(THREE, assets, false);
          lock.position.set(0, 0.036, 0);
          plotGroup.add(lock);
        }

        tagInteractive(plotGroup, plotGroup);
        districtGroup.add(plotGroup);
        island.userData.plotNodes.set(plot.no, plotGroup);
      });

      // 1 Stage Landmark slot at the back-center of the district
      const lm = district.landmark;
      if (lm) {
        const lmGroup = new THREE.Group();
        lmGroup.position.set(0, 0.075, -0.96);
        lmGroup.userData = {
          role: "home-island-landmark",
          landmarkId: lm.id,
          unlockBy: lm.unlockBy,
          status: lm.status,
          readout: lm.readout
        };

        const daisMat = lm.status === "built"
          ? assets.materials.landmarkDaisBuilt
          : assets.materials.landmarkDaisLocked;
        addPart(THREE, lmGroup, assets.geometries.box, daisMat, [0.84, 0.06, 0.72], [0, 0.03, 0]);

        if (lm.status === "built") {
          const propArg = {
            ...(lm.propOptions || {}),
            at: { x: 0, y: 0 },
            facing: "S"
          };
          const model = buildNamedProp(lm.kind, propCtx, propArg, propRuntime, THREE, assets);
          model.scale.setScalar(0.84);
          model.position.set(0, 0.06, 0);
          lmGroup.add(model);
        } else {
          const lock = buildLockedMarker(THREE, assets, true);
          lock.position.set(0, 0.06, 0);
          lmGroup.add(lock);
        }

        tagInteractive(lmGroup, lmGroup);
        districtGroup.add(lmGroup);
        island.userData.landmarkNodes.set(lm.id, lmGroup);
      }

      island.add(districtGroup);
    });

    // Hover/focus highlight ring
    const ring = new THREE.Mesh(assets.geometries.highlightRing, assets.materials.highlight);
    ring.rotation.x = -Math.PI / 2;
    ring.visible = false;
    ring.userData = { role: "home-island-highlight" };
    island.add(ring);
    island.userData.highlightRing = ring;

    return island;
  }

  root.CodeQuestWorldProps.register("home-island", buildHomeIsland);
})(typeof globalThis !== "undefined" ? globalThis : window);

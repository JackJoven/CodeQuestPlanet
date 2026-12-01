// 归属工单：13（阶段 5 仓库木箱：warehouse-crate）
(function (root) {
  "use strict";

  const assetCache = new WeakMap();

  function ensureAssets(THREE) {
    let cached = assetCache.get(THREE);
    if (cached) return cached;

    const StdMat = THREE.MeshStandardMaterial;
    const ToyMat = THREE.MeshPhysicalMaterial || StdMat;
    const BasicMat = THREE.MeshBasicMaterial || StdMat;
    const hasOcta = typeof THREE.OctahedronGeometry === "function";
    const hasTorus = typeof THREE.TorusGeometry === "function";

    cached = {
      materials: {
        plank: new StdMat({ color: 0xd9a15f, roughness: 0.72 }),
        plankActive: new ToyMat({
          color: 0xf4c46a,
          roughness: 0.42,
          clearcoat: 0.3,
          emissive: 0x8a5800,
          emissiveIntensity: 0.28
        }),
        plankSpoiled: new StdMat({ color: 0x8f746c, roughness: 0.84 }),
        frame: new StdMat({ color: 0x9c602c, roughness: 0.78 }),
        frameActive: new ToyMat({
          color: 0xffc93c,
          roughness: 0.32,
          clearcoat: 0.6,
          emissive: 0xb07500,
          emissiveIntensity: 0.36
        }),
        frameSpoiled: new StdMat({ color: 0x5c3e52, roughness: 0.84 }),
        activePad: new BasicMat({
          color: 0xffd166,
          transparent: true,
          opacity: 0.46,
          depthWrite: false
        }),
        nestPad: new StdMat({ color: 0xefe0ba, roughness: 0.86 }),
        plaqueBacking: new StdMat({ color: 0x3b2618, roughness: 0.82 }),
        valueBar: new ToyMat({
          color: 0x52b7ff,
          roughness: 0.3,
          clearcoat: 0.4,
          emissive: 0x0c4a6e,
          emissiveIntensity: 0.22
        }),
        valueBarActive: new ToyMat({
          color: 0xffe45e,
          roughness: 0.24,
          clearcoat: 0.6,
          emissive: 0xb45309,
          emissiveIntensity: 0.38
        }),
        valueBarSpoiled: new StdMat({ color: 0x9d7aa8, roughness: 0.7 }),
        valueCrownPip: new ToyMat({
          color: 0xffcf40,
          roughness: 0.26,
          clearcoat: 0.55,
          emissive: 0xb07500,
          emissiveIntensity: 0.34
        }),
        appleRed: new ToyMat({ color: 0xeb3b48, roughness: 0.34, clearcoat: 0.55 }),
        appleShine: new BasicMat({
          color: 0xffc2c7,
          transparent: true,
          opacity: 0.8,
          depthWrite: false
        }),
        appleStem: new StdMat({ color: 0x6e4220, roughness: 0.82 }),
        appleLeaf: new StdMat({ color: 0x52c442, roughness: 0.55 }),
        spoiledPurple: new StdMat({ color: 0x4c1d63, roughness: 0.78 }),
        spoiledSpot: new StdMat({ color: 0x2c0e3d, roughness: 0.86 }),
        starGold: new ToyMat({
          color: 0xffe45e,
          roughness: 0.22,
          metalness: 0.25,
          clearcoat: 0.8,
          emissive: 0xffb703,
          emissiveIntensity: 0.72
        }),
        starHalo: new BasicMat({
          color: 0xfff099,
          transparent: true,
          opacity: 0.45,
          depthWrite: false
        })
      },
      geometry: {
        box: new THREE.BoxGeometry(1, 1, 1),
        sphere: new THREE.SphereGeometry(0.5, 12, 10),
        cylinder: new THREE.CylinderGeometry(0.5, 0.5, 1, 12),
        star: hasOcta
          ? new THREE.OctahedronGeometry(0.5, 0)
          : new THREE.BoxGeometry(0.75, 0.75, 0.75),
        ring: hasTorus
          ? new THREE.TorusGeometry(0.5, 0.08, 8, 24)
          : new THREE.CylinderGeometry(0.5, 0.5, 0.08, 16)
      },
      hasTorus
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

  function resolveValueSpec(rawValue) {
    if (rawValue === undefined || rawValue === null) return null;
    const candidate = Array.isArray(rawValue) ? rawValue[0] : rawValue;
    const numeric = typeof candidate === "boolean" ? NaN : Number(candidate);
    if (Number.isFinite(numeric)) {
      const clamped = Math.max(0, Math.round(numeric));
      const barCount = Math.min(5, clamped);
      const tierPips = clamped > 5 ? Math.min(3, Math.ceil((clamped - 5) / 10)) : 0;
      return { kind: "number", raw: numeric, barCount, tierPips };
    }
    const label = String(candidate).trim();
    if (!label) return null;
    return { kind: "tag", raw: label, barCount: 1, tierPips: 0 };
  }

  function addValueIndicator(THREE, addPart, assets, crateBody, frameMat, active, spoiled, spec) {
    const valueGroup = new THREE.Group();
    valueGroup.userData = {
      role: "warehouse-crate-value",
      value: spec.raw,
      barCount: spec.barCount,
      tierPips: spec.tierPips
    };

    // Recessed wooden tally plaque mounted on upper front face
    addPart(valueGroup, assets.geometry.box, frameMat, [0.22, 0.066, 0.018], [0, 0.205, 0.165], [0, 0, 0], false);
    addPart(valueGroup, assets.geometry.box, assets.materials.plaqueBacking, [0.194, 0.048, 0.012], [0, 0.205, 0.172], [0, 0, 0], false);

    const barMat = spoiled
      ? assets.materials.valueBarSpoiled
      : (active ? assets.materials.valueBarActive : assets.materials.valueBar);

    if (spec.kind === "tag") {
      addPart(valueGroup, assets.geometry.box, barMat, [0.095, 0.026, 0.014], [0, 0.205, 0.178], [0, 0, 0], false);
    } else {
      const slotSpan = 0.036;
      const startX = -((5 - 1) * slotSpan) / 2;
      for (let i = 0; i < spec.barCount; i += 1) {
        const barHeight = 0.022 + (i / 4) * 0.016;
        const bx = startX + i * slotSpan;
        addPart(
          valueGroup,
          assets.geometry.box,
          barMat,
          [0.022, barHeight, 0.014],
          [bx, 0.188 + barHeight / 2, 0.178],
          [0, 0, 0],
          false
        );
      }
      if (spec.tierPips > 0) {
        const pipGap = 0.044;
        const pipStartX = -((spec.tierPips - 1) * pipGap) / 2;
        for (let p = 0; p < spec.tierPips; p += 1) {
          addPart(
            valueGroup,
            assets.geometry.star,
            assets.materials.valueCrownPip,
            [0.026, 0.026, 0.02],
            [pipStartX + p * pipGap, 0.252, 0.174],
            [0, 0, 0],
            false
          );
        }
      }
    }

    crateBody.add(valueGroup);
  }

  /**
   * Build a slatted wooden warehouse crate with optional value bars, active lift, spoiled purple apple spots, and matched star topper.
   */
  root.CodeQuestWorldProps.register("warehouse-crate", function buildWarehouseCrate(ctx, prop, runtime) {
    const { THREE } = ctx;
    const assets = ensureAssets(THREE);
    const addPart = typeof ctx?.part === "function"
      ? ctx.part
      : (g, geo, m, s, p, r, sh) => defaultPart(THREE, g, geo, m, s, p, r, sh);
    const addAmbient = typeof ctx?.addAmbient === "function"
      ? ctx.addAmbient
      : (typeof runtime?.addAmbient === "function" ? runtime.addAmbient : () => {});

    const hasStation = Number.isInteger(prop?.stationIndex);
    const idx = hasStation ? prop.stationIndex : -1;
    const vis = hasStation ? runtime?.simState?.algorithmVisual : null;
    const evReport = hasStation && Array.isArray(runtime?.event?.report) ? runtime.event.report : null;
    const evKind = evReport ? evReport[0] : null;
    const pairFromEvent = Boolean(
      hasStation
      && (evKind === "compare" || evKind === "swap")
      && (evReport[1] === idx || evReport[2] === idx)
    );
    const valueFromEvent = hasStation && (evKind === "compare" || evKind === "swap")
      ? evReport[3]?.[idx]
      : (hasStation && evKind === "result" && prop?.lessonNo === 35 && Array.isArray(evReport[1])
        ? evReport[1][idx]
        : undefined);
    const rawValue = vis?.values?.[idx] ?? valueFromEvent ?? prop?.value;
    const active = hasStation && vis
      ? (vis.focus === idx)
        || (Array.isArray(vis.activePair) && vis.activePair.includes(idx))
        || (Array.isArray(vis.route) && vis.route.includes(idx))
        || pairFromEvent
        || Boolean(prop?.active)
      : Boolean(prop?.active || pairFromEvent);
    const spoiled = hasStation && prop?.lessonNo === 34 && Array.isArray(rawValue)
      ? !rawValue[1]
      : Boolean(prop?.spoiled);
    const matchedFromEvent = Boolean(
      hasStation
      && evKind === "result"
      && (prop?.lessonNo === 33 || prop?.lessonNo === 34)
      && Number.isInteger(evReport[1])
      && evReport[1] === idx
    );
    const matched = hasStation && vis
      ? (vis.chosen === idx) || matchedFromEvent || Boolean(prop?.matched)
      : Boolean(prop?.matched || matchedFromEvent);
    const valueSpec = resolveValueSpec(rawValue);

    const group = new THREE.Group();
    group.userData = { kind: "warehouse-crate", active, spoiled, matched };
    if (valueSpec) {
      group.userData.value = valueSpec.raw;
    }

    if (active) {
      // Ground pad + crisp golden highlight frame beneath lifted crate
      addPart(group, assets.geometry.box, assets.materials.activePad, [0.40, 0.012, 0.40], [0, 0.008, 0], [0, 0, 0], false);
      addPart(group, assets.geometry.box, assets.materials.frameActive, [0.43, 0.018, 0.026], [0, 0.016, 0.205], [0, 0, 0], false);
      addPart(group, assets.geometry.box, assets.materials.frameActive, [0.43, 0.018, 0.026], [0, 0.016, -0.205], [0, 0, 0], false);
      addPart(group, assets.geometry.box, assets.materials.frameActive, [0.026, 0.018, 0.43], [-0.205, 0.016, 0], [0, 0, 0], false);
      addPart(group, assets.geometry.box, assets.materials.frameActive, [0.026, 0.018, 0.43], [0.205, 0.016, 0], [0, 0, 0], false);
    }

    const crateBody = new THREE.Group();
    crateBody.userData.role = "warehouse-crate-body";
    crateBody.position.set(0, active ? 0.16 : 0, 0);

    const plankMat = active
      ? assets.materials.plankActive
      : (spoiled ? assets.materials.plankSpoiled : assets.materials.plank);
    const frameMat = active
      ? assets.materials.frameActive
      : (spoiled ? assets.materials.frameSpoiled : assets.materials.frame);

    // Core plank body + stepped top/bottom rims + four corner frame posts
    addPart(crateBody, assets.geometry.box, plankMat, [0.31, 0.25, 0.31], [0, 0.135, 0]);
    addPart(crateBody, assets.geometry.box, frameMat, [0.345, 0.036, 0.345], [0, 0.02, 0]);
    addPart(crateBody, assets.geometry.box, frameMat, [0.345, 0.036, 0.345], [0, 0.252, 0]);

    [
      [-0.15, -0.15],
      [0.15, -0.15],
      [-0.15, 0.15],
      [0.15, 0.15]
    ].forEach(([cx, cz]) => {
      addPart(crateBody, assets.geometry.box, frameMat, [0.044, 0.27, 0.044], [cx, 0.136, cz]);
    });

    // Horizontal & diagonal front/side wooden slats
    addPart(crateBody, assets.geometry.box, frameMat, [0.27, 0.024, 0.018], [0, 0.118, 0.158], [0, 0, 0], false);
    addPart(crateBody, assets.geometry.box, frameMat, [0.27, 0.024, 0.018], [0, 0.136, -0.158], [0, 0, 0], false);
    addPart(crateBody, assets.geometry.box, frameMat, [0.018, 0.024, 0.27], [-0.158, 0.136, 0], [0, 0, 0], false);
    addPart(crateBody, assets.geometry.box, frameMat, [0.018, 0.024, 0.27], [0.158, 0.136, 0], [0, 0, 0], false);
    addPart(crateBody, assets.geometry.box, frameMat, [0.24, 0.022, 0.014], [0, 0.118, 0.16], [0, 0, 0.56], false);

    if (valueSpec) {
      addValueIndicator(THREE, addPart, assets, crateBody, frameMat, active, spoiled, valueSpec);
    }

    // Top produce nest cushion + spoiled purple apple vs fresh red apple
    addPart(crateBody, assets.geometry.cylinder, assets.materials.nestPad, [0.16, 0.014, 0.16], [0, 0.273, 0], [0, 0, 0], false);
    if (spoiled) {
      addPart(crateBody, assets.geometry.sphere, assets.materials.spoiledPurple, [0.112, 0.094, 0.112], [0, 0.312, 0], [0.18, 0, 0.22]);
      addPart(crateBody, assets.geometry.cylinder, assets.materials.appleStem, [0.013, 0.044, 0.013], [0.012, 0.364, 0.008], [0.25, 0, -0.45], false);
      // Dark purple bruise spots on apple & crate faces
      addPart(crateBody, assets.geometry.sphere, assets.materials.spoiledSpot, [0.046, 0.04, 0.044], [-0.038, 0.32, 0.038], [0, 0, 0], false);
      addPart(crateBody, assets.geometry.sphere, assets.materials.spoiledSpot, [0.038, 0.034, 0.038], [0.038, 0.305, 0.038], [0, 0, 0], false);
      addPart(crateBody, assets.geometry.sphere, assets.materials.spoiledSpot, [0.056, 0.056, 0.018], [-0.052, 0.16, 0.164], [0, 0, 0], false);
      addPart(crateBody, assets.geometry.sphere, assets.materials.spoiledSpot, [0.044, 0.044, 0.018], [0.055, 0.088, 0.164], [0, 0, 0], false);
      addPart(crateBody, assets.geometry.sphere, assets.materials.spoiledSpot, [0.018, 0.048, 0.048], [0.164, 0.145, 0.035], [0, 0, 0], false);
    } else {
      addPart(crateBody, assets.geometry.sphere, assets.materials.appleRed, [0.114, 0.104, 0.114], [0, 0.314, 0]);
      addPart(crateBody, assets.geometry.sphere, assets.materials.appleShine, [0.032, 0.022, 0.024], [-0.032, 0.34, 0.038], [0.25, 0, 0.35], false);
      addPart(crateBody, assets.geometry.cylinder, assets.materials.appleStem, [0.014, 0.042, 0.014], [0, 0.372, 0], [0, 0, 0.12], false);
      addPart(crateBody, assets.geometry.sphere, assets.materials.appleLeaf, [0.052, 0.018, 0.034], [0.035, 0.38, 0], [0, 0, -0.35], false);
    }

    // Matched golden starlight topper
    if (matched) {
      const starGroup = new THREE.Group();
      starGroup.userData.role = "warehouse-crate-star";
      starGroup.position.set(0, 0.44, 0);

      addPart(starGroup, assets.geometry.star, assets.materials.starGold, [0.13, 0.13, 0.06], [0, 0, 0], [0, 0, 0], false);
      addPart(starGroup, assets.geometry.star, assets.materials.starGold, [0.13, 0.13, 0.06], [0, 0, 0], [0, Math.PI / 2, 0], false);
      const ringRot = assets.hasTorus ? [Math.PI / 2, 0, 0] : [0, 0, 0];
      addPart(starGroup, assets.geometry.ring, assets.materials.starHalo, [0.22, 0.22, 0.22], [0, -0.02, 0], ringRot, false);
      addPart(starGroup, assets.geometry.sphere, assets.materials.starGold, [0.024, 0.024, 0.024], [0.09, 0.015, 0], [0, 0, 0], false);
      addPart(starGroup, assets.geometry.sphere, assets.materials.starGold, [0.024, 0.024, 0.024], [-0.09, -0.015, 0], [0, 0, 0], false);

      crateBody.add(starGroup);
      addAmbient(starGroup, (obj, base, t) => {
        obj.rotation.y = base.ry + t * 1.6;
        obj.position.y = base.y + Math.sin(t * 3.0) * 0.016;
      });
    }

    group.add(crateBody);
    return group;
  });
})(typeof globalThis !== "undefined" ? globalThis : window);

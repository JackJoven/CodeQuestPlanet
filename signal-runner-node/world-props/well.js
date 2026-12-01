// 归属工单：09（阶段 2 第 15、16 课水井与刻度水塔 3D 道具）
(function (root) {
  "use strict";

  const Props = root.CodeQuestWorldProps;
  if (!Props || typeof Props.register !== "function") return;

  const WELL_X = -0.115;
  const WELL_Z = 0.03;
  const TANK_X = 0.17;
  const TANK_Z = -0.02;
  const TANK_BOTTOM_Y = 0.08;
  const TANK_HEIGHT = 0.42;

  const assetCache = new WeakMap();

  function ensureAssets(THREE) {
    const cached = assetCache.get(THREE);
    if (cached) return cached;

    const StdMat = THREE.MeshStandardMaterial;
    const ToyMat = THREE.MeshPhysicalMaterial || StdMat;
    const BasicMat = THREE.MeshBasicMaterial || StdMat;
    const hasTorus = typeof THREE.TorusGeometry === "function";
    const hasCone = typeof THREE.ConeGeometry === "function";

    const materials = {
      stoneBase: new StdMat({ color: 0xd9cbb2, roughness: 0.78, metalness: 0.02 }),
      stoneDark: new StdMat({ color: 0xb7a487, roughness: 0.82, metalness: 0.02 }),
      stoneTrim: new StdMat({ color: 0xefe3cb, roughness: 0.7, metalness: 0.02 }),
      wellWater: new StdMat({ color: 0x2679c2, roughness: 0.25, metalness: 0.08 }),
      wood: new StdMat({ color: 0xc58546, roughness: 0.72, metalness: 0 }),
      woodDark: new StdMat({ color: 0x875126, roughness: 0.78, metalness: 0 }),
      roofWarm: new StdMat({ color: 0xe36b3d, roughness: 0.52, metalness: 0 }),
      rope: new StdMat({ color: 0xdec58a, roughness: 0.88, metalness: 0 }),
      brass: new StdMat({ color: 0xd9a841, roughness: 0.36, metalness: 0.32 }),
      ironDark: new StdMat({ color: 0x4b5563, roughness: 0.48, metalness: 0.45 }),
      glassShell: new StdMat({
        color: 0xdcf4ff,
        roughness: 0.12,
        metalness: 0.08,
        transparent: true,
        opacity: 0.32,
        depthWrite: false
      }),
      waterFill: new StdMat({
        color: 0x2ea7ff,
        roughness: 0.18,
        metalness: 0.06,
        transparent: true,
        opacity: 0.78,
        emissive: 0x0b5ea8,
        emissiveIntensity: 0.22
      }),
      waterSurface: new StdMat({
        color: 0x8be0ff,
        roughness: 0.14,
        metalness: 0.08,
        transparent: true,
        opacity: 0.92,
        emissive: 0x2ca9e8,
        emissiveIntensity: 0.28
      }),
      gaugeRing: new StdMat({ color: 0xfff3d1, roughness: 0.45, metalness: 0.18 }),
      goldGlow: new ToyMat({
        color: 0xffdf59,
        roughness: 0.22,
        metalness: 0.28,
        clearcoat: 0.75,
        emissive: 0xffa600,
        emissiveIntensity: 0.72
      }),
      goldAura: new BasicMat({
        color: 0xffe875,
        transparent: true,
        opacity: 0.42,
        depthWrite: false
      }),
      splashBlue: new StdMat({
        color: 0x4cc4ff,
        roughness: 0.18,
        metalness: 0.05,
        transparent: true,
        opacity: 0.88,
        emissive: 0x1680d4,
        emissiveIntensity: 0.3
      }),
      alertRed: new StdMat({
        color: 0xff3547,
        roughness: 0.28,
        metalness: 0.08,
        emissive: 0xd41222,
        emissiveIntensity: 0.78
      })
    };

    const geometries = {
      box: new THREE.BoxGeometry(1, 1, 1),
      wellPad: new THREE.CylinderGeometry(0.185, 0.205, 0.032, 16),
      wellWall: new THREE.CylinderGeometry(0.148, 0.162, 0.17, 16),
      wellRim: new THREE.CylinderGeometry(0.166, 0.166, 0.034, 16),
      wellInterior: new THREE.CylinderGeometry(0.114, 0.114, 0.02, 16),
      wellPost: new THREE.CylinderGeometry(0.016, 0.018, 0.27, 10),
      winchAxle: new THREE.CylinderGeometry(0.013, 0.013, 0.29, 10),
      crankWheel: hasTorus
        ? new THREE.TorusGeometry(0.048, 0.009, 8, 16)
        : new THREE.CylinderGeometry(0.048, 0.048, 0.016, 14),
      bucket: new THREE.CylinderGeometry(0.034, 0.028, 0.054, 10),
      rope: new THREE.CylinderGeometry(0.006, 0.006, 0.12, 8),
      tankBase: new THREE.CylinderGeometry(0.12, 0.135, 0.075, 16),
      tankGlass: new THREE.CylinderGeometry(0.098, 0.098, TANK_HEIGHT, 16),
      tankWaterUnit: new THREE.CylinderGeometry(0.082, 0.082, 1, 16),
      tankMeniscus: new THREE.CylinderGeometry(0.083, 0.083, 0.014, 16),
      tankRing: new THREE.CylinderGeometry(0.106, 0.106, 0.012, 16),
      tankCap: new THREE.CylinderGeometry(0.112, 0.112, 0.032, 16),
      pipe: new THREE.CylinderGeometry(0.018, 0.018, 0.18, 10),
      glowRing: hasTorus
        ? new THREE.TorusGeometry(0.124, 0.015, 8, 20)
        : new THREE.CylinderGeometry(0.124, 0.124, 0.018, 18),
      starCore: hasCone
        ? new THREE.ConeGeometry(0.046, 0.09, 6)
        : new THREE.CylinderGeometry(0.008, 0.046, 0.09, 8),
      drop: new THREE.SphereGeometry(0.024, 10, 8),
      splashRingOuter: new THREE.CylinderGeometry(0.155, 0.172, 0.02, 18),
      splashRingInner: new THREE.CylinderGeometry(0.125, 0.142, 0.024, 16),
      alertDome: new THREE.SphereGeometry(0.054, 12, 10)
    };

    const assets = { THREE, materials, geometries, hasTorus };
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

  function matchesWellOverflow(failure, well) {
    if (!failure || typeof failure !== "object") return false;
    const code = failure.code || failure.failure;
    if (code !== "well-overflow" && code !== "overflow") return false;
    if (failure.action && failure.action !== "pump") return false;

    if (well?.id && failure.wellId) {
      return failure.wellId === well.id;
    }
    if (well?.at && failure.at) {
      return Number(failure.at.x) === Number(well.at.x)
        && Number(failure.at.y) === Number(well.at.y);
    }
    return !failure.wellId && !failure.at;
  }

  function resolveOverflowed(prop, runtime, well) {
    if (well?.overflowed === true || prop?.overflowed === true) return true;

    const evt = runtime?.event;
    const evtMatches = Boolean(
      evt?.type === "town-pump"
      && (evt.failure === "well-overflow" || evt.failure === "overflow")
      && matchesWellOverflow({
        action: "pump",
        code: evt.failure,
        wellId: evt.town?.wellId,
        at: evt.town?.at
      }, well)
    );

    if (prop && prop.lastFailure !== undefined) {
      return matchesWellOverflow(prop.lastFailure, well) || evtMatches;
    }

    if (evtMatches) return true;
    if (matchesWellOverflow(runtime?.liveState?.town?.lastFailure, well)) return true;
    if (matchesWellOverflow(runtime?.simState?.town?.lastFailure, well)) return true;
    return false;
  }

  function addStoneWell(addPart, assets, group) {
    const { geometries, materials, hasTorus } = assets;

    // Circular stone foundation, stone curb wall, top rim, and dark water surface
    addPart(group, geometries.wellPad, materials.stoneDark, [1, 1, 1], [WELL_X, 0.016, WELL_Z]);
    addPart(group, geometries.wellWall, materials.stoneBase, [1, 1, 1], [WELL_X, 0.115, WELL_Z]);
    addPart(group, geometries.wellRim, materials.stoneTrim, [1, 1, 1], [WELL_X, 0.208, WELL_Z]);
    addPart(group, geometries.wellInterior, materials.wellWater, [1, 1, 1], [WELL_X, 0.218, WELL_Z], [0, 0, 0], false);

    // Timber posts supporting a pitched wooden canopy roof
    addPart(group, geometries.wellPost, materials.woodDark, [1, 1, 1], [WELL_X - 0.125, 0.34, WELL_Z]);
    addPart(group, geometries.wellPost, materials.woodDark, [1, 1, 1], [WELL_X + 0.125, 0.34, WELL_Z]);
    addPart(group, geometries.box, materials.wood, [0.30, 0.024, 0.032], [WELL_X, 0.468, WELL_Z]);
    addPart(group, geometries.box, materials.roofWarm, [0.33, 0.026, 0.17], [WELL_X, 0.515, WELL_Z - 0.065], [-0.52, 0, 0]);
    addPart(group, geometries.box, materials.roofWarm, [0.33, 0.026, 0.17], [WELL_X, 0.515, WELL_Z + 0.065], [0.52, 0, 0]);
    addPart(group, geometries.box, materials.woodDark, [0.34, 0.03, 0.036], [WELL_X, 0.562, WELL_Z]);

    // Winch axle, spoked crank wheel + handle, rope, and wooden bucket
    addPart(group, geometries.winchAxle, materials.wood, [1, 1, 1], [WELL_X, 0.355, WELL_Z], [0, 0, Math.PI / 2]);
    const wheelRot = hasTorus ? [0, Math.PI / 2, 0] : [0, 0, Math.PI / 2];
    const wheel = addPart(group, geometries.crankWheel, materials.ironDark, [1, 1, 1], [WELL_X + 0.148, 0.355, WELL_Z], wheelRot);
    wheel.userData.role = "crank-wheel";
    addPart(group, geometries.box, materials.brass, [0.01, 0.088, 0.01], [WELL_X + 0.148, 0.355, WELL_Z], [0, 0, 0], false);
    addPart(group, geometries.box, materials.brass, [0.01, 0.01, 0.088], [WELL_X + 0.148, 0.355, WELL_Z], [0, 0, 0], false);
    addPart(group, geometries.box, materials.woodDark, [0.034, 0.015, 0.015], [WELL_X + 0.166, 0.395, WELL_Z]);

    addPart(group, geometries.rope, materials.rope, [1, 1, 1], [WELL_X, 0.296, WELL_Z], [0, 0, 0], false);
    addPart(group, geometries.bucket, materials.wood, [1, 1, 1], [WELL_X, 0.256, WELL_Z]);

    // Connecting brass pipe from well curb into water-tower base
    addPart(group, geometries.pipe, materials.brass, [1, 1, 1], [0.03, 0.115, 0.0], [0, 0.16, Math.PI / 2]);
  }

  function addFullGlowRing(THREE, addPart, addAmbient, assets, towerGroup, topY) {
    const { geometries, materials, hasTorus } = assets;
    const badgeGroup = new THREE.Group();
    badgeGroup.userData.role = "full-badge";
    badgeGroup.position.set(0, topY + 0.032, 0);

    const ringRot = hasTorus ? [Math.PI / 2, 0, 0] : [0, 0, 0];
    const glowRing = addPart(badgeGroup, geometries.glowRing, materials.goldGlow, [1, 1, 1], [0, -0.014, 0], ringRot, false);
    glowRing.userData.role = "full-glow-ring";
    addPart(badgeGroup, geometries.glowRing, materials.goldAura, [1.14, 1.14, 1.35], [0, -0.014, 0], ringRot, false);

    addPart(badgeGroup, geometries.starCore, materials.goldGlow, [1, 1, 1], [0, 0.062, 0], [0, 0, 0], false);
    addPart(badgeGroup, geometries.starCore, materials.goldGlow, [1, 1, 1], [0, 0.022, 0], [Math.PI, 0, 0], false);

    towerGroup.add(badgeGroup);
    addAmbient(badgeGroup, (obj, base, t) => {
      const originY = base?.y ?? topY + 0.032;
      const originRy = base?.ry ?? 0;
      const pulse = 1 + Math.sin(t * 3.4) * 0.06;
      obj.rotation.y = originRy + t * 1.6;
      obj.position.y = originY + Math.sin(t * 3.2) * 0.014;
      obj.scale.set(pulse, pulse, pulse);
    });
  }

  function addOverflowEffects(THREE, addPart, addAmbient, assets, towerGroup, topY) {
    const { geometries, materials } = assets;

    const alertGroup = new THREE.Group();
    alertGroup.userData.role = "overflow-alert";
    alertGroup.position.set(0, topY + 0.044, 0);
    addPart(alertGroup, geometries.alertDome, materials.alertRed, [1, 1.12, 1], [0, 0, 0], [0, 0, 0], false);
    addPart(alertGroup, geometries.tankRing, materials.alertRed, [1.18, 1.35, 1.18], [0, -0.022, 0], [0, 0, 0], false);
    towerGroup.add(alertGroup);

    addAmbient(alertGroup, (obj, base, t) => {
      const originY = base?.y ?? topY + 0.044;
      const pulse = 1 + Math.sin(t * 7.5) * 0.14;
      obj.scale.set(pulse, pulse, pulse);
      obj.position.y = originY + Math.sin(t * 7.5) * 0.01;
    });

    const splashGroup = new THREE.Group();
    splashGroup.userData.role = "overflow-splash";
    addPart(splashGroup, geometries.splashRingOuter, materials.splashBlue, [1, 1, 1], [0, 0.016, 0], [0, 0, 0], false);
    addPart(splashGroup, geometries.splashRingInner, materials.waterSurface, [1, 1, 1], [0, 0.024, 0], [0, 0, 0], false);

    for (let i = 0; i < 6; i += 1) {
      const angle = (i / 6) * Math.PI * 2;
      const phase = i / 6;
      const initRadius = 0.115 + (i % 2) * 0.025;
      const initY = topY - 0.03 - (i % 2) * 0.06;
      const droplet = addPart(
        splashGroup,
        geometries.drop,
        materials.splashBlue,
        [0.9, 1.3, 0.9],
        [Math.cos(angle) * initRadius, initY, Math.sin(angle) * initRadius],
        [0, angle, 0.32],
        false
      );
      droplet.userData.role = "overflow-droplet";
      addAmbient(droplet, (obj, _base, t) => {
        const cycle = (t * 1.45 + phase) % 1;
        const radius = 0.08 + cycle * 0.085;
        const y = (topY - 0.01) + Math.sin(cycle * Math.PI) * 0.065 - cycle * cycle * 0.36;
        const s = 0.75 + Math.sin(cycle * Math.PI) * 0.45;
        obj.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
        obj.scale.set(0.9 * s, 1.3 * s, 0.9 * s);
      });
    }

    towerGroup.add(splashGroup);
  }

  function addGraduatedWaterTower(THREE, addPart, addAmbient, assets, group, { ratio, capacity, full, overflowed }) {
    const { geometries, materials } = assets;
    const towerGroup = new THREE.Group();
    towerGroup.userData.role = "water-tower";
    towerGroup.position.set(TANK_X, 0, TANK_Z);

    // Pedestal base and collar
    addPart(towerGroup, geometries.tankBase, materials.stoneDark, [1, 1, 1], [0, 0.038, 0]);
    addPart(towerGroup, geometries.tankRing, materials.brass, [1.05, 1.3, 1.05], [0, TANK_BOTTOM_Y, 0]);

    // Translucent blue water column scaled smoothly by clamp(level / max(1, capacity), 0, 1)
    if (ratio > 0) {
      const waterHeight = ratio * TANK_HEIGHT;
      const waterMesh = addPart(
        towerGroup,
        geometries.tankWaterUnit,
        materials.waterFill,
        [1, waterHeight, 1],
        [0, TANK_BOTTOM_Y + waterHeight / 2, 0],
        [0, 0, 0],
        false
      );
      waterMesh.userData.role = "water-column";
      waterMesh.userData.fillRatio = ratio;

      const meniscus = addPart(
        towerGroup,
        geometries.tankMeniscus,
        materials.waterSurface,
        [1, 1, 1],
        [0, TANK_BOTTOM_Y + waterHeight, 0],
        [0, 0, 0],
        false
      );
      meniscus.userData.role = "water-surface";
    }

    // Transparent glass cylinder shell
    const glassMesh = addPart(
      towerGroup,
      geometries.tankGlass,
      materials.glassShell,
      [1, 1, 1],
      [0, TANK_BOTTOM_Y + TANK_HEIGHT / 2, 0],
      [0, 0, 0],
      false
    );
    glassMesh.userData.role = "glass-cylinder";

    // Crisp calibration level rings marking capacity divisions
    const tickCount = capacity > 0 ? Math.max(1, Math.min(10, Math.round(capacity))) : 1;
    for (let i = 1; i <= tickCount; i += 1) {
      const y = TANK_BOTTOM_Y + (i / tickCount) * TANK_HEIGHT;
      const isTop = i === tickCount;
      const ring = addPart(
        towerGroup,
        geometries.tankRing,
        isTop ? materials.brass : materials.gaugeRing,
        isTop ? [1.06, 1.4, 1.06] : [1, 1, 1],
        [0, y, 0],
        [0, 0, 0],
        false
      );
      ring.userData.role = "gauge-ring";
    }

    // Top cap
    const topY = TANK_BOTTOM_Y + TANK_HEIGHT + 0.016;
    addPart(
      towerGroup,
      geometries.tankCap,
      overflowed ? materials.alertRed : materials.stoneTrim,
      [1, 1, 1],
      [0, topY, 0]
    );

    if (overflowed) {
      addOverflowEffects(THREE, addPart, addAmbient, assets, towerGroup, topY);
    } else if (full) {
      addFullGlowRing(THREE, addPart, addAmbient, assets, towerGroup, topY);
    }

    group.add(towerGroup);
  }

  if (typeof Props.kinds === "function" && Props.kinds().includes("well")) return;

  /**
   * Build a 3D stone well with wooden canopy, crank wheel, calibrated glass water tower,
   * translucent scaled water column, golden full glow ring, and animated overflow splash droplets.
   */
  Props.register("well", function buildWell(ctx, prop, runtime) {
    const { THREE } = ctx;
    const assets = ensureAssets(THREE);
    const addPart = typeof ctx.part === "function"
      ? ctx.part
      : (group, geo, material, scale, position, rotation, shadow) =>
        defaultPart(THREE, group, geo, material, scale, position, rotation, shadow);
    const addAmbient = typeof ctx.addAmbient === "function"
      ? ctx.addAmbient
      : (typeof runtime?.addAmbient === "function" ? runtime.addAmbient : () => {});

    const well = prop?.well && typeof prop.well === "object" ? prop.well : (prop || {});
    const wellId = well.id ?? prop?.wellId ?? null;

    const rawCap = well.capacity !== undefined && well.capacity !== null
      ? Number(well.capacity)
      : (prop?.capacity !== undefined && prop?.capacity !== null ? Number(prop.capacity) : 5);
    const capacity = Number.isFinite(rawCap) ? Math.max(0, rawCap) : 5;

    const rawLevel = well.level !== undefined && well.level !== null
      ? Number(well.level)
      : (prop?.level !== undefined && prop?.level !== null ? Number(prop.level) : 0);
    const level = Number.isFinite(rawLevel) ? Math.max(0, rawLevel) : 0;

    const ratio = Math.max(0, Math.min(1, level / Math.max(1, capacity)));
    const full = Boolean(level >= capacity);
    const overflowed = resolveOverflowed(prop, runtime, well);

    const group = new THREE.Group();
    group.userData = {
      kind: "well",
      wellId,
      level,
      capacity,
      fillRatio: ratio,
      full,
      overflowed
    };

    addStoneWell(addPart, assets, group);
    addGraduatedWaterTower(THREE, addPart, addAmbient, assets, group, {
      ratio,
      capacity,
      full,
      overflowed
    });

    return group;
  });
})(typeof globalThis !== "undefined" ? globalThis : window);

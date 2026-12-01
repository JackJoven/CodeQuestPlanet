// 归属工单：04（炮塔运行态：cannon-live）
(function (root) {
  "use strict";

  let cached = null;
  let cachedThree = null;

  function ensureAssets(THREE) {
    if (cached && cachedThree === THREE) return cached;
    cachedThree = THREE;
    cached = {
      materials: {
        aimOuter: new THREE.MeshStandardMaterial({
          color: 0xff5a5f,
          roughness: 0.35,
          emissive: 0x7a121b,
          emissiveIntensity: 0.3
        }),
        aimInner: new THREE.MeshStandardMaterial({
          color: 0xffd43b,
          roughness: 0.35,
          emissive: 0x7c5300,
          emissiveIntensity: 0.25
        }),
        shell: new THREE.MeshStandardMaterial({
          color: 0x282d47,
          roughness: 0.28,
          metalness: 0.45
        }),
        shellCap: new THREE.MeshStandardMaterial({
          color: 0xffc93c,
          roughness: 0.35,
          metalness: 0.3
        }),
        crateFloor: new THREE.MeshStandardMaterial({
          color: 0x5c361a,
          roughness: 0.85
        }),
        projectile: new THREE.MeshStandardMaterial({
          color: 0xff6b2b,
          roughness: 0.25,
          emissive: 0xb82e00,
          emissiveIntensity: 0.55
        }),
        arcDot: new THREE.MeshBasicMaterial({
          color: 0xff9f1c,
          transparent: true,
          opacity: 0.92,
          depthWrite: false
        })
      },
      geometry: {
        aimOuter: new THREE.TorusGeometry(0.27, 0.025, 8, 32),
        aimInner: new THREE.TorusGeometry(0.14, 0.017, 8, 24),
        aimTick: new THREE.BoxGeometry(0.11, 0.014, 0.026),
        aimDot: new THREE.CylinderGeometry(0.048, 0.048, 0.014, 16),
        projectile: new THREE.SphereGeometry(0.105, 14, 10),
        arcDot: new THREE.SphereGeometry(0.044, 10, 8)
      }
    };
    return cached;
  }

  function defaultHeadingFor(dxOrDir, dy = 0) {
    const byDir = { N: Math.PI / 2, E: 0, S: -Math.PI / 2, W: Math.PI };
    if (typeof dxOrDir === "string") return byDir[dxOrDir] ?? 0;
    return Math.atan2(-Number(dy || 0), Number(dxOrDir || 0));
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

  function bezierPoint(p0, p1, p2, u) {
    const inv = 1 - u;
    return [
      inv * inv * p0[0] + 2 * inv * u * p1[0] + u * u * p2[0],
      inv * inv * p0[1] + 2 * inv * u * p1[1] + u * u * p2[1],
      inv * inv * p0[2] + 2 * inv * u * p1[2] + u * u * p2[2]
    ];
  }

  function buildAimReticle(THREE, assets, addAmbient, x, y, z) {
    const aimGroup = new THREE.Group();
    aimGroup.position.set(x, y + 0.045, z);

    const outer = new THREE.Mesh(assets.geometry.aimOuter, assets.materials.aimOuter);
    outer.rotation.x = Math.PI / 2;
    aimGroup.add(outer);

    const inner = new THREE.Mesh(assets.geometry.aimInner, assets.materials.aimInner);
    inner.rotation.x = Math.PI / 2;
    inner.position.y = 0.005;
    aimGroup.add(inner);

    const dot = new THREE.Mesh(assets.geometry.aimDot, assets.materials.aimOuter);
    dot.position.y = 0.005;
    aimGroup.add(dot);

    for (let i = 0; i < 4; i += 1) {
      const tick = new THREE.Mesh(assets.geometry.aimTick, assets.materials.aimOuter);
      const angle = (i * Math.PI) / 2;
      tick.position.set(Math.cos(angle) * 0.26, 0.006, Math.sin(angle) * 0.26);
      tick.rotation.y = -angle;
      aimGroup.add(tick);
    }

    addAmbient(aimGroup, (obj, _base, tSec) => {
      const pulse = 1 + Math.sin(tSec * 4.2) * 0.06;
      obj.scale.set(pulse, 1, pulse);
    });
    return aimGroup;
  }

  function buildAmmoCrate(THREE, assets, ctx, part, ammo) {
    const { geometry, materials, makeLabel } = ctx;
    const crate = new THREE.Group();
    crate.position.set(0.2, 0, 0.24);

    // Wooden tray + dark recessed floor so 0 ammo clearly reads as empty.
    part(crate, geometry.box, materials.crate || materials.wood, [0.21, 0.024, 0.13], [0, 0.012, 0]);
    part(crate, geometry.box, assets.materials.crateFloor, [0.17, 0.012, 0.09], [0, 0.024, 0], [0, 0, 0], false);
    part(crate, geometry.box, materials.woodDark, [0.21, 0.055, 0.02], [0, 0.042, 0.055]);
    part(crate, geometry.box, materials.woodDark, [0.21, 0.055, 0.02], [0, 0.042, -0.055]);
    part(crate, geometry.box, materials.woodDark, [0.02, 0.055, 0.13], [0.095, 0.042, 0]);
    part(crate, geometry.box, materials.woodDark, [0.02, 0.055, 0.13], [-0.095, 0.042, 0]);

    const shellOffsets = [
      [-0.056, -0.02],
      [0, -0.02],
      [0.056, -0.02],
      [-0.028, 0.021],
      [0.028, 0.021]
    ];
    const shown = Math.min(5, Math.max(0, Number(ammo || 0)));
    for (let i = 0; i < shown; i += 1) {
      const [ox, oz] = shellOffsets[i];
      part(crate, geometry.ball, assets.materials.shell, [0.046, 0.048, 0.046], [ox, 0.058, oz]);
      part(crate, geometry.ball, assets.materials.shellCap, [0.02, 0.02, 0.02], [ox, 0.084, oz], [0, 0, 0], false);
    }

    if (ammo > 5 && typeof makeLabel === "function") {
      const sprite = new THREE.Sprite(makeLabel(`×${ammo}`));
      sprite.scale.set(0.72, 0.21, 1);
      sprite.position.set(0, 0.32, 0);
      sprite.renderOrder = 10;
      crate.add(sprite);
    }
    return crate;
  }

  root.CodeQuestWorldProps.register("cannon-live", function buildCannonLive(ctx, prop, runtime) {
    const cannon = prop?.cannon;
    if (!cannon || !cannon.at) return null;

    const THREE = ctx.THREE;
    const assets = ensureAssets(THREE);
    const geometry = ctx.geometry || {};
    const materials = ctx.materials || {};
    const part = ctx.part || ((g, geo, mat, s, p, r, sh) => defaultPart(THREE, g, geo, mat, s, p, r, sh));
    const addAmbient = typeof ctx.addAmbient === "function" ? ctx.addAmbient : () => {};
    const spacing = Number(ctx.spacing ?? 0.78);
    const terrainLift = typeof ctx.terrainLift === "function" ? ctx.terrainLift : () => 0;
    const headingFor = typeof ctx.headingFor === "function" ? ctx.headingFor : defaultHeadingFor;

    const group = new THREE.Group();
    const baseYaw = prop?.facing ? headingFor(prop.facing) : 0;
    const at = cannon.at;

    // Stone tower base (mirrors v2.1 cannon keep, scaled under 0.65 tile height)
    const tall = 0.28;
    part(group, geometry.box, materials.stone, [0.32, tall, 0.32], [0, tall / 2, 0]);
    part(group, geometry.box, materials.stoneDark, [0.38, 0.07, 0.38], [0, tall + 0.02, 0]);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
      part(group, geometry.box, materials.stone, [0.08, 0.08, 0.08], [sx * 0.14, tall + 0.095, sz * 0.14]);
    });
    part(group, geometry.box, materials.roofBlue, [0.09, 0.14, 0.02], [0, 0.07, 0.162]);

    // Neutralize placeTownProp rotation so aim rings, parabolic arcs, and crate stay in world space.
    const worldAligned = new THREE.Group();
    worldAligned.rotation.y = -baseYaw;
    group.add(worldAligned);

    const activeEvent = prop?.event || runtime?.event || null;
    const isFiringThisCannon = Boolean(
      activeEvent?.type === "town-fire" && activeEvent?.shot?.cannonId === cannon.id
    );
    const shotTarget = isFiringThisCannon ? activeEvent.shot.to : null;
    const aimPoint = cannon.aim || null;
    const focusPoint = shotTarget || aimPoint;

    const defaultFacingYaw = headingFor(cannon.facing || prop?.facing || "E");
    const hasDistinctFocus = Boolean(
      focusPoint && (Number(focusPoint.x) !== Number(at.x) || Number(focusPoint.y) !== Number(at.y))
    );
    const turretYaw = hasDistinctFocus
      ? headingFor(Number(focusPoint.x) - Number(at.x), Number(focusPoint.y) - Number(at.y))
      : defaultFacingYaw;
    const isSelfFocus = Boolean(
      focusPoint && Number(focusPoint.x) === Number(at.x) && Number(focusPoint.y) === Number(at.y)
    );
    const barrelElevation = isSelfFocus ? 1.08 : 0.36;

    // Rotating turret + barrel oriented toward +X at yaw=0
    const turret = new THREE.Group();
    turret.position.set(0, tall + 0.07, 0);
    turret.rotation.y = turretYaw;
    part(turret, geometry.cylinder, materials.cannonDark, [0.18, 0.07, 0.18], [0, 0.02, 0]);

    const barrelPivot = new THREE.Group();
    barrelPivot.position.set(0, 0.08, 0);
    barrelPivot.rotation.z = barrelElevation;
    part(barrelPivot, geometry.cylinder, materials.cannon, [0.145, 0.29, 0.145], [0.11, 0, 0], [0, 0, -Math.PI / 2]);
    part(barrelPivot, geometry.cylinder, materials.cannonDark, [0.165, 0.04, 0.165], [0.245, 0, 0], [0, 0, -Math.PI / 2]);
    part(barrelPivot, geometry.disc, materials.cannonDark, [0.115, 0.115, 0.115], [0.268, 0, 0], [0, Math.PI / 2, 0], false);
    turret.add(barrelPivot);
    worldAligned.add(turret);

    // Ammo crate in camera-facing front-right corner
    worldAligned.add(buildAmmoCrate(THREE, assets, ctx, part, Number(cannon.ammo || 0)));

    // Ground aiming target ring
    if (aimPoint && Number.isFinite(Number(aimPoint.x)) && Number.isFinite(Number(aimPoint.y))) {
      const ax = (Number(aimPoint.x) - Number(at.x)) * spacing;
      const ay = terrainLift(aimPoint) - terrainLift(at);
      const az = (Number(aimPoint.y) - Number(at.y)) * spacing;
      worldAligned.add(buildAimReticle(THREE, assets, addAmbient, ax, ay, az));
    }

    // Parabolic projectile arc when this cannon fires on the current event
    if (isFiringThisCannon && shotTarget) {
      const endX = (Number(shotTarget.x) - Number(at.x)) * spacing;
      const endY = terrainLift(shotTarget) - terrainLift(at) + 0.12;
      const endZ = (Number(shotTarget.y) - Number(at.y)) * spacing;

      const muzzleDist = 0.27;
      const horiz = Math.cos(barrelElevation) * muzzleDist;
      const startX = Math.cos(turretYaw) * horiz;
      const startZ = -Math.sin(turretYaw) * horiz;
      const startY = tall + 0.15 + Math.sin(barrelElevation) * muzzleDist;

      const flatDist = Math.hypot(endX - startX, endZ - startZ);
      const p0 = [startX, startY, startZ];
      const p2 = [endX, endY, endZ];
      const p1 = [
        (startX + endX) / 2,
        Math.max(startY, endY) + 0.34 + flatDist * 0.26,
        (startZ + endZ) / 2
      ];

      for (let i = 1; i <= 7; i += 1) {
        const u = i / 8;
        const [bx, by, bz] = bezierPoint(p0, p1, p2, u);
        const bead = new THREE.Mesh(assets.geometry.arcDot, assets.materials.arcDot);
        bead.position.set(bx, by, bz);
        worldAligned.add(bead);
      }

      const projectile = new THREE.Mesh(assets.geometry.projectile, assets.materials.projectile);
      const [initX, initY, initZ] = bezierPoint(p0, p1, p2, 0.48);
      projectile.position.set(initX, initY, initZ);
      projectile.castShadow = true;
      worldAligned.add(projectile);

      let startSec = null;
      addAmbient(projectile, (obj, _base, tSec) => {
        if (startSec === null) startSec = tSec;
        const u = ((tSec - startSec + 0.41) % 0.85) / 0.85;
        const [bx, by, bz] = bezierPoint(p0, p1, p2, u);
        obj.position.set(bx, by, bz);
      });
    }

    return group;
  });
})(typeof globalThis !== "undefined" ? globalThis : window);

// 归属工单：04（泡泡怪与小镇大门：balloon）
(function (root) {
  "use strict";

  let cached = null;
  let cachedThree = null;

  function makeHeartGeometry(THREE) {
    const heart = new THREE.Shape();
    heart.moveTo(0, -0.06);
    heart.quadraticCurveTo(0.085, 0.01, 0.075, 0.06);
    heart.quadraticCurveTo(0.06, 0.105, 0, 0.055);
    heart.quadraticCurveTo(-0.06, 0.105, -0.075, 0.06);
    heart.quadraticCurveTo(-0.085, 0.01, 0, -0.06);
    heart.closePath();
    const geo = new THREE.ExtrudeGeometry(heart, {
      depth: 0.028,
      bevelEnabled: true,
      bevelSize: 0.008,
      bevelThickness: 0.008,
      bevelSegments: 2
    });
    geo.translate(0, 0, -0.014);
    geo.computeVertexNormals();
    return geo;
  }

  function ensureAssets(THREE) {
    if (cached && cachedThree === THREE) return cached;
    cachedThree = THREE;
    cached = {
      palettes: [
        {
          body: new THREE.MeshPhysicalMaterial({
            color: 0xff8fb8,
            roughness: 0.2,
            clearcoat: 0.85,
            clearcoatRoughness: 0.12,
            emissive: 0x7a1c42,
            emissiveIntensity: 0.14
          }),
          dot: new THREE.MeshBasicMaterial({
            color: 0xffb8d2,
            transparent: true,
            opacity: 0.72,
            depthWrite: false
          }),
          shard: new THREE.MeshBasicMaterial({
            color: 0xff8fb8,
            transparent: true,
            opacity: 0.9
          })
        },
        {
          body: new THREE.MeshPhysicalMaterial({
            color: 0x6fd4ff,
            roughness: 0.2,
            clearcoat: 0.85,
            clearcoatRoughness: 0.12,
            emissive: 0x155e8a,
            emissiveIntensity: 0.14
          }),
          dot: new THREE.MeshBasicMaterial({
            color: 0xa6e5ff,
            transparent: true,
            opacity: 0.72,
            depthWrite: false
          }),
          shard: new THREE.MeshBasicMaterial({
            color: 0x6fd4ff,
            transparent: true,
            opacity: 0.9
          })
        },
        {
          body: new THREE.MeshPhysicalMaterial({
            color: 0x5eead4,
            roughness: 0.2,
            clearcoat: 0.85,
            clearcoatRoughness: 0.12,
            emissive: 0x12665b,
            emissiveIntensity: 0.14
          }),
          dot: new THREE.MeshBasicMaterial({
            color: 0xa5f3e6,
            transparent: true,
            opacity: 0.72,
            depthWrite: false
          }),
          shard: new THREE.MeshBasicMaterial({
            color: 0x5eead4,
            transparent: true,
            opacity: 0.9
          })
        }
      ],
      materials: {
        shine: new THREE.MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0.85,
          depthWrite: false
        }),
        cheek: new THREE.MeshBasicMaterial({
          color: 0xff6b8b,
          transparent: true,
          opacity: 0.55,
          depthWrite: false
        }),
        shadowDisc: new THREE.MeshBasicMaterial({
          color: 0x1e3a5f,
          transparent: true,
          opacity: 0.18,
          depthWrite: false
        }),
        popRing: new THREE.MeshBasicMaterial({
          color: 0xfff3bf,
          transparent: true,
          opacity: 0.85,
          depthWrite: false
        }),
        popGold: new THREE.MeshBasicMaterial({
          color: 0xffd43b,
          transparent: true,
          opacity: 0.9
        }),
        gateHitStone: new THREE.MeshStandardMaterial({
          color: 0xff7a7a,
          roughness: 0.45,
          emissive: 0x8f1d24,
          emissiveIntensity: 0.45
        }),
        gateHitWood: new THREE.MeshStandardMaterial({
          color: 0xff8c78,
          roughness: 0.55,
          emissive: 0x7a1a1a,
          emissiveIntensity: 0.4
        }),
        heartFull: new THREE.MeshPhysicalMaterial({
          color: 0xff4f6d,
          roughness: 0.28,
          clearcoat: 0.7,
          emissive: 0x7a0f26,
          emissiveIntensity: 0.25
        }),
        heartEmpty: new THREE.MeshStandardMaterial({
          color: 0x6b7280,
          roughness: 0.85
        }),
        heartBacking: new THREE.MeshStandardMaterial({
          color: 0xf8fbff,
          roughness: 0.55
        }),
        heartEmptyBacking: new THREE.MeshStandardMaterial({
          color: 0x374151,
          roughness: 0.85
        })
      },
      geometry: {
        pathDot: new THREE.CylinderGeometry(0.068, 0.068, 0.012, 16),
        halfDot: new THREE.CylinderGeometry(0.036, 0.036, 0.01, 12),
        ghostRing: new THREE.TorusGeometry(0.18, 0.022, 8, 24),
        smile: (() => {
          const arc = new THREE.TorusGeometry(0.03, 0.008, 8, 14, Math.PI);
          arc.rotateZ(Math.PI);
          return arc;
        })(),
        popRing: new THREE.TorusGeometry(0.18, 0.02, 8, 24),
        shard: new THREE.SphereGeometry(0.044, 10, 8),
        heart: makeHeartGeometry(THREE)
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

  function hashId(id) {
    const str = String(id || "");
    let sum = 0;
    for (let i = 0; i < str.length; i += 1) {
      sum = (sum * 31 + str.charCodeAt(i)) >>> 0;
    }
    return sum;
  }

  function buildGate(ctx, prop, runtime, assets) {
    const gate = prop.gate;
    if (!gate) return null;

    const { THREE, geometry, materials } = ctx;
    const part = ctx.part || ((g, geo, mat, s, p, r, sh) => defaultPart(THREE, g, geo, mat, s, p, r, sh));
    const addAmbient = typeof ctx.addAmbient === "function" ? ctx.addAmbient : () => {};
    const headingFor = typeof ctx.headingFor === "function" ? ctx.headingFor : defaultHeadingFor;

    const activeEvent = prop.event || runtime?.event || null;
    const worldEvents = Array.isArray(activeEvent?.worldEvents) ? activeEvent.worldEvents : [];
    const gateHit = worldEvents.some((ev) => ev && ev.type === "town-gate-hit");

    const maxHp = Math.max(1, Number(gate.maxHp ?? gate.hp ?? 2));
    const hp = Math.max(0, Math.min(maxHp, Number(gate.hp ?? 0)));

    const group = new THREE.Group();
    const archGroup = new THREE.Group();
    group.add(archGroup);

    const stoneMat = gateHit ? assets.materials.gateHitStone : materials.stone;
    const stoneDarkMat = gateHit ? assets.materials.gateHitStone : materials.stoneDark;
    const woodMat = gateHit ? assets.materials.gateHitWood : materials.wood;
    const roofMat = gateHit ? assets.materials.gateHitStone : materials.roofOrange;

    // Town stone & timber gate archway (open center for balloon path)
    [-1, 1].forEach((side) => {
      part(archGroup, geometry.box, stoneDarkMat, [0.18, 0.08, 0.18], [0, 0.04, side * 0.23]);
      part(archGroup, geometry.box, stoneMat, [0.14, 0.44, 0.14], [0, 0.26, side * 0.23]);
    });
    part(archGroup, geometry.box, stoneDarkMat, [0.17, 0.1, 0.62], [0, 0.5, 0]);
    part(archGroup, geometry.box, roofMat, [0.2, 0.06, 0.64], [0, 0.57, 0]);

    // Wooden gate doors (tilt/drop when breached to 0 HP)
    [-1, 1].forEach((side) => {
      part(
        archGroup,
        geometry.box,
        woodMat,
        [0.04, hp > 0 ? 0.32 : 0.16, 0.12],
        [0, hp > 0 ? 0.18 : 0.09, side * 0.11],
        [hp > 0 ? 0 : side * 0.35, 0, hp > 0 ? 0 : 0.25]
      );
    });

    if (gateHit) {
      let startSec = null;
      addAmbient(archGroup, (obj, base, tSec) => {
        if (startSec === null) startSec = tSec;
        const elapsed = tSec - startSec;
        if (elapsed <= 0.55) {
          const decay = 1 - elapsed / 0.55;
          obj.position.x = base.x + Math.sin(elapsed * 44) * 0.045 * decay;
          obj.position.z = base.z + Math.cos(elapsed * 37) * 0.03 * decay;
        } else {
          obj.position.x = base.x;
          obj.position.z = base.z;
        }
      });
    }

    // Floating heart HP badges above the arch, facing the front-right camera
    const baseYaw = prop.facing ? headingFor(prop.facing) : 0;
    const heartsGroup = new THREE.Group();
    heartsGroup.position.set(0, 0.74, 0);
    heartsGroup.rotation.y = -baseYaw + Math.PI / 4;
    group.add(heartsGroup);

    const spacing = Math.min(0.19, 0.5 / maxHp);
    for (let i = 0; i < maxHp; i += 1) {
      const alive = i < hp;
      const hx = (i - (maxHp - 1) / 2) * spacing;
      const hy = alive ? 0 : -0.022;

      const back = new THREE.Mesh(
        geometry.disc,
        alive ? assets.materials.heartBacking : assets.materials.heartEmptyBacking
      );
      back.position.set(hx, hy + 0.015, -0.018);
      back.scale.setScalar(alive ? 0.15 : 0.11);
      heartsGroup.add(back);

      const heart = new THREE.Mesh(
        assets.geometry.heart,
        alive ? assets.materials.heartFull : assets.materials.heartEmpty
      );
      heart.position.set(hx, hy, 0);
      heart.scale.set(alive ? 1.05 : 0.62, alive ? 1.05 : 0.62, alive ? 1 : 0.45);
      heart.castShadow = alive;
      heartsGroup.add(heart);
    }

    return group;
  }

  function buildBalloon(ctx, prop, runtime, assets) {
    const balloon = prop.balloon;
    if (!balloon) return null;

    if (balloon.status === "reached-gate") return null;

    const activeEvent = prop.event || runtime?.event || null;
    const isPoppedThisTick = Boolean(
      balloon.status === "popped" &&
      activeEvent &&
      ((balloon.poppedAtTick !== undefined && activeEvent.tick === balloon.poppedAtTick) ||
        (activeEvent.type === "town-fire" && activeEvent.town?.balloonId === balloon.id))
    );
    if (balloon.status === "popped" && !isPoppedThisTick) return null;
    if (balloon.status !== "pending" && balloon.status !== "active" && !isPoppedThisTick) return null;

    const origin = prop.at || balloon.at || balloon.path?.[0];
    if (!origin) return null;

    const { THREE, geometry, materials } = ctx;
    const part = ctx.part || ((g, geo, mat, s, p, r, sh) => defaultPart(THREE, g, geo, mat, s, p, r, sh));
    const addAmbient = typeof ctx.addAmbient === "function" ? ctx.addAmbient : () => {};
    const spacing = Number(ctx.spacing ?? 0.78);
    const terrainLift = typeof ctx.terrainLift === "function" ? ctx.terrainLift : () => 0;
    const headingFor = typeof ctx.headingFor === "function" ? ctx.headingFor : defaultHeadingFor;
    const makeLabel = typeof ctx.makeLabel === "function" ? ctx.makeLabel : null;

    const group = new THREE.Group();
    const baseYaw = prop.facing ? headingFor(prop.facing) : 0;
    const worldAligned = new THREE.Group();
    worldAligned.rotation.y = -baseYaw;
    group.add(worldAligned);

    const seed = hashId(balloon.id);
    const palette = assets.palettes[seed % assets.palettes.length];

    // Draw future path dots relative to current anchor origin
    if (balloon.status === "pending" || balloon.status === "active") {
      const path = Array.isArray(balloon.path) ? balloon.path : [];
      const startIdx = balloon.status === "pending" ? 0 : Math.max(0, Number(balloon.stepIndex ?? 0)) + 1;
      for (let i = startIdx; i < path.length; i += 1) {
        const pt = path[i];
        const prev = i === startIdx ? origin : path[i - 1];
        const dx = (Number(pt.x) - Number(origin.x)) * spacing;
        const dy = terrainLift(pt) - terrainLift(origin);
        const dz = (Number(pt.y) - Number(origin.y)) * spacing;

        const px = (Number(prev.x) - Number(origin.x)) * spacing;
        const py = terrainLift(prev) - terrainLift(origin);
        const pz = (Number(prev.y) - Number(origin.y)) * spacing;

        if (prev && (Number(prev.x) !== Number(pt.x) || Number(prev.y) !== Number(pt.y))) {
          const midDot = new THREE.Mesh(assets.geometry.halfDot, palette.dot);
          midDot.position.set((px + dx) / 2, (py + dy) / 2 + 0.024, (pz + dz) / 2);
          worldAligned.add(midDot);
        }

        const dot = new THREE.Mesh(assets.geometry.pathDot, palette.dot);
        dot.position.set(dx, dy + 0.026, dz);
        worldAligned.add(dot);
      }
    }

    if (balloon.status === "pending") {
      const ghostRing = new THREE.Mesh(assets.geometry.ghostRing, palette.dot);
      ghostRing.rotation.x = Math.PI / 2;
      ghostRing.position.set(0, 0.032, 0);
      worldAligned.add(ghostRing);

      const ghostOrb = new THREE.Mesh(geometry.ball, palette.dot);
      ghostOrb.scale.set(0.18, 0.18, 0.18);
      ghostOrb.position.set(0, 0.16, 0);
      worldAligned.add(ghostOrb);

      if (Number(balloon.spawnTick || 0) > 0 && makeLabel) {
        const label = new THREE.Sprite(makeLabel(`T${balloon.spawnTick}`));
        label.scale.set(0.66, 0.19, 1);
        label.position.set(0, 0.45, 0);
        label.renderOrder = 10;
        worldAligned.add(label);
      }
      return group;
    }

    if (balloon.status === "active") {
      const shadowDisc = new THREE.Mesh(geometry.disc, assets.materials.shadowDisc);
      shadowDisc.rotation.x = -Math.PI / 2;
      shadowDisc.position.set(0, 0.015, 0);
      shadowDisc.scale.set(0.32, 0.32, 1);
      worldAligned.add(shadowDisc);

      const bodyGroup = new THREE.Group();
      bodyGroup.position.set(0, 0.29, 0);
      worldAligned.add(bodyGroup);

      // Cute plump bubble body
      part(bodyGroup, geometry.ball, palette.body, [0.42, 0.39, 0.42], [0, 0, 0]);
      // Tied bottom knot
      part(bodyGroup, geometry.pineCone, palette.body, [0.22, 0.16, 0.22], [0, -0.195, 0], [Math.PI, 0, 0]);
      // Glossy top-left bubble shine
      part(bodyGroup, geometry.ball, assets.materials.shine, [0.09, 0.055, 0.05], [-0.08, 0.11, 0.11], [0.2, 0, 0.4], false);

      // Friendly face angled toward the front-right camera
      const faceGroup = new THREE.Group();
      faceGroup.rotation.y = 0.48;
      bodyGroup.add(faceGroup);

      [-1, 1].forEach((side) => {
        part(faceGroup, geometry.catEye, materials.catEye, [0.95, 1.15, 0.65], [side * 0.072, 0.03, 0.188]);
        part(faceGroup, geometry.ball, assets.materials.shine, [0.022, 0.022, 0.022], [side * 0.082, 0.046, 0.212], [0, 0, 0], false);
        part(faceGroup, geometry.ball, assets.materials.cheek, [0.048, 0.032, 0.028], [side * 0.124, -0.014, 0.16], [0, 0, 0], false);
      });

      const smile = new THREE.Mesh(assets.geometry.smile, materials.catEye);
      smile.position.set(0, -0.025, 0.198);
      faceGroup.add(smile);

      const phase = (seed % 17) * 0.6;
      addAmbient(bodyGroup, (obj, base, tSec) => {
        obj.position.y = base.y + Math.sin(tSec * 3.0 + phase) * 0.045;
      });
      return group;
    }

    // Popped on this tick: burst of pastel droplets expanding and hiding after 0.4s
    const popGroup = new THREE.Group();
    popGroup.position.set(0, 0.29, 0);
    worldAligned.add(popGroup);

    const ring = new THREE.Mesh(assets.geometry.popRing, assets.materials.popRing);
    ring.rotation.x = Math.PI / 2;
    ring.scale.setScalar(0.95);
    popGroup.add(ring);

    const shards = [];
    for (let i = 0; i < 8; i += 1) {
      const angle = (i * Math.PI * 2) / 8;
      const uy = i % 2 === 0 ? 0.35 : -0.15;
      const ux = Math.cos(angle);
      const uz = Math.sin(angle);
      const mat = i % 3 === 0 ? assets.materials.popGold : palette.shard;
      const shard = new THREE.Mesh(assets.geometry.shard, mat);
      const initialRadius = 0.18;
      shard.position.set(ux * initialRadius, uy * initialRadius, uz * initialRadius);
      shard.scale.setScalar(0.85);
      popGroup.add(shard);
      shards.push({ mesh: shard, ux, uy, uz });
    }

    let startSec = null;
    addAmbient(popGroup, (obj, _base, tSec) => {
      if (startSec === null) startSec = tSec;
      const elapsed = tSec - startSec;
      if (elapsed > 0.4) {
        obj.visible = false;
        return;
      }
      obj.visible = true;
      const p = elapsed / 0.4;
      const radius = 0.08 + p * 0.28;
      const shardScale = Math.max(0.05, 1 - p * 0.88);
      for (const s of shards) {
        s.mesh.position.set(s.ux * radius, s.uy * radius, s.uz * radius);
        s.mesh.scale.setScalar(shardScale);
      }
      ring.scale.setScalar(0.6 + p * 1.15);
    });

    return group;
  }

  root.CodeQuestWorldProps.register("balloon", function buildBalloonOrGate(ctx, prop, runtime) {
    if (!prop) return null;
    const assets = ensureAssets(ctx.THREE);
    if (prop.isGate) {
      return buildGate(ctx, prop, runtime, assets);
    }
    if (prop.balloon) {
      return buildBalloon(ctx, prop, runtime, assets);
    }
    return null;
  });
})(typeof globalThis !== "undefined" ? globalThis : window);

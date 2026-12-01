// 归属工单：11（阶段 3 邮局邮箱）
(function (root) {
  "use strict";

  const assetCache = new WeakMap();

  function ensureAssets(THREE) {
    const existing = assetCache.get(THREE);
    if (existing) return existing;

    const StdMat = THREE.MeshStandardMaterial;
    const ToyMat = THREE.MeshPhysicalMaterial || StdMat;
    const hasCone = typeof THREE.ConeGeometry === "function";

    const assets = {
      materials: {
        stone: new StdMat({ color: 0xe2cfb0, roughness: 0.78 }),
        wood: new StdMat({ color: 0xc28143, roughness: 0.74 }),
        woodDark: new StdMat({ color: 0x824f27, roughness: 0.8 }),
        brass: new ToyMat({ color: 0xf0be43, roughness: 0.32, metalness: 0.35 }),
        bodyCream: new StdMat({ color: 0xfff5e1, roughness: 0.56 }),
        roofRed: new ToyMat({ color: 0xe34b42, roughness: 0.42, clearcoat: 0.25 }),
        flagRed: new ToyMat({
          color: 0xff3b30,
          roughness: 0.36,
          clearcoat: 0.25,
          emissive: 0x8c1610,
          emissiveIntensity: 0.22
        }),
        slotDark: new StdMat({ color: 0x3b2b22, roughness: 0.85 }),
        envelopeWhite: new ToyMat({ color: 0xffffff, roughness: 0.38, clearcoat: 0.15 }),
        envelopeCrease: new StdMat({ color: 0xd8dee9, roughness: 0.55 }),
        sealRed: new ToyMat({ color: 0xe11d48, roughness: 0.32, clearcoat: 0.35 }),
        starGold: new ToyMat({
          color: 0xffe45e,
          roughness: 0.22,
          clearcoat: 0.7,
          emissive: 0xffb703,
          emissiveIntensity: 0.78
        })
      },
      geometry: {
        box: new THREE.BoxGeometry(1, 1, 1),
        plinth: new THREE.CylinderGeometry(0.11, 0.13, 0.045, 10),
        post: new THREE.CylinderGeometry(0.036, 0.042, 0.32, 10),
        dome: new THREE.CylinderGeometry(0.105, 0.105, 0.25, 14),
        pin: new THREE.CylinderGeometry(0.014, 0.014, 0.03, 8),
        sparkle: hasCone
          ? new THREE.ConeGeometry(0.032, 0.072, 4)
          : new THREE.BoxGeometry(0.045, 0.072, 0.045),
        orb: new THREE.SphereGeometry(0.022, 8, 8)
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

  function resolveMailbox(prop, runtime) {
    const rawMailbox = prop?.mailbox && typeof prop.mailbox === "object" ? prop.mailbox : null;
    const mailboxId = rawMailbox?.id ?? prop?.mailboxId ?? prop?.id ?? null;
    const runtimeBoxes = runtime?.liveState?.town?.mailboxes
      || runtime?.simState?.town?.mailboxes
      || runtime?.mission?.town?.mailboxes
      || null;
    const runtimeMatch = (!rawMailbox && mailboxId && Array.isArray(runtimeBoxes))
      ? runtimeBoxes.find((m) => m && m.id === mailboxId)
      : null;
    const mailbox = rawMailbox || runtimeMatch || prop || {};
    const delivered = prop?.delivered !== undefined && prop?.delivered !== null
      ? Boolean(prop.delivered)
      : Boolean(mailbox.delivered);
    return { mailboxId: mailbox.id ?? mailboxId, delivered };
  }

  /**
   * Build a 3D toy-town wooden-post red-top mailbox.
   * When delivered is true: side red flag rises upright, a sealing-wax envelope peeks out, and gold stars rotate above.
   * When delivered is false: side red flag rests flat along the side.
   */
  root.CodeQuestWorldProps.register("mailbox", function buildMailbox(ctx, prop, runtime) {
    const { THREE } = ctx;
    const assets = ensureAssets(THREE);
    const mat = ctx.materials || {};
    const addPart = typeof ctx.part === "function"
      ? ctx.part
      : (g, geo, m, s, p, r, sh) => defaultPart(THREE, g, geo, m, s, p, r, sh);
    const addAmbient = typeof ctx.addAmbient === "function" ? ctx.addAmbient : () => {};

    const { mailboxId, delivered } = resolveMailbox(prop, runtime);

    const stoneMat = mat.stone || assets.materials.stone;
    const woodMat = mat.wood || assets.materials.wood;
    const woodDarkMat = mat.woodDark || assets.materials.woodDark;
    const bodyMat = mat.wallCream || assets.materials.bodyCream;
    const roofRedMat = assets.materials.roofRed;
    const flagRedMat = assets.materials.flagRed;

    const group = new THREE.Group();
    group.userData = { kind: "mailbox", mailboxId, delivered };

    // Ground plinth + wooden support post + cross-arm
    addPart(group, assets.geometry.plinth, stoneMat, [1, 1, 1], [0, 0.022, 0]);
    addPart(group, assets.geometry.post, woodMat, [1, 1, 1], [0, 0.18, 0]);
    addPart(group, assets.geometry.box, woodDarkMat, [0.18, 0.032, 0.24], [0, 0.34, 0]);

    // Cream mailbox body + rounded red roof arch + side nameplate
    addPart(group, assets.geometry.box, bodyMat, [0.21, 0.12, 0.25], [0, 0.415, 0]);
    addPart(group, assets.geometry.dome, roofRedMat, [1, 1, 1], [0, 0.475, 0], [Math.PI / 2, 0, 0]);
    addPart(group, assets.geometry.box, assets.materials.brass, [0.012, 0.038, 0.11], [-0.108, 0.415, 0], [0, 0, 0], false);
    // Front door rim + mail slot
    addPart(group, assets.geometry.box, roofRedMat, [0.19, 0.11, 0.016], [0, 0.42, 0.128]);
    addPart(group, assets.geometry.box, assets.materials.slotDark, [0.13, 0.026, 0.02], [0, 0.445, 0.135], [0, 0, 0], false);

    // Side red indicator flag: upright when delivered, lowered flat when not delivered
    const flagGroup = new THREE.Group();
    flagGroup.userData = { role: "mailbox-flag", raised: delivered };
    flagGroup.position.set(0.118, 0.445, 0.01);
    flagGroup.rotation.x = delivered ? 0 : Math.PI / 2;

    addPart(flagGroup, assets.geometry.pin, woodDarkMat, [1, 1, 1], [0, 0, 0], [0, 0, Math.PI / 2], false);
    addPart(flagGroup, assets.geometry.box, flagRedMat, [0.016, 0.16, 0.018], [0.01, 0.08, 0], [0, 0, 0], false);
    addPart(flagGroup, assets.geometry.box, flagRedMat, [0.018, 0.068, 0.086], [0.012, 0.138, 0.036], [0, 0, 0], false);
    group.add(flagGroup);

    if (delivered) {
      // Peeking sealing-wax envelope sticking out of the front mail slot
      const envelopeGroup = new THREE.Group();
      envelopeGroup.userData = { role: "mailbox-envelope" };
      envelopeGroup.position.set(0, 0.445, 0.165);
      envelopeGroup.rotation.x = 0.18;
      addPart(envelopeGroup, assets.geometry.box, assets.materials.envelopeWhite, [0.115, 0.018, 0.092], [0, 0, 0], [0, 0, 0], false);
      addPart(envelopeGroup, assets.geometry.box, assets.materials.envelopeCrease, [0.072, 0.006, 0.01], [-0.02, 0.01, -0.008], [0, 0.52, 0], false);
      addPart(envelopeGroup, assets.geometry.box, assets.materials.envelopeCrease, [0.072, 0.006, 0.01], [0.02, 0.01, -0.008], [0, -0.52, 0], false);
      addPart(envelopeGroup, assets.geometry.orb, assets.materials.sealRed, [0.75, 0.45, 0.75], [0, 0.012, 0.012], [0, 0, 0], false);
      group.add(envelopeGroup);

      // Hovering golden rotating starlight above the delivered mailbox
      const sparkleGroup = new THREE.Group();
      sparkleGroup.userData = { role: "mailbox-sparkle" };
      sparkleGroup.position.set(0, 0.72, 0);

      addPart(sparkleGroup, assets.geometry.sparkle, assets.materials.starGold, [1, 1, 1], [0, 0.034, 0], [0, 0, 0], false);
      addPart(sparkleGroup, assets.geometry.sparkle, assets.materials.starGold, [1, 1, 1], [0, -0.034, 0], [Math.PI, 0, 0], false);
      addPart(sparkleGroup, assets.geometry.orb, assets.materials.starGold, [0.75, 0.75, 0.75], [-0.11, -0.04, 0.05], [0, 0, 0], false);
      addPart(sparkleGroup, assets.geometry.orb, assets.materials.starGold, [0.65, 0.65, 0.65], [0.12, -0.02, -0.04], [0, 0, 0], false);
      group.add(sparkleGroup);

      addAmbient(sparkleGroup, (obj, base, t) => {
        obj.position.y = (base ? base.y : 0.72) + Math.sin(t * 3.1) * 0.032;
        obj.rotation.y = (base ? base.ry : 0) + t * 1.9;
      });
    }

    return group;
  });
})(typeof globalThis !== "undefined" ? globalThis : window);

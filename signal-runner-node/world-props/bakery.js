// 归属工单：01（v2.3 面包房 bakery 与蓝顶铁匠铺 blacksmith 3D 道具）
(function (root) {
  "use strict";

  let cached = null;
  let cachedThree = null;

  function makeRoofShape(THREE) {
    const shape = new THREE.Shape();
    shape.moveTo(-0.5, 0);
    shape.lineTo(0.5, 0);
    shape.lineTo(0, 0.58);
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 1,
      bevelEnabled: true,
      bevelSize: 0.03,
      bevelThickness: 0.03,
      bevelSegments: 2
    });
    geo.translate(0, 0, -0.5);
    geo.rotateY(Math.PI / 2);
    geo.computeVertexNormals();
    return geo;
  }

  function makeBlueStripeTexture(THREE) {
    if (typeof document === "undefined" || typeof THREE.CanvasTexture !== "function") return null;
    try {
      const canvas = document.createElement("canvas");
      canvas.width = 128;
      canvas.height = 128;
      const ctx2d = canvas.getContext("2d");
      if (!ctx2d) return null;
      for (let i = 0; i < 8; i += 1) {
        ctx2d.fillStyle = i % 2 === 0 ? "#4c9be8" : "#3277cc";
        ctx2d.fillRect((i * 128) / 8, 0, 128 / 8, 128);
      }
      const texture = new THREE.CanvasTexture(canvas);
      if (THREE.SRGBColorSpace !== undefined) texture.colorSpace = THREE.SRGBColorSpace;
      if (THREE.RepeatWrapping !== undefined) {
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;
      }
      texture.needsUpdate = true;
      return texture;
    } catch (_) {
      return null;
    }
  }

  function ensureAssets(THREE) {
    if (cached && cachedThree === THREE) return cached;
    cachedThree = THREE;
    const blueRoofTex = makeBlueStripeTexture(THREE);
    const roofGeo = typeof THREE.Shape === "function" && typeof THREE.ExtrudeGeometry === "function"
      ? makeRoofShape(THREE)
      : new THREE.BoxGeometry(1, 1, 1);

    cached = {
      materials: {
        stone: new THREE.MeshStandardMaterial({ color: 0xe8d5b0, roughness: 0.7 }),
        stoneDark: new THREE.MeshStandardMaterial({ color: 0x9aa4bd, roughness: 0.75 }),
        wallCream: new THREE.MeshStandardMaterial({ color: 0xfbe8c4, roughness: 0.62 }),
        brick: new THREE.MeshStandardMaterial({ color: 0xc85a32, roughness: 0.72 }),
        roofOrange: new THREE.MeshStandardMaterial({ color: 0xe5843c, roughness: 0.5 }),
        roofBlue: new THREE.MeshStandardMaterial(
          blueRoofTex
            ? { map: blueRoofTex, color: 0xffffff, roughness: 0.46 }
            : { color: 0x4b99e8, roughness: 0.48 }
        ),
        wood: new THREE.MeshStandardMaterial({ color: 0xc98a4b, roughness: 0.74 }),
        woodDark: new THREE.MeshStandardMaterial({ color: 0x7c4a24, roughness: 0.8 }),
        ironDark: new THREE.MeshStandardMaterial({ color: 0x262b3d, roughness: 0.35, metalness: 0.55 }),
        forgeGlow: new THREE.MeshStandardMaterial({
          color: 0xff8c24,
          roughness: 0.25,
          emissive: 0xff5a00,
          emissiveIntensity: 0.95
        }),
        smoke: new THREE.MeshStandardMaterial({
          color: 0xffffff,
          roughness: 0.92,
          transparent: true,
          opacity: 0.88
        }),
        breadGold: new THREE.MeshStandardMaterial({ color: 0xf4b942, roughness: 0.48 }),
        signBoard: new THREE.MeshStandardMaterial({ color: 0xffe49c, roughness: 0.45 })
      },
      geometry: {
        box: new THREE.BoxGeometry(1, 1, 1),
        roof: roofGeo,
        sphere: new THREE.SphereGeometry(0.5, 12, 10),
        cylinder: new THREE.CylinderGeometry(0.5, 0.5, 1, 14)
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

  function addRisingSmoke(THREE, addPart, addAmbient, assets, group, x, baseY, z) {
    const puffs = [
      { radius: 0.085, phase: 0.0 },
      { radius: 0.11, phase: 0.34 },
      { radius: 0.075, phase: 0.68 }
    ];
    puffs.forEach((cfg, index) => {
      const puff = addPart(
        group,
        assets.geometry.sphere,
        assets.materials.smoke,
        [cfg.radius, cfg.radius * 0.85, cfg.radius],
        [x + (index - 1) * 0.015, baseY + index * 0.09, z],
        [0, 0, 0],
        false
      );
      addAmbient(puff, (obj, base, t) => {
        const cycle = (t * 0.48 + cfg.phase) % 1;
        obj.position.y = baseY + cycle * 0.28;
        obj.position.x = base.x + Math.sin(t * 2.2 + index) * 0.018;
        const scalePulse = cfg.radius * (0.75 + Math.sin(cycle * Math.PI) * 0.45);
        obj.scale.set(scalePulse, scalePulse * 0.85, scalePulse);
      });
    });
  }

  /**
   * Build the 3D toy-town bakery building with brick oven, rising smoke, and bread signboard.
   */
  root.CodeQuestWorldProps.register("bakery", function buildBakery(ctx) {
    const { THREE } = ctx;
    const assets = ensureAssets(THREE);
    const mat = ctx.materials || {};
    const addPart = typeof ctx.part === "function"
      ? ctx.part
      : (g, geo, m, s, p, r, sh) => defaultPart(THREE, g, geo, m, s, p, r, sh);
    const addAmbient = typeof ctx.addAmbient === "function" ? ctx.addAmbient : () => {};

    const roofGeo = ctx.geometry?.roof || assets.geometry.roof;
    const group = new THREE.Group();
    group.userData.kind = "bakery";

    // Foundation + cream cottage body + orange roof
    addPart(group, assets.geometry.box, mat.stone || assets.materials.stone, [0.48, 0.04, 0.42], [0, 0.02, 0]);
    addPart(group, assets.geometry.box, mat.wallCream || assets.materials.wallCream, [0.36, 0.25, 0.30], [0.02, 0.16, 0]);
    addPart(group, roofGeo, mat.roofOrange || assets.materials.roofOrange, [0.44, 0.30, 0.40], [0.02, 0.285, 0]);

    // Brick baking oven + chimney on left side
    addPart(group, assets.geometry.box, assets.materials.brick, [0.14, 0.20, 0.18], [-0.18, 0.12, -0.02]);
    addPart(group, assets.geometry.box, assets.materials.brick, [0.08, 0.18, 0.08], [-0.18, 0.31, -0.02]);
    addPart(group, assets.geometry.box, assets.materials.stoneDark, [0.10, 0.024, 0.10], [-0.18, 0.41, -0.02]);
    addPart(group, assets.geometry.box, assets.materials.forgeGlow, [0.07, 0.065, 0.02], [-0.18, 0.09, 0.072], [0, 0, 0], false);

    // Door, awning, display counter, loaves, and bread signboard
    addPart(group, assets.geometry.box, mat.woodDark || assets.materials.woodDark, [0.09, 0.15, 0.024], [0.08, 0.10, 0.152]);
    addPart(group, assets.geometry.box, mat.awning || assets.materials.roofOrange, [0.24, 0.03, 0.11], [-0.02, 0.22, 0.19], [0.28, 0, 0]);
    addPart(group, assets.geometry.box, mat.wood || assets.materials.wood, [0.18, 0.08, 0.08], [-0.04, 0.06, 0.19]);
    addPart(group, assets.geometry.sphere, assets.materials.breadGold, [0.065, 0.042, 0.045], [-0.08, 0.11, 0.195]);
    addPart(group, assets.geometry.sphere, assets.materials.breadGold, [0.065, 0.042, 0.045], [0.00, 0.11, 0.195]);

    // Bread signboard above door
    addPart(group, assets.geometry.box, assets.materials.signBoard, [0.13, 0.06, 0.024], [0.08, 0.23, 0.165]);
    addPart(group, assets.geometry.sphere, assets.materials.breadGold, [0.075, 0.04, 0.026], [0.08, 0.23, 0.182], [0, 0, 0], false);

    addRisingSmoke(THREE, addPart, addAmbient, assets, group, -0.18, 0.46, -0.02);
    return group;
  });

  /**
   * Build the 3D blue-roofed smoking blacksmith workshop with glowing furnace, anvil, and ammo crate.
   */
  root.CodeQuestWorldProps.register("blacksmith", function buildBlacksmith(ctx) {
    const { THREE } = ctx;
    const assets = ensureAssets(THREE);
    const mat = ctx.materials || {};
    const addPart = typeof ctx.part === "function"
      ? ctx.part
      : (g, geo, m, s, p, r, sh) => defaultPart(THREE, g, geo, m, s, p, r, sh);
    const addAmbient = typeof ctx.addAmbient === "function" ? ctx.addAmbient : () => {};

    const roofGeo = ctx.geometry?.roof || assets.geometry.roof;
    const group = new THREE.Group();
    group.userData.kind = "blacksmith";

    // Dark stone workshop pad + forge house + striped cobalt-blue roof
    addPart(group, assets.geometry.box, assets.materials.stoneDark, [0.56, 0.042, 0.50], [0, 0.021, 0]);
    addPart(group, assets.geometry.box, mat.wallCream || assets.materials.wallCream, [0.34, 0.23, 0.26], [0.03, 0.155, -0.05]);
    addPart(group, roofGeo, assets.materials.roofBlue, [0.43, 0.30, 0.36], [0.03, 0.27, -0.05]);
    addPart(group, assets.geometry.box, mat.woodDark || assets.materials.woodDark, [0.09, 0.145, 0.024], [0.09, 0.105, 0.085]);

    // Stone smelter furnace + tall chimney + glowing orange hearth
    addPart(group, assets.geometry.box, assets.materials.stoneDark, [0.16, 0.24, 0.20], [-0.17, 0.15, -0.05]);
    addPart(group, assets.geometry.box, assets.materials.stoneDark, [0.09, 0.22, 0.09], [-0.17, 0.37, -0.05]);
    addPart(group, assets.geometry.box, assets.materials.ironDark, [0.11, 0.028, 0.11], [-0.17, 0.49, -0.05]);
    const fireMesh = addPart(group, assets.geometry.box, assets.materials.forgeGlow, [0.09, 0.08, 0.024], [-0.17, 0.10, 0.055], [0, 0, 0], false);
    addAmbient(fireMesh, (obj, _base, t) => {
      const flicker = 0.92 + Math.sin(t * 9.0) * 0.12;
      obj.scale.set(0.09 * flicker, 0.08 * flicker, 0.024);
    });

    // Black iron anvil mounted on a timber block in front right yard
    addPart(group, assets.geometry.cylinder, assets.materials.woodDark, [0.085, 0.075, 0.085], [0.14, 0.075, 0.16]);
    addPart(group, assets.geometry.box, assets.materials.ironDark, [0.07, 0.045, 0.05], [0.14, 0.13, 0.16]);
    addPart(group, assets.geometry.box, assets.materials.ironDark, [0.13, 0.036, 0.065], [0.14, 0.165, 0.16]);
    addPart(group, assets.geometry.box, assets.materials.ironDark, [0.055, 0.022, 0.036], [0.22, 0.168, 0.16], [0, 0, 0.16]);

    // Wooden ammo crate with metallic cannonballs in front left yard
    addPart(group, assets.geometry.box, mat.crate || assets.materials.wood, [0.16, 0.09, 0.12], [-0.10, 0.08, 0.16]);
    addPart(group, assets.geometry.sphere, assets.materials.ironDark, [0.046, 0.046, 0.046], [-0.135, 0.138, 0.155]);
    addPart(group, assets.geometry.sphere, assets.materials.ironDark, [0.046, 0.046, 0.046], [-0.08, 0.138, 0.175]);
    addPart(group, assets.geometry.sphere, assets.materials.ironDark, [0.046, 0.046, 0.046], [-0.105, 0.168, 0.16]);

    addRisingSmoke(THREE, addPart, addAmbient, assets, group, -0.17, 0.54, -0.05);
    return group;
  });
})(typeof globalThis !== "undefined" ? globalThis : window);

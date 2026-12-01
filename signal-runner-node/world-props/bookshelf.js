// 归属工单：13（阶段 5 图书馆书架：bookshelf）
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

    cached = {
      materials: {
        wood: new StdMat({ color: 0xb8763e, roughness: 0.72 }),
        woodDark: new StdMat({ color: 0x7d4922, roughness: 0.8 }),
        woodMid: new ToyMat({
          color: 0xd6934f,
          roughness: 0.5,
          clearcoat: 0.25,
          emissive: 0x6b4200,
          emissiveIntensity: 0.16
        }),
        woodDarkMid: new StdMat({ color: 0x995b29, roughness: 0.65 }),
        woodDim: new StdMat({ color: 0x5c5b63, roughness: 0.88 }),
        woodDarkDim: new StdMat({ color: 0x42424a, roughness: 0.9 }),
        bookRed: new ToyMat({ color: 0xe6495c, roughness: 0.45, clearcoat: 0.25 }),
        bookBlue: new ToyMat({ color: 0x3b8eea, roughness: 0.45, clearcoat: 0.25 }),
        bookGreen: new ToyMat({ color: 0x47b85e, roughness: 0.48, clearcoat: 0.2 }),
        bookAmber: new ToyMat({ color: 0xf4b63c, roughness: 0.45, clearcoat: 0.25 }),
        bookViolet: new ToyMat({ color: 0x9b6be8, roughness: 0.48, clearcoat: 0.2 }),
        bookStripe: new StdMat({ color: 0xfff3d1, roughness: 0.55 }),
        bookDimA: new StdMat({ color: 0x595e6b, roughness: 0.88 }),
        bookDimB: new StdMat({ color: 0x4b4f59, roughness: 0.9 }),
        bookStripeDim: new StdMat({ color: 0x686d78, roughness: 0.9 }),
        goldTrim: new ToyMat({
          color: 0xffe066,
          roughness: 0.24,
          metalness: 0.24,
          clearcoat: 0.75,
          emissive: 0xffb703,
          emissiveIntensity: 0.78
        }),
        midGlow: new BasicMat({
          color: 0xffd166,
          transparent: true,
          opacity: 0.42,
          depthWrite: false
        })
      },
      geometry: {
        box: new THREE.BoxGeometry(1, 1, 1),
        gem: hasOcta
          ? new THREE.OctahedronGeometry(0.5, 0)
          : new THREE.BoxGeometry(0.7, 0.7, 0.7)
      }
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

  /**
   * Build a 3-shelf warm-timber library bookcase with varied colorful books, exclusion dimming, and mid gold highlight.
   */
  root.CodeQuestWorldProps.register("bookshelf", function buildBookshelf(ctx, prop, runtime) {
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
    const hasRange = Boolean(vis && Array.isArray(vis.range) && vis.range.length >= 2);
    const excluded = hasStation && hasRange
      ? (idx < Number(vis.range[0]) || idx > Number(vis.range[1]))
      : Boolean(prop?.excluded);
    const mid = hasStation && vis
      ? (vis.focus === idx) || Boolean(prop?.mid)
      : Boolean(prop?.mid);
    const showDim = excluded && !mid;

    const group = new THREE.Group();
    group.userData = { kind: "bookshelf", excluded, mid };

    if (mid) {
      addPart(group, assets.geometry.box, assets.materials.midGlow, [0.50, 0.016, 0.28], [0, 0.01, 0], [0, 0, 0], false);
    }

    const body = new THREE.Group();
    body.userData.role = "bookshelf-body";
    if (mid) {
      body.position.set(0, 0.075, 0);
    } else if (showDim) {
      body.position.set(0, -0.04, 0);
      body.scale.set(0.84, 0.76, 0.84);
    }

    const woodMat = showDim
      ? assets.materials.woodDim
      : (mid ? assets.materials.woodMid : assets.materials.wood);
    const woodDarkMat = showDim
      ? assets.materials.woodDarkDim
      : (mid ? assets.materials.woodDarkMid : assets.materials.woodDark);
    const stripeMat = showDim ? assets.materials.bookStripeDim : assets.materials.bookStripe;
    const palette = showDim
      ? [assets.materials.bookDimA, assets.materials.bookDimB]
      : [
          assets.materials.bookRed,
          assets.materials.bookBlue,
          assets.materials.bookGreen,
          assets.materials.bookAmber,
          assets.materials.bookViolet
        ];

    // Bookcase shell: back board, side panels, stepped plinth, crown molding, and two inner shelves
    addPart(body, assets.geometry.box, woodDarkMat, [0.43, 0.48, 0.032], [0, 0.255, -0.088]);
    addPart(body, assets.geometry.box, woodMat, [0.038, 0.50, 0.21], [-0.205, 0.26, 0]);
    addPart(body, assets.geometry.box, woodMat, [0.038, 0.50, 0.21], [0.205, 0.26, 0]);
    addPart(body, assets.geometry.box, woodDarkMat, [0.46, 0.038, 0.235], [0, 0.019, 0]);
    addPart(body, assets.geometry.box, woodDarkMat, [0.47, 0.036, 0.24], [0, 0.512, 0]);
    addPart(body, assets.geometry.box, woodMat, [0.49, 0.018, 0.25], [0, 0.535, 0]);
    addPart(body, assets.geometry.box, woodMat, [0.39, 0.022, 0.19], [0, 0.18, 0]);
    addPart(body, assets.geometry.box, woodMat, [0.39, 0.022, 0.19], [0, 0.34, 0]);

    // Three varied shelves of upright & leaning colorful book spines
    const tiers = [
      {
        baseY: 0.038,
        offset: 0,
        slots: [
          { x: -0.135, w: 0.068, h: 0.120, tilt: 0 },
          { x: -0.052, w: 0.062, h: 0.104, tilt: 0 },
          { x: 0.028, w: 0.070, h: 0.122, tilt: 0 },
          { x: 0.118, w: 0.064, h: 0.108, tilt: -0.16 }
        ]
      },
      {
        baseY: 0.191,
        offset: 2,
        slots: [
          { x: -0.122, w: 0.064, h: 0.112, tilt: 0.14 },
          { x: -0.035, w: 0.068, h: 0.122, tilt: 0 },
          { x: 0.048, w: 0.060, h: 0.102, tilt: 0 },
          { x: 0.126, w: 0.068, h: 0.118, tilt: 0 }
        ]
      },
      {
        baseY: 0.351,
        offset: 4,
        slots: [
          { x: -0.136, w: 0.066, h: 0.122, tilt: 0 },
          { x: -0.056, w: 0.060, h: 0.110, tilt: 0 },
          { x: 0.022, w: 0.064, h: 0.104, tilt: -0.12 },
          { x: 0.118, w: 0.068, h: 0.116, tilt: 0 }
        ]
      }
    ];

    tiers.forEach((tier, tIdx) => {
      tier.slots.forEach((slot, sIdx) => {
        const bookMat = palette[(tier.offset + sIdx + tIdx) % palette.length];
        const cy = tier.baseY + slot.h / 2;
        addPart(
          body,
          assets.geometry.box,
          bookMat,
          [slot.w, slot.h, 0.135],
          [slot.x, cy, 0.012],
          [0, 0, slot.tilt],
          false
        );
        if ((tIdx + sIdx) % 2 === 0) {
          addPart(
            body,
            assets.geometry.box,
            stripeMat,
            [slot.w * 0.86, 0.014, 0.014],
            [slot.x, cy + slot.h * 0.22, 0.076],
            [0, 0, slot.tilt],
            false
          );
        }
      });
    });

    // Mid-point highlight: illuminated golden rim + floating diamond crest + smooth bob
    if (mid) {
      addPart(body, assets.geometry.box, assets.materials.goldTrim, [0.49, 0.026, 0.024], [0, 0.542, 0.118], [0, 0, 0], false);
      addPart(body, assets.geometry.box, assets.materials.goldTrim, [0.49, 0.026, 0.024], [0, 0.018, 0.118], [0, 0, 0], false);
      addPart(body, assets.geometry.box, assets.materials.goldTrim, [0.026, 0.53, 0.024], [-0.228, 0.28, 0.118], [0, 0, 0], false);
      addPart(body, assets.geometry.box, assets.materials.goldTrim, [0.026, 0.53, 0.024], [0.228, 0.28, 0.118], [0, 0, 0], false);
      addPart(body, assets.geometry.box, assets.materials.goldTrim, [0.49, 0.018, 0.255], [0, 0.546, 0], [0, 0, 0], false);
      addPart(body, assets.geometry.gem, assets.materials.goldTrim, [0.095, 0.105, 0.095], [0, 0.60, 0], [0, Math.PI / 4, 0], false);

      addAmbient(body, (obj, base, t) => {
        obj.position.y = base.y + Math.sin(t * 2.5) * 0.02;
      });
    }

    group.add(body);
    return group;
  });
})(typeof globalThis !== "undefined" ? globalThis : window);

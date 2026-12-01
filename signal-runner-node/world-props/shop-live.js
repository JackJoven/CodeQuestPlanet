// 归属工单：10 · 11（v2.3 阶段 3 鲜活集市商铺道具：shop-live）
(function (root) {
  "use strict";

  const assetCache = new WeakMap();

  function ensureAssets(THREE) {
    const existing = assetCache.get(THREE);
    if (existing) return existing;

    const StdMat = THREE.MeshStandardMaterial;
    const ToyMat = THREE.MeshPhysicalMaterial || StdMat;
    const BasicMat = THREE.MeshBasicMaterial || StdMat;
    const hasOcta = typeof THREE.OctahedronGeometry === "function";

    const entry = {
      materials: {
        stone: new StdMat({ color: 0xe6d3ad, roughness: 0.72 }),
        wood: new StdMat({ color: 0xc98a4b, roughness: 0.72 }),
        woodWarm: new StdMat({ color: 0xdba05c, roughness: 0.68 }),
        woodDark: new StdMat({ color: 0x7c4a24, roughness: 0.8 }),
        woodDim: new StdMat({ color: 0x786f68, roughness: 0.88 }),
        crateEmptyInterior: new StdMat({ color: 0x3b3532, roughness: 0.92 }),
        awningCoral: new StdMat({ color: 0xe85a4a, roughness: 0.52 }),
        awningCream: new StdMat({ color: 0xfff5e4, roughness: 0.6 }),
        signCream: new StdMat({ color: 0xf7e7c4, roughness: 0.64 }),
        signDim: new StdMat({ color: 0x6b707c, roughness: 0.86 }),
        signLit: new StdMat({
          color: 0xffe885,
          roughness: 0.28,
          emissive: 0xffb703,
          emissiveIntensity: 0.68
        }),
        lanternOff: new StdMat({ color: 0x6b7280, roughness: 0.82 }),
        lanternLit: new ToyMat({
          color: 0xffe26a,
          roughness: 0.22,
          clearcoat: 0.5,
          emissive: 0xffaa00,
          emissiveIntensity: 0.96
        }),
        lanternAura: new BasicMat({
          color: 0xffd166,
          transparent: true,
          opacity: 0.32,
          depthWrite: false
        }),
        breadGold: new ToyMat({ color: 0xf4b338, roughness: 0.44, clearcoat: 0.22 }),
        breadScore: new StdMat({ color: 0xffe49c, roughness: 0.52 }),
        produceGreen: new StdMat({ color: 0x5cc946, roughness: 0.48 }),
        produceOrange: new StdMat({ color: 0xff9436, roughness: 0.48 }),
        produceRed: new StdMat({ color: 0xf24b59, roughness: 0.46 }),
        priceGem: new ToyMat({
          color: 0x38bdf8,
          roughness: 0.2,
          clearcoat: 0.72,
          emissive: 0x0ea5e9,
          emissiveIntensity: 0.78
        }),
        gemGlow: new BasicMat({
          color: 0x7dd3fc,
          transparent: true,
          opacity: 0.34,
          depthWrite: false
        }),
        gemOff: new StdMat({ color: 0x525866, roughness: 0.84 })
      },
      geometry: {
        box: new THREE.BoxGeometry(1, 1, 1),
        cylinder: new THREE.CylinderGeometry(0.5, 0.5, 1, 14),
        sphere: new THREE.SphereGeometry(0.5, 12, 10),
        gem: hasOcta
          ? new THREE.OctahedronGeometry(0.5, 0)
          : new THREE.SphereGeometry(0.5, 8, 6)
      }
    };

    assetCache.set(THREE, entry);
    return entry;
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

  function hasOwn(obj, key) {
    return Boolean(obj && typeof obj === "object" && Object.prototype.hasOwnProperty.call(obj, key));
  }

  function readFiniteMapSum(map) {
    if (!map || typeof map !== "object") return { tracked: false, total: 0 };
    let tracked = false;
    let total = 0;
    for (const value of Object.values(map)) {
      if (typeof value === "number" && Number.isFinite(value)) {
        tracked = true;
        total += Math.max(0, value);
      }
    }
    return { tracked, total };
  }

  function resolveShopState(prop, runtime) {
    const hasShop = Boolean(prop?.shop && typeof prop.shop === "object");
    const explicitStocked = prop?.stocked !== undefined && prop?.stocked !== null
      ? Boolean(prop.stocked)
      : null;

    if (!hasShop) {
      const stocked = explicitStocked !== null
        ? explicitStocked
        : Boolean(runtime?.liveState?.uploaded ?? runtime?.simState?.uploaded);
      return {
        hasShop: false,
        stocked,
        outOfStock: !stocked,
        stockTotal: null,
        goodsCount: stocked ? 5 : 0,
        priceEntries: []
      };
    }

    const shop = prop.shop;
    const priceEntries = Object.entries(shop.prices || {})
      .filter(([, p]) => typeof p === "number" && Number.isFinite(p) && p >= 0);
    const stockSummary = readFiniteMapSum(shop.stock);
    const demandSummary = !stockSummary.tracked ? readFiniteMapSum(shop.demand) : { tracked: false, total: 0 };
    const tracked = stockSummary.tracked || demandSummary.tracked;
    const stockTotal = tracked
      ? (stockSummary.tracked ? stockSummary.total : demandSummary.total)
      : null;

    let stocked;
    if (explicitStocked !== null) {
      stocked = explicitStocked;
    } else if (shop.acceptEmpty === true) {
      stocked = false;
    } else if (tracked) {
      stocked = stockTotal > 0;
    } else {
      stocked = priceEntries.length > 0;
    }

    const outOfStock = !stocked;
    let goodsCount = 0;
    if (stocked) {
      goodsCount = tracked ? Math.max(1, Math.min(5, Math.round(stockTotal))) : 5;
    }

    return {
      hasShop: true,
      stocked,
      outOfStock,
      stockTotal: shop.acceptEmpty === true ? 0 : stockTotal,
      goodsCount,
      priceEntries
    };
  }

  function addBreadLoaf(addPart, assets, group, x, y, z, yaw = 0) {
    addPart(group, assets.geometry.sphere, assets.materials.breadGold, [0.092, 0.056, 0.068], [x, y, z], [0, yaw, 0]);
    addPart(group, assets.geometry.box, assets.materials.breadScore, [0.044, 0.012, 0.014], [x, y + 0.025, z], [0, yaw, 0], false);
  }

  function addEmptyCrate(THREE, addPart, assets, group) {
    const crate = new THREE.Group();
    crate.userData.role = "shop-empty-crate";
    crate.position.set(0, 0.184, 0.11);
    const dimWood = assets.materials.woodDim;
    const darkFloor = assets.materials.crateEmptyInterior;
    addPart(crate, assets.geometry.box, dimWood, [0.22, 0.016, 0.13], [0, 0.008, 0]);
    addPart(crate, assets.geometry.box, darkFloor, [0.18, 0.008, 0.09], [0, 0.017, 0], [0, 0, 0], false);
    addPart(crate, assets.geometry.box, dimWood, [0.22, 0.052, 0.018], [0, 0.036, 0.056]);
    addPart(crate, assets.geometry.box, dimWood, [0.22, 0.052, 0.018], [0, 0.036, -0.056]);
    addPart(crate, assets.geometry.box, dimWood, [0.018, 0.052, 0.13], [-0.101, 0.036, 0]);
    addPart(crate, assets.geometry.box, dimWood, [0.018, 0.052, 0.13], [0.101, 0.036, 0]);
    group.add(crate);
  }

  function addGoodsTier(THREE, addPart, assets, group, woodMat, woodDarkMat, goodsCount, shop) {
    const goodsGroup = new THREE.Group();
    goodsGroup.userData.role = "shop-goods";
    const sellsSeedOnly = Boolean(
      shop?.prices && hasOwn(shop.prices, "seed") && !hasOwn(shop.prices, "bread")
    );

    // Tier 1: Lead item on left countertop (bread loaf or seed sack)
    if (goodsCount >= 1) {
      if (sellsSeedOnly) {
        addPart(goodsGroup, assets.geometry.sphere, assets.materials.woodWarm, [0.082, 0.072, 0.072], [-0.145, 0.214, 0.11]);
        addPart(goodsGroup, assets.geometry.sphere, assets.materials.produceGreen, [0.044, 0.032, 0.038], [-0.145, 0.252, 0.11], [0, 0, 0], false);
      } else {
        addBreadLoaf(addPart, assets, goodsGroup, -0.145, 0.208, 0.11, 0.14);
      }
    }

    // Tier 2: Center loaf + storefront display crate
    if (goodsCount >= 2) {
      addBreadLoaf(addPart, assets, goodsGroup, -0.04, 0.208, 0.11, -0.12);
      addPart(goodsGroup, assets.geometry.box, woodMat, [0.15, 0.052, 0.115], [0.115, 0.21, 0.11]);
      addPart(goodsGroup, assets.geometry.box, woodDarkMat, [0.13, 0.018, 0.095], [0.115, 0.23, 0.11], [0, 0, 0], false);
    }

    // Tier 3: Fresh produce inside storefront crate
    if (goodsCount >= 3) {
      addPart(goodsGroup, assets.geometry.sphere, assets.materials.produceGreen, [0.048, 0.046, 0.048], [0.078, 0.248, 0.105]);
      addPart(goodsGroup, assets.geometry.sphere, assets.materials.produceOrange, [0.048, 0.046, 0.048], [0.118, 0.252, 0.122]);
      addPart(goodsGroup, assets.geometry.sphere, assets.materials.produceRed, [0.046, 0.044, 0.046], [0.154, 0.248, 0.098]);
    }

    // Tier 4: Lower rear shelf golden loaves & produce bin
    if (goodsCount >= 4) {
      addBreadLoaf(addPart, assets, goodsGroup, -0.115, 0.17, -0.11, 0.08);
      addBreadLoaf(addPart, assets, goodsGroup, 0.005, 0.17, -0.11, -0.1);
      addPart(goodsGroup, assets.geometry.box, woodDarkMat, [0.10, 0.042, 0.076], [0.125, 0.167, -0.11]);
      addPart(goodsGroup, assets.geometry.sphere, assets.materials.produceOrange, [0.046, 0.042, 0.046], [0.108, 0.194, -0.11]);
      addPart(goodsGroup, assets.geometry.sphere, assets.materials.produceGreen, [0.044, 0.040, 0.044], [0.144, 0.194, -0.11]);
    }

    // Tier 5: Upper rear shelf market baskets
    if (goodsCount >= 5) {
      addPart(goodsGroup, assets.geometry.sphere, assets.materials.produceRed, [0.058, 0.052, 0.058], [-0.125, 0.282, -0.11]);
      addPart(goodsGroup, assets.geometry.sphere, assets.materials.breadGold, [0.072, 0.048, 0.056], [0.0, 0.28, -0.11]);
      addPart(goodsGroup, assets.geometry.sphere, assets.materials.produceGreen, [0.058, 0.052, 0.058], [0.125, 0.282, -0.11]);
    }

    group.add(goodsGroup);
  }

  function addSignboard(THREE, addPart, addAmbient, assets, group, woodDarkMat, state) {
    const signGroup = new THREE.Group();
    signGroup.userData.role = "shop-signboard";

    addPart(signGroup, assets.geometry.box, woodDarkMat, [0.30, 0.072, 0.028], [0, 0.46, 0.145]);
    const plaqueMat = state.stocked
      ? assets.materials.signLit
      : (state.hasShop ? assets.materials.signDim : assets.materials.signCream);
    addPart(signGroup, assets.geometry.box, plaqueMat, [0.25, 0.046, 0.014], [0, 0.46, 0.16], [0, 0, 0], false);

    if (state.hasShop) {
      if (state.stocked) {
        const gemHalo = addPart(
          signGroup,
          assets.geometry.sphere,
          assets.materials.gemGlow,
          [0.088, 0.088, 0.036],
          [-0.085, 0.46, 0.172],
          [0, 0, 0],
          false
        );
        const crestGem = addPart(
          signGroup,
          assets.geometry.gem,
          assets.materials.priceGem,
          [0.052, 0.068, 0.032],
          [-0.085, 0.46, 0.174],
          [0, 0, 0],
          false
        );
        crestGem.userData.role = "shop-sign-gem";
        addAmbient(gemHalo, (obj, _base, t) => {
          const pulse = 0.86 + Math.sin(t * 3.1) * 0.18;
          obj.scale.set(0.088 * pulse, 0.088 * pulse, 0.036);
        });

        const leadPrice = state.priceEntries.length > 0
          ? Math.max(0, Math.min(4, Math.round(Number(state.priceEntries[0][1]) || 0)))
          : 0;
        const gap = 0.042;
        for (let i = 0; i < leadPrice; i += 1) {
          addPart(
            signGroup,
            assets.geometry.gem,
            assets.materials.priceGem,
            [0.028, 0.032, 0.02],
            [-0.01 + i * gap, 0.46, 0.174],
            [0, 0, 0],
            false
          );
        }
      } else {
        addPart(
          signGroup,
          assets.geometry.gem,
          assets.materials.gemOff,
          [0.044, 0.056, 0.026],
          [0, 0.46, 0.172],
          [0, 0, 0],
          false
        );
      }
    }

    group.add(signGroup);
  }

  /**
   * Build the 3D toy-town market stall ("shop-live") supporting legacy stocked/uploaded and live prop.shop states.
   */
  root.CodeQuestWorldProps.register("shop-live", function buildShopLive(ctx, prop, runtime) {
    const { THREE } = ctx;
    const assets = ensureAssets(THREE);
    const mat = ctx.materials || {};
    const addPart = typeof ctx.part === "function"
      ? ctx.part
      : (g, geo, m, s, p, r, sh) => defaultPart(THREE, g, geo, m, s, p, r, sh);
    const addAmbient = typeof ctx.addAmbient === "function" ? ctx.addAmbient : () => {};

    const stoneMat = mat.stone || assets.materials.stone;
    const woodMat = mat.wood || assets.materials.wood;
    const woodWarmMat = assets.materials.woodWarm;
    const woodDarkMat = mat.woodDark || assets.materials.woodDark;
    const state = resolveShopState(prop, runtime);

    const group = new THREE.Group();
    if (state.hasShop) {
      group.userData = {
        kind: "shop-live",
        stocked: state.stocked,
        outOfStock: state.outOfStock,
        shopId: prop.shop.id || null,
        stockTotal: state.stockTotal,
        goodsCount: state.goodsCount
      };
      if (state.priceEntries.length > 0) {
        group.userData.prices = Object.fromEntries(
          state.priceEntries.map(([k, p]) => [k, Number(p)])
        );
      }
    } else {
      group.userData = { kind: "shop-live", stocked: state.stocked };
    }

    // Stone floor pad + warm wooden counter + rear shelves
    addPart(group, assets.geometry.box, stoneMat, [0.58, 0.032, 0.50], [0, 0.016, 0]);
    addPart(group, assets.geometry.box, woodMat, [0.46, 0.13, 0.16], [0, 0.095, 0.11]);
    addPart(group, assets.geometry.box, woodWarmMat, [0.50, 0.024, 0.19], [0, 0.172, 0.11]);

    addPart(group, assets.geometry.box, woodDarkMat, [0.46, 0.28, 0.026], [0, 0.17, -0.17]);
    addPart(group, assets.geometry.box, woodWarmMat, [0.42, 0.022, 0.10], [0, 0.135, -0.11]);
    addPart(group, assets.geometry.box, woodWarmMat, [0.42, 0.022, 0.10], [0, 0.245, -0.11]);

    // Four wooden support posts (rear taller than front for sloped awning)
    [
      [-0.22, 0.22, -0.16, 0.40],
      [0.22, 0.22, -0.16, 0.40],
      [-0.22, 0.19, 0.17, 0.34],
      [0.22, 0.19, 0.17, 0.34]
    ].forEach(([px, py, pz, height]) => {
      addPart(group, assets.geometry.cylinder, woodDarkMat, [0.036, height, 0.036], [px, py, pz]);
    });

    // Coral-cream 3D striped sloped awning roof + front valance scallops (zero DOM/Canvas)
    addPart(group, assets.geometry.box, woodDarkMat, [0.52, 0.028, 0.04], [0, 0.435, -0.175]);
    [-0.225, -0.135, -0.045, 0.045, 0.135, 0.225].forEach((sx, idx) => {
      const stripeMat = idx % 2 === 0 ? assets.materials.awningCoral : assets.materials.awningCream;
      addPart(group, assets.geometry.box, stripeMat, [0.09, 0.034, 0.43], [sx, 0.385, 0.01], [0.18, 0, 0]);
    });
    [-0.20, -0.12, -0.04, 0.04, 0.12, 0.20].forEach((vx, idx) => {
      const tabMat = idx % 2 === 0 ? assets.materials.awningCoral : assets.materials.awningCream;
      addPart(group, assets.geometry.box, tabMat, [0.074, 0.038, 0.02], [vx, 0.338, 0.22], [0.18, 0, 0]);
    });

    // Corner hanging lanterns (register aura ambient first when stocked for consistent animation hook)
    [-0.23, 0.23].forEach((lx, idx) => {
      addPart(group, assets.geometry.box, woodDarkMat, [0.014, 0.044, 0.014], [lx, 0.325, 0.20]);
      addPart(group, assets.geometry.box, woodDarkMat, [0.046, 0.014, 0.046], [lx, 0.302, 0.20]);
      addPart(group, assets.geometry.box, woodDarkMat, [0.046, 0.014, 0.046], [lx, 0.248, 0.20]);
      addPart(
        group,
        assets.geometry.sphere,
        state.stocked ? assets.materials.lanternLit : assets.materials.lanternOff,
        [0.052, 0.062, 0.052],
        [lx, 0.275, 0.20],
        [0, 0, 0],
        false
      );
      if (state.stocked) {
        const aura = addPart(
          group,
          assets.geometry.sphere,
          assets.materials.lanternAura,
          [0.088, 0.096, 0.088],
          [lx, 0.275, 0.20],
          [0, 0, 0],
          false
        );
        addAmbient(aura, (obj, _base, t) => {
          const pulse = 0.88 + Math.sin(t * 2.8 + idx * 0.9) * 0.18;
          obj.scale.set(0.088 * pulse, 0.096 * pulse, 0.088 * pulse);
        });
      }
    });

    // Horizontal shop signboard (+ glowing gem crest/price pips when active prop.shop)
    addSignboard(THREE, addPart, addAmbient, assets, group, woodDarkMat, state);

    // Display goods proportional to remaining stock/demand, or dimmed empty crate when outOfStock
    if (state.stocked) {
      addGoodsTier(THREE, addPart, assets, group, woodMat, woodDarkMat, state.goodsCount, prop?.shop);
    } else if (state.hasShop && state.outOfStock) {
      addEmptyCrate(THREE, addPart, assets, group);
    }

    return group;
  });
})(typeof globalThis !== "undefined" ? globalThis : window);

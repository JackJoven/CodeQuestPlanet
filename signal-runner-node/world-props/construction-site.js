// 归属工单：02（第 9 课盖房工地道具）
(function (root) {
  "use strict";

  let cachedMaterials = null;
  let cachedThree = null;

  function makeAwningStripeTexture(THREE) {
    if (typeof document === "undefined" || typeof THREE.CanvasTexture !== "function") return null;
    try {
      const surface = document.createElement("canvas");
      surface.width = 64;
      surface.height = 64;
      const paint = surface.getContext("2d");
      if (!paint) return null;
      for (let i = 0; i < 6; i += 1) {
        paint.fillStyle = i % 2 ? "#ffffff" : "#5aa9f0";
        paint.fillRect((i * 64) / 6, 0, 64 / 6, 64);
      }
      const tex = new THREE.CanvasTexture(surface);
      if (THREE.SRGBColorSpace !== undefined) tex.colorSpace = THREE.SRGBColorSpace;
      tex.needsUpdate = true;
      return tex;
    } catch (_) {
      return null;
    }
  }

  function ensureMaterials(THREE) {
    if (!cachedMaterials || cachedThree !== THREE) {
      cachedThree = THREE;
      const stripeTex = makeAwningStripeTexture(THREE);
      cachedMaterials = {
        alertRed: new THREE.MeshStandardMaterial({
          color: 0xff2e3d,
          roughness: 0.3,
          emissive: 0xd91424,
          emissiveIntensity: 0.72
        }),
        starGlow: new THREE.MeshStandardMaterial({
          color: 0xffe666,
          roughness: 0.22,
          emissive: 0xffb703,
          emissiveIntensity: 0.75
        }),
        foundation: new THREE.MeshStandardMaterial({
          color: 0xe6d3ad,
          roughness: 0.72
        }),
        brick: new THREE.MeshStandardMaterial({
          color: 0xc85a32,
          roughness: 0.72
        }),
        smoke: new THREE.MeshStandardMaterial({
          color: 0xffffff,
          roughness: 0.92,
          transparent: true,
          opacity: 0.88
        }),
        breadGold: new THREE.MeshStandardMaterial({
          color: 0xf4b942,
          roughness: 0.45
        }),
        signBoard: new THREE.MeshStandardMaterial({
          color: 0xffe49c,
          roughness: 0.45
        }),
        awningStripe: new THREE.MeshStandardMaterial(
          stripeTex
            ? { map: stripeTex, color: 0xffffff, roughness: 0.58 }
            : { color: 0x5aa9f0, roughness: 0.55 }
        ),
        produceGreen: new THREE.MeshStandardMaterial({ color: 0x6fcf4a, roughness: 0.5 }),
        produceOrange: new THREE.MeshStandardMaterial({ color: 0xff9a3c, roughness: 0.5 }),
        flowerPink: new THREE.MeshStandardMaterial({ color: 0xff7aa8, roughness: 0.48 }),
        leafGreen: new THREE.MeshStandardMaterial({ color: 0x4fb43c, roughness: 0.6 }),
        roofBlue: new THREE.MeshStandardMaterial({ color: 0x5aa7e6, roughness: 0.5 }),
        sphereGeo: typeof THREE.SphereGeometry === "function" ? new THREE.SphereGeometry(0.5, 10, 8) : null
      };
    }
    return cachedMaterials;
  }

  function resolveBuildFailure(prop, runtime) {
    if (prop && prop.lastFailure !== undefined) {
      if (prop.lastFailure && prop.lastFailure.action === "build") {
        return prop.lastFailure;
      }
      const event = runtime?.event;
      if (event?.type === "town-build" && event.failure) {
        return {
          action: "build",
          failure: event.failure,
          siteId: event.town?.siteId,
          part: event.town?.part,
          at: event.town?.at
        };
      }
      return null;
    }
    const event = runtime?.event;
    if (event?.type === "town-build" && event.failure) {
      return {
        action: "build",
        failure: event.failure,
        siteId: event.town?.siteId,
        part: event.town?.part,
        at: event.town?.at
      };
    }
    const townFailure = runtime?.liveState?.town?.lastFailure || runtime?.simState?.town?.lastFailure || null;
    return townFailure && townFailure.action === "build" ? townFailure : null;
  }

  function matchesFailureSite(failure, site) {
    if (!failure || failure.action !== "build") return false;
    if (site?.id && failure.siteId && failure.siteId === site.id) return true;
    if (site?.at && failure.at) {
      return Number(failure.at.x) === Number(site.at.x)
        && Number(failure.at.y) === Number(site.at.y);
    }
    return false;
  }

  function addEmptyStakes(group, ctx, local) {
    const { geometry, materials, part } = ctx;
    const geoBox = geometry.box;
    const geoCylinder = geometry.cylinder || geoBox;

    part(group, geoBox, local.foundation, [0.50, 0.036, 0.46], [0, 0.018, 0]);
    part(group, geoBox, materials.stone || local.foundation, [0.40, 0.012, 0.36], [0, 0.04, 0], [0, 0, 0], false);

    const corners = [
      [-0.21, -0.19],
      [0.21, -0.19],
      [-0.21, 0.19],
      [0.21, 0.19]
    ];
    for (const [sx, sz] of corners) {
      part(group, geoCylinder, materials.woodDark || materials.wood, [0.044, 0.18, 0.044], [sx, 0.09, sz]);
      part(group, geoBox, materials.wood || materials.woodDark, [0.058, 0.028, 0.058], [sx, 0.185, sz]);
    }
  }

  function addWalls(group, ctx, hasRoof) {
    const { geometry, materials, part } = ctx;
    const geoBox = geometry.box;

    part(group, geoBox, materials.stoneDark || materials.stone, [0.42, 0.036, 0.38], [0, 0.018, 0]);
    part(group, geoBox, materials.wallCream, [0.34, 0.25, 0.30], [0, 0.16, 0]);

    if (!hasRoof) {
      part(group, geoBox, materials.wood, [0.36, 0.026, 0.045], [0, 0.295, 0.125]);
      part(group, geoBox, materials.wood, [0.36, 0.026, 0.045], [0, 0.295, -0.125]);
      part(group, geoBox, materials.wood, [0.045, 0.026, 0.30], [-0.155, 0.295, 0]);
      part(group, geoBox, materials.wood, [0.045, 0.026, 0.30], [0.155, 0.295, 0]);
    }
  }

  function addRoof(group, ctx) {
    const { geometry, materials, part } = ctx;
    const geoBox = geometry.box;
    const geoRoof = geometry.roof || geoBox;

    part(group, geoRoof, materials.roofOrange, [0.43, 0.32, 0.41], [0, 0.282, 0]);
    part(group, geoBox, materials.stoneDark || materials.stone, [0.06, 0.14, 0.06], [-0.10, 0.43, -0.06]);
  }

  function addDoorAndWindow(group, ctx) {
    const { geometry, materials, part } = ctx;
    const geoBox = geometry.box;

    part(group, geoBox, materials.stone || materials.stoneDark, [0.11, 0.024, 0.06], [0.065, 0.024, 0.185]);
    part(group, geoBox, materials.woodDark, [0.088, 0.15, 0.024], [0.065, 0.11, 0.156]);
    part(group, geoBox, materials.gold, [0.018, 0.018, 0.018], [0.092, 0.105, 0.172], [0, 0, 0], false);
    part(group, geoBox, materials.roofBlue, [0.075, 0.075, 0.022], [-0.085, 0.175, 0.156], [0, 0, 0], false);
    part(group, geoBox, materials.wood, [0.095, 0.02, 0.032], [-0.085, 0.132, 0.16]);
  }

  function addCompletionStars(group, ctx, local) {
    const { THREE, geometry, part, addAmbient } = ctx;
    const geoGem = geometry.gem || geometry.box;
    const starRing = new THREE.Group();
    starRing.userData.role = "completion-stars";

    for (let i = 0; i < 6; i += 1) {
      const angle = (i / 6) * Math.PI * 2;
      const sx = Math.cos(angle) * 0.31;
      const sz = Math.sin(angle) * 0.31;
      const sy = 0.32 + (i % 2) * 0.06;
      part(starRing, geoGem, local.starGlow, [0.10, 0.14, 0.10], [sx, sy, sz], [0, angle, 0], false);
    }
    group.add(starRing);

    if (typeof addAmbient === "function") {
      let startT = null;
      addAmbient(starRing, (object, base, t) => {
        if (startT === null) startT = t;
        const elapsed = t - startT;
        if (elapsed < 2) {
          const pulse = 1 + Math.sin(elapsed * Math.PI * 3) * 0.14;
          object.rotation.y = base.ry + elapsed * 1.4;
          object.scale.set(pulse, pulse, pulse);
          object.position.y = base.y + Math.sin(elapsed * Math.PI * 2) * 0.025;
        } else {
          object.rotation.y = base.ry + 2.8;
          object.scale.set(1, 1, 1);
          object.position.y = base.y;
        }
      });
    }
  }

  function addFailureVisuals(group, ctx, local, failedPart) {
    const { THREE, geometry, materials, part } = ctx;
    const geoBox = geometry.box;
    const geoRoof = geometry.roof || geoBox;

    const failureGroup = new THREE.Group();
    failureGroup.userData.role = "build-failure";

    part(failureGroup, geoBox, local.alertRed, [0.68, 0.044, 0.052], [0, 0.028, 0.315], [0, 0, 0], false);
    part(failureGroup, geoBox, local.alertRed, [0.68, 0.044, 0.052], [0, 0.028, -0.315], [0, 0, 0], false);
    part(failureGroup, geoBox, local.alertRed, [0.052, 0.044, 0.68], [-0.315, 0.028, 0], [0, 0, 0], false);
    part(failureGroup, geoBox, local.alertRed, [0.052, 0.044, 0.68], [0.315, 0.028, 0], [0, 0, 0], false);

    const dropped = new THREE.Group();
    dropped.userData.role = "dropped-part";
    dropped.position.set(0.24, 0.075, 0.22);

    if (failedPart === "roof") {
      part(dropped, geoRoof, materials.roofOrange, [0.22, 0.17, 0.22], [0, 0.02, 0], [0.34, 0.52, -0.58]);
    } else if (failedPart === "door") {
      part(dropped, geoBox, materials.woodDark, [0.095, 0.155, 0.026], [0, 0.015, 0], [1.34, 0.26, 0.44]);
      part(dropped, geoBox, materials.gold, [0.02, 0.02, 0.022], [0.025, 0.032, 0.015], [1.34, 0.26, 0.44], false);
    } else {
      part(dropped, geoBox, materials.wallCream, [0.18, 0.13, 0.055], [0, 0.025, 0], [1.18, 0.36, -0.34]);
    }

    failureGroup.add(dropped);
    group.add(failureGroup);
  }

  function addThemeSmoke(group, ctx, local, x, baseY, z) {
    const { geometry, part, addAmbient } = ctx;
    const sphereGeo = geometry.ball || local.sphereGeo || geometry.box;
    [
      { radius: 0.06, phase: 0.0 },
      { radius: 0.075, phase: 0.5 }
    ].forEach((cfg, idx) => {
      const puff = part(
        group,
        sphereGeo,
        local.smoke,
        [cfg.radius, cfg.radius * 0.85, cfg.radius],
        [x, baseY + idx * 0.07, z],
        [0, 0, 0],
        false
      );
      if (typeof addAmbient === "function") {
        addAmbient(puff, (obj, base, t) => {
          const cycle = (t * 0.5 + cfg.phase) % 1;
          obj.position.y = baseY + cycle * 0.16;
          obj.position.x = base.x + Math.sin(t * 2.2 + idx) * 0.015;
        });
      }
    });
  }

  function addThemeDetails(group, ctx, local, theme) {
    const { THREE, geometry, materials, part } = ctx;
    const geoBox = geometry.box;
    const geoRoof = geometry.roof || geoBox;
    const geoBall = geometry.ball || local.sphereGeo || geoBox;

    const themeGroup = new THREE.Group();
    themeGroup.userData.role = "site-theme";
    themeGroup.userData.theme = theme;

    if (theme === "bakery") {
      // Brick oven annex + chimney + rising smoke + bread signboard
      part(themeGroup, geoBox, local.brick, [0.11, 0.16, 0.14], [-0.20, 0.10, -0.02]);
      part(themeGroup, geoBox, local.brick, [0.065, 0.14, 0.065], [-0.20, 0.25, -0.02]);
      part(themeGroup, geoBox, local.signBoard, [0.12, 0.05, 0.02], [0.065, 0.215, 0.172]);
      part(themeGroup, geoBall, local.breadGold, [0.068, 0.036, 0.024], [0.065, 0.215, 0.188], [0, 0, 0], false);
      addThemeSmoke(themeGroup, ctx, local, -0.20, 0.36, -0.02);
    } else if (theme === "stall") {
      // Blue-and-white striped awning + wooden display counter + colorful fruits
      part(themeGroup, geoBox, materials.awning || local.awningStripe, [0.34, 0.026, 0.13], [0, 0.215, 0.215], [0.32, 0, 0]);
      part(themeGroup, geoBox, materials.woodDark, [0.026, 0.19, 0.026], [-0.14, 0.105, 0.25]);
      part(themeGroup, geoBox, materials.woodDark, [0.026, 0.19, 0.026], [0.14, 0.105, 0.25]);
      part(themeGroup, geoBox, materials.wood || materials.woodDark, [0.18, 0.075, 0.075], [-0.05, 0.045, 0.21]);
      part(themeGroup, geoBall, materials.produceGreen || local.produceGreen, [0.05, 0.05, 0.05], [-0.10, 0.10, 0.215]);
      part(themeGroup, geoBall, materials.produceOrange || local.produceOrange, [0.05, 0.05, 0.05], [-0.05, 0.10, 0.215]);
      part(themeGroup, geoBall, local.flowerPink, [0.05, 0.05, 0.05], [0.00, 0.10, 0.215]);
    } else if (theme === "cottage") {
      // Blue-roofed cottage accent + flower window box + chimney smoke
      part(themeGroup, geoRoof, materials.roofBlue || local.roofBlue, [0.435, 0.325, 0.415], [0, 0.285, 0]);
      part(themeGroup, geoBox, materials.woodDark, [0.11, 0.032, 0.036], [-0.085, 0.138, 0.175]);
      part(themeGroup, geoBall, local.leafGreen, [0.05, 0.035, 0.04], [-0.115, 0.162, 0.178], [0, 0, 0], false);
      part(themeGroup, geoBall, local.leafGreen, [0.05, 0.035, 0.04], [-0.055, 0.162, 0.178], [0, 0, 0], false);
      part(themeGroup, geoBall, local.flowerPink, [0.034, 0.034, 0.034], [-0.085, 0.172, 0.182], [0, 0, 0], false);
      addThemeSmoke(themeGroup, ctx, local, -0.10, 0.52, -0.06);
    }

    if (themeGroup.children.length > 0) {
      group.add(themeGroup);
      group.userData.theme = theme;
    }
  }

  /**
   * Build the 3D mesh group for a toy-town construction site prop.
   */
  root.CodeQuestWorldProps.register("construction-site", function buildConstructionSite(ctx, prop, runtime) {
    const { THREE } = ctx;
    const local = ensureMaterials(THREE);
    const site = prop?.site || prop || {};
    const parts = Array.isArray(site.parts)
      ? site.parts
      : (Array.isArray(prop?.parts) ? prop.parts : []);

    const hasWall = parts.includes("wall");
    const hasRoof = parts.includes("roof");
    const hasDoor = parts.includes("door");
    const completed = hasWall && hasRoof && hasDoor;

    const group = new THREE.Group();
    group.userData.siteId = site.id || null;
    group.userData.parts = parts.slice();

    if (!hasWall) {
      addEmptyStakes(group, ctx, local);
    } else {
      addWalls(group, ctx, hasRoof);
    }
    if (hasRoof) {
      addRoof(group, ctx);
    }
    if (hasDoor) {
      addDoorAndWindow(group, ctx);
    }
    if (completed) {
      addCompletionStars(group, ctx, local);
      const theme = site.theme || prop?.theme;
      if (theme === "bakery" || theme === "stall" || theme === "cottage") {
        addThemeDetails(group, ctx, local, theme);
      }
    }

    const activeFailure = resolveBuildFailure(prop, runtime);
    if (matchesFailureSite(activeFailure, site)) {
      addFailureVisuals(group, ctx, local, activeFailure.part);
    }

    return group;
  });
})(typeof globalThis !== "undefined" ? globalThis : window);

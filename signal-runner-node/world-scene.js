(function (global) {
  function noopViewControls() {
    return {
      wheel() { return false; },
      reset() {},
      pointerDown() { return null; },
      pointerMove() { return false; },
      pointerUp() { return false; }
    };
  }

  /**
   * Create and manage the Three.js toy-town 3D world scene for a target canvas.
   */
  function create(targetCanvas, hooks = {}) {
    try {
      return createThreeScene(targetCanvas, hooks);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error || "3D 初始化失败");
      console.error("[SignalRunner] 3D init failed", error);
      return {
        ok: true,
        render() {
          hooks?.showStartupError?.(message);
        },
        viewControls: noopViewControls()
      };
    }
  }

  function makeTerrainTexture(kind) {
    const THREE = global.THREE;
    const textureCanvas = document.createElement("canvas");
    textureCanvas.width = 256;
    textureCanvas.height = 256;
    const paint = textureCanvas.getContext("2d");

    const palettes = {
      grass: {
        base: "#8fd34f",
        light: "#a9e466",
        dark: "#7cc442",
        mark: "rgba(240,255,200,0.16)",
        grain: "rgba(40,90,20,0.05)"
      },
      sand: {
        base: "#f8d27c",
        light: "#ffe2a2",
        dark: "#f0c262",
        mark: "rgba(255,248,222,0.26)",
        grain: "rgba(140,90,30,0.05)"
      },
      water: {
        base: "#3fb3f5",
        light: "#86dcff",
        dark: "#2a96e6",
        mark: "rgba(255,255,255,0.42)",
        grain: "rgba(10,90,160,0.1)"
      }
    };

    const palette = palettes[kind] || palettes.grass;
    const background = paint.createLinearGradient(0, 0, 256, 256);
    background.addColorStop(0, palette.light);
    background.addColorStop(0.42, palette.base);
    background.addColorStop(1, palette.dark);
    paint.fillStyle = background;
    paint.fillRect(0, 0, 256, 256);

    for (let i = 0; i < 90; i += 1) {
      const seed = Math.sin((i + 1) * 97.13) * 10000;
      const x = Math.abs(seed * 37) % 256;
      const y = Math.abs(seed * 53) % 256;
      const size = 1.2 + (Math.abs(seed) % 4.2);
      paint.fillStyle = i % 3 === 0 ? palette.mark : palette.grain;
      paint.globalAlpha = kind === "water" ? 0.38 : 0.14;
      paint.beginPath();
      paint.ellipse(x, y, size * 1.5, size * 0.5, seed % Math.PI, 0, Math.PI * 2);
      paint.fill();
    }

    paint.globalAlpha = 1;
    if (kind === "water") {
      paint.strokeStyle = palette.mark;
      paint.lineWidth = 2;
      for (let y = 30; y < 256; y += 38) {
        paint.beginPath();
        for (let x = 0; x <= 256; x += 14) {
          const wave = y + Math.sin((x + y) * 0.08) * 5;
          if (x === 0) paint.moveTo(x, wave);
          else paint.lineTo(x, wave);
        }
        paint.stroke();
      }
    } else {
      paint.strokeStyle = palette.mark;
      paint.lineWidth = 3;
      paint.lineCap = "round";
      for (let i = 0; i < 4; i += 1) {
        const x = 30 + i * 58;
        paint.beginPath();
        paint.moveTo(x, 48 + (i % 2) * 70);
        paint.lineTo(x + 18, 40 + (i % 2) * 70);
        paint.stroke();
      }
    }

    const texture = new THREE.CanvasTexture(textureCanvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.needsUpdate = true;
    return texture;
  }

  function makeCanvasTexture(size, draw, repeat = 1) {
    const THREE = global.THREE;
    const surface = document.createElement("canvas");
    surface.width = size;
    surface.height = size;
    draw(surface.getContext("2d"), size);
    const texture = new THREE.CanvasTexture(surface);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(repeat, repeat);
    texture.needsUpdate = true;
    return texture;
  }

  // Blue/white awning stripes for the market stall.
  function makeStripeTexture() {
    return makeCanvasTexture(128, (paint, size) => {
      for (let i = 0; i < 6; i += 1) {
        paint.fillStyle = i % 2 ? "#ffffff" : "#5aa9f0";
        paint.fillRect((i * size) / 6, 0, size / 6, size);
      }
    });
  }

  // Red/white archery target face.
  function makeTargetTexture() {
    return makeCanvasTexture(128, (paint, size) => {
      paint.fillStyle = "#ffffff";
      paint.fillRect(0, 0, size, size);
      [[60, "#ff5a5f"], [46, "#ffffff"], [32, "#ff5a5f"], [18, "#ffffff"], [8, "#ff5a5f"]].forEach(([r, c]) => {
        paint.fillStyle = c;
        paint.beginPath();
        paint.arc(size / 2, size / 2, r, 0, Math.PI * 2);
        paint.fill();
      });
    });
  }

  // Wooden crate: light planks inside a darker frame.
  function makeCrateTexture() {
    return makeCanvasTexture(128, (paint, size) => {
      paint.fillStyle = "#d9a15f";
      paint.fillRect(0, 0, size, size);
      paint.strokeStyle = "rgba(120, 70, 30, 0.35)";
      paint.lineWidth = 3;
      for (let y = 32; y < size; y += 32) {
        paint.beginPath(); paint.moveTo(0, y); paint.lineTo(size, y); paint.stroke();
      }
      paint.strokeStyle = "#a8692f";
      paint.lineWidth = 14;
      paint.strokeRect(7, 7, size - 14, size - 14);
      paint.beginPath(); paint.moveTo(10, size - 10); paint.lineTo(size - 10, 10); paint.stroke();
    });
  }

  // Flat arrow chevron pointing toward +X, used for one-way edges and conveyors.
  // Gable roof prism (unit size, ridge along X) for the toy houses.
  function makeRoofGeometry() {
    const THREE = global.THREE;
    const shape = new THREE.Shape();
    shape.moveTo(-0.5, 0);
    shape.lineTo(0.5, 0);
    shape.lineTo(0, 0.6);
    shape.closePath();
    const roof = new THREE.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 2 });
    roof.translate(0, 0, -0.5);
    roof.rotateY(Math.PI / 2);
    roof.computeVertexNormals();
    return roof;
  }

  function makeChevronGeometry() {
    const THREE = global.THREE;
    const shape = new THREE.Shape();
    shape.moveTo(0.16, 0);
    shape.lineTo(-0.02, 0.16);
    shape.lineTo(-0.1, 0.16);
    shape.lineTo(0.06, 0);
    shape.lineTo(-0.1, -0.16);
    shape.lineTo(-0.02, -0.16);
    shape.closePath();
    const chevron = new THREE.ExtrudeGeometry(shape, { depth: 0.035, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.008, bevelSegments: 2 });
    chevron.rotateX(-Math.PI / 2);
    chevron.computeVertexNormals();
    return chevron;
  }

  function makeRoundedSlabGeometry(width, height, depth, radius = 0.08, bevel = 0.018) {
    const THREE = global.THREE;
    const halfW = width / 2;
    const halfD = depth / 2;
    const r = Math.min(radius, halfW - 0.01, halfD - 0.01);
    const shape = new THREE.Shape();

    shape.moveTo(-halfW + r, -halfD);
    shape.lineTo(halfW - r, -halfD);
    shape.quadraticCurveTo(halfW, -halfD, halfW, -halfD + r);
    shape.lineTo(halfW, halfD - r);
    shape.quadraticCurveTo(halfW, halfD, halfW - r, halfD);
    shape.lineTo(-halfW + r, halfD);
    shape.quadraticCurveTo(-halfW, halfD, -halfW, halfD - r);
    shape.lineTo(-halfW, -halfD + r);
    shape.quadraticCurveTo(-halfW, -halfD, -halfW + r, -halfD);

    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth: height,
      bevelEnabled: true,
      bevelSegments: 3,
      bevelSize: bevel,
      bevelThickness: bevel,
      curveSegments: 5
    });

    geometry.rotateX(-Math.PI / 2);
    geometry.translate(0, -height / 2, 0);
    geometry.computeVertexNormals();
    return geometry;
  }

  function createThreeScene(targetCanvas, hooks = {}) {
    const THREE = global.THREE;
    if (!THREE?.WebGLRenderer) {
      return { ok: false, render() {}, viewControls: noopViewControls() };
    }

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas: targetCanvas,
        antialias: true,
        alpha: true,
        powerPreference: "high-performance"
      });
    } catch (error) {
      return { ok: false, render() {}, viewControls: noopViewControls() };
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.98;
    renderer.setClearColor(0x8fd0ff, 0);

    const scene = new THREE.Scene();
    scene.background = null;
    scene.fog = new THREE.Fog(0x9fd6ff, 11, 24);
    const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    let ambientItems = [];
    let ambientFrame = null;
    let lastFullRender = 0;

    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 80);
    const root = new THREE.Group();
    scene.add(root);
    let viewYaw = 0;
    let viewPitch = THREE.MathUtils.degToRad(40);
    let viewZoom = 1;
    let viewPanX = 0;
    let viewPanZ = 0;
    let lastEarlyView = "";
    let lastViewFrame = null;
    let viewRenderFrame = null;
    let dragState = null;
    let lastMission = null;
    let activeHelpers = { ...hooks };

    function tileKey(x, y) {
      return activeHelpers.tileKey ? activeHelpers.tileKey(x, y) : `${x},${y}`;
    }

    function hasTile(grid, x, y) {
      if (activeHelpers.hasTile) return activeHelpers.hasTile(grid, x, y);
      return x >= 0
        && y >= 0
        && x < grid.width
        && y < grid.height
        && !grid.voids.has(tileKey(x, y));
    }

    function walkableTiles(grid) {
      if (activeHelpers.walkableTiles) return activeHelpers.walkableTiles(grid);
      const tiles = [];
      for (let y = 0; y < grid.height; y += 1) {
        for (let x = 0; x < grid.width; x += 1) {
          if (hasTile(grid, x, y)) tiles.push({ x, y });
        }
      }
      return tiles;
    }

    function hash2(x, y) {
      if (activeHelpers.hash2) return activeHelpers.hash2(x, y);
      return Math.abs((x * 73856093) ^ (y * 19349663)) % 97;
    }

    function isOccupied(grid, x, y) {
      if (activeHelpers.isOccupied) return activeHelpers.isOccupied(grid, x, y);
      const key = tileKey(x, y);
      return !hasTile(grid, x, y)
        || grid.walls.has(key)
        || grid.hazards.has(key)
        || grid.beacons.has(key)
        || (grid.relay && grid.relay.x === x && grid.relay.y === y)
        || (grid.start.x === x && grid.start.y === y);
    }

    function materialFor(grid, x, y) {
      if (activeHelpers.materialFor) return activeHelpers.materialFor(grid, x, y);
      const key = tileKey(x, y);
      if (grid.materials.has(key)) return grid.materials.get(key);
      if (grid.hazards.has(key) || grid.beacons.has(key) || (grid.relay && grid.relay.x === x && grid.relay.y === y)) return "sand";
      return "grass";
    }

    function sceneBounds(tiles) {
      if (activeHelpers.sceneBounds) return activeHelpers.sceneBounds(tiles);
      return {
        minX: Math.min(...tiles.map((tile) => tile.x)),
        maxX: Math.max(...tiles.map((tile) => tile.x)),
        minY: Math.min(...tiles.map((tile) => tile.y)),
        maxY: Math.max(...tiles.map((tile) => tile.y))
      };
    }

    function terrainLevel(x, y, activeMission = lastMission) {
      if (typeof activeHelpers.explicitTerrainLevel === "function") {
        return activeHelpers.explicitTerrainLevel(x, y);
      }
      if (activeMission?.terrain || typeof hooks.terrainLevel !== "function") {
        const heights = activeMission?.terrain?.heights || {};
        const x0 = Math.floor(x);
        const y0 = Math.floor(y);
        const dx = x - x0;
        const dy = y - y0;
        const at = (a, b) => Number(heights[`${a},${b}`] || 0);
        return at(x0, y0) * (1 - dx) * (1 - dy) + at(x0 + 1, y0) * dx * (1 - dy)
          + at(x0, y0 + 1) * (1 - dx) * dy + at(x0 + 1, y0 + 1) * dx * dy;
      }
      return hooks.terrainLevel(x, y);
    }

    // Toy-diorama lighting: bright sky fill, warm key light, soft contact shadows.
    const hemi = new THREE.HemisphereLight(0xe4f4ff, 0x5d7fb8, 1.35);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff0d8, 2.9);
    sun.position.set(5.5, 10.5, 4.2);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -9;
    sun.shadow.camera.right = 9;
    sun.shadow.camera.top = 9;
    sun.shadow.camera.bottom = -9;
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.02;
    sun.shadow.radius = 5;
    scene.add(sun);

    const fill = new THREE.DirectionalLight(0xb4ddff, 1.05);
    fill.position.set(-6, 5, -4);
    scene.add(fill);

    const rim = new THREE.DirectionalLight(0xffe2f2, 0.55);
    rim.position.set(-3, 3, 7);
    scene.add(rim);

    const textures = {
      grass: makeTerrainTexture("grass"),
      sand: makeTerrainTexture("sand"),
      water: makeTerrainTexture("water"),
      stripes: makeStripeTexture(),
      target: makeTargetTexture(),
      crate: makeCrateTexture()
    };

    const toy = (color, extra = {}) => new THREE.MeshPhysicalMaterial({
      color, roughness: 0.48, metalness: 0, clearcoat: 0.35, clearcoatRoughness: 0.42, ...extra
    });
    const soft = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.72, metalness: 0, ...extra });

    const materials = {
      grassTop: soft(0xffffff, { map: textures.grass, roughness: 0.82 }),
      grassTopAlt: soft(0xf1ffd9, { map: textures.grass, roughness: 0.84 }),
      sandTop: soft(0xffffff, { map: textures.sand, roughness: 0.78 }),
      sandTopAlt: soft(0xfff3d2, { map: textures.sand, roughness: 0.8 }),
      boardWhite: toy(0xf8fbff, { roughness: 0.55, clearcoat: 0.2 }),
      // Toy-town plate colours: bright top, saturated side band, indigo foot.
      plateGreen: toy(0x5cc040, { roughness: 0.5, clearcoat: 0.25 }),
      plateOrange: toy(0xf2a83f, { roughness: 0.5, clearcoat: 0.25 }),
      plateFoot: toy(0x4f68dc, { roughness: 0.45, clearcoat: 0.3 }),
      plateBlueTop: toy(0x7fd3ff, { roughness: 0.5, clearcoat: 0.25 }),
      plateBlue: toy(0x3a9cf0, { roughness: 0.5, clearcoat: 0.25 }),
      fortTop: toy(0x66dcef, { roughness: 0.56, clearcoat: 0.18 }),
      fortTopAlt: toy(0x55cfe5, { roughness: 0.58, clearcoat: 0.18 }),
      fortSide: toy(0x33acc7, { roughness: 0.5, clearcoat: 0.25 }),
      workshopTop: toy(0x73bcff, { roughness: 0.56, clearcoat: 0.18 }),
      workshopTopAlt: toy(0x62aef6, { roughness: 0.58, clearcoat: 0.18 }),
      workshopSide: toy(0x3b78e0, { roughness: 0.5, clearcoat: 0.25 }),
      stone: toy(0xf1d9a6, { roughness: 0.62, clearcoat: 0.1 }),
      stoneDark: toy(0xd8b67c, { roughness: 0.65, clearcoat: 0.1 }),
      wallCream: toy(0xfbe8c4, { roughness: 0.6, clearcoat: 0.1 }),
      roofOrange: toy(0xe5843c, { roughness: 0.5, clearcoat: 0.2 }),
      roofBlue: toy(0x5aa7e6, { roughness: 0.5, clearcoat: 0.2 }),
      cannon: toy(0x8e93b8, { roughness: 0.35, metalness: 0.2, clearcoat: 0.6 }),
      cannonDark: soft(0x2f3354, { roughness: 0.6 }),
      awning: soft(0xffffff, { map: textures.stripes, roughness: 0.6 }),
      targetFace: new THREE.MeshStandardMaterial({ map: textures.target, roughness: 0.6, side: THREE.DoubleSide }),
      crate: soft(0xffffff, { map: textures.crate, roughness: 0.75 }),
      field: toy(0xf7cc4f, { roughness: 0.6, clearcoat: 0.1 }),
      fieldDark: toy(0xeab43c, { roughness: 0.6, clearcoat: 0.1 }),
      cubeGold: toy(0xffc93c, { roughness: 0.3, clearcoat: 0.9, emissive: 0xb07500, emissiveIntensity: 0.35 }),
      portalGlow: new THREE.MeshBasicMaterial({ color: 0xc58cff, transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false }),
      produceGreen: toy(0x6fcf4a, { roughness: 0.5 }),
      produceOrange: toy(0xff9a3c, { roughness: 0.5 }),
      boardRim: soft(0xd7e6fb, { roughness: 0.6 }),
      water: new THREE.MeshPhysicalMaterial({ map: textures.water, color: 0x7fd6ff, roughness: 0.12, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.08, transparent: true, opacity: 0.92 }),
      waterDeep: new THREE.MeshPhysicalMaterial({ color: 0x3fa4f2, roughness: 0.16, clearcoat: 0.9, clearcoatRoughness: 0.12 }),
      waterfall: soft(0x6cc9ff, { transparent: true, opacity: 0.74 }),
      foam: new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide }),
      rock: toy(0x9aa6c4, { roughness: 0.62, clearcoat: 0.1 }),
      rockLight: toy(0xc6cfe4, { roughness: 0.6, clearcoat: 0.1 }),
      spike: toy(0xe9eef7, { roughness: 0.28, metalness: 0.35, clearcoat: 0.8 }),
      spikeDark: toy(0x6b3f86, { roughness: 0.5 }),
      cliffPlate: soft(0xf0b48a, { roughness: 0.8 }),
      gem: new THREE.MeshPhysicalMaterial({ color: 0xff2f5d, roughness: 0.12, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05, emissive: 0x8a0a26, emissiveIntensity: 0.35, flatShading: true }),
      gemGlow: new THREE.MeshBasicMaterial({ color: 0xff7a96, transparent: true, opacity: 0.22, depthWrite: false }),
      spark: new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, side: THREE.DoubleSide }),
      gold: toy(0xffc93c, { roughness: 0.32, metalness: 0.25, clearcoat: 0.8 }),
      padBlue: toy(0x2f9bff, { roughness: 0.32 }),
      padViolet: toy(0xb24bff, { roughness: 0.32 }),
      padBase: toy(0xfff6e6, { roughness: 0.5 }),
      padDark: toy(0x3c4f78, { roughness: 0.45 }),
      padBlueSoft: toy(0xbff0ff, { roughness: 0.3, emissive: 0x1a8fd0, emissiveIntensity: 0.18 }),
      padVioletSoft: toy(0xf1c2ff, { roughness: 0.3, emissive: 0x8a2ad0, emissiveIntensity: 0.2 }),
      pathDot: new THREE.MeshBasicMaterial({ color: 0x48b8ff, transparent: true, opacity: 0.45, depthWrite: false }),
      buttonRed: toy(0xff5a5f, { roughness: 0.3, clearcoat: 0.9 }),
      buttonGreen: toy(0x5be38a, { roughness: 0.3, clearcoat: 0.9, emissive: 0x0f6b33, emissiveIntensity: 0.25 }),
      wood: soft(0xc98a4b, { roughness: 0.76 }),
      woodDark: soft(0x8f5a2f, { roughness: 0.8 }),
      arrow: toy(0xffffff, { roughness: 0.35, emissive: 0x2a7fd6, emissiveIntensity: 0.25 }),
      cloud: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0, emissive: 0xe8f4ff, emissiveIntensity: 0.35 }),
      pine: toy(0x3fbf5a, { roughness: 0.55, clearcoat: 0.15 }),
      pineDark: toy(0x2b9a4b, { roughness: 0.55, clearcoat: 0.15 }),
      leafRound: toy(0x9ad84e, { roughness: 0.6, clearcoat: 0.1 }),
      leafRoundDark: toy(0x74bf3a, { roughness: 0.6, clearcoat: 0.1 }),
      algorithmCurrent: new THREE.MeshBasicMaterial({ color: 0xffbf6b, depthTest: false }),
      algorithmVisited: new THREE.MeshBasicMaterial({ color: 0x83e6b7, depthTest: false }),
      catFur: new THREE.MeshPhysicalMaterial({ color: 0xfbfbfd, roughness: 0.88, metalness: 0, sheen: 0.8, sheenRoughness: 0.7, sheenColor: 0xffffff, emissive: 0xd9e4f5, emissiveIntensity: 0.12 }),
      catEye: new THREE.MeshPhysicalMaterial({ color: 0x14151c, roughness: 0.2, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.08 }),
      plant: toy(0x4fb43c, { roughness: 0.6, clearcoat: 0.1 }),
      plantLight: toy(0x8fd64a, { roughness: 0.6, clearcoat: 0.1 }),
      trunk: soft(0xa8683a, { roughness: 0.7 }),
      compassNorth: new THREE.MeshPhysicalMaterial({ color: 0xff657f, roughness: 0.22, metalness: 0.1, clearcoat: 0.72, clearcoatRoughness: 0.2, emissive: 0x791027, emissiveIntensity: 0.2 }),
      compassNorthSide: new THREE.MeshStandardMaterial({ color: 0x792139, roughness: 0.34, metalness: 0.1 })
    };

    const northLabelMaterial = makeNorthLabelMaterial();

    const geometry = {
      tileBase: makeRoundedSlabGeometry(0.75, 0.58, 0.75, 0.06, 0.012),
      tileCap: makeRoundedSlabGeometry(0.74, 0.1, 0.74, 0.085, 0.028),
      tilePillar: makeRoundedSlabGeometry(0.72, 0.3, 0.72, 0.06, 0.01),
      pathDot: new THREE.CylinderGeometry(0.1, 0.1, 0.012, 20),
      tileFoot: makeRoundedSlabGeometry(0.765, 0.15, 0.765, 0.07, 0.012),
      sceneryBase: makeRoundedSlabGeometry(0.72, 0.26, 0.72, 0.08, 0.02),
      sceneryCap: makeRoundedSlabGeometry(0.72, 0.08, 0.72, 0.09, 0.026),
      box: makeRoundedSlabGeometry(1, 1, 1, 0.12, 0.03),
      roof: makeRoofGeometry(),
      cylinder: new THREE.CylinderGeometry(0.5, 0.5, 1, 24),
      disc: new THREE.CircleGeometry(0.5, 32),
      ball: new THREE.SphereGeometry(0.5, 14, 10),
      cloudPuff: new THREE.SphereGeometry(0.5, 18, 12),
      pineCone: new THREE.ConeGeometry(0.2, 0.3, 10),
      roundLeaf: new THREE.IcosahedronGeometry(0.2, 1),
      boulder: new THREE.IcosahedronGeometry(0.22, 1),
      buttonBase: new THREE.CylinderGeometry(0.26, 0.29, 0.06, 28),
      buttonCap: new THREE.SphereGeometry(0.18, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2),
      post: makeRoundedSlabGeometry(0.1, 0.62, 0.1, 0.03, 0.01),
      rail: makeRoundedSlabGeometry(0.66, 0.08, 0.07, 0.025, 0.008),
      chevron: makeChevronGeometry(),
      turntable: new THREE.CylinderGeometry(0.31, 0.31, 0.05, 32),
      belt: makeRoundedSlabGeometry(0.7, 0.05, 0.5, 0.05, 0.01),
      collectedBase: new THREE.CylinderGeometry(0.22, 0.22, 0.026, 28),
      gemBase: new THREE.CylinderGeometry(0.2, 0.23, 0.05, 24),
      sparkPlane: new THREE.PlaneGeometry(0.08, 0.08),
      hazardBase: new THREE.CylinderGeometry(0.3, 0.32, 0.06, 20),
      shieldRing: new THREE.TorusGeometry(0.44, 0.018, 8, 36),
      stonePlate: makeRoundedSlabGeometry(0.28, 0.035, 0.24, 0.06, 0.006),
      algorithmDot: new THREE.CylinderGeometry(0.12, 0.14, 0.014, 24),
      waterTile: makeRoundedSlabGeometry(0.86, 0.07, 0.86, 0.08, 0.012),
      ripple: new THREE.BoxGeometry(0.46, 0.012, 0.025),
      vine: makeRoundedSlabGeometry(0.04, 0.58, 0.04, 0.018, 0.006),
      grassBlade: new THREE.ConeGeometry(0.04, 0.24, 5),
      pebble: new THREE.DodecahedronGeometry(0.085, 0),
      rockLarge: new THREE.DodecahedronGeometry(0.3, 0),
      rockSmall: new THREE.DodecahedronGeometry(0.19, 0),
      spike: new THREE.ConeGeometry(0.1, 0.4, 12),
      gem: new THREE.OctahedronGeometry(0.26, 0),
      gemGlow: new THREE.SphereGeometry(0.38, 14, 8),
      gemGlyph: new THREE.CircleGeometry(0.048, 3),
      pad: new THREE.CylinderGeometry(0.36, 0.36, 0.065, 48),
      padRing: new THREE.TorusGeometry(0.24, 0.025, 8, 36),
      padOuterRing: new THREE.TorusGeometry(0.31, 0.018, 8, 48),
      padMiddleRing: new THREE.TorusGeometry(0.22, 0.012, 8, 42),
      padInnerRing: new THREE.TorusGeometry(0.13, 0.01, 8, 36),
      padCenter: new THREE.BoxGeometry(0.17, 0.012, 0.17),
      padTick: new THREE.BoxGeometry(0.035, 0.012, 0.13),
      catHead: new THREE.SphereGeometry(0.27, 36, 24),
      catBody: new THREE.SphereGeometry(0.2, 28, 18),
      catLimb: new THREE.SphereGeometry(0.07, 18, 12),
      catEar: (() => {
        // Rounded-tip ear: a truncated cone capped with a small sphere.
        const ear = new THREE.CylinderGeometry(0.026, 0.12, 0.19, 24);
        const tip = new THREE.SphereGeometry(0.026, 16, 10);
        tip.translate(0, 0.095, 0);
        const merged = new THREE.BufferGeometry();
        const parts = [ear.toNonIndexed(), tip.toNonIndexed()];
        ["position", "normal", "uv"].forEach((name) => {
          const arrays = parts.map((g) => g.getAttribute(name).array);
          const joined = new Float32Array(arrays.reduce((n, a) => n + a.length, 0));
          let offset = 0;
          arrays.forEach((a) => { joined.set(a, offset); offset += a.length; });
          merged.setAttribute(name, new THREE.BufferAttribute(joined, parts[0].getAttribute(name).itemSize));
        });
        return merged;
      })(),
      catEye: new THREE.SphereGeometry(0.046, 18, 12),
      catTail: new THREE.TorusGeometry(0.085, 0.032, 12, 24, Math.PI * 1.25),
      catMouth: (() => {
        const arc = new THREE.TorusGeometry(0.021, 0.0065, 8, 16, Math.PI);
        arc.rotateZ(Math.PI);
        arc.rotateY(Math.PI / 2);
        return arc;
      })(),
      waterfall: makeRoundedSlabGeometry(0.36, 1.56, 0.052, 0.024, 0.006),
      cliffPlate: makeRoundedSlabGeometry(0.34, 0.045, 0.16, 0.03, 0.008),
      treeTop: new THREE.SphereGeometry(0.21, 9, 7),
      treeTrunk: new THREE.CylinderGeometry(0.045, 0.06, 0.32, 7),
      compassArrow: makeNorthTriangleGeometry()
    };
    const waterBaseGeometries = new Map();
    const worldLabelMaterials = new Map();
    const OBJECT_BACKPACK_PALETTE = [0x2f9bff, 0xff9a3c, 0x5be38a, 0xff7aa8];
    const backpackMaterials = OBJECT_BACKPACK_PALETTE.map((color) => toy(color, { roughness: 0.4, clearcoat: 0.45 }));
    const surfaceY = 0.087;
    const cliffBottomY = -0.62;

    function isDebug3dEnabled() {
      try {
        const search = global.location?.search || "";
        return new URLSearchParams(search).get("debug3d") === "1";
      } catch {
        return false;
      }
    }

    function buildWorldProp(kind, prop, ctx, runtime) {
      return global.CodeQuestWorldProps?.build
        ? global.CodeQuestWorldProps.build(kind, ctx, prop, runtime)
        : null;
    }

    function fallbackMissionObjects(activeMission) {
      const data = activeMission?.data;
      if (!data) return null;
      if (data.scout && data.cargo) {
        const dir = activeMission.startDir || "E";
        return {
          Scout: { name: "Scout", x: data.scout.x, y: data.scout.y, directionName: dir },
          Transport: { name: "Transport", x: data.cargo.x, y: data.cargo.y, directionName: dir }
        };
      }
      if (activeMission.lessonNo === 28 && Array.isArray(data.starts) && data.starts.length >= 2) {
        const dir = activeMission.startDir || "E";
        const [a, b] = data.starts;
        return {
          Atlas: { name: "Atlas", x: a[0], y: a[1], directionName: dir },
          Beta: { name: "Beta", x: b[0], y: b[1], directionName: dir }
        };
      }
      if (activeMission.lessonNo === 29 && data.meeting) {
        const meet = data.meeting;
        const apart = activeMission.semanticConstraints?.fields?.meeting === "apart";
        return {
          Collector: { name: "Collector", x: apart ? meet.x - 1 : meet.x, y: meet.y, directionName: "E" },
          Carrier: { name: "Carrier", x: meet.x, y: meet.y, directionName: "E" }
        };
      }
      return null;
    }

    function resolveRuntimeObjects(simState, liveState, activeMission) {
      if (liveState?.objects && Object.keys(liveState.objects).length) return liveState.objects;
      if (simState?.objects && Object.keys(simState.objects).length) return simState.objects;
      return fallbackMissionObjects(activeMission);
    }

    const viewControls = {
      wheel(deltaYOrEvent) {
        const deltaY = typeof deltaYOrEvent === "number" ? deltaYOrEvent : (deltaYOrEvent?.deltaY || 0);
        viewZoom = Math.min(maxViewZoom(), Math.max(0.62, viewZoom * Math.exp(-deltaY * 0.0014)));
        scheduleViewRender();
        return true;
      },
      reset(activeMission) {
        resetView(activeMission);
        scheduleViewRender();
      },
      pointerDown(eventData = {}) {
        const rotating = Boolean(
          eventData.rotating ?? (eventData.button === 2 || (eventData.button === 0 && eventData.shiftKey))
        );
        camera.updateMatrixWorld(true);
        const screenRight = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0).setY(0).normalize();
        const screenUp = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1).setY(0).normalize();
        dragState = {
          pointerId: eventData.pointerId,
          mode: rotating ? "rotate" : "pan",
          startX: eventData.clientX,
          startY: eventData.clientY,
          startPanX: viewPanX,
          startPanZ: viewPanZ,
          startYaw: viewYaw,
          startPitch: viewPitch,
          screenRightX: screenRight.x,
          screenRightZ: screenRight.z,
          screenUpX: screenUp.x,
          screenUpZ: screenUp.z
        };
        return dragState.mode;
      },
      pointerMove(eventData = {}) {
        if (!dragState || dragState.pointerId !== eventData.pointerId) return false;
        const dxPixels = eventData.clientX - dragState.startX;
        const dyPixels = eventData.clientY - dragState.startY;
        if (dragState.mode === "rotate") {
          viewYaw = dragState.startYaw + dxPixels * 0.008;
          viewPitch = Math.max(THREE.MathUtils.degToRad(25), Math.min(THREE.MathUtils.degToRad(65), dragState.startPitch - dyPixels * 0.006));
          scheduleViewRender();
          return true;
        }
        const span = lastViewFrame
          ? Math.max(lastViewFrame.bounds.maxX - lastViewFrame.bounds.minX + 1, lastViewFrame.bounds.maxY - lastViewFrame.bounds.minY + 1) * lastViewFrame.spacing
          : 6;
        const unitsPerPixel = Math.max(0.004, span / Math.max(380, targetCanvas.clientWidth)) / viewZoom;
        const dx = dxPixels * unitsPerPixel;
        const dy = dyPixels * unitsPerPixel;
        const panLimit = Math.max(2.4, span * 0.8);
        viewPanX = Math.max(-panLimit, Math.min(panLimit,
          dragState.startPanX - dx * dragState.screenRightX + dy * dragState.screenUpX));
        viewPanZ = Math.max(-panLimit, Math.min(panLimit,
          dragState.startPanZ - dx * dragState.screenRightZ + dy * dragState.screenUpZ));
        scheduleViewRender();
        return true;
      },
      pointerUp(pointerIdOrEvent) {
        const pointerId = typeof pointerIdOrEvent === "object" && pointerIdOrEvent !== null
          ? pointerIdOrEvent.pointerId
          : pointerIdOrEvent;
        if (!dragState || dragState.pointerId !== pointerId) return false;
        dragState = null;
        return true;
      }
    };

    function render(simState, activeMission, helpers = {}) {
      if (!simState || !simState.grid) return;
      const renderStartedAt = performance.now();
      lastMission = activeMission;
      activeHelpers = {
        ...hooks,
        ...(helpers || {}),
        explicitTerrainLevel: helpers?.terrainLevel
      };

      const earlyView = `${activeMission.id}:${activeMission.early?.key || "standard"}`;
      if (earlyView !== lastEarlyView) {
        viewYaw = activeMission.lessonNo === 2 && activeMission.early?.independent ? Math.PI * 0.6 : 0;
        viewPitch = THREE.MathUtils.degToRad(40);
        viewZoom = 1;
        viewPanX = 0;
        viewPanZ = 0;
        lastEarlyView = earlyView;
      }
      resizeRenderer();
      root.clear();
      ambientItems = [];

      const grid = simState.grid;
      const tiles = walkableTiles(grid);
      const bounds = sceneBounds(tiles);
      const centerX = (bounds.minX + bounds.maxX) / 2;
      const centerZ = (bounds.minY + bounds.maxY) / 2;
      const spacing = 0.78;
      const worldX = (x) => (x - centerX) * spacing;
      const worldZ = (y) => (y - centerZ) * spacing;
      const terrainLift = (pointOrX, maybeY) => {
        const px = typeof pointOrX === "object" && pointOrX !== null ? Number(pointOrX.x || 0) : Number(pointOrX || 0);
        const py = typeof pointOrX === "object" && pointOrX !== null ? Number(pointOrX.y || 0) : Number(maybeY || 0);
        return terrainLevel(px, py) * 0.3;
      };
      const headingFor = (dxOrDir, dy = 0) => (
        typeof dxOrDir === "string"
          ? angleForDirection(dxOrDir)
          : Math.atan2(-Number(dy || 0), Number(dxOrDir || 0))
      );
      const event = helpers?.playback?.event || null;
      const liveState = event?.state || helpers?.pythonState || null;
      const propContext = {
        THREE,
        root,
        materials,
        geometry,
        textures,
        part,
        addAmbient,
        makeLabel: makeWorldLabelMaterial,
        surfaceY,
        spacing,
        worldX,
        worldZ,
        terrainLift,
        headingFor
      };
      const propRuntime = Object.freeze({
        simState,
        mission: activeMission,
        liveState,
        event
      });
      const townState = liveState?.town || simState?.town || (
        activeMission.town && global.CodeQuestTownRules
          ? global.CodeQuestTownRules.initialState(activeMission.town)
          : null
      );
      const isDiorama = Boolean(activeMission.town?.diorama);
      const occupiedPropCells = new Set();
      const occupiedDressingCells = new Set();
      if (isDiorama) {
        const markPoint = (targetSet, pt) => {
          if (!pt) return;
          const x = Array.isArray(pt) ? Number(pt[0]) : Number(pt.x);
          const y = Array.isArray(pt) ? Number(pt[1]) : Number(pt.y);
          if (Number.isFinite(x) && Number.isFinite(y)) targetSet.add(tileKey(x, y));
        };
        for (const prop of activeMission.worldProps || []) {
          markPoint(occupiedPropCells, prop?.at);
          if (Array.isArray(prop?.cells)) {
            for (const cell of prop.cells) markPoint(occupiedPropCells, cell);
          }
        }
        if (townState) {
          for (const site of townState.sites || []) markPoint(occupiedPropCells, site?.at);
          for (const plot of townState.plots || []) markPoint(occupiedPropCells, plot?.at);
          for (const cannon of townState.cannons || []) markPoint(occupiedPropCells, cannon?.at);
          markPoint(occupiedPropCells, townState.gate?.at);
          for (const well of townState.wells || []) markPoint(occupiedPropCells, well?.at);
          for (const shop of townState.shops || []) markPoint(occupiedPropCells, shop?.at);
          for (const mailbox of townState.mailboxes || []) markPoint(occupiedPropCells, mailbox?.at);
          markPoint(occupiedPropCells, townState.ferry?.dock);
        }
        for (const cellKey of occupiedPropCells) occupiedDressingCells.add(cellKey);
        for (const sw of activeMission.terrain?.switches || []) markPoint(occupiedDressingCells, sw?.at);
        for (const sup of activeMission.terrain?.supplies || []) markPoint(occupiedDressingCells, sup?.at);
        for (const gate of activeMission.terrain?.gates || []) markPoint(occupiedDressingCells, gate?.at);
        for (const portal of activeMission.terrain?.portals || []) {
          markPoint(occupiedDressingCells, portal?.from);
          markPoint(occupiedDressingCells, portal?.to);
        }
      }

      const mapSpan = Math.max(bounds.maxX - bounds.minX + 1, bounds.maxY - bounds.minY + 1) * spacing;
      const labelScale = Math.max(1, Math.min(2, mapSpan / 6.5));
      addBackdropIslands(root, bounds, spacing);
      addWaterBase(root, bounds, spacing, isDiorama);
      addWater(root, grid, worldX, worldZ, spacing);
      if (!isDiorama) {
        addScenery(root, bounds, worldX, worldZ, spacing, propContext, propRuntime);
      }
      addContinuousIsland(root, grid, tiles, worldX, worldZ, spacing, activeMission);
      addTerrainDevices(root, activeMission.terrain, simState, worldX, worldZ, liveState);
      addWorldCompass(root, bounds, worldX, worldZ);

      tiles.forEach(({ x, y }) => {
        const first = root.children.length;
        const key = tileKey(x, y);
        const zone = zoneForTile(x, y, activeMission);
        const material = zone === "plaza" || zone === "fort" || zone === "workshop"
          ? "sand"
          : (zone === "farm" ? "grass" : materialFor(grid, x, y));
        if (!(isDiorama && (occupiedDressingCells.has(key) || (material === "sand" && isOccupied(grid, x, y))))) {
          addTileDressing(root, grid, x, y, worldX, worldZ, material);
        }
        addCliffDressing(root, grid, x, y, worldX, worldZ, activeMission);
        root.children.slice(first).forEach(child => { child.position.y += terrainLevel(x, y) * 0.3; });
      });

      grid.walls.forEach((key) => {
        if (isDiorama && occupiedPropCells.has(key)) return;
        const [x, y] = key.split(",").map(Number);
        const first = root.children.length;
        addRockCluster(root, worldX(x), worldZ(y), propContext, propRuntime);
        root.children.slice(first).forEach(child => { child.position.y += terrainLevel(x, y) * 0.3; });
      });

      grid.hazards.forEach((key) => {
        const [x, y] = key.split(",").map(Number);
        const first = root.children.length;
        addHazard(root, worldX(x), worldZ(y));
        root.children.slice(first).forEach(child => { child.position.y += terrainLevel(x, y) * 0.3; });
      });

      const townCollectibleKinds = new Set(["wood", "seed", "letter", "bread"]);
      const collectibleKind = activeMission.town?.collectibleKind;
      grid.beacons.forEach((beacon, key) => {
        const collected = simState.collected.has(key);
        if (townCollectibleKinds.has(collectibleKind) && global.CodeQuestWorldProps?.build) {
          const built = global.CodeQuestWorldProps.build(
            "collectible",
            propContext,
            { kind: "collectible", collectibleKind, at: beacon, collected },
            propRuntime
          );
          if (built !== null && built !== undefined) {
            built.position.set(worldX(beacon.x), surfaceY + terrainLift(beacon), worldZ(beacon.y));
            root.add(built);
            return;
          }
        }
        const first = root.children.length;
        addGem(root, worldX(beacon.x), worldZ(beacon.y), collected);
        root.children.slice(first).forEach(child => { child.position.y += terrainLevel(beacon.x, beacon.y) * 0.3; });
      });
      for (const [labelIndex, label] of (activeMission.worldLabels || []).entries()) {
        if (label.waypoint && (label.at.x !== grid.start.x || label.at.y !== grid.start.y)) {
          const first = root.children.length;
          addPad(root, worldX(label.at.x), worldZ(label.at.y), "blue");
          root.children.slice(first).forEach(child => { child.position.y += terrainLevel(label.at.x, label.at.y) * 0.3; });
        }
        const sortedItem = activeMission.lessonNo === 35 ? simState.algorithmVisual?.values?.[labelIndex] : null;
        const displayText = sortedItem ? `${labelIndex}·${sortedItem[0]}${sortedItem[1]}` : label.text;
        if (!worldLabelMaterials.has(displayText)) {
          worldLabelMaterials.set(displayText, makeWorldLabelMaterial(displayText));
        }
        const labelSprite = new THREE.Sprite(worldLabelMaterials.get(displayText));
        labelSprite.scale.set(1.3 * labelScale, 0.37 * labelScale, 1);
        labelSprite.renderOrder = 10;
        labelSprite.position.set(worldX(label.at.x), surfaceY + 0.98 + terrainLevel(label.at.x, label.at.y) * 0.3, worldZ(label.at.y));
        root.add(labelSprite);
      }
      if (activeMission.algorithm) {
        const visual = simState.algorithmVisual || {};
        const mark = (x, y, material, scale = 0.55) => {
          if (!hasTile(grid, x, y)) return;
          const ring = new THREE.Mesh(geometry.padRing, material);
          ring.rotation.x = -Math.PI / 2;
          ring.scale.setScalar(scale);
          ring.position.set(worldX(x), surfaceY + 0.17 + terrainLevel(x, y) * 0.3, worldZ(y));
          root.add(ring);
        };
        if (activeMission.algorithmScene?.stations) {
          if (activeMission.lessonNo === 36 && visual.range) activeMission.algorithmScene.stations
            .filter(station => station.index < visual.range[0] || station.index > visual.range[1])
            .forEach(station => mark(station.at.x, station.at.y, materials.padDark, 0.45));
          if (activeMission.lessonNo === 34) activeMission.algorithmScene.stations
            .filter(station => activeMission.algorithm.values[station.index]?.[1] === 0)
            .forEach(station => mark(station.at.x, station.at.y, materials.gem, 0.68));
          if (activeMission.lessonNo === 34 && Number.isInteger(visual.chosen)) {
            const chosen = activeMission.algorithmScene.stations.find(station => station.index === visual.chosen);
            if (chosen) mark(chosen.at.x, chosen.at.y, materials.algorithmVisited, 0.83);
          }
          (visual.route || []).forEach(index => {
            const station = activeMission.algorithmScene.stations.find(item => item.index === index);
            if (station) mark(station.at.x, station.at.y, materials.algorithmVisited, 0.7);
          });
          activeMission.algorithmScene.stations.filter(station => station.index === visual.focus)
            .forEach(current => mark(current.at.x, current.at.y, materials.algorithmCurrent, 1.25));
        } else if (activeMission.algorithm.mode === "graph") {
          const width = activeMission.algorithm.grid[0].length;
          const byId = (id, material, scale) => {
            if (Number.isInteger(id)) mark(id % width, Math.floor(id / width), material, scale);
          };
          (visual.visited || []).forEach(id => byId(id, materials.algorithmVisited, 0.43));
          (visual.frontier || []).forEach(id => byId(id, materials.padBlue, 0.62));
          (visual.path || []).forEach(id => byId(id, materials.padViolet, 0.72));
          byId(visual.current, materials.algorithmCurrent, 1.05);
        }
      }

      const padStart = root.children.length;
      addPad(root, worldX(grid.start.x), worldZ(grid.start.y), "blue");
      root.children.slice(padStart).forEach(child => { child.position.y += terrainLevel(grid.start.x, grid.start.y) * 0.3; });
      if (grid.relay) {
        const first = root.children.length;
        addPad(root, worldX(grid.relay.x), worldZ(grid.relay.y), "violet");
        root.children.slice(first).forEach(child => { child.position.y += terrainLevel(grid.relay.x, grid.relay.y) * 0.3; });
      }

      simState.path.forEach((point) => {
        const dot = new THREE.Mesh(geometry.pathDot, materials.pathDot);
        dot.position.set(worldX(point.x), surfaceY + 0.06 + terrainLevel(point.x, point.y) * 0.3, worldZ(point.y));
        root.add(dot);
      });

      const propCounts = {};
      for (const prop of activeMission.worldProps || []) {
        if (!prop?.kind) continue;
        const built = buildWorldProp(prop.kind, prop, propContext, propRuntime);
        if (!built) continue;
        if (prop.at) {
          const at = Array.isArray(prop.at) ? { x: Number(prop.at[0]), y: Number(prop.at[1]) } : prop.at;
          if (Number.isFinite(Number(at.x)) && Number.isFinite(Number(at.y))) {
            built.position.set(worldX(Number(at.x)), surfaceY + terrainLift(at), worldZ(Number(at.y)));
          }
        }
        if (prop.facing) {
          built.rotation.y = angleForDirection(prop.facing);
        }
        root.add(built);
        propCounts[prop.kind] = (propCounts[prop.kind] || 0) + 1;
      }

      if (townState && global.CodeQuestWorldProps) {
        const placeTownProp = (kind, prop) => {
          const at = prop?.at;
          if (!at || !Number.isFinite(Number(at.x)) || !Number.isFinite(Number(at.y))) return;
          const obj = global.CodeQuestWorldProps.build(kind, propContext, prop, propRuntime);
          if (obj === null || obj === undefined) return;
          obj.position.set(worldX(Number(at.x)), surfaceY + terrainLift(at), worldZ(Number(at.y)));
          if (prop.facing) obj.rotation.y = headingFor(prop.facing);
          root.add(obj);
          propCounts[kind] = (propCounts[kind] || 0) + 1;
        };

        for (const site of townState.sites || []) {
          placeTownProp("construction-site", {
            kind: "construction-site",
            site,
            at: site.at,
            facing: site.facing,
            lastFailure: townState.lastFailure
          });
        }
        for (const plot of townState.plots || []) {
          placeTownProp("crop-plot", { kind: "crop-plot", plot, at: plot.at });
        }
        for (const cannon of townState.cannons || []) {
          placeTownProp("cannon-live", {
            kind: "cannon-live",
            cannon,
            at: cannon.at,
            facing: cannon.facing,
            event
          });
        }
        for (const balloon of townState.balloons || []) {
          placeTownProp("balloon", {
            kind: "balloon",
            balloon,
            at: balloon.at || balloon.path?.[0],
            gate: townState.gate,
            event
          });
        }
        if (townState.gate?.at) {
          placeTownProp("balloon", {
            kind: "balloon",
            isGate: true,
            gate: townState.gate,
            at: townState.gate.at,
            facing: townState.gate.facing || "W",
            event
          });
        }
        for (const well of townState.wells || []) {
          placeTownProp("well", { kind: "well", well, at: well.at });
        }
        for (const shop of townState.shops || []) {
          placeTownProp("shop-live", { kind: "shop-live", shop, at: shop.at });
        }
        for (const mailbox of townState.mailboxes || []) {
          placeTownProp("mailbox", { kind: "mailbox", mailbox, at: mailbox.at });
        }
        if (townState.ferry?.dock) {
          placeTownProp("ferry", { kind: "ferry", ferry: townState.ferry, at: townState.ferry.dock });
        }
      }

      const runtimeObjects = resolveRuntimeObjects(simState, liveState, activeMission);
      const rawEntries = Array.isArray(runtimeObjects)
        ? runtimeObjects.map((item, idx) => [String(item?.name || item?.id || `obj-${idx}`), item])
        : Object.entries(runtimeObjects || {});
      const hasExplicitNova = rawEntries.some(([key, obj]) => (obj?.name || key) === "Nova");
      const objectEntries = rawEntries
        .map(([key, obj]) => [String(obj?.name || key), obj])
        .filter(([name, obj]) => name && name !== "Nova" && obj && Number.isFinite(Number(obj.x)) && Number.isFinite(Number(obj.y)))
        .sort(([a], [b]) => a.localeCompare(b));

      const cellBuckets = new Map();
      objectEntries.forEach(([name, obj]) => {
        const cellKey = `${Number(obj.x)},${Number(obj.y)}`;
        if (!cellBuckets.has(cellKey)) cellBuckets.set(cellKey, []);
        cellBuckets.get(cellKey).push(name);
      });

      const actor = actorPose(simState, worldX, worldZ, activeHelpers.directionIndex);
      actor.lift += terrainLevel(actor.x / spacing + centerX, actor.z / spacing + centerZ) * 0.3;
      const actorOverlapsNamedObject = !hasExplicitNova
        && !simState.motion
        && !simState.failurePose
        && objectEntries.some(([, obj]) => (
          Math.abs(worldX(Number(obj.x)) - actor.x) < 0.01
          && Math.abs(worldZ(Number(obj.y)) - actor.z) < 0.01
        ));
      if (!actorOverlapsNamedObject) {
        addRobot(root, actor.x, actor.z, actor.rotation, simState.shield > 0, actor.lift, null);
      }

      objectEntries.forEach(([objName, obj], index) => {
        const ox = Number(obj.x);
        const oy = Number(obj.y);
        const lift = terrainLevel(ox, oy) * 0.3;
        const bucket = cellBuckets.get(`${ox},${oy}`) || [objName];
        const slot = bucket.indexOf(objName);
        const offsetX = bucket.length > 1 ? (slot - (bucket.length - 1) / 2) * 0.28 : 0;
        const drawX = worldX(ox) + offsetX;
        const drawZ = worldZ(oy);
        const rotation = typeof obj.directionName === "string"
          ? angleForDirection(obj.directionName)
          : typeof obj.direction === "string"
            ? angleForDirection(obj.direction)
            : Number.isInteger(obj.direction)
              ? angleForDirection(null, obj.direction)
              : 0;
        addRobot(root, drawX, drawZ, rotation, false, lift, backpackMaterials[index % backpackMaterials.length]);
        const labelSprite = new THREE.Sprite(makeWorldLabelMaterial(objName));
        labelSprite.scale.set(1.08 * labelScale, 0.31 * labelScale, 1);
        labelSprite.renderOrder = 11;
        const objectLabelY = surfaceY + 1.25 + Math.max(0, labelScale - 1) * 0.65 + lift;
        labelSprite.position.set(drawX, objectLabelY, drawZ);
        root.add(labelSprite);
      });

      lastViewFrame = { bounds, spacing };
      frameCamera(bounds, spacing);
      renderer.render(scene, camera);
      lastFullRender = performance.now();
      if (isDebug3dEnabled()) {
        let meshes = 0;
        let labels = 0;
        root.traverse((node) => {
          if (node.isMesh) meshes += 1;
          if (node.isSprite && !node.userData?.isCompassLabel) labels += 1;
        });
        global.__cqp3d = {
          meshes,
          props: propCounts,
          objects: objectEntries.length,
          labels,
          lastRenderMs: Number((lastFullRender - renderStartedAt).toFixed(2))
        };
      }
      startAmbientLoop();
    }

    // Idle motion (clouds drifting, gems bobbing) only re-renders the existing scene graph.
    function startAmbientLoop() {
      if (ambientFrame || !ambientItems.length || reducedMotion?.matches) return;
      let lastTick = 0;
      const step = (now) => {
        ambientFrame = null;
        if (!ambientItems.length || reducedMotion?.matches || !targetCanvas.isConnected) return;
        if (!document.hidden && now - lastTick > 33 && now - lastFullRender > 30) {
          lastTick = now;
          const t = now / 1000;
          ambientItems.forEach((item) => item(t));
          renderer.render(scene, camera);
        }
        ambientFrame = window.requestAnimationFrame(step);
      };
      ambientFrame = window.requestAnimationFrame(step);
    }

    function addAmbient(object, update) {
      // Capture the rest pose lazily so later terrain-height offsets are included.
      let base = null;
      ambientItems.push((t) => {
        base ||= { x: object.position.x, y: object.position.y, z: object.position.z, ry: object.rotation.y };
        update(object, base, t);
      });
    }

    function makeWorldLabelMaterial(text) {
      const key = String(text ?? "");
      if (worldLabelMaterials.has(key)) return worldLabelMaterials.get(key);
      const surface = document.createElement("canvas");
      surface.width = 320;
      surface.height = 92;
      const paint = surface.getContext("2d");
      paint.font = '800 38px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
      const textWidth = Math.min(250, paint.measureText(key).width);
      const width = textWidth + 66;
      const x = (320 - width) / 2;
      paint.fillStyle = "rgba(20, 52, 120, 0.28)";
      paint.beginPath();
      paint.roundRect(x, 16, width, 66, 33);
      paint.fill();
      paint.fillStyle = "#ffffff";
      paint.beginPath();
      paint.roundRect(x, 8, width, 66, 33);
      paint.fill();
      paint.fillStyle = "#ffb627";
      paint.beginPath();
      paint.arc(x + 30, 41, 10, 0, Math.PI * 2);
      paint.fill();
      paint.fillStyle = "#17306b";
      paint.textAlign = "left";
      paint.textBaseline = "middle";
      paint.fillText(key, x + 48, 42, 250);
      const texture = new THREE.CanvasTexture(surface);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.minFilter = THREE.LinearFilter;
      texture.generateMipmaps = false;
      const material = new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false, depthWrite: false });
      worldLabelMaterials.set(key, material);
      return material;
    }

    function maxViewZoom() {
      if (!lastViewFrame) return 4;
      const { bounds, spacing } = lastViewFrame;
      const span = Math.max(bounds.maxX - bounds.minX + 1, bounds.maxY - bounds.minY + 1) * spacing;
      return Math.min(5.5, Math.max(4, 3.25 + span * 0.18));
    }

    function resetView(activeMission) {
      const targetMission = activeMission || hooks.getMission?.() || lastMission;
      viewYaw = targetMission?.lessonNo === 2 && targetMission?.early?.independent ? Math.PI * 0.6 : 0;
      viewPitch = THREE.MathUtils.degToRad(40);
      viewZoom = 1;
      viewPanX = 0;
      viewPanZ = 0;
    }

    function scheduleViewRender() {
      if (!lastViewFrame || viewRenderFrame) return;
      viewRenderFrame = window.requestAnimationFrame(() => {
        viewRenderFrame = null;
        resizeRenderer();
        frameCamera(lastViewFrame.bounds, lastViewFrame.spacing);
        renderer.render(scene, camera);
      });
    }

    function actorPose(simState, worldX, worldZ, directionIndex) {
      const failurePose = simState.failurePose;
      const base = {
        x: worldX(failurePose?.x ?? simState.x),
        z: worldZ(failurePose?.y ?? simState.y),
        rotation: angleForDirection(failurePose?.dir ?? simState.dir, directionIndex),
        lift: failurePose?.lift || 0
      };

      const motion = simState.motion;
      if (!motion) return base;

      const progress = Math.min(1, Math.max(0, (performance.now() - motion.startedAt) / motion.duration));
      const eased = easeInOut(progress);
      const fromRotation = angleForDirection(motion.fromDir);
      const toRotation = angleForDirection(motion.toDir);

      if (motion.type === "move") {
        return {
          x: lerp(worldX(motion.fromX), worldX(motion.toX), eased),
          z: lerp(worldZ(motion.fromY), worldZ(motion.toY), eased),
          rotation: toRotation,
          lift: Math.sin(progress * Math.PI) * 0.075
        };
      }

      if (motion.type === "fall") {
        return {
          x: lerp(worldX(motion.fromX), worldX(motion.toX), eased),
          z: lerp(worldZ(motion.fromY), worldZ(motion.toY), eased),
          rotation: toRotation + (progress * 1.1),
          lift: (Math.sin(progress * Math.PI) * 0.16) - (progress * progress * 2.4)
        };
      }

      if (motion.type === "hazard-fail") {
        const travel = Math.min(1, progress / 0.62);
        const sink = Math.max(0, (progress - 0.62) / 0.38);
        return {
          x: lerp(worldX(motion.fromX), worldX(motion.toX), easeInOut(travel)),
          z: lerp(worldZ(motion.fromY), worldZ(motion.toY), easeInOut(travel)),
          rotation: toRotation + (sink * 0.22),
          lift: (Math.sin(travel * Math.PI) * 0.06) - (sink * 0.42)
        };
      }

      if (motion.type === "hazard-hit") {
        const travel = Math.min(1, progress / 0.72);
        const stagger = Math.max(0, (progress - 0.72) / 0.28);
        return {
          x: lerp(worldX(motion.fromX), worldX(motion.toX), easeInOut(travel)) + Math.sin(stagger * Math.PI * 4) * 0.045,
          z: lerp(worldZ(motion.fromY), worldZ(motion.toY), easeInOut(travel)),
          rotation: toRotation + Math.sin(stagger * Math.PI * 3) * 0.08,
          lift: Math.sin(travel * Math.PI) * 0.06
        };
      }

      if (motion.type === "collision-fail") {
        const bump = Math.sin(progress * Math.PI) * 0.28;
        return {
          x: lerp(worldX(motion.fromX), worldX(motion.toX), bump),
          z: lerp(worldZ(motion.fromY), worldZ(motion.toY), bump),
          rotation: toRotation,
          lift: Math.sin(progress * Math.PI) * 0.025
        };
      }

      if (motion.type === "power-fail") {
        return {
          x: worldX(motion.fromX) + Math.sin(progress * Math.PI * 5) * (1 - progress) * 0.04,
          z: worldZ(motion.fromY),
          rotation: toRotation + Math.sin(progress * Math.PI * 3) * 0.08,
          lift: -(progress * 0.16)
        };
      }

      if (motion.type === "action-fail") {
        const shake = Math.sin(progress * Math.PI * 6) * (1 - progress) * 0.07;
        return {
          x: worldX(motion.fromX) + shake,
          z: worldZ(motion.fromY),
          rotation: toRotation - shake * 0.9,
          lift: Math.sin(progress * Math.PI) * 0.02
        };
      }

      return {
        x: worldX(motion.toX),
        z: worldZ(motion.toY),
        rotation: lerpAngle(fromRotation, toRotation, eased),
        lift: 0
      };
    }

    function angleForDirection(dir, fallbackIndex = 1) {
      const byDir = { N: Math.PI / 2, E: 0, S: -Math.PI / 2, W: Math.PI };
      if (dir && Object.hasOwn(byDir, dir)) return byDir[dir];
      return [Math.PI / 2, 0, -Math.PI / 2, Math.PI][fallbackIndex] || 0;
    }

    function lerp(a, b, t) {
      return a + (b - a) * t;
    }

    function lerpAngle(a, b, t) {
      const full = Math.PI * 2;
      const delta = ((((b - a) % full) + Math.PI * 3) % full) - Math.PI;
      return a + delta * t;
    }

    function easeInOut(t) {
      return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    }

    function resizeRenderer() {
      const rect = targetCanvas.getBoundingClientRect();
      const width = Math.max(320, Math.round(rect.width));
      const height = Math.max(320, Math.round(rect.height));
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    }

    function frameCamera(bounds, spacing) {
      const spanX = Math.max(1, bounds.maxX - bounds.minX + 1);
      const spanZ = Math.max(1, bounds.maxY - bounds.minY + 1);
      const span = Math.max(spanX, spanZ) * spacing;
      const aspect = Math.max(0.85, camera.aspect || 1);
      const shortCanvasBoost = targetCanvas.clientHeight < 390 ? 0.12 : 0;
      const baseFitMultiplier = aspect < 1.25
        ? 1.9
        : aspect < 1.65
          ? 1.72
          : 1.56;
      const isDiorama = Boolean(lastMission?.town?.diorama);
      const fitMultiplier = isDiorama ? baseFitMultiplier * 0.78 : baseFitMultiplier;
      const minDistance = isDiorama ? 4.6 : 6.25;
      const distance = Math.max(minDistance, span * (fitMultiplier + shortCanvasBoost)) / viewZoom;
      const defaultPitch = THREE.MathUtils.degToRad(40);
      const horizontalScale = Math.cos(viewPitch) / Math.cos(defaultPitch);
      const verticalScale = Math.sin(viewPitch) / Math.sin(defaultPitch);
      const baseX = distance * 0.68 * horizontalScale;
      const baseZ = distance * 0.78 * horizontalScale;
      const yawCos = Math.cos(viewYaw);
      const yawSin = Math.sin(viewYaw);
      camera.position.set(
        viewPanX + baseX * yawCos - baseZ * yawSin,
        distance * 0.86 * verticalScale,
        viewPanZ + baseX * yawSin + baseZ * yawCos
      );
      const targetY = isDiorama ? -0.18 : (aspect < 1.35 ? -0.34 : -0.26);
      camera.lookAt(viewPanX, targetY, viewPanZ);

      const cameraRange = camera.position.distanceTo(new THREE.Vector3(viewPanX, targetY, viewPanZ));
      scene.fog.near = Math.max(0, cameraRange - span * 0.15);
      scene.fog.far = cameraRange + Math.max(22, span * 2.6);
    }

    function addWorldCompass(parent, bounds, worldX, worldZ) {
      const compass = new THREE.Group();
      compass.position.set(
        worldX(bounds.minX) - 1.02,
        surfaceY + 0.48,
        worldZ(bounds.minY) - 0.78
      );
      compass.scale.setScalar(1.1 * Math.max(1, Math.min(1.8, Math.max(bounds.maxX - bounds.minX + 1, bounds.maxY - bounds.minY + 1) * 0.78 / 6.5)));

      const northArrow = new THREE.Mesh(geometry.compassArrow, [materials.compassNorth, materials.compassNorthSide]);
      northArrow.position.set(0, 0, 0);
      northArrow.castShadow = false;
      compass.add(northArrow);

      const northLabel = new THREE.Sprite(northLabelMaterial);
      northLabel.position.set(0, 0.19, -0.32);
      northLabel.scale.set(0.28, 0.28, 1);
      northLabel.renderOrder = 8;
      northLabel.userData.isCompassLabel = true;
      compass.add(northLabel);

      parent.add(compass);
    }

    function makeNorthTriangleGeometry() {
      const shape = new THREE.Shape();
      shape.moveTo(0, -0.25);
      shape.quadraticCurveTo(0.012, -0.24, 0.02, -0.218);
      shape.lineTo(0.128, 0.12);
      shape.quadraticCurveTo(0.14, 0.15, 0.105, 0.15);
      shape.lineTo(-0.105, 0.15);
      shape.quadraticCurveTo(-0.14, 0.15, -0.128, 0.12);
      shape.lineTo(-0.02, -0.218);
      shape.quadraticCurveTo(-0.012, -0.24, 0, -0.25);
      shape.closePath();
      const triangle = new THREE.ExtrudeGeometry(shape, {
        depth: 0.05,
        bevelEnabled: true,
        bevelSegments: 4,
        bevelSize: 0.012,
        bevelThickness: 0.009,
        curveSegments: 5
      });
      triangle.rotateX(Math.PI / 2);
      triangle.translate(0, 0.055, 0);
      triangle.computeVertexNormals();
      return triangle;
    }

    function makeNorthLabelMaterial() {
      const labelCanvas = document.createElement("canvas");
      labelCanvas.width = 128;
      labelCanvas.height = 128;
      const paint = labelCanvas.getContext("2d");
      paint.font = '900 82px "Segoe UI", Arial, sans-serif';
      paint.textAlign = "center";
      paint.textBaseline = "middle";
      paint.strokeStyle = "rgba(6, 24, 67, 0.94)";
      paint.lineWidth = 12;
      paint.lineJoin = "round";
      paint.strokeText("N", 64, 67);
      paint.fillStyle = "#fff7df";
      paint.fillText("N", 64, 67);

      const texture = new THREE.CanvasTexture(labelCanvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.minFilter = THREE.LinearFilter;
      texture.magFilter = THREE.LinearFilter;
      texture.generateMipmaps = false;
      return new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false, depthWrite: false });
    }

    function addBackdropIslands(parent, bounds, spacing) {
      const span = Math.max(bounds.maxX - bounds.minX + 1, bounds.maxY - bounds.minY + 1) * spacing;
      // Floating gold cubes like the toy-town reference; they only decorate the sky.
      [[-span * 0.2, 1.55, -span * 0.86, 1.1, 0], [span * 0.78, 1.25, -span * 0.5, 0.9, 1], [-span * 0.95, 0.9, span * 0.05, 0.8, 2]]
        .forEach(([x, y, z, scale, index]) => {
          const cube = new THREE.Mesh(geometry.box, materials.cubeGold);
          cube.scale.setScalar(0.2 * scale);
          cube.position.set(x, y, z);
          cube.rotation.set(0.5, 0.6, 0.2);
          cube.castShadow = false;
          parent.add(cube);
          addAmbient(cube, (object, start, t) => {
            object.position.y = start.y + Math.sin(t * 1.1 + index * 2) * 0.08;
            object.rotation.y = start.ry + t * 0.5;
          });
        });

      const clouds = [
        [-span * 0.42, 1.8, -span * 0.86, 1.0, 0],
        [span * 0.36, 2.2, -span * 0.95, 0.8, 1],
        [span * 0.86, 1.0, -span * 0.12, 0.62, 2],
        [-span * 0.88, 0.55, span * 0.12, 0.62, 3]
      ];
      clouds.forEach(([x, y, z, scale, index]) => {
        const cloud = makeCloud(scale);
        cloud.position.set(x, y, z);
        parent.add(cloud);
        addAmbient(cloud, (object, start, t) => {
          object.position.x = start.x + Math.sin(t * 0.18 + index) * 0.35;
          object.position.y = start.y + Math.sin(t * 0.4 + index * 2) * 0.04;
        });
      });
    }

    // Small helper: add a scaled mesh to a group.
    function part(group, geo, material, scale, position, rotation = [0, 0, 0], shadow = true) {
      const mesh = new THREE.Mesh(geo, material);
      mesh.scale.set(...scale);
      mesh.position.set(...position);
      mesh.rotation.set(...rotation);
      mesh.castShadow = shadow;
      mesh.receiveShadow = true;
      group.add(mesh);
      return mesh;
    }

    // Decorative toy-town plates on the board behind and to the left of the play area (never in front of it).
    function addScenery(parent, bounds, worldX, worldZ, spacing, propContext, propRuntime) {
      const kinds = ["house", "cannon", "stall", "field", "house-blue", "target", "castle", "crates", "pines"];
      const spots = [];
      const backZ = worldZ(bounds.minY) - spacing * 2.1;
      for (let x = bounds.minX + 0.5, i = 0; x <= bounds.maxX + 0.5; x += 1.6, i += 1) spots.push([worldX(x), backZ, i]);
      const leftX = worldX(bounds.minX) - spacing * 2.1;
      for (let y = bounds.minY + 1.2, i = 3; y <= bounds.maxY - 0.2; y += 1.7, i += 1) spots.push([leftX, worldZ(y), i]);
      spots.forEach(([x, z, i]) => {
        const kind = kinds[i % kinds.length];
        const plate = new THREE.Group();
        plate.position.set(x, -0.72, z);
        plate.scale.set(0.8, 1, 0.8);
        const tint = i % 3 === 0 ? [materials.plateBlueTop, materials.plateBlue] : kind === "field" ? [materials.sandTop, materials.plateOrange] : [materials.grassTop, materials.plateGreen];
        part(plate, geometry.sceneryBase, tint[1], [1, 1, 1], [0, 0.13, 0], [0, 0, 0], false);
        part(plate, geometry.sceneryCap, tint[0], [1, 1, 1], [0, 0.3, 0], [0, 0, 0], false);
        const prop = buildWorldProp(kind, { kind, decorative: true }, propContext, propRuntime);
        if (prop) {
          prop.position.y = 0.34;
          prop.rotation.y = ((i % 3) - 1) * 0.35;
          plate.add(prop);
        }
        parent.add(plate);
      });
    }

    function makeCloud(scale) {
      const cloud = new THREE.Group();
      [[0, 0, 0, 1], [0.48, -0.06, 0.05, 0.78], [-0.5, -0.08, 0, 0.72], [0.18, 0.28, -0.04, 0.7], [-0.2, 0.2, 0.12, 0.62]]
        .forEach(([x, y, z, s]) => {
          const puff = new THREE.Mesh(geometry.cloudPuff, materials.cloud);
          puff.position.set(x, y, z);
          puff.scale.set(s, s * 0.82, s * 0.8);
          cloud.add(puff);
        });
      cloud.scale.setScalar(scale);
      return cloud;
    }

    function addWaterBase(parent, bounds, spacing, isDiorama = false) {
      // White toy board with a candy-blue tray, echoing a tabletop diorama.
      const padX = isDiorama ? 2.6 : 5.4;
      const padZ = isDiorama ? 2.6 : 5.2;
      const offsetX = isDiorama ? 0 : -spacing * 1.0;
      const offsetZ = isDiorama ? 0 : -spacing * 0.9;
      const width = (bounds.maxX - bounds.minX + padX) * spacing;
      const depth = (bounds.maxY - bounds.minY + padZ) * spacing;
      const key = `${width.toFixed(2)}:${depth.toFixed(2)}`;
      if (!waterBaseGeometries.has(key)) {
        waterBaseGeometries.set(key, {
          board: makeRoundedSlabGeometry(width + 0.5, 0.22, depth + 0.5, 0.42, 0.05),
          tray: makeRoundedSlabGeometry(width, 0.08, depth, 0.34, 0.02)
        });
      }
      const shapes = waterBaseGeometries.get(key);
      const board = new THREE.Mesh(shapes.board, materials.boardWhite);
      board.position.set(offsetX, -0.8, offsetZ);
      board.receiveShadow = true;
      parent.add(board);

      const water = new THREE.Mesh(shapes.tray, materials.waterDeep);
      water.position.set(offsetX, -0.66, offsetZ);
      water.receiveShadow = true;
      parent.add(water);

      for (let i = 0; i < 9; i += 1) {
        const ripple = new THREE.Mesh(geometry.ripple, materials.foam);
        ripple.position.set(
          (i - 4) * width * 0.09 + offsetX,
          -0.61,
          depth * 0.3 + (i % 2) * 0.08 + (isDiorama ? offsetZ : 0)
        );
        ripple.rotation.y = 0.15 + i * 0.08;
        ripple.scale.set(1.25 + (i % 3) * 0.24, 1, 1);
        parent.add(ripple);
      }
    }

    function zoneForTile(x, y, activeMission = lastMission) {
      if (!activeMission?.town?.diorama) return null;
      return activeMission.town?.zones?.[tileKey(x, y)] || null;
    }

    function zoneSideMaterial(grid, x, y, activeMission = lastMission) {
      const zone = zoneForTile(x, y, activeMission);
      if (zone === "fort") return materials.fortSide;
      if (zone === "workshop") return materials.workshopSide;
      if (zone === "plaza") return materials.plateOrange;
      if (zone === "farm") return materials.plateGreen;
      return materialFor(grid, x, y) === "sand" ? materials.plateOrange : materials.plateGreen;
    }

    function zoneCapMaterial(grid, x, y, seed, activeMission = lastMission) {
      const zone = zoneForTile(x, y, activeMission);
      if (zone === "fort") return seed % 4 === 0 ? materials.fortTopAlt : materials.fortTop;
      if (zone === "workshop") return seed % 4 === 0 ? materials.workshopTopAlt : materials.workshopTop;
      if (zone === "plaza") return seed % 5 === 0 ? materials.sandTopAlt : materials.sandTop;
      if (zone === "farm") return seed % 4 === 0 ? materials.grassTopAlt : materials.grassTop;
      return terrainCapMaterial(grid, x, y, seed);
    }

    function addContinuousIsland(parent, grid, tiles, worldX, worldZ, spacing, activeMission = lastMission) {
      tiles.forEach(({ x, y }) => {
        const seed = hash2(x, y);
        const level = terrainLevel(x, y) * 0.3;
        const side = zoneSideMaterial(grid, x, y, activeMission);
        const base = new THREE.Mesh(geometry.tileBase, side);
        base.position.set(worldX(x), -0.29 + level, worldZ(y));
        base.castShadow = true;
        base.receiveShadow = true;
        parent.add(base);

        // Raised tiles get plate pillars down to the board so they read as solid stacked blocks.
        for (let fill = level - 0.3; fill > -0.05; fill -= 0.3) {
          const pillar = new THREE.Mesh(geometry.tilePillar, side);
          pillar.position.set(worldX(x), -0.42 + fill, worldZ(y));
          pillar.receiveShadow = true;
          parent.add(pillar);
        }

        const foot = new THREE.Mesh(geometry.tileFoot, materials.plateFoot);
        foot.position.set(worldX(x), -0.5, worldZ(y));
        foot.receiveShadow = true;
        parent.add(foot);

        const cap = new THREE.Mesh(geometry.tileCap, zoneCapMaterial(grid, x, y, seed, activeMission));
        cap.position.set(worldX(x), 0.045 + level, worldZ(y));
        cap.castShadow = level > 0;
        cap.receiveShadow = true;
        parent.add(cap);
      });
    }

    function addTerrainDevices(parent, terrain, state, worldX, worldZ, liveState = null) {
      if (!terrain) return;
      const lift = (point) => terrainLevel(point.x, point.y) * 0.3;
      const headingFor = (dx, dy) => Math.atan2(-dy, dx);
      for (const stair of terrain.stairs || []) {
        const low = terrainLevel(stair.from.x, stair.from.y) < terrainLevel(stair.to.x, stair.to.y) ? stair.from : stair.to;
        const high = low === stair.from ? stair.to : stair.from;
        for (let i = 1; i <= 3; i++) {
          const tread = new THREE.Mesh(geometry.tileCap, materials.sandTopAlt);
          const t = 0.45 + i * 0.12;
          tread.scale.set(high.x === low.x ? 0.72 : 0.17, 1, high.y === low.y ? 0.72 : 0.17);
          tread.position.set(worldX(low.x + (high.x - low.x) * t), surfaceY + lift(low) + i * 0.075,
            worldZ(low.y + (high.y - low.y) * t));
          tread.castShadow = true;
          parent.add(tread);
        }
      }
      // Portals render as toy-castle stone archways; the violet glow keeps the existing portal colour meaning.
      for (const portal of terrain.portals || []) for (const point of [portal.from, portal.to]) {
        const group = new THREE.Group();
        group.position.set(worldX(point.x), surfaceY + lift(point), worldZ(point.y));
        part(group, geometry.cylinder, materials.padVioletSoft, [0.56, 0.03, 0.56], [0, 0.02, 0], [0, 0, 0], false);
        [-1, 1].forEach((side) => part(group, geometry.box, materials.stone, [0.11, 0.46, 0.13], [side * 0.22, 0.23, 0]));
        part(group, geometry.box, materials.stoneDark, [0.58, 0.1, 0.16], [0, 0.5, 0]);
        [-0.2, 0, 0.2].forEach((x) => part(group, geometry.box, materials.stone, [0.09, 0.08, 0.1], [x, 0.59, 0]));
        const panel = part(group, geometry.box, materials.portalGlow, [0.32, 0.4, 0.02], [0, 0.23, 0], [0, 0, 0], false);
        addAmbient(panel, (object, start, t) => { object.material.opacity = 0.55 + Math.sin(t * 2.4) * 0.15; });
        const ring = new THREE.Mesh(geometry.padRing, materials.padViolet);
        ring.rotation.x = Math.PI / 2;
        ring.scale.setScalar(0.9);
        ring.position.y = 0.06;
        group.add(ring);
        addAmbient(ring, (object, start, t) => { object.position.y = start.y + 0.03 + Math.sin(t * 2.4) * 0.03; });
        parent.add(group);
      }
      for (const control of terrain.switches || []) {
        const pressed = (terrain.gates || []).some((gate) => gate.switchId === control.id && state.gates?.[gate.id]);
        const group = new THREE.Group();
        group.position.set(worldX(control.at.x), surfaceY + lift(control.at), worldZ(control.at.y));
        const base = new THREE.Mesh(geometry.buttonBase, materials.padBase);
        base.position.y = 0.03;
        base.receiveShadow = true;
        group.add(base);
        const cap = new THREE.Mesh(geometry.buttonCap, pressed ? materials.buttonGreen : materials.buttonRed);
        cap.position.y = 0.06;
        cap.scale.y = pressed ? 0.35 : 0.8;
        cap.castShadow = true;
        group.add(cap);
        parent.add(group);
      }
      for (const gate of terrain.gates || []) {
        const open = Boolean(state.gates?.[gate.id]);
        const group = new THREE.Group();
        group.position.set(worldX(gate.at.x), surfaceY + lift(gate.at), worldZ(gate.at.y));
        [-1, 1].forEach((side) => {
          const post = new THREE.Mesh(geometry.post, materials.woodDark);
          post.position.set(side * 0.31, 0.31, 0);
          post.castShadow = true;
          group.add(post);
        });
        [0.22, 0.44].forEach((height) => {
          const rail = new THREE.Mesh(geometry.rail, open ? materials.buttonGreen : materials.wood);
          rail.position.set(0, open ? 0.04 : height, 0);
          rail.scale.set(0.9, 1, open ? 1.4 : 1);
          rail.castShadow = !open;
          group.add(rail);
        });
        parent.add(group);
      }
      for (const edge of terrain.oneWays || []) {
        const dx = edge.to.x - edge.from.x, dy = edge.to.y - edge.from.y;
        const chevron = new THREE.Mesh(geometry.chevron, materials.arrow);
        chevron.rotation.y = headingFor(dx, dy);
        chevron.position.set(worldX((edge.from.x + edge.to.x) / 2), surfaceY + 0.08 + lift(edge.from), worldZ((edge.from.y + edge.to.y) / 2));
        chevron.castShadow = true;
        parent.add(chevron);
      }
      for (const item of terrain.rotators || []) {
        const group = new THREE.Group();
        group.position.set(worldX(item.at.x), surfaceY + 0.06 + lift(item.at), worldZ(item.at.y));
        const disc = new THREE.Mesh(geometry.turntable, materials.padVioletSoft);
        disc.receiveShadow = true;
        group.add(disc);
        [0, Math.PI].forEach((angle) => {
          const arrow = new THREE.Mesh(geometry.chevron, materials.padViolet);
          arrow.scale.setScalar(0.6);
          arrow.position.set(Math.cos(angle) * 0.16, 0.03, Math.sin(angle) * 0.16);
          arrow.rotation.y = -angle - Math.PI / 2;
          group.add(arrow);
        });
        addAmbient(group, (object, start, t) => { object.rotation.y = start.ry + t * 0.6; });
        parent.add(group);
      }
      // Supply stations (T09) render as the reference's floating gold cube; a used station dims and settles.
      for (const supply of terrain.supplies || []) {
        const used = (liveState?.suppliesUsed || state.suppliesUsed || []).includes(supply.id);
        const group = new THREE.Group();
        group.position.set(worldX(supply.at.x), surfaceY + lift(supply.at), worldZ(supply.at.y));
        part(group, geometry.buttonBase, materials.padBase, [1, 1, 1], [0, 0.03, 0], [0, 0, 0], false);
        const cube = part(group, geometry.box, used ? materials.rockLight : materials.cubeGold, [0.2, 0.2, 0.2], [0, used ? 0.16 : 0.36, 0], [0.5, 0.6, 0.2]);
        if (!used) addAmbient(cube, (object, start, t) => {
          object.position.y = start.y + Math.sin(t * 2) * 0.05;
          object.rotation.y = start.ry + t * 0.9;
        });
        parent.add(group);
      }
      for (const item of terrain.conveyors || []) {
        const dir = { E: [1, 0], W: [-1, 0], N: [0, -1], S: [0, 1] }[item.direction] || [1, 0];
        const group = new THREE.Group();
        group.position.set(worldX(item.at.x), surfaceY + 0.06 + lift(item.at), worldZ(item.at.y));
        group.rotation.y = headingFor(dir[0], dir[1]);
        const belt = new THREE.Mesh(geometry.belt, materials.padDark);
        belt.receiveShadow = true;
        group.add(belt);
        [-0.18, 0.05].forEach((offset) => {
          const arrow = new THREE.Mesh(geometry.chevron, materials.padBlueSoft);
          arrow.scale.setScalar(0.7);
          arrow.position.set(offset, 0.03, 0);
          group.add(arrow);
        });
        parent.add(group);
      }
    }

    function terrainCapMaterial(grid, x, y, seed) {
      if (materialFor(grid, x, y) === "sand") {
        return seed % 5 === 0 ? materials.sandTopAlt : materials.sandTop;
      }
      return seed % 4 === 0 ? materials.grassTopAlt : materials.grassTop;
    }

    function buildTerrainTopGeometry(grid, tiles, worldX, worldZ, spacing, includeTile) {
      const positions = [];
      const normals = [];
      const uvs = [];
      const half = spacing / 2;
      const topY = surfaceY;

      tiles.forEach(({ x, y }) => {
        if (!includeTile(x, y)) return;
        const left = worldX(x) - half;
        const right = worldX(x) + half;
        const back = worldZ(y) - half;
        const front = worldZ(y) + half;
        addSurfaceQuad(
          positions,
          normals,
          uvs,
          [left, topY, back],
          [right, topY, back],
          [right, topY, front],
          [left, topY, front],
          [0, 1, 0],
          [[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]]
        );
      });

      return makeBufferGeometry(positions, normals, uvs);
    }

    function buildTerrainSideGeometry(grid, tiles, worldX, worldZ, spacing) {
      const positions = [];
      const normals = [];
      const uvs = [];
      const half = spacing / 2;
      const topY = surfaceY;
      const bottomY = cliffBottomY;

      tiles.forEach(({ x, y }) => {
        const left = worldX(x) - half;
        const right = worldX(x) + half;
        const back = worldZ(y) - half;
        const front = worldZ(y) + half;

        if (!hasTile(grid, x, y - 1)) {
          addSurfaceQuad(positions, normals, uvs, [right, topY, back], [left, topY, back], [left, bottomY, back], [right, bottomY, back], [0, 0, -1]);
        }
        if (!hasTile(grid, x, y + 1)) {
          addSurfaceQuad(positions, normals, uvs, [left, topY, front], [right, topY, front], [right, bottomY, front], [left, bottomY, front], [0, 0, 1]);
        }
        if (!hasTile(grid, x - 1, y)) {
          addSurfaceQuad(positions, normals, uvs, [left, topY, back], [left, topY, front], [left, bottomY, front], [left, bottomY, back], [-1, 0, 0]);
        }
        if (!hasTile(grid, x + 1, y)) {
          addSurfaceQuad(positions, normals, uvs, [right, topY, front], [right, topY, back], [right, bottomY, back], [right, bottomY, front], [1, 0, 0]);
        }
      });

      return makeBufferGeometry(positions, normals, uvs);
    }

    function addSurfaceQuad(positions, normals, uvs, a, b, c, d, normal, uv = [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      addSurfaceTri(positions, normals, uvs, a, b, c, normal, uv[0], uv[1], uv[2]);
      addSurfaceTri(positions, normals, uvs, a, c, d, normal, uv[0], uv[2], uv[3]);
    }

    function addSurfaceTri(positions, normals, uvs, a, b, c, normal, uvA, uvB, uvC) {
      [a, b, c].forEach((point) => positions.push(point[0], point[1], point[2]));
      [0, 1, 2].forEach(() => normals.push(normal[0], normal[1], normal[2]));
      [uvA, uvB, uvC].forEach((point) => uvs.push(point[0] * 0.55, point[1] * 0.55));
    }

    function makeBufferGeometry(positions, normals, uvs) {
      if (!positions.length) return null;
      const terrainGeometry = new THREE.BufferGeometry();
      terrainGeometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
      terrainGeometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
      terrainGeometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
      terrainGeometry.computeBoundingSphere();
      return terrainGeometry;
    }

    function addWater(parent, grid, worldX, worldZ, spacing) {
      const waters = [...grid.waters].map((key) => {
        const [x, y] = key.split(",").map(Number);
        return { x, y };
      });
      const waterSurface = buildWaterSurfaceGeometry(waters, worldX, worldZ, spacing);
      if (waterSurface) {
        const water = new THREE.Mesh(waterSurface, materials.water);
        water.receiveShadow = true;
        parent.add(water);
      }

      waters.forEach(({ x, y }, index) => {
        if (index % 2 !== 0) return;
        const ripple = new THREE.Mesh(geometry.ripple, materials.foam);
        ripple.position.set(worldX(x) - 0.06, -0.015, worldZ(y) - 0.14);
        ripple.rotation.y = 0.2 + index * 0.08;
        parent.add(ripple);
        addAmbient(ripple, (object, start, t) => {
          object.position.x = start.x + Math.sin(t * 0.9 + index) * 0.05;
        });
      });
    }

    function buildWaterSurfaceGeometry(waters, worldX, worldZ, spacing) {
      const positions = [];
      const normals = [];
      const uvs = [];
      const half = spacing / 2;
      const yLevel = -0.055;

      waters.forEach(({ x, y }) => {
        const left = worldX(x) - half;
        const right = worldX(x) + half;
        const back = worldZ(y) - half;
        const front = worldZ(y) + half;
        addSurfaceQuad(
          positions,
          normals,
          uvs,
          [left, yLevel, back],
          [right, yLevel, back],
          [right, yLevel, front],
          [left, yLevel, front],
          [0, 1, 0],
          [[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]]
        );
      });

      return makeBufferGeometry(positions, normals, uvs);
    }

    function addTileDressing(parent, grid, x, y, worldX, worldZ, material) {
      const seed = hash2(x + 4, y + 11);
      const wx = worldX(x);
      const wz = worldZ(y);
      if (material === "sand") {
        if (seed % 6 === 0) addPebble(parent, wx + 0.18, wz + 0.14, 0.7);
        if (seed % 13 === 0) addStonePlate(parent, wx - 0.08, wz - 0.05);
        return;
      }

      if (!isOccupied(grid, x, y) && seed % 3 === 0) addGrass(parent, wx + 0.18, wz + 0.16);
      if (!isOccupied(grid, x, y) && seed % 4 === 0) addPebble(parent, wx - 0.2, wz + 0.12, 0.65);
      if (!isOccupied(grid, x, y) && seed % 11 === 0) addShrub(parent, wx - 0.19, wz - 0.12, 0.82);
    }

    function addCliffDressing(parent, grid, x, y, worldX, worldZ, activeMission = lastMission) {
      // Grass lip spilling over the front edge of the brick sides.
      const zone = zoneForTile(x, y, activeMission);
      if ((zone && zone !== "farm") || (!zone && materialFor(grid, x, y) === "sand") || hasTile(grid, x, y + 1)) return;
      const seed = hash2(x + 17, y + 3);
      if (seed % 3 !== 0) return;
      const drip = new THREE.Mesh(geometry.roundLeaf, materials.leafRoundDark);
      drip.position.set(worldX(x) + ((seed % 5) - 2) * 0.08, 0.0, worldZ(y) + 0.37);
      drip.scale.set(0.55, 0.32, 0.25);
      parent.add(drip);
    }

    function addStonePlate(parent, x, z) {
      const plate = new THREE.Mesh(geometry.stonePlate, materials.rockLight);
      plate.position.set(x, surfaceY + 0.04, z);
      plate.rotation.y = 0.2;
      plate.receiveShadow = true;
      parent.add(plate);
    }

    function addGrass(parent, x, z) {
      for (let i = 0; i < 5; i += 1) {
        const blade = new THREE.Mesh(geometry.grassBlade, i % 2 ? materials.plantLight : materials.plant);
        blade.position.set(x + (i - 2) * 0.042, surfaceY + 0.14, z + (i % 2) * 0.03);
        blade.rotation.z = (i - 2) * 0.2;
        blade.scale.set(0.9, 0.8, 0.9);
        parent.add(blade);
      }
    }

    function addShrub(parent, x, z, scale = 1) {
      const seed = Math.abs(Math.round(x * 97 + z * 41));
      if (seed % 2 === 0) addPineTree(parent, x, z, scale);
      else addRoundTree(parent, x, z, scale);
    }

    // Stacked-cone pine like the toy town reference.
    function addPineTree(parent, x, z, scale = 1) {
      const group = new THREE.Group();
      group.position.set(x, surfaceY, z);
      group.scale.setScalar(scale);
      const trunk = new THREE.Mesh(geometry.treeTrunk, materials.trunk);
      trunk.position.y = 0.12;
      trunk.scale.set(0.8, 0.7, 0.8);
      trunk.castShadow = true;
      group.add(trunk);
      [[0.3, 1], [0.48, 0.78], [0.64, 0.56]].forEach(([y, s], index) => {
        const cone = new THREE.Mesh(geometry.pineCone, index % 2 ? materials.pineDark : materials.pine);
        cone.position.y = y;
        cone.scale.setScalar(s);
        cone.castShadow = true;
        group.add(cone);
      });
      parent.add(group);
    }

    // Puffy canopy tree like the sky-island reference.
    function addRoundTree(parent, x, z, scale = 1, backdrop = false) {
      const group = new THREE.Group();
      group.position.set(x, backdrop ? 0.1 : surfaceY, z);
      group.scale.setScalar(scale);
      const trunk = new THREE.Mesh(geometry.treeTrunk, materials.trunk);
      trunk.position.y = 0.16;
      trunk.rotation.z = 0.12;
      trunk.castShadow = true;
      group.add(trunk);
      [[0, 0.42, 0, 1], [0.12, 0.38, 0.06, 0.72], [-0.11, 0.4, -0.04, 0.74], [0.02, 0.56, -0.02, 0.7]].forEach(([dx, y, dz, s], index) => {
        const leaf = new THREE.Mesh(geometry.roundLeaf, index % 2 ? materials.leafRoundDark : materials.leafRound);
        leaf.position.set(dx, y, dz);
        leaf.scale.setScalar(s);
        leaf.castShadow = !backdrop;
        group.add(leaf);
      });
      parent.add(group);
    }

    function addPebble(parent, x, z, scale = 1) {
      const pebble = new THREE.Mesh(geometry.boulder, materials.rockLight);
      pebble.position.set(x, surfaceY + 0.05, z);
      pebble.scale.set(0.42 * scale, 0.2 * scale, 0.34 * scale);
      pebble.rotation.set(0.2, 0.6, 0.1);
      parent.add(pebble);
    }

    function addRockCluster(parent, x, z, propContext, propRuntime) {
      const crates = buildWorldProp("crates", { kind: "crates", obstacle: true }, propContext, propRuntime);
      if (!crates) return;
      crates.position.set(x, surfaceY, z);
      crates.scale.setScalar(1.35);
      parent.add(crates);
    }

    function addHazard(parent, x, z) {
      const base = new THREE.Mesh(geometry.hazardBase, materials.spikeDark);
      base.position.set(x, surfaceY + 0.03, z);
      base.receiveShadow = true;
      parent.add(base);

      const placements = [
        [0, 0, 1.05],
        [-0.16, 0.08, 0.76],
        [0.16, 0.08, 0.82],
        [-0.08, -0.15, 0.64],
        [0.13, -0.14, 0.6]
      ];
      placements.forEach(([dx, dz, scale], index) => {
        const spike = new THREE.Mesh(geometry.spike, materials.spike);
        spike.position.set(x + dx, surfaceY + 0.06 + 0.21 * scale, z + dz);
        spike.scale.set(scale, scale, scale);
        spike.rotation.y = (index * Math.PI) / 5;
        spike.castShadow = true;
        parent.add(spike);
      });
    }

    function addGem(parent, x, z, collected) {
      if (collected) {
        const base = new THREE.Mesh(geometry.collectedBase, materials.gold);
        base.position.set(x, surfaceY + 0.06, z);
        parent.add(base);

        const ring = new THREE.Mesh(geometry.padMiddleRing, materials.padBlueSoft);
        ring.position.set(x, surfaceY + 0.085, z);
        ring.rotation.x = Math.PI / 2;
        parent.add(ring);
        return;
      }

      const glow = new THREE.Mesh(geometry.gemGlow, materials.gemGlow);
      glow.position.set(x, surfaceY + 0.26, z);
      glow.scale.set(0.56, 0.26, 0.56);
      parent.add(glow);

      const base = new THREE.Mesh(geometry.gemBase, materials.gold);
      base.position.set(x, surfaceY + 0.07, z);
      base.castShadow = true;
      parent.add(base);

      const gem = new THREE.Group();
      gem.position.set(x, surfaceY + 0.42, z);
      const core = new THREE.Mesh(geometry.gem, materials.gem);
      core.scale.set(0.62, 1.2, 0.62);
      core.castShadow = true;
      gem.add(core);
      const glyph = new THREE.Mesh(geometry.gemGlyph, materials.spark);
      glyph.position.set(0.07, 0.05, 0.16);
      glyph.rotation.set(0, Math.PI / 5, Math.PI / 6);
      gem.add(glyph);
      parent.add(gem);
      const phase = (x * 3.1 + z * 1.7);
      addAmbient(gem, (object, start, t) => {
        object.position.y = start.y + Math.sin(t * 2 + phase) * 0.045;
        object.rotation.y = start.ry + t * 0.9;
      });

      const spark = new THREE.Mesh(geometry.sparkPlane, materials.spark);
      spark.position.set(x - 0.13, surfaceY + 0.66, z + 0.04);
      spark.rotation.set(-Math.PI / 3, 0, Math.PI / 4);
      parent.add(spark);
      addAmbient(spark, (object, start, t) => {
        const pulse = 0.6 + Math.abs(Math.sin(t * 1.6 + phase)) * 0.7;
        object.scale.setScalar(pulse);
      });
    }

    function addPad(parent, x, z, color) {
      const accent = color === "blue" ? materials.padBlue : materials.padViolet;
      const softAccent = color === "blue" ? materials.padBlueSoft : materials.padVioletSoft;

      const base = new THREE.Mesh(geometry.pad, materials.padBase);
      base.position.set(x, surfaceY + 0.033, z);
      base.receiveShadow = true;
      parent.add(base);

      const outer = new THREE.Mesh(geometry.padOuterRing, materials.padDark);
      outer.position.set(x, surfaceY + 0.074, z);
      outer.rotation.x = Math.PI / 2;
      parent.add(outer);

      const colorRing = new THREE.Mesh(geometry.padRing, accent);
      colorRing.position.set(x, surfaceY + 0.087, z);
      colorRing.rotation.x = Math.PI / 2;
      parent.add(colorRing);

      const middle = new THREE.Mesh(geometry.padMiddleRing, softAccent);
      middle.position.set(x, surfaceY + 0.096, z);
      middle.rotation.x = Math.PI / 2;
      parent.add(middle);

      const inner = new THREE.Mesh(geometry.padInnerRing, materials.padDark);
      inner.position.set(x, surfaceY + 0.104, z);
      inner.rotation.x = Math.PI / 2;
      parent.add(inner);

      const center = new THREE.Mesh(geometry.padCenter, accent);
      center.position.set(x, surfaceY + 0.111, z);
      center.rotation.y = Math.PI / 4;
      parent.add(center);

      for (let i = 0; i < 4; i += 1) {
        const tick = new THREE.Mesh(geometry.padTick, softAccent);
        const angle = i * Math.PI / 2;
        tick.position.set(x + Math.cos(angle) * 0.19, surfaceY + 0.116, z + Math.sin(angle) * 0.19);
        tick.rotation.y = -angle;
        parent.add(tick);
      }
    }

    // Nova as a soft white vinyl kitten: big round head, pointed ears, black bead eyes, "w" mouth.
    // The group faces +X, matching the direction convention used by actorPose().
    function addRobot(parent, x, z, rotation, shielded, lift = 0, backpackMaterial = null) {
      const group = new THREE.Group();
      group.position.set(x, surfaceY - 0.02 + lift, z);
      group.rotation.y = rotation;
      const add = (geo, material, position, scale = [1, 1, 1], rot = [0, 0, 0]) => {
        const mesh = new THREE.Mesh(geo, material);
        mesh.position.set(...position);
        mesh.scale.set(...scale);
        mesh.rotation.set(...rot);
        mesh.castShadow = true;
        group.add(mesh);
        return mesh;
      };

      [-1, 1].forEach((side) => add(geometry.catLimb, materials.catFur, [0.04, 0.045, side * 0.085], [1.15, 0.6, 0.9]));
      add(geometry.catBody, materials.catFur, [0, 0.21, 0], [0.82, 1, 0.92]);
      [-1, 1].forEach((side) => add(geometry.catLimb, materials.catFur, [0.07, 0.24, side * 0.165], [0.62, 0.95, 0.62], [side * 0.25, 0, 0]));
      add(geometry.catTail, materials.catFur, [-0.19, 0.16, 0], [1, 1, 1], [0, 0, -0.35]);

      add(geometry.catHead, materials.catFur, [0, 0.585, 0], [0.9, 0.84, 1.1]);
      [-1, 1].forEach((side) => add(geometry.catEar, materials.catFur, [0.0, 0.8, side * 0.17], [0.62, 1, 1], [side * 0.32, 0, 0]));
      [-1, 1].forEach((side) => add(geometry.catEye, materials.catEye, [0.214, 0.57, side * 0.118], [0.5, 1.15, 0.85]));
      [-1, 1].forEach((side) => add(geometry.catMouth, materials.catEye, [0.232, 0.505, side * 0.021]));

      if (backpackMaterial) {
        add(geometry.box, backpackMaterial, [-0.18, 0.24, 0], [0.15, 0.23, 0.28]);
        add(geometry.box, backpackMaterial, [-0.185, 0.34, 0], [0.165, 0.055, 0.3]);
        [-1, 1].forEach((side) => add(geometry.box, backpackMaterial, [-0.04, 0.26, side * 0.145], [0.18, 0.045, 0.045]));
      }

      if (shielded) {
        const shield = new THREE.Mesh(geometry.shieldRing, materials.padBlue);
        shield.position.y = 0.32;
        shield.rotation.x = Math.PI / 2;
        group.add(shield);
      }

      parent.add(group);
    }

    return { ok: true, render, viewControls };
  }

  global.CodeQuestWorldScene = { create };
})(typeof globalThis !== "undefined" ? globalThis : window);

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const root = new URL("../../", import.meta.url);
const read = (path) => readFile(new URL(path, root), "utf8");
const plain = (value) => JSON.parse(JSON.stringify(value));

function makeContext(extra = {}) {
  const ctx = {
    clearInterval,
    clearTimeout,
    console,
    Map,
    performance,
    Set,
    setImmediate,
    setInterval,
    setTimeout,
    TextDecoder,
    TextEncoder,
    URL,
    URLSearchParams,
    WeakMap,
    ...extra
  };
  ctx.global = ctx;
  ctx.globalThis = ctx;
  ctx.window = ctx;
  vm.createContext(ctx);
  return ctx;
}

async function loadScripts(ctx, files) {
  const sources = await Promise.all(files.map(read));
  sources.forEach((source, i) => {
    vm.runInContext(source, ctx, { filename: files[i] });
  });
}

function createMockThree(stats = { materials: 0, geometries: 0 }) {
  function Vec3(x = 0, y = 0, z = 0) {
    return {
      x, y, z,
      set(nx, ny, nz) { this.x = nx; this.y = ny; this.z = nz; return this; },
      setScalar(s) { this.x = s; this.y = s; this.z = s; return this; },
      setY(ny) { this.y = ny; return this; },
      normalize() { return this; },
      distanceTo(other) {
        return Math.hypot(this.x - (other?.x || 0), this.y - (other?.y || 0), this.z - (other?.z || 0));
      },
      setFromMatrixColumn() { return this; }
    };
  }
  class MockNode {
    constructor() {
      this.children = [];
      this.position = Vec3();
      this.rotation = Vec3();
      this.scale = Vec3(1, 1, 1);
      this.userData = {};
    }
    add(child) { this.children.push(child); }
    clear() { this.children = []; }
    traverse(fn) {
      fn(this);
      this.children.forEach((c) => c.traverse?.(fn));
    }
  }
  class MockMaterial {
    constructor(params = {}) {
      stats.materials += 1;
      this.params = params;
      this.color = params.color;
    }
  }
  class MockGeo {
    constructor(kind, params) {
      stats.geometries += 1;
      this.kind = kind;
      this.params = params;
      this.attributes = {};
    }
    translate() { return this; }
    rotateX() { return this; }
    rotateY() { return this; }
    rotateZ() { return this; }
    computeVertexNormals() { return this; }
    computeBoundingSphere() { return this; }
    toNonIndexed() {
      return { getAttribute: () => ({ array: new Float32Array(3), itemSize: 3 }) };
    }
    setAttribute(name, attr) { this.attributes[name] = attr; }
  }
  class MockShape {
    moveTo() {}
    lineTo() {}
    quadraticCurveTo() {}
    closePath() {}
  }

  return {
    WebGLRenderer: class {
      constructor() { this.shadowMap = {}; }
      setPixelRatio() {}
      setClearColor() {}
      setSize() {}
      render() {}
    },
    PCFSoftShadowMap: 1,
    SRGBColorSpace: 1,
    ACESFilmicToneMapping: 1,
    LinearFilter: 1,
    DoubleSide: 2,
    RepeatWrapping: 1,
    MathUtils: { degToRad: (d) => (d * Math.PI) / 180 },
    Scene: class extends MockNode {},
    Group: class extends MockNode {},
    Mesh: class extends MockNode {
      constructor(geo, mat) {
        super();
        this.isMesh = true;
        this.geometry = geo;
        this.material = mat;
      }
    },
    Sprite: class extends MockNode {
      constructor(mat) { super(); this.isSprite = true; this.material = mat; }
    },
    Fog: class {},
    PerspectiveCamera: class extends MockNode {
      constructor() { super(); this.matrixWorld = {}; this.aspect = 1.5; }
      updateMatrixWorld() {}
      updateProjectionMatrix() {}
      lookAt() {}
    },
    HemisphereLight: class extends MockNode {},
    DirectionalLight: class extends MockNode {
      constructor() { super(); this.shadow = { mapSize: { set() {} }, camera: {} }; }
    },
    Vector3: class { constructor(x, y, z) { return Vec3(x, y, z); } },
    CanvasTexture: class { constructor() { this.repeat = { set() {} }; } },
    MeshStandardMaterial: MockMaterial,
    MeshPhysicalMaterial: MockMaterial,
    MeshBasicMaterial: MockMaterial,
    SpriteMaterial: MockMaterial,
    Shape: MockShape,
    ExtrudeGeometry: class extends MockGeo { constructor() { super("Extrude"); } },
    CylinderGeometry: class extends MockGeo { constructor(rt, rb, h, segs) { super("Cylinder", { rt, rb, h, segs }); } },
    CircleGeometry: class extends MockGeo { constructor() { super("Circle"); } },
    SphereGeometry: class extends MockGeo { constructor(r, ws, hs) { super("Sphere", { r, ws, hs }); } },
    OctahedronGeometry: class extends MockGeo { constructor(r, d) { super("Octahedron", { r, d }); } },
    IcosahedronGeometry: class extends MockGeo { constructor() { super("Icosahedron"); } },
    DodecahedronGeometry: class extends MockGeo { constructor() { super("Dodecahedron"); } },
    ConeGeometry: class extends MockGeo { constructor() { super("Cone"); } },
    TorusGeometry: class extends MockGeo { constructor() { super("Torus"); } },
    BoxGeometry: class extends MockGeo { constructor(w, h, d) { super("Box", { w, h, d }); } },
    PlaneGeometry: class extends MockGeo { constructor() { super("Plane"); } },
    BufferGeometry: class extends MockGeo { constructor() { super("Buffer"); } },
    BufferAttribute: class {},
    Float32BufferAttribute: class {}
  };
}

function countMeshes(node) {
  let n = 0;
  node.traverse((c) => { if (c.isMesh) n += 1; });
  return n;
}

function findRole(rootNode, role) {
  let found = null;
  rootNode.traverse((node) => {
    if (!found && node.userData?.role === role) found = node;
  });
  return found;
}

function checkBounds(rootGroup, label) {
  const visit = (node, ox = 0, oy = 0, oz = 0) => {
    const lx = ox + (node === rootGroup ? 0 : node.position.x);
    const ly = oy + (node === rootGroup ? 0 : node.position.y);
    const lz = oz + (node === rootGroup ? 0 : node.position.z);
    if (node.isMesh) {
      assert.ok(Math.abs(lx) <= 0.36, `${label}: x=${lx} exceeds tile bounds`);
      assert.ok(Math.abs(lz) <= 0.36, `${label}: z=${lz} exceeds tile bounds`);
      assert.ok(ly >= -0.06 && ly < 0.72, `${label}: y=${ly} out of vertical bounds`);
    }
    for (const child of node.children || []) {
      visit(child, lx, ly, lz);
    }
  };
  visit(rootGroup);
}

// ---------------------------------------------------------------------------
// 1. Static hygiene scan: zero forbidden strings, zero asset literals, zero DOM in shop-live
// ---------------------------------------------------------------------------
{
  const forbiddenTerm = new RegExp(`\\b${"bea"}${"con"}\\b`, "i");
  const assetLiteralPattern = /\.(?:css|html|js|png|webp|svg|jpg|jpeg|gif)(?:[?#].*)?$/i;

  for (const file of [
    "signal-runner-node/town-actions/market.js",
    "signal-runner-node/world-props/shop-live.js"
  ]) {
    const src = await read(file);
    for (const match of src.matchAll(/(["'])([^"'\n]+)\1/g)) {
      assert.equal(
        assetLiteralPattern.test(match[2]),
        false,
        `${file} must not contain quoted asset-like literal: ${match[2]}`
      );
    }
    assert.equal(forbiddenTerm.test(src), false, `${file} must not contain forbidden term`);
  }

  const shopSrc = await read("signal-runner-node/world-props/shop-live.js");
  assert.equal(/\bdocument\b/.test(shopSrc), false, "shop-live.js must be strictly DOM-free");
  assert.match(shopSrc, /\bWeakMap\b/, "shop-live.js must use WeakMap asset cache");
}

// ---------------------------------------------------------------------------
// 2. Runtime & Skulpt tests: sell(item) & buy(item)
// ---------------------------------------------------------------------------
{
  const ctx = makeContext();
  await loadScripts(ctx, [
    "signal-runner-node/vendor/skulpt-1.2.0.min.js",
    "signal-runner-node/world-rules.js",
    "signal-runner-node/town-rules.js",
    "signal-runner-node/town-actions/registry.js",
    "signal-runner-node/town-actions/market.js",
    "signal-runner-node/python-runtime-core.js"
  ]);

  const Actions = ctx.CodeQuestTownActions;
  const Rules = ctx.CodeQuestTownRules;
  const Runtime = ctx.CodeQuestPythonRuntime;

  assert.deepEqual(plain(Actions.list()).sort(), ["buy", "sell"]);
  assert.equal(Actions.get("sell").sensing, false);
  assert.equal(Actions.get("buy").sensing, false);
  assert.deepEqual(plain(Actions.get("sell").args), [{ name: "item", type: "string" }]);
  assert.deepEqual(plain(Actions.get("buy").args), [{ name: "item", type: "string" }]);

  const grid = [
    "gggggggg",
    "gSgggggg",
    "gggggggg"
  ];
  const baseWorld = {
    grid,
    start: { x: 1, y: 1 },
    startDir: "E",
    required: 0
  };
  const allowedFunctions = new Set(["move", "turn_left", "turn_right", "range", "sell", "buy"]);

  function createMarketRuntime(town) {
    return Runtime.create({
      Sk: ctx.Sk,
      initialEnergy: 40,
      apiCallLimit: 120,
      allowedFunctions,
      languageFeatures: ["if-else", "for-loops"],
      town,
      world: baseWorld
    });
  }

  // 2a. Shop location priority: underfoot (dist=0) > facing (dist=1) > other dist=1 by id asc
  {
    const town = {
      version: "2.2",
      shops: [
        { id: "S1", at: { x: 1, y: 0 }, prices: { bread: 1 } },
        { id: "S3", at: { x: 2, y: 1 }, prices: { bread: 4 }, stock: { bread: 2 } },
        { id: "S2", at: { x: 3, y: 1 }, prices: { bread: 7 }, stock: { bread: 1 } }
      ],
      inventory: { wood: 0, seed: 0, wheat: 0, bread: 3, letter: 0 },
      wallet: 0
    };
    const rt = createMarketRuntime(town);
    // At (1,1) facing E: S1=(1,0) dist=1 not facing, S3=(2,1) dist=1 facing -> S3 wins despite "S1" < "S3"
    // move() -> (2,1): S3 is underfoot (dist=0) while S2=(3,1) is facing (dist=1) -> underfoot S3 wins
    // move() -> (3,1): S2 is underfoot -> S2 wins
    const res = await rt.compile([
      'r1 = sell("bread")',
      "move()",
      'r2 = sell("bread")',
      "move()",
      'r3 = sell("bread")'
    ].join("\n"));

    assert.equal(res.finalState.ticks, 5, "3 sells + 2 moves = 5 ticks");
    assert.equal(res.finalState.variables.r1, true);
    assert.equal(res.finalState.variables.r2, true);
    assert.equal(res.finalState.variables.r3, true);
    assert.equal(res.finalState.town.wallet, 4 + 4 + 7);
    assert.equal(res.finalState.town.inventory.bread, 0);
    assert.equal(res.finalState.town.shops[1].stock.bread, 0, "S3 stock decremented twice to 0");
    assert.equal(res.finalState.town.shops[2].stock.bread, 0, "S2 stock decremented to 0");
    assert.deepEqual(plain(res.finalState.town.sales), [
      { shopId: "S3", item: "bread", price: 4, ok: true, tick: 1 },
      { shopId: "S3", item: "bread", price: 4, ok: true, tick: 3 },
      { shopId: "S2", item: "bread", price: 7, ok: true, tick: 5 }
    ]);

    const sellEvents = res.events.filter((e) => e.type === "town-sell");
    assert.equal(sellEvents.length, 3);
    assert.equal(sellEvents[0].value, true);
    assert.equal(sellEvents[0].town.ok, true);
    assert.equal(sellEvents[0].town.shopId, "S3");
    assert.equal(sellEvents[0].town.wallet, 4);
    assert.match(sellEvents[0].message, /卖出 1 份面包，获得 4 宝石（钱包 0 → 4）/);

    // When neither dist=1 shop is facing, tie breaks by id asc
    const rtTie = createMarketRuntime({
      version: "2.2",
      shops: [
        { id: "S9", at: { x: 1, y: 2 }, prices: { bread: 9 } },
        { id: "S2", at: { x: 1, y: 0 }, prices: { bread: 2 } }
      ],
      inventory: { bread: 1 },
      wallet: 0
    });
    const tieRes = await rtTie.compile('sell("bread")');
    assert.equal(tieRes.finalState.town.sales[0].shopId, "S2");
    assert.equal(tieRes.finalState.town.wallet, 2);
  }

  // 2b. buy(item): deducts wallet, decrements stock, increments inventory, logs purchases
  {
    const town = {
      version: "2.2",
      shops: [
        { id: "S1", at: { x: 2, y: 1 }, prices: { seed: 3, custom_herb: 2 }, stock: { seed: 2 } }
      ],
      inventory: { wood: 0, seed: 1, wheat: 0, bread: 0, letter: 0 },
      wallet: 10
    };
    const rt = createMarketRuntime(town);
    const res = await rt.compile([
      'b1 = buy("seed")',
      'b2 = buy("custom_herb")'
    ].join("\n"));

    assert.equal(res.finalState.ticks, 2);
    assert.equal(res.finalState.variables.b1, true);
    assert.equal(res.finalState.variables.b2, true);
    assert.equal(res.finalState.town.wallet, 5);
    assert.equal(res.finalState.town.inventory.seed, 2);
    assert.equal(res.finalState.town.inventory.custom_herb, 1);
    assert.equal(res.finalState.town.shops[0].stock.seed, 1);
    assert.deepEqual(plain(res.finalState.town.purchases), [
      { shopId: "S1", item: "seed", price: 3, ok: true, tick: 1 },
      { shopId: "S1", item: "custom_herb", price: 2, ok: true, tick: 2 }
    ]);

    const buyEvents = res.events.filter((e) => e.type === "town-buy");
    assert.equal(buyEvents.length, 2);
    assert.equal(buyEvents[0].value, true);
    assert.equal(buyEvents[0].town.ok, true);
    assert.equal(buyEvents[0].town.wallet, 7);
    assert.equal(buyEvents[0].town.stockAfter, 1);
    assert.equal(buyEvents[1].town.stockAfter, null);
    assert.match(buyEvents[0].message, /花费 3 宝石买入 1 份种子（钱包 10 → 7）/);
  }

  // 2c. Strict mode failures: no-shop, no-inventory, no-demand, out-of-stock, no-gems, unsupported-item
  {
    const runFail = async (town, code) => {
      const rt = createMarketRuntime(town);
      let caught = null;
      try {
        await rt.compile(code);
      } catch (err) {
        caught = err;
      }
      assert.ok(caught, `expected strict failure for:\n${code}`);
      return caught;
    };

    // Far from shop (dist = 3) -> exact "no-shop" code & message
    const noShopSell = await runFail(
      { version: "2.2", shops: [{ id: "S1", at: { x: 4, y: 1 }, prices: { bread: 2 } }], inventory: { bread: 1 }, wallet: 5 },
      'sell("bread")\nmove()'
    );
    assert.equal(noShopSell.partialState.ticks, 0);
    assert.equal(noShopSell.partialEvents.at(-1).failure, "no-shop");
    assert.equal(noShopSell.partialState.town.lastFailure.code, "no-shop");
    assert.match(Runtime.friendlyErrorMessage(noShopSell), /请走到商店或集市摊位旁再交易。/);

    const noShopBuy = await runFail(
      { version: "2.2", shops: [{ id: "S1", at: { x: 4, y: 1 }, prices: { seed: 2 }, stock: { seed: 2 } }], wallet: 5 },
      'buy("seed")'
    );
    assert.equal(noShopBuy.partialEvents.at(-1).failure, "no-shop");
    assert.match(Runtime.friendlyErrorMessage(noShopBuy), /请走到商店或集市摊位旁再交易。/);

    // Strict sell with empty inventory -> "no-inventory", wallet unchanged
    const noInvSell = await runFail(
      { version: "2.2", shops: [{ id: "S1", at: { x: 2, y: 1 }, prices: { bread: 3 } }], inventory: { bread: 0 }, wallet: 4 },
      'sell("bread")\nmove()'
    );
    assert.equal(noInvSell.partialState.ticks, 0);
    assert.equal(noInvSell.partialState.town.wallet, 4);
    assert.equal(noInvSell.partialEvents.at(-1).failure, "no-inventory");
    assert.equal(noInvSell.partialState.town.lastFailure.code, "no-inventory");
    assert.match(Runtime.friendlyErrorMessage(noInvSell), /背包里没有足够的面包/);

    // Strict sell with depleted demand/stock or missing price -> "no-demand"
    const noDemandStock = await runFail(
      { version: "2.2", shops: [{ id: "S1", at: { x: 2, y: 1 }, prices: { bread: 3 }, stock: { bread: 0 } }], inventory: { bread: 2 }, wallet: 4 },
      'sell("bread")'
    );
    assert.equal(noDemandStock.partialState.ticks, 0);
    assert.equal(noDemandStock.partialState.town.inventory.bread, 2);
    assert.equal(noDemandStock.partialEvents.at(-1).failure, "no-demand");
    assert.equal(noDemandStock.partialState.town.lastFailure.code, "no-demand");

    const noDemandPrice = await runFail(
      { version: "2.2", shops: [{ id: "S1", at: { x: 2, y: 1 }, prices: { bread: 2 } }], inventory: { wood: 2 }, wallet: 0 },
      'sell("wood")'
    );
    assert.equal(noDemandPrice.partialEvents.at(-1).failure, "no-demand");
    assert.equal(noDemandPrice.partialState.town.lastFailure.code, "no-demand");

    // Strict buy out-of-stock -> "out-of-stock"
    const outStockBuy = await runFail(
      { version: "2.2", shops: [{ id: "S1", at: { x: 2, y: 1 }, prices: { seed: 2 }, stock: { seed: 0 } }], inventory: { seed: 0 }, wallet: 10 },
      'buy("seed")'
    );
    assert.equal(outStockBuy.partialState.ticks, 0);
    assert.equal(outStockBuy.partialState.town.wallet, 10);
    assert.equal(outStockBuy.partialState.town.inventory.seed, 0);
    assert.equal(outStockBuy.partialEvents.at(-1).failure, "out-of-stock");
    assert.equal(outStockBuy.partialState.town.lastFailure.code, "out-of-stock");

    // Strict buy insufficient gems -> "no-gems"
    const noGemsBuy = await runFail(
      { version: "2.2", shops: [{ id: "S1", at: { x: 2, y: 1 }, prices: { seed: 5 }, stock: { seed: 2 } }], inventory: { seed: 0 }, wallet: 3 },
      'buy("seed")'
    );
    assert.equal(noGemsBuy.partialState.ticks, 0);
    assert.equal(noGemsBuy.partialState.town.wallet, 3);
    assert.equal(noGemsBuy.partialState.town.inventory.seed, 0);
    assert.equal(noGemsBuy.partialState.town.shops[0].stock.seed, 2);
    assert.equal(noGemsBuy.partialEvents.at(-1).failure, "no-gems");
    assert.equal(noGemsBuy.partialState.town.lastFailure.code, "no-gems");
    assert.match(Runtime.friendlyErrorMessage(noGemsBuy), /宝石不够/);

    // Strict buy unsupported item -> "unsupported-item"
    const unsupBuy = await runFail(
      { version: "2.2", shops: [{ id: "S1", at: { x: 2, y: 1 }, prices: { seed: 2 }, stock: { seed: 1 } }], wallet: 5 },
      'buy("bread")'
    );
    assert.equal(unsupBuy.partialEvents.at(-1).failure, "unsupported-item");
  }

  // 2d. Lesson 17 pattern: softFail: true with empty-demand stall (`if sell("bread"): sold += 1`)
  {
    const town = {
      version: "2.2",
      shops: [
        { id: "S1", at: { x: 1, y: 1 }, prices: { bread: 2 }, stock: { bread: 1 }, softFail: true },
        { id: "S2", at: { x: 3, y: 1 }, prices: { bread: 2 }, stock: { bread: 0 }, softFail: true },
        { id: "S3", at: { x: 5, y: 1 }, prices: { bread: 3 }, stock: { bread: 2 }, softFail: true }
      ],
      inventory: { wood: 0, seed: 0, wheat: 0, bread: 2, letter: 0 },
      wallet: 0
    };
    const rt = createMarketRuntime(town);
    const res = await rt.compile([
      "sold = 0",
      'if sell("bread"):',
      "    sold += 1",
      'if sell("bread"):',
      "    sold += 1",
      "move()",
      "move()",
      'if sell("bread"):',
      "    sold += 1",
      "move()",
      "move()",
      'if sell("bread"):',
      "    sold += 1",
      'if sell("bread"):',
      "    sold += 1"
    ].join("\n"));

    assert.equal(res.finalState.variables.sold, 2, "sold only increments on actual sales");
    assert.equal(res.finalState.town.wallet, 5, "wallet = 2 + 3 = 5");
    assert.equal(res.finalState.town.inventory.bread, 0);
    assert.equal(res.finalState.ticks, 9, "5 sells + 4 moves = 9 ticks");
    assert.deepEqual(plain(res.finalState.town.sales), [
      { shopId: "S1", item: "bread", price: 2, ok: true, tick: 1 },
      { shopId: "S1", item: "bread", price: 2, ok: false, reason: "no-demand", tick: 2 },
      { shopId: "S2", item: "bread", price: 2, ok: false, reason: "no-demand", tick: 5 },
      { shopId: "S3", item: "bread", price: 3, ok: true, tick: 8 },
      { shopId: "S3", item: "bread", price: 3, ok: false, reason: "no-inventory", tick: 9 }
    ]);

    const sellEvents = res.events.filter((e) => e.type === "town-sell");
    assert.deepEqual(
      plain(sellEvents.map((e) => [e.town.shopId, e.value, e.town.ok, e.town.reason || null])),
      [
        ["S1", true, true, null],
        ["S1", false, false, "no-demand"],
        ["S2", false, false, "no-demand"],
        ["S3", true, true, null],
        ["S3", false, false, "no-inventory"]
      ]
    );
  }

  // 2e. Lesson 18 ledger wallet math (buy + sell sharing one `gems` variable) & softFail buy
  {
    const town = {
      version: "2.2",
      shops: [
        {
          id: "S1",
          at: { x: 1, y: 1 },
          prices: { seed: 3, wheat: 5, wood: 1 },
          stock: { seed: 2, wheat: 2, wood: 0 },
          softFail: true
        }
      ],
      inventory: { wood: 0, seed: 0, wheat: 1, bread: 0, letter: 0 },
      wallet: 4
    };
    const rt = createMarketRuntime(town);
    const res = await rt.compile([
      "gems = 4",
      'if buy("wood"):',
      "    gems -= 1",
      'if buy("seed"):',
      "    gems -= 3",
      'if buy("seed"):',
      "    gems -= 3",
      'if sell("wheat"):',
      "    gems += 5",
      'if buy("seed"):',
      "    gems -= 3"
    ].join("\n"));

    assert.equal(res.finalState.town.wallet, 3, "4 - 3 + 5 - 3 = 3");
    assert.equal(res.finalState.variables.gems, res.finalState.town.wallet, "Lesson 18 ledger gems === world wallet");
    assert.equal(res.finalState.town.inventory.seed, 2);
    assert.equal(res.finalState.town.inventory.wheat, 0);
    assert.equal(res.finalState.town.shops[0].stock.seed, 0);
    assert.deepEqual(plain(res.finalState.town.purchases), [
      { shopId: "S1", item: "wood", price: 1, ok: false, reason: "out-of-stock", tick: 1 },
      { shopId: "S1", item: "seed", price: 3, ok: true, tick: 2 },
      { shopId: "S1", item: "seed", price: 3, ok: false, reason: "no-gems", tick: 3 },
      { shopId: "S1", item: "seed", price: 3, ok: true, tick: 5 }
    ]);
    assert.deepEqual(plain(res.finalState.town.sales), [
      { shopId: "S1", item: "wheat", price: 5, ok: true, tick: 4 }
    ]);
  }

  // 2f. Syntax argument validation & clean reset without mutating source mission.town
  {
    const sourceTown = {
      version: "2.2",
      shops: [{ id: "S1", at: { x: 2, y: 1 }, prices: { bread: 2 }, stock: { bread: 2 } }],
      inventory: { wood: 0, seed: 0, wheat: 0, bread: 1, letter: 0 },
      wallet: 3
    };
    const snapshot = plain(sourceTown);
    const rt = createMarketRuntime(sourceTown);

    await assert.rejects(() => rt.compile("sell()"), (err) => err.category === "syntax");
    await assert.rejects(() => rt.compile("buy()"), (err) => err.category === "syntax");
    await assert.rejects(() => rt.compile("sell(123)"), (err) => err.category === "syntax");
    await assert.rejects(() => rt.compile("buy(123)"), (err) => err.category === "syntax");
    await assert.rejects(() => rt.compile('buy("bread", "seed")'), (err) => err.category === "syntax");

    const r1 = await rt.compile('sell("bread")\nbuy("bread")');
    assert.equal(r1.finalState.town.wallet, 3);
    assert.equal(r1.finalState.town.shops[0].stock.bread, 0);
    assert.equal(r1.finalState.town.sales.length, 1);
    assert.equal(r1.finalState.town.purchases.length, 1);
    assert.deepEqual(plain(sourceTown), snapshot, "mission.town must not be mutated");

    // Second compile starts cleanly from reset state
    const r2 = await rt.compile('buy("bread")');
    assert.equal(r2.finalState.town.wallet, 1);
    assert.equal(r2.finalState.town.shops[0].stock.bread, 1);
    assert.equal(r2.finalState.town.purchases.length, 1);
    assert.deepEqual(plain(r2.finalState.town.sales), []);

    const reset = Rules.initialState(sourceTown);
    assert.equal(reset.shops[0].stock.bread, 2);
    assert.deepEqual(plain(reset.sales), []);
    assert.deepEqual(plain(reset.purchases), []);
  }
}

// ---------------------------------------------------------------------------
// 3. 3D shop-live prop tests: L06/L08 compat, prop.shop proportional goods + gem signboard + outOfStock,
//    WeakMap multi-THREE cache isolation, zero DOM, and world-scene.js integration
// ---------------------------------------------------------------------------
{
  const statsA = { materials: 0, geometries: 0 };
  const statsB = { materials: 0, geometries: 0 };
  const THREE_A = createMockThree(statsA);
  const THREE_B = createMockThree(statsB);

  const ctx = makeContext({ THREE: THREE_A });
  Object.defineProperty(ctx, "document", {
    get() {
      throw new Error("shop-live.js must not access document");
    }
  });

  await loadScripts(ctx, [
    "signal-runner-node/world-props/registry.js",
    "signal-runner-node/world-props/shop-live.js"
  ]);

  const Props = ctx.CodeQuestWorldProps;
  const ambientCallbacks = [];
  const makePropCtx = (THREE) => ({
    THREE,
    part(group, geo, material, scale, position, rotation = [0, 0, 0], shadow = true) {
      const mesh = new THREE.Mesh(geo, material);
      mesh.scale.set(...scale);
      mesh.position.set(...position);
      mesh.rotation.set(...rotation);
      mesh.castShadow = shadow;
      mesh.receiveShadow = true;
      group.add(mesh);
      return mesh;
    },
    addAmbient(object, update) {
      const base = { x: object.position.x, y: object.position.y, z: object.position.z, ry: object.rotation.y };
      ambientCallbacks.push({ object, update: (t) => update(object, base, t) });
    }
  });

  const propCtxA = makePropCtx(THREE_A);
  const propCtxB = makePropCtx(THREE_B);

  // Warm cache on THREE_A with legacy unstocked build (must allocate ALL assets once)
  const legacyEmpty = Props.build("shop-live", propCtxA, {}, { liveState: { uploaded: false } });
  const matsAfterWarmA = statsA.materials;
  const geosAfterWarmA = statsA.geometries;
  assert.ok(matsAfterWarmA > 0 && geosAfterWarmA > 0);
  assert.deepEqual(plain(legacyEmpty.userData), { kind: "shop-live", stocked: false });
  assert.equal(ambientCallbacks.length, 0, "unstocked legacy shop registers no ambient glow");
  checkBounds(legacyEmpty, "legacyEmpty");

  // Legacy L06/L08 stocked via liveState.uploaded, simState.uploaded, prop.stocked
  const legacyStocked = Props.build("shop-live", propCtxA, {}, { liveState: { uploaded: true } });
  assert.deepEqual(plain(legacyStocked.userData), { kind: "shop-live", stocked: true });
  assert.ok(countMeshes(legacyStocked) > countMeshes(legacyEmpty));
  assert.ok(ambientCallbacks.length >= 1, "stocked legacy shop registers lantern ambient");
  const aura0 = ambientCallbacks[0].object.scale.x;
  ambientCallbacks[0].update(0.5);
  assert.notEqual(ambientCallbacks[0].object.scale.x, aura0, "lantern ambient breathes smoothly");
  checkBounds(legacyStocked, "legacyStocked");

  assert.equal(Props.build("shop-live", propCtxA, {}, { simState: { uploaded: true } }).userData.stocked, true);
  assert.equal(Props.build("shop-live", propCtxA, { stocked: false }, { liveState: { uploaded: true } }).userData.stocked, false);

  // prop.shop outOfStock -> dimmed empty crate, dimmed signboard, no glowing gem, no ambient
  ambientCallbacks.length = 0;
  const shopEmpty = Props.build(
    "shop-live",
    propCtxA,
    { kind: "shop-live", shop: { id: "S0", at: { x: 1, y: 1 }, prices: { bread: 2 }, stock: { bread: 0 } } },
    { liveState: { uploaded: true } }
  );
  assert.equal(shopEmpty.userData.kind, "shop-live");
  assert.equal(shopEmpty.userData.stocked, false);
  assert.equal(shopEmpty.userData.outOfStock, true);
  assert.equal(shopEmpty.userData.shopId, "S0");
  assert.equal(shopEmpty.userData.stockTotal, 0);
  assert.equal(shopEmpty.userData.goodsCount, 0);
  assert.equal(ambientCallbacks.length, 0, "outOfStock shop has no glowing ambient");
  assert.ok(findRole(shopEmpty, "shop-empty-crate"), "outOfStock shop renders dimmed empty crate");
  assert.equal(findRole(shopEmpty, "shop-goods"), null);
  assert.equal(findRole(shopEmpty, "shop-sign-gem"), null);
  checkBounds(shopEmpty, "shopEmpty");

  // prop.shop proportional goods (1 -> 2 -> 3 -> 5) + glowing gem signboard
  const countsByStock = [];
  for (const qty of [1, 2, 3, 5]) {
    ambientCallbacks.length = 0;
    const node = Props.build(
      "shop-live",
      propCtxA,
      { kind: "shop-live", shop: { id: `S${qty}`, at: { x: 2, y: 1 }, prices: { bread: 3 }, stock: { bread: qty } } },
      {}
    );
    assert.equal(node.userData.stocked, true);
    assert.equal(node.userData.outOfStock, false);
    assert.equal(node.userData.stockTotal, qty);
    assert.equal(node.userData.goodsCount, qty);
    assert.deepEqual(plain(node.userData.prices), { bread: 3 });
    assert.ok(findRole(node, "shop-goods"), `stock=${qty} renders storefront goods`);
    assert.ok(findRole(node, "shop-sign-gem"), `stock=${qty} renders glowing gem signboard`);
    assert.equal(findRole(node, "shop-empty-crate"), null);
    assert.ok(ambientCallbacks.length >= 2, "active prop.shop registers lantern + gem signboard ambient");
    checkBounds(node, `shopStock${qty}`);
    countsByStock.push(countMeshes(node));
  }
  assert.ok(countMeshes(shopEmpty) < countsByStock[0], "stock=1 has more meshes than outOfStock");
  for (let i = 1; i < countsByStock.length; i += 1) {
    assert.ok(countsByStock[i] > countsByStock[i - 1], `mesh count must grow with stock: ${countsByStock.join(" < ")}`);
  }

  // Zero material/geometry leaks on THREE_A after warm
  assert.equal(statsA.materials, matsAfterWarmA, "THREE_A must allocate zero new materials after warm");
  assert.equal(statsA.geometries, geosAfterWarmA, "THREE_A must allocate zero new geometries after warm");

  // WeakMap isolation: build on THREE_B creates its own assets, then switching back to THREE_A leaks 0!
  const shopB = Props.build(
    "shop-live",
    propCtxB,
    { kind: "shop-live", shop: { id: "SB", prices: { seed: 2 }, stock: { seed: 2 } } },
    {}
  );
  assert.ok(shopB);
  assert.ok(statsB.materials > 0 && statsB.geometries > 0);
  const matsB = statsB.materials;
  const geosB = statsB.geometries;

  Props.build("shop-live", propCtxA, { kind: "shop-live", shop: { id: "SA2", prices: { bread: 2 }, stock: { bread: 4 } } }, {});
  assert.equal(statsA.materials, matsAfterWarmA, "WeakMap preserves THREE_A cache across THREE_B builds");
  assert.equal(statsA.geometries, geosAfterWarmA, "WeakMap preserves THREE_A geometries across THREE_B builds");
  Props.build("shop-live", propCtxB, { stocked: false }, {});
  assert.equal(statsB.materials, matsB, "THREE_B cache stabilizes immediately");
  assert.equal(statsB.geometries, geosB, "THREE_B geometries stabilize immediately");
}

// ---------------------------------------------------------------------------
// 4. Full world-scene.js rendering check with town.shops (< 1500 meshes)
// ---------------------------------------------------------------------------
{
  let capturedScene = null;
  const THREE = createMockThree();
  const OrigScene = THREE.Scene;
  THREE.Scene = class extends OrigScene {
    constructor() { super(); capturedScene = this; }
  };
  const fakePaint = {
    createLinearGradient: () => ({ addColorStop() {} }),
    fillRect() {}, beginPath() {}, ellipse() {}, fill() {}, stroke() {}, moveTo() {}, lineTo() {},
    arc() {}, strokeRect() {}, roundRect() {}, measureText: () => ({ width: 50 }), strokeText() {}, fillText() {}
  };
  const sceneCtx = makeContext({
    THREE,
    location: { search: "?debug3d=1" },
    document: {
      hidden: false,
      createElement: () => ({ width: 128, height: 128, getContext: () => fakePaint })
    },
    matchMedia: () => ({ matches: true }),
    requestAnimationFrame: () => 0
  });
  await loadScripts(sceneCtx, [
    "signal-runner-node/town-rules.js",
    "signal-runner-node/world-props/registry.js",
    "signal-runner-node/world-props/town.js",
    "signal-runner-node/world-props/shop-live.js",
    "signal-runner-node/world-scene.js"
  ]);

  const canvas = {
    clientWidth: 960,
    clientHeight: 640,
    isConnected: true,
    getBoundingClientRect: () => ({ width: 960, height: 640 })
  };
  const worldScene = sceneCtx.CodeQuestWorldScene.create(canvas, {});
  const grid = {
    width: 5,
    height: 3,
    start: { x: 0, y: 1 },
    relay: null,
    voids: new Set(),
    waters: new Set(),
    walls: new Set(),
    hazards: new Set(),
    materials: new Map(),
    [`bea${"cons"}`]: new Map()
  };
  const mission = {
    id: "market-scene-test",
    lessonNo: 17,
    town: {
      version: "2.2",
      diorama: true,
      shops: [
        { id: "S1", at: { x: 2, y: 0 }, prices: { bread: 2 }, stock: { bread: 3 } },
        { id: "S2", at: { x: 4, y: 0 }, prices: { bread: 2 }, stock: { bread: 0 } }
      ]
    }
  };
  worldScene.render({ x: 0, y: 1, dir: "E", shield: 0, path: [], collected: new Set(), grid }, mission, {});
  assert.ok(capturedScene);
  assert.equal(sceneCtx.__cqp3d.props["shop-live"], 2);
  assert.ok(sceneCtx.__cqp3d.meshes > 0 && sceneCtx.__cqp3d.meshes < 1500);

  const renderedShops = capturedScene.children[0].children.filter((n) => n.userData?.kind === "shop-live");
  assert.equal(renderedShops.length, 2);
  assert.equal(renderedShops[0].userData.stocked, true);
  assert.equal(renderedShops[0].userData.goodsCount, 3);
  assert.equal(renderedShops[1].userData.stocked, false);
  assert.equal(renderedShops[1].userData.outOfStock, true);
}

console.log("action-market: all sell/buy runtime, shop-live prop, and world-scene checks passed.");

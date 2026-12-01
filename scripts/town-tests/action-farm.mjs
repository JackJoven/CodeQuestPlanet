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
    performance,
    setImmediate,
    setInterval,
    setTimeout,
    TextDecoder,
    TextEncoder,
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

// ---------------------------------------------------------------------------
// 1. Runtime & actions tests: plant(), is_ripe(), harvest(), reset
// ---------------------------------------------------------------------------
{
  const ctx = makeContext();
  await loadScripts(ctx, [
    "signal-runner-node/vendor/skulpt-1.2.0.min.js",
    "signal-runner-node/world-rules.js",
    "signal-runner-node/town-rules.js",
    "signal-runner-node/town-actions/registry.js",
    "signal-runner-node/town-actions/farm.js",
    "signal-runner-node/python-runtime-core.js"
  ]);

  const Actions = ctx.CodeQuestTownActions;
  const Rules = ctx.CodeQuestTownRules;
  const Runtime = ctx.CodeQuestPythonRuntime;

  assert.deepEqual(plain(Actions.list()).sort(), ["harvest", "is_ripe", "plant"]);
  assert.equal(Actions.get("plant").sensing, false);
  assert.equal(Actions.get("is_ripe").sensing, true);
  assert.equal(Actions.get("harvest").sensing, false);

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
  const allowedFunctions = new Set(["move", "turn_left", "turn_right", "range", "plant", "is_ripe", "harvest"]);

  function createFarmRuntime(town) {
    return Runtime.create({
      Sk: ctx.Sk,
      initialEnergy: 40,
      apiCallLimit: 100,
      allowedFunctions,
      languageFeatures: ["if-else", "for-loops"],
      town,
      world: baseWorld
    });
  }

  // 1a. plant(): empty -> seeded, repeat on seeded/growing/ripe/harvested/wasted continues with repeat: true
  {
    const town = {
      version: "2.2",
      plots: [
        { id: "F1", at: { x: 2, y: 1 }, state: "empty", ripe: false },
        { id: "F2", at: { x: 3, y: 1 }, state: "growing", ripe: false },
        { id: "F3", at: { x: 4, y: 1 }, state: "ripe", ripe: true },
        { id: "F4", at: { x: 5, y: 1 }, state: "harvested", ripe: false },
        { id: "F5", at: { x: 6, y: 1 }, state: "wasted", ripe: false }
      ],
      inventory: { wood: 0, seed: 0, wheat: 0, bread: 0, letter: 0 }
    };
    const rt = createFarmRuntime(town);
    const res = await rt.compile([
      "move()",
      "plant()",
      "plant()",
      "move()",
      "plant()",
      "move()",
      "plant()",
      "move()",
      "plant()",
      "move()",
      "plant()"
    ].join("\n"));

    assert.equal(res.finalState.ticks, 11, "5 moves + 6 plant calls = 11 ticks");
    assert.deepEqual(
      plain(res.finalState.town.plots.map((p) => p.state)),
      ["seeded", "growing", "ripe", "harvested", "wasted"]
    );

    const plantEvents = res.events.filter((e) => e.type === "town-plant");
    assert.equal(plantEvents.length, 6);
    assert.equal(plantEvents[0].repeat, false);
    assert.deepEqual(plain(plantEvents[0].town), {
      plotId: "F1",
      at: { x: 2, y: 1 },
      before: "empty",
      after: "seeded"
    });

    const expectedRepeats = ["seeded", "growing", "ripe", "harvested", "wasted"];
    expectedRepeats.forEach((st, idx) => {
      const ev = plantEvents[idx + 1];
      assert.equal(ev.repeat, true);
      assert.equal(ev.failure, undefined);
      assert.deepEqual(plain(ev.town), {
        plotId: `F${idx + 1 === 1 ? 1 : idx + 1}`,
        at: { x: idx === 0 ? 2 : idx + 2, y: 1 },
        before: st,
        after: st,
        repeat: true
      });
    });

    // Reject extra arguments at syntax validation
    await assert.rejects(() => rt.compile("plant(1)"), (err) => err.category === "syntax");
  }

  // 1b. plant() off-plot fails with "这里不是田。", stops immediately, and does not advance ticks
  {
    const town = {
      version: "2.2",
      plots: [{ id: "F1", at: { x: 2, y: 1 }, state: "empty", ripe: false }]
    };
    const rt = createFarmRuntime(town);
    let caught = null;
    try {
      await rt.compile("plant()\nmove()");
    } catch (error) {
      caught = error;
    }
    assert.ok(caught, "plant() off-plot must throw");
    assert.equal(caught.partialState.ticks, 0, "failed plant() must not advance ticks");
    assert.equal(caught.partialState.x, 1, "subsequent move() must not execute");
    const lastEvt = caught.partialEvents.at(-1);
    assert.equal(lastEvt.type, "town-plant");
    assert.equal(lastEvt.failure, "no-plot");
    assert.equal(lastEvt.tick, 0);
    assert.match(lastEvt.message, /这里不是田/);
  }

  // 1c. is_ripe(): True on ripe active plots, False on unripe / empty / harvested / wasted / off-plot, never advances ticks
  {
    const town = {
      version: "2.2",
      plots: [
        { id: "F1", at: { x: 2, y: 1 }, state: "ripe", ripe: true },
        { id: "F2", at: { x: 3, y: 1 }, state: "growing", ripe: false },
        { id: "F3", at: { x: 4, y: 1 }, state: "empty", ripe: true },
        { id: "F4", at: { x: 5, y: 1 }, state: "harvested", ripe: true },
        { id: "F5", at: { x: 6, y: 1 }, state: "wasted", ripe: true }
      ]
    };
    const rt = createFarmRuntime(town);
    const res = await rt.compile([
      "a = is_ripe()",
      "move()",
      "b = is_ripe()",
      "move()",
      "c = is_ripe()",
      "move()",
      "d = is_ripe()",
      "move()",
      "e = is_ripe()",
      "move()",
      "f = is_ripe()"
    ].join("\n"));

    assert.equal(res.finalState.ticks, 5, "only the 5 moves advance ticks; 6 is_ripe() calls cost 0 ticks");
    assert.equal(res.finalState.variables.a, false, "off-plot is False");
    assert.equal(res.finalState.variables.b, true, "ripe plot is True");
    assert.equal(res.finalState.variables.c, false, "growing unripe plot is False");
    assert.equal(res.finalState.variables.d, false, "empty plot is False even if ripe flag were set");
    assert.equal(res.finalState.variables.e, false, "harvested plot is False");
    assert.equal(res.finalState.variables.f, false, "wasted plot is False");

    const senseEvents = res.events.filter((e) => e.type === "town-is_ripe");
    assert.equal(senseEvents.length, 6);
    assert.deepEqual(
      plain(senseEvents.map((e) => [e.sensing, e.tick, e.value])),
      [
        [true, 0, false],
        [true, 1, true],
        [true, 2, false],
        [true, 3, false],
        [true, 4, false],
        [true, 5, false]
      ]
    );
  }

  // 1d. harvest(): ripe -> harvested + wheat +1; conditional if is_ripe(): harvest()
  {
    const town = {
      version: "2.2",
      plots: [
        { id: "F1", at: { x: 2, y: 1 }, state: "ripe", ripe: true },
        { id: "F2", at: { x: 3, y: 1 }, state: "growing", ripe: false },
        { id: "F3", at: { x: 4, y: 1 }, state: "growing", ripe: true }
      ],
      inventory: { wood: 0, seed: 0, wheat: 0, bread: 0, letter: 0 }
    };
    const rt = createFarmRuntime(town);
    const res = await rt.compile([
      "for _ in range(3):",
      "    move()",
      "    if is_ripe():",
      "        harvest()"
    ].join("\n"));

    assert.equal(res.finalState.ticks, 5, "3 moves + 2 harvests (is_ripe costs 0)");
    assert.equal(res.finalState.town.inventory.wheat, 2);
    assert.deepEqual(
      plain(res.finalState.town.plots.map((p) => [p.id, p.state, p.ripe])),
      [
        ["F1", "harvested", false],
        ["F2", "growing", false],
        ["F3", "harvested", false]
      ]
    );

    const harvestEvents = res.events.filter((e) => e.type === "town-harvest");
    assert.equal(harvestEvents.length, 2);
    assert.equal(harvestEvents[0].failure, undefined);
    assert.equal(harvestEvents[0].town.plotId, "F1");
    assert.equal(harvestEvents[0].town.after, "harvested");
    assert.equal(harvestEvents[0].town.inventory.wheat, 1);
    assert.equal(harvestEvents[1].town.plotId, "F3");
    assert.equal(harvestEvents[1].town.inventory.wheat, 2);
  }

  // 1e. harvest() off-plot fails with "这里不是田。" and stops execution without advancing ticks
  {
    const town = {
      version: "2.2",
      plots: [{ id: "F1", at: { x: 2, y: 1 }, state: "ripe", ripe: true }]
    };
    const rt = createFarmRuntime(town);
    let caught = null;
    try {
      await rt.compile("harvest()\nmove()");
    } catch (error) {
      caught = error;
    }
    assert.ok(caught, "harvest() off-plot must throw");
    assert.equal(caught.partialState.ticks, 0);
    assert.equal(caught.partialState.x, 1);
    const lastEvt = caught.partialEvents.at(-1);
    assert.equal(lastEvt.type, "town-harvest");
    assert.equal(lastEvt.failure, "no-plot");
    assert.match(lastEvt.message, /这里不是田/);
  }

  // 1f. harvest() on unripe/empty/harvested plot turns it into wasted with failure: "unripe" AND continues execution!
  {
    const town = {
      version: "2.2",
      plots: [
        { id: "F1", at: { x: 2, y: 1 }, state: "growing", ripe: false },
        { id: "F2", at: { x: 3, y: 1 }, state: "empty", ripe: false },
        { id: "F3", at: { x: 4, y: 1 }, state: "ripe", ripe: true }
      ],
      inventory: { wood: 0, seed: 0, wheat: 0, bread: 0, letter: 0 }
    };
    const rt = createFarmRuntime(town);
    const res = await rt.compile([
      "move()",
      "harvest()",
      "move()",
      "plant()",
      "move()",
      "harvest()"
    ].join("\n"));

    assert.equal(res.finalState.ticks, 6, "unripe harvest must advance tick and continue to move/plant/move/harvest");
    assert.equal(res.finalState.x, 4, "Nova moved past wasted plot F1");
    assert.equal(res.finalState.town.plots[0].state, "wasted");
    assert.equal(res.finalState.town.plots[0].ripe, false);
    assert.equal(res.finalState.town.plots[1].state, "seeded", "subsequent plant() on F2 still executed");
    assert.equal(res.finalState.town.plots[2].state, "harvested", "subsequent harvest() on F3 still executed");
    assert.equal(res.finalState.town.inventory.wheat, 1, "only F3 added wheat");

    const harvestEvents = res.events.filter((e) => e.type === "town-harvest");
    assert.equal(harvestEvents.length, 2);
    assert.equal(harvestEvents[0].failure, "unripe");
    assert.equal(harvestEvents[0].tick, 2);
    assert.match(harvestEvents[0].message, /麦子还没熟就收割/);
    assert.deepEqual(plain(harvestEvents[0].town), {
      plotId: "F1",
      at: { x: 2, y: 1 },
      before: "growing",
      after: "wasted",
      inventory: { wood: 0, seed: 0, wheat: 0, bread: 0, letter: 0 }
    });
    assert.equal(harvestEvents[1].failure, undefined);
    assert.equal(harvestEvents[1].town.after, "harvested");
  }

  // 1g. Reset via initialState / repeated compile cleanly restores plots & inventory without mutating source mission.town
  {
    const originalTown = {
      version: "2.2",
      plots: [
        { id: "F1", at: { x: 2, y: 1 }, state: "empty", ripe: false },
        { id: "F2", at: { x: 3, y: 1 }, state: "ripe", ripe: true }
      ],
      inventory: { wood: 0, seed: 0, wheat: 0, bread: 0, letter: 0 }
    };
    const snapshotBefore = plain(originalTown);
    const rt = createFarmRuntime(originalTown);

    const run1 = await rt.compile("move()\nplant()\nmove()\nharvest()");
    assert.equal(run1.finalState.town.plots[0].state, "seeded");
    assert.equal(run1.finalState.town.plots[1].state, "harvested");
    assert.equal(run1.finalState.town.inventory.wheat, 1);

    // Original mission.town remains untouched
    assert.deepEqual(plain(originalTown), snapshotBefore);

    // Fresh initialState & fresh compile run cleanly reset back to initial plots & wheat=0
    const resetState = Rules.initialState(originalTown);
    assert.deepEqual(plain(resetState.plots), snapshotBefore.plots);
    assert.equal(resetState.inventory.wheat, 0);

    const run2 = await rt.compile("move()\nready = is_ripe()");
    assert.equal(run2.finalState.town.plots[0].state, "empty");
    assert.equal(run2.finalState.town.plots[1].state, "ripe");
    assert.equal(run2.finalState.town.plots[1].ripe, true);
    assert.equal(run2.finalState.town.inventory.wheat, 0);
    assert.equal(run2.finalState.variables.ready, false);
  }
}

// ---------------------------------------------------------------------------
// 2. 3D crop-plot prop tests: 6 distinct visual structures & cache reuse
// ---------------------------------------------------------------------------
{
  let materialCreates = 0;
  let geometryCreates = 0;

  function Vec3(x = 0, y = 0, z = 0) {
    return {
      x, y, z,
      set(nx, ny, nz) { this.x = nx; this.y = ny; this.z = nz; return this; },
      setScalar(s) { this.x = s; this.y = s; this.z = s; return this; }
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
    traverse(fn) {
      fn(this);
      this.children.forEach((c) => c.traverse?.(fn));
    }
  }
  class MockMaterial {
    constructor(params = {}) {
      materialCreates += 1;
      this.params = params;
      this.color = params.color;
    }
  }
  class MockGeo {
    constructor(kind, params) {
      geometryCreates += 1;
      this.kind = kind;
      this.params = params;
    }
  }
  const THREE = {
    Group: class extends MockNode {},
    Mesh: class extends MockNode {
      constructor(geo, mat) {
        super();
        this.isMesh = true;
        this.geometry = geo;
        this.material = mat;
      }
    },
    MeshStandardMaterial: MockMaterial,
    MeshPhysicalMaterial: MockMaterial,
    BoxGeometry: class extends MockGeo {
      constructor(w, h, d) { super("Box", { w, h, d }); }
    },
    CylinderGeometry: class extends MockGeo {
      constructor(rt, rb, h, segs) { super("Cylinder", { rt, rb, h, segs }); }
    },
    SphereGeometry: class extends MockGeo {
      constructor(r, ws, hs) { super("Sphere", { r, ws, hs }); }
    },
    ConeGeometry: class extends MockGeo {
      constructor(r, h, segs) { super("Cone", { r, h, segs }); }
    }
  };

  const ctx = makeContext({ THREE });
  await loadScripts(ctx, [
    "signal-runner-node/world-props/registry.js",
    "signal-runner-node/world-props/crop-plot.js"
  ]);

  assert.deepEqual(plain(ctx.CodeQuestWorldProps.kinds()), ["crop-plot"]);

  const propCtx = {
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
    }
  };

  function collectStats(rootNode) {
    const meshes = [];
    let nestedGroups = 0;
    const visit = (node, offsetY = 0) => {
      const localY = offsetY + (node === rootNode ? 0 : node.position.y);
      if (node !== rootNode && !node.isMesh) nestedGroups += 1;
      if (node.isMesh) {
        const g = node.geometry.params || {};
        const rotatedHoriz = Math.abs(node.rotation.z) > 1;
        let rawHalfH = 0;
        if (node.geometry.kind === "Sphere") {
          const sy = g.r * node.scale.y;
          const sx = g.r * node.scale.x;
          const sz = g.r * node.scale.z;
          const rx = Math.abs(node.rotation.x || 0);
          const rz = Math.abs(node.rotation.z || 0);
          rawHalfH = Math.abs(sy * Math.cos(rx) * Math.cos(rz))
            + Math.abs(sz * Math.sin(rx))
            + Math.abs(sx * Math.sin(rz));
        } else if (node.geometry.kind === "Cylinder") {
          rawHalfH = rotatedHoriz ? g.rt * node.scale.x : (g.h / 2) * node.scale.y;
        } else if (node.geometry.kind === "Cone") {
          rawHalfH = rotatedHoriz ? g.r * node.scale.x : (g.h / 2) * node.scale.y;
        } else if (node.geometry.kind === "Box") {
          rawHalfH = (g.h / 2) * node.scale.y + (g.d / 2) * Math.abs(Math.sin(node.rotation.x || 0));
        }
        meshes.push({
          geo: node.geometry,
          mat: node.material,
          geoKind: node.geometry.kind,
          color: node.material.color,
          topY: localY + rawHalfH
        });
      }
      node.children.forEach((c) => visit(c, localY));
    };
    visit(rootNode, 0);
    return {
      meshCount: meshes.length,
      nestedGroups,
      maxTopY: Math.max(...meshes.map((m) => m.topY)),
      geoKinds: [...new Set(meshes.map((m) => m.geoKind))].sort(),
      colors: [...new Set(meshes.map((m) => m.color))].sort(),
      geos: new Set(meshes.map((m) => m.geo)),
      mats: new Set(meshes.map((m) => m.mat))
    };
  }

  const samples = [
    { name: "empty", plot: { id: "P1", state: "empty", ripe: false } },
    { name: "seeded", plot: { id: "P2", state: "seeded", ripe: false } },
    { name: "unripe", plot: { id: "P3", state: "growing", ripe: false } },
    { name: "ripe", plot: { id: "P4", state: "ripe", ripe: true } },
    { name: "harvested", plot: { id: "P5", state: "harvested", ripe: false } },
    { name: "wasted", plot: { id: "P6", state: "wasted", ripe: false } }
  ];

  const built = samples.map((s) => {
    const obj = ctx.CodeQuestWorldProps.build("crop-plot", propCtx, { kind: "crop-plot", plot: s.plot }, {});
    assert.ok(obj, `crop-plot must return group for ${s.name}`);
    assert.equal(obj.userData.plotState, s.name);
    return { name: s.name, obj, stats: collectStats(obj) };
  });

  const matCountAfterFirstBatch = materialCreates;
  const geoCountAfterFirstBatch = geometryCreates;
  assert.ok(matCountAfterFirstBatch > 0 && geoCountAfterFirstBatch > 0, "assets created lazily on first build");

  // Re-build all 6 states repeatedly: zero new materials or geometries may be allocated
  for (let round = 0; round < 5; round += 1) {
    for (const s of samples) {
      const obj = ctx.CodeQuestWorldProps.build("crop-plot", propCtx, { kind: "crop-plot", plot: s.plot }, {});
      const stats = collectStats(obj);
      for (const g of stats.geos) assert.ok(built.some((b) => b.stats.geos.has(g)));
      for (const m of stats.mats) assert.ok(built.some((b) => b.stats.mats.has(m)));
    }
  }
  assert.equal(materialCreates, matCountAfterFirstBatch, "must cache materials across builds");
  assert.equal(geometryCreates, geoCountAfterFirstBatch, "must cache geometries across builds");

  // Verify 6 states are structurally and height-wise distinct
  const byName = Object.fromEntries(built.map((b) => [b.name, b.stats]));
  const signatures = built.map((b) => `${b.stats.meshCount}:${b.stats.nestedGroups}:${b.stats.geoKinds.join(",")}:${b.stats.colors.join(",")}`);
  assert.equal(new Set(signatures).size, 6, "all 6 states must have distinct mesh/material/geometry signatures");

  assert.ok(byName.empty.meshCount < byName.seeded.meshCount, "seeded adds sprout buds over empty soil");
  assert.ok(byName.ripe.maxTopY > byName.unripe.maxTopY * 1.8, "ripe wheat must be visibly much taller than unripe seedlings");
  assert.ok(byName.unripe.maxTopY > byName.seeded.maxTopY * 1.5, "unripe seedlings must be clearly taller than seeded buds");
  assert.ok(byName.harvested.nestedGroups >= 1, "harvested must include the horizontal bound wheat bundle group");
  assert.ok(byName.wasted.maxTopY < byName.unripe.maxTopY * 0.7, "wasted grass must collapse flat below unripe wheat");

  // Extra edge mappings: state "unripe" -> unripe, state "growing" + ripe:true -> ripe, state "empty" + ripe:true -> empty
  assert.equal(
    ctx.CodeQuestWorldProps.build("crop-plot", propCtx, { plot: { state: "unripe", ripe: false } }, {}).userData.plotState,
    "unripe"
  );
  assert.equal(
    ctx.CodeQuestWorldProps.build("crop-plot", propCtx, { plot: { state: "growing", ripe: true } }, {}).userData.plotState,
    "ripe"
  );
  assert.equal(
    ctx.CodeQuestWorldProps.build("crop-plot", propCtx, { plot: { state: "empty", ripe: true } }, {}).userData.plotState,
    "empty"
  );
}

console.log("action-farm: all farm action and crop-plot prop tests passed.");

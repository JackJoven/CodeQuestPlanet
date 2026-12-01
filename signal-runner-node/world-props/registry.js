// Registry for toy-town 3D world props (工单 02).
(function (root) {
  "use strict";

  const builders = new Map();
  const warnedKinds = new Set();

  /**
   * Register a builder function for a unique world prop kind.
   */
  function register(kind, builder) {
    if (typeof kind !== "string" || !kind.trim()) {
      throw new Error("World prop kind must be a non-empty string.");
    }
    if (typeof builder !== "function") {
      throw new Error(`World prop "${kind}" requires a builder function.`);
    }
    if (builders.has(kind)) {
      throw new Error(`World prop kind "${kind}" is already registered.`);
    }
    builders.set(kind, builder);
  }

  /**
   * Build a THREE.Object3D (or null) for the given kind using the scene context.
   */
  function build(kind, ctx, prop, runtime) {
    const builder = builders.get(kind);
    if (!builder) {
      if (!warnedKinds.has(kind)) {
        warnedKinds.add(kind);
        console.warn(`[CodeQuestWorldProps] Unknown world prop kind: ${String(kind)}`);
      }
      return null;
    }
    return builder(ctx, prop, runtime) ?? null;
  }

  /**
   * List all currently registered prop kind names.
   */
  function kinds() {
    return Array.from(builders.keys());
  }

  root.CodeQuestWorldProps = { register, build, kinds };
})(typeof globalThis !== "undefined" ? globalThis : window);

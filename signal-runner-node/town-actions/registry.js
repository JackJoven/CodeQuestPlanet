(function (root) {
  "use strict";

  const actions = new Map();
  const VALID_TYPES = new Set(["string", "int", "number"]);

  function validateSingleValue(actionName, def, index, value) {
    const label = def?.name || `第 ${index + 1} 个参数`;
    if (def.type === "string") {
      if (typeof value !== "string") {
        throw new Error(`${actionName}() 的参数 ${label} 必须是字符串。`);
      }
    } else if (def.type === "int") {
      if (typeof value !== "number" || !Number.isInteger(value)) {
        throw new Error(`${actionName}() 的参数 ${label} 必须是整数。`);
      }
    } else if (def.type === "number") {
      if (typeof value !== "number" || !Number.isFinite(value)) {
        throw new Error(`${actionName}() 的参数 ${label} 必须是数字。`);
      }
    }
    if (Array.isArray(def.choices) && !def.choices.includes(value)) {
      throw new Error(`${actionName}() 的参数 ${label} 只能是 ${def.choices.join(" / ")}，收到 ${JSON.stringify(value)}。`);
    }
    if (def.type === "int" || def.type === "number") {
      if (def.min !== undefined && value < def.min) {
        throw new Error(`${actionName}() 的参数 ${label} 不能小于 ${def.min}，收到 ${value}。`);
      }
      if (def.max !== undefined && value > def.max) {
        throw new Error(`${actionName}() 的参数 ${label} 不能大于 ${def.max}，收到 ${value}。`);
      }
    }
  }

  function register(name, spec) {
    if (typeof name !== "string" || !/^[A-Za-z_]\w*$/.test(name)) {
      throw new Error(`小镇动作名 "${String(name)}" 无效。`);
    }
    if (actions.has(name)) {
      throw new Error(`小镇动作 "${name}" 已注册，禁止重复注册。`);
    }
    if (!spec || typeof spec !== "object" || typeof spec.run !== "function") {
      throw new Error(`小镇动作 "${name}" 必须提供包含 run() 函数的配置对象。`);
    }
    if (spec.args !== undefined && !Array.isArray(spec.args)) {
      throw new Error(`小镇动作 "${name}" 的 args 必须是数组。`);
    }
    const normalizedArgs = (spec.args || []).map((arg, index) => {
      if (!arg || typeof arg !== "object") {
        throw new Error(`小镇动作 "${name}" 第 ${index + 1} 个参数定义必须是对象。`);
      }
      if (arg.type !== undefined && !VALID_TYPES.has(arg.type)) {
        throw new Error(`小镇动作 "${name}" 参数类型 "${arg.type}" 无效。`);
      }
      return Object.freeze({
        ...arg,
        choices: Array.isArray(arg.choices) ? Object.freeze(arg.choices.slice()) : undefined
      });
    });

    actions.set(
      name,
      Object.freeze({
        name,
        args: Object.freeze(normalizedArgs),
        sensing: Boolean(spec.sensing),
        run: spec.run
      })
    );
  }

  const get = (name) => actions.get(name);
  const has = (name) => actions.has(name);
  const list = () => Array.from(actions.keys());

  function validateArgs(name, rawArgs = [], options = {}) {
    const spec = actions.get(name);
    if (!spec) {
      throw new Error(`未知的小镇动作：${String(name)}。`);
    }
    const specs = spec.args || [];
    const args = Array.isArray(rawArgs) ? rawArgs : [];
    const dynamicIndices = options?.dynamicIndices instanceof Set ? options.dynamicIndices : null;
    if (args.length > specs.length) {
      throw new Error(`${name}() 最多接收 ${specs.length} 个参数，但传入了 ${args.length} 个。`);
    }
    for (let i = 0; i < specs.length; i += 1) {
      const def = specs[i];
      if (dynamicIndices && dynamicIndices.has(i)) continue;
      const hasValue = i < args.length && args[i] !== undefined && args[i] !== null;
      if (!hasValue) {
        if (!def.optional) {
          throw new Error(`${name}() 缺少必填参数 ${def.name || `第 ${i + 1} 个参数`}。`);
        }
        continue;
      }
      validateSingleValue(name, def, i, args[i]);
    }
    return args.slice();
  }

  root.CodeQuestTownActions = {
    register,
    get,
    has,
    list,
    validateArgs
  };
})(typeof globalThis !== "undefined" ? globalThis : window);

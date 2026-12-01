(function (root) {
  "use strict";
  const lessons = new Map();
  const variants = new Map();
  const superseded = new Set();
  const required = ["mission", "draft", "source", "compile", "assess", "record", "reconcile", "render", "edit", "feedback", "reference"];
  function validateAdapter(number, adapter) {
    if (!adapter || typeof adapter.revision !== "string" || !adapter.revision.trim() || required.some(key => typeof adapter[key] !== "function")) {
      throw new Error(`第 ${number} 课缺少结构化课程接口。`);
    }
  }
  function lessonNumber(mission) {
    return typeof mission === "number" ? mission : mission?.lessonNo;
  }
  function activeVersion() {
    try {
      const search = root.location?.search ?? root.window?.location?.search;
      if (typeof search !== "string" || !search) return null;
      const Params = typeof URLSearchParams !== "undefined" ? URLSearchParams : root.URLSearchParams;
      let ver = null;
      if (Params) {
        ver = new Params(search).get("ver");
      } else {
        for (const entry of search.replace(/^\?/, "").split("&")) {
          if (!entry) continue;
          const eq = entry.indexOf("=");
          const key = decodeURIComponent((eq >= 0 ? entry.slice(0, eq) : entry).replace(/\+/g, " "));
          if (key === "ver") {
            ver = eq >= 0 ? decodeURIComponent(entry.slice(eq + 1).replace(/\+/g, " ")) : "";
            break;
          }
        }
      }
      const trimmed = typeof ver === "string" ? ver.trim() : "";
      return trimmed || null;
    } catch (_) {
      return null;
    }
  }
  function register(number, adapter) {
    if (!Number.isInteger(number) || number < 1 || number > 48 || lessons.has(number)) throw new Error("课程编号无效或重复注册。");
    validateAdapter(number, adapter);
    lessons.set(number, Object.freeze(adapter));
  }
  function supersede(number, adapter) {
    if (!Number.isInteger(number) || number < 1 || number > 48) throw new Error("课程编号无效。");
    if (!lessons.has(number)) throw new Error(`第 ${number} 课尚未注册，无法替换。`);
    if (superseded.has(number)) throw new Error(`第 ${number} 课已被 supersede，不能重复替换。`);
    validateAdapter(number, adapter);
    superseded.add(number);
    lessons.set(number, Object.freeze(adapter));
  }
  function registerVariant(version, number, adapter) {
    const ver = typeof version === "string" ? version.trim() : "";
    if (!ver) throw new Error("课程变体版本号必须是非空字符串。");
    if (!Number.isInteger(number) || number < 1 || number > 48) throw new Error("课程编号无效。");
    validateAdapter(number, adapter);
    const key = `${ver}:${number}`;
    if (variants.has(key)) throw new Error(`第 ${number} 课的 ${ver} 变体已存在，不能重复注册。`);
    variants.set(key, Object.freeze(adapter));
  }
  function getVariant(version, mission) {
    const ver = typeof version === "string" ? version.trim() : "";
    if (!ver) return null;
    const no = lessonNumber(mission);
    return variants.get(`${ver}:${no}`) || null;
  }
  function get(mission) {
    const no = lessonNumber(mission);
    const ver = activeVersion();
    if (ver) {
      const variant = variants.get(`${ver}:${no}`);
      if (variant) return variant;
    }
    return lessons.get(no);
  }
  const forRevision = revision => (
    [...lessons.values()].find(adapter => adapter.revision === revision)
    || [...variants.values()].find(adapter => adapter.revision === revision)
  );
  root.CodeQuestStructuredLessons = { register, supersede, registerVariant, getVariant, activeVersion, get, forRevision };
})(typeof globalThis !== "undefined" ? globalThis : window);

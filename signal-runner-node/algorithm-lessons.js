(function (root) {
  "use strict";

  const E = () => root.CodeQuestEvidence;
  const copy = value => E().clone(value);
  const revision = no => `2.0-${String(no).padStart(2, "0")}.1`;
  const terrain = () => ({ version: "1.8", heights: {}, stairs: [], portals: [], switches: [], gates: [], oneWays: [], rotators: [], conveyors: [], supplies: [] });
  const definitions = {
    33: { title: "仓库逐箱寻苹果", goal: "在果蔬仓库的一排编号木箱里逐个检查，找到目标编号的苹果箱，找不到时明确返回 -1。", rule: "当前木箱等于目标编号才返回索引；全部查完仍没有则返回 -1。", fields: { scan: [["loop", "遍历全部货舱"], ["first", "只看第一个"]], missing: [["minus", "找不到返回 -1"], ["zero", "找不到返回 0"]] }, correct: { scan: "loop", missing: "minus" }, hint: ["先想目标苹果箱可能在哪个编号位置。", "线性扫描要在每次检查后继续看下一个木箱。", "全部木箱查完仍未命中时应返回 -1。"] },
    34: { title: "筛除坏果选好货", goal: "先筛掉装着坏苹果的危险货舱，再从安全货舱里选数值最低的那箱。", rule: "先过滤坏果货舱，再比较数值；不能让坏果低价货舱混进候选。", fields: { filter: [["before", "先过滤危险货舱"], ["after", "先挑最小，再看是否安全"]], score: [["minimum", "安全目标中选最低能量"], ["maximum", "安全目标中选最高能量"]] }, correct: { filter: "before", score: "minimum" }, hint: ["先看每个木箱上有没有坏果（危险）标记。", "装着坏苹果的货舱即使数字最小也不能选。", "只在安全货舱里比较大小并记下当前最优。"] },
    35: { title: "货架木箱稳定排序", goal: "用相邻比较和真实换位把仓库货架按数字从小到大排好；相同数字的箱子保留到货先后。", rule: "只在左边严格大于右边时交换；相等时不交换，才能保持稳定顺序。", fields: { comparison: [["greater", "左边更大才交换"], ["smaller", "左边更小才交换"]], equality: [["keep", "相等时保留顺序"], ["swap", "相等时也交换"]] }, correct: { comparison: "greater", equality: "keep" }, hint: ["每一轮都会把较大的木箱逐步推向货架右侧。", "每次只比较相邻的两个苹果箱。", "同批到货的 A 箱和 B 箱数字相同时不能互换。"] },
    36: { title: "图书馆折半找书", goal: "小镇图书馆的书架已经按编号排好序，每次检查区间中点并排除不可能的一半。", rule: "二分查找的前提是书架编号有序；比较中点后要正确收紧左或右边界。", fields: { middle: [["center", "取区间中点"], ["left", "总取最左端"]], shrink: [["correct", "按大小缩小正确半区"], ["reverse", "方向写反"]] }, correct: { middle: "center", shrink: "correct" }, hint: ["先确认书架编号已经按从小到大排好。", "每次先看当前亮灯范围正中间的书架。", "目标编号更大时，把左边界移到中点右边并让左边书架变暗排除。"] },
    37: { title: "小镇路标图与邻居", goal: "把小镇的街巷路口当作图节点，按固定方向顺序列出能走通的相邻路口。", rule: "花坛、房屋和地图外的格子不是邻居，不能加入邻接表。", fields: { order: [["NESW", "北→东→南→西"], ["ESWN", "东→南→西→北"]] }, correct: { order: "NESW" }, hint: ["每个可走街口就是一个图节点。", "只看北、东、南、西四个相连方向。", "按北→东→南→西记录可以通行的邻居路口。"] },
    38: { title: "送报员防重标记", goal: "送报员经过有环路的小镇街区时，首次发现路口就立即标记，防止重复进入待派列表。", rule: "visited 记录的是已发现的路口，不只是送报员实际走过的路径。", fields: { visited: [["eager", "发现时立即标记"], ["late", "取出时才标记"], ["none", "完全不标记"]] }, correct: { visited: "eager" }, hint: ["观察待处理列表里有没有出现同一个街口。", "刚发现邻居路口时就可以立刻插上访问标记。", "标记太晚会让同一个路口反复排进前沿。"] },
    39: { title: "树篱花园迷宫探路", goal: "走进小镇树篱花园迷宫，用后进先出的栈沿着一条小路深入，遇到死路再退回最近的岔口。", rule: "DFS 用栈深入花园分支并配合 visited 防绕圈，但不保证第一条路最短。", fields: { container: [["stack", "栈：最后加入先取"], ["queue", "队列：最早加入先取"]], visited: [["eager", "发现时标记"], ["none", "不标记"]] }, correct: { container: "stack", visited: "eager" }, hint: ["走入树篱死胡同时，要退回到刚经过的最近岔口。", "后进先出对应的是栈。", "同时要标记 visited 防止在花园环路里打转。"] },
    40: { title: "花园自动送货寻路", goal: "组合搜索容器、访问标记和前驱记录，找到花园出口并还原 Nova 能真实走通的送货路线。", rule: "搜索找到终点后，还要沿前驱表倒推出连续路并由 Nova 实际走完。", fields: { container: [["stack", "栈"], ["queue", "队列"]], visited: [["eager", "发现时标记"], ["none", "不标记"]], parent: [["first", "首次发现时记录前驱"], ["off", "不记录前驱"]] }, correct: { container: "stack", visited: "eager", parent: "first" }, hint: ["容器负责保存待探索的花园路口。", "visited 防止在迷宫里无限兜圈。", "前驱表记录每个路口从哪里来，才能还原整条送货路线。"] },
    41: { title: "消防站紧急救火", goal: "小镇着火了！消防站用队列逐层向外搜索，在等长街巷里找出最少步数赶到着火小屋的路线。", rule: "每步代价相同时，BFS 按队列先进先出逐层扩张，首次到达即最少步数。", fields: { container: [["queue", "队列"], ["stack", "栈"]], visited: [["eager", "发现时标记"], ["none", "不标记"]] }, correct: { container: "queue", visited: "eager" }, hint: ["离消防站更近的路口必须先于更远的路口处理。", "先进先出对应队列（BFS）。", "发现路口时就立即标记，避免消防车重复绕路。"] },
    42: { title: "救火路线还原出发", goal: "搜索完成后从着火小屋沿前驱表倒推，还原出连续街道并让救火队走过去扑灭大火。", rule: "前驱记录的是首次发现某路口时的来向，倒推反转后才是从消防站出发的路线。", fields: { parent: [["first", "首次发现时记录"], ["off", "不记录前驱"]], container: [["queue", "队列"], ["stack", "栈"]] }, correct: { parent: "first", container: "queue" }, hint: ["搜索访问过的全部路口顺序不等于行走路线。", "首次发现邻居时记下它来自哪个路口。", "从着火小屋沿着前驱一路倒推回消防站。"] },
    43: { title: "泥泞山路省力路线", goal: "翻过泥泞山坡（能耗 6）的近路很费力，绕走风车平路更省力；优先处理当前累计能耗最低的候选。", rule: "边权非负时，用最低累计代价优先（Dijkstra 思路）找到最省力路线。", fields: { container: [["priority", "最低累计代价优先"], ["queue", "只按步数排队"]], measure: [["energy", "累计能耗"], ["steps", "只数步数"]] }, correct: { container: "priority", measure: "energy" }, hint: ["穿过泥地的近路步数少，但每格进入要扣 6 点能耗。", "累计代价要把沿途每一步的能耗加起来。", "每次从候选里选当前累计能耗最低的路口继续扩张。"] },
    44: { title: "隔河断桥孤岛边界", goal: "对岸新岛被河水彻底隔开、没有桥相连；修复重复访问并让搜索在队列耗尽时明确报告不可达。", rule: "发现时必须标记 visited，且前沿为空时要老实返回“不可达”，不能假装成功。", fields: { visited: [["eager", "发现时标记"], ["none", "不标记"]], noPath: [["return", "返回不可达"], ["pretend", "把空路径当成功"]] }, correct: { visited: "eager", noPath: "return" }, hint: ["先检查为什么没有 visited 会在西岸环路里反复兜圈。", "隔河没有桥时，前沿最终一定会变空。", "找不到路时必须明确返回不可达。"] },
    45: { title: "冰淇淋车巡回送货", goal: "冰淇淋车从车库出发给三户顾客小屋送货，每到一处就选当前距离最近的一家并记录总路线。", rule: "贪心只看眼前最近一站，容易实现但并不保证整趟送货总路程最短。", fields: { score: [["nearest", "按当前距离"], ["reward", "只看奖励"]] }, correct: { score: "nearest" }, hint: ["每一步都要从冰淇淋车当前停靠位置重新算距离。", "在还没送达的顾客小屋里挑最近的一户。", "记录完整巡回顺序与累计行走距离。"] },
    46: { title: "冰淇淋车路线反例", goal: "枚举小规模送货顺序，找出比“每次都去最近小屋”总路程更短的真实反例。", rule: "只要举出一个真实更短的枚举顺序，就能推翻“贪心永远最优”。", fields: { method: [["enumerate", "枚举所有顺序"], ["greedy", "只看贪心结果"]] }, correct: { method: "enumerate" }, hint: ["先算出冰淇淋车按贪心策略走的总距离。", "再把 A、B、C 三户的每一种送达顺序都试一遍。", "比较总距离，指出更短的反例路线。"] },
    47: { title: "钟楼城堡爬楼梯", goal: "登上钟楼城堡的塔楼楼梯，每次跨 1 阶或 2 阶，数清到达楼顶有几种走法并缓存算过的阶数。", rule: "ways(n) = ways(n-1) + ways(n-2)；用记忆化把算过的阶数存下来避免重复计算。", fields: { memo: [["on", "算过的阶数直接读取"], ["off", "每次都重新往下计算"]] }, correct: { memo: "on" }, hint: ["跨到第 n 阶前，上一步一定站在第 n-1 阶或第 n-2 阶。", "观察递归树里同样的 ways(n) 被反复问到了几次。", "开启记忆化后，算过的台阶直接读取结果。"] },
    48: { title: "小镇守护总调度", goal: "在汇集消防站、仓库、图书馆、冰淇淋车与城堡的全镇地图上，读清本轮目标并还原最优路线。", rule: "最少步数用队列（BFS）；最低能耗按累计代价优先（Dijkstra）。路线必须连续并真实走通。", fields: { objective: [["energy", "最低能耗"], ["steps", "最少步数"]], container: [["priority", "最低累计代价优先"], ["queue", "最少步数优先"]], visited: [["eager", "发现时标记"], ["none", "不标记"]], parent: [["first", "记录前驱"], ["off", "不记录前驱"]] }, correct: { objective: "energy", container: "priority", visited: "eager", parent: "first" }, hint: ["先确认本轮守护调度要优化“最低能耗”还是“最少步数”。", "最低能耗要用累计代价优先避开泥地；最少步数用队列逐层扩散。", "同时保留 visited 与前驱记录，还原后让 Nova 实际走到现场。"] }
  };
  const explanations = {
    33: "果蔬仓库的编号木箱没有事先排序，所以线性搜索要从第 0 号木箱开始逐一查看；找到目标苹果箱就停下来返回索引，全部查完仍没找到就返回 -1。",
    34: "筛选任务要先读取每个苹果箱的好坏（安全/危险）标记，把坏苹果木箱直接排除在外，再在好果候选中比较数值。若先挑最小值再判断好坏，就可能错选坏果箱或漏掉次小的好果。",
    35: "冒泡排序从左到右反复比较相邻两个木箱：只在左边数值严格大于右边时才交换位置。遇到相同数字（如 A、B 同价木箱）保持不动，就能保留它们原本的到货顺序。",
    36: "图书馆书架已经按编号排好序，二分搜索每次只看当前区间正中间的书架：若目标不在这一侧，就可以把不可能的一半书架全部排除（在 3D 场景里变暗下沉），范围不断减半。",
    37: "小镇道路图把每个可通行的街角当作图中的一个节点。按北、东、南、西四个方向检查时，只有连通的道路才算邻居；房屋、树篱和边界外的位置都不能进入邻接表。",
    38: "在有交叉环路的小镇街道上，前沿列表保存接下来要派发的路口，visited 记录已经发现的路口。发现邻居时就立刻标记，才能避免同一个路口被重复排队。",
    39: "在树篱花园迷宫里，深度优先搜索（DFS）利用栈“后进先出”的特性先顺着一条小路走到底，遇到死路再退回最近岔口；同时用 visited 防止在花园小径里绕圈。",
    40: "自动送货寻路器需要把探索前沿、visited 防重标记和前驱表合在一起。搜索找到终点只是第一步，还要从终点沿着前驱表倒推回起点，才能让 Nova 沿连续小路完成派送。",
    41: "消防站救火要求赶路步数最少。在每格步长相同的街区上，广度优先搜索（BFS）用队列先进先出、按距离一层一层向外扩散，首次到达着火小屋时得到的就是最少步数。",
    42: "救火搜索时探索过很多条分支，访问顺序并不等于救火车的行驶路线。只有首次发现邻居时记下它的前驱路口，到达着火小屋后再倒推并反转，才能让消防队真正走通救火路线扑灭火焰。",
    43: "从泥泞山坡（进入能耗 6）穿行虽然步数少，但极其耗力；绕走风车平路反而更省力。带权最短路会累加每条候选路线的进入能耗，每次优先处理累计能耗最低的路口。",
    44: "河对岸的新岛没有桥梁连通，无论怎么搜索都到达不了。健康的图搜索必须用 visited 避免在西岸空转，并在待处理队列彻底变空后明确报告“不可达”。",
    45: "冰淇淋车用贪心策略送货时，每次站在当前路口计算到剩余顾客小屋的距离，挑选眼前最近的一户前往。这种局部策略实现简单，但并不保证整趟巡回的总路程最短。",
    46: "要证明“每次去最近顾客并不是总路程最短”，只需要枚举全部访问顺序并找出一个真实反例。四个站点规模不大，枚举全部排列即可直接比出更省路的巡回方案。",
    47: "爬到钟楼城堡第 n 阶楼梯，最后一步要么来自第 n-1 阶（跨 1 阶），要么来自第 n-2 阶（跨 2 阶）。用记忆化把算过的 ways(k) 缓存起来，就能避免左右分支重复计算同一层楼梯。",
    48: "全镇守护总调度把前面学过的搜索方法装进同一张小镇地图：本轮是优先省能耗避开泥路，还是追求最少步数迅速救援，需要先读清目标再匹配队列或代价优先策略，并走通连续路线完成任务。"
  };

  const graphLayouts = {
    37: { start: [2, 4], goal: [10, 4], focus: [6, 4], paths: [[2, 4, 10, 4], [6, 1, 6, 7], [2, 2, 2, 6], [10, 2, 10, 6]], spur: [4, 4, 4, 6] },
    38: { start: [2, 4], goal: [10, 4], paths: [[2, 2, 10, 2], [10, 2, 10, 6], [10, 6, 2, 6], [2, 6, 2, 2], [2, 4, 6, 4]], spur: [6, 4, 6, 6] },
    39: { start: [2, 4], goal: [10, 6], paths: [[2, 4, 6, 4], [6, 4, 6, 2], [6, 2, 10, 2], [6, 4, 6, 6], [6, 6, 10, 6], [9, 2, 9, 1]], spur: [8, 6, 8, 7] },
    40: { start: [2, 4], goal: [10, 6], paths: [[2, 4, 10, 4], [5, 1, 5, 7], [8, 1, 8, 7], [3, 2, 10, 2], [3, 6, 10, 6], [3, 2, 3, 6]], spur: [10, 2, 10, 6] },
    41: { start: [2, 4], goal: [10, 4], paths: [[2, 4, 2, 3], [2, 3, 10, 3], [10, 3, 10, 4], [2, 4, 2, 6], [2, 6, 10, 6], [10, 6, 10, 4]], spur: [5, 3, 5, 2] },
    42: { start: [2, 2], goal: [10, 6], paths: [[2, 2, 8, 2], [8, 2, 8, 6], [8, 6, 10, 6], [2, 2, 2, 6], [2, 6, 6, 6], [6, 6, 6, 4], [6, 4, 10, 4]], spur: [4, 2, 4, 4] },
    43: { start: [2, 4], goal: [10, 4], paths: [[2, 4, 10, 4], [2, 4, 2, 2], [2, 2, 10, 2], [10, 2, 10, 4], [4, 2, 4, 1]], expensive: [[5, 4], [6, 4], [7, 4]], spur: [8, 2, 8, 3] },
    44: { start: [2, 4], goal: [10, 4], paths: [[2, 2, 5, 2], [5, 2, 5, 6], [5, 6, 2, 6], [2, 6, 2, 2], [2, 4, 5, 4], [9, 3, 11, 3], [11, 3, 11, 5], [11, 5, 9, 5], [9, 5, 9, 3], [9, 4, 10, 4]], spur: [3, 4, 3, 5] },
    48: { start: [2, 4], goal: [10, 6], paths: [[2, 4, 10, 4], [10, 4, 10, 6], [2, 4, 2, 2], [2, 2, 7, 2], [7, 2, 7, 6], [7, 6, 10, 6], [4, 4, 4, 6], [4, 6, 7, 6]], expensive: [[5, 4], [6, 4], [7, 4], [10, 5]], spur: [9, 4, 9, 6] }
  };
  function makeGrid({ paths, start, goal, expensive = [], spur }, challenge = false) {
    const cells = Array.from({ length: 9 }, () => Array(13).fill("_"));
    const carve = ([x1, y1, x2, y2]) => {
      if (x1 !== x2 && y1 !== y2) throw new Error("地图线段必须水平或垂直。");
      for (let x = Math.min(x1, x2); x <= Math.max(x1, x2); x += 1)
        for (let y = Math.min(y1, y2); y <= Math.max(y1, y2); y += 1) cells[y][x] = "g";
    };
    paths.forEach(carve);
    if (challenge && spur) carve(spur);
    expensive.forEach(([x, y]) => { cells[y][x] = "s"; });
    cells[start[1]][start[0]] = "S";
    if (goal) cells[goal[1]][goal[0]] = "B";
    const rows = cells.map(row => row.join(""));
    return challenge ? rows.map(row => [...row].reverse().join("")) : rows;
  }
  const pointId = (x, y, width) => y * width + x;
  const find = (grid, symbol) => { for (let y = 0; y < grid.length; y += 1) { const x = grid[y].indexOf(symbol); if (x >= 0) return { x, y }; } return { x: 1, y: 1 }; };
  const modeOf = no => no <= 36 ? "array" : no === 45 || no === 46 ? "route" : no === 47 ? "memo" : "graph";

  function taskData(no, challenge) {
    if (no === 33) return { values: challenge ? [8, 12, 5, 3, 19, 7] : [12, 7, 25, 9, 18, 31, 14], target: challenge ? 22 : 9 };
    if (no === 34) return { values: challenge ? [[7, 1], [1, 0], [4, 1], [5, 1], [2, 0], [6, 1]] : [[8, 1], [2, 0], [5, 1], [9, 1], [3, 0], [6, 1]] };
    if (no === 35) return { values: challenge ? [[4, "A"], [2, ""], [4, "B"], [1, ""], [3, ""]] : [[5, "A"], [3, ""], [5, "B"], [2, ""], [8, ""], [4, ""]] };
    if (no === 36) return { values: challenge ? [2, 5, 8, 13, 21, 34, 55, 89] : [3, 7, 11, 18, 24, 31, 42, 55, 68], target: challenge ? 20 : 55 };
    if (no === 45 || no === 46) return { points: challenge ? [[1, 1], [2, 5], [9, 1], [4, 2]] : [[1, 1], [8, 1], [5, 3], [3, 5]] };
    if (no === 47) return { n: challenge ? 9 : 7 };
    const grid = makeGrid(graphLayouts[no], challenge);
    const start = find(grid, "S"), goal = find(grid, "B"), width = grid[0].length;
    const originalFocus = graphLayouts[no].focus || [6, 4];
    const focus = challenge ? [width - 1 - originalFocus[0], originalFocus[1]] : originalFocus;
    return { grid, start: pointId(start.x, start.y, width), goal: pointId(goal.x, goal.y, width), focus: pointId(focus[0], focus[1], width),
      objective: no === 48 ? challenge ? "steps" : "energy" : no === 43 ? "energy" : "steps",
      costs: Object.fromEntries(grid.flatMap((row, y) => [...row].map((tile, x) => [pointId(x, y, width), tile === "s" ? 6 : 1]))) };
  }

  function sceneFor(no, data, challenge) {
    if (modeOf(no) === "graph") return null;
    const layouts = {
      33: { start: [1, 4], paths: [[1, 4, 10, 4], [1, 2, 1, 6], [10, 2, 10, 6], [1, 2, 10, 2], [1, 6, 10, 6]], spur: [4, 4, 4, 6] },
      34: { start: [1, 4], paths: [[2, 2, 10, 2], [2, 6, 10, 6], [2, 2, 2, 6], [6, 2, 6, 6], [10, 2, 10, 6], [1, 4, 10, 4]], spur: [4, 2, 4, 4] },
      35: { start: [1, 4], paths: [[1, 4, 11, 4], [2, 3, 10, 3], [2, 5, 10, 5], [2, 3, 2, 5], [10, 3, 10, 5]], spur: [6, 2, 6, 3] },
      36: { start: [1, 4], paths: [[1, 4, 11, 4], [3, 2, 3, 6], [6, 2, 6, 6], [9, 2, 9, 6], [3, 2, 9, 2]], spur: [3, 6, 9, 6] },
      45: { start: [1, 1], paths: [[1, 1, 10, 1], [1, 3, 10, 3], [1, 5, 10, 5], [1, 1, 1, 5], [4, 1, 4, 5], [8, 1, 8, 5], [10, 1, 10, 5]], spur: [6, 1, 6, 5] },
      46: { start: [1, 1], paths: [[1, 1, 10, 1], [1, 2, 10, 2], [1, 4, 10, 4], [1, 5, 10, 5], [1, 1, 1, 5], [5, 1, 5, 5], [10, 1, 10, 5]], spur: [8, 2, 8, 4] },
      47: { start: [2, 4], paths: [[2, 4, 4, 4], [4, 2, 4, 6], [4, 2, 8, 2], [4, 6, 8, 6], [8, 2, 8, 6], [8, 4, 10, 4]], spur: [6, 2, 6, 6] }
    };
    const layout = layouts[no];
    const grid = makeGrid({ ...layout, goal: null }, challenge);
    const points = no >= 45 && no <= 46 ? data.points : no === 47 ? [] : data.values.map((_, index) => [2 + index, 4]);
    const stations = points.map(([x, y], index) => {
      const at = { x: challenge ? grid[0].length - 1 - x : x, y };
      const item = data.values?.[index];
      const text = no === 34 ? `${index}·${item[0]}${item[1] ? "安" : "坏"}`
        : no === 35 ? `${index}·${item[0]}${item[1]}`
          : no === 36 || no === 33 ? `${index}·${item}` : ["车库", "A屋", "B屋", "C屋"][index];
      return { index, at, text };
    });
    if (no === 47) return { grid, stations: [[data.n, 2, 4], [data.n - 1, 4, 2], [data.n - 2, 4, 6], [data.n - 3, 8, 2], [data.n - 3, 8, 6]]
      .map(([index, x, y]) => ({ index, at: { x: challenge ? 12 - x : x, y }, text: `ways(${index})` })), type: "dependency" };
    return { grid, stations, type: no <= 36 ? "data" : "route" };
  }

  function townPropsFor(no, grid, data, scene, challenge) {
    const height = grid.length;
    const width = grid[0].length;
    const mx = x => (challenge ? width - 1 - x : x);
    const start = find(grid, "S");
    const goal = grid.some(row => row.includes("B")) ? find(grid, "B") : null;
    const stations = scene?.stations || [];
    const props = [];
    const used = new Set();
    const isBlocked = (x, y) => grid[y]?.[x] === "_" || grid[y]?.[x] === "#";
    const isStation = (x, y) => stations.some(s => s.at.x === x && s.at.y === y);
    const add = (prop, { allowWalkable = false } = {}) => {
      const x = prop?.at?.x, y = prop?.at?.y;
      if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || x >= width || y < 0 || y >= height) return false;
      const cellKey = `${x},${y}`;
      if (used.has(cellKey)) return false;
      if (start.x === x && start.y === y) return false;
      if (goal && goal.x === x && goal.y === y) return false;
      if (isStation(x, y)) return false;
      if (!allowWalkable && !isBlocked(x, y)) return false;
      used.add(cellKey);
      props.push(prop);
      return true;
    };
    const addMirror = (kind, gx, gy, extra = {}) => add({ kind, at: { x: mx(gx), y: gy }, ...extra });
    const adjacentBlocked = (origin, offsets = [[-1, 0], [1, 0], [0, -1], [0, 1]]) => {
      for (const [dx, dy] of offsets) {
        const nx = origin.x + dx, ny = origin.y + dy;
        if (nx >= 0 && nx < width && ny >= 0 && ny < height && !used.has(`${nx},${ny}`) && isBlocked(nx, ny)) {
          return { x: nx, y: ny };
        }
      }
      return null;
    };

    if (no >= 33 && no <= 35) {
      stations.forEach((station, index) => {
        const val = data.values[index];
        add({
          kind: "warehouse-crate",
          at: { x: station.at.x, y: station.at.y - 1 },
          facing: "E",
          stationIndex: index,
          lessonNo: no,
          value: val,
          spoiled: no === 34 ? !val[1] : false
        }, { allowWalkable: true });
      });
      if (no === 33) {
        addMirror("bakery", 2, 1, { facing: "E" });
        addMirror("windmill", 9, 1, { facing: "E" });
        [[3, 5], [7, 5]].forEach(([x, y]) => addMirror("crates", x, y));
        [[0, 3], [0, 5], [11, 3], [11, 5], [5, 1]].forEach(([x, y]) => addMirror("pines", x, y));
      } else if (no === 34) {
        addMirror("bakery", 1, 2, { facing: "E" });
        addMirror("windmill", 11, 2, { facing: "E" });
        [[3, 5], [7, 5], [9, 5]].forEach(([x, y]) => addMirror("crates", x, y));
        [[1, 6], [11, 6], [5, 1], [8, 1]].forEach(([x, y]) => addMirror("pines", x, y));
      } else {
        addMirror("bakery", 3, 2, { facing: "E" });
        addMirror("windmill", 9, 2, { facing: "E" });
        [[3, 6], [9, 6], [5, 2]].forEach(([x, y]) => addMirror("crates", x, y));
        [[1, 2], [11, 2], [1, 6], [11, 6]].forEach(([x, y]) => addMirror("pines", x, y));
      }
    } else if (no === 36) {
      stations.forEach((station, index) => {
        add({
          kind: "bookshelf",
          at: { x: station.at.x, y: station.at.y - 1 },
          facing: "E",
          stationIndex: index,
          lessonNo: 36
        }, { allowWalkable: true });
      });
      addMirror("house", 1, 3, { facing: "E" });
      addMirror("house", 11, 5, { facing: "E" });
      addMirror("house-blue", 1, 5, { facing: "E" });
      addMirror("house-blue", 11, 3, { facing: "E" });
      [[2, 2], [10, 2], [4, 1], [8, 1], [2, 6], [10, 6]].forEach(([x, y]) => addMirror("pines", x, y));
    } else if (no === 37) {
      [[3, 3], [9, 5]].forEach(([x, y]) => addMirror("house", x, y, { facing: "E" }));
      [[9, 3], [3, 5]].forEach(([x, y]) => addMirror("house-blue", x, y, { facing: "E" }));
      [[5, 3], [7, 5]].forEach(([x, y]) => addMirror("mailbox", x, y, { facing: "E" }));
      [[7, 3], [5, 5]].forEach(([x, y]) => addMirror("stall", x, y, { facing: "E" }));
      [[1, 3], [1, 5], [11, 3], [11, 5], [4, 1], [8, 1]].forEach(([x, y]) => addMirror("pines", x, y));
    } else if (no === 38) {
      [[3, 3], [7, 3], [4, 5], [9, 5]].forEach(([x, y]) => addMirror("mailbox", x, y, { facing: "E" }));
      [[4, 3], [8, 5]].forEach(([x, y]) => addMirror("house", x, y, { facing: "E" }));
      [[9, 3], [3, 5]].forEach(([x, y]) => addMirror("house-blue", x, y, { facing: "E" }));
      [[5, 3], [8, 3]].forEach(([x, y]) => addMirror("stall", x, y, { facing: "E" }));
      [[1, 3], [1, 5], [11, 3], [11, 5], [5, 1], [7, 1]].forEach(([x, y]) => addMirror("pines", x, y));
    } else if (no === 39) {
      [[3, 3], [4, 3], [5, 3], [3, 5], [4, 5], [5, 5], [7, 3], [8, 3], [9, 3], [7, 4], [9, 4], [7, 5], [8, 5], [9, 5], [5, 2], [5, 6], [7, 1], [10, 3]]
        .forEach(([x, y]) => addMirror("hedge-maze", x, y));
      addMirror("well", 1, 4);
      addMirror("stall", 11, 6, { facing: "E" });
      [[1, 2], [11, 2]].forEach(([x, y]) => addMirror("pines", x, y));
    } else if (no === 40) {
      [[4, 3], [6, 3], [7, 3], [9, 3], [4, 5], [6, 5], [7, 5], [9, 5], [4, 1], [6, 1], [7, 1], [9, 1], [4, 7], [6, 7], [7, 7], [9, 7]]
        .forEach(([x, y]) => addMirror("hedge-maze", x, y));
      addMirror("well", 1, 4);
      addMirror("stall", 11, 6, { facing: "E" });
      addMirror("house", 11, 4, { facing: "E" });
      [[1, 2], [11, 2]].forEach(([x, y]) => addMirror("pines", x, y));
    } else if (no === 41 || no === 42) {
      const startOffsets = challenge ? [[1, 0], [-1, 0], [0, -1], [0, 1]] : [[-1, 0], [1, 0], [0, -1], [0, 1]];
      const goalOffsets = challenge ? [[-1, 0], [1, 0], [0, -1], [0, 1]] : [[1, 0], [-1, 0], [0, -1], [0, 1]];
      const startSpot = adjacentBlocked(start, startOffsets);
      if (startSpot) add({ kind: "fire-station", at: startSpot, facing: "E", smoking: false });
      const goalSpot = goal ? adjacentBlocked(goal, goalOffsets) : null;
      if (goalSpot) add({ kind: "fire-station", at: goalSpot, facing: "E", smoking: true, syncAlgorithm: true });
      if (no === 41) {
        [[3, 4], [9, 4]].forEach(([x, y]) => addMirror("house", x, y, { facing: "E" }));
        [[4, 5], [8, 5]].forEach(([x, y]) => addMirror("house-blue", x, y, { facing: "E" }));
        addMirror("well", 6, 4);
        [[3, 2], [9, 2], [3, 7], [9, 7]].forEach(([x, y]) => addMirror("pines", x, y));
      } else {
        [[5, 3], [7, 5]].forEach(([x, y]) => addMirror("house", x, y, { facing: "E" }));
        [[7, 3], [5, 5]].forEach(([x, y]) => addMirror("house-blue", x, y, { facing: "E" }));
        addMirror("stall", 9, 3, { facing: "E" });
        addMirror("well", 3, 5);
        [[1, 6], [9, 5], [11, 2]].forEach(([x, y]) => addMirror("pines", x, y));
      }
    } else if (no === 43) {
      [[5, 5], [6, 5], [7, 5]].forEach(([x, y]) => addMirror("canal", x, y, { flowing: true, flowDir: "E" }));
      addMirror("windmill", 3, 3, { facing: "E", spinOnComplete: true });
      addMirror("house", 9, 3, { facing: "E" });
      [[4, 5], [9, 5]].forEach(([x, y]) => addMirror("crates", x, y));
      [[5, 3], [6, 3], [7, 3], [1, 4], [11, 4]].forEach(([x, y]) => addMirror("pines", x, y));
    } else if (no === 44) {
      addMirror("canal", 5, 1, { flowing: true, flowDir: "S" });
      addMirror("windmill", 1, 4, { facing: "E" });
      addMirror("house", 4, 3, { facing: "E" });
      addMirror("house-blue", 10, 2, { facing: "E" });
      [[4, 5], [10, 6]].forEach(([x, y]) => addMirror("crates", x, y));
      [[3, 3], [1, 2], [1, 6], [11, 2], [11, 6]].forEach(([x, y]) => addMirror("pines", x, y));
    } else if (no === 45 || no === 46) {
      stations.forEach((station, index) => {
        const spot = adjacentBlocked(station.at, [[0, -1], [0, 1], [1, 0], [-1, 0]]);
        if (!spot) return;
        if (index === 0) {
          add({ kind: "ice-cream-truck", at: spot, facing: "E", syncAlgorithm: true });
        } else {
          const customerKinds = ["house", "stall", "house-blue"];
          add({ kind: customerKinds[(index - 1) % customerKinds.length], at: spot, facing: "E" });
        }
      });
      if (no === 45) {
        [[0, 1], [0, 5], [11, 2], [11, 4]].forEach(([x, y]) => addMirror("pines", x, y));
        addMirror("crates", 7, 2);
        addMirror("mailbox", 7, 4, { facing: "E" });
      } else {
        [[0, 3], [11, 2], [11, 4]].forEach(([x, y]) => addMirror("pines", x, y));
        addMirror("crates", 2, 3);
        addMirror("mailbox", 9, 3, { facing: "E" });
      }
    } else if (no === 47) {
      addMirror("castle", 3, 2, { facing: "E" });
      addMirror("house", 10, 3, { facing: "E" });
      [[5, 3], [7, 5]].forEach(([x, y]) => addMirror("house-blue", x, y, { facing: "E" }));
      [[1, 4], [11, 4], [5, 5], [7, 3]].forEach(([x, y]) => addMirror("pines", x, y));
      addMirror("crates", 3, 6);
    } else if (no === 48) {
      const startOffsets = challenge ? [[1, 0], [-1, 0], [0, -1], [0, 1]] : [[-1, 0], [1, 0], [0, -1], [0, 1]];
      const goalOffsets = challenge ? [[-1, 0], [1, 0], [0, -1], [0, 1]] : [[1, 0], [-1, 0], [0, -1], [0, 1]];
      const startSpot = adjacentBlocked(start, startOffsets);
      if (startSpot) add({ kind: "fire-station", at: startSpot, facing: "E", smoking: false });
      const goalSpot = goal ? adjacentBlocked(goal, goalOffsets) : null;
      if (goalSpot) add({ kind: "fire-station", at: goalSpot, facing: "E", smoking: true, syncAlgorithm: true });
      addMirror("ice-cream-truck", 1, 2, { facing: "E", syncAlgorithm: true });
      addMirror("warehouse-crate", 3, 3, { facing: "E", value: 6 });
      addMirror("warehouse-crate", 5, 3, { facing: "E", value: 12 });
      addMirror("warehouse-crate", 6, 3, { facing: "E", value: 2, spoiled: true });
      addMirror("bookshelf", 4, 1, { facing: "E", mid: true });
      addMirror("bookshelf", 6, 1, { facing: "E" });
      addMirror("castle", 8, 3, { facing: "E" });
      [[5, 5], [6, 5]].forEach(([x, y]) => addMirror("canal", x, y, { flowing: true, flowDir: "E" }));
      addMirror("windmill", 8, 5, { facing: "E", spinOnComplete: true });
      addMirror("house", 11, 4, { facing: "E" });
      [[1, 6], [8, 1]].forEach(([x, y]) => addMirror("pines", x, y));
    }

    return props;
  }

  function decorateGridWithProps(grid, props) {
    const rows = grid.map(row => row.split(""));
    for (const prop of props) {
      const x = prop?.at?.x, y = prop?.at?.y;
      if (rows[y]?.[x] === "_") rows[y][x] = "#";
    }
    return rows.map(row => row.join(""));
  }

  function worldLabelsFor(no, grid, scene, props) {
    if (scene) {
      return scene.stations.map(item => ({ at: item.at, text: item.text, waypoint: true }));
    }
    const labels = [];
    if (no === 43 || no === 48) {
      grid.forEach((row, y) => [...row].forEach((tile, x) => {
        if (tile === "s") labels.push({ at: { x, y }, text: "泥路 6", waypoint: false });
      }));
    }
    if (no === 41 || no === 42 || no === 48) {
      const station = props.find(p => p.kind === "fire-station" && !p.smoking);
      const burning = props.find(p => p.kind === "fire-station" && p.smoking);
      if (station) labels.push({ at: station.at, text: "消防站", waypoint: false });
      if (burning) labels.push({ at: burning.at, text: "着火屋", waypoint: false });
    }
    return labels;
  }

  function initialDraft(no) { return { fields: Object.fromEntries(Object.keys(definitions[no].fields).map(key => [key, ""])), commands: [{ id: 1, action: "execute" }], selected: null, nextId: 2, undo: null }; }
  function draft(p, no) {
    p.algorithmDrafts ||= {};
    const key = `${no}-${p.phase}-${p.variant}`;
    p.algorithmDrafts[key] ||= initialDraft(no);
    const d = p.algorithmDrafts[key];
    d.fields = { ...initialDraft(no).fields, ...(d.fields || {}) };
    d.commands = Array.isArray(d.commands) ? d.commands.filter(item => item.action === "execute").slice(0, 1) : [];
    if (!d.commands.length) d.commands = [{ id: Math.max(Number(d.nextId) || 1, 1), action: "execute" }];
    d.nextId = Math.max(Number(d.nextId) || 1, ...d.commands.map(item => Number(item.id) + 1));
    if (!d.commands.some(item => item.id === d.selected)) d.selected = null;
    return d;
  }

  function archive(p, no) {
    const next = revision(no);
    if (p.contentRevision === next) return;
    if (p.contentRevision) p.contentArchives = { ...p.contentArchives, [p.contentRevision]: { attempts: copy(p.attempts), guidedEvidence: p.guidedEvidence, transferEvidence: p.transferEvidence, algorithmDrafts: p.algorithmDrafts } };
    Object.assign(p, { contentRevision: next, phase: "guided", variant: 0, algorithmDrafts: {}, mastered: false, guidedComplete: false, guidedEvidence: null, transferEvidence: {}, attempts: [] });
  }

  function mission(base, p, no) {
    archive(p, no);
    p.attempts = p.attempts.filter(item => item.contentRevision === revision(no));
    const challenge = p.phase === "challenge", data = taskData(no, challenge), definition = definitions[no];
    const scene = sceneFor(no, data, challenge);
    const rawGrid = data.grid || scene.grid;
    const props = townPropsFor(no, rawGrid, data, scene, challenge);
    const grid = decorateGridWithProps(rawGrid, props);
    const algorithmData = data.grid ? { ...data, grid } : data;
    const start = find(grid, "S");
    const m = { ...base, contentRevision: revision(no), lessonMode: `v19-algorithm-${no}`, grid,
      startOverride: start, startDir: "E", required: modeOf(no) === "graph" && no !== 37 && no !== 44 ? 1 : 0,
      targetPositions: modeOf(no) === "graph" && no !== 37 && no !== 44 ? [find(grid, "B")] : [],
      energy: 100, terrain: terrain(), limit: 1, allowed: [], solution: [], solutionFn: [],
      town: { diorama: true },
      worldProps: props,
      worldLabels: worldLabelsFor(no, grid, scene, props),
      algorithmScene: scene ? { type: scene.type, stations: scene.stations } : null,
      algorithm: { ...algorithmData, mode: modeOf(no), noPath: no === 44 },
      lessonInputs: algorithmData, semanticConstraints: { capability: `algorithm-${no}`, order: "NESW", objective: data.objective || "steps" },
      early: { v18: true, independent: challenge, repairing: false, key: `${revision(no)}-${p.phase}-${p.variant}`, requiresUpload: false,
        title: definition.title, goal: no === 48 ? `${definition.goal}本题目标：${data.objective === "energy" ? "最低能耗" : "最少步数"}。` : definition.goal,
        rule: definition.rule, phaseLabels: ["构造算法", "换题独立验证"], targets: [], hints: definition.hint } };
    if (E().fingerprint(m) !== p.currentFingerprint) E().enter(p, m);
    p.mastered = E().stateGate(p, revision(no)).mastered;
    return m;
  }

  function py(value) { return JSON.stringify(value).replace(/\btrue\b/g, "True").replace(/\bfalse\b/g, "False").replace(/\bnull\b/g, "None"); }
  const lines = text => text.trim().split("\n").map(line => line.replace(/^      /, ""));

  function arraySource(m, d) {
    const no = m.lessonNo, f = d.fields;
    if (no === 33) return lines(`
      values = course_value("values")
      target = course_value("target")
      answer = ${f.missing === "zero" ? "0" : "-1"}
      for index in range(${f.scan === "first" ? "1" : "len(values)"}):
          report(["check", index, values[index]])
          if values[index] == target:
              answer = index
              break
      report(["result", answer])
      finish_mission()` ).join("\n");
    if (no === 34) return lines(`
      values = course_value("values")
      best = -1
      for index in range(len(values)):
          report(["check", index, values[index]])
          ${f.filter === "after" ? "if best == -1 or values[index][0] < values[best][0]:" : "if values[index][1] == 1:"}
              ${f.filter === "after" ? "best = index" : `if best == -1 or values[index][0] ${f.score === "maximum" ? ">" : "<"} values[best][0]:\n                  best = index`}
              report(["candidate", index, best])
      ${f.filter === "after" ? "if best != -1 and values[best][1] == 0:\n          best = -1" : ""}
      report(["result", best])
      finish_mission()` ).filter(line => line.trim()).join("\n");
    if (no === 35) return lines(`
      values = course_value("values")
      for end in range(len(values) - 1, 0, -1):
          changed = False
          for index in range(end):
              report(["compare", index, index + 1, values])
              if values[index][0] ${f.comparison === "smaller" ? "<" : f.equality === "swap" ? ">=" : ">"} values[index + 1][0]:
                  saved = values[index]
                  values[index] = values[index + 1]
                  values[index + 1] = saved
                  changed = True
                  report(["swap", index, index + 1, values])
          if not changed:
              break
      report(["result", values])
      finish_mission()` ).join("\n");
    return lines(`
      values = course_value("values")
      target = course_value("target")
      left = 0
      right = len(values) - 1
      answer = -1
      turns = 0
      while left <= right and turns < 20:
          turns += 1
          mid = ${f.middle === "left" ? "left" : "(left + right) // 2"}
          report(["middle", left, mid, right, values[mid]])
          if values[mid] == target:
              answer = mid
              break
          if values[mid] < target:
              left = ${f.shrink === "reverse" ? "left" : "mid + 1"}
              right = ${f.shrink === "reverse" ? "mid - 1" : "right"}
          if values[mid] > target:
              right = ${f.shrink === "reverse" ? "right" : "mid - 1"}
              left = ${f.shrink === "reverse" ? "mid + 1" : "left"}
      report(["result", answer])
      finish_mission()` ).join("\n");
  }

  function graphSource(m, d) {
    const f = d.fields, no = m.lessonNo;
    if (no === 37) return lines(`
      focus = course_value("focus")
      found = algorithm_neighbors(focus, "${f.order || "NESW"}")
      report(["neighbors", focus, found])
      finish_mission()` ).join("\n");
    const mode = f.container || (no === 39 || no === 40 ? "stack" : "queue");
    const visited = f.visited || "eager";
    const parent = f.parent || "first";
    const weight = no === 43 || no === 48 && m.algorithm.objective === "energy";
    const weighted = weight && mode === "priority" && (no !== 43 || f.measure === "energy");
    if (weighted) return weightedGraphSource(m, d);
    const noPath = no === 44 && f.noPath === "pretend" ? "pretend" : "return";
    return lines(`
      start = course_value("start")
      goal = course_value("goal")
      costs = course_value("costs")
      frontier = [start]
      visited = ${visited === "eager" ? "[start]" : "[]"}
      parent = {}
      distance = {start: 0}
      found = False
      turns = 0
      while len(frontier) > 0 and turns < 80:
          turns += 1
          current = frontier.pop(${mode === "stack" ? "-1" : "0"})
          ${weighted ? "for candidate in frontier:\n              if distance[candidate] < distance[current]:\n                  frontier.append(current)\n                  frontier.remove(candidate)\n                  current = candidate" : ""}
          ${visited === "late" ? "if current not in visited:\n              visited.append(current)" : ""}
          report(["expand", current, frontier, visited])
          if current == goal:
              found = True
              break
          for next_node in algorithm_neighbors(current, "NESW"):
              ${weighted ? "new_cost = distance[current] + costs[str(next_node)]" : "new_cost = distance[current] + 1"}
              if ${visited === "none" ? "next_node != -1" : weighted ? "next_node not in distance or new_cost < distance[next_node]" : "next_node not in visited"}:
                  ${parent === "off" ? "" : "parent[next_node] = current"}
                  distance[next_node] = new_cost
                  frontier.append(next_node)
                  ${visited === "eager" ? "visited.append(next_node)" : ""}
                  report(["discover", next_node, current, frontier, visited])
      path = []
      if found:
          node = goal
          path = [node]
          while node != start and len(path) < 80:
              if node not in parent:
                  path = []
                  break
              node = parent[node]
              path.insert(0, node)
      report(["path", path, found, turns])
      if len(path) > 0:
          walk_path(path)
          collect()
      ${noPath === "pretend" ? "if len(path) == 0:\n          report([\"result\", \"success\"])" : "if len(path) == 0:\n          report([\"result\", \"no-path\"])"}
      finish_mission()` ).filter(line => line.trim()).join("\n");
  }

  function weightedGraphSource(m, d) {
    const keepVisited = d.fields.visited !== "none";
    const keepParent = d.fields.parent !== "off";
    return [
      'start = course_value("start")',
      'goal = course_value("goal")',
      'costs = course_value("costs")',
      'frontier = [start]',
      'visited = [start]',
      'closed = []',
      'parent = {}',
      'distance = {start: 0}',
      'found = False',
      'turns = 0',
      'while len(frontier) > 0 and turns < 80:',
      '    turns += 1',
      '    best_index = 0',
      '    for index in range(len(frontier)):',
      '        if distance[frontier[index]] < distance[frontier[best_index]]:',
      '            best_index = index',
      '    current = frontier.pop(best_index)',
      '    closed.append(current)',
      '    report(["expand", current, frontier, visited])',
      '    if current == goal:',
      '        found = True',
      '        break',
      '    for next_node in algorithm_neighbors(current, "NESW"):',
      '        new_cost = distance[current] + costs[str(next_node)]',
      `        if ${keepVisited ? 'next_node not in closed and next_node not in distance or next_node not in closed and new_cost < distance[next_node]' : 'new_cost < 80'}:`,
      keepParent ? '            parent[next_node] = current' : '            report(["missing-parent", next_node])',
      '            distance[next_node] = new_cost',
      '            if next_node in frontier:',
      '                frontier.remove(next_node)',
      '            frontier.append(next_node)',
      keepVisited ? '            if next_node not in visited:' : '            if False:',
      '                visited.append(next_node)',
      '            report(["discover", next_node, current, frontier, visited])',
      'path = []',
      'if found:',
      '    node = goal',
      '    path = [node]',
      '    while node != start and len(path) < 80:',
      '        if node not in parent:',
      '            path = []',
      '            break',
      '        node = parent[node]',
      '        path.insert(0, node)',
      'report(["path", path, found, turns])',
      'if len(path) > 0:',
      '    walk_path(path)',
      '    collect()',
      'if len(path) == 0:',
      '    report(["result", "no-path"])',
      'finish_mission()'
    ].join("\n");
  }

  function routeSource(m, d) {
    const no = m.lessonNo, f = d.fields;
    if (no === 47) return lines(`
      n = course_value("n")
      memo = {}
      calls = [0]
      def ways(value):
          calls[0] += 1
          report(["call", value])
          if value <= 1:
              return 1
          ${f.memo === "on" ? "if value in memo:\n              report([\"cache-hit\", value])\n              return memo[value]" : ""}
          answer = ways(value - 1) + ways(value - 2)
          report(["computed", value, answer])
          ${f.memo === "on" ? "memo[value] = answer\n          report([\"store\", value, answer])" : ""}
          return answer
      result = ways(n)
      report(["result", result, calls[0]])
      finish_mission()` ).filter(line => line.trim()).join("\n");
    const method = no === 46 ? f.method : f.score;
    return lines(`
      points = course_value("points")
      remaining = [1, 2, 3]
      route = [0]
      current = 0
      while len(remaining) > 0:
          chosen = remaining[0]
          for candidate in remaining:
              distance_candidate = abs(points[current][0] - points[candidate][0]) + abs(points[current][1] - points[candidate][1])
              distance_chosen = abs(points[current][0] - points[chosen][0]) + abs(points[current][1] - points[chosen][1])
              if ${method === "reward" ? "candidate > chosen" : "distance_candidate < distance_chosen"}:
                  chosen = candidate
          route.append(chosen)
          remaining.remove(chosen)
          current = chosen
          report(["choose", route])
      best = route
      best_cost = 999
      ${method === "enumerate" ? "for a in [1, 2, 3]:\n          for b in [1, 2, 3]:\n              for c in [1, 2, 3]:\n                  if a != b and b != c and a != c:\n                      proposal = [0, a, b, c]\n                      cost = 0\n                      for i in range(3):\n                          cost += abs(points[proposal[i]][0] - points[proposal[i + 1]][0]) + abs(points[proposal[i]][1] - points[proposal[i + 1]][1])\n                      if cost < best_cost:\n                          best = proposal\n                          best_cost = cost\n                          report([\"candidate\", proposal, cost])" : "best = route"}
      report(["result", best])
      finish_mission()` ).filter(line => line.trim()).join("\n");
  }

  function source(m, d, preview = false) {
    if (!preview && !d.commands.length) throw new Error("先加入“运行算法”指令卡。");
    if (!preview) for (const name of Object.keys(definitions[m.lessonNo].fields)) if (!d.fields[name]) throw new Error(`先选择“${name}”的规则。`);
    const mode = modeOf(m.lessonNo);
    return mode === "array" ? arraySource(m, d) : mode === "graph" ? graphSource(m, d) : routeSource(m, d);
  }

  async function compile(m, d, Sk = root.Sk) {
    const code = source(m, d);
    const input = copy(m.algorithm);
    // Python dictionaries require string keys after crossing the JS boundary.
    const runtime = root.CodeQuestPythonRuntime.create({ Sk, initialEnergy: 100, apiCallLimit: 1800,
      allowedFunctions: new Set(["course_value", "report", "finish_mission", "algorithm_neighbors", "walk_path", "collect", "len", "range", "abs", "str", "append", "pop", "remove", "insert", "ways"]),
      languageFeatures: ["for-loops", "functions"],
      world: { grid: m.grid, start: m.startOverride, startDir: m.startDir, required: m.required, targetPositions: m.targetPositions, terrain: m.terrain },
      courseInputs: { ...input, algorithmGrid: input.grid, algorithmCostMode: input.objective === "energy",
        costs: Object.fromEntries(Object.entries(input.costs || {}).map(([key, value]) => [String(key), value])) } });
    let result;
    try { result = { ...await runtime.compile(code), source: code, error: null }; }
    catch (error) { result = { events: error.partialEvents || [], finalState: error.partialState || {}, source: code, error: root.CodeQuestPythonRuntime.friendlyErrorMessage(error) }; }
    return result;
  }

  function assess(m, d, execution, assisted) {
    const no = m.lessonNo, reports = (execution.events || []).filter(event => event.type === "report").map(event => event.report);
    const last = reports.filter(report => report?.[0] === "result").at(-1);
    const final = execution.finalState || {};
    let expected, worldSuccess = false;
    if (no === 33 || no === 36) {
      expected = m.algorithm.values.indexOf(m.algorithm.target);
      worldSuccess = last?.[1] === expected;
    } else if (no === 34) {
      const candidates = m.algorithm.values.map((item, index) => ({ item, index })).filter(({ item }) => item[1] === 1);
      expected = candidates.reduce((best, candidate) => !best || candidate.item[0] < best.item[0] ? candidate : best, null)?.index ?? -1;
      worldSuccess = last?.[1] === expected;
    } else if (no === 35) {
      expected = copy(m.algorithm.values).sort((a, b) => a[0] - b[0]);
      worldSuccess = E().canonical(last?.[1]) === E().canonical(expected);
    } else if (no === 37) {
      const report = reports.find(item => item?.[0] === "neighbors");
      expected = neighborIds(m.algorithm.grid, m.algorithm.focus, "NESW");
      worldSuccess = E().canonical(report?.[2]) === E().canonical(expected);
    } else if (no === 47) {
      const a = [1, 1]; for (let i = 2; i <= m.algorithm.n; i += 1) a.push(a[i - 1] + a[i - 2]);
      expected = a[m.algorithm.n]; worldSuccess = last?.[1] === expected && (d.fields.memo !== "on" || last?.[2] <= m.algorithm.n * 3);
    } else if (no === 45 || no === 46) {
      const route = last?.[1] || [];
      const valid = Array.isArray(route) && route.length === 4 && route[0] === 0 && new Set(route).size === 4;
      expected = no === 45 ? greedyRoute(m.algorithm.points) : minRouteCost(m.algorithm.points);
      worldSuccess = valid && (no === 45 ? E().canonical(route) === E().canonical(expected) : routeCost(m.algorithm.points, route) === expected);
    } else {
      const path = reports.filter(report => report?.[0] === "path").at(-1)?.[1] || [];
      const weighted = m.algorithm.objective === "energy";
      const bestCost = graphMinCost(m.algorithm, weighted);
      expected = no === 44 ? "no-path" : weighted ? bestCost : no === 41 || no === 42 ? bestCost : "到达宝石";
      worldSuccess = no === 44 ? bestCost === Infinity && last?.[1] === "no-path" && path.length === 0
        : path.length > 0 && final.collectedKeys?.length === 1 && final.dataComplete === true &&
          path[0] === m.algorithm.start && path.at(-1) === m.algorithm.goal && validGraphPath(m.algorithm, path) &&
          (!weighted || graphPathCost(m.algorithm, path, true) === bestCost) &&
          (no !== 41 && no !== 42 && no !== 48 || weighted || path.length - 1 === bestCost) &&
          (!weighted || 100 - final.energy === bestCost);
    }
    const correct = no === 48 && m.algorithm.objective === "steps"
      ? { ...definitions[no].correct, objective: "steps", container: "queue" } : definitions[no].correct;
    const chosenCorrect = Object.entries(correct).every(([name, value]) => d.fields[name] === value);
    const events = execution.events || [];
    const conceptSuccess = worldSuccess && chosenCorrect && reports.length > 0 &&
      (no <= 36 || no >= 45 || events.some(event => event.algorithm?.kind === "neighbors"));
    const success = !execution.error && final.dataComplete === true && conceptSuccess;
    const failure = success ? "" : execution.error || (!worldSuccess ? "任务结果尚未成立：查看当前执行轨迹和边界输入。" : !chosenCorrect ? "结果到达了，但本课核心算法结构还没有真实执行。" : "运行证据仍不完整。");
    const pathResult = reports.filter(item => item?.[0] === "path").at(-1)?.[1] || [];
    const resultValue = no === 37 ? reports.find(item => item?.[0] === "neighbors")?.[2] || []
      : no === 46 && Array.isArray(last?.[1]) ? routeCost(m.algorithm.points, last[1])
          : no === 41 || no === 42 || no === 48 && m.algorithm.objective === "steps" ? pathResult.length ? pathResult.length - 1 : null
          : no === 43 || no === 48 ? pathResult.length ? graphPathCost(m.algorithm, pathResult, true) : null
            : no >= 38 && no <= 40 && pathResult.length ? "到达宝石" : last?.[1] ?? null;
    const model = { fields: copy(d.fields), commands: copy(d.commands) };
    return { id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`, at: new Date().toISOString(), lessonNo: no,
      contentRevision: revision(no), fingerprint: E().fingerprint(m), challengeKey: m.early.key,
      phase: m.early.independent ? "challenge" : "guided", independent: m.early.independent, assisted,
      worldSuccess: Boolean(worldSuccess), success: Boolean(success), failure,
      evidence: { expected, result: resultValue, reports: reports.slice(-60), expanded: reports.filter(item => item?.[0] === "expand").length,
        path: pathResult, executed: events.length, choice: copy(d.fields),
        pathCost: m.algorithm.objective === "energy" ? graphPathCost(m.algorithm, pathResult, true) : null },
      source: execution.source, events: events.slice(-60).map(event => ({ type: event.type, line: event.line, message: event.message,
        report: event.report, algorithm: event.algorithm })), program: [], routeProgram: [], path: [], trace: [],
      programModel: model, programVersion: E().canonical(model),
      ruleVersion: E().canonical(no === 48 ? { objectiveAware: true, visited: d.fields.visited, parent: d.fields.parent } : d.fields), practiceOnly: false };
  }

  function neighborIds(grid, node, order) {
    const width = grid[0].length, x = node % width, y = Math.floor(node / width), dirs = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] };
    return [...order].map(dir => { const [dx, dy] = dirs[dir], nx = x + dx, ny = y + dy; return grid[ny]?.[nx] && grid[ny][nx] !== "#" && grid[ny][nx] !== "_" ? ny * width + nx : null; }).filter(Number.isInteger);
  }
  function routeCost(points, route) { return route.slice(1).reduce((sum, node, index) => sum + Math.abs(points[route[index]][0] - points[node][0]) + Math.abs(points[route[index]][1] - points[node][1]), 0); }
  function greedyRoute(points) {
    const route = [0], remaining = [1, 2, 3];
    while (remaining.length) {
      const current = route.at(-1);
      const chosen = remaining.reduce((best, candidate) => {
        const candidateCost = routeCost(points, [current, candidate]);
        return candidateCost < routeCost(points, [current, best]) ? candidate : best;
      }, remaining[0]);
      route.push(chosen); remaining.splice(remaining.indexOf(chosen), 1);
    }
    return route;
  }
  function validGraphPath(data, path) {
    return Array.isArray(path) && path.every((node, index) => Number.isInteger(node) &&
      (index === 0 || neighborIds(data.grid, path[index - 1], "NESW").includes(node)));
  }
  function graphPathCost(data, path, weighted) {
    if (!validGraphPath(data, path) || !path.length) return Infinity;
    return path.slice(1).reduce((total, node) => total + (weighted ? data.costs[node] : 1), 0);
  }
  function graphMinCost(data, weighted) {
    const best = new Map([[data.start, 0]]), closed = new Set();
    while (true) {
      const candidates = [...best].filter(([node]) => !closed.has(node));
      if (!candidates.length) return Infinity;
      const [current, cost] = candidates.reduce((a, b) => a[1] <= b[1] ? a : b);
      if (current === data.goal) return cost;
      closed.add(current);
      for (const next of neighborIds(data.grid, current, "NESW")) {
        const proposal = cost + (weighted ? data.costs[next] : 1);
        if (proposal < (best.get(next) ?? Infinity)) best.set(next, proposal);
      }
    }
  }
  function minRouteCost(points) { let best = Infinity; for (const a of [1, 2, 3]) for (const b of [1, 2, 3]) for (const c of [1, 2, 3]) if (new Set([a, b, c]).size === 3) best = Math.min(best, routeCost(points, [0, a, b, c])); return best; }

  function record(p, attempt, no) {
    p.attempts = [...p.attempts, copy(attempt)].slice(-12);
    if (attempt.worldSuccess) p.completed = true;
    if (attempt.success) {
      if (attempt.phase === "guided") { p.guidedComplete = true; p.guidedEvidence = copy(attempt); }
      if (attempt.independent) p.transferEvidence = E().mergeTransferProofs(p.transferEvidence, { [attempt.fingerprint]: copy(attempt) });
    }
    p.mastered = E().stateGate(p, revision(no)).mastered;
  }

  function edit(m, p, no, { action, field, value }) {
    const d = draft(p, no);
    const remember = () => { d.undo = { fields: copy(d.fields), commands: copy(d.commands), selected: d.selected, nextId: d.nextId }; };
    if (action === "select") { d.selected = d.selected === Number(value) ? null : Number(value); return { reset: false, notice: "" }; }
    if (action === "undo") { if (d.undo) { Object.assign(d, d.undo); d.undo = null; } else d.commands.pop(); return { reset: true, notice: "" }; }
    if (action === "clear") { remember(); d.commands = []; d.selected = null; return { reset: true, notice: "" }; }
    if (action === "add" && value === "execute") { remember(); d.commands = [{ id: d.nextId++, action: "execute" }]; d.selected = null; return { reset: true, notice: "" }; }
    if (action === "remove") { remember(); d.commands = []; d.selected = null; return { reset: true, notice: "" }; }
    if (field && Object.hasOwn(d.fields, field) && definitions[no].fields[field].some(([key]) => key === value)) { remember(); d.fields[field] = value; return { reset: true, notice: "" }; }
    return { reset: false, notice: "" };
  }

  function reference(m, p, no) {
    const d = draft(p, no); d.fields = { ...definitions[no].correct,
      ...(no === 48 && m.algorithm.objective === "steps" ? { objective: "steps", container: "queue" } : {}) };
    d.commands = [{ id: d.nextId++, action: "execute" }]; d.selected = null;
  }

  function adapter(no) { return { revision: revision(no), mission: (base, p) => mission(base, p, no), draft: p => draft(p, no),
    source, compile, assess, record: (p, attempt) => record(p, attempt, no), reconcile: p => { p.mastered = E().stateGate(p, revision(no)).mastered; },
    render: (m, p, context) => root.CodeQuestAlgorithmLessonUI.render(m, p, context),
    builder: (m, p, context) => root.CodeQuestAlgorithmLessonUI.builder(m, p, context),
    edit: (m, p, input) => edit(m, p, no, input),
    feedback(m, p, attempt) { if (!attempt.success) return attempt.failure; if (p.mastered) return `第 ${no} 课已通过独立迁移。`; return m.early.independent ? "换题验证完成。" : "构造完成；继续换题独立验证。"; },
    reference: (m, p) => reference(m, p, no) }; }

  root.CodeQuestAlgorithmLessons = { definitions, explanations, revision, mission, draft, source, compile, assess, neighborIds, routeCost, minRouteCost, graphPathCost, graphMinCost, greedyRoute };
  for (let no = 33; no <= 48; no += 1) root.CodeQuestStructuredLessons.register(no, adapter(no));
})(typeof globalThis !== "undefined" ? globalThis : window);

// 无头冒烟测试：用 Node 跑一遍 index.html 里的脚本，模拟建造/播种/收获/补货/收银/雇佣/扩地/桥/人行道/工厂/灰色产业/地形改造/多存档，捕获运行时错误
import fs from 'node:fs';
const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const js = html.match(/<script>([\s\S]*)<\/script>/)[1];

const noop = () => {};
const ctxProxy = new Proxy(function(){}, { get: (t,k)=> k===Symbol.toPrimitive?()=>0:ctxProxy, apply: ()=>ctxProxy, set: () => true });   // any canvas call returns the proxy again: chainable, assignable, numeric 0
const el = () => new Proxy({ style: {}, firstElementChild: { style: {} }, options: [] },
  { get: (t, k) => (k in t ? t[k] : (k === 'getContext' ? () => ctxProxy : noop)), set: () => true });
const store = {};
globalThis.localStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
globalThis.window = { innerWidth: 1400, innerHeight: 900, devicePixelRatio: 1, addEventListener: noop };
globalThis.document = { getElementById: el, createElement: el };
globalThis.requestAnimationFrame = noop;
globalThis.confirm = () => true;
globalThis.location = { hash: '', search: '', reload: noop };
globalThis.URLSearchParams = URLSearchParams;

const fn = new Function(js + '\nreturn { S: () => S, draw, select, renderPanel, renderTech, TECHS, BRANCHES, researchMs, researchCost, build, plant, harvest, plow, prodStart, prodCollect, prodStatus, prodPanel, hire, buyChunk, canPlace, population, save, DEFS, CROP, nextExpansion, growMs, chunkAdjacent, isOwned, rebuildOcc, drawStructure, shopBonus, roadConnected, terrainAt, terrainRaw, hasBridge, isRoad, isPath, inTab, ROTATABLE, expansionFor, terraform, chunkLandFactor, TX, TY, SCX, SCY, MAP_CFG, START_OWNED, minZoom, cam, camTile, setCamTile, clampCam, structAt, genMaxSave, wilted, collectBulk, bulkReady, bulkItems, bridgeDef, renderTech, sciStart, finalizeResearch, sciAvailable, shopProfitMul, eff, invalidate, cropMax, wiltAt, costOf, rentOf, goodsOut, factoryCash, portGoodsOf, terraCost, shopCycleMs, fsFileName, exportSlot, importFile, hiredCivicCount, bulkCdMs, sellPrice, get, setSkipRail: v=>{skipRail=v;}, UI, VI, UC, VC, RAIL_Y, houseBonus, crowdBonus, roadAdjacent, nearBonus, popOf, popAuraAt, auraOK, prodPayout, summary, statusIcon, auraNear, rectGap, saveToSlot, loadSlot, slotInfo, chunkIdx, resetCity };');
const G = fn();

let S = G.S();
let failed = 0;
const assert = (c, m) => { if (!c) { failed++; console.error('FAIL:', m); } else console.log('ok  :', m); };
const last = () => S.structures.at(-1);
// 测试里的坐标沿用 144 地图的绝对值（初始城区 48..95，中心 72），按实际地图尺寸平移
const DX = G.SCX - 72, DY = G.SCY - 72;
const A = (x, y) => [x + DX, y + DY];
// 机制场景在小型测试城区布置后期建筑，解锁条件在独立场景验证。
function placeScenarioBuilding(id, x, y) {
  const def = G.get(id);
  const populationRequirement = def.popReq;
  def.popReq = 0;
  try { return G.build(id, x, y); }
  finally { def.popReq = populationRequirement; }
}
const B = (id, x, y) => assert(placeScenarioBuilding(id, ...A(x, y)) === true, `build ${id} at ${x},${y}`);

function addCapacityFixtures(model, count) {
  const { w, h } = G.get(model.id);
  // 初始城区东南角留给容量夹具，远离测试中的街区和 (90,90) 的地形改造格。
  for (let y = 76; y + h <= 96 && count > 0; y += h + 1) {
    for (let x = 48; x + w <= 89 && count > 0; x += w) {
      const [gx, gy] = A(x, y);
      if (!G.canPlace(model.id, gx, gy) || !G.canPlace('road', gx, gy - 1)) continue;
      S.structures.push({ id: 'road', x: gx, y: gy - 1, t: Date.now() }, { ...model, x: gx, y: gy });
      G.rebuildOcc();
      count--;
    }
  }
  assert(count === 0, 'all capacity fixtures fit on unused owned land');
}

// 地图配置与初始地块
assert(G.MAP_CFG === '12x12' && G.TX === 288 && G.TY === 288, 'default map 12x12 chunks = 288x288 tiles');
const scx = G.SCX, scy = G.SCY; const c0 = scx - 24, c1 = scx + 23;
assert(scx === 144 && scy === 144, 'start area centred on (144,144)');
const ownedStart = G.START_OWNED.slice().sort((a, b) => a - b);
assert(ownedStart.length === 4 && G.isOwned(c0, c0) && G.isOwned(c1, c1) && G.isOwned(c0 + 23, c1) && G.isOwned(c1, c0 + 23) && !G.isOwned(c0 - 1, c0) && !G.isOwned(c0, c0 - 1) && !G.isOwned(c1 + 1, c1), 'the 4 start chunks form one solid centred square');
assert(S.owned.length === 4 && S.map === '12x12' && S.terr && Object.keys(S.terr).length === 0, 'fresh state: 4 chunks, no terrain edits (basic start is the default)');
const [fx, fy] = A(5, 5);
assert(G.canPlace('road', fx, fy) === false, 'cannot build outside owned land');
assert(G.nextExpansion().cost === 1000 && G.nextExpansion().pop === 20, 'first expansion: 1000元, pop 20');
const SC0 = Math.floor(scx / 24) - 1, SR0 = Math.floor(scy / 24) - 1;  // 起始块列/行

// 镜头：任何缩放下视口都落在地图内（看不到世界边界）
G.cam.s = 0.3; G.setCamTile(5, 5); G.clampCam(); let [ccx, ccy] = G.camTile();
assert(Math.abs(ccx + ccy - G.UC) <= G.UI - 1 && Math.abs(ccx - ccy - G.VC) <= G.VI - 1 && G.cam.s >= G.minZoom(), 'camera pulled inside the island at a far zoom');
G.cam.s = 0.05; G.clampCam(); assert(G.cam.s >= G.minZoom(), 'zooming out below the coverage limit is blocked');
G.cam.s = 0.5; G.setCamTile(5000, 5000); G.clampCam(); [ccx, ccy] = G.camTile();
assert(Math.abs(ccx + ccy - G.UC) <= G.UI && Math.abs(ccx - ccy - G.VC) <= G.VI, 'camera clamped at the island edge');

S.cash = 10000000; // 其余测试不受建造价格调整的资金限制
for (let i = 49; i <= 60; i++) B('road', i, 49);
for (let i = 49; i <= 60; i++) B('road', i, 54);
const RX = 49, RY = 49;   // （144 坐标系）roads row y=49 / 54, x=49..60
{ const [x, y] = A(RX, RY); assert(G.canPlace('road', x, y) === false, 'overlap rejected'); }
assert(G.build('house2', ...A(RX, RY + 2)) === false && G.build('shop2', ...A(RX, RY + 2)) === false, 'population-gated items blocked at pop 0');
B('house1', 66, 66);                      // 孤立房子
assert(G.roadConnected(last()) === false, 'house w/o road is not connected');
assert(G.population().pop === 0, 'unconnected house gives no pop');
for (let i = RX; i <= RX + 4; i++) B('house1', i, RY - 1);   // 5 栋 → 人口 50
assert(G.population().pop === 50 && G.population().cap === 50, 'pop reached cap 50');
assert(G.build('house1', ...A(RX + 5, RY - 1)) === false, 'house blocked at population cap');

S.cash = 10000000;
B('civic1', RX + 12, RY);                                 // 邮局，挨着马路
assert(G.population().cap === 50, 'civic does not count before hiring');
const cashA = S.cash; G.hire(last());
assert(last().hired === true && S.cash === cashA - 100, 'hire 邮局 costs 100元');
assert(G.population().cap === 100, 'cap raised to 100 after hiring');
for (let i = RX + 5; i <= RX + 9; i++) B('house1', i, RY - 1);   // 再 5 栋 → 人口 100
assert(G.population().pop === 100, 'pop 100 (capped)');
assert(G.build('house1', ...A(RX + 10, RY - 1)) === false, 'house blocked again at cap 100');

B('civic2', RX + 5, RY + 1); G.hire(last());
assert(G.population().cap === 110, '消防站 adds 10 capacity');
addCapacityFixtures(last(), 9);
assert(G.population().cap === 200, 'fixture capacity 200');
for (let i = RX; i <= RX + 4; i++) B('house1', i, RY + 1);
for (let i = RX + 7; i <= RX + 11; i++) B('house1', i, RY + 1);
assert(G.population().pop === 200, 'pop 200 (capped)');
B('civic3', RX + 7, RY + 3);  G.hire(last());           // 学校 → 上限 450
assert(G.population().cap === 450, 'cap 450 after 学校');
B('house3', RX + 2, RY + 3);                            // 单元楼 +60
B('house4', RX, RY + 3);                                 // 小高层 +150
assert(G.population().pop === 410, `pop 410 without school population aura [got ${G.population().pop}]`);
B('civic4', RX + 9, RY + 6);                             // 医院 挨着马路
G.hire(last());
assert(G.population().cap === 475, '医院 adds 25 capacity');
addCapacityFixtures(last(), 19);
assert(G.population().cap === 950, 'fixture capacity 950');
B('house5', RX, RY + 6);                                 // 高层住宅 +500
assert(G.population().pop === 910, `pop 910 with school rent aura [got ${G.population().pop}]`);
S.owned.push(Math.floor(G.RAIL_Y / 24) * 12 + Math.floor((scx + 20) / 24)); G.rebuildOcc(); assert(G.build('station', scx + 20, G.RAIL_Y - 3) === true, 'station built next to the rail');   // 火车站：紧邻岛南铁路（湾东岸）
const st = last(); assert(st.state === 'loading', 'station loading'); assert(G.build('station', scx + 20, G.RAIL_Y + 2) === false, 'station away from the rail is rejected');
st.t -= 60 * 60000; const g0 = S.goods; G.prodCollect(st);
assert(S.goods === g0 + G.portGoodsOf(G.DEFS.station) && st.state === 'loading', 'station delivered its goods (100 × 物流 × 雇佣邮局)');
assert(G.build('dock', ...A(66, 66)) === false, 'dock on land is rejected');
B('statue', RX - 1, RY + 1);

B('farm', 66, 56);
const farm = last();
const cash0 = S.cash;
G.plant(farm, 100); assert(farm.invest === 100 && S.cash === cash0 - 100, 'invest 100元');
assert(G.growMs(100) === 100 * 30000, 'growth 50 min for 100元');
G.plant(farm, 999); assert(farm.invest === 100 && S.cash === cash0 - 100, 'cannot replant while growing');
const g1 = S.goods; farm.t -= 60 * 60000; G.harvest(farm); assert(S.goods === g1 + 200, 'harvest 200 goods (1元=2货物)');
farm.t -= 60 * 60000;

B('shop1', RX - 1, RY);                                  // 早餐店，雕像在隔壁
const shop = last(); assert(shop.state === 'empty', 'shop empty');
assert(G.shopBonus(shop) === 3, 'statue next to shop gives +3%');
G.prodStart(shop); assert(shop.state === 'stocked', 'stocked');
shop.t -= 3 * 60000; const cash1 = S.cash; G.prodCollect(shop);
assert(shop.state === 'empty' && S.cash === cash1 + 31, 'collected 31元 (30 + 3% bonus)');
const h = S.structures.find(s => s.id === 'house1' && s.x === RX + DX && s.y === RY - 1 + DY);
h.t -= 10 * 60000; const cash2 = S.cash; G.prodCollect(h); assert(S.cash === cash2 + 10, 'rent 10元');

// 扩地：整块全价（水面也算地块）
const chunksBefore = S.owned.length;
const adjChunk = [SC0 - 1, SR0], farChunk = [0, 5], diagChunk = [SC0 - 1, SR0 - 1], northChunk = [SC0, SR0 - 1];
assert(G.chunkAdjacent(...adjChunk) && G.chunkAdjacent(...northChunk) && !G.chunkAdjacent(0, 0), `land all around the city`);
G.buyChunk({ chunk: true, cx: 0, cy: 0 }); assert(S.owned.length === chunksBefore, 'non-adjacent chunk rejected');
const eFull = G.expansionFor(...adjChunk), eSea = G.expansionFor(...farChunk), fCorner = G.chunkLandFactor(...farChunk), fOut = G.chunkLandFactor(0, 0);
assert(G.chunkLandFactor(...adjChunk) === 1 && fCorner > 0 && fCorner < 1 && eSea.cost === eFull.cost && fOut === 0, 'partial chunks cost the same; outside chunks have no land');
const cash3 = S.cash;
G.buyChunk({ chunk: true, cx: adjChunk[0], cy: adjChunk[1] }); assert(S.owned.length === chunksBefore + 1, 'expansion bought');
assert(S.cash === cash3 - eFull.cost && S.exp === 1, 'expansion cost matches quote');
{ const [x, y] = A(24, 52); assert(G.isOwned(x, y) && G.canPlace('road', ...A(25, 53)), 'new chunk is buildable'); }
assert(G.nextExpansion().cost === 2000 && G.nextExpansion().pop > 20, 'second expansion costs 2000元 and requires more population');
const popNow = G.population().pop; S.exp = G.TX / 24 * (G.TY / 24);
assert(G.nextExpansion().pop === 10000, 'late expansion reaches the 10000 population limit');
const ownedNow = S.owned.length; G.buyChunk({ chunk: true, cx: northChunk[0], cy: northChunk[1] });
assert(S.owned.length === ownedNow && G.nextExpansion().pop > popNow, 'expansion blocked by population threshold');
S.exp = 1;
S.cash = 100; G.buyChunk({ chunk: true, cx: northChunk[0], cy: northChunk[1] }); assert(S.owned.length === ownedNow, 'expansion blocked by cash'); S.cash = 10000000;

// 地形：噪声生成的江（正好 4 格宽）、东海、西南海湾
{ const [x, y] = A(60, 60); assert(G.terrainAt(x, y) === 0 && G.terrainAt(scx - 40, scy + 20) === 2 && G.terrainAt(scx - 60, scy + 20) === 0 && G.terrainAt(scx - 20, scy + 20) === 0, 'city is land; a small lake south-west, land 20 tiles away'); }
let allLand = true; for (let y = c0; y <= c1 && allLand; y++) for (let x = c0; x <= c1; x++) if (G.terrainAt(x, y) !== 0) { allLand = false; break; }
assert(allLand, 'starting area has no water at all (only small lakes nearby, no big bay)');
const rvy = scy - 18; let bx = scx + 12; while (G.terrainAt(bx, rvy) === 0) bx++;
assert(G.terrainAt(bx - 1, rvy) === 0 && G.terrainAt(bx, rvy) === 1 && G.terrainAt(bx + 1, rvy) === 1 && G.terrainAt(bx + 2, rvy) === 2 && G.terrainAt(bx + 3, rvy) === 2 && G.terrainAt(bx + 4, rvy) === 1 && G.terrainAt(bx + 5, rvy) === 1 && G.terrainAt(bx + 6, rvy) === 0, `river is exactly 6 tiles wide at y=${rvy} (x=${bx})`);
assert(G.terrainAt(scx + 120, scy) === 2 && G.terrainAt(0, 0) === 2, 'fixed ocean is deep water; outside the island is sea');
let sx = -1, sy = -1; for (let y = scy - 8; y <= scy + 8 && sx < 0; y++) for (let x = scx + 58; x <= scx + 100; x++) { let ok = G.terrainAt(x - 1, y) === 0; for (let a = 0; a < 3 && ok; a++) for (let b = 0; b < 3; b++) if (G.terrainAt(x + a, y + b) !== 1) { ok = false; break; } if (ok) { sx = x; sy = y; break; } }
assert(sx > 0, 'ocean has a 3x3 shallow spot for a dock next to land');
assert(G.terrainAt(scx, G.RAIL_Y) === 3 && G.terrainAt(scx + 100, G.RAIL_Y) !== 3, 'railway runs east-west and stops before the ocean');
let railWater = []; for (let x = 0; x < G.TX; x++) if (G.terrainAt(x, G.RAIL_Y) === 3) { G.setSkipRail(true); const w = G.terrainRaw(x + 0.5, G.RAIL_Y + 0.5) > 0; G.setSkipRail(false); if (w) railWater.push(x); }
const crv = Math.floor(rvy / 24), rcx = Math.floor(bx / 24);
S.owned.push(crv * 12 + rcx, crv * 12 + rcx + 1, crv * 12 + rcx + 2, Math.floor(sy / 24) * 12 + Math.floor(sx / 24), Math.floor(G.RAIL_Y / 24) * 12 + 6); G.rebuildOcc();
assert(G.canPlace('road', bx + 1, rvy) === false && G.canPlace('house1', sx, 20) === false, 'cannot build on water');
assert(G.canPlace('dock', sx, sy) === true, 'dock fits on 3x3 shallow ocean water');
assert(G.canPlace('bridge', bx - 1, rvy) === true, 'bridge 6 long: land ends + 4 water fits');
assert(G.canPlace('bridge', bx, rvy) === false && G.canPlace('bridge', bx - 2, rvy) === false && G.canPlace('bridge', bx + 1, rvy) === false && G.canPlace('road', scx, G.RAIL_Y), 'bridge ends must be land, middle water; roads may cross the rail (level crossing)');
assert(G.canPlace('house1', scx, G.RAIL_Y) === false && G.terraform(scx, G.RAIL_Y, 'flood') !== null, 'nothing can be built or terraformed on the rail');
const ownedB = S.owned.length;
G.buyChunk({ chunk: true, cx: rcx + 1, cy: crv - 1 }); assert(S.owned.length === ownedB && !G.hasBridge(), '滨海新区 expansion blocked before a bridge exists');
assert(G.build('road', bx - 2, rvy) && G.build('road', bx + 7, rvy), 'roads on both banks');
assert(G.build('bridge', bx - 1, rvy) === true, 'bridge built');
assert(G.hasBridge() && G.isRoad(bx + 1, rvy), 'bridge counts as road');
assert(G.roadConnected({ id: 'house1', x: bx + 8, y: rvy }) === true, 'roads reach the east bank through the bridge');
S.exp = 1; G.buyChunk({ chunk: true, cx: rcx + 1, cy: crv - 1 }); assert(S.owned.length === ownedB + 1, 'expansion across the river allowed after bridge');
S.cash = 10000000;

// 填海造陆 / 退陆还水
{ const [x, y] = A(5, 5); assert(G.terraform(x, y, 'flood') !== null, 'terraforming outside owned land rejected'); }
{ const [x, y] = A(RX, RY); assert(G.terraform(x, y, 'flood') !== null, 'cannot terraform under a road'); }
{ const [x, y] = A(90, 90); assert(G.terrainAt(x, y) === 0, 'test tile is land');
let cT = S.cash; assert(G.terraform(x, y, 'flood') === null && G.terrainAt(x, y) === 1 && S.cash === cT - 150, 'land → shallow costs 150');
assert(G.terraform(x, y, 'flood') === null && G.terrainAt(x, y) === 2, 'shallow → deep');
assert(G.terraform(x, y, 'reclaim') !== null, 'deep water cannot be reclaimed');
assert(G.terraform(x + 1, y, 'flood') === null && G.terrainAt(x + 1, y) === 1, 'second tile → shallow');
cT = S.cash; assert(G.terraform(x + 1, y, 'reclaim') === null && G.terrainAt(x + 1, y) === 0 && S.cash === cT - 150, 'shallow → land costs 150');
assert(Object.keys(S.terr).length === 2, 'terrain edits stored'); }
{ const [ox, oy] = [scx + 100, scy]; assert(G.terrainAt(ox, oy) === 2 && G.terraform(ox, oy + 1, 'reclaim') !== null, 'ocean region cannot be terraformed'); }

// 人行道
B('road', 76, 57); B('walk', 75, 57); B('walk', 74, 57); B('house1', 73, 57);
{ const [x, y] = A(74, 57); assert(G.isPath(x, y) && G.roadConnected({ id: 'house1', x: x - 1, y }), 'sidewalk chain connects a house to the road'); }
B('walk', 66, 72); { const [x, y] = A(66, 72); assert(!G.isPath(x, y), 'lone sidewalk is not connected'); }
assert(G.population().pop === 920, `house via sidewalk counts pop (+10) [got ${G.population().pop}]`);

// 工厂
B('road', 89, 62); B('factory1', 89, 63);
const fac = last(); assert(fac.state === 'idle', 'factory idle after build');
const gF = S.goods, cF = S.cash; G.prodStart(fac);
assert(fac.state === 'working' && S.goods === gF - 30 && S.cash === cF - 50, 'factory consumes 30 goods + 50元 to start');
G.prodStart(fac); assert(S.goods === gF - 30, 'cannot start twice');
fac.t -= 11 * 60000; const gF2 = S.goods; G.prodCollect(fac); assert(S.goods === gF2 + 195 && fac.state === 'idle', 'factory delivers 195 goods');
B('factory1', 94, 63); assert(last().state === 'idle', 'factory without road can be built (warning)');
assert((() => { const f = last(), g = S.goods, c = S.cash; G.prodStart(f); return f.state === 'idle' && S.goods === g && S.cash === c; })(), 'factory without road cannot start');

// 灰色产业
B('road', 92, 61); B('grey1', 92, 62);
assert(G.population().cap === 950 && G.population().pop === 910, `小作坊 drains 10 actual population, cap untouched [got ${G.population().pop}]`);
const gG = S.goods; G.prodStart(last()); assert(S.goods === gG - 10, 'grey consumes only 10 goods');
last().t -= 9 * 60000; const cG2 = S.cash; G.prodCollect(last()); assert(S.cash === cG2 + 200 && last().state === 'empty', 'grey pays 200元');
{ const n = S.structures.length; S.structures.push({ id: 'road', x: 91, y: 64, t: Date.now() }); G.rebuildOcc();
  for (let i = 0; i < 16; i++) S.structures.push({ id: 'grey3', x: 92, y: 64, t: Date.now(), state: 'empty' });   // 10 + 16×500 = 8010 惩罚 > 920 住户口径
  assert(G.population().pop === 0 && G.population().cap === 950, 'grey population drain floors at 0, cap unchanged');
  S.structures.length = n; G.rebuildOcc(); assert(G.population().pop === 910, `population restored after removing the greys [got ${G.population().pop}]`); }
{ const n = S.structures.length; S.structures.push({ id: 'road', x: 91 + DX, y: 66 + DY, t: Date.now() }); G.rebuildOcc(); for (let i = 0; i < 4; i++) S.structures.push({ id: 'house1', x: 92 + DX, y: 66 + DY, t: Date.now() });   // 住宅总口径 960 > 上限 950（显示人口 930 仍低于上限）
  assert(G.population().pop === 950 && G.build('house1', 75 + DX, 50 + DY) === false, `house blocked when the housing total (before grey drain) would exceed the cap [got ${G.population().pop}]`);
  S.structures.length = n; G.rebuildOcc(); assert(G.build('house1', 75 + DX, 50 + DY) === true, 'same spot buildable once the housing total is back under the cap'); }
assert(G.inTab('walk', 'base') && G.inTab('bridge', 'base') && G.inTab('decor', 'base') && G.inTab('terraform', 'special') && !G.inTab('terraform', 'base') && G.inTab('grey', 'grey') && !G.inTab('grey', 'special') && G.inTab('expand', 'special') && G.inTab('port', 'special') && G.inTab('civic', 'civic') && G.inTab('factory', 'factory') && !G.inTab('factory', 'civic') && !G.inTab('civic', 'factory'), 'tab grouping');

for (const [k, d] of Object.entries(G.DEFS)) {
  assert(d.w >= 1 && d.w <= 8 && d.h >= 1 && d.h <= 8, `footprint of ${k} is small (w=${d.w}, h=${d.h})`);
  assert(!d.style || !['house', 'apt', 'shop', 'civic', 'tower'].includes(d.style) || d.ht >= 20, `height key of ${k} uses ht (${d.ht})`);
  for (const rot of [0, 1, 2, 3]) G.drawStructure({ id: k, x: 3, y: 3, t: Date.now(), state: 'empty', hired: false, invest: 100, rot }, false);
}
console.log('ok  : every building type draws in all 4 rotations without throwing');
{ for (const id in G.DEFS) { const st = { id, x: 3, y: 3, t: Date.now(), state: 'empty', hired: false, invest: 0, rot: 0 };
    const tx = G.summary(st); assert(typeof tx === 'string' && (tx.length > 0 || ['expand','terraform','farm'].includes(G.DEFS[id].cat)), 'summary(' + id + ') is non-empty for buildings');
    G.statusIcon(st, Date.now(), 0, () => 0); }
  console.log('ok  : summary / statusIcon run for every building type'); }
{ G.draw(); assert(true, 'draw() runs end to end without throwing'); for (const s of S.structures.slice(-8)) { G.select(s); G.renderPanel(); } assert(true, 'side panel renders for producers / civics without throwing'); G.select(null); }
assert(G.ROTATABLE.length === 6 && G.DEFS.bridge.cat === 'bridge' && G.DEFS.factory1.outGoods > G.DEFS.factory1.inGoods, 'rotatable set (6 styles; the TV tower is symmetric and not rotatable), bridge & factory definitions');
assert(G.DEFS.light.cat === 'decor' && G.DEFS.light.bonus === 1 && G.inTab('decor','base'), '红绿灯 is a decor (+1%) in the 城建 tab');
assert(!('level' in S) && !('xp' in S) && !G.CROPS && !Object.values(G.DEFS).some(d => 'lvl' in d || 'xp' in d), 'no level/xp system anywhere');

// 金坷垃、国税局、60% 回收、任意长度/方向的桥
assert(G.sellPrice(shop) === Math.round(G.costOf(G.DEFS.shop1)*0.6), 'demolishing refunds 60% of current price');
B('farm', 92, 66); const ff = last(); const cFert = S.cash; G.plant(ff, 100, true); assert(ff.invest === 100 && ff.fert === true && Math.abs(S.cash - (cFert - 110)) < 1e-6, '金坷垃 costs +10% of seed price');
ff.t -= 1000 * 60000; assert(G.wilted(ff) === false, 'fertilized crop never withers');
G.harvest(ff); G.plant(ff, 100, false); ff.t -= 1000 * 60000; assert(G.wilted(ff) === true, 'unfertilized crop withers after 2x grow time'); G.plow(ff);
// 国税局 = 商业部门：一键征税；冷却随已雇佣市政缩短（有快速征税科技时再缩短）
B('road', RX + 12, RY + 2); B('tax', RX + 12, RY + 3); const tax = last(); assert(G.get(tax.id).dept === 'shop', '国税局 built (商业部门)');
G.hire(tax); assert(tax.hired && G.hiredCivicCount() >= 3, '国税局 hired');
const shopsReady = S.structures.filter(s => ['shop','grey'].includes(G.get(s.id).cat)); for (const s of shopsReady) { s.state = 'stocked'; s.t = Date.now() - 1e9; }
tax.taxT = 0; assert(G.bulkReady(tax), 'tax ready immediately after hiring'); const cTax = S.cash; G.collectBulk(tax);
assert(S.cash > cTax && shopsReady.every(s => s.state === 'empty'), '一键征税 collects every ready shop'); assert(!G.bulkReady(tax), 'tax on cooldown after collecting'); G.collectBulk(tax); assert(!G.bulkReady(tax), 'second collect during cooldown is ignored');
assert(G.bulkCdMs(tax) === 1800000 && G.bulkCdMs(tax) >= 60000, 'bulk cooldown starts at 30 minutes');
const bid8 = G.bridgeDef(8, true), bid7 = G.bridgeDef(7, true), bidv = G.bridgeDef(8, false);
assert(G.DEFS[bid8] === undefined && G.get(bid8).w === 8 && G.get(bid8).cost === 3000 && G.get(bidv).h === 8, 'bridges of any length/direction get defs on demand (375元/格)');
{ const y2 = rvy + 3; let bx2 = scx + 12; while (G.terrainAt(bx2, y2) === 0) bx2++; assert(G.canPlace(bid8, bx2 - 1, y2) === true && G.canPlace(bid7, bx2 - 1, y2) === false && G.canPlace(bidv, bx2 - 1, y2) === false, 'only a bridge of the right length and direction spans the river'); }

// 科技树：在大学研究，部门建筑许可分支；每支同时研究一项、各支并行；费用 = 档位 ×(级数+1)，时间 10 分 ×(级数+1)
assert(G.sciStart('growSpeed') === false, 'research needs a 大学');
B('road', RX + 12, RY + 6); B('agri', RX + 12, RY + 7); const ag = last(); assert(G.get(ag.id).dept === 'farm', '农业局 built next to a road (农业部门)');
B('road', RX + 16, RY + 6); B('univ', RX + 14, RY + 7); const ins = last(); assert(G.get(ins.id).sci === true, '大学 built');
assert(G.sciStart('growSpeed') === false, '大学 must be hired before research'); G.hire(ins);
assert(G.BRANCHES.length === 5 && G.TECHS.sciSpeed.br === 'sci' && G.TECHS.sciCost.br === 'sci', 'science branch is licensed by the univ itself');
{ const c0 = G.researchCost('sciSpeed'), m0 = G.researchMs('rent'), cS = S.cash; assert(G.sciStart('sciSpeed') === true && S.cash === cS - c0 && S.tech.end.sciSpeed > 0, '研究方法 started at the univ (80000元, tier 1)'); S.tech.end.sciSpeed = 0;
  S.tech.lv.sciSpeed = 1; S.tech.lv.sciCost = 1; G.invalidate(); assert(c0 - 8000 === G.researchCost('rent') && m0 - 60000 === G.researchMs('rent'), '科研 Lv1: research cost -10%, time -10%'); delete S.tech.lv.sciSpeed; delete S.tech.lv.sciCost; G.invalidate(); }
assert(G.sciStart('growSpeed') === false, 'farm tech needs 农业局 built + hired'); G.hire(ag);
assert(G.sciStart('growSpeed') === false, 'tier-2 tech is locked until its prerequisite (增产 Lv1)');
const cashS = S.cash; assert(G.sciStart('farmYield') === true && S.cash === cashS - 80000 && S.tech.end.farmYield > Date.now(), '增产 Lv1 started at the 大学 (80000元, 10 min)');
assert(G.sciStart('growSpeed') === false && G.sciStart('cropRot') === false, 'same branch cannot research twice');
const cashS2 = S.cash; assert(G.sciStart('shopProfit') === true && S.cash === cashS2 - 80000 && S.tech.end.shopProfit > Date.now(), '商业 branch (国税局) researches in parallel');
assert(G.sciStart('lean') === false && G.sciStart('rent') === false, '工业 / 民生 branches need 工业局 / 民政局');
assert(G.growMs(100) === 100 * 30000, 'effect only applies after research completes');
S.tech.end.farmYield = Date.now() - 1; S.tech.end.shopProfit = Date.now() - 1; G.finalizeResearch();
assert(S.tech.lv.farmYield === 1 && S.tech.lv.shopProfit === 1 && Math.abs(G.shopProfitMul() - 1.1) < 1e-9, '研究完成：增产 Lv1, 商业利润 Lv1 (+10%)');
const cashR = S.cash; assert(G.sciStart('growSpeed') === true && S.cash === cashR - 80000 && G.growMs(100) === 100 * 30000, '生长提速 Lv1 started once 增产 Lv1 is done (80000, tier 1)'); S.tech.end.growSpeed = Date.now() - 1; G.finalizeResearch();
assert(G.growMs(100) === Math.round(100 * 30000 * 0.9), '生长提速 Lv1 = -10% growth time');
const cashD = S.cash; assert(G.sciStart('decor') === true && S.cash === cashD - 150000, 'tier-2 tech costs 150000 ×(级数+1)'); S.tech.end.decor = Date.now() - 1; G.finalizeResearch();
assert(Math.abs(G.eff('decor') - 0.1) < 1e-9 && Math.abs(G.shopBonus(shop) - 3 * 1.1) < 1e-9, `装饰学 Lv1: decor bonus ×1.1 (got ${G.shopBonus(shop)}, eff ${G.eff('decor')})`);
assert(G.sciStart('nope') === false, 'unknown tech id is refused');
S.tech.lv.seed = 1; S.tech.lv.cropRot = 1; G.invalidate(); assert(G.cropMax() === 300 && G.wiltAt() === 3, '良种: crop cap 200 → 300; 轮作: wilts at 3×');
G.build('farm', RX + 20, RY + 20); const f2 = last(); G.plant(f2, 100, false); f2.t -= 1e9; const gBefore = S.goods; G.harvest(f2); assert(S.goods === gBefore + 220, '增产 Lv1: 100元 → 220 goods (+10%)');
G.plant(f2, 100, false); f2.t = Date.now() - 2.5 * G.growMs(100); assert(G.wilted(f2) === false, '轮作: crop still alive at 2.5×'); f2.t = Date.now() - 3.5 * G.growMs(100); assert(G.wilted(f2) === true, '轮作: withers after 3×'); G.plow(f2);
S.tech.lv.farmYield = 3; G.invalidate(); assert(G.sciStart('farmYield') === false, 'maxed tech cannot be researched further');
assert(S.structures.filter(s => s.id === 'agri').length === 1, 'one 农业局');
G.renderTech(); assert(true, 'tech panel renders without throwing');
// 其余分支效果：房租 / 市政上限 / 造价 / 黑产惩罚 / 工厂 / 运输 / 地形 / 商店周期 / 征税冷却
S.tech.lv.rent = 1; S.tech.lv.community = 1; S.tech.lv.standard = 1; S.tech.lv.sanitize = 1; S.tech.lv.lean = 1; S.tech.lv.logistics = 1; S.tech.lv.reclaim = 1; S.tech.lv.auto = 1; S.tech.lv.chain = 1; S.tech.lv.fastTax = 1; G.invalidate();
h.t -= 10 * 60000; const cR = S.cash; G.prodCollect(h); assert(S.cash === cR + 11, '房租改革 Lv1: rent 10 → 11');
let capExp = 50; for (const s of S.structures) { const d = G.get(s.id); if (d.cat === 'civic' && s.hired && G.roadConnected(s)) capExp += Math.round(d.cap * 1.1); }
assert(G.population().cap === capExp, '社区营造 Lv1: civic cap +10%');
assert(G.costOf(G.DEFS.house1) === Math.round(G.DEFS.house1.cost*.95) && G.costOf(G.DEFS.road) === 10 && G.sellPrice(shop) === Math.round(G.costOf(G.DEFS.shop1)*.6), '标准化施工 discounts new construction, resale uses current price');
assert(G.eff('greyPenalty') === 0.1, '环卫整治 Lv1: grey penalty -10%');
assert(G.DEFS.grey4.popPenalty === 1000 && G.DEFS.grey4.cat === 'grey' && [G.DEFS.grey1, G.DEFS.grey2, G.DEFS.grey3, G.DEFS.grey4].map(d => d.popPenalty).join() === '10,100,500,1000', 'four grey tiers drain 10 / 100 / 500 / 1000 population');
{ S.cash=10000000; const pBefore = G.population().pop; B('road', 76, 50); B('grey4', 77, 50); assert(last().state === 'empty' && G.population().pop === Math.max(0, G.population().gross - 909), '地下赌场 built, drains 1000 (×0.9 with 环卫整治 Lv1; the new road also hooks up the test house)'); S.structures.splice(S.structures.indexOf(last()), 1); G.rebuildOcc(); }
const gI = S.goods, cI = S.cash; G.prodStart(fac); assert(S.cash === cI && S.goods === gI - 30 && fac.state === 'working', '自动化: starting a factory costs no cash');
fac.t -= 11 * 60000; const gI2 = S.goods; G.prodCollect(fac); assert(S.goods === gI2 + Math.round(195 * (1 + G.eff('factoryOut')) * (1 + G.nearBonus(fac))) && G.nearBonus(fac) === 0.15, '精益生产 Lv1 (+10%) and 食品厂 next to a farm (+15%, 产业链)');
assert(G.portGoodsOf(G.DEFS.station) === 111 && G.terraCost(150) === 135, '物流 Lv1 (+10%) + 雇佣邮局 (+0.5%): station 100 → 111; 填海工程 Lv1: 150 → 135');
assert(G.shopCycleMs(G.DEFS.shop1) === Math.round(2 * 60000 * 0.9) && G.shopCycleMs(G.DEFS.grey1) === 8 * 60000, '连锁经营: shop cycle -10%, grey unchanged');
assert(G.bulkCdMs(tax) === 1680000, '快速征税 Lv1: bulk cooldown -2 min');
// 部门一键：民政局收房租、工业局领工厂产出、农业局收作物（需要建成 + 雇佣）
B('road', RX + 20, RY + 7); B('civb', RX + 20, RY + 8); const civb = last(); G.hire(civb); civb.taxT = 0;
h.t -= 10 * 60000; const cH = S.cash; G.collectBulk(civb); assert(S.cash > cH, '民政局 bulk-collects rent');
B('road', RX + 22, RY + 7); B('indb', RX + 22, RY + 8); const indb = last(); G.hire(indb); indb.taxT = 0; G.prodStart(fac); fac.t -= 11 * 60000; const gF3 = S.goods; G.collectBulk(indb); assert(S.goods > gF3 && fac.state === 'idle', '工业局 bulk-collects factory output');
B('road', 68, 56); G.plant(farm, 50, false); farm.t = Date.now() - G.growMs(50) * 1.5; ag.taxT = 0; const gF4 = S.goods; G.collectBulk(ag); assert(S.goods > gF4 && farm.invest === 0, '农业局 bulk-harvests ripe crops');
{ // 不临路的农田也能被农业局一键收获（与单块收获一致）
  let fx = -1, fy = -1; outer: for (let y = c0 + 1; y < c1; y++) for (let x = c0 + 1; x < c1; x++) {
    if (G.structAt(x, y) || G.isPath(x, y) || G.isPath(x - 1, y) || G.isPath(x + 1, y) || G.isPath(x, y - 1) || G.isPath(x, y + 1)) continue; fx = x; fy = y; break outer; }
  assert(fx > 0, 'found an owned land tile away from the road network');
  const n0 = S.structures.length; S.structures.push({ id: 'farm', x: fx, y: fy, t: Date.now() - G.growMs(100) * 1.5, invest: 100 }); G.rebuildOcc();
  assert(G.roadConnected(S.structures[n0]) === false && G.bulkItems('farm').some(o => o.x === fx && o.y === fy), 'a ripe farm without road access is included in 农业局 bulk harvest');
  S.structures.length = n0; G.rebuildOcc(); }
// 交通局：一键给全城空店补货、给闲置工厂开工（消耗库存货物和资金），然后进入冷却
B('traffic', 76, 58); const tf = last(); G.hire(tf); tf.taxT = 0;
{ const shopX = S.structures.find(s => s.id === 'shop1' && s.state === 'empty' && G.roadConnected(s)), facX = S.structures.find(s => s.id === 'factory1' && s.state === 'idle' && G.roadConnected(s));
  const g0 = S.goods, c0 = S.cash; G.collectBulk(tf);
  assert(shopX.state === 'stocked' && facX.state === 'working' && S.goods < g0 && S.cash <= c0 && !G.bulkReady(tf), '交通局: one click stocks idle shops and starts idle factories, then goes on cooldown'); }
// 新建筑 + 位置加成（结算时现算，不存快照）：装饰给住宅房租加成、娱乐建筑营业中的光环、菜市场客流、警局 / 电站的市政被动、花园别墅
{ S.cash = 10000000;
  for (let i = 29; i <= 37; i++) B('road', i, 60);   // 一条东西向路：x=29..37, y=60（144 坐标系）
  B('house1', 30, 59); const hN = last(); const rent = G.rentOf(G.DEFS.house1);
  assert(G.houseBonus(hN) === 0 && G.prodPayout(hN).cash === rent, 'new house: no rent bonus');
  B('tree', 29, 59); assert(G.houseBonus(hN) === 1 && G.prodPayout(hN).cash === Math.round(rent * 1.01), 'a tree within 2 tiles: house rent +1% (computed at payout time)');
  B('cinema', 31, 57); assert(G.houseBonus(hN) === 1, 'cinema that is not stocked gives no aura');
  assert(G.prodStart(last()) === true && G.houseBonus(hN) === 11, 'stocked cinema within 3 tiles: +10% rent aura');
  B('ferris', 34, 57); assert(G.prodStart(last()) === true && G.houseBonus(hN) === 31, 'stocked ferris wheel within 4 tiles: +20% more');
  B('market', 31, 61); assert(G.crowdBonus(last()) === 1, '菜市场: 10 population within 3 tiles → +1% crowd bonus');
  { const m = last(), c1 = G.prodPayout(m).cash; assert(c1 === Math.round(220 * (1 + (G.shopBonus(m) + 1) / 100) * G.shopProfitMul()), 'market payout includes decor + crowd bonus'); }
  const gp0 = G.eff('greyPenalty'); B('police', 33, 61); const pol = last();
  assert(Math.abs(G.eff('greyPenalty') - gp0) < 1e-9, 'police station before hiring: no aura'); G.hire(pol);
  assert(Math.abs(G.eff('greyPenalty') - gp0) < 1e-9, 'hired 警察局 has no global grey penalty aura');
  for (let i = 25; i <= 27; i++) B('road', i, 60); B('power', 25, 61); const fo0 = G.eff('factoryOut'); G.hire(last());
  assert(Math.abs(G.eff('factoryOut') - fo0) < 1e-9 && G.goodsOut(G.DEFS.factory1) === Math.round(195 * (1 + fo0)), 'hired 电站 has no global factory aura');
  B('civic5', 25, 57); last().hired = true;   // 临时电视塔提高人口上限，好让测试城市达到机场的 1200 人口门槛
  for (let i = 38; i <= 40; i++) B('road', i, 62); B('house5', 38, 63); assert(G.population().pop >= 1200, 'test city population reaches 1200 for the airport');
  const h5aura = 0; B('villa', 43, 63); const v = last(); assert(G.houseBonus(v) === h5aura, `villa: only the neighbouring 高层住宅 aura (${h5aura}%) before any decor [got ${G.houseBonus(v)}]`); B('tree', 42, 63);
  assert(G.houseBonus(v) === h5aura + 5, `花园别墅: a decor within 2 tiles counts ×5 (+5%) [got ${G.houseBonus(v)}]`);
  assert(G.rectGap(0, 1, 0, 1, 3, 1, 0, 1) === 2 && G.rectGap(0, 1, 0, 1, 1, 1, 0, 1) === 0, 'rectGap counts empty tiles between footprints');
  B('shop0', 29, 58); B('apt1', 38, 57); B('windmill', 44, 57); B('road', 38, 60); B('road', 39, 60); B('airport', 40, 57);
  { const a = last(); assert(a.state === 'loading' && G.get('airport').w === 4, 'airport built (4×4, loading)'); a.t -= 200 * 60000; const gA = S.goods; G.prodCollect(a); assert(S.goods === gA + G.portGoodsOf(G.DEFS.airport), 'airport delivered 1000 goods (+20% with 物流 Lv1)'); }
  for (const [id, rot] of [['cinema', 1], ['ferris', 2], ['airport', 3], ['windmill', 0], ['villa', 1], ['police', 2], ['power', 3], ['market', 1], ['shop0', 0], ['apt1', 3]]) { G.drawStructure({ id, x: 3, y: 3, t: Date.now(), state: 'stocked', hired: true, invest: 100, rot }, false); }
  console.log('ok  : new buildings draw in every rotation without throwing'); }
// 第二批：高铁站 / 电子厂 / 联排别墅 / 火锅店 / 大学 / 体育馆 / 动物园 / 公园 / 公交站 / 垃圾处理厂
{ S.cash = 10000000; S.goods = 100000;
  // 高铁站：必须紧邻铁轨；45 分钟运来 500 货物（走 rail 标记，不再写死火车站）
  assert(placeScenarioBuilding('hstation', scx + 15, G.RAIL_Y - 2) === false, '高铁站 away from the rail is rejected');
  assert(placeScenarioBuilding('hstation', scx + 15, G.RAIL_Y - 4) === true, '高铁站 built next to the rail (4×4)');
  const hs = last(); hs.t -= 60 * 60000; { const g = S.goods; G.prodCollect(hs); assert(S.goods === g + G.portGoodsOf(G.DEFS.hstation) && G.portGoodsOf(G.DEFS.hstation) > 500, '高铁站 delivered its goods (500 + 物流 Lv1)'); }
  for (let i = 81; i <= 88; i++) B('road', i, 58);
  B('townhouse', 81, 56); const th = last(); assert(th.rot !== undefined && G.roadConnected(th) && G.DEFS.townhouse.pop === 300 && G.DEFS.townhouse.rentMin === 10, '联排别墅 built next to a road (pop 300, rent 380 / 10 min)');
  B('hotpot', 84, 56); const hp = last(); { const g = S.goods; assert(G.prodStart(hp) && S.goods === g - 80, '火锅店 stocks for 80 goods'); hp.t -= 11 * 60000; const c = S.cash; G.prodCollect(hp); assert(S.cash > c && hp.state === 'empty', '火锅店 pays out after its cycle'); }
  B('univ', 86, 55); const un = last(); { const cap = G.population().cap, sp = G.eff('sciSpeed'), sc0 = G.eff('sciCost'); G.hire(un);
    assert(G.population().cap === cap + Math.round(300 * (1 + G.eff('civicCap'))) && Math.abs(G.eff('sciSpeed') - sp) < 1e-9 && Math.abs(G.eff('sciCost') - sc0) < 1e-9, '大学 hired: cap +300 (+社区营造), research available without global university aura'); }
  B('stadium', 81, 59); const sd = last(); B('factory4', 85, 59); const f4 = last();
  { const g = S.goods, c = S.cash; assert(f4.state === 'idle' && G.prodStart(f4) && S.goods === g - 400 && S.cash === c - G.factoryCash(G.DEFS.factory4) && G.factoryCash(G.DEFS.factory4) === 0, '电子厂 starts for 400 goods (cash waived by 自动化 Lv1)'); f4.t -= 61 * 60000; const g2 = S.goods; G.prodCollect(f4); assert(S.goods === g2 + G.goodsOut(G.DEFS.factory4, f4), '电子厂 delivers its output'); }
  B('shop1', 86, 63); const sh = last(); assert(G.shopBonus(sh) === 0, 'shop bonus is 0 before the 体育馆 opens');
  assert(G.prodStart(sd) === true && G.shopBonus(sh) === 0, 'stocked 体育馆 gives no shop-to-shop aura');
  for (let i = 80; i <= 89; i++) B('road', i, 67);
  B('zoo', 82, 63); const z = last(); B('house1', 87, 63); const zh = last();
  { const h0 = G.houseBonus(zh); assert(G.prodStart(z) === true && G.houseBonus(zh) === h0 + 25, '动物园 stocked: house within 6 tiles +25% rent'); }
  B('house1', 86, 68); const ph = last(); { const h0 = G.houseBonus(ph); B('park', 80, 68); assert(G.houseBonus(ph) === h0 + 8, '公园 within 4 tiles: house +8% rent'); }
  B('busstop', 90, 67); const bs = last(); B('house1', 91, 67); const bh = last();
  assert(G.roadAdjacent(bs) && G.houseBonus(bh) >= 4, '公交站 next to the road: house within 2 tiles +4%');
  B('busstop', 79, 68); assert(!G.roadAdjacent(last()), '公交站 away from the road is marked not adjacent');
  B('garbage', 88, 65); const gb = last(); { const h0 = G.houseBonus(bh), g0 = G.eff('greyPenalty'); G.hire(gb); assert(Math.abs(G.eff('greyPenalty') - g0) < 1e-9 && G.houseBonus(bh) === h0 - 10, '垃圾处理厂 has local -10% rent, no global grey aura'); }
  for (const s of [hs, th, hp, un, sd, f4, z, gb]) { G.select(s); G.renderPanel(); } G.select(null); console.log('ok  : second-batch buildings render their side panels without throwing'); }
  // 第三批：给中高阶建筑补的机制 —— 学区 / 产业链 / 营业中的全城光环
  { S.cash = 10000000; S.goods = 100000;
    const f4b = S.structures.find(s => s.id === 'factory4'); const p0 = G.population().pop; B('civic3', 88, 68); const sc = last(); G.hire(sc);   // 学校：3 格内两栋平房各 +10% → +2 人口
    assert(G.population().pop === p0 && G.DEFS.civic3.rentAura === 4 && !G.DEFS.civic3.popAura, 'school adds local rent rather than population');
    assert(Math.abs(G.nearBonus(f4b) - 0.15) < 1e-9 && G.goodsOut(G.DEFS.factory4, f4b) === Math.round(16000 * (1 + G.eff('factoryOut')) * 1.15), '电子厂 next to the 大学 (+10%) and the 食品厂 within 2 (+5%): 产业链 +15%');
    B('shop3', 86, 65); const bk = last(); { const c = G.eff('sciCost'); assert(G.prodStart(bk) && Math.abs(G.eff('sciCost') - (c + 0.005)) < 1e-9, `书店 stocked: global research cost -0.5% (c ${c} -> ${G.eff('sciCost')})`); }
    B('shop2', 80, 65); const tea = last(); { const c = G.eff('taxCd'); assert(G.prodStart(tea) && G.eff('taxCd') === c + 30000, '茶馆 stocked: department cooldown -30 s'); }
    B('grey1', 84, 68); const gr = last(); { const c = G.eff('buildCost'); assert(G.prodStart(gr) && Math.abs(G.eff('buildCost') - c) < 1e-9, `小作坊 has no global build cost aura (c ${c} -> ${G.eff('buildCost')})`); }
    assert(G.DEFS.station.shopAura === 8 && G.DEFS.airport.aura.sciSpeed === 0.01 && !G.DEFS.civic5.aura && G.DEFS.factory1.near[0][0] === 'farm', 'ports / 电视塔 / 工厂 carry their mechanics in data');
  for (const s of [sc, bk, tea, gr]) { G.select(s); G.renderPanel(); } G.select(null); }
// 导出：存档位 → 文件名映射；无目录时走下载（Node 里只验证不报错）
assert(G.fsFileName('slotzmy') === 'littlecity.slotzmy.json' && G.fsFileName('auto') === 'littlecity.auto.json', 'export file names');
G.saveToSlot('slot1'); G.exportSlot('slot1', 'slotzmy'); assert(true, 'export runs without a connected directory');
{ const before = S.cash; S.cash = 1; { const d = JSON.parse(store['littlecity.save.v3']); await G.importFile(new Blob([JSON.stringify(d)])); S = G.S(); assert(S.cash === d.cash && S.structures.length === d.structures.length, 'load a save from a local file'); }
  S.cash = 5; await G.importFile(new Blob(['{bad json'])); S = G.S(); assert(S.cash === 5, 'invalid file is refused');
  await G.importFile(new Blob([JSON.stringify({ ...JSON.parse(store['littlecity.save.v3']), map: '6x6' })])); S = G.S(); assert(S.cash === 5, 'file with another map size is refused'); }

// 转向 + 存档
const hb = S.structures.find(s => s.id === 'house1' && s.x === RX + DX && s.y === RY - 1 + DY);
hb.rot = 3; G.save();
const saved = JSON.parse(store['littlecity.save.v3']);
assert(saved.structures.find(s => s.id === 'house1' && s.x === RX + DX && s.y === RY - 1 + DY).rot === 3, 'rotation is saved');
assert(!store['littlecity.save.v3'].includes('_hidden'), 'no transient fields in save');
{ const [x, y] = A(90, 90); assert(saved.terr[y * G.TX + x] === 2 && saved.map === '12x12', 'terrain edits and map size are saved'); }

// 多存档：保存到槽位、载入、删除；顶配存档可直接载入
G.saveToSlot('slot1'); { const info = await G.slotInfo('slot1'); assert(store['littlecity.slot.slot1'] && info && info.structures === S.structures.length, 'saved to slot 1'); }
S.cash = 1; G.loadSlot('slot1'); await new Promise(r => setTimeout(r, 20)); S = G.S(); assert(S.cash === saved.cash && S.structures.length === saved.structures.length, 'slot 1 loaded back');
store['littlecity.slot.slot2'] = JSON.stringify({ ...saved, map: '6x6' });
G.loadSlot('slot2'); await new Promise(r => setTimeout(r, 20)); assert(S.cash === saved.cash, 'slot with another map size is refused');
G.loadSlot('max'); S = G.S(); let islandChunks = 0; for (let yy = 0; yy < 12; yy++) for (let xx = 0; xx < 12; xx++) if (G.chunkLandFactor(xx, yy) > 0) islandChunks++;
assert(S.owned.length === islandChunks && S.structures.length > 600 && S.cash === 5000000 && G.population().pop >= 3000, `顶配存档 loaded: every island chunk owned (${S.owned.length}), ${S.structures.length} structures, pop ${G.population().pop}/${G.population().cap}`);
{ const seen = new Set(); let bad = 0; for (const s of S.structures) { const d = G.DEFS[s.id]; for (let a = 0; a < d.w; a++) for (let b = 0; b < d.h; b++) { const k = (s.y + b) * G.TX + s.x + a; if (seen.has(k)) bad++; seen.add(k); const t = G.terrainAt(s.x + a, s.y + b); if (s.id === 'dock' ? t !== 1 : s.id === 'bridge' ? ((a === 0 || a === d.w - 1) ? t !== 0 : t === 0) : s.id === 'road' ? (t !== 0 && t !== 3) : t !== 0) bad++; if (!G.isOwned(s.x + a, s.y + b)) bad++; } }
  assert(bad === 0, '顶配存档 has no overlaps and every building sits on valid, owned terrain'); }
assert(S.structures.some(s => s.id === 'univ' && s.hired) && ['indb','civb','agri','tax'].every(id => S.structures.some(s => s.id === id && s.hired)) && S.tech.lv.growSpeed === 3 && S.tech.lv.farmYield === 3 && S.tech.lv.shopProfit === 2, 'max save has a hired univ, all four departments and its tech levels');
assert(S.structures.some(s => s.id === 'dock') && S.structures.some(s => s.id === 'bridge') && S.structures.some(s => s.id === 'civic5' && s.hired) && S.structures.some(s => s.id === 'station') && S.structures.filter(s => s.id === 'station').length >= 2, '顶配存档 has docks, bridges, hired 电视塔 and stations next to the rail');
assert(S.structures.filter(s => ['shop5','grey3','factory3','house5'].includes(s.id)).length >= 4, '顶配存档 has every top-tier building type');
assert(S.structures.filter(s => s.id === 'dock').every(s => G.roadConnected(s)), '顶配存档 docks are road-connected');
assert(S.structures.filter(s => G.DEFS[s.id].cat === 'house').every(s => G.roadConnected(s)), '顶配存档 houses are all road-connected');
{ const miss = ['cinema','ferris','police','power','airport','windmill','villa','apt1','market','shop0'].filter(id => !S.structures.some(s => s.id === id)); assert(miss.length === 0, '顶配存档 has every new building type (missing: ' + miss.join(',') + ')'); }
assert(S.structures.filter(s => s.id === 'airport').every(s => G.roadConnected(s)) && !G.DEFS.police.aura && !G.DEFS.power.aura, '顶配存档: airport is road-connected, police / power plant have no global auras');
assert(S.structures.filter(s => ['shop','port'].includes(G.get(s.id).cat)).every(s => G.roadConnected(s)), '顶配存档 every shop / port (cinema, ferris wheel, airport) is road-connected');
const civ = S.structures.find(s => s.id === 'civic1'); const capBefore = G.population().cap;
assert(await G.slotInfo('max') && (await G.slotInfo('max')).builtin, 'max save is built-in');
localStorage.removeItem('littlecity.slot.slot1'); assert(await G.slotInfo('slot1') === null, 'slot deleted');

// 旧存档迁移：地图布局不同 → 只保留资金
store['littlecity.save.v3'] = JSON.stringify({ ...saved, map: '5x6' });
const G2 = new Function(js + '\nreturn { S: () => S };')();
assert(G2.S().cash === saved.cash && G2.S().owned.length === 4, 'save from another map size is reset (cash kept)');
delete store['littlecity.save.v3']; store['littlecity.save.v2'] = JSON.stringify({ coins: 4321, goods: 10, structures: [] });
const G3 = new Function(js + '\nreturn { S: () => S };')();
assert(G3.S().cash === 4321 && G3.S().structures.length === 0, 'old v2 save migrated to new map (cash kept)');

// 重置：删掉自动存档，reload 时 beforeunload 的 save() 不能把旧城市写回去；存档位保留
G.save(); G.saveToSlot('slot1'); assert(store['littlecity.save.v3'] && store['littlecity.slot.slot1'], 'auto save + slot 1 present before reset');
await G.resetCity(); assert(!store['littlecity.save.v3'] && !store['littlecity.save.v2'] && !store['littlecity.save.v1'] && store['littlecity.slot.slot1'], 'reset deletes the auto/old saves (localStorage) and keeps slot 1');
G.save(); assert(!store['littlecity.save.v3'], 'save() is a no-op after reset, so the reload cannot restore the old city');
const G4 = fn();
store['littlecity.save.v3'] = JSON.stringify({ map: '12x12', cash: 500, goods: 5, structures: [], agri: { speed: 2, yield: 1, speedEnd: 0, yieldEnd: 0 }, taxSci: { level: 5, end: 0 } });
const G5 = new Function(js + '\nreturn { S: () => S };')(); const s5 = G5.S();
assert(s5.tech.lv.growSpeed === 2 && s5.tech.lv.farmYield === 1 && s5.tech.lv.shopProfit === 3 && !s5.agri && !s5.taxSci && s5.cash === 500, 'old agri/taxSci save migrated to tech levels (clamped to max 3)');
assert(G4.S().owned.length === 4 && G4.S().structures.length === 0 && G4.S().cash === 3000, 'a fresh page after reset starts from a fully initialised map');

// 真实建造入口：到人口门槛前一人仍锁定，达到 10000 后实际建成。
{
  const economy = G4.S();
  const [x, y] = A(72, 72);
  economy.cash = 2000000;
  assert(G4.build('road', x, y) && G4.build('house1', x, y + 1), 'progression fixture builds a connected house');
  const airport = G4.DEFS.airport;
  assert(airport.popReq === 10000 && G4.DEFS.factory10.popReq === 10000, 'largest transport and factory unlock at 10000');
  assert(G4.canPlace('airport', x + 4, y + 1), 'late-game building has valid space in progression fixture');
  const originalResidents = G4.DEFS.house1.pop;
  try {
    G4.DEFS.house1.pop = 9999;
    G4.invalidate();
    assert(!G4.build('airport', x + 4, y + 1), 'airport is locked at 9999 inhabitants');
    G4.DEFS.house1.pop = 10000;
    G4.invalidate();
    assert(G4.build('airport', x + 4, y + 1), 'airport is buildable at 10000 inhabitants');
  } finally {
    G4.DEFS.house1.pop = originalResidents;
    G4.invalidate();
  }
}
console.log(failed ? `\n${failed} FAILED` : '\nALL PASSED');
process.exitCode = failed ? 1 : 0;

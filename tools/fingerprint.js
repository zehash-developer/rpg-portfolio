// Prints a fingerprint of the world built for the real town and several sizes. Run before and after a change to layout, scenery, design, lake or cliffs and diff: identical output means no behaviour change.
// Usage: node tools/fingerprint.js > before.json   (edit code)   node tools/fingerprint.js | diff before.json -
// Builds the world in a node vm for several town sizes and prints a stable fingerprint of everything layout produces.
const vm = require('vm'), fs = require('fs'), crypto = require('crypto');
const ROOT = require('path').join(__dirname, '..', 'js') + '/';
const ctx = { console: { log: console.log, error: console.error, warn() {} }, Math, JSON, Object, Array, Set, Map, Number, String, Infinity, isNaN, parseInt, Error, Date, Promise };
ctx.window = ctx; ctx.matchMedia = () => ({ matches: false, addEventListener() {} });
ctx.localStorage = { getItem: () => null, setItem() {} };
vm.createContext(ctx);
['core', 'gfx', 'roofs', 'design', 'scenery', 'lake', 'cliffs', 'layout', 'content'].forEach(f => vm.runInContext(fs.readFileSync(ROOT + f + '.js', 'utf8'), ctx, { filename: f + '.js' }));
const Town = ctx.Town;
const kinds = ['education', 'work', 'project'];
const variants = [['real', Town.data]].concat([0, 1, 4, 12, 17].map(n => ['n' + n, { ...Town.data, places: Array.from({ length: n }, (_, i) => ({ ...Town.data.places[2 + (i % (Town.data.places.length - 2))], kind: kinds[i % 3], sign: 'P' + i })) }]));
const hash = s => crypto.createHash('sha1').update(s).digest('hex').slice(0, 12);
const canon = v => (typeof v === 'function' ? undefined : Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, canon(v[k])]).filter(([, x]) => x !== undefined)) : v);
const J = v => JSON.stringify(canon(v));
const out = {};
for (const [name, data] of variants) {
  const w = Town.buildWorld(data);
  const plain = J(w);
  let grid = '';
  for (let y = 0; y < w.H; y += 5) for (let x = 0; x < w.W; x += 5) grid += w.blocked(x, y) ? '1' : '0';
  const probes = [[50, 50], [w.W / 2, w.H / 2], [w.W - 30, w.H - 30], [100, 400]].map(([x, y]) => w.nearestRoadIndex(x, y) + ':' + JSON.stringify(w.stopAt(x, y) && w.stopAt(x, y).id) + ':' + JSON.stringify(w.stopNear({ x, y }) && w.stopNear({ x, y }).id));
  out[name] = { size: w.W + 'x' + w.H, stops: w.stops.length, world: hash(plain), collision: hash(grid), probes: hash(probes.join('|')),
    parts: { stops: hash(J(w.stops)), road: hash(J(w.road)), trees: hash(J(w.trees)), lamps: hash(J(w.lamps)), lights: hash(J(w.lights)), scenery: hash(J(w.scenery)), chimneys: hash(J(w.chimneys)) } };
}
console.log(JSON.stringify(out, null, 1));

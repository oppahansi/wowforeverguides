/* WoW Forever Guides: renders data/<class>.json. Routes: #/  #/<class>/<tab>/<spec> */
(() => {
  'use strict';

  const CLASSES = [
    ['warrior', 'Warrior', '#C69B6D'], ['paladin', 'Paladin', '#F48CBA'], ['hunter', 'Hunter', '#AAD372'],
    ['rogue', 'Rogue', '#FFF468'], ['priest', 'Priest', '#FFFFFF'], ['shaman', 'Shaman', '#0070DD'],
    ['mage', 'Mage', '#3FC7EB'], ['warlock', 'Warlock', '#8788EE'], ['druid', 'Druid', '#FF7C0A'],
  ];
  const SPEC_TABS = [['gear', 'Gear'], ['enchants', 'Enchants'], ['talents', 'Talents'], ['rotation', 'Rotation'],
    ['consumables', 'Consumables'], ['compare', 'Compared']];
  const CLASS_TABS = [['dungeons', 'Dungeon planner'], ['legacy', 'Legacy perks'], ['leveling', 'Leveling'], ['about', 'Method & sources']];
  const KIND = { dungeon: 'Dungeon', quest: 'Quest', vendor: 'Vendor', crafted: 'Crafted', rep: 'Reputation',
    'bg-rep': 'Battleground rep', 'world-npc': 'World', pvp: 'Honor', raid: 'Raid', trash: 'Trash', world: 'World drop', hyjal: 'Hyjal' };
  const WH = 'https://www.wowhead.com/forever/';
  const ICON = 'https://wow.zamimg.com/images/wow/icons/small/';

  const app = document.getElementById('app');
  const cache = {};
  let index = [];
  const state = { excluded: new Set(), open: new Set(), dungeonSpec: '', faction: '' };
  try { state.faction = ['A', 'H'].includes(localStorage.getItem('faction')) ? localStorage.getItem('faction') : ''; } catch (e) {}

  // ---------- helpers ----------
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = n => (Math.round(n * 10) / 10).toString();
  const link = (t, id, text, q) => `<a href="${WH}${t}=${id}" class="${q ? 'q' + q : ''}">${esc(text)}</a>`;
  const img = icon => icon ? `<img src="${ICON}${esc(icon)}.jpg" alt="" loading="lazy">` : '';
  const item = (x, idKey = 'id') => x[idKey] ? `<span class="item">${img(x.icon)}${link('item', x[idKey], x.name, x.q)}</span>` : `<span class="muted">${esc(x.name)}</span>`;
  const stats = st => (st || []).map(([k, v]) => `${v > 0 ? '+' : ''}${v} ${esc(k)}`).join(', ');
  const badge = k => `<span class="badge ${esc(k)}">${esc(KIND[k] || k)}</span>`;
  const FAC = { A: 'Alliance', H: 'Horde' };
  const facBadge = f => f ? ` <span class="badge fac-${f}">${FAC[f]}</span>` : '';
  // Sources open only to the other faction (its quests, vendors, quartermasters, reputations) are hidden once a faction is chosen.
  const srcFor = src => state.faction ? src.filter(s => !s.f || s.f === state.faction) : src;
  // A pick as the chosen faction sees it: itself, its same-stat twin from the other faction, or null.
  function forFaction(p) {
    const f = state.faction;
    if (!f || !p.fac || p.fac === f) return p;
    if (!p.alt) return null;
    const a = p.alt;
    return { ...p, id: a.id, name: a.name, q: a.q ?? p.q, icon: a.icon ?? null, fac: a.fac, src: a.src,
      kinds: a.kinds && a.kinds.length ? a.kinds : p.kinds, drops: a.drops, alt: null, swapped: p.name };
  }
  const refreshTooltips = () => { try { window.$WowheadPower && window.$WowheadPower.refreshLinks(); } catch (e) {} };

  async function load(path) {
    if (!cache[path]) cache[path] = fetch(path, { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(r.status + ' ' + path); return r.json(); });
    return cache[path];
  }

  function parse() {
    const [cls = '', tab = '', spec = ''] = location.hash.replace(/^#\/?/, '').split('/');
    return { cls, tab, spec };
  }

  // ---------- header ----------
  function nav(active) {
    document.getElementById('classnav').innerHTML = index.map(c =>
      `<a href="#/${c.class}" class="${c.class === active ? 'on' : ''}">${esc(c.name)}</a>`).join('');
  }

  // ---------- home ----------
  function home() {
    document.title = 'WoW Forever Guides';
    const built = new Set(index.map(c => c.class));
    app.innerHTML = `
      <h1>WoW Forever class guides</h1>
      <p>Pre-raid gear, enchants, talents, rotations and consumables for each spec. Gear is picked by an optimizer
      that uses the <a href="https://github.com/wowsims/forever">WoWSims Forever</a> stat weights, respects the hit
      and expertise caps and only counts items you can farm or buy before raids.</p>
      <div class="classgrid">${CLASSES.map(([k, n, c]) => built.has(k)
        ? `<a class="classcard" style="--c:${c}" href="#/${k}"><strong>${n}</strong><span class="small muted">${esc(index.find(i => i.class === k).specs.join(' · '))}</span></a>`
        : `<div class="classcard soon" style="--c:${c}"><strong>${n}</strong><span class="small muted">Coming soon</span></div>`).join('')}
      </div>`;
  }

  // ---------- class page ----------
  async function classPage({ cls, tab, spec }) {
    const d = await load(`data/${cls}.json`);
    document.documentElement.style.setProperty('--accent', d.color);
    const sp = d.specs.find(s => s.key === spec) || d.specs[0];
    const isClassTab = CLASS_TABS.some(([k]) => k === tab);
    if (!tab || (!isClassTab && !SPEC_TABS.some(([k]) => k === tab))) tab = 'gear';
    document.title = `${d.name} ${isClassTab ? '' : sp.name + ' '}– WoW Forever Guides`;

    const tabs = [...SPEC_TABS, ...CLASS_TABS].map(([k, n]) =>
      `<a href="#/${cls}/${k}/${sp.key}" class="${k === tab ? 'on' : ''}">${n}</a>`).join('');
    const specs = isClassTab ? '' : `<div class="specs">${d.specs.map(s =>
      `<a href="#/${cls}/${tab}/${s.key}" class="${s.key === sp.key ? 'on' : ''}">${esc(s.name)}</a>`).join('')}</div>
      <p class="muted">${esc(sp.summary)}</p>`;

    const body = { gear, enchants, talents, rotation, consumables, compare, dungeons, legacy, leveling, about }[tab](d, sp);
    app.innerHTML = `<div class="classhead"><h1>${esc(d.name)}</h1><p>${esc(d.intro)}</p>
      <p class="small muted">Updated ${esc(d.updated)}</p></div>
      <nav class="tabs">${tabs}</nav>${specs}<section id="tab">${body}</section>`;
    bind(d, sp, tab);
    refreshTooltips();
  }

  // ---------- Gear ----------
  function gear(d, spec) {
    // a faction with its own optimizer run (the set needed an item only the other faction can get) shows that set
    const fv = state.faction && spec.byFaction && spec.byFaction[state.faction];
    const sp = fv ? { ...spec, ...fv } : spec;
    const kinds = [...new Set(sp.gear.flatMap(g => g.picks.flatMap(p => p.kinds)))];
    const facPicks = g => g.picks.map(forFaction).filter(Boolean);
    const visible = p => p.kinds.some(k => !state.excluded.has(k));
    const rows = sp.gear.map(g => {
      const picks = facPicks(g).filter(visible);
      if (!picks.length) return `<tr><td class="slot">${esc(g.slot)}</td><td colspan="5" class="muted">No item left with these filters.</td></tr>`;
      const id = sp.key + ':' + g.slot;
      const open = state.open.has(id);
      return picks.map((p, i) => i && !open ? '' : `
        <tr class="${i ? 'alt' : ''}">
          <td class="slot">${i ? '' : esc(g.slot)}</td>
          <td>${item(p)}${facBadge(p.fac)}
            ${p.set ? ` <span class="badge">${esc(p.set)}</span>` : ''}
            <div class="stats">${stats(p.stats)}</div>
            ${p.swapped ? `<div class="small muted">Same stats as ${esc(p.swapped)} (${FAC[p.fac === 'A' ? 'H' : 'A']}).</div>` : ''}
            ${!state.faction && p.alt ? `<div class="small altfac">${FAC[p.alt.fac]}: ${item(p.alt)}, same stats</div>` : ''}
            ${p.notes.length ? `<div class="small">${p.notes.map(esc).join(' ')}</div>` : ''}
            ${!i && picks.length > 1 ? `<button class="more" data-open="${esc(id)}">${open ? 'Hide alternatives' : `Show ${picks.length - 1} alternatives`}</button>` : ''}</td>
          <td>${p.kinds.map(badge).join(' ')}<div class="small">${srcFor(p.src).map(s => esc(s.t)).join('<br>')}</div></td>
          <td class="num hide-sm">${p.ilvl}</td>
          ${p.byEffect ? `<td class="num muted small" colspan="2">${i ? 'alternative' : 'by effect'}</td>` : `<td class="num">${num(p.ep)}</td>
          <td class="num"><span class="delta ${p.delta < 0 ? 'neg' : 'zero'}">${p.delta ? num(p.delta) : (p.best ? 'BiS' : '0')}</span></td>`}
        </tr>`).join('');
    }).join('');
    const totals = Object.entries(sp.totals).map(([k, v]) => `<span><b>${v}</b> ${esc(k)}</span>`).join('');
    const caps = Object.entries(sp.caps || {}).map(([k, v]) => `${esc(k)} cap ${v}`).join(', ');
    return `
      <div class="card"><div class="kv"><span><b>${num(sp.ep)}</b> EP total</span>${totals}</div>
        ${caps ? `<div class="small muted">${caps} rating. ${sp.assumptions.map(esc).join(' ')}</div>` : ''}
        ${sp.sets.length ? `<div class="small">Set bonuses: ${sp.sets.map(s => `${esc(s.name)} (${s.pieces})`).join(', ')}</div>` : ''}
      </div>
      ${fv ? `<div class="note">${FAC[state.faction]} set: ${esc(fv.note)} It scores ${num(spec.ep - fv.ep)} EP below the set with both factions' items.</div>` : ''}
      ${sp.gear_notes.map(n => `<div class="note">${esc(n)}</div>`).join('')}
      <div class="filters"><span class="muted">Sources:</span>${kinds.map(k =>
        `<label><input type="checkbox" data-kind="${esc(k)}" ${state.excluded.has(k) ? '' : 'checked'}> ${esc(KIND[k] || k)}</label>`).join('')}</div>
      ${state.excluded.size ? `<p class="note">With sources hidden, the top item shown is the best remaining one in that slot. The optimizer chose the full set together (hit and expertise caps), so a hidden pick can shift the best choice in other slots too.</p>` : ''}
      ${state.faction ? `<p class="small muted">Showing ${FAC[state.faction]} items: items only the other faction can get are swapped for their same-stat ${FAC[state.faction]} version, or left out if there is none.${fv ? '' : ' EP and totals do not change.'}</p>` : ''}
      <div class="tablewrap"><table>
        <thead><tr><th>Slot</th><th>Item</th><th>Source</th><th class="num hide-sm">iLvl</th><th class="num">EP</th><th class="num">vs best</th></tr></thead>
        <tbody>${rows}</tbody></table></div>
      <p class="small muted">EP = equivalence points from the stat weights (${Object.entries(sp.weights).map(([k, v]) => `${esc(k)} ${v}`).join(', ')}). Alternatives are scored in the chosen set, so their numbers include the effect of the hit cap.</p>`;
  }

  // ---------- Enchants ----------
  function enchants(d, sp) {
    return `<div class="tablewrap"><table><thead><tr><th>Slot</th><th>Enchant</th><th>Stats</th><th>Source</th><th class="num">EP</th></tr></thead><tbody>
      ${sp.enchants.map(e => e.picks.map((p, i) => `<tr class="${i ? 'alt' : ''}">
        <td class="slot">${i ? '' : esc(e.slot)}</td>
        <td><span class="item">${img(p.icon)}${p.itemId ? link('item', p.itemId, p.name, p.q) : link('spell', p.spellId, p.name)}</span>
          ${p.kit ? ' <span class="badge">Item</span>' : ''}${p.notes.length ? `<div class="small">${p.notes.map(esc).join(' ')}</div>` : ''}</td>
        <td class="stats">${stats(p.stats)}</td>
        <td class="small">${p.src.filter(t => !state.faction || !t.includes(`(${FAC[state.faction === 'A' ? 'H' : 'A']}`)).map(esc).join('<br>')}</td>
        <td class="num">${num(p.ep)}</td></tr>`).join('')).join('')}
      </tbody></table></div>`;
  }

  // ---------- Talents ----------
  // Talent calculator layout: fixed cells on a 4-column grid, prerequisite arrows drawn in an SVG layer underneath.
  const TS = 40, TGX = 16, TGY = 14;
  const tx = c => c * (TS + TGX), ty = r => r * (TS + TGY);
  function arrow(tr, x) {
    const p = tr.talents.find(y => y.row === x.req.rowIdx && y.col === x.req.colIdx);
    if (!p) return '';
    const on = x.rank > 0 ? 'on' : '';
    let d;
    if (p.col === x.col) d = `M${tx(p.col) + TS / 2},${ty(p.row) + TS} V${ty(x.row) - 2}`;
    else if (p.row === x.row) d = x.col > p.col ? `M${tx(p.col) + TS},${ty(p.row) + TS / 2} H${tx(x.col) - 2}` : `M${tx(p.col)},${ty(p.row) + TS / 2} H${tx(x.col) + TS + 2}`;
    else d = `M${x.col > p.col ? tx(p.col) + TS : tx(p.col)},${ty(p.row) + TS / 2} H${tx(x.col) + TS / 2} V${ty(x.row) - 2}`;
    return `<path class="tarrow ${on}" d="${d}" marker-end="url(#ah${on ? '-on' : ''})"/>`;
  }
  function treesHtml(t) {
    return t.trees.map(tr => {
      const rows = Math.max(...tr.talents.map(x => x.row)) + 1;
      const W = tx(4) - TGX, H = ty(rows) - TGY;
      const arrows = tr.talents.filter(x => x.req).map(x => arrow(tr, x)).join('');
      const cells = tr.talents.map(x => {
        const state = !x.rank ? 'off' : x.rank === x.max ? 'max' : 'part';
        return `<a class="talent ${state}" href="${WH}spell=${x.spellId}" style="left:${tx(x.col)}px;top:${ty(x.row)}px"
          aria-label="${esc(x.name)} ${x.rank} of ${x.max}">${x.icon ? `<img src="https://wow.zamimg.com/images/wow/icons/medium/${esc(x.icon)}.jpg" alt="" loading="lazy">` : `<span class="tname">${esc(x.name)}</span>`}<span class="trank">${x.rank}/${x.max}</span></a>`;
      }).join('');
      const bg = tr.icon ? ` style="--tree-bg:url('${esc(tr.icon)}')"` : '';
      return `<div class="tree ${tr.points ? '' : 'empty'}"${bg}><h4>${esc(tr.tree)} <span class="tpts">${tr.points}</span></h4>
        <div class="tboard" style="width:${W}px;height:${H}px">
          <svg class="tarrows" width="${W}" height="${H}" aria-hidden="true">
            <defs>${['', '-on'].map(s => `<marker id="ah${s}" viewBox="0 0 6 6" refX="5" refY="3" markerWidth="5" markerHeight="5" orient="auto"><path d="M0,0 L6,3 L0,6 z" class="tarrowhead${s ? ' on' : ''}"/></marker>`).join('')}</defs>
            ${arrows}</svg>${cells}</div></div>`;
    }).join('');
  }
  function talentBuild(t) {
    const trees = treesHtml(t);
    return `<div class="card"><h3>${esc(t.name)} <span class="muted small">${esc(t.split)}</span></h3>
      ${t.note ? `<p>${esc(t.note)}</p>` : ''}
      <div class="talentstring"><code>${esc(t.string)}</code><button class="copy" data-copy="${esc(t.string)}">Copy</button></div>
      <div class="trees">${trees}</div>
      ${t.source ? `<p class="small muted">Source: ${esc(t.source)}</p>` : ''}</div>`;
  }
  function talents(d, sp) {
    return sp.talents.map(talentBuild).join('');
  }

  // ---------- Rotation ----------
  function step(s) {
    const txt = s.link ? s.text.replace(/^(Cast |Use |Channel )?(.*?)( \(keep it up on up to \d+ targets\))?$/, (m, v, n, x) =>
      `${esc(v || '')}<span class="item">${img(s.link.icon)}${link(s.link.t, s.link.id, n)}</span>${esc(x || '')}`) : esc(s.text);
    return `${txt}${s.when ? ` <span class="when">when ${esc(s.when)}</span>` : ''}${s.note ? `<div class="stepnote">${esc(s.note)}</div>` : ''}`;
  }
  function rotation(d, sp) {
    const r = sp.rotation;
    return `
      <div class="card"><h3>In short</h3><ul class="tight">${r.summary.map(s => `<li>${esc(s)}</li>`).join('')}</ul></div>
      ${r.notes.map(n => `<div class="note">${esc(n)}</div>`).join('')}
      ${r.prepull.length ? `<h2>Before the pull</h2>
      <div class="tablewrap"><table><tbody>${r.prepull.map(p => `<tr><td class="num mono">${esc(p.at)}</td><td>${p.group
        ? `${esc(p.text)}<ul class="tight">${p.steps.map(s => `<li>${step(s)}</li>`).join('')}</ul>` : step(p)}</td></tr>`).join('')}</tbody></table></div>
` : ''}
      ${r.priority.length ? `<h2>Priority</h2>
      <p class="small muted">From the WoWSims Forever rotation. Go down the list and use the first thing that is ready.</p>
      <ol class="prio">${r.priority.map(p => `<li>${p.group
        ? `<b>${esc(p.text)}</b>${p.when ? ` <span class="when">when ${esc(p.when)}</span>` : ''}${p.note ? `<div class="stepnote">${esc(p.note)}</div>` : ''}<ul>${p.steps.map(s => `<li>${step(s)}</li>`).join('')}</ul>`
        : step(p)}</li>`).join('')}</ol>` : '<p class="note">The sim has no rotation for this spec; the priorities above are written from published guides.</p>'}
      ${r.options && Object.keys(r.options).length ? `<details class="card"><summary>Rotation options (sim defaults)</summary><table><tbody>${Object.entries(r.options)
        .map(([k, v]) => `<tr><td>${esc(k)}</td><td class="mono">${esc(v)}</td></tr>`).join('')}</tbody></table></details>` : ''}
      ${Object.keys(r.variables).length ? `<details class="card"><summary>Conditions used above</summary><table><tbody>${Object.entries(r.variables)
        .map(([k, v]) => `<tr><td><b>${esc(k)}</b></td><td class="small">${esc(v)}</td></tr>`).join('')}</tbody></table></details>` : ''}`;
  }

  // ---------- Consumables ----------
  function consumables(d, sp) {
    return sp.consumables.map(g => `<h2>${esc(g.group)}</h2>${g.note ? `<div class="note">${esc(g.note)}</div>` : ''}
      <div class="tablewrap"><table><tbody>${g.items.map(x => `<tr><td>${item(x)}</td><td>${esc(x.what)}</td><td class="small muted">${esc(x.note)}${x.later ? `<div class="later">Later: ${item(x.later)}, ${esc(x.later.what)}. Not out yet in WoW Forever (${esc(x.later.when)}).</div>` : ''}</td></tr>`).join('')}</tbody></table></div>`).join('');
  }

  // ---------- Compare ----------
  function compare(d, sp) {
    if (!sp.compare.length) return '<p class="muted">No other guides to compare with yet.</p>';
    const head = `<div class="tablewrap"><table><thead><tr><th>Set</th><th class="num">EP</th><th class="num">This guide is ahead by</th></tr></thead><tbody>
      <tr><td><b>This guide</b></td><td class="num">${num(sp.ep)}</td><td></td></tr>
      ${sp.compare.map(c => `<tr><td><a href="${esc(c.url)}">${esc(c.name)}</a>${c.note ? `<div class="small muted">${esc(c.note)}</div>` : ''}</td>
        <td class="num">${num(c.ep)}</td><td class="num">+${num(c.diff)} (${num(c.diff / c.ep * 100)}%)</td></tr>`).join('')}</tbody></table></div>`;
    const detail = sp.compare.map(c => `<details class="card"><summary><b>${esc(c.name)}</b>, slot by slot</summary>
      ${c.unobtainable.length ? `<p class="note">Not obtainable before raids, scored anyway: ${c.unobtainable.map(esc).join(', ')}.</p>` : ''}
      ${c.missing.length ? `<p class="note">Not in the item database: ${c.missing.map(esc).join(', ')}.</p>` : ''}
      <div class="tablewrap"><table><tbody>${c.rows.map(r => `<tr><td class="slot">${esc(r.slot)}</td><td>${item(r)}</td>
        <td class="small">${r.same ? '<span class="muted">Same as this guide</span>' : 'Different'}${r.ok ? '' : ' · <span class="delta neg">not obtainable</span>'}</td></tr>`).join('')}</tbody></table></div></details>`).join('');
    return `<p>Every set below is scored with the same stat weights and caps, so the numbers can be compared directly.</p>${head}${detail}`;
  }

  // ---------- Dungeon planner ----------
  function dungeons(d) {
    const f = state.dungeonSpec;
    const zones = d.dungeons.map(z => ({ ...z, bosses: z.bosses.map(b => ({ ...b, items: b.items.filter(x => (!f || x.for.some(s => s.spec === f)) && (!state.faction || !x.fac || x.fac === state.faction)) })).filter(b => b.items.length) }))
      .filter(z => z.bosses.length);
    return `<p>Which dungeons drop the most items from the gear lists, best first. Rank 1 is the best item for the slot.</p>
      <div class="filters"><label>Spec <select data-dspec>${['', ...d.specs.map(s => s.key)].map(k =>
        `<option value="${k}" ${k === f ? 'selected' : ''}>${k ? esc(d.specs.find(s => s.key === k).name) : 'All specs'}</option>`).join('')}</select></label></div>
      ${zones.map(z => `<div class="card zone"><h3>${esc(z.zone)} <span class="small muted">${z.bosses.reduce((n, b) => n + b.items.length, 0)} items</span></h3>
        ${z.bosses.map(b => `<div class="boss"><b>${esc(b.boss)}</b>${b.items.map(x => `<div>${item(x)}${facBadge(x.fac)} <span class="small muted">${esc(x.slot)}</span>
          <span class="for">${x.for.filter(s => !f || s.spec === f).map(s => `${esc(s.specName)} #${s.rank}`).join(' · ')}</span></div>`).join('')}</div>`).join('')}</div>`).join('')}`;
  }

  // ---------- Legacy ----------
  function legacy(d) {
    const L = d.legacy;
    return `<p>${esc(L.intro)}</p>
      ${L.builds.map(b => `<div class="card"><h3>${esc(b.name)}</h3><ul class="tight">${b.perks.map(([n, r]) =>
        `<li><b>${esc(n)}</b> ${r}${L.perks[n] ? ` <span class="muted small">(${esc(L.perks[n][0])}) ${esc(L.perks[n][3] || '')}</span>` : ''}</li>`).join('')}</ul>
        ${b.note ? `<p class="small">${esc(b.note)}</p>` : ''}</div>`).join('')}
      <h2>All perks</h2><div class="tablewrap"><table><thead><tr><th>Perk</th><th>Tree</th><th class="num">Tier</th><th class="num">Ranks</th><th>Effect</th></tr></thead><tbody>
      ${Object.entries(L.perks).map(([n, [tree, tier, ranks, what]]) => `<tr><td><b>${esc(n)}</b></td><td>${esc(tree)}</td><td class="num">${tier}</td><td class="num">${ranks}</td><td class="small">${esc(what)}</td></tr>`).join('')}
      </tbody></table></div>
      ${L.sources ? `<p class="small muted">Sources: ${L.sources.map(s => `<a href="${esc(s.url)}">${esc(s.title)}</a>`).join(' · ')}</p>` : ''}`;
  }

  // ---------- Leveling ----------
  function levelingBuild(d, l) {
    const lv = d.specs.flatMap(s => s.talents).find(t => t.string === l.string);
    const rank = {};
    const steps = l.order.map((t, i) => {
      rank[t] = (rank[t] || 0) + 1;
      const max = lv && lv.trees.flatMap(tr => tr.talents).find(x => x.name === t);
      return `<li><span class="lvl">${10 + i}</span> ${esc(t)} <span class="muted">${rank[t]}${max ? '/' + max.max : ''}</span></li>`;
    }).join('');
    return `<div class="card"><h3>${esc(l.name)} <span class="muted small">${lv ? esc(lv.split) : ''}</span></h3><p>${esc(l.note)}</p>
      <div class="talentstring"><code>${esc(l.string)}</code><button class="copy" data-copy="${esc(l.string)}">Copy</button></div>
      ${lv ? `<div class="trees">${treesHtml(lv)}</div>` : ''}
      <details class="lvlorder"><summary>Talent order, level 10 to 60</summary><ol class="order">${steps}</ol></details>
      ${l.source ? `<p class="small muted">Source: ${esc(l.source)}</p>` : ''}</div>`;
  }
  function leveling(d) {
    const list = Array.isArray(d.leveling) ? d.leveling : (d.leveling && d.leveling.string ? [d.leveling] : []);
    if (!list.length) return '<p class="muted">No leveling build yet.</p>';
    return `<p>Every build spends all 51 points: one per level from 10 to 60. With the Talented legacy perk at 5/5 each point comes five levels earlier.</p>
      ${list.map(l => levelingBuild(d, l)).join('')}`;
  }

  // ---------- About ----------
  function about(d) {
    return `<h2>How the gear is picked</h2><ul>${d.method.map(m => `<li>${esc(m)}</li>`).join('')}</ul>
      <h2>Sources</h2><div class="tablewrap"><table><tbody>${d.sources.map(s => `<tr><td><a href="${esc(s.url)}">${esc(s.title)}</a></td>
        <td class="small">${esc(s.used)}</td><td class="small muted">${esc(s.accessed)}</td></tr>`).join('')}</tbody></table></div>`;
  }

  // ---------- events ----------
  function bind(d, sp, tab) {
    const rerender = () => { document.getElementById('tab').innerHTML = { gear, dungeons }[tab](d, sp); bind(d, sp, tab); refreshTooltips(); };
    app.querySelectorAll('[data-kind]').forEach(el => el.onchange = () => {
      el.checked ? state.excluded.delete(el.dataset.kind) : state.excluded.add(el.dataset.kind); rerender();
    });
    app.querySelectorAll('[data-open]').forEach(el => el.onclick = () => {
      const k = el.dataset.open; state.open.has(k) ? state.open.delete(k) : state.open.add(k); rerender();
    });
    app.querySelectorAll('[data-dspec]').forEach(el => el.onchange = () => { state.dungeonSpec = el.value; rerender(); });
    app.querySelectorAll('[data-copy]').forEach(el => el.onclick = async () => {
      try { await navigator.clipboard.writeText(el.dataset.copy); el.textContent = 'Copied'; } catch (e) { el.textContent = 'Select and copy'; }
      setTimeout(() => (el.textContent = 'Copy'), 1500);
    });
  }

  async function route() {
    const r = parse();
    nav(r.cls);
    try {
      if (!r.cls) home();
      else if (index.some(c => c.class === r.cls)) await classPage(r);
      else app.innerHTML = `<h1>Not available yet</h1><p>This class guide is still being built. <a href="#/">Back to all classes</a>.</p>`;
    } catch (e) {
      app.innerHTML = `<h1>Could not load the guide</h1><p class="muted">${esc(e.message)}</p>`;
    }
    window.scrollTo(0, 0);
  }

  function facButtons() {
    document.querySelectorAll('#faction [data-fac]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.fac === state.faction)));
  }
  document.querySelectorAll('#faction [data-fac]').forEach(b => b.onclick = () => {
    state.faction = b.dataset.fac;
    try { state.faction ? localStorage.setItem('faction', state.faction) : localStorage.removeItem('faction'); } catch (e) {}
    facButtons();
    const y = window.scrollY;
    route().then(() => window.scrollTo(0, y));
  });
  facButtons();

  document.getElementById('theme').onclick = () => {
    const root = document.documentElement;
    const dark = root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
    root.dataset.theme = dark ? 'light' : 'dark';
    try { localStorage.setItem('theme', root.dataset.theme); } catch (e) {}
  };

  load('data/classes.json').then(i => { index = i; }).catch(() => {}).finally(() => {
    window.addEventListener('hashchange', route);
    route();
  });
})();

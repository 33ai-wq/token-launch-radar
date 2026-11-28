/* Token Radar — the dashboard's behaviour. Reads window.RADAR (written beside this page as data.js)
   and renders three views: the ranked board with filters and a detail panel, the live-token set with
   the model's own price beside the market's, and the method page that states the curve, the five
   estimators it was chosen against, and the backtest that chose it. No network calls, no framework:
   everything on this page comes from data.js. */
(function () {
  'use strict';
  var D = window.RADAR;
  var $ = function (id) { return document.getElementById(id); };
  var state = { view: 'board', q: '', cat: '', chain: '', floor: 0, watch: false, growing: false,
                sort: 'implied_value_usd', dir: -1, sel: null };

  /* ---------- formatting ---------- */
  function usd(n) {
    if (n === null || n === undefined || !isFinite(n)) return '—';
    var a = Math.abs(n);
    if (a >= 1e12) return '$' + (n / 1e12).toFixed(2) + 'T';
    if (a >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (a >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (a >= 1e4) return '$' + Math.round(n / 1e3).toLocaleString('en-US') + 'K';
    return '$' + Math.round(n).toLocaleString('en-US');
  }
  function full(n) { return n === null || n === undefined || !isFinite(n) ? '—' : '$' + Math.round(n).toLocaleString('en-US'); }
  function pct(n) {
    if (n === null || n === undefined || !isFinite(n)) return '<span class="flat">—</span>';
    var cls = n > 0.05 ? 'pos' : n < -0.05 ? 'neg' : 'flat';
    return '<span class="' + cls + '">' + (n > 0 ? '+' : '') + n.toFixed(1) + '%</span>';
  }
  function days(n) { return n === null || n === undefined ? '—' : n >= 365 ? (n / 365).toFixed(1) + 'y' : n + 'd'; }
  function mult(n) { return n === null || n === undefined ? '—' : (n < 0.1 ? n.toFixed(3) : n.toFixed(2)) + '×'; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  function bandLabel(b) {
    var to = b.max_tvl_usd === null ? 'and up' : 'to ' + usd(b.max_tvl_usd);
    return 'band ' + (b.index + 1) + ' · ' + usd(b.min_tvl_usd) + ' ' + to;
  }

  /* ---------- filtering + sorting ---------- */
  function visible() {
    var q = state.q.trim().toLowerCase();
    var rows = D.rows.filter(function (r) {
      if (state.watch && !r.on_watchlist) return false;
      if (state.cat && (r.category || 'Uncategorised') !== state.cat) return false;
      if (state.chain && (r.chains || []).indexOf(state.chain) === -1) return false;
      if (state.floor && r.tvl_usd < state.floor) return false;
      if (state.growing && !(r.change_7d > 0)) return false;
      if (q) {
        var hay = (r.name + ' ' + (r.category || '') + ' ' + (r.chains || []).join(' ')).toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });
    var k = state.sort, dir = state.dir;
    rows.sort(function (a, b) {
      var x = a[k], y = b[k];
      if (k === 'name') { x = String(x); y = String(y); return dir * x.localeCompare(y); }
      if (x === null || x === undefined) x = -Infinity;
      if (y === null || y === undefined) y = -Infinity;
      return x === y ? a.rank - b.rank : dir * (x < y ? -1 : 1);
    });
    return rows;
  }

  /* ---------- the board ---------- */
  function renderRows() {
    var rows = visible(), max = rows.reduce(function (m, r) { return Math.max(m, r.implied_value_usd); }, 1);
    $('count').textContent = rows.length.toLocaleString('en-US') + ' of ' + D.rows.length.toLocaleString('en-US') + ' rows';
    $('empty').hidden = rows.length > 0;
    $('rows').innerHTML = rows.map(function (r) {
      var chips = r.on_watchlist ? '<span class="chip watch">watchlist</span>' : '<span class="chip">below floor</span>';
      var width = Math.max(3, Math.round((r.implied_value_usd / max) * 100));
      var meta = [r.category || 'uncategorised', (r.chains || []).slice(0, 3).join(' · ')].filter(Boolean).join(' — ');
      return '<tr data-slug="' + esc(r.slug) + '"' + (state.sel === r.slug ? ' class="is-sel"' : '') + '>' +
        '<td class="rank">' + r.rank + '</td>' +
        '<td class="name"><b>' + esc(r.name) + '</b>' + chips + '<div class="meta">' + esc(meta) + '</div></td>' +
        '<td class="num">' + usd(r.tvl_usd) + '</td>' +
        '<td class="num">' + pct(r.change_7d) + '</td>' +
        '<td class="num">' + days(r.age_days) + '</td>' +
        '<td class="num">' + mult(r.value_multiple) + '<div class="meta" style="color:#6b7a99;font-size:11px">band ' + (r.band + 1) + '</div></td>' +
        '<td class="num imp"><b>' + full(r.implied_value_usd) + '</b>' +
          '<span class="range">' + usd(r.implied_low_usd) + ' – ' + usd(r.implied_high_usd) + '</span>' +
          '<span class="bar" style="display:block;height:4px;margin-top:5px;background:#182135;border-radius:99px"><i style="display:block;height:4px;width:' + width + '%;background:linear-gradient(90deg,#6cc4ff,#3fe0b0);border-radius:99px"></i></span></td>' +
        '<td class="num">' + usd(r.farm_cost_usd) + '<div class="meta" style="color:#6b7a99;font-size:11.5px">' + r.farm_days + 'd</div></td>' +
      '</tr>';
    }).join('');
  }

  /* ---------- the detail panel ---------- */
  function renderDetail() {
    var r = null, i;
    for (i = 0; i < D.rows.length; i++) if (D.rows[i].slug === state.sel) r = D.rows[i];
    if (!r) { $('detail').hidden = true; return; }
    var span = Math.max(1, r.implied_high_usd - r.implied_low_usd);
    var at = Math.round(((r.implied_value_usd - r.implied_low_usd) / span) * 100);
    var plan = r.farm_steps.map(function (s) {
      var text = s, cost = '', time = '';
      var ci = s.indexOf(' Cost: '), ti = s.indexOf(' Time: ');
      if (ci > -1 && ti > ci) { text = s.slice(0, ci); cost = s.slice(ci + 7, ti).replace(/\.$/, ''); time = s.slice(ti + 7).replace(/\.$/, ''); }
      return '<li>' + esc(text) + '<em>Cost: ' + esc(cost) + ' · Time: ' + esc(time) + '</em></li>';
    }).join('');
    var band = D.calibration.bands[r.band] || D.calibration.fit;
    $('detail-body').innerHTML =
      '<h2>' + esc(r.name) + '</h2>' +
      '<p class="where">#' + r.rank + ' · ' + esc(r.category || 'uncategorised') + ' · ' + esc((r.chains || []).join(', ') || 'chain not recorded') +
        ' · tracked since ' + esc(r.listed_at || 'unknown') + ' (' + (r.age_days === null ? 'age unknown' : r.age_days + ' days') + ')</p>' +
      '<div class="big">' + full(r.implied_value_usd) + '<small>implied value at the snapshot</small></div>' +
      '<div class="bar"><i style="width:' + Math.max(2, Math.min(100, at)) + '%"></i><u style="left:' + Math.max(0, Math.min(99, at)) + '%"></u></div>' +
      '<div class="legend"><span>low ' + usd(r.implied_low_usd) + '</span><span>high ' + usd(r.implied_high_usd) + '</span></div>' +
      '<div class="math">' +
        '<div><span>TVL in the snapshot</span><span>' + full(r.tvl_usd) + '</span></div>' +
        '<div><span>Curve (' + esc(r.band_from) + ', exponent ' + r.band_exponent + ')</span><span>' + usd(r.tvl_usd ** r.band_exponent * Math.pow(10, band.a)) + '</span></div>' +
        '<div><span>That is a multiple of</span><span>' + mult(r.value_multiple) + '</span></div>' +
        '<div><span>7-day growth × weight</span><span>' + (r.change_7d === null ? 'no report → 1.00×' : (r.change_7d > 0 ? '+' : '') + r.change_7d.toFixed(1) + '% → ' + r.growth_multiplier.toFixed(2) + '×') + '</span></div>' +
        '<div><span>Maturity (time with no token)</span><span>' + r.maturity_multiplier.toFixed(2) + '×</span></div>' +
        '<div><span>Curve × growth × maturity</span><span>' + full(r.implied_value_usd) + '</span></div>' +
        '<div><span>Band ' + (r.band + 1) + ' live scatter</span><span>' + band.low_ratio + '× – ' + band.high_ratio + '× (n=' + band.n + ')</span></div>' +
      '</div>' +
      '<h3 style="margin:16px 0 0;font-size:13px">Farm plan — ' + usd(r.farm_cost_usd) + ' of capital, ' + r.farm_days + ' days</h3>' +
      '<ol class="steps">' + plan + '</ol>' +
      '<p class="note">' + esc(r.name) + ' records no token in this snapshot. That is DefiLlama\'s record, not proof: a token may trade that the record does not carry. The implied value is this radar\'s own claim — ' +
      'the snapshot\'s TVL run through the curve its own size band measured — not a promise of a launch or a price.</p>';
    $('detail').hidden = false;
  }

  /* ---------- the live-token pane ---------- */
  function renderLive() {
    var c = D.calibration;
    var rows = D.live.map(function (r) {
      var err = r.error_pct === null ? '<span class="flat">—</span>' : pct(r.error_pct);
      return '<tr><td class="name"><b>' + esc(r.name) + '</b><div class="meta" style="color:#6b7a99;font-size:12px">' +
        esc(r.category || 'uncategorised') + ' — ' + esc((r.chains || []).slice(0, 3).join(' · ')) + '</div></td>' +
        '<td class="num">' + usd(r.tvl_usd) + '</td><td class="num">' + usd(r.mcap_usd) + '</td>' +
        '<td class="num">' + mult(r.multiple) + '</td><td class="num">' + usd(r.model_value_usd) + '</td>' +
        '<td class="num">' + err + '</td></tr>';
    }).join('');
    $('pane-live').innerHTML =
      '<h2>Live token — the protocols that already trade</h2>' +
      '<p>These are the snapshot\'s own protocols whose record carries a token and a market cap, shown apart from the ranked board: ' +
      'their value is the market\'s, not a model\'s. The last column runs the same curve on them, so the fit is visible protocol by ' +
      'protocol. A row whose model value sits far from the market cap is one the curve explains badly — that is the model\'s error, and ' +
      'it is shown, not hidden.</p>' +
      '<table class="cats"><thead><tr><th>Protocol</th><th class="num">TVL</th><th class="num">Market cap</th>' +
      '<th class="num">Market multiple</th><th class="num">Model value</th><th class="num">Model error</th></tr></thead>' +
      '<tbody>' + rows + '</tbody></table>' +
      '<p class="note">Leave-one-out over the ' + c.backtest_n + ' live protocols the curve can price: median error <b>' + c.backtest_error_pct +
      '%</b>, ' + c.backtest_within_half + '% within half of the market\'s own value, median ratio of prediction to market value ' +
      'within a factor of ' + Math.pow(10, c.backtest_log_ratio).toFixed(1) + '.</p>';
  }

  /* ---------- the method pane ---------- */
  function renderMethod() {
    var c = D.calibration;
    var estimators = c.estimators.map(function (e) {
      return '<tr' + (e.chosen ? ' style="background:#16304a"' : '') + '><td>' + (e.chosen ? '<b>' : '') + esc(e.name) + (e.chosen ? '</b>' : '') +
        '<div class="meta" style="color:#6b7a99;font-size:12px">' + esc(e.note) + '</div></td>' +
        '<td class="num">' + e.median_err_pct + '%</td><td class="num">' + e.within_half_pct + '%</td>' +
        '<td class="num">' + e.median_log_ratio + '</td><td>' + (e.chosen ? 'priced with' : '') + '</td></tr>';
    }).join('');
    var bands = c.bands.map(function (b) {
      return '<tr><td>' + esc(bandLabel(b)) + '</td><td class="num">' + b.n + '</td>' +
        '<td class="num">' + b.b.toFixed(3) + '</td><td class="num">' + b.r2.toFixed(2) + '</td>' +
        '<td class="num">' + b.low_ratio + '× – ' + b.high_ratio + '×</td>' +
        '<td>' + esc(b.sample.join(', ')) + '</td></tr>';
    }).join('');
    var cats = c.categories.slice(0, 14).map(function (k) {
      return '<tr><td>' + esc(k.category) + '</td><td class="num">' + k.live_n + '</td>' +
        '<td class="num">' + usd(k.median_tvl_usd) + '</td>' +
        '<td class="num">' + (k.error_pct === null ? '—' : k.error_pct + '%') + '</td>' +
        '<td>' + esc(k.sample.join(', ')) + '</td></tr>';
    }).join('');
    $('pane-method').innerHTML =
      '<h2>How a row is priced — ' + esc(D.model_version) + '</h2>' +
      '<p>The snapshot answers the pricing question itself: ' + c.live_n + ' of its protocols record both a TVL and a market cap, so the ' +
      'ratio the market pays for a book can be read straight off it. That ratio is not one number. It falls as a protocol grows — small ' +
      'books change hands at more than their TVL, the largest at a fraction of it — so a single multiple misprices both ends. The model ' +
      'therefore fits market cap against TVL as a power law on the snapshot\'s own live protocols, once per size band, and prices every ' +
      'pre-token protocol with the curve of its own band.</p>' +
      '<pre style="background:#0d1420;border:1px solid var(--line);border-radius:10px;padding:12px;overflow:auto;color:#cfe4ff;font-size:13px">' +
      'mcap ~ 10^a x tvl^b            fitted on the live protocols of the row&rsquo;s TVL quartile\n' +
      '                               whole market here: a=' + c.fit.a + ', b=' + c.fit.b + ', r2=' + c.fit.r2 + ', n=' + c.fit.n + '\n' +
      'growth     = clamp(change_7d, ' + D.model.growth_floor + ', ' + D.model.growth_cap + ')\n' +
      'growthMult = 1 + (growth / 100) x ' + D.model.growth_weight + '\n' +
      'maturity   = ' + D.model.maturity_floor + ' + (min(age_days, ' + D.model.maturity_days + ') / ' + D.model.maturity_days + ') ^ ' + D.model.maturity_power + ' x ' + D.model.maturity_range + '\n' +
      'implied    = max(1, round(10^(a + b x log10(tvl)) x growthMult x maturityMult))</pre>' +
      '<p><code>age_days</code> is how long the snapshot has tracked the protocol with no token in its record: a protocol that has run for ' +
      'years without one is past the stage where a launch is a rumour about an empty app, and the maturity term says so, rising with the ' +
      'square root of the age to a five-year cap. Where the record carries no start date, ' + D.model.unknown_age_days + ' days stands in. ' +
      'The implied value is floored at ' + D.model.multiple_floor + '× TVL and capped at ' + D.model.multiple_cap + '× so no single band can ' +
      'price a protocol at a number the market never paid for anything.</p>' +
      '<h3>The five estimators, each backtested leave-one-out on the same live protocols</h3>' +
      '<p>A protocol is priced from the others, never from itself, and the error is the distance between that price and the market cap the ' +
      'snapshot records. The last column names the one this board prices with.</p>' +
      '<table class="cats"><thead><tr><th>Estimator</th><th class="num">Median error</th><th class="num">Within half</th>' +
      '<th class="num">Median |log ratio|</th><th></th></tr></thead><tbody>' + estimators + '</tbody></table>' +
      '<h3>The curves, band by band</h3>' +
      '<table class="cats"><thead><tr><th>Size band</th><th class="num">Live</th><th class="num">Exponent b</th>' +
      '<th class="num">r2</th><th class="num">Scatter of residuals</th><th>Largest comparables</th></tr></thead><tbody>' + bands + '</tbody></table>' +
      '<p>The exponent says how value scales with size inside the band: above 1, a dollar of TVL is worth more the bigger the book; near 0, ' +
      'the band\'s protocols are valued at a flat level rather than against their TVL. The middle half of each band\'s residuals becomes the ' +
      'range every row states, so a row shows its own uncertainty rather than one number pretending to be certain.</p>' +
      '<h3>How the curve lands, category by category</h3>' +
      '<table class="cats"><thead><tr><th>Category</th><th class="num">Live</th><th class="num">Median TVL</th>' +
      '<th class="num">Median error</th><th>Largest comparables</th></tr></thead><tbody>' + cats + '</tbody></table>' +
      '<p>A category whose error is high is one where TVL explains little — its protocols are priced on narrative, not on the size of the ' +
      'book — and the row\'s range is wide for exactly that reason. The model does not correct for it by hand: it states it.</p>' +
      '<h3>What this radar does not claim</h3>' +
      '<p>It does not predict whether or when a protocol issues a token, and a record carrying no token is not proof that none trades. It ' +
      'ranks the protocols that record none by what a launch would be worth <i>if the record stayed as it is</i>, and it gives each one a ' +
      'plan to farm. Every figure is the snapshot\'s: TVL, the seven-day change, the start date of the record, and the market caps of the ' +
      'protocols that already trade. No protocol is special-cased; the board\'s order would change if the snapshot did.</p>';
  }

  /* ---------- tabs ---------- */
  function setView(v) {
    state.view = v;
    var tabs = document.querySelectorAll('.tab'), i;
    for (i = 0; i < tabs.length; i++) {
      var on = tabs[i].getAttribute('data-view') === v;
      tabs[i].className = on ? 'tab is-on' : 'tab';
      tabs[i].setAttribute('aria-selected', on ? 'true' : 'false');
    }
    var isBoard = v === 'board';
    document.querySelector('.grid').hidden = !isBoard;
    $('toolbar').hidden = !isBoard;
    $('pane-method').hidden = v !== 'method';
    $('pane-live').hidden = v !== 'live';
    if (!isBoard) $('detail').hidden = true;
    else renderDetail();
  }

  /* ---------- state in the hash, so a view can be linked and screenshotted ---------- */
  function hash() {
    var parts = ['view=' + encodeURIComponent(state.view)];
    if (state.q) parts.push('q=' + encodeURIComponent(state.q));
    if (state.cat) parts.push('cat=' + encodeURIComponent(state.cat));
    if (state.chain) parts.push('chain=' + encodeURIComponent(state.chain));
    if (state.floor) parts.push('floor=' + state.floor);
    if (state.watch) parts.push('watch=1');
    if (state.growing) parts.push('growing=1');
    parts.push('sort=' + state.sort, 'dir=' + state.dir);
    if (state.sel) parts.push('sel=' + encodeURIComponent(state.sel));
    return parts.join('&');
  }
  function readHash() {
    var h = location.hash.replace(/^#/, '');
    if (!h) return;
    h.split('&').forEach(function (kv) {
      var i = kv.indexOf('=');
      if (i < 1) return;
      var k = decodeURIComponent(kv.slice(0, i)), v = decodeURIComponent(kv.slice(i + 1));
      if (k === 'view') state.view = v;
      else if (k === 'q') state.q = v;
      else if (k === 'cat') state.cat = v;
      else if (k === 'chain') state.chain = v;
      else if (k === 'floor') state.floor = Number(v) || 0;
      else if (k === 'watch') state.watch = v === '1';
      else if (k === 'growing') state.growing = v === '1';
      else if (k === 'sort') state.sort = v;
      else if (k === 'dir') state.dir = Number(v) || 1;
      else if (k === 'sel') state.sel = v;
    });
    if (location.hash !== '#' + hash()) history.replaceState(null, '', '#' + hash());
  }

  /* ---------- boot ---------- */
  function boot() {
    if (!D) { document.body.innerHTML = '<p style="padding:24px">data.js did not load: the page needs it beside the dashboard.</p>'; return; }
    var c = D.calibration;
    $('f-date').textContent = D.as_of;
    $('f-model').textContent = D.model_version;
    $('f-board').textContent = D.board_size.toLocaleString('en-US');
    $('f-watch').textContent = D.watchlist_size;
    $('f-mult').textContent = c.live_n + ' live';

    var cats = {}, chains = {};
    D.rows.forEach(function (r) {
      var k = r.category || 'Uncategorised'; cats[k] = (cats[k] || 0) + 1;
      (r.chains || []).forEach(function (ch) { chains[ch] = (chains[ch] || 0) + 1; });
    });
    $('cat').innerHTML = '<option value="">all</option>' + Object.keys(cats).sort().map(function (k) {
      return '<option value="' + esc(k) + '">' + esc(k) + ' (' + cats[k] + ')</option>';
    }).join('');
    $('chain').innerHTML = '<option value="">all</option>' + Object.keys(chains).sort(function (a, b) { return chains[b] - chains[a]; }).slice(0, 24).map(function (k) {
      return '<option value="' + esc(k) + '">' + esc(k) + ' (' + chains[k] + ')</option>';
    }).join('');

    readHash();
    $('q').value = state.q; $('cat').value = state.cat; $('chain').value = state.chain;
    $('floor').value = String(state.floor); $('watch').checked = state.watch; $('growing').checked = state.growing;

    $('foot-note').innerHTML = 'Source: ' + esc(D.source) + ' · floor ' + usd(D.floor_usd) + ' · ' + D.early_size +
      ' rows below the floor, ' + D.watchlist_size + ' on it, ' + D.live_size + ' live protocols shown apart · priced by ' + esc(D.model_version) +
      ' — the implied value is this entry&rsquo;s own claim, never a promise of a launch or a price.';

    renderRows(); renderLive(); renderMethod(); setView(state.view);

    $('q').addEventListener('input', function (e) { state.q = e.target.value; renderRows(); });
    $('cat').addEventListener('change', function (e) { state.cat = e.target.value; renderRows(); });
    $('chain').addEventListener('change', function (e) { state.chain = e.target.value; renderRows(); });
    $('floor').addEventListener('change', function (e) { state.floor = Number(e.target.value); renderRows(); });
    $('watch').addEventListener('change', function (e) { state.watch = e.target.checked; renderRows(); });
    $('growing').addEventListener('change', function (e) { state.growing = e.target.checked; renderRows(); });
    document.querySelectorAll('thead th[data-sort]').forEach(function (th) {
      th.addEventListener('click', function () {
        var k = th.getAttribute('data-sort');
        if (state.sort === k) state.dir = -state.dir; else { state.sort = k; state.dir = k === 'name' || k === 'rank' ? 1 : -1; }
        renderRows();
      });
    });
    $('rows').addEventListener('click', function (e) {
      var tr = e.target.closest('tr[data-slug]');
      if (!tr) return;
      var slug = tr.getAttribute('data-slug');
      state.sel = state.sel === slug ? null : slug;
      renderRows(); renderDetail();
    });
    $('close').addEventListener('click', function () { state.sel = null; renderRows(); renderDetail(); });
    document.querySelectorAll('.tab').forEach(function (t) {
      t.addEventListener('click', function () { setView(t.getAttribute('data-view')); });
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();

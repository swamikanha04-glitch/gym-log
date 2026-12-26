'use strict';
// Chhota SVG line chart. Data nahi hai to khali message dikhata hai.
// points: [{t: number (x position, jaise din ka number), y: number, label: 'text'}]
// opts.target: optional dashed line ki value, opts.unit: 'kg'
function lineChart(points, opts) {
  opts = opts || {};
  if (!points.length) return '<p class="empty">Abhi data nahi hai.</p>';
  var W = 320, H = 150, L = 42, R = 12, T = 12, B = 26;
  var ys = points.map(function (p) { return p.y; });
  var dMin = Math.min.apply(null, ys), dMax = Math.max.apply(null, ys);
  var all = ys.slice();
  if (opts.target != null) all.push(opts.target);
  var min = Math.min.apply(null, all), max = Math.max.apply(null, all);
  if (min === max) { min -= 1; max += 1; }
  var space = (max - min) * 0.12;
  min -= space; max += space;
  var ts = points.map(function (p) { return p.t; });
  var t0 = Math.min.apply(null, ts), t1 = Math.max.apply(null, ts);
  function X(t) { return t1 === t0 ? L + (W - L - R) / 2 : L + (t - t0) / (t1 - t0) * (W - L - R); }
  function Y(y) { return T + (max - y) / (max - min) * (H - T - B); }
  function f(n) { return Math.round(n * 10) / 10; }
  var s = '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Chart">';
  s += '<line class="axis" x1="' + L + '" y1="' + (H - B) + '" x2="' + (W - R) + '" y2="' + (H - B) + '"/>';
  s += '<line class="axis" x1="' + L + '" y1="' + T + '" x2="' + L + '" y2="' + (H - B) + '"/>';
  s += '<text class="lbl" x="' + (L - 4) + '" y="' + (Y(dMax) + 3) + '" text-anchor="end">' + f(dMax) + '</text>';
  if (dMin !== dMax) s += '<text class="lbl" x="' + (L - 4) + '" y="' + (Y(dMin) + 3) + '" text-anchor="end">' + f(dMin) + '</text>';
  if (opts.target != null) {
    s += '<line class="target" x1="' + L + '" y1="' + Y(opts.target) + '" x2="' + (W - R) + '" y2="' + Y(opts.target) + '"/>';
    s += '<text class="lbl tgt" x="' + (W - R) + '" y="' + (Y(opts.target) - 3) + '" text-anchor="end">target ' + f(opts.target) + '</text>';
  }
  var sorted = points.slice().sort(function (a, b) { return a.t - b.t; });
  if (sorted.length > 1) {
    s += '<polyline class="line" points="' + sorted.map(function (p) { return X(p.t) + ',' + Y(p.y); }).join(' ') + '"/>';
  }
  sorted.forEach(function (p) {
    s += '<circle class="dot" cx="' + X(p.t) + '" cy="' + Y(p.y) + '" r="3.5"><title>' + p.label + ': ' + f(p.y) + '</title></circle>';
  });
  s += '<text class="lbl" x="' + L + '" y="' + (H - 8) + '" text-anchor="start">' + sorted[0].label + '</text>';
  if (sorted.length > 1) s += '<text class="lbl" x="' + (W - R) + '" y="' + (H - 8) + '" text-anchor="end">' + sorted[sorted.length - 1].label + '</text>';
  return s + '</svg>';
}

/*
 * dc-lite: a tiny runtime that renders the site's page templates exactly as the design canvas does.
 * Each page carries its markup in <template id="dc-tpl"> and a Component class (renderVals) in a script.
 * Supports {{path}} holes in text and attributes, <sc-for list as>, <sc-if value>, onClick="{{fn}}".
 * No dependencies, no build step.
 */
(function () {
  'use strict';

  var HOLE = /\{\{\s*([^}]+?)\s*\}\}/g;
  var WHOLE = /^\s*\{\{\s*([^}]+?)\s*\}\}\s*$/;

  function lookup(scope, path) {
    if (path === 'true') return true;
    if (path === 'false') return false;
    if (/^-?\d+(\.\d+)?$/.test(path)) return Number(path);
    var parts = path.split('.'), v = scope[parts[0]];
    for (var i = 1; i < parts.length && v != null; i++) v = v[parts[i]];
    return v;
  }
  function str(v) { return v == null || v === false || v === true ? '' : String(v); }
  function interp(text, scope) { return text.replace(HOLE, function (_, p) { return str(lookup(scope, p)); }); }

  /* build DOM for a list of template nodes into parent (before `before`); return an updater */
  function build(nodes, parent, before) {
    var ups = [], made = [];
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      if (n.nodeType === 3) {
        var tn = document.createTextNode(n.nodeValue);
        if (n.nodeValue.indexOf('{{') >= 0) ups.push(textUp(tn, n.nodeValue));
        parent.insertBefore(tn, before || null); made.push(tn);
      } else if (n.nodeType === 1) {
        var name = n.localName;
        if (name === 'sc-for') { var f = forBlock(n, parent, before); ups.push(f.update); made.push(f); }
        else if (name === 'sc-if') { var c = ifBlock(n, parent, before); ups.push(c.update); made.push(c); }
        else { var el = element(n, ups); parent.insertBefore(el, before || null); made.push(el); }
      }
    }
    return { nodes: made, update: function (s) { for (var j = 0; j < ups.length; j++) ups[j](s); } };
  }

  function textUp(tn, src) { var last; return function (s) { var v = interp(src, s); if (v !== last) { tn.nodeValue = v; last = v; } }; }

  function element(tpl, ups) {
    var el = tpl.cloneNode(false), attrs = Array.prototype.slice.call(tpl.attributes);
    attrs.forEach(function (a) {
      var nm = a.name, val = a.value;
      if (nm.indexOf('hint-') === 0) { el.removeAttribute(nm); return; }
      if (val.indexOf('{{') < 0) return;
      el.removeAttribute(nm);
      var whole = WHOLE.exec(val);
      if (nm.indexOf('on') === 0 && whole) {
        var fn = null, path = whole[1];
        el.addEventListener(nm.slice(2).toLowerCase(), function (e) { if (typeof fn === 'function') fn(e); });
        ups.push(function (s) { fn = lookup(s, path); });
        return;
      }
      var last;
      ups.push(function (s) {
        var v;
        if (whole) { v = lookup(s, whole[1]); v = v == null ? null : String(v); } else v = interp(val, s);
        if (v === last) return; last = v;
        if (v == null) el.removeAttribute(nm); else el.setAttribute(nm, v);
      });
    });
    var kids = build(tpl.childNodes, el, null);
    ups.push(kids.update);
    return el;
  }

  function forBlock(tpl, parent, before) {
    var anchor = document.createComment('for'), listPath = (WHOLE.exec(tpl.getAttribute('list') || '') || [])[1], as = tpl.getAttribute('as') || 'item', insts = [];
    parent.insertBefore(anchor, before || null);
    return { anchor: anchor, update: function (s) {
      var list = lookup(s, listPath) || [];
      for (var i = 0; i < list.length; i++) {
        var cs = Object.create(s); cs[as] = list[i]; cs.$index = i;
        if (!insts[i]) insts[i] = build(tpl.childNodes, anchor.parentNode, anchor);
        insts[i].update(cs);
      }
      while (insts.length > list.length) insts.pop().nodes.forEach(remove);
    }, clear: function () { insts.forEach(function (it) { it.nodes.forEach(remove); }); insts = []; remove(anchor); } };
  }

  function ifBlock(tpl, parent, before) {
    var anchor = document.createComment('if'), path = (WHOLE.exec(tpl.getAttribute('value') || '') || [])[1], inst = null;
    parent.insertBefore(anchor, before || null);
    return { anchor: anchor, update: function (s) {
      if (lookup(s, path)) { if (!inst) inst = build(tpl.childNodes, anchor.parentNode, anchor); inst.update(s); }
      else if (inst) { inst.nodes.forEach(remove); inst = null; }
    }, clear: function () { if (inst) inst.nodes.forEach(remove); inst = null; remove(anchor); } };
  }
  function remove(x) { if (x && typeof x.clear === 'function') x.clear(); else if (x && x.parentNode) x.parentNode.removeChild(x); }

  /* the component base the page scripts extend */
  var THEME_KEY = 'sr-theme', current = null;
  function DCLogic(props) { this.props = props || {}; this.state = {}; }
  DCLogic.prototype.setState = function (patch) {
    if (typeof patch === 'function') patch = patch(this.state, this.props);
    if (patch) { Object.assign(this.state, patch); if (patch.theme) { try { localStorage.setItem(THEME_KEY, patch.theme); } catch (e) {} } }
    schedule();
  };
  DCLogic.prototype.forceUpdate = function () { schedule(); };
  window.DCLogic = DCLogic;

  var view = null, queued = false;
  function schedule() { if (queued) return; queued = true; requestAnimationFrame(function () { queued = false; render(); }); }
  function render() {
    var vals = current.renderVals() || {};
    view.update(vals);
    var top = document.getElementById('dc-root').firstElementChild;
    if (top) { var bg = getComputedStyle(top).backgroundColor; document.documentElement.style.background = bg; }
  }

  window.DC = {
    mount: function (Component, defaults) {
      var props = Object.assign({}, defaults || {});
      try { var saved = localStorage.getItem(THEME_KEY); if (saved) props.theme = saved; } catch (e) {}
      current = new Component(props);
      var root = document.getElementById('dc-root'), tpl = document.getElementById('dc-tpl').content;
      view = build(tpl.childNodes, root, null);
      render();
      if (typeof current.componentDidMount === 'function') current.componentDidMount();
      window.addEventListener('pagehide', function () { if (typeof current.componentWillUnmount === 'function') current.componentWillUnmount(); });
    }
  };
})();

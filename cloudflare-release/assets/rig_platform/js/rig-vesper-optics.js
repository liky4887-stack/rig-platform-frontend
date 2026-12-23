// Decorative adaptation of the supplied Vesper glass optics. No form or data hooks.
(() => {
 const svgNS='http://www.w3.org/2000/svg';
 const nodes=new Map();let serial=0;
 const reflectionArt=()=>`/assets/rig_platform/images/rig-vesper-reflections${document.documentElement.dataset.rigTheme==='dark'?'-dark':''}.svg?v=warm-1`;
 window.addEventListener('rig-theme-change',()=>{for(const s of nodes.values())for(const img of [s.glare,s.distortion])img.setAttribute('href',reflectionArt());});
 const selector='.rig-glass-login[data-path=login] .for-login .page-card,.rp-point-panel.rig-glass-detail,.rp-vesper-surface';
 const add=(parent,tag,attrs={})=>{const elem=document.createElementNS(svgNS,tag);for(const [name,value] of Object.entries(attrs))elem.setAttribute(name,value);parent.append(elem);return elem;};
 const set=(elem,attrs)=>{for(const [name,value] of Object.entries(attrs))elem.setAttribute(name,value);};
 function lens(w,h,cut,inset=1){
  const x=w-inset,y=h-inset,r=Math.max(4,25-inset),b=7,n=cut+inset*(Math.SQRT2-1);
  return `M${n+b} ${inset}H${x-r}Q${x} ${inset} ${x} ${inset+r}V${h-n-b}Q${x} ${h-n} ${x-b} ${h-n+b}L${w-n+b} ${y-b}Q${w-n} ${y} ${w-n-b} ${y}H${inset+r}Q${inset} ${y} ${inset} ${y-r}V${n+b}Q${inset} ${n} ${inset+b} ${n-b}L${n-b} ${inset+b}Q${n} ${inset} ${n+b} ${inset}Z`;
 }
 const shard='M17 2H47Q56 2 49 9L10 48Q2 56 2 46V18Q2 2 17 2Z';
 const shardGlint='M6 35V18Q6 6 18 6H34';
 const gradient=(defs,id,stops)=>{const g=add(defs,'linearGradient',{id,x1:0,y1:0,x2:.89,y2:1});for(const [offset,color,opacity] of stops)add(g,'stop',{offset,'stop-color':color,'stop-opacity':opacity});};
 function make(card){
  const id=`rp-vesper-${++serial}`,url=suffix=>`url(#${id}-${suffix})`;
  const diffuser=document.createElement('i');diffuser.className='rp-vesper-diffuser';diffuser.setAttribute('aria-hidden','true');card.prepend(diffuser);
  const svg=add(card,'svg',{class:'rp-vesper-optics','aria-hidden':'true',focusable:'false',preserveAspectRatio:'none'});
  const defs=add(svg,'defs');
  const clip=add(add(defs,'clipPath',{id:`${id}-face`}), 'path');
  const rimClip=add(add(defs,'clipPath',{id:`${id}-bevel`}), 'path',{'clip-rule':'evenodd'});
  gradient(defs,`${id}-surface`,[[0,'var(--rig-muted)',.89],[.38,'var(--rig-card)',.90],[.7,'var(--rig-accent)',.90],[1,'var(--rig-sand)',.86]]);
  gradient(defs,`${id}-rim`,[[0,'var(--rig-glint)',.9],[.15,'var(--rig-sand)',.69],[.36,'var(--rig-coffee-soft)',.26],[.52,'var(--rig-glint)',.65],[.68,'var(--rig-gold)',.22],[.88,'var(--rig-sand)',.72],[1,'var(--rig-glint)',.92]]);
  gradient(defs,`${id}-gem`,[[0,'var(--rig-glint)',.38],[.22,'var(--rig-sand)',.24],[.45,'var(--rig-accent)',.26],[.73,'var(--rig-sand)',.25],[.86,'var(--rig-glint)',.6],[1,'var(--rig-glint)',.36]]);
  const displace=add(defs,'filter',{id:`${id}-bend`,x:'-12%',y:'-12%',width:'124%',height:'124%','color-interpolation-filters':'sRGB'});
  add(displace,'feTurbulence',{type:'fractalNoise',baseFrequency:'.011 .016',numOctaves:2,seed:7,result:'surface'});
  add(displace,'feDisplacementMap',{in:'SourceGraphic',in2:'surface',scale:30,xChannelSelector:'R',yChannelSelector:'G'});
  const shell=add(svg,'path',{fill:url('surface'),stroke:'var(--rig-border)','stroke-width':3});
  const glare=add(svg,'image',{href:reflectionArt(),'clip-path':url('face'),preserveAspectRatio:'none'});
  const bevel=add(svg,'path',{fill:url('gem'),'fill-rule':'evenodd',opacity:.72});
  const distortion=add(svg,'image',{href:reflectionArt(),'clip-path':url('bevel'),filter:url('bend'),preserveAspectRatio:'none',opacity:.76});
  const highlight=add(svg,'path',{fill:'none',stroke:url('rim'),opacity:.45,class:'rp-vesper-rim-glint'});
  const edge=add(svg,'path',{fill:'none',stroke:url('rim'),'stroke-width':1.65});
  const inside=add(svg,'path',{fill:'none',stroke:url('rim'),'stroke-width':.85,opacity:.49});
  const shards=['tl','br'].map(corner=>{const group=add(svg,'g',{'data-glass-fragment':corner});add(group,'path',{d:shard,fill:url('gem'),stroke:url('rim'),'stroke-width':1.35});add(group,'path',{d:shardGlint,fill:'none',stroke:'var(--rig-glint)','stroke-opacity':.37,'stroke-width':.75});return group;});
  const shapes={svg,diffuser,clip,rimClip,shell,glare,bevel,distortion,edge,inside,highlight,shards};
  nodes.set(card,shapes);resize.observe(card);
 }
 const resize=new ResizeObserver(changes=>{
  for(const {target,contentRect} of changes){
   const s=nodes.get(target);if(!s||!contentRect.width||!contentRect.height)continue;
   const w=target.clientWidth,h=target.clientHeight;
   const cut=Math.min(69,w*.155,h*.29),inset=Math.min(14,w*.029), fragment=Math.max(25,cut-6)/56;
   const outside=lens(w,h,cut),inside=lens(w,h,cut,inset),ring=`${outside} ${inside}`;
   set(s.svg,{viewBox:`0 0 ${w} ${h}`});set(s.clip,{d:outside});set(s.rimClip,{d:ring});set(s.shell,{d:outside});set(s.edge,{d:outside});set(s.inside,{d:inside});set(s.bevel,{d:ring});
   s.diffuser.style.clipPath=`path("${inside}")`;set(s.highlight,{d:lens(w,h,cut,inset*.34),'stroke-width':inset*.26});
   for(const art of [s.glare,s.distortion])set(art,{width:w,height:h});
   set(s.shards[0],{transform:`scale(${fragment})`});set(s.shards[1],{transform:`translate(${w} ${h}) rotate(180) scale(${fragment})`});
   target.classList.add('rp-vesper-ready');
  }
 });
 function refresh(){
  for(const card of nodes.keys())if(!card.isConnected){resize.unobserve(card);nodes.delete(card);}
  for(const card of document.querySelectorAll(selector))if(!nodes.has(card))make(card);
 }
 refresh();new MutationObserver(changes=>{
  if(changes.some(c=>[...c.addedNodes,...c.removedNodes].some(node=>node.nodeType===1)))refresh();
 }).observe(document.body,{childList:true,subtree:true});
})();


// === rig-frappe-bridge-marker v1 ===
(function () {
  'use strict';
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (!document.getElementById('rig-animated')) return;

  var esc = function (v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[c];
    });
  };
  var toEn = function (s) { return String(s).replace(/[٠-٩]/g, function (d) { return String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)); }); };
  var toEnNum = function (s) { var n = parseInt(toEn(s), 10); return isNaN(n) ? null : n; };
  var pendingSlot = null;
  var _initialized = false;

  function api(rel) {
    var clean = String(rel || '').replace(/^\/+/, '');
    if (clean.indexOf('api/') !== 0) clean = 'api/' + clean;
    return '/' + clean;
  }

  async function fetchJson(url, opts) {
    var merged = Object.assign({ credentials: 'same-origin', headers: { accept: 'application/json' } }, opts || {});
    var r = await fetch(url, merged);
    var text = await r.text();
    var j;
    try { j = text ? JSON.parse(text) : {}; } catch (e) { j = { raw: text }; }
    if (!r.ok) {
      var msg = j.exception || j._server_messages || j.message || j.error || ('HTTP ' + r.status);
      if (typeof msg !== 'string') msg = JSON.stringify(msg).slice(0, 400);
      throw new Error(msg);
    }
    return j;
  }

  async function getLoggedUser() {
    try {
      var j = await fetchJson(api('method/frappe.auth.get_logged_user'));
      var u = j && j.message;
      return (u && u !== 'Guest') ? u : null;
    } catch (e) { return null; }
  }

  async function getCsrf() {
    try {
      var j = await fetchJson(api('method/frappe.sessions.get_csrf_token'));
      if (j && j.message) return j.message;
    } catch (e) {}
    var m = document.cookie.match(/(?:^|;\s*)csrf_token=([^;]+)/);
    return m ? decodeURIComponent(m[1]) : '';
  }

  async function postJson(rel, body) {
    var csrf = await getCsrf();
    var h = { 'content-type':'application/json', accept:'application/json' };
    if (csrf) h['X-Frappe-CSRF-Token'] = csrf;
    return fetchJson(api(rel), { method:'POST', headers:h, body:JSON.stringify(body) });
  }

  async function postForm(rel, fields) {
    var csrf = await getCsrf();
    var h = { 'content-type':'application/x-www-form-urlencoded', accept:'application/json' };
    if (csrf) h['X-Frappe-CSRF-Token'] = csrf;
    return fetchJson(api(rel), { method:'POST', headers:h, body:new URLSearchParams(fields).toString() });
  }

  function ensureStyles() {
    if (document.getElementById('rig-frappe-styles')) return;
    var style = document.createElement('style');
    style.id = 'rig-frappe-styles';
    style.textContent = [
      '#rig-frappe-dialog{direction:ltr;max-width:min(920px,96vw);width:96vw;border:1px solid #444;border-radius:14px;padding:0;background:#111;color:#eee;font:14px system-ui;box-shadow:0 20px 60px rgba(0,0,0,.55)}',
      '#rig-frappe-dialog::backdrop{background:rgba(0,0,0,.6)}',
      '#rig-frappe-dialog .rf-head{display:flex;justify-content:space-between;gap:12px;padding:12px 16px;border-bottom:1px solid #333;background:#181818;border-radius:14px 14px 0 0}',
      '#rig-frappe-dialog .rf-head h3{margin:0;font-size:16px;color:#fff}',
      '#rig-frappe-dialog .rf-close{background:#333;color:#fff;border:0;border-radius:8px;padding:6px 10px;cursor:pointer}',
      '#rig-frappe-dialog .rf-body{padding:14px 16px;max-height:74vh;overflow:auto}',
      '#rig-frappe-dialog table{width:100%;border-collapse:collapse;margin:8px 0 14px}',
      '#rig-frappe-dialog td,#rig-frappe-dialog th{border-bottom:1px solid #333;padding:6px 4px;text-align:left}',
      '#rig-frappe-dialog label{display:block;margin:8px 0 4px;color:#aaa;font-size:12px}',
      '#rig-frappe-dialog input,#rig-frappe-dialog select,#rig-frappe-dialog textarea{width:100%;box-sizing:border-box;padding:8px;border-radius:8px;border:1px solid #444;background:#1c1c1c;color:#eee}',
      '#rig-frappe-dialog textarea{min-height:70px;font-family:ui-monospace,monospace}',
      '#rig-frappe-dialog button.rf-primary{background:#e2f23a;color:#111;border:0;border-radius:8px;padding:9px 14px;font-weight:700;cursor:pointer;margin:6px 6px 0 0}',
      '#rig-frappe-dialog button.rf-secondary{background:#333;color:#eee;border:0;border-radius:8px;padding:9px 14px;cursor:pointer;margin:6px 6px 0 0}',
      '#rig-frappe-dialog .rf-msg{margin:8px 0;padding:8px 10px;border-radius:8px;background:#1f2a1f;color:#bfe3bf;white-space:pre-wrap}',
      '#rig-frappe-dialog .rf-err{background:#2a1f1f;color:#ffb3b3}',
      '#rig-frappe-status{position:fixed;top:8px;left:8px;z-index:2147483647;background:#111;color:#eee;border:1px solid #444;padding:7px 11px;border-radius:9px;font:13px system-ui;cursor:pointer;direction:ltr}',
      '#rig-frappe-status.ok{border-color:#5f7f2f}'
    ].join('\n');
    document.head.appendChild(style);
  }

  function closeDialog() {
    var d = document.getElementById('rig-frappe-dialog');
    if (d) d.remove();
  }

  function openDialog(title, bodyHtml) {
    ensureStyles(); closeDialog();
    var d = document.createElement('dialog');
    d.id = 'rig-frappe-dialog';
    d.innerHTML = '<div class="rf-head"><h3>' + esc(title) + '</h3><button class="rf-close" type="button">×</button></div><div class="rf-body">' + bodyHtml + '</div>';
    d.querySelector('.rf-close').onclick = closeDialog;
    document.body.appendChild(d);
    if (typeof d.showModal === 'function') d.showModal();
    else d.setAttribute('open', '');
    return d;
  }

  async function showGateDialog() {
  var d = openDialog('Access code',
    '<p style="margin:0 0 12px;color:#aaa;font-size:13px">Enter the access code to view and edit rig records.</p>' +
    '<label>Access code</label><input id="rf-code" type="password" autocomplete="off" dir="ltr" autofocus>' +
    '<button class="rf-primary" id="rf-code-btn" type="button">Unlock</button>' +
    '<div class="rf-msg" id="rf-code-msg"></div>'
  );
  var input = d.querySelector('#rf-code');
  var msg = d.querySelector('#rf-code-msg');
  var btn = d.querySelector('#rf-code-btn');
  var submit = async function () {
    var code = input.value.trim();
    if (!code) { msg.textContent = 'Enter the access code.'; return; }
    btn.disabled = true;
    msg.className = 'rf-msg'; msg.textContent = 'Checking...';
    try {
      var r = await fetch('/rig-gate/login', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify({ code: code }) });
      var j = {}; try { j = await r.json(); } catch (e) {}
      if (!r.ok) { msg.className = 'rf-msg rf-err'; msg.textContent = j.error === 'incorrect_code' ? 'Wrong code. Try again.' : (j.error || ('HTTP ' + r.status)); btn.disabled = false; return; }
      closeDialog(); await updateStatusPill();
      if (pendingSlot) { var n = pendingSlot; pendingSlot = null; await showRigDialog(n); }
    } catch (e) { msg.className = 'rf-msg rf-err'; msg.textContent = 'Error: ' + e.message; } finally { btn.disabled = false; }
  };
  btn.onclick = submit;
  input.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') submit(); });
  setTimeout(function () { try { input.focus(); } catch (e) {} }, 100);
}
async function checkGate() {
  try { var r = await fetch('/rig-gate/status', { credentials: 'same-origin' }); if (!r.ok) return false; var j = await r.json(); return Boolean(j && j.authenticated); } catch (e) { return false; }
}
async function showRigDialog(n) {
    var ok = await checkGate();
    if (!ok) { pendingSlot = n; await showGateDialog(); return; }

    var rigs;
    try {
      var rigsRes = await fetchJson(api('resource/Rig?fields=' + encodeURIComponent('["*"]') + '&limit_page_length=0&order_by=' + encodeURIComponent('name asc')));
      rigs = rigsRes.data || [];
    } catch (e) {
      openDialog('Error', '<div class="rf-msg rf-err">Failed to load rigs: ' + esc(e.message) + '</div>');
      return;
    }

    var rig = rigs[n - 1] || null;
    if (!rig) {
      var p = String(n).padStart(2, '0');
      for (var i = 0; i < rigs.length; i++) {
        var r = rigs[i];
        if (String(r.name || '').indexOf(p) >= 0 || String(r.rig_name || '').indexOf(p) >= 0) { rig = r; break; }
      }
    }
    if (!rig) { showCreateRigDialog(n); return; }

    var reports = [];
    try {
      var filt = encodeURIComponent(JSON.stringify([['rig', '=', rig.name]]));
      var repsRes = await fetchJson(api('resource/Daily%20Report?fields=' + encodeURIComponent('["name","report_date","tour","docstatus","rig"]') + '&filters=' + filt + '&limit_page_length=20&order_by=' + encodeURIComponent('report_date desc')));
      reports = repsRes.data || [];
    } catch (e) { reports = []; }

    var rigTable = '<table><tbody>' +
      '<tr><th>Name</th><td>' + esc(rig.name) + '</td></tr>' +
      '<tr><th>Rig name</th><td>' + esc(rig.rig_name || '') + '</td></tr>' +
      '<tr><th>Status</th><td>' + esc(rig.current_status || '') + '</td></tr>' +
      '<tr><th>Type</th><td>' + esc(rig.rig_type || '') + '</td></tr>' +
      '<tr><th>Location</th><td>' + esc(rig.location || '') + '</td></tr>' +
      '</tbody></table>';

    var reportRows = reports.length
      ? reports.map(function (r) { return '<tr><td>' + esc(r.name) + '</td><td>' + esc(r.report_date || '') + '</td><td>' + esc(r.tour || '') + '</td><td>' + esc(r.docstatus) + '</td></tr>'; }).join('')
      : '<tr><td colspan="4">No Daily Reports for this rig yet.</td></tr>';

    var dtList = ['Rig','Daily Report','HSE Incident','Crew Member','Crew Certificate','Spare Part','Repair Log','Rig Meter Reading','Rig Status Change','Rig Hours Entry','Rig Maintenance Order','Maintenance Rule','Rate Tier','IADC Code','Code Class','Automation Report','Controlled Document','Copilot Proposal','WITSML Curve Map'];

    var body = rigTable +
      '<h4>Recent Daily Reports</h4>' +
      '<table><thead><tr><th>Name</th><th>Date</th><th>Tour</th><th>Docstatus</th></tr></thead><tbody>' + reportRows + '</tbody></table>' +
      '<h4>Create Daily Report (draft)</h4>' +
      '<button class="rf-primary" id="rf-create-dr" type="button">Create Daily Report</button>' +
      '<div class="rf-msg" id="rf-create-dr-msg"></div>' +
      '<h4>Create any record</h4>' +
      '<label>DocType</label><select id="rf-dt-select"><option value="">-- choose --</option>' +
        dtList.map(function (dt) { return '<option value="' + esc(dt) + '">' + esc(dt) + '</option>'; }).join('') +
      '</select>' +
      '<div id="rf-dt-form"></div>';

    var d = openDialog('Rig ' + (rig.rig_name || rig.name) + ' — Frappe backend', body);

    d.querySelector('#rf-create-dr').onclick = async function () {
      var msg = d.querySelector('#rf-create-dr-msg');
      msg.className = 'rf-msg'; msg.textContent = 'Preparing...';
      try {
        var metaRes = await fetchJson(api('resource/DocType/Daily%20Report'));
        var meta = metaRes.data;
        var fields = meta.fields || [];
        var getF = function (fn) { for (var i = 0; i < fields.length; i++) if (fields[i].fieldname === fn) return fields[i]; return null; };
        var today = new Date().toISOString().slice(0, 10);
        var post = {};
        if (getF('rig')) post.rig = rig.name;
        var df = getF('report_date') || getF('date');
        if (df) post[df.fieldname] = today;
        var tf = getF('tour');
        if (tf) {
          var opts = String(tf.options || '').split('\n').filter(Boolean);
          if (opts.length) post.tour = opts[0];
        }
        for (var i = 0; i < fields.length; i++) {
          var f = fields[i];
          if ((f.fieldtype === 'Datetime' || f.fieldtype === 'Time') && !post[f.fieldname]) {
            var nm = (f.fieldname || '').toLowerCase();
            if (/start|from|begin/.test(nm)) post[f.fieldname] = f.fieldtype === 'Time' ? '06:00:00' : today + ' 06:00:00';
            else if (/end|to|finish/.test(nm)) post[f.fieldname] = f.fieldtype === 'Time' ? '18:00:00' : today + ' 18:00:00';
          }
        }
        msg.textContent = 'Creating...';
        var res = await postJson('resource/Daily%20Report', post);
        msg.textContent = 'Created: ' + ((res.data && res.data.name) || 'ok');
        setTimeout(function () { showRigDialog(n); }, 400);
      } catch (e) {
        msg.className = 'rf-msg rf-err';
        msg.textContent = 'Error: ' + e.message;
      }
    };

    var sel = d.querySelector('#rf-dt-select');
    sel.onchange = async function () {
      var dt = sel.value;
      var host = d.querySelector('#rf-dt-form');
      if (!dt) { host.innerHTML = ''; return; }
      host.innerHTML = '<div class="rf-msg">Loading form...</div>';
      try {
        var metaRes = await fetchJson(api('resource/DocType/' + encodeURIComponent(dt)));
        var meta = metaRes.data;
        var prefill = {};
        if (dt === 'Daily Report') prefill = { rig: rig.name };
        host.innerHTML = renderMetaForm(meta, prefill);
        wireMetaForm(host, dt, function () { closeDialog(); setTimeout(function () { showRigDialog(n); }, 400); });
      } catch (e) {
        host.innerHTML = '<div class="rf-msg rf-err">' + esc(e.message) + '</div>';
      }
    };
  }

  async function showCreateRigDialog(n) {
    var meta;
    try { meta = (await fetchJson(api('resource/DocType/Rig'))).data; }
    catch (e) { openDialog('Error', '<div class="rf-msg rf-err">Cannot load Rig meta: ' + esc(e.message) + '</div>'); return; }
    var prefill = {};
    var fields = meta.fields || [];
    for (var i = 0; i < fields.length; i++) {
      var f = fields[i];
      if (/name/i.test(f.fieldname) && /rig/i.test(f.fieldname)) prefill[f.fieldname] = 'Rig ' + String(n).padStart(2, '0');
    }
    var body = '<div class="rf-msg rf-err">No Rig found for slot ' + esc(n) + '. Create a new Rig:</div>' + renderMetaForm(meta, prefill);
    var d = openDialog('Rig ' + n + ' — create', body);
    wireMetaForm(d, 'Rig', function () { closeDialog(); setTimeout(function () { showRigDialog(n); }, 400); });
  }

  function renderMetaForm(meta, prefill) {
    var skip = ['Section Break','Column Break','Tab Break','HTML','Button','Fold','Heading','Table'];
    var fields = (meta.fields || []).filter(function (f) { return skip.indexOf(f.fieldtype) < 0 && !f.hidden && !f.read_only && f.fieldname !== 'name'; });
    var h = '<div class="rf-meta-form">';
    for (var i = 0; i < fields.length; i++) {
      var f = fields[i]; var n = f.fieldname;
      var val = (prefill && prefill[n] != null) ? prefill[n] : (f.default != null ? f.default : '');
      var req = f.reqd ? ' data-required="1"' : '';
      h += '<label>' + esc((f.label || n) + (f.reqd ? ' *' : '')) + '</label>';
      if (f.fieldtype === 'Select') {
        var opts = String(f.options || '').split('\n').filter(Boolean);
        h += '<select data-fieldname="' + esc(n) + '" data-fieldtype="Select"' + req + '>';
        if (!f.reqd) h += '<option value=""></option>';
        for (var j = 0; j < opts.length; j++) h += '<option value="' + esc(opts[j]) + '"' + (String(val) === opts[j] ? ' selected' : '') + '>' + esc(opts[j]) + '</option>';
        h += '</select>';
      } else if (f.fieldtype === 'Check') {
        h += '<input type="checkbox" data-fieldname="' + esc(n) + '" data-fieldtype="Check"' + (val ? ' checked' : '') + '>';
      } else if (f.fieldtype === 'Date') {
        h += '<input type="date" data-fieldname="' + esc(n) + '" data-fieldtype="Date" value="' + esc(String(val).slice(0,10)) + '"' + req + '>';
      } else if (f.fieldtype === 'Datetime') {
        h += '<input type="datetime-local" data-fieldname="' + esc(n) + '" data-fieldtype="Datetime" value="' + esc(String(val).replace(' ','T').slice(0,16)) + '"' + req + '>';
      } else if (['Int','Float','Currency','Percent'].indexOf(f.fieldtype) >= 0) {
        h += '<input type="number" step="any" data-fieldname="' + esc(n) + '" data-fieldtype="' + esc(f.fieldtype) + '" value="' + esc(val) + '"' + req + '>';
      } else if (['Small Text','Text','Code','Long Text','Text Editor'].indexOf(f.fieldtype) >= 0) {
        h += '<textarea data-fieldname="' + esc(n) + '" data-fieldtype="' + esc(f.fieldtype) + '"' + req + '>' + esc(val) + '</textarea>';
      } else {
        h += '<input type="text" data-fieldname="' + esc(n) + '" data-fieldtype="' + esc(f.fieldtype) + '" value="' + esc(val) + '"' + req + '>';
      }
    }
    h += '<button class="rf-primary rf-meta-submit" type="button">Create ' + esc(meta.name) + '</button>';
    h += '<div class="rf-msg rf-meta-msg"></div></div>';
    return h;
  }

  function collectMetaForm(root) {
    var out = {};
    root.querySelectorAll('[data-fieldname]').forEach(function (el) {
      var n = el.dataset.fieldname, t = el.dataset.fieldtype, v;
      if (t === 'Check') v = el.checked ? 1 : 0; else v = el.value;
      if (v === '' || v == null) return;
      if (['Int','Float','Currency','Percent'].indexOf(t) >= 0) v = Number(v);
      out[n] = v;
    });
    return out;
  }

  function wireMetaForm(root, dt, onSuccess) {
    var btn = root.querySelector('.rf-meta-submit');
    var msg = root.querySelector('.rf-meta-msg');
    btn.onclick = async function () {
      var body = collectMetaForm(root);
      msg.className = 'rf-msg'; msg.textContent = 'Creating...';
      try {
        var res = await postJson('resource/' + encodeURIComponent(dt), body);
        msg.textContent = 'Created: ' + ((res.data && res.data.name) || 'ok');
        if (onSuccess) setTimeout(onSuccess, 400);
      } catch (e) { msg.className = 'rf-msg rf-err'; msg.textContent = 'Error: ' + e.message; }
    };
  }

  async function updateStatusPill() {
  var el = document.getElementById('rig-frappe-status');
  if (!el) { el = document.createElement('div'); el.id = 'rig-frappe-status'; document.body.appendChild(el); }
  var ok = await checkGate();
  if (ok) { el.className = 'ok'; el.textContent = 'Unlocked · click a rig'; el.onclick = null; el.style.cursor = 'default'; }
  else { el.className = ''; el.textContent = 'Locked · click to enter code'; el.style.cursor = 'pointer'; el.onclick = showGateDialog; }
}
function findSlot(target) {
    if (!target || !(target instanceof Element)) return null;
    var node = target;
    for (var i = 0; i < 8 && node && node !== document.body; i++, node = node.parentElement) {
      var ds = node.dataset || {};
      var keys = ['slot','rig','rigSlot','rigIndex'];
      for (var k = 0; k < keys.length; k++) {
        if (ds[keys[k]] != null) {
          var num = toEnNum(ds[keys[k]]);
          if (num && num >= 1 && num <= 12) return num;
        }
      }
      var text = node.textContent || '';
      if (text.length < 400) {
        var m = text.match(/الحفارة\s*([0-9٠-٩]{1,2})|Rig\s*([0-9٠-٩]{1,2})/);
        if (m) {
          var num2 = toEnNum(m[1] || m[2]);
          if (num2 && num2 >= 1 && num2 <= 12) return num2;
        }
      }
    }
    return null;
  }

  document.addEventListener('click', async function (e) {
    if (e.target && e.target.closest && (e.target.closest('#rig-frappe-dialog, #rig-frappe-status, [data-rig-personal-records]'))) return;
    var n = findSlot(e.target);
    if (!n) return;
    e.stopImmediatePropagation();
    e.preventDefault();
    try { await showRigDialog(n); }
    catch (err) { openDialog('Error', '<div class="rf-msg rf-err">' + esc(err.message) + '</div>'); }
  }, true);

  function init() {
    if (_initialized) return;
    if (!document.getElementById('rig-animated')) return;
    _initialized = true;
    updateStatusPill();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
  setTimeout(init, 1000);
})();

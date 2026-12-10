// ============================================================
//  NNB House – Construction Tracker  |  App Logic  v5
// ============================================================

/* ---- THEME ---- */
function initTheme() { applyTheme(localStorage.getItem('civil_theme')||'light'); }
function applyTheme(mode) {
  document.body.classList.toggle('dark', mode==='dark');
  const btn=document.getElementById('theme-btn');
  if(btn) btn.innerHTML = mode==='dark'?'☀️ Light Mode':'🌙 Dark Mode';
  localStorage.setItem('civil_theme', mode);
}
function toggleTheme() { applyTheme(document.body.classList.contains('dark')?'light':'dark'); }

/* ---- NAVIGATION ---- */
function navigate(page) {
  document.querySelectorAll('.page').forEach(p=>p.classList.remove('active'));
  document.querySelectorAll('.menu-item, .topbar nav a, .mobile-nav-item').forEach(m=>m.classList.remove('active'));
  document.getElementById('page-'+page).classList.add('active');
  document.querySelectorAll('[data-page="'+page+'"]').forEach(el=>el.classList.add('active'));
  if(page==='dashboard')  renderDashboard();
  if(page==='records')    { renderRecordsTable(); populateCatFilter(); }
  if(page==='analytics')  renderAnalytics();
  if(page==='vendors')    renderVendors();
  if(page==='categories') renderCategoryPage();
  if(page==='floorplan')  renderFloorPlanPage();
  if(page==='mason')      renderMasonPage();
  if(page==='plumbing')   renderPlumbingPage();
  if(page==='settings')   { loadProjectInfo(); renderSyncSettings(); }
}

/* ---- HELPERS ---- */
function fmt(n)    { return '₹'+Number(n||0).toLocaleString('en-IN'); }
function fmtDate(d){ if(!d) return '-'; return new Date(d).toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric'}); }
function today()   { return new Date().toISOString().split('T')[0]; }
function badgeClass(cat) { return 'badge-'+(cat||'Other').replace(/\s+/g,'-'); }
function catColor(cat)   { return (CATEGORY_META[cat]||CATEGORY_META['Other']).color; }
function catIcon(cat)    { return (CATEGORY_META[cat]||CATEGORY_META['Other']).icon; }
function paidOf(e)       { return e.paidPrice !== undefined ? e.paidPrice : (e.totalPrice||0); }
function actualOf(e)     { return e.actualPrice !== undefined ? e.actualPrice : (e.totalPrice||0); }

/* ---- TOAST ---- */
function toast(msg, color) {
  const t=document.getElementById('toast');
  t.textContent=msg; t.style.background=color||'var(--primary)';
  t.classList.add('show'); setTimeout(()=>t.classList.remove('show'),2800);
}

/* ================================================================
   DASHBOARD
   ================================================================ */
function renderDashboard() {
  const summary  = getSummary();
  const entries  = getAllEntries();

  document.getElementById('stat-total').textContent    = fmt(summary.totalMaterial);    // total paid
  document.getElementById('stat-entries').textContent  = summary.count;
  // material-only: total paid minus all labour charges
  document.getElementById('stat-material').textContent = fmt(summary.totalMaterialOnly);

  // Category breakdown
  const tbody = document.getElementById('cat-breakdown');
  tbody.innerHTML = '';
  Object.entries(summary.byCategory).sort((a,b)=>b[1]-a[1]).forEach(([cat,amt]) => {
    const pct = summary.totalMaterial>0?((amt/summary.totalMaterial)*100).toFixed(1):0;
    const col = catColor(cat);
    tbody.innerHTML += `<tr>
      <td>${catIcon(cat)} <span class="badge ${badgeClass(cat)}">${cat}</span></td>
      <td style="font-weight:700">${fmt(amt)}</td>
      <td>
        <div style="display:flex;align-items:center;gap:8px">
          <div style="flex:1;height:7px;background:var(--border);border-radius:4px;min-width:60px">
            <div style="width:${pct}%;height:100%;background:${col};border-radius:4px"></div>
          </div>
          <span style="font-size:.76rem;color:var(--muted);min-width:35px">${pct}%</span>
        </div>
      </td>
      <td><button class="btn btn-ghost btn-sm" onclick="openCategoryDetail('${cat}')">View →</button></td>
    </tr>`;
  });

  // Recent entries
  const recentBody = document.getElementById('recent-entries');
  recentBody.innerHTML = '';
  const recent = [...entries].sort((a,b)=>new Date(b.date)-new Date(a.date)).slice(0,8);
  if(!recent.length) {
    recentBody.innerHTML = '<tr><td colspan="6"><div class="empty-state"><div class="ei">📭</div>No records yet</div></td></tr>';
  } else {
    recent.forEach(e => {
      const hasDiff = actualOf(e) !== paidOf(e);
      recentBody.innerHTML += `<tr>
        <td>${fmtDate(e.date)}</td>
        <td>${catIcon(e.category)} <span class="badge ${badgeClass(e.category)}">${e.category}</span></td>
        <td><strong>${e.material}</strong></td>
        <td>${e.quantity>0?e.quantity+' '+e.unit:'-'}</td>
        <td>${e.vendor||'-'}</td>
        <td style="font-weight:700;color:var(--primary)">
          ${fmt(paidOf(e))}
          ${hasDiff?`<br><span style="font-size:.7rem;color:var(--muted)">Bill: ${fmt(actualOf(e))}</span>`:''}
        </td>
      </tr>`;
    });
  }

  renderPieChart(summary.byCategory);
  renderFloorChart(entries);
}

/* ================================================================
   CATEGORY PAGE
   ================================================================ */

// Tracks which category detail modal is currently open
let _openCategoryDetail = null;

function renderCategoryPage() {
  const summary = getSummary();
  const grid = document.getElementById('cat-btn-grid');
  if(!grid) return;
  grid.innerHTML = '';
  getCategories().forEach(cat => {
    const meta  = CATEGORY_META[cat];
    const paid  = summary.byCategory[cat] || 0;
    const stats = getCategoryStats(cat);
    const diff  = stats.actual - paid;
    const isMason = cat==='Mason Charge';
    const col   = meta.color;
    grid.innerHTML += `
      <div class="cat-btn active-cat" style="border-color:${col}" onclick="openCategoryDetail('${cat}')">
        <div class="cat-icon">${meta.icon}</div>
        <div class="cat-name" style="color:${col}">${cat}${isMason?'<span class="mason-live" style="margin-left:4px;font-size:.6rem">LIVE</span>':''}</div>
        <div class="cat-amt" style="color:${col};font-weight:700">${fmt(paid)}</div>
        ${diff>0?`<div style="font-size:.66rem;color:var(--muted)">Bill: ${fmt(stats.actual)}</div>`:''}
        <div class="cat-count">${stats.count} entries</div>
      </div>`;
  });
}

/* ================================================================
   CATEGORY DETAIL MODAL
   ================================================================ */
function openCategoryDetail(cat) {
  _openCategoryDetail = cat;   // ← track which category is open
  const meta    = CATEGORY_META[cat]||CATEGORY_META['Other'];
  const stats   = getCategoryStats(cat);
  const summary = getSummary();
  const pct     = summary.totalMaterial>0?((stats.total/summary.totalMaterial)*100).toFixed(1):0;
  const hasDiff = stats.actual !== stats.total;

  document.getElementById('cat-detail-title').innerHTML =
    `${meta.icon} ${cat} ${cat==='Mason Charge'?'<span class="mason-live">LIVE</span>':''}`;
  document.getElementById('cat-detail-total').textContent  = fmt(stats.total);
  document.getElementById('cat-detail-labour').textContent = fmt(stats.labour);
  document.getElementById('cat-detail-count').textContent  = stats.count+' entries';
  // Add material-only display
  const matOnlyEl = document.getElementById('cat-detail-mat-only');
  if(matOnlyEl) {
    matOnlyEl.textContent = fmt(stats.matOnly);
    const pill = document.getElementById('mat-only-pill');
    if(pill) pill.style.display = stats.labour > 0 ? '' : 'none';
  }
  document.getElementById('cat-detail-pct').textContent    = pct+'% of total paid';
  document.getElementById('cat-pct-bar').style.width       = pct+'%';
  document.getElementById('cat-pct-bar').style.background  = meta.color;

  // Show actual vs paid if different
  const actEl = document.getElementById('cat-detail-actual');
  if(actEl) {
    actEl.style.display = hasDiff ? '' : 'none';
    actEl.textContent   = hasDiff ? `Bill/Actual: ${fmt(stats.actual)}  |  Balance Due: ${fmt(stats.actual - stats.total)}` : '';
  }

  // Consumed summary
  const sumTbody = document.getElementById('cat-consumed-tbody');
  sumTbody.innerHTML = '';
  if(!Object.keys(stats.byItem).length) {
    sumTbody.innerHTML = '<tr><td colspan="5"><div class="empty-state"><div class="ei">📭</div>No entries yet</div></td></tr>';
  } else {
    Object.entries(stats.byItem).sort((a,b)=>b[1].paid-a[1].paid).forEach(([item,d]) => {
      const itemDiff = d.actual - d.paid;
      sumTbody.innerHTML += `<tr>
        <td><strong>${item}</strong></td>
        <td>${d.qty>0?d.qty+' '+d.unit:'-'}</td>
        <td style="font-weight:700;color:${meta.color}">${fmt(d.paid)}</td>
        <td style="font-size:.8rem;color:var(--muted)">${itemDiff>0?'Bill: '+fmt(d.actual)+' | Due: '+fmt(itemDiff):'-'}</td>
        <td><button class="btn btn-ghost btn-sm" onclick="openAddModal('${cat}','${item.replace(/'/g,"\\'")}')">➕ Add More</button></td>
      </tr>`;
    });
    // Total row
    const totalDiff = stats.actual - stats.total;
    sumTbody.innerHTML += `<tr class="totals-row">
      <td><strong>TOTAL</strong></td>
      <td></td>
      <td style="font-weight:800;color:${meta.color}">${fmt(stats.total)}</td>
      <td style="font-size:.8rem">${totalDiff>0?'Bill: '+fmt(stats.actual)+' | Due: '+fmt(totalDiff):''}</td>
      <td></td>
    </tr>`;
  }

  // All entries
  const eTbody = document.getElementById('cat-entries-tbody');
  eTbody.innerHTML = '';
  if(!stats.entries.length) {
    eTbody.innerHTML = '<tr><td colspan="9"><div class="empty-state">No entries</div></td></tr>';
  } else {
    [...stats.entries].sort((a,b)=>new Date(b.date)-new Date(a.date)).forEach(e => {
      const pd = paidOf(e), ac = actualOf(e);
      eTbody.innerHTML += `<tr>
        <td>${fmtDate(e.date)}</td>
        <td>${e.material}</td>
        <td>${e.quantity>0?e.quantity+' '+e.unit:'-'}</td>
        <td>${e.rate>0?fmt(e.rate):'-'}</td>
        <td>${e.labourCharge>0?fmt(e.labourCharge):'-'}</td>
        <td style="font-weight:700;color:${meta.color}">${fmt(pd)}</td>
        <td style="font-size:.78rem;color:var(--muted)">${ac!==pd?fmt(ac):'-'}</td>
        <td><span class="floor-badge">${e.floor||'Foundation'}</span></td>
        <td>
          <button class="btn btn-ghost btn-sm btn-icon" onclick="openEditModal(${e.id})">✏️</button>
          <button class="btn btn-danger btn-sm btn-icon" onclick="confirmDeleteFromDetail(${e.id},'${cat}')">🗑️</button>
        </td>
      </tr>`;
    });
  }

  document.getElementById('cat-detail-add-btn').onclick = ()=>{ openAddModal(cat); };
  document.getElementById('cat-detail-modal').classList.add('open');
}

function closeCatDetail() {
  _openCategoryDetail = null;
  document.getElementById('cat-detail-modal').classList.remove('open');
}
function confirmDeleteFromDetail(id, cat) {
  if(confirm('Delete this entry?')) {
    deleteEntry(id); toast('🗑️ Deleted','#e74c3c');
    renderDashboard(); renderCategoryPage();
    openCategoryDetail(cat); // re-open with fresh data
  }
}

/* ================================================================
   CHARTS
   ================================================================ */
function renderPieChart(byCategory) {
  const canvas = document.getElementById('pie-chart');
  if(!canvas) return;
  const total = Object.values(byCategory).reduce((a,b)=>a+b,0);
  if(total===0){ canvas.innerHTML='<div class="empty-state">No data</div>'; return; }
  const cats = Object.entries(byCategory).sort((a,b)=>b[1]-a[1]);
  let startAngle=-Math.PI/2, paths='', legendHtml='';
  const cx=90,cy=90,r=78;
  cats.forEach(([cat,val]) => {
    const angle=val/total*2*Math.PI, endAngle=startAngle+angle;
    const x1=cx+r*Math.cos(startAngle),y1=cy+r*Math.sin(startAngle);
    const x2=cx+r*Math.cos(endAngle),  y2=cy+r*Math.sin(endAngle);
    const col=catColor(cat);
    paths += `<path d="M${cx},${cy} L${x1.toFixed(1)},${y1.toFixed(1)} A${r},${r} 0 ${angle>Math.PI?1:0},1 ${x2.toFixed(1)},${y2.toFixed(1)} Z"
      fill="${col}" stroke="var(--card)" stroke-width="2" style="cursor:pointer" onclick="openCategoryDetail('${cat}')">
      <title>${cat}: ${fmt(val)}</title></path>`;
    legendHtml += `<div style="display:flex;align-items:center;gap:6px;font-size:.76rem;cursor:pointer" onclick="openCategoryDetail('${cat}')">
      <div style="width:11px;height:11px;border-radius:3px;background:${col};flex-shrink:0"></div>
      <span>${cat}</span><span style="color:var(--muted)">${(val/total*100).toFixed(1)}%</span></div>`;
    startAngle=endAngle;
  });
  canvas.innerHTML=`<svg width="180" height="180" viewBox="0 0 180 180">${paths}</svg>`;
  const leg=document.getElementById('pie-legend');
  if(leg) leg.innerHTML=legendHtml;
}

function renderFloorChart(entries) {
  const floors={};
  entries.forEach(e=>{ const f=e.floor||'Foundation'; floors[f]=(floors[f]||0)+paidOf(e); });
  const chart=document.getElementById('floor-chart');
  if(!chart) return;
  const max=Math.max(...Object.values(floors),1);
  const pal=['#1a6b3c','#2d9459','#f5a623','#3498db','#9b59b6','#e67e22','#1abc9c'];
  let html='<div style="display:flex;align-items:flex-end;gap:12px;height:130px">';
  Object.entries(floors).forEach(([fl,val],i)=>{
    html+=`<div style="display:flex;flex-direction:column;align-items:center;gap:3px;flex:1;min-width:0">
      <span style="font-size:.66rem;color:var(--muted);text-align:center;white-space:nowrap">${fmt(val)}</span>
      <div style="width:100%;background:${pal[i%pal.length]};border-radius:4px 4px 0 0;height:${(val/max*100)}%;min-height:4px" title="${fl}: ${fmt(val)}"></div>
      <span style="font-size:.68rem;text-align:center;word-break:break-word">${fl}</span>
    </div>`;
  });
  html+='</div>';
  chart.innerHTML=html;
}

/* ================================================================
   RECORDS TABLE
   ================================================================ */
let editingId = null;

function populateCatFilter() {
  const el=document.getElementById('cat-filter');
  if(!el) return;
  const cur=el.value;
  el.innerHTML='<option value="">All Categories</option>';
  getCategories().forEach(c=>{ el.innerHTML+=`<option value="${c}" ${c===cur?'selected':''}>${catIcon(c)} ${c}</option>`; });
}

function renderRecordsTable() {
  const all    = getAllEntries();
  const search = (document.getElementById('search-input')?.value||'').toLowerCase();
  const catF   = document.getElementById('cat-filter')?.value||'';
  const floorF = document.getElementById('floor-filter')?.value||'';
  const sortBy = document.getElementById('sort-by')?.value||'date-desc';

  let entries = all.filter(e => {
    const ms = !search||e.material.toLowerCase().includes(search)||(e.vendor||'').toLowerCase().includes(search)||(e.notes||'').toLowerCase().includes(search)||e.category.toLowerCase().includes(search);
    return ms && (!catF||e.category===catF) && (!floorF||e.floor===floorF);
  });
  if(sortBy==='date-desc')  entries.sort((a,b)=>new Date(b.date)-new Date(a.date));
  if(sortBy==='date-asc')   entries.sort((a,b)=>new Date(a.date)-new Date(b.date));
  if(sortBy==='price-desc') entries.sort((a,b)=>paidOf(b)-paidOf(a));
  if(sortBy==='price-asc')  entries.sort((a,b)=>paidOf(a)-paidOf(b));

  const tbody=document.getElementById('records-tbody');
  tbody.innerHTML='';
  if(!entries.length) {
    tbody.innerHTML=`<tr><td colspan="11"><div class="empty-state"><div class="ei">📭</div>No records found</div></td></tr>`;
    document.getElementById('records-total').textContent=''; return;
  }

  let totalPaid=0, totalActual=0;
  entries.forEach(e => {
    const pd=paidOf(e), ac=actualOf(e);
    totalPaid  +=pd; totalActual+=ac;
    const isMason=e.category==='Mason Charge';
    tbody.innerHTML += `<tr>
      <td style="white-space:nowrap">${fmtDate(e.date)}</td>
      <td>${catIcon(e.category)} <span class="badge ${badgeClass(e.category)}">${e.category}</span>${isMason?'<span class="mason-live" style="margin-left:4px">LIVE</span>':''}</td>
      <td><strong>${e.material}</strong>${e.notes?`<br><span style="font-size:.72rem;color:var(--muted)">${e.notes}</span>`:''}</td>
      <td style="white-space:nowrap">${e.quantity>0?e.quantity+' '+e.unit:'-'}</td>
      <td>${e.rate>0?fmt(e.rate):'-'}</td>
      <td>${e.vendor||'-'}</td>
      <td style="white-space:nowrap">${e.labourCharge>0?fmt(e.labourCharge):'-'}</td>
      <td style="font-weight:700;color:var(--primary);white-space:nowrap">${fmt(pd)}</td>
      <td style="font-size:.78rem;color:var(--muted);white-space:nowrap">${ac!==pd?fmt(ac):'-'}</td>
      <td><span class="floor-badge">${e.floor||'Foundation'}</span></td>
      <td style="white-space:nowrap">
        <button class="btn btn-ghost btn-sm btn-icon" onclick="openEditModal(${e.id})">✏️</button>
        <button class="btn btn-danger btn-sm btn-icon" onclick="confirmDelete(${e.id})">🗑️</button>
      </td>
    </tr>`;
  });
  tbody.innerHTML+=`<tr class="totals-row">
    <td colspan="7" style="text-align:right">TOTAL (${entries.length} entries)</td>
    <td>${fmt(totalPaid)}</td>
    <td style="font-size:.8rem">${totalActual!==totalPaid?'Bill: '+fmt(totalActual):''}</td>
    <td></td><td></td>
  </tr>`;
  document.getElementById('records-total').textContent=`Showing ${entries.length} of ${all.length} entries  •  Paid: ${fmt(totalPaid)}${totalActual!==totalPaid?' | Bill: '+fmt(totalActual):''}`;
}

/* ================================================================
   ADD / EDIT MODAL
   ================================================================ */
function buildSubItemDatalist(cat) {
  const meta=CATEGORY_META[cat]||CATEGORY_META['Other'];
  const dl=document.getElementById('sub-items-list');
  dl.innerHTML='';
  meta.subItems.forEach(s=>{ dl.innerHTML+=`<option value="${s}">`; });
  const unitSel=document.getElementById('entry-unit');
  const curUnit=unitSel.value;
  unitSel.innerHTML='';
  const allUnits=['kg','ton','bags','pcs','sqft','cft','rft','litre','job','nos','day','week','month','set','mtr','load','boxes','bucket','other'];
  [...new Set([...(meta.units||[]),...allUnits])].forEach(u=>{
    unitSel.innerHTML+=`<option value="${u}" ${u===curUnit?'selected':''}>${u}</option>`;
  });
}

function openAddModal(presetCat, presetMaterial) {
  editingId=null;
  document.getElementById('modal-title').textContent='➕ Add New Entry';
  document.getElementById('entry-form').reset();
  document.getElementById('entry-date').value=today();
  const catSel=document.getElementById('entry-category');
  if(presetCat) catSel.value=presetCat;
  buildSubItemDatalist(catSel.value);
  if(presetMaterial) document.getElementById('entry-material').value=presetMaterial;
  // DON'T clear _openCategoryDetail — we need it to re-open after save
  document.getElementById('entry-modal').classList.add('open');
  document.getElementById('entry-material').focus();
}

function openEditModal(id) {
  const entry=getAllEntries().find(e=>e.id===id);
  if(!entry) return;
  editingId=id;
  document.getElementById('modal-title').textContent='✏️ Edit Entry';
  document.getElementById('entry-date').value      = entry.date;
  document.getElementById('entry-category').value  = entry.category;
  buildSubItemDatalist(entry.category);
  document.getElementById('entry-material').value  = entry.material;
  document.getElementById('entry-vendor').value    = entry.vendor||'';
  document.getElementById('entry-quantity').value  = entry.quantity;
  document.getElementById('entry-unit').value      = entry.unit;
  document.getElementById('entry-rate').value      = entry.rate;
  document.getElementById('entry-labour').value    = entry.labourCharge;
  document.getElementById('entry-actual').value    = entry.actualPrice !== undefined ? entry.actualPrice : entry.totalPrice;
  document.getElementById('entry-paid').value      = entry.paidPrice   !== undefined ? entry.paidPrice   : entry.totalPrice;
  document.getElementById('entry-floor').value     = entry.floor||'Foundation';
  document.getElementById('entry-notes').value     = entry.notes||'';
  document.getElementById('entry-modal').classList.add('open');
}

function closeModal() {
  document.getElementById('entry-modal').classList.remove('open');
  editingId=null;
  // If we came from a category detail modal, make sure it's still visible
  if(_openCategoryDetail) {
    document.getElementById('cat-detail-modal').classList.add('open');
  }
}

function autoCalcActual() {
  const qty    = parseFloat(document.getElementById('entry-quantity').value)||0;
  const rate   = parseFloat(document.getElementById('entry-rate').value)||0;
  const labour = parseFloat(document.getElementById('entry-labour').value)||0;
  const matCost = qty * rate;              // material cost excluding labour
  const total   = matCost + labour;        // total = material + labour

  // Bill/Actual = full invoice amount (material + labour)
  if(total > 0)   document.getElementById('entry-actual').value = total.toFixed(0);
  else if(matCost > 0) document.getElementById('entry-actual').value = matCost.toFixed(0);

  // Amount Paid mirrors Actual by default — user can override for partial payments
  const paidEl = document.getElementById('entry-paid');
  if(total > 0)   paidEl.value = total.toFixed(0);
  else if(matCost > 0) paidEl.value = matCost.toFixed(0);

  // Show live material-only breakdown hint
  const hintEl = document.getElementById('calc-hint');
  if(hintEl) {
    if(matCost > 0 && labour > 0) {
      hintEl.textContent = `Material: ₹${matCost.toLocaleString('en-IN')}  +  Labour: ₹${labour.toLocaleString('en-IN')}  =  Total: ₹${total.toLocaleString('en-IN')}`;
      hintEl.style.display = '';
    } else if(matCost > 0) {
      hintEl.textContent = `Material: ₹${matCost.toLocaleString('en-IN')}`;
      hintEl.style.display = '';
    } else {
      hintEl.style.display = 'none';
    }
  }
}

function saveEntry() {
  const qty     = parseFloat(document.getElementById('entry-quantity').value)||0;
  const rate    = parseFloat(document.getElementById('entry-rate').value)||0;
  const labour  = parseFloat(document.getElementById('entry-labour').value)||0;
  const actual  = parseFloat(document.getElementById('entry-actual').value)||0;
  const paid    = parseFloat(document.getElementById('entry-paid').value)||0;
  const matCost = qty * rate;   // material cost excluding labour

  const entry = {
    date:          document.getElementById('entry-date').value,
    category:      document.getElementById('entry-category').value,
    material:      document.getElementById('entry-material').value.trim(),
    vendor:        document.getElementById('entry-vendor').value.trim(),
    quantity:      qty,
    unit:          document.getElementById('entry-unit').value,
    rate:          rate,
    labourCharge:  labour,
    materialPrice: matCost,                    // ← material only, excl labour
    actualPrice:   actual || (matCost + labour) || paid,
    paidPrice:     paid   || actual || (matCost + labour),
    totalPrice:    paid   || actual || (matCost + labour),
    floor:         document.getElementById('entry-floor').value,
    notes:         document.getElementById('entry-notes').value.trim(),
  };
  if(!entry.material){ toast('⚠️ Material name is required!','#e74c3c'); return; }
  if(!entry.date)    { toast('⚠️ Date is required!','#e74c3c'); return; }
  if(editingId!==null){ updateEntry(editingId,entry); toast('✅ Entry updated!'); }
  else                { addEntry(entry); toast('✅ Entry added!'); }
  closeModal();
  refreshAll();
}

function confirmDelete(id) {
  if(confirm('Delete this entry? This cannot be undone.')) {
    deleteEntry(id); toast('🗑️ Deleted','#e74c3c');
    _openCategoryDetail = null;  // not coming from a category modal
    refreshAll();
  }
}

function refreshAll() {
  // Always refresh dashboard
  renderDashboard();
  // Refresh whichever main page is active
  const pg = document.querySelector('.page.active')?.id?.replace('page-','');
  if(pg==='records')    renderRecordsTable();
  if(pg==='analytics')  renderAnalytics();
  if(pg==='vendors')    renderVendors();
  if(pg==='categories') renderCategoryPage();
  if(pg==='mason')      renderMasonPage();
  if(pg==='plumbing')   renderPlumbingPage();
  if(pg==='floorplan')  renderFloorPlanPage();
  // If the category detail modal was open, re-open it with fresh data
  if(_openCategoryDetail) {
    openCategoryDetail(_openCategoryDetail);
  }
}

/* ================================================================
   ANALYTICS
   ================================================================ */
function renderAnalytics() {
  const entries = getAllEntries();
  const summary = getSummary();

  // Monthly
  const monthly={};
  entries.forEach(e=>{ if(!e.date)return; const k=e.date.substring(0,7); monthly[k]=(monthly[k]||0)+paidOf(e); });
  const mChart=document.getElementById('monthly-chart');
  if(mChart) {
    const max=Math.max(...Object.values(monthly),1), cols=Object.keys(monthly).sort();
    let html='<div style="display:flex;align-items:flex-end;gap:10px;height:160px;padding-bottom:4px">';
    cols.forEach(m=>{
      const pct=monthly[m]/max*100, label=new Date(m+'-01').toLocaleDateString('en-IN',{month:'short',year:'2-digit'});
      html+=`<div style="display:flex;flex-direction:column;align-items:center;gap:3px;flex:1;min-width:50px">
        <span style="font-size:.66rem;color:var(--muted);text-align:center">${fmt(monthly[m])}</span>
        <div style="width:100%;background:var(--primary);border-radius:4px 4px 0 0;height:${pct}%;min-height:4px"></div>
        <span style="font-size:.7rem;text-align:center">${label}</span>
      </div>`;
    });
    mChart.innerHTML=html+'</div>';
  }

  // Category table
  const catTbody=document.getElementById('analytics-cat');
  if(catTbody){
    catTbody.innerHTML='';
    Object.entries(summary.byCategory).sort((a,b)=>b[1]-a[1]).forEach(([cat,paid])=>{
      const stats=getCategoryStats(cat);
      const pct=summary.totalMaterial>0?(paid/summary.totalMaterial*100).toFixed(1):0;
      catTbody.innerHTML+=`<tr>
        <td>${catIcon(cat)} <span class="badge ${badgeClass(cat)}">${cat}</span></td>
        <td>${stats.count}</td>
        <td style="font-weight:700">${fmt(paid)}</td>
        <td style="font-size:.8rem;color:var(--muted)">${stats.actual!==paid?'Bill: '+fmt(stats.actual):'-'}</td>
        <td>${pct}%</td>
        <td><button class="btn btn-ghost btn-sm" onclick="openCategoryDetail('${cat}')">Details</button></td>
      </tr>`;
    });
  }

  // Top 5
  const topTbody=document.getElementById('analytics-top');
  if(topTbody){
    topTbody.innerHTML='';
    [...entries].sort((a,b)=>paidOf(b)-paidOf(a)).slice(0,5).forEach((e,i)=>{
      topTbody.innerHTML+=`<tr>
        <td><strong>#${i+1}</strong></td>
        <td>${e.material}</td>
        <td>${catIcon(e.category)} <span class="badge ${badgeClass(e.category)}">${e.category}</span></td>
        <td style="font-weight:700;color:var(--primary)">${fmt(paidOf(e))}</td>
      </tr>`;
    });
  }

  // Mason card
  const mc=getMasonContract();
  const masonEl=document.getElementById('mason-running-total');
  if(masonEl){
    masonEl.textContent=fmt(mc.paid);
    document.getElementById('mason-entries-count').textContent=getEntriesByCategory('Mason Charge').length+' payment entries';
    const f=(id,v)=>{ const el=document.getElementById(id); if(el)el.textContent=v; };
    f('mason-running-total2',fmt(mc.paid));
    f('mason-analytics-balance',fmt(mc.balance));
    f('mason-analytics-contract',fmt(mc.totalContract));
    f('mason-analytics-pct',mc.pctPaid.toFixed(1)+'%');
    const bar=document.getElementById('mason-analytics-bar');
    if(bar)bar.style.width=Math.min(mc.pctPaid,100)+'%';
  }

  // Plumbing card
  const pc=getPlumbingContract();
  const plEl=document.getElementById('plumb-analytics-paid');
  if(plEl){
    plEl.textContent=fmt(pc.paid);
    const f=(id,v)=>{ const el=document.getElementById(id); if(el)el.textContent=v; };
    f('plumb-analytics-contract',fmt(pc.totalContract));
    f('plumb-analytics-balance',fmt(pc.balance));
    f('plumb-analytics-pct',pc.pctPaid.toFixed(1)+'%');
    const bar=document.getElementById('plumb-analytics-bar');
    if(bar)bar.style.width=Math.min(pc.pctPaid,100)+'%';
  }
}

/* ================================================================
   VENDORS
   ================================================================ */
function renderVendors() {
  const entries=getAllEntries(), vendors={};
  entries.forEach(e=>{
    const v=e.vendor?.trim()||'(Unknown / Cash)';
    if(!vendors[v]) vendors[v]={paid:0,actual:0,count:0,categories:new Set(),lastDate:''};
    vendors[v].paid   +=paidOf(e);
    vendors[v].actual +=actualOf(e);
    vendors[v].count++;
    vendors[v].categories.add(e.category);
    if(!vendors[v].lastDate||e.date>vendors[v].lastDate) vendors[v].lastDate=e.date;
  });
  const tbody=document.getElementById('vendors-tbody');
  if(!tbody) return;
  tbody.innerHTML='';
  Object.entries(vendors).sort((a,b)=>b[1].paid-a[1].paid).forEach(([name,v])=>{
    tbody.innerHTML+=`<tr>
      <td><strong>${name}</strong></td>
      <td>${v.count}</td>
      <td>${[...v.categories].map(c=>`${catIcon(c)} ${c}`).join(', ')}</td>
      <td>${fmtDate(v.lastDate)}</td>
      <td style="font-weight:700;color:var(--primary)">${fmt(v.paid)}</td>
      <td style="font-size:.8rem;color:var(--muted)">${v.actual!==v.paid?fmt(v.actual):'-'}</td>
    </tr>`;
  });
}

/* ================================================================
   PROJECT INFO
   ================================================================ */
function saveProjectInfo() {
  updateProjectInfo({ location:document.getElementById('pi-location').value, floors:document.getElementById('pi-floors').value, startDate:document.getElementById('pi-start').value, owner:document.getElementById('pi-owner').value });
  toast('✅ Project info saved!');
}
function loadProjectInfo() {
  const info=getProjectInfo();
  document.getElementById('pi-location').value=info.location||'';
  document.getElementById('pi-floors').value=info.floors||'';
  document.getElementById('pi-start').value=info.startDate||'';
  document.getElementById('pi-owner').value=info.owner||'';
}

/* ================================================================
   EXPORT CSV
   ================================================================ */
function exportCSV() {
  const entries=getAllEntries(), cats=getCategories();
  const catOrder={}; cats.forEach((c,i)=>catOrder[c]=i);
  const sorted=[...entries].sort((a,b)=>{
    const co=(catOrder[a.category]||99)-(catOrder[b.category]||99);
    return co!==0?co:new Date(a.date)-new Date(b.date);
  });
  const BOM='\uFEFF';
  const headers=['Sl.No','Date','Category','Material','Vendor','Qty','Unit','Rate','Labour','Bill/Actual (₹)','Paid (₹)','Floor','Notes'];
  const rows=[]; let currentCat='', sl=1;
  sorted.forEach(e=>{
    if(e.category!==currentCat){
      if(currentCat){
        const ct=sorted.filter(x=>x.category===currentCat);
        rows.push([`"--- ${currentCat} Subtotal ---"`,'','','','','','','','',`"${ct.reduce((s,x)=>s+actualOf(x),0)}"`,`"${ct.reduce((s,x)=>s+paidOf(x),0)}"`, '',''].join(','));
        rows.push(['','','','','','','','','','','','',''].join(','));
      }
      currentCat=e.category;
      rows.push([`"=== ${catIcon(e.category)} ${e.category} ==="`, '','','','','','','','','','','',''].join(','));
    }
    rows.push([sl++,e.date,e.category,e.material,e.vendor||'',e.quantity,e.unit,e.rate,e.labourCharge,actualOf(e),paidOf(e),e.floor||'Foundation',e.notes||'']
      .map(v=>`"${String(v).replace(/"/g,'""')}"`).join(','));
  });
  if(currentCat){
    const ct=sorted.filter(x=>x.category===currentCat);
    rows.push([`"--- ${currentCat} Subtotal ---"`,'','','','','','','','',`"${ct.reduce((s,x)=>s+actualOf(x),0)}"`,`"${ct.reduce((s,x)=>s+paidOf(x),0)}"`, '',''].join(','));
  }
  const grandActual=sorted.reduce((s,e)=>s+actualOf(e),0);
  const grandPaid  =sorted.reduce((s,e)=>s+paidOf(e),0);
  rows.push(['','','','','','','','','','','','',''].join(','));
  rows.push([`"GRAND TOTAL"`, '','','','','','','','',`"${grandActual}"`,`"${grandPaid}"`, '',''].join(','));
  const csv=BOM+[headers.map(h=>`"${h}"`).join(','), ...rows].join('\r\n');
  // Use application/vnd.ms-excel so Windows opens with Excel, not VS Code
  const blob=new Blob([csv],{type:'application/vnd.ms-excel;charset=utf-8'});
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a'); a.href=url; a.download='NNB_house_expenses_'+today()+'.csv'; a.click();
  URL.revokeObjectURL(url);
  toast('📥 CSV exported — opens in Excel!');
}

function printPage() { window.print(); }

/* ================================================================
   MASON CONTRACT PAGE
   ================================================================ */
function renderMasonPage() {
  const mc=getMasonContract();
  document.getElementById('mason-rate-sqft').textContent        = fmt(mc.ratePerSqft);
  document.getElementById('mason-total-sqft').textContent       = mc.totalSqft.toLocaleString('en-IN')+' sqft';
  document.getElementById('mason-total-contract').textContent   = fmt(mc.totalContract);
  document.getElementById('mason-paid-amt').textContent         = fmt(mc.paid);
  document.getElementById('mason-balance-amt').textContent      = fmt(mc.balance);
  document.getElementById('mason-pct-label').textContent        = mc.pctPaid.toFixed(1)+'% paid';
  document.getElementById('mason-progress-bar').style.width     = Math.min(mc.pctPaid,100)+'%';
  const lbl2=document.getElementById('mason-paid-label2'), bal2=document.getElementById('mason-bal-label2');
  if(lbl2) lbl2.textContent='Paid: '+fmt(mc.paid);
  if(bal2) bal2.textContent='Balance: '+fmt(mc.balance);

  const entries=getEntriesByCategory('Mason Charge');
  const tbody=document.getElementById('mason-payments-tbody');
  tbody.innerHTML='';
  if(!entries.length){
    tbody.innerHTML='<tr><td colspan="7"><div class="empty-state"><div class="ei">📭</div>No payments recorded</div></td></tr>';
  } else {
    let running=0;
    [...entries].sort((a,b)=>new Date(a.date)-new Date(b.date)).forEach((e,i)=>{
      running+=paidOf(e);
      tbody.innerHTML+=`<tr>
        <td>${i+1}</td>
        <td style="white-space:nowrap">${fmtDate(e.date)}</td>
        <td>${e.material}</td>
        <td>${e.notes||'-'}</td>
        <td style="font-weight:700;color:var(--primary)">${fmt(paidOf(e))}</td>
        <td style="font-weight:700">${fmt(running)}</td>
        <td>
          <button class="btn btn-ghost btn-sm btn-icon" onclick="openEditModal(${e.id})">✏️</button>
          <button class="btn btn-danger btn-sm btn-icon" onclick="confirmDeleteMason(${e.id})">🗑️</button>
        </td>
      </tr>`;
    });
  }
  document.getElementById('mason-set-rate').value=mc.ratePerSqft;
  document.getElementById('mason-set-sqft').value=mc.totalSqft;
}
function confirmDeleteMason(id){ if(confirm('Delete?')){ deleteEntry(id); toast('🗑️ Deleted','#e74c3c'); renderMasonPage(); renderDashboard(); } }
function saveMasonSettings(){ saveMasonContractSettings(document.getElementById('mason-set-rate').value,document.getElementById('mason-set-sqft').value); toast('✅ Mason settings saved!'); renderMasonPage(); }

/* ================================================================
   PLUMBING CONTRACT PAGE
   ================================================================ */
const BATHROOM_LOCATIONS=[
  {no:1,label:'Common Toilet',desc:"2BHK Common Toilet (4'×8')"},
  {no:2,label:'2BHK Master Bath',desc:'Attached to Master Bedroom'},
  {no:3,label:'1BHK Bathroom',desc:'1BHK attached bathroom'},
  {no:4,label:'Service / Utility',desc:'Service/utility toilet'},
];

function renderPlumbingPage() {
  const pc=getPlumbingContract();
  document.getElementById('plumb-rate-per-bath').textContent   = fmt(pc.ratePerBathroom);
  document.getElementById('plumb-total-baths').textContent     = pc.totalBathrooms;
  document.getElementById('plumb-total-contract').textContent  = fmt(pc.totalContract);
  document.getElementById('plumb-paid-amt').textContent        = fmt(pc.paid);
  document.getElementById('plumb-balance-amt').textContent     = fmt(pc.balance);
  document.getElementById('plumb-pct-label').textContent       = pc.pctPaid.toFixed(1)+'% paid';
  document.getElementById('plumb-progress-bar').style.width    = Math.min(pc.pctPaid,100)+'%';
  document.getElementById('plumb-paid-label2').textContent     = 'Paid: '+fmt(pc.paid);
  document.getElementById('plumb-bal-label2').textContent      = 'Balance: '+fmt(pc.balance);

  const tbody=document.getElementById('plumb-bathroom-tbody');
  tbody.innerHTML='';
  for(let i=0;i<pc.totalBathrooms;i++){
    const loc=BATHROOM_LOCATIONS[i]||{no:i+1,label:`Bathroom ${i+1}`,desc:'-'};
    const status=pc.pctPaid>=100?'✅ Fully Paid':pc.paid>0?'🔄 Partially Paid':'⏳ Pending';
    const col=pc.pctPaid>=100?'var(--primary)':pc.paid>0?'var(--accent)':'var(--muted)';
    tbody.innerHTML+=`<tr>
      <td><strong>Bathroom ${loc.no}</strong></td>
      <td>${loc.label}<br><span style="font-size:.74rem;color:var(--muted)">${loc.desc}</span></td>
      <td style="font-weight:700;color:#1a7a5e">${fmt(pc.ratePerBathroom)}</td>
      <td style="font-weight:700;color:${col}">${status}</td>
    </tr>`;
  }

  const eTbody=document.getElementById('plumb-payments-tbody');
  eTbody.innerHTML='';
  if(!pc.entries.length){
    eTbody.innerHTML='<tr><td colspan="7"><div class="empty-state"><div class="ei">📭</div>No labour payments recorded yet</div></td></tr>';
  } else {
    let running=0;
    [...pc.entries].sort((a,b)=>new Date(a.date)-new Date(b.date)).forEach((e,i)=>{
      running+=paidOf(e);
      eTbody.innerHTML+=`<tr>
        <td>${i+1}</td>
        <td style="white-space:nowrap">${fmtDate(e.date)}</td>
        <td>${e.material}</td>
        <td>${e.notes||'-'}</td>
        <td style="font-weight:700;color:#1a7a5e">${fmt(paidOf(e))}</td>
        <td style="font-weight:700">${fmt(running)}</td>
        <td>
          <button class="btn btn-ghost btn-sm btn-icon" onclick="openEditModal(${e.id})">✏️</button>
          <button class="btn btn-danger btn-sm btn-icon" onclick="confirmDeletePlumbing(${e.id})">🗑️</button>
        </td>
      </tr>`;
    });
  }
  document.getElementById('plumb-set-rate').value=pc.ratePerBathroom;
  document.getElementById('plumb-set-baths').value=pc.totalBathrooms;
}
function confirmDeletePlumbing(id){ if(confirm('Delete?')){ deleteEntry(id); toast('🗑️ Deleted','#e74c3c'); renderPlumbingPage(); renderDashboard(); } }
function savePlumbingSettings(){ savePlumbingContractSettings(document.getElementById('plumb-set-rate').value,document.getElementById('plumb-set-baths').value); toast('✅ Plumbing settings saved!'); renderPlumbingPage(); }

/* ================================================================
   FLOOR PLAN PAGE
   ================================================================ */
function renderFloorPlanPage() {
  const plans=getFloorPlans(), grid=document.getElementById('floor-plan-grid');
  if(!grid) return;
  grid.innerHTML='';
  if(!plans.length){ grid.innerHTML='<div class="empty-state"><div class="ei">🗺️</div>No floor plans added yet.</div>'; return; }
  plans.forEach(p=>{
    grid.innerHTML+=`<div class="card fp-card">
      <div style="display:flex;align-items:flex-start;justify-content:space-between;margin-bottom:10px">
        <div><div style="font-weight:700">${p.label}</div><div style="font-size:.78rem;color:var(--muted);margin-top:3px">${p.description||''}</div></div>
        <button class="btn btn-danger btn-sm btn-icon" onclick="removeFloorPlan('${p.id}')">🗑️</button>
      </div>
      <div class="fp-img-wrap" onclick="openFloorPlanViewer('${p.id}')">
        <img src="${p.filename}" alt="${p.label}" class="fp-thumb"
             onerror="this.parentNode.innerHTML='<div class=\\'fp-no-img\\'>📐 Image not found.<br><small>${p.filename}</small></div>'"/>
        <div class="fp-overlay"><span>🔍 Click to view full size</span></div>
      </div>
    </div>`;
  });
}
function openFloorPlanViewer(id){
  const plan=getFloorPlans().find(p=>p.id===id); if(!plan) return;
  document.getElementById('fp-viewer-title').textContent=plan.label;
  document.getElementById('fp-viewer-desc').textContent=plan.description||'';
  document.getElementById('fp-viewer-img').src=plan.filename;
  document.getElementById('fp-viewer-modal').classList.add('open');
}
function closeFpViewer(){ document.getElementById('fp-viewer-modal').classList.remove('open'); }
function removeFloorPlan(id){ if(confirm('Remove this floor plan?')){ deleteFloorPlan(id); toast('🗑️ Removed','#e74c3c'); renderFloorPlanPage(); } }
function addFloorPlanFromInput(){
  const label=document.getElementById('fp-new-label').value.trim();
  const url=document.getElementById('fp-new-url').value.trim();
  const desc=document.getElementById('fp-new-desc').value.trim();
  if(!label){ toast('⚠️ Label required','#e74c3c'); return; }
  if(!url)  { toast('⚠️ URL/path required','#e74c3c'); return; }
  addFloorPlan({label,filename:url,description:desc});
  document.getElementById('fp-new-label').value='';
  document.getElementById('fp-new-url').value='';
  document.getElementById('fp-new-desc').value='';
  toast('✅ Floor plan added!'); renderFloorPlanPage();
}
function handleFpUpload(input){
  const file=input.files[0]; if(!file) return;
  const label=document.getElementById('fp-new-label').value.trim()||file.name;
  const desc=document.getElementById('fp-new-desc').value.trim();
  const reader=new FileReader();
  reader.onload=e=>{ addFloorPlan({label,filename:e.target.result,description:desc}); input.value=''; toast('✅ Floor plan uploaded!'); renderFloorPlanPage(); };
  reader.readAsDataURL(file);
}

/* ================================================================
   CLOUD SYNC & BACKUP
   ================================================================ */
const SUPABASE_SCHEMA_SQL = `-- Run in Supabase Dashboard -> SQL Editor -> New Query
create table if not exists public.entries (
  id             bigint primary key,
  project_key    text not null default 'nnb-house',
  date           text not null,
  category       text not null,
  material       text not null,
  vendor         text not null default '',
  quantity       double precision not null default 0,
  unit           text not null default 'nos',
  rate           double precision not null default 0,
  labour_charge  double precision not null default 0,
  material_price double precision not null default 0,
  actual_price   double precision not null default 0,
  paid_price     double precision not null default 0,
  total_price    double precision not null default 0,
  floor          text not null default 'Foundation',
  notes          text not null default '',
  updated_at     timestamptz not null default now()
);

create index if not exists entries_project_key_idx on public.entries (project_key);

create table if not exists public.project_settings (
  project_key   text primary key,
  project_name  text not null default 'NNB House',
  project_info  jsonb not null default '{}'::jsonb,
  floor_plans   jsonb not null default '[]'::jsonb,
  updated_at    timestamptz not null default now()
);

alter table public.entries enable row level security;
alter table public.project_settings enable row level security;

drop policy if exists "Public read entries" on public.entries;
create policy "Public read entries" on public.entries for select using (true);
drop policy if exists "Public write entries" on public.entries;
create policy "Public write entries" on public.entries for all using (true) with check (true);

drop policy if exists "Public read project_settings" on public.project_settings;
create policy "Public read project_settings" on public.project_settings for select using (true);
drop policy if exists "Public write project_settings" on public.project_settings;
create policy "Public write project_settings" on public.project_settings for all using (true) with check (true);

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'entries'
  ) then
    alter publication supabase_realtime add table public.entries;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'project_settings'
  ) then
    alter publication supabase_realtime add table public.project_settings;
  end if;
end $$;`;

function renderSyncStatus(info) {
  const s = info || (window.CloudSync ? window.CloudSync.getState() : { status: 'local', pending: 0, config: {} });
  const labelMap = {
    synced: s.pending > 0 ? `Syncing (${s.pending})` : 'Live Sync',
    syncing: 'Syncing…',
    connecting: 'Connecting…',
    offline: s.pending > 0 ? `Offline (${s.pending})` : 'Offline',
    error: 'Sync Error',
    local: 'Local Only'
  };
  const label = labelMap[s.status] || 'Local Only';
  const cls = 'sync-pill ' + (s.status || 'local');

  const topBtn = document.getElementById('sync-status-btn');
  const topTxt = document.getElementById('sync-status-text');
  if (topBtn && topTxt) {
    topBtn.className = cls;
    topTxt.textContent = label;
    topBtn.title = s.errorMsg ? `Sync Error: ${s.errorMsg}` : 'Click to sync or open Cloud Sync settings';
  }

  const setPill = document.getElementById('settings-sync-pill');
  const setTxt = document.getElementById('settings-sync-text');
  if (setPill && setTxt) {
    setPill.className = cls;
    setTxt.textContent = label;
  }

  const metaEl = document.getElementById('sync-meta-info');
  if (metaEl) {
    const srcMap = {
      'vercel-env': 'Vercel Environment Variables',
      'file': 'data/supabase-config.js',
      'browser': 'Saved in this browser',
      'none': 'Not configured yet'
    };
    const lastStr = s.lastSync ? new Date(s.lastSync).toLocaleString('en-IN') : 'Never';
    metaEl.innerHTML = `Source: <strong>${srcMap[s.config?.source] || 'None'}</strong> &nbsp;|&nbsp; Last synced: <strong>${lastStr}</strong>`
      + (s.pending > 0 ? ` &nbsp;|&nbsp; Pending changes: <strong>${s.pending}</strong>` : '')
      + (s.errorMsg ? `<br><span style="color:var(--danger)">Error: ${s.errorMsg}</span>` : '');
  }
}

function renderSyncSettings() {
  const pre = document.getElementById('supabase-sql-preview');
  if (pre && !pre.textContent) pre.textContent = SUPABASE_SCHEMA_SQL;
  if (!window.CloudSync) return;
  const s = window.CloudSync.getState();
  const urlEl = document.getElementById('sync-sb-url');
  const keyEl = document.getElementById('sync-sb-key');
  const pkEl = document.getElementById('sync-project-key');
  if (urlEl && !urlEl.value && s.config?.url) urlEl.value = s.config.url;
  if (keyEl && !keyEl.value && s.config?.anonKey) keyEl.value = s.config.anonKey;
  if (pkEl && s.config?.projectKey) pkEl.value = s.config.projectKey;
  renderSyncStatus(s);
}

function handleSyncBadgeClick() {
  if (!window.CloudSync) { navigate('settings'); return; }
  const s = window.CloudSync.getState();
  if (s.status === 'local' || s.status === 'error') {
    navigate('settings');
  } else {
    manualCloudSync();
  }
}

async function saveCloudSyncSettings() {
  if (!window.CloudSync) return;
  const url = document.getElementById('sync-sb-url').value.trim();
  const key = document.getElementById('sync-sb-key').value.trim();
  const pk  = document.getElementById('sync-project-key').value.trim() || 'nnb-house';
  if (!url || !key) {
    toast('⚠️ Please enter both Supabase URL and Anon Key', '#e74c3c');
    return;
  }
  toast('🔄 Connecting to Supabase...');
  const ok = await window.CloudSync.saveManualConfig(url, key, pk);
  renderSyncSettings();
  if (ok && window.CloudSync.getState().status === 'synced') {
    toast('✅ Connected & synced across devices!');
  } else {
    toast('⚠️ Could not verify connection — check SQL schema & keys', '#e74c3c');
  }
}

async function manualCloudSync() {
  if (!window.CloudSync) return;
  const s = window.CloudSync.getState();
  if (!s.config?.url) {
    navigate('settings');
    toast('⚠️ Configure Supabase first for cross-device sync', '#f5a623');
    return;
  }
  await window.CloudSync.syncNow(false);
  if (window.CloudSync.getState().status === 'synced') {
    toast('✅ Synced with cloud!');
  } else {
    toast('⚠️ Sync failed — check connection', '#e74c3c');
  }
}

async function clearCloudSyncSettings() {
  if (!window.CloudSync) return;
  document.getElementById('sync-sb-url').value = '';
  document.getElementById('sync-sb-key').value = '';
  await window.CloudSync.clearManualConfig();
  renderSyncSettings();
  toast('Browser override cleared');
}

function copySupabaseSQL() {
  navigator.clipboard.writeText(SUPABASE_SCHEMA_SQL).then(
    () => toast('📋 SQL copied! Paste in Supabase SQL Editor'),
    () => toast('⚠️ Copy failed — select text manually', '#e74c3c')
  );
}

function downloadBackupJSON() {
  const json = exportBackupJSON();
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'NNB_house_backup_' + today() + '.json';
  a.click();
  URL.revokeObjectURL(url);
  toast('📤 JSON backup downloaded!');
}

function handleImportBackupJSON(input) {
  const file = input.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = async e => {
    try {
      const mergeMode = confirm('Click OK to MERGE entries with current data (recommended), or Cancel to REPLACE all data.');
      await importBackupJSON(e.target.result, mergeMode);
      refreshAll();
      loadProjectInfo();
      toast('✅ Backup imported & synced!');
    } catch (err) {
      toast('⚠️ Invalid backup file: ' + (err.message || err), '#e74c3c');
    } finally {
      input.value = '';
    }
  };
  reader.readAsText(file);
}

async function handleResetDB() {
  if (!confirm('Reset ALL data to initial 16 records? This will also update cloud sync if connected.')) return;
  await resetDB();
  refreshAll();
  loadProjectInfo();
  toast('🔄 Reset to initial data');
}

/* ================================================================
   INIT
   ================================================================ */
document.addEventListener('DOMContentLoaded', ()=>{
  initTheme();
  navigate('dashboard');
  loadProjectInfo();
  renderSyncSettings();

  if (window.CloudSync) {
    window.CloudSync.onUpdate(info => {
      renderSyncStatus(info);
      if (info.dataChanged) {
        refreshAll();
        loadProjectInfo();
        renderSyncSettings();
      }
    });
    window.CloudSync.init();
  }

  const cats=getCategories();
  const catSel=document.getElementById('entry-category');
  if(catSel){ catSel.innerHTML=''; cats.forEach(c=>{ catSel.innerHTML+=`<option value="${c}">${catIcon(c)} ${c}</option>`; }); }

  ['entry-quantity','entry-rate','entry-labour'].forEach(id=>{
    document.getElementById(id)?.addEventListener('input', autoCalcActual);
  });
  document.getElementById('entry-category')?.addEventListener('change', e=>buildSubItemDatalist(e.target.value));
  buildSubItemDatalist(catSel?.value);

  document.getElementById('entry-modal')?.addEventListener('click',e=>{ if(e.target===document.getElementById('entry-modal')) closeModal(); });
  document.getElementById('cat-detail-modal')?.addEventListener('click',e=>{ if(e.target===document.getElementById('cat-detail-modal')) closeCatDetail(); });
});

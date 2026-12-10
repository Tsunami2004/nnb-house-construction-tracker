// ============================================================
//  Civil Project – Local Database (localStorage backed)
//  v5 — adds actualPrice + paidPrice per entry
// ============================================================

const DB_KEY = 'civil_project_db_v5';

// ---- Category definitions ----
const CATEGORY_META = {
  "Steel":        { icon:"🔩", color:"#c0392b", bg:"#fde8e8", subItems:["INDUS TMT Steel Bar 8mm","INDUS TMT Steel Bar 10mm","INDUS TMT Steel Bar 12mm","TMT Steel Bar 8mm","TMT Steel Bar 10mm","TMT Steel Bar 12mm","TMT Steel Bar 16mm","Binding Wire","Steel Mesh"], units:["kg","ton"] },
  "Cement":       { icon:"🧱", color:"#856404", bg:"#fff3cd", subItems:["Ultratech Cement","Birla Super Cement","ACC Cement","Ramco Cement","Cement Unloading Labour"], units:["bags","kg"] },
  "Sand":         { icon:"🏖️", color:"#7a6500", bg:"#fef9c3", subItems:["River Sand (Fine)","M-Sand (Manufactured)","Coarse Sand","P-Sand (Plastering Sand)"], units:["ton","cft","load"] },
  "Aggregate":    { icon:"🪨", color:"#2471a3", bg:"#e8f4fd", subItems:["20mm Aggregate (Large)","10mm Aggregate (Small)","6mm Aggregate (Pea Gravel)","Crushed Stone Dust (GSB)"], units:["ton","cft","load"] },
  "Block":        { icon:"🏗️", color:"#3949ab", bg:"#e8eaf6", subItems:["Solid Concrete Block 6\"","Solid Concrete Block 4\"","Hollow Block 8\"","AAC Block","Fly Ash Brick","Red Brick"], units:["nos","bags","truck"] },
  "Plumbing":     { icon:"🔧", color:"#1a7a5e", bg:"#e8f8f5", subItems:["CPVC Pipe 1\"","CPVC Pipe 3/4\"","CPVC Pipe 1/2\"","PVC Pipe 4\"","PVC Pipe 2\"","1 inch Elbow","3/4 inch Elbow","1/2 inch Elbow","1 inch T Joint","3/4 inch T Joint","1/2 inch T Joint","1 inch End Cap","1 inch Coller","Ball Valve","Gate Valve","Water Tank (500L)","Water Tank (1000L)","Bathroom Fitting Set","Kitchen Tap","WC Pan","Wash Basin","Gum Paste / Thread Seal","Plumbing Labour"], units:["pcs","rft","set","job","nos"] },
  "Electrical":   { icon:"⚡", color:"#9c4a00", bg:"#fdf0e8", subItems:["Copper Wire 1.5sqmm","Copper Wire 2.5sqmm","Copper Wire 4sqmm","Copper Wire 6sqmm","Conduit Pipe 25mm","Conduit Pipe 20mm","Switch Board (Modular)","Switch (1-way)","Switch (2-way)","Socket 5A","Socket 15A","Fan Regulator","MCB 6A","MCB 16A","MCB 32A","MCB 63A","RCCB","Main Distribution Board","Light Fitting","Ceiling Fan","Exhaust Fan","Electrical Labour"], units:["rft","mtr","pcs","set","job","nos"] },
  "Tiles":        { icon:"🟫", color:"#7b3f00", bg:"#fdf5e6", subItems:["Hall Floor Tiles (60x60)","Hall Floor Tiles (80x80)","Kitchen Floor Tiles","Kitchen Wall Tiles","Bathroom Floor Tiles (Anti-Skid)","Bathroom Wall Tiles","Staircase Tiles","Outdoor / Parking Tiles","Vitrified Tiles","Ceramic Tiles","Marble","Tile Adhesive","Tile Grout","Tiling Labour"], units:["sqft","boxes","nos","job"] },
  "Paint":        { icon:"🎨", color:"#6a0dad", bg:"#f5e6ff", subItems:["Asian Paints Primer","Berger Primer","Birla White Putty","Asian Paints Emulsion (Interior)","Asian Paints Emulsion (Exterior)","Berger Emulsion","Nerolac Emulsion","Enamel Paint","Distemper","Asian Paints Apex (Exterior)","Waterproof Coating","Paint Labour (Interior)","Paint Labour (Exterior)"], units:["litre","kg","bucket","job"] },
  "Kitchen Slab": { icon:"🍳", color:"#2e7d32", bg:"#e8f5e9", subItems:["Granite Slab (Black Galaxy)","Granite Slab (Kashmir White)","Granite Slab (Tan Brown)","Marble Slab","Quartz Slab","Kitchen Platform Labour","Polishing","Sink Cutout"], units:["sqft","rft","job"] },
  "Mason Charge": { icon:"👷", color:"#6b21a8", bg:"#f4e8ff", subItems:["Mason Daily Wage","Mason Weekly Payment","Mason Monthly Payment","Helper Daily Wage","Helper Weekly Payment","Shuttering Labour","PCC Work Labour","RCC Work Labour","Brickwork Labour","Plastering Labour","Flooring Labour","Waterproofing Labour"], units:["day","week","month","job","sqft"], isLabour:true },
  "Waterproofing":{ icon:"💧", color:"#0277bd", bg:"#e1f5fe", subItems:["Dr. Fixit","Fosroc Waterproofing","STP Waterproofing","Bitumen","Waterproofing Labour"], units:["litre","kg","sqft","job"] },
  "Shuttering":   { icon:"🪵", color:"#5d4037", bg:"#efebe9", subItems:["Shuttering Plates","Props / Acro Jacks","Shuttering Oil","Plywood","Shuttering Labour"], units:["nos","sqft","litre","job"] },
  "Other":        { icon:"📦", color:"#555555", bg:"#f5f5f5", subItems:[], units:["nos","kg","litre","job","other"] }
};

const FLOORS = ["Foundation","Ground Floor","1st Floor","2nd Floor","3rd Floor","Roof / Terrace","Common / All Floors"];

const FLOOR_PLANS = [
  { id:"fp1", label:"2nd Floor Plan – 30'×40' (2BHK + 1BHK)", filename:"assets/floorplans/2nd-floor-plan.svg",
    description:"30'×40' building overall • 2BHK left side + 1BHK right side • Common toilet, Dining Hall, 3 Bedrooms, 2 Kitchens, 2 Halls, Staircase" }
];

// ---- INITIAL DATA (v5) ----
// Every entry now has: actualPrice (bill/market price) and paidPrice (amount actually handed over).
// totalPrice = paidPrice (what was paid). actualPrice is tracked for reference.
const INITIAL_DATA = {
  projectName: "NNB House",
  projectInfo: {
    location: "Mallapa Layout", floors: "Ground + 3 Floors (G+3)",
    startDate: "2026-11-01", owner: "",
    totalSqft: 1100, masonRatePerSqft: 3400,
    plumbingRatePerBathroom: 10000, plumbingTotalBathrooms: 4
  },
  entries: [
    // ---- STEEL ----
    { id:1,  date:"2026-11-19", category:"Steel",        material:"INDUS TMT Steel Bar",          vendor:"",               quantity:215,   unit:"kg",   rate:69,   labourCharge:50,   actualPrice:14885, paidPrice:14885, totalPrice:14885, notes:"Challan No.158. 215kg @₹69=₹14,835 + loading labour ₹50.", floor:"Foundation" },
    { id:2,  date:"2026-11-19", category:"Steel",        material:"TMT Steel Bar",                vendor:"",               quantity:241.2, unit:"kg",   rate:66,   labourCharge:0,    actualPrice:15919, paidPrice:15919, totalPrice:15919, notes:"Challan No.158. 241.20kg @₹66=₹15,919.", floor:"Foundation" },
    { id:3,  date:"2026-11-19", category:"Steel",        material:"Binding Wire (M/S Net Weight)",vendor:"",               quantity:10,    unit:"kg",   rate:100,  labourCharge:0,    actualPrice:1000,  paidPrice:1000,  totalPrice:1000,  notes:"Challan No.158. 10kg @₹100.", floor:"Foundation" },
    { id:4,  date:"2026-11-22", category:"Steel",        material:"TMT Steel Bar (Indus2 @₹70)",  vendor:"",               quantity:109.8, unit:"kg",   rate:70,   labourCharge:200,  actualPrice:7886,  paidPrice:7886,  totalPrice:7886,  notes:"22-Nov. 109.8kg @₹70=₹7,686 + unloading labour ₹200.", floor:"Foundation" },
    // ---- CEMENT ----
    { id:5,  date:"2026-11-24", category:"Cement",       material:"Ultratech Cement",             vendor:"",               quantity:30,    unit:"bags", rate:355,  labourCharge:0,    actualPrice:10650, paidPrice:10650, totalPrice:10650, notes:"30 bags @₹355/bag.", floor:"Foundation" },
    { id:6,  date:"2026-11-24", category:"Cement",       material:"Birla Super Cement",           vendor:"",               quantity:20,    unit:"bags", rate:395,  labourCharge:0,    actualPrice:7900,  paidPrice:7900,  totalPrice:7900,  notes:"20 bags @₹395/bag.", floor:"Foundation" },
    { id:7,  date:"2026-11-24", category:"Cement",       material:"Cement Unloading Labour",      vendor:"",               quantity:1,     unit:"job",  rate:0,    labourCharge:50,   actualPrice:50,    paidPrice:50,    totalPrice:50,    notes:"Unloading labour for 50 bags of cement.", floor:"Foundation" },
    // ---- SAND ----
    { id:8,  date:"2026-11-24", category:"Sand",         material:"River Sand (Fine)",            vendor:"",               quantity:15,    unit:"ton",  rate:0,    labourCharge:0,    actualPrice:18500, paidPrice:18500, totalPrice:18500, notes:"15 ton. Bill amount ₹18,500.", floor:"Foundation" },
    // ---- AGGREGATE ----
    { id:9,  date:"2026-11-24", category:"Aggregate",    material:"10mm Aggregate (Small Pebble)",vendor:"",               quantity:15,    unit:"ton",  rate:0,    labourCharge:0,    actualPrice:18500, paidPrice:18500, totalPrice:18500, notes:"15 ton. Bill amount ₹18,500.", floor:"Foundation" },
    // ---- PLUMBING ----
    { id:10, date:"2026-11-24", category:"Plumbing",     material:"1 inch Elbow",                 vendor:"",               quantity:10,    unit:"pcs",  rate:45,   labourCharge:0,    actualPrice:450,   paidPrice:450,   totalPrice:450,   notes:"Plumbing fittings.", floor:"Foundation" },
    { id:11, date:"2026-11-24", category:"Plumbing",     material:"1 inch T Joint",               vendor:"",               quantity:6,     unit:"pcs",  rate:50,   labourCharge:0,    actualPrice:300,   paidPrice:300,   totalPrice:300,   notes:"Plumbing fittings.", floor:"Foundation" },
    { id:12, date:"2026-11-24", category:"Plumbing",     material:"1 inch End Cap",               vendor:"",               quantity:3,     unit:"pcs",  rate:23,   labourCharge:0,    actualPrice:69,    paidPrice:69,    totalPrice:69,    notes:"Plumbing fittings. Bill ₹69 for 3 pcs.", floor:"Foundation" },
    { id:13, date:"2026-11-24", category:"Plumbing",     material:"1 inch Coller",                vendor:"",               quantity:4,     unit:"pcs",  rate:25,   labourCharge:0,    actualPrice:100,   paidPrice:100,   totalPrice:100,   notes:"Plumbing fittings.", floor:"Foundation" },
    { id:14, date:"2026-11-24", category:"Plumbing",     material:"Gum Paste / Thread Seal",      vendor:"",               quantity:1,     unit:"pcs",  rate:115,  labourCharge:0,    actualPrice:115,   paidPrice:115,   totalPrice:115,   notes:"30ml. Plumbing fittings.", floor:"Foundation" },
    { id:15, date:"2026-11-24", category:"Plumbing",     material:"Plumbing Labour",              vendor:"",               quantity:1,     unit:"job",  rate:0,    labourCharge:1800, actualPrice:1800,  paidPrice:1800,  totalPrice:1800,  notes:"Plumbing labour charge – Foundation floor.", floor:"Foundation" },
    // ---- MASON ----
    { id:16, date:"2026-11-24", category:"Mason Charge", material:"Labour Contract Advance",      vendor:"Mason Contractor",quantity:1,    unit:"job",  rate:0,    labourCharge:50000,actualPrice:50000, paidPrice:50000, totalPrice:50000, notes:"Advance against labour contract. ₹3400/sqft × 1100sqft = ₹37,40,000 total.", floor:"Common / All Floors" }
  ],
  nextId: 17
};

// ---- DB helpers ----
function loadDB() {
  const raw = localStorage.getItem(DB_KEY);
  if (!raw) { saveDB(INITIAL_DATA); return JSON.parse(JSON.stringify(INITIAL_DATA)); }
  const db = JSON.parse(raw);
  // Ensure new fields exist on old entries
  if (!db.projectInfo.masonRatePerSqft)      { db.projectInfo.masonRatePerSqft = 3400; saveDB(db); }
  if (!db.projectInfo.totalSqft)             { db.projectInfo.totalSqft = 1100; saveDB(db); }
  if (!db.projectInfo.plumbingRatePerBathroom){ db.projectInfo.plumbingRatePerBathroom = 10000; db.projectInfo.plumbingTotalBathrooms = 4; saveDB(db); }
  // Backfill actualPrice/paidPrice for any entries that don't have them
  let dirty = false;
  db.entries.forEach(e => {
    if (e.actualPrice === undefined) { e.actualPrice = e.totalPrice; dirty = true; }
    if (e.paidPrice   === undefined) { e.paidPrice   = e.totalPrice; dirty = true; }
  });
  if (dirty) saveDB(db);
  return db;
}
function saveLocalOnlyDB(data) { localStorage.setItem(DB_KEY, JSON.stringify(data)); }
function saveDB(data)          { saveLocalOnlyDB(data); }
async function resetDB() {
  localStorage.removeItem(DB_KEY);
  const fresh = loadDB();
  if (window.CloudSync && window.CloudSync.getState().config?.url) {
    try { await window.CloudSync.pushFullSnapshot(fresh); } catch (_) {}
  }
  return fresh;
}

function generateEntryId(db) {
  const tsId = Date.now() * 100 + Math.floor(Math.random() * 100);
  const nextId = Math.max(db.nextId || 17, tsId);
  db.nextId = nextId + 1;
  return nextId;
}

function getAllEntries()            { return loadDB().entries; }
function getEntriesByCategory(cat) { return getAllEntries().filter(e => e.category === cat); }

function addEntry(entry) {
  const db = loadDB();
  entry.id = generateEntryId(db);
  if (entry.actualPrice === undefined) entry.actualPrice = entry.totalPrice;
  if (entry.paidPrice   === undefined) entry.paidPrice   = entry.totalPrice;
  db.entries.push(entry);
  saveDB(db);
  if (window.CloudSync) window.CloudSync.queueUpsertEntry(entry);
  return entry;
}
function updateEntry(id, updated) {
  const db = loadDB();
  const idx = db.entries.findIndex(e => Number(e.id) === Number(id));
  if (idx !== -1) {
    db.entries[idx] = { ...db.entries[idx], ...updated, id: Number(id) };
    saveDB(db);
    if (window.CloudSync) window.CloudSync.queueUpsertEntry(db.entries[idx]);
  }
}
function deleteEntry(id) {
  const db = loadDB();
  db.entries = db.entries.filter(e => Number(e.id) !== Number(id));
  saveDB(db);
  if (window.CloudSync) window.CloudSync.queueDeleteEntry(Number(id));
}

function getProjectInfo()        { return loadDB().projectInfo; }
function updateProjectInfo(info) {
  const db = loadDB();
  db.projectInfo = { ...db.projectInfo, ...info };
  saveDB(db);
  if (window.CloudSync) window.CloudSync.queueSettingsSync();
}
function getCategories()         { return Object.keys(CATEGORY_META); }

function getSummary() {
  const entries = getAllEntries();
  const totalPaid     = entries.reduce((s,e) => s + (e.paidPrice||e.totalPrice||0), 0);
  const totalActual   = entries.reduce((s,e) => s + (e.actualPrice||e.totalPrice||0), 0);
  const totalLabour   = entries.reduce((s,e) => s + (e.labourCharge||0), 0);
  // materialOnly = total paid minus all labour charges
  const totalMaterialOnly = Math.max(0, totalPaid - totalLabour);
  const byCategory = {};
  entries.forEach(e => {
    byCategory[e.category] = (byCategory[e.category]||0) + (e.paidPrice||e.totalPrice||0);
  });
  return { totalMaterial: totalPaid, totalActual, totalLabour, totalMaterialOnly, byCategory, count: entries.length };
}

function getCategoryStats(cat) {
  const entries = getEntriesByCategory(cat);
  const total       = entries.reduce((s,e) => s + (e.paidPrice||e.totalPrice||0), 0);
  const actual     = entries.reduce((s,e) => s + (e.actualPrice||e.totalPrice||0), 0);
  const labour     = entries.reduce((s,e) => s + (e.labourCharge||0), 0);
  const matOnly    = Math.max(0, total - labour);  // material excl. labour
  const byItem  = {};
  entries.forEach(e => {
    if (!byItem[e.material]) byItem[e.material] = { qty:0, unit:e.unit, paid:0, actual:0, labour:0, entries:[] };
    byItem[e.material].qty    += (e.quantity||0);
    byItem[e.material].paid   += (e.paidPrice||e.totalPrice||0);
    byItem[e.material].actual += (e.actualPrice||e.totalPrice||0);
    byItem[e.material].labour += (e.labourCharge||0);
    byItem[e.material].entries.push(e);
    byItem[e.material].total  = byItem[e.material].paid;  // alias
  });
  return { entries, total, actual, labour, matOnly, byItem, count: entries.length };
}

// ---- Mason Contract ----
function getMasonContract() {
  const db = loadDB();
  const ratePerSqft   = db.projectInfo.masonRatePerSqft || 3400;
  const totalSqft     = db.projectInfo.totalSqft        || 1100;
  const totalContract = ratePerSqft * totalSqft;
  const paid    = getEntriesByCategory('Mason Charge').reduce((s,e) => s+(e.paidPrice||e.totalPrice||0), 0);
  const balance = totalContract - paid;
  const pctPaid = totalContract > 0 ? (paid / totalContract) * 100 : 0;
  return { ratePerSqft, totalSqft, totalContract, paid, balance, pctPaid };
}
function saveMasonContractSettings(r, s) {
  const db = loadDB();
  db.projectInfo.masonRatePerSqft = parseFloat(r)||3400;
  db.projectInfo.totalSqft        = parseFloat(s)||1100;
  saveDB(db);
  if (window.CloudSync) window.CloudSync.queueSettingsSync();
}

// ---- Plumbing Contract ----
function getPlumbingContract() {
  const db = loadDB();
  const ratePerBathroom = db.projectInfo.plumbingRatePerBathroom || 10000;
  const totalBathrooms  = db.projectInfo.plumbingTotalBathrooms  || 4;
  const totalContract   = ratePerBathroom * totalBathrooms;
  const labourEntries   = getEntriesByCategory('Plumbing').filter(e =>
    e.labourCharge > 0 || /labour|contract|payment|advance|wage/i.test(e.material));
  const paid    = labourEntries.reduce((s,e) => s+(e.paidPrice||e.totalPrice||0), 0);
  const balance = totalContract - paid;
  const pctPaid = totalContract > 0 ? (paid / totalContract) * 100 : 0;
  return { ratePerBathroom, totalBathrooms, totalContract, paid, balance, pctPaid, entries: labourEntries };
}
function savePlumbingContractSettings(r, b) {
  const db = loadDB();
  db.projectInfo.plumbingRatePerBathroom = parseFloat(r)||10000;
  db.projectInfo.plumbingTotalBathrooms  = parseFloat(b)||4;
  saveDB(db);
  if (window.CloudSync) window.CloudSync.queueSettingsSync();
}

// ---- Floor Plans ----
function getFloorPlans() { const db=loadDB(); return db.floorPlans||JSON.parse(JSON.stringify(FLOOR_PLANS)); }
function addFloorPlan(plan) {
  const db=loadDB();
  if(!db.floorPlans) db.floorPlans=JSON.parse(JSON.stringify(FLOOR_PLANS));
  plan.id='fp_'+Date.now();
  db.floorPlans.push(plan);
  saveDB(db);
  if (window.CloudSync) window.CloudSync.queueSettingsSync();
  return plan;
}
function deleteFloorPlan(id) {
  const db=loadDB();
  if(!db.floorPlans) db.floorPlans=JSON.parse(JSON.stringify(FLOOR_PLANS));
  db.floorPlans=db.floorPlans.filter(p=>p.id!==id);
  saveDB(db);
  if (window.CloudSync) window.CloudSync.queueSettingsSync();
}

// ---- Backup Export / Import ----
function exportBackupJSON() {
  return JSON.stringify(loadDB(), null, 2);
}
async function importBackupJSON(rawText, mergeMode) {
  const parsed = JSON.parse(rawText);
  if (!parsed || !Array.isArray(parsed.entries)) throw new Error('Invalid backup file format');
  const current = loadDB();
  let nextDb;
  if (mergeMode) {
    const existingIds = new Set(current.entries.map(e => Number(e.id)));
    const merged = [...current.entries];
    parsed.entries.forEach(e => {
      const copy = { ...e };
      if (!copy.id || existingIds.has(Number(copy.id))) {
        copy.id = generateEntryId(current);
      }
      existingIds.add(Number(copy.id));
      merged.push(copy);
    });
    nextDb = {
      ...current,
      projectInfo: { ...current.projectInfo, ...(parsed.projectInfo || {}) },
      floorPlans: parsed.floorPlans || current.floorPlans,
      entries: merged,
      nextId: Math.max(current.nextId || 17, merged.reduce((m, e) => Math.max(m, Number(e.id) + 1), 17))
    };
  } else {
    nextDb = {
      projectName: parsed.projectName || current.projectName || 'NNB House',
      projectInfo: { ...current.projectInfo, ...(parsed.projectInfo || {}) },
      floorPlans: parsed.floorPlans || current.floorPlans || JSON.parse(JSON.stringify(FLOOR_PLANS)),
      entries: parsed.entries,
      nextId: parsed.nextId || parsed.entries.reduce((m, e) => Math.max(m, Number(e.id) + 1), 17)
    };
  }
  saveDB(nextDb);
  if (window.CloudSync && window.CloudSync.getState().config?.url) {
    await window.CloudSync.pushFullSnapshot(nextDb);
  }
  return nextDb;
}

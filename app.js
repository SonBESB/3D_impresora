(function () {
  "use strict";

  // ---------- Supabase ----------
  const SUPABASE_URL = "https://sdphywznqfighxlndogk.supabase.co";
  const SUPABASE_ANON_KEY = "sb_publishable_hj3LNgcKyrmp92kFtERzXw_yJO3j70A";
  const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

  function toSnakeCase(str) {
    return str.replace(/([A-Z])/g, (_, c) => "_" + c.toLowerCase());
  }
  function toCamelCase(str) {
    return str.replace(/_([a-z0-9])/g, (_, c) => c.toUpperCase());
  }
  function objToDb(obj) {
    const out = {};
    for (const k in obj) {
      if (obj[k] !== undefined) out[toSnakeCase(k)] = obj[k];
    }
    return out;
  }
  function objFromDb(obj) {
    const out = {};
    for (const k in obj) out[toCamelCase(k)] = obj[k];
    return out;
  }

  function dbErrorAlert(action) {
    alert(`No se pudo ${action}. Revisa tu conexión a internet e intenta de nuevo.`);
  }

  async function dbFetchAll(table, orderCol) {
    const { data, error } = await sb.from(table).select("*").order(orderCol || "created_at", { ascending: true });
    if (error) { console.error(table, error); dbErrorAlert("cargar los datos"); return []; }
    return (data || []).map(objFromDb);
  }

  async function dbInsertRow(table, obj) {
    const { error } = await sb.from(table).insert(objToDb(obj));
    if (error) { console.error(table, error); dbErrorAlert("guardar"); return false; }
    return true;
  }

  async function dbUpdateRow(table, id, obj) {
    const { error } = await sb.from(table).update(objToDb(obj)).eq("id", id);
    if (error) { console.error(table, error); dbErrorAlert("guardar"); return false; }
    return true;
  }

  async function dbDeleteRow(table, id) {
    const { error } = await sb.from(table).delete().eq("id", id);
    if (error) { console.error(table, error); dbErrorAlert("eliminar"); return false; }
    return true;
  }

  async function dbDeleteAll(table) {
    const { error } = await sb.from(table).delete().not("id", "is", null);
    if (error) { console.error(table, error); dbErrorAlert("borrar los datos anteriores"); return false; }
    return true;
  }

  async function dbBulkInsert(table, rows) {
    if (rows.length === 0) return true;
    const { error } = await sb.from(table).insert(rows.map(objToDb));
    if (error) { console.error(table, error); dbErrorAlert("importar los datos"); return false; }
    return true;
  }

  // ---------- Access lock (client-side gate — see README for its real limits) ----------
  const LOCK_KEY = "taller3d_unlocked_v1";
  // SHA-1 of the access password. Temporary password: Taller3D2026 — change it anytime.
  const ACCESS_PASSWORD_HASH = "06c463be222587c6253c1b3e075e302c5241df4f";

  async function sha1Hex(text) {
    const buf = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(text));
    return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
  }

  const lockScreen = document.getElementById("lockScreen");
  const appShell = document.getElementById("appShell");
  const lockForm = document.getElementById("lockForm");
  const lockError = document.getElementById("lockError");

  function unlockApp() {
    lockScreen.hidden = true;
    appShell.hidden = false;
    initApp();
  }

  let alreadyUnlocked = false;
  try { alreadyUnlocked = localStorage.getItem(LOCK_KEY) === "1"; } catch (e) { alreadyUnlocked = false; }

  if (alreadyUnlocked) {
    unlockApp();
  } else {
    lockForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const pass = document.getElementById("lockPassword").value;
      const hash = await sha1Hex(pass);
      if (hash === ACCESS_PASSWORD_HASH) {
        try { localStorage.setItem(LOCK_KEY, "1"); } catch (err) { /* ignore */ }
        unlockApp();
      } else {
        lockError.hidden = false;
        document.getElementById("lockPassword").value = "";
        document.getElementById("lockPassword").focus();
      }
    });
  }

  // ======================================================================
  // Everything below runs once, after a correct password unlocks the app.
  // ======================================================================
  function initApp() {
  const clp = new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 });
  const clpUnit = (n) => clp.format(Number.isFinite(n) ? n : 0);

  function genId() {
    if (window.crypto && window.crypto.randomUUID) return window.crypto.randomUUID();
    return "id_" + Date.now() + "_" + Math.random().toString(16).slice(2);
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  const THEME_KEY = "taller3d_theme";

  let printers = [];
  let materials = [];
  let toolsItems = [];
  let quotes = [];
  let jobs = [];
  let shopSettings = {};

  function nextQuoteNumber() {
    return quotes.reduce((max, q) => Math.max(max, q.quoteNumber || 0), 0) + 1;
  }

  function formatHours(h) {
    const n = Number.isFinite(h) ? h : 0;
    return (Math.round(n * 10) / 10).toLocaleString("es-CL") + " h";
  }

  function statusForRatio(ratio) {
    if (ratio >= 1) return "critical";
    if (ratio >= 0.7) return "warning";
    return "good";
  }

  // ---------- Theme ----------
  const themeToggleBtn = document.getElementById("btn-theme-toggle");
  function applyStoredTheme() {
    const stored = localStorage.getItem(THEME_KEY);
    if (stored === "light" || stored === "dark") {
      document.documentElement.setAttribute("data-theme", stored);
      themeToggleBtn.textContent = stored === "dark" ? "☀" : "🌙";
    } else {
      themeToggleBtn.textContent = "🌙";
    }
  }
  themeToggleBtn.addEventListener("click", () => {
    const current = document.documentElement.getAttribute("data-theme");
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    const effectiveDark = current ? current === "dark" : prefersDark;
    const next = effectiveDark ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem(THEME_KEY, next);
    themeToggleBtn.textContent = next === "dark" ? "☀" : "🌙";
  });
  applyStoredTheme();

  // ---------- Tabs ----------
  const tabButtons = document.querySelectorAll(".tab-btn");
  const panels = document.querySelectorAll(".panel-view");
  tabButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      tabButtons.forEach((b) => { b.classList.remove("active"); b.setAttribute("aria-selected", "false"); });
      panels.forEach((p) => p.classList.remove("active"));
      btn.classList.add("active");
      btn.setAttribute("aria-selected", "true");
      document.querySelector(`.panel-view[data-panel="${btn.dataset.tab}"]`).classList.add("active");
    });
  });
  function goToTab(name) {
    document.querySelector(`.tab-btn[data-tab="${name}"]`).click();
  }

  // ---------- Calculator ----------
  const CALC_FIELD_IDS = [
    "projectName", "materialType", "filamentWeight", "filamentPrice", "wastePercent",
    "printHours", "printMinutes", "printerPower", "electricityRate",
    "printerCost", "printerLifespan", "maintenanceMonthly", "monthlyHours",
    "laborHours", "laborRate", "failureRate", "extraCosts",
    "marginPercent", "platformFee", "roundTo",
  ];

  const form = document.getElementById("calc-form");
  const breakdownEl = document.getElementById("breakdown");
  let currentCalc = null;

  function num(id) {
    const v = parseFloat(document.getElementById(id).value);
    return Number.isFinite(v) ? v : 0;
  }

  function readCalcInputs() {
    const inputs = {};
    CALC_FIELD_IDS.forEach((id) => { inputs[id] = document.getElementById(id).value; });
    return inputs;
  }

  function setCalcInputs(inputs) {
    CALC_FIELD_IDS.forEach((id) => {
      if (inputs[id] !== undefined) document.getElementById(id).value = inputs[id];
    });
    applyMaterialType();
  }

  function computeFromInputs(inputs) {
    const filamentWeight = parseFloat(inputs.filamentWeight) || 0;
    const filamentPrice = parseFloat(inputs.filamentPrice) || 0;
    const wastePercent = parseFloat(inputs.wastePercent) || 0;
    const printHours = (parseFloat(inputs.printHours) || 0) + (parseFloat(inputs.printMinutes) || 0) / 60;
    const printerPower = parseFloat(inputs.printerPower) || 0;
    const electricityRate = parseFloat(inputs.electricityRate) || 0;
    const printerCost = parseFloat(inputs.printerCost) || 0;
    const printerLifespan = Math.max(parseFloat(inputs.printerLifespan) || 1, 1);
    const maintenanceMonthly = parseFloat(inputs.maintenanceMonthly) || 0;
    const monthlyHours = Math.max(parseFloat(inputs.monthlyHours) || 1, 1);
    const laborHours = parseFloat(inputs.laborHours) || 0;
    const laborRate = parseFloat(inputs.laborRate) || 0;
    const failureRate = Math.min(parseFloat(inputs.failureRate) || 0, 95);
    const extraCosts = parseFloat(inputs.extraCosts) || 0;
    const marginPercent = parseFloat(inputs.marginPercent) || 0;
    const platformFee = Math.min(parseFloat(inputs.platformFee) || 0, 90);
    const roundTo = parseFloat(inputs.roundTo) || 0;
    const isResin = inputs.materialType === "resina";

    const materialCost = (filamentWeight * (1 + wastePercent / 100) / 1000) * filamentPrice;
    const electricityCost = (printerPower / 1000) * printHours * electricityRate;
    const depreciationCost = (printerCost / printerLifespan) * printHours;
    const maintenanceCost = (maintenanceMonthly / monthlyHours) * printHours;
    const laborCost = laborHours * laborRate;

    const directCost = materialCost + electricityCost + depreciationCost + maintenanceCost + laborCost;
    const failureAdjustedCost = directCost / (1 - failureRate / 100);
    const totalCost = failureAdjustedCost + extraCosts;

    const priceBeforeFee = totalCost * (1 + marginPercent / 100);
    let suggestedPrice = platformFee > 0 ? priceBeforeFee / (1 - platformFee / 100) : priceBeforeFee;
    if (roundTo > 0) suggestedPrice = Math.ceil(suggestedPrice / roundTo) * roundTo;
    const platformFeeAmount = suggestedPrice * (platformFee / 100);
    const netProfit = suggestedPrice - totalCost - platformFeeAmount;
    const profitPerHour = printHours > 0 ? netProfit / printHours : 0;
    const pricePerUnit = filamentWeight > 0 ? suggestedPrice / filamentWeight : 0;
    const pricePerHour = printHours > 0 ? suggestedPrice / printHours : 0;

    return {
      isResin, materialCost, electricityCost, depreciationCost, maintenanceCost, laborCost,
      directCost, failureAdjustedCost, totalCost, priceBeforeFee, suggestedPrice,
      platformFeeAmount, netProfit, profitPerHour, pricePerUnit, pricePerHour,
      printHours, failureRate, platformFee, extraCosts,
    };
  }

  function addLine(label, value) {
    const dt = document.createElement("dt");
    dt.textContent = label;
    const dd = document.createElement("dd");
    dd.textContent = clpUnit(value);
    breakdownEl.append(dt, dd);
  }

  function applyMaterialType() {
    const isResin = document.getElementById("materialType").value === "resina";
    document.getElementById("weightLabel").textContent = isResin ? "Volumen de resina usado (ml)" : "Peso de filamento usado (g)";
    document.getElementById("priceLabel").textContent = isResin ? "Precio de la resina (CLP/L)" : "Precio del filamento (CLP/kg)";
    document.getElementById("wasteHint").textContent = isResin
      ? "Resina perdida en la cubeta, limpieza y piezas de soporte."
      : "Material perdido en purgas de nozzle, torres de purga, soportes y raft.";
    document.getElementById("perUnitLabel").textContent = isResin ? "Precio por ml" : "Precio por gramo";
  }

  function calculate() {
    const inputs = readCalcInputs();
    const r = computeFromInputs(inputs);
    currentCalc = { inputs, result: r };

    breakdownEl.innerHTML = "";
    addLine("Material + merma", r.materialCost);
    addLine("Electricidad", r.electricityCost);
    addLine("Depreciación de impresora", r.depreciationCost);
    addLine("Mantención prorrateada", r.maintenanceCost);
    addLine("Mano de obra", r.laborCost);
    addLine(`Ajuste por tasa de fallas (${r.failureRate}%)`, r.failureAdjustedCost - r.directCost);
    addLine("Embalaje / envío / otros", r.extraCosts);
    if (r.platformFee > 0) addLine(`Comisión de plataforma (${r.platformFee}%)`, r.platformFeeAmount);

    document.getElementById("totalCost").textContent = clpUnit(r.totalCost);
    document.getElementById("suggestedPrice").textContent = clpUnit(r.suggestedPrice);
    document.getElementById("netProfit").textContent = clpUnit(r.netProfit);
    document.getElementById("pricePerGram").textContent = clpUnit(r.pricePerUnit);
    document.getElementById("pricePerHour").textContent = clpUnit(r.pricePerHour);
    document.getElementById("profitPerHour").textContent = clpUnit(r.profitPerHour);
  }

  form.addEventListener("input", (e) => {
    if (e.target.id === "materialType") applyMaterialType();
    calculate();
  });

  document.getElementById("btn-reset").addEventListener("click", () => {
    form.reset();
    applyMaterialType();
    calculate();
  });

  function updateLogJobHint() {
    const ready = Boolean(calcPrinterSelect.value) && Boolean(calcMaterialSelect.value);
    document.getElementById("logJobHint").hidden = ready;
  }

  // ---------- Quick-fill from inventory ----------
  const calcPrinterSelect = document.getElementById("calcPrinterSelect");
  const calcMaterialSelect = document.getElementById("calcMaterialSelect");

  calcPrinterSelect.addEventListener("change", () => {
    const p = printers.find((x) => x.id === calcPrinterSelect.value);
    updateLogJobHint();
    if (!p) return;
    if (p.powerW != null) document.getElementById("printerPower").value = p.powerW;
    if (p.costClp != null) document.getElementById("printerCost").value = p.costClp;
    if (p.lifespanHours != null) document.getElementById("printerLifespan").value = p.lifespanHours;
    calculate();
  });

  calcMaterialSelect.addEventListener("change", () => {
    const m = materials.find((x) => x.id === calcMaterialSelect.value);
    updateLogJobHint();
    if (!m) return;
    document.getElementById("materialType").value = m.type === "resina" ? "resina" : "filamento";
    applyMaterialType();
    if (m.price != null) document.getElementById("filamentPrice").value = m.price;
    calculate();
  });

  function materialLabel(m) {
    return [m.material || "Material", m.colorName].filter(Boolean).join(" — ");
  }

  function refreshCalcSelects() {
    const prevPrinter = calcPrinterSelect.value;
    calcPrinterSelect.innerHTML = '<option value="">— Ninguna —</option>' +
      printers.map((p) => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.name || "Sin nombre")}</option>`).join("");
    if (printers.some((p) => p.id === prevPrinter)) calcPrinterSelect.value = prevPrinter;

    const prevMaterial = calcMaterialSelect.value;
    calcMaterialSelect.innerHTML = '<option value="">— Ninguno —</option>' +
      materials.map((m) => `<option value="${escapeHtml(m.id)}">${escapeHtml(materialLabel(m))}</option>`).join("");
    if (materials.some((m) => m.id === prevMaterial)) calcMaterialSelect.value = prevMaterial;

    updateLogJobHint();
  }

  // ---------- Image compression (client-side, no server) ----------
  function compressImage(file, maxWidth, quality) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(reader.error);
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error("No se pudo leer la imagen"));
        img.onload = () => {
          const scale = Math.min(1, maxWidth / img.width);
          const canvas = document.createElement("canvas");
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL("image/jpeg", quality));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  // ---------- Printers ----------
  const printersGrid = document.getElementById("printersGrid");
  const printersEmpty = document.getElementById("printersEmpty");
  const printerDialog = document.getElementById("printerDialog");
  const printerForm = document.getElementById("printerForm");
  let editingPrinterId = null;
  let pendingPrinterImage = null;

  const MAINTENANCE_LABELS = { good: "Al día", warning: "Pronto", critical: "Atrasada" };
  const PAYMENT_LABELS = { efectivo: "Efectivo", transferencia: "Transferencia", tarjeta: "Tarjeta", otro: "Otro" };

  function renderPrinters() {
    printersEmpty.hidden = printers.length > 0;
    printersGrid.innerHTML = printers.map((p) => {
      const interval = Math.max(p.maintenanceIntervalHours || 1, 1);
      const sinceMaint = p.hoursSinceMaintenance || 0;
      const mStatus = statusForRatio(sinceMaint / interval);
      return `
      <article class="card" data-id="${escapeHtml(p.id)}">
        <div class="card-media">
          ${p.image ? `<img src="${p.image}" alt="${escapeHtml(p.name || "")}">` : "sin foto"}
        </div>
        <div class="card-body">
          <h3>${escapeHtml(p.name || "Sin nombre")}</h3>
          <span class="badge ${p.type === "resin" ? "badge-resin" : "badge-fdm"}">${p.type === "resin" ? "Resina" : "FDM"}</span>
          ${p.brand ? `<div class="meta">${escapeHtml(p.brand)}</div>` : ""}
          <ul class="specs">
            <li>Potencia: <strong>${p.powerW ?? "—"} W</strong></li>
            <li>Valor: <strong>${p.costClp != null ? clpUnit(p.costClp) : "—"}</strong></li>
            <li>Vida útil: <strong>${p.lifespanHours ?? "—"} h</strong></li>
            <li>Horas usadas: <strong>${formatHours(p.totalHours || 0)}</strong></li>
          </ul>
          <span class="status-chip status-${mStatus}">Mantención: ${MAINTENANCE_LABELS[mStatus]}</span>
          <div class="card-actions">
            <button class="btn btn-icon" data-action="edit-printer" data-id="${escapeHtml(p.id)}">Editar</button>
            <button class="btn btn-icon" data-action="maintain-printer" data-id="${escapeHtml(p.id)}">Registrar mantención</button>
            <button class="btn btn-icon btn-danger-ghost" data-action="delete-printer" data-id="${escapeHtml(p.id)}">Eliminar</button>
          </div>
        </div>
      </article>
    `;
    }).join("");
  }

  function renderImagePreview(elId, dataUrl) {
    document.getElementById(elId).innerHTML = dataUrl ? `<img src="${dataUrl}" alt="">` : "sin foto";
  }

  const DEFAULT_MAINTENANCE_INTERVAL = { fdm: 200, resin: 100 };

  function openPrinterDialog(printer) {
    editingPrinterId = printer ? printer.id : null;
    pendingPrinterImage = printer ? printer.image || null : null;
    document.getElementById("printerDialogTitle").textContent = printer ? "Editar impresora" : "Nueva impresora";
    document.getElementById("pName").value = printer?.name || "";
    document.getElementById("pBrand").value = printer?.brand || "";
    document.getElementById("pType").value = printer?.type || "fdm";
    document.getElementById("pPower").value = printer?.powerW ?? 200;
    document.getElementById("pCost").value = printer?.costClp ?? 350000;
    document.getElementById("pLifespan").value = printer?.lifespanHours ?? 5000;
    document.getElementById("pDate").value = printer?.purchaseDate || "";
    document.getElementById("pTotalHours").value = printer?.totalHours ?? 0;
    document.getElementById("pMaintenanceInterval").value =
      printer?.maintenanceIntervalHours ?? DEFAULT_MAINTENANCE_INTERVAL[printer?.type || "fdm"];
    document.getElementById("pNotes").value = printer?.notes || "";
    document.getElementById("pImageInput").value = "";
    renderImagePreview("pImagePreview", pendingPrinterImage);
    printerDialog.showModal();
  }

  document.getElementById("btn-add-printer").addEventListener("click", () => openPrinterDialog(null));
  document.getElementById("printerCancel").addEventListener("click", () => printerDialog.close());

  // ---------- Printer catalog (reference models, illustrated icons) ----------
  const ICON_FDM = `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M10 10 L10 50 M54 10 L54 50"/>
    <path d="M10 10 L54 10"/>
    <path d="M10 50 L54 50"/>
    <circle cx="32" cy="18" r="2" fill="currentColor" stroke="none"/>
    <path d="M32 18 L32 26"/>
    <path d="M24 44 L40 44 L36 30 L28 30 Z"/>
    <path d="M27 38 L37 38 M28.5 34 L35.5 34"/>
  </svg>`;
  const ICON_RESIN = `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M16 12 L16 50"/>
    <path d="M16 12 L32 12"/>
    <rect x="24" y="26" width="16" height="6" rx="1"/>
    <path d="M20 34 L44 34 L40 50 L24 50 Z"/>
    <path d="M20 34 Q 32 38 44 34" stroke-dasharray="1 5"/>
    <path d="M26 56 L30 50 M32 56 L32 50 M38 56 L34 50"/>
  </svg>`;

  const PRINTER_CATALOG = [
    { name: "Ender 3 V3 SE", brand: "Creality", type: "fdm", power_w: 350, note: "220×220×250 mm · gama de entrada muy popular" },
    { name: "Ender 3 V2", brand: "Creality", type: "fdm", power_w: 350, note: "220×220×250 mm · clásica, mucha comunidad" },
    { name: "K1", brand: "Creality", type: "fdm", power_w: 500, note: "CoreXY cerrada · impresión rápida" },
    { name: "MK4", brand: "Prusa", type: "fdm", power_w: 240, note: "Código abierto · muy confiable" },
    { name: "A1 mini", brand: "Bambu Lab", type: "fdm", power_w: 200, note: "Compacta · multicolor con AMS opcional" },
    { name: "P1S", brand: "Bambu Lab", type: "fdm", power_w: 500, note: "Cerrada · muy rápida" },
    { name: "Kobra 2", brand: "Anycubic", type: "fdm", power_w: 350, note: "Rápida y económica" },
    { name: "Neptune 4", brand: "Elegoo", type: "fdm", power_w: 350, note: "Rápida y económica" },
    { name: "Mars 5", brand: "Elegoo", type: "resin", power_w: 65, note: "MSLA · alta resolución" },
    { name: "Photon Mono M5s", brand: "Anycubic", type: "resin", power_w: 80, note: "MSLA · pantalla grande" },
    { name: "Saturn 4", brand: "Elegoo", type: "resin", power_w: 120, note: "MSLA · formato grande" },
  ];

  const catalogDialog = document.getElementById("catalogDialog");
  const catalogGrid = document.getElementById("catalogGrid");

  function renderCatalog() {
    catalogGrid.innerHTML = PRINTER_CATALOG.map((c, i) => `
      <article class="card" data-index="${i}">
        <div class="catalog-card-media">
          <span class="${c.type === "resin" ? "catalog-icon-resin" : "catalog-icon-fdm"}">${c.type === "resin" ? ICON_RESIN : ICON_FDM}</span>
        </div>
        <div class="card-body">
          <h3>${escapeHtml(c.name)}</h3>
          <span class="badge ${c.type === "resin" ? "badge-resin" : "badge-fdm"}">${c.type === "resin" ? "Resina" : "FDM"}</span>
          <div class="meta">${escapeHtml(c.brand)}</div>
          <ul class="specs">
            <li>Potencia ref.: <strong>${c.power_w} W</strong></li>
          </ul>
          <div class="meta">${escapeHtml(c.note)}</div>
          <div class="card-actions">
            <button type="button" class="btn btn-primary" data-action="use-catalog-model" data-index="${i}">Usar este modelo</button>
          </div>
        </div>
      </article>
    `).join("");
  }

  document.getElementById("btn-open-catalog").addEventListener("click", () => {
    renderCatalog();
    catalogDialog.showModal();
  });
  document.getElementById("catalogClose").addEventListener("click", () => catalogDialog.close());

  catalogGrid.addEventListener("click", (e) => {
    const useBtn = e.target.closest('[data-action="use-catalog-model"]');
    if (!useBtn) return;
    const entry = PRINTER_CATALOG[Number(useBtn.dataset.index)];
    if (!entry) return;
    catalogDialog.close();
    openPrinterDialog(null);
    document.getElementById("pName").value = entry.name;
    document.getElementById("pBrand").value = entry.brand;
    document.getElementById("pType").value = entry.type;
    document.getElementById("pPower").value = entry.power_w;
    document.getElementById("pMaintenanceInterval").value = DEFAULT_MAINTENANCE_INTERVAL[entry.type] ?? 200;
  });

  document.getElementById("pType").addEventListener("change", (e) => {
    if (editingPrinterId) return;
    document.getElementById("pMaintenanceInterval").value = DEFAULT_MAINTENANCE_INTERVAL[e.target.value] ?? 200;
  });

  document.getElementById("pImageInput").addEventListener("change", async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      pendingPrinterImage = await compressImage(file, 480, 0.72);
      renderImagePreview("pImagePreview", pendingPrinterImage);
    } catch (err) {
      console.error(err);
      alert("No se pudo procesar la imagen. Intenta con otra foto (JPG, PNG o WebP).");
    }
  });

  printerForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const existing = editingPrinterId ? printers.find((x) => x.id === editingPrinterId) : null;
    const data = {
      id: editingPrinterId || genId(),
      name: document.getElementById("pName").value.trim(),
      brand: document.getElementById("pBrand").value.trim(),
      type: document.getElementById("pType").value,
      powerW: num("pPower"),
      costClp: num("pCost"),
      lifespanHours: num("pLifespan"),
      purchaseDate: document.getElementById("pDate").value || null,
      totalHours: num("pTotalHours"),
      maintenanceIntervalHours: Math.max(num("pMaintenanceInterval"), 1),
      hoursSinceMaintenance: existing?.hoursSinceMaintenance || 0,
      lastMaintenanceAt: existing?.lastMaintenanceAt || null,
      notes: document.getElementById("pNotes").value.trim(),
      image: pendingPrinterImage || null,
    };
    const ok = editingPrinterId
      ? await dbUpdateRow("printers", editingPrinterId, data)
      : await dbInsertRow("printers", data);
    if (ok) {
      if (editingPrinterId) printers = printers.map((p) => (p.id === editingPrinterId ? data : p));
      else printers.push(data);
      renderPrinters();
      refreshCalcSelects();
      renderDashboard();
      printerDialog.close();
    }
  });

  printersGrid.addEventListener("click", async (e) => {
    const editBtn = e.target.closest('[data-action="edit-printer"]');
    const delBtn = e.target.closest('[data-action="delete-printer"]');
    const maintainBtn = e.target.closest('[data-action="maintain-printer"]');
    if (editBtn) {
      const p = printers.find((x) => x.id === editBtn.dataset.id);
      if (p) openPrinterDialog(p);
    }
    if (maintainBtn && confirm("¿Registrar que acabas de hacer mantención a esta impresora? Esto pone en cero las horas acumuladas desde la última mantención.")) {
      const id = maintainBtn.dataset.id;
      const patch = { hoursSinceMaintenance: 0, lastMaintenanceAt: new Date().toISOString() };
      if (await dbUpdateRow("printers", id, patch)) {
        printers = printers.map((p) => (p.id === id ? { ...p, ...patch } : p));
        renderPrinters();
        renderDashboard();
      }
    }
    if (delBtn && confirm("¿Eliminar esta impresora de tu inventario?")) {
      const id = delBtn.dataset.id;
      if (await dbDeleteRow("printers", id)) {
        printers = printers.filter((x) => x.id !== id);
        renderPrinters();
        refreshCalcSelects();
        renderDashboard();
      }
    }
  });

  // ---------- Materials ----------
  const materialsList = document.getElementById("materialsList");
  const materialsEmpty = document.getElementById("materialsEmpty");
  const materialsFilterEmpty = document.getElementById("materialsFilterEmpty");
  const materialDialog = document.getElementById("materialDialog");
  const materialForm = document.getElementById("materialForm");
  let editingMaterialId = null;
  let materialFilter = "all";

  function materialClass(m) {
    if (m.type === "resina") return "Resina";
    const t = (m.material || "").toUpperCase();
    if (t.includes("PETG")) return "PETG";
    if (t.includes("ABS")) return "ABS";
    if (t.includes("TPU")) return "TPU";
    if (t.includes("PLA")) return "PLA";
    return "Otro";
  }

  document.getElementById("materialFilterChips").addEventListener("click", (e) => {
    const chip = e.target.closest(".chip");
    if (!chip) return;
    materialFilter = chip.dataset.filter;
    document.querySelectorAll("#materialFilterChips .chip").forEach((c) => c.classList.toggle("active", c === chip));
    renderMaterials();
  });

  function isLowStock(m) {
    return (m.lowStockThreshold || 0) > 0 && (m.stock || 0) <= m.lowStockThreshold;
  }

  function renderMaterials() {
    materialsEmpty.hidden = materials.length > 0;
    const filtered = materialFilter === "all" ? materials : materials.filter((m) => materialClass(m) === materialFilter);
    materialsFilterEmpty.hidden = !(materials.length > 0 && filtered.length === 0);
    materialsList.innerHTML = filtered.map((m) => `
      <div class="list-row" data-id="${escapeHtml(m.id)}">
        ${m.image ? `<img class="swatch material-photo" src="${m.image}" alt="">` : `<div class="swatch" style="background:${escapeHtml(m.colorSwatch || "#cccccc")}"></div>`}
        <div class="info">
          <h3>${escapeHtml(m.material || "Material")} ${m.colorName ? "— " + escapeHtml(m.colorName) : ""}</h3>
          <div class="meta">${escapeHtml(m.brand || "Sin marca")} · ${m.type === "resina" ? "Resina" : "Filamento"}</div>
          ${isLowStock(m) ? '<span class="status-chip status-critical">Stock bajo</span>' : ""}
        </div>
        <div class="stock">
          ${m.stock ?? 0} ${m.type === "resina" ? "ml" : "g"}<br>
          ${m.price != null ? clpUnit(m.price) + "/" + (m.type === "resina" ? "L" : "kg") : "—"}
        </div>
        <div class="row-actions">
          <button class="btn btn-icon" data-action="edit-material" data-id="${escapeHtml(m.id)}">Editar</button>
          <button class="btn btn-icon btn-danger-ghost" data-action="delete-material" data-id="${escapeHtml(m.id)}">Eliminar</button>
        </div>
      </div>
    `).join("");
  }

  const DEFAULT_LOW_STOCK = { filamento: 200, resina: 100 };

  function applyMaterialDialogType() {
    const isResin = document.getElementById("mType").value === "resina";
    document.getElementById("mStockLabel").textContent = isResin ? "Stock (ml)" : "Stock (g)";
    document.getElementById("mPriceLabel").textContent = isResin ? "Precio (CLP/L)" : "Precio (CLP/kg)";
    document.getElementById("mLowStockLabel").textContent = isResin
      ? "Avisarme cuando el stock baje de (ml)"
      : "Avisarme cuando el stock baje de (g)";
  }
  document.getElementById("mType").addEventListener("change", (e) => {
    applyMaterialDialogType();
    if (!editingMaterialId) document.getElementById("mLowStock").value = DEFAULT_LOW_STOCK[e.target.value] ?? 200;
  });

  let pendingMaterialImage = null;

  function openMaterialDialog(material) {
    editingMaterialId = material ? material.id : null;
    pendingMaterialImage = material ? material.image || null : null;
    document.getElementById("materialDialogTitle").textContent = material ? "Editar material" : "Nuevo material";
    document.getElementById("mType").value = material?.type || "filamento";
    document.getElementById("mMaterial").value = material?.material || "";
    document.getElementById("mColorName").value = material?.colorName || "";
    document.getElementById("mColorSwatch").value = material?.colorSwatch || "#e15b17";
    document.getElementById("mBrand").value = material?.brand || "";
    document.getElementById("mStock").value = material?.stock ?? 1000;
    document.getElementById("mPrice").value = material?.price ?? 12000;
    document.getElementById("mLowStock").value =
      material?.lowStockThreshold ?? DEFAULT_LOW_STOCK[material?.type || "filamento"];
    document.getElementById("mNotes").value = material?.notes || "";
    document.getElementById("mImageInput").value = "";
    renderImagePreview("mImagePreview", pendingMaterialImage);
    applyMaterialDialogType();
    materialDialog.showModal();
  }

  document.getElementById("btn-add-material").addEventListener("click", () => openMaterialDialog(null));
  document.getElementById("materialCancel").addEventListener("click", () => materialDialog.close());

  document.getElementById("mImageInput").addEventListener("change", async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      pendingMaterialImage = await compressImage(file, 480, 0.72);
      renderImagePreview("mImagePreview", pendingMaterialImage);
    } catch (err) {
      console.error(err);
      alert("No se pudo procesar la imagen. Intenta con otra foto (JPG, PNG o WebP).");
    }
  });

  materialForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const data = {
      id: editingMaterialId || genId(),
      type: document.getElementById("mType").value,
      material: document.getElementById("mMaterial").value.trim(),
      colorName: document.getElementById("mColorName").value.trim(),
      colorSwatch: document.getElementById("mColorSwatch").value,
      brand: document.getElementById("mBrand").value.trim(),
      stock: num("mStock"),
      price: num("mPrice"),
      lowStockThreshold: num("mLowStock"),
      notes: document.getElementById("mNotes").value.trim(),
      image: pendingMaterialImage || null,
    };
    const ok = editingMaterialId
      ? await dbUpdateRow("materials", editingMaterialId, data)
      : await dbInsertRow("materials", data);
    if (ok) {
      if (editingMaterialId) materials = materials.map((m) => (m.id === editingMaterialId ? data : m));
      else materials.push(data);
      renderMaterials();
      refreshCalcSelects();
      renderDashboard();
      materialDialog.close();
    }
  });

  materialsList.addEventListener("click", async (e) => {
    const editBtn = e.target.closest('[data-action="edit-material"]');
    const delBtn = e.target.closest('[data-action="delete-material"]');
    if (editBtn) {
      const m = materials.find((x) => x.id === editBtn.dataset.id);
      if (m) openMaterialDialog(m);
    }
    if (delBtn && confirm("¿Eliminar este material de tu inventario?")) {
      const id = delBtn.dataset.id;
      if (await dbDeleteRow("materials", id)) {
        materials = materials.filter((x) => x.id !== id);
        renderMaterials();
        refreshCalcSelects();
        renderDashboard();
      }
    }
  });

  // ---------- Tools ----------
  const toolsListRows = document.getElementById("toolsListRows");
  const toolsEmpty = document.getElementById("toolsEmpty");
  const toolDialog = document.getElementById("toolDialog");
  const toolForm = document.getElementById("toolForm");
  let editingToolId = null;
  const categoryLabels = { herramienta: "Herramienta", accesorio: "Accesorio", repuesto: "Repuesto" };

  function renderTools() {
    toolsEmpty.hidden = toolsItems.length > 0;
    toolsListRows.innerHTML = toolsItems.map((t) => `
      <div class="list-row" data-id="${escapeHtml(t.id)}">
        <div class="info">
          <h3>${escapeHtml(t.name || "Sin nombre")}</h3>
          <div class="meta">${escapeHtml(categoryLabels[t.category] || "Herramienta")}${t.notes ? " · " + escapeHtml(t.notes) : ""}</div>
        </div>
        <div class="stock">${t.quantity ?? 0} u.</div>
        <div class="row-actions">
          <button class="btn btn-icon" data-action="edit-tool" data-id="${escapeHtml(t.id)}">Editar</button>
          <button class="btn btn-icon btn-danger-ghost" data-action="delete-tool" data-id="${escapeHtml(t.id)}">Eliminar</button>
        </div>
      </div>
    `).join("");
  }

  function openToolDialog(tool) {
    editingToolId = tool ? tool.id : null;
    document.getElementById("toolDialogTitle").textContent = tool ? "Editar herramienta" : "Nueva herramienta";
    document.getElementById("tName").value = tool?.name || "";
    document.getElementById("tCategory").value = tool?.category || "herramienta";
    document.getElementById("tQuantity").value = tool?.quantity ?? 1;
    document.getElementById("tNotes").value = tool?.notes || "";
    toolDialog.showModal();
  }

  document.getElementById("btn-add-tool").addEventListener("click", () => openToolDialog(null));
  document.getElementById("toolCancel").addEventListener("click", () => toolDialog.close());

  toolForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const data = {
      id: editingToolId || genId(),
      name: document.getElementById("tName").value.trim(),
      category: document.getElementById("tCategory").value,
      quantity: num("tQuantity"),
      notes: document.getElementById("tNotes").value.trim(),
    };
    const ok = editingToolId
      ? await dbUpdateRow("tools", editingToolId, data)
      : await dbInsertRow("tools", data);
    if (ok) {
      if (editingToolId) toolsItems = toolsItems.map((t) => (t.id === editingToolId ? data : t));
      else toolsItems.push(data);
      renderTools();
      toolDialog.close();
    }
  });

  toolsListRows.addEventListener("click", async (e) => {
    const editBtn = e.target.closest('[data-action="edit-tool"]');
    const delBtn = e.target.closest('[data-action="delete-tool"]');
    if (editBtn) {
      const t = toolsItems.find((x) => x.id === editBtn.dataset.id);
      if (t) openToolDialog(t);
    }
    if (delBtn && confirm("¿Eliminar esta herramienta de tu inventario?")) {
      const id = delBtn.dataset.id;
      if (await dbDeleteRow("tools", id)) {
        toolsItems = toolsItems.filter((x) => x.id !== id);
        renderTools();
      }
    }
  });

  // ---------- Quotes ----------
  const quotesList = document.getElementById("quotesList");
  const quotesEmpty = document.getElementById("quotesEmpty");
  const quoteDialog = document.getElementById("quoteDialog");
  const quoteForm = document.getElementById("quoteForm");

  function renderQuotes() {
    quotesEmpty.hidden = quotes.length > 0;
    quotesList.innerHTML = quotes.slice().reverse().map((q) => `
      <div class="list-row" data-id="${escapeHtml(q.id)}">
        <div class="info">
          <h3>${escapeHtml(q.name)}</h3>
          <div class="meta">${new Date(q.createdAt).toLocaleDateString("es-CL")} · ${q.result.printHours.toFixed(1)} h de impresión</div>
        </div>
        <div class="quote-summary">
          Costo: <strong>${clpUnit(q.result.totalCost)}</strong><br>
          Venta: <strong>${clpUnit(q.result.suggestedPrice)}</strong>
        </div>
        <div class="row-actions">
          <button class="btn btn-icon" data-action="load-quote" data-id="${escapeHtml(q.id)}">Cargar</button>
          <button class="btn btn-icon" data-action="print-quote" data-id="${escapeHtml(q.id)}">Imprimir</button>
          <button class="btn btn-icon btn-danger-ghost" data-action="delete-quote" data-id="${escapeHtml(q.id)}">Eliminar</button>
        </div>
      </div>
    `).join("");
  }

  let quoteDialogMode = "save";

  document.getElementById("btn-save-quote").addEventListener("click", () => {
    quoteDialogMode = "save";
    document.getElementById("quoteDialogTitle").textContent = "Guardar cotización";
    document.getElementById("quoteSubmitBtn").textContent = "Guardar";
    document.getElementById("qName").value = currentCalc?.inputs.projectName || "";
    document.getElementById("qClient").value = "";
    quoteDialog.showModal();
  });

  document.getElementById("btn-print-quote").addEventListener("click", () => {
    if (!currentCalc) return;
    quoteDialogMode = "print";
    document.getElementById("quoteDialogTitle").textContent = "Cotización para cliente";
    document.getElementById("quoteSubmitBtn").textContent = "Generar cotización";
    document.getElementById("qName").value = currentCalc.inputs.projectName || "";
    document.getElementById("qClient").value = "";
    quoteDialog.showModal();
  });

  document.getElementById("quoteCancel").addEventListener("click", () => quoteDialog.close());

  quoteForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = document.getElementById("qName").value.trim();
    if (!name || !currentCalc) return;
    const quote = {
      id: genId(),
      name,
      clientName: document.getElementById("qClient").value.trim(),
      quoteNumber: nextQuoteNumber(),
      createdAt: new Date().toISOString(),
      inputs: currentCalc.inputs,
      result: currentCalc.result,
    };
    if (await dbInsertRow("quotes", quote)) {
      quotes.push(quote);
      renderQuotes();
      quoteDialog.close();
      if (quoteDialogMode === "print") printQuoteDocument(quote);
    }
  });

  quotesList.addEventListener("click", async (e) => {
    const loadBtn = e.target.closest('[data-action="load-quote"]');
    const printBtn = e.target.closest('[data-action="print-quote"]');
    const delBtn = e.target.closest('[data-action="delete-quote"]');
    if (loadBtn) {
      const q = quotes.find((x) => x.id === loadBtn.dataset.id);
      if (q) { setCalcInputs(q.inputs); calculate(); goToTab("calc"); }
    }
    if (printBtn) {
      const q = quotes.find((x) => x.id === printBtn.dataset.id);
      if (q) {
        if (!q.quoteNumber) {
          q.quoteNumber = nextQuoteNumber();
          await dbUpdateRow("quotes", q.id, { quoteNumber: q.quoteNumber });
        }
        printQuoteDocument(q);
      }
    }
    if (delBtn && confirm("¿Eliminar esta cotización guardada?")) {
      const id = delBtn.dataset.id;
      if (await dbDeleteRow("quotes", id)) {
        quotes = quotes.filter((x) => x.id !== id);
        renderQuotes();
      }
    }
  });

  // ---------- Jobs (historial de trabajos realizados) + Dashboard ----------
  const jobDialog = document.getElementById("jobDialog");
  const jobForm = document.getElementById("jobForm");
  const btnLogJob = document.getElementById("btn-log-job");

  const MAINTENANCE_NOTES = {
    fdm: "Revisión general sugerida: lubricar ejes y varillas, tensar correas, limpiar nozzle y raíles, verificar nivelación de la cama.",
    resin: "Revisión general sugerida: cambiar o limpiar el FEP/film de la cubeta, limpiar la pantalla LCD/MSLA, filtrar o reponer resina, verificar nivelación.",
  };

  btnLogJob.addEventListener("click", () => {
    const printer = printers.find((p) => p.id === calcPrinterSelect.value);
    const material = materials.find((m) => m.id === calcMaterialSelect.value);
    if (!printer || !material || !currentCalc) {
      alert("Elige primero una impresora y un material guardados en la calculadora (arriba, en \"Usar impresora/material guardado\").");
      return;
    }
    const unit = currentCalc.result.isResin ? "ml" : "g";
    document.getElementById("jobDialogSummary").textContent =
      `${printer.name} · ${materialLabel(material)} · ${currentCalc.inputs.filamentWeight} ${unit} · ${currentCalc.result.printHours.toFixed(1)} h`;
    document.getElementById("jName").value = currentCalc.inputs.projectName || "";
    document.getElementById("jDate").value = new Date().toISOString().slice(0, 10);
    document.getElementById("jNotes").value = "";
    jobDialog.showModal();
  });
  document.getElementById("jobCancel").addEventListener("click", () => jobDialog.close());

  jobForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const printer = printers.find((p) => p.id === calcPrinterSelect.value);
    const material = materials.find((m) => m.id === calcMaterialSelect.value);
    if (!printer || !material || !currentCalc) { jobDialog.close(); return; }

    const weightUsed = parseFloat(currentCalc.inputs.filamentWeight) || 0;
    const printHours = currentCalc.result.printHours;

    const job = {
      id: genId(),
      name: document.getElementById("jName").value.trim() || "Trabajo sin nombre",
      date: document.getElementById("jDate").value || new Date().toISOString().slice(0, 10),
      createdAt: new Date().toISOString(),
      notes: document.getElementById("jNotes").value.trim(),
      printerId: printer.id,
      printerName: printer.name,
      materialId: material.id,
      materialName: materialLabel(material),
      materialType: material.type,
      materialColorSwatch: material.colorSwatch,
      weightUsed,
      printHours,
      totalCost: currentCalc.result.totalCost,
      suggestedPrice: currentCalc.result.suggestedPrice,
      netProfit: currentCalc.result.netProfit,
    };

    if (!(await dbInsertRow("jobs", job))) return;
    jobs.push(job);

    const printerPatch = { totalHours: (printer.totalHours || 0) + printHours, hoursSinceMaintenance: (printer.hoursSinceMaintenance || 0) + printHours };
    const materialPatch = { stock: Math.max(0, (material.stock || 0) - weightUsed) };
    await Promise.all([
      dbUpdateRow("printers", printer.id, printerPatch),
      dbUpdateRow("materials", material.id, materialPatch),
    ]);
    printers = printers.map((p) => (p.id === printer.id ? { ...p, ...printerPatch } : p));
    materials = materials.map((m) => (m.id === material.id ? { ...m, ...materialPatch } : m));

    renderPrinters();
    renderMaterials();
    refreshCalcSelects();
    renderDashboard();
    jobDialog.close();
    goToTab("dashboard");
  });

  async function undoJobEffects(job) {
    const printer = printers.find((p) => p.id === job.printerId);
    const material = materials.find((m) => m.id === job.materialId);
    const tasks = [];
    if (printer) {
      const patch = { totalHours: Math.max(0, (printer.totalHours || 0) - job.printHours), hoursSinceMaintenance: Math.max(0, (printer.hoursSinceMaintenance || 0) - job.printHours) };
      tasks.push(dbUpdateRow("printers", printer.id, patch).then(() => {
        printers = printers.map((p) => (p.id === printer.id ? { ...p, ...patch } : p));
      }));
    }
    if (material) {
      const patch = { stock: (material.stock || 0) + job.weightUsed };
      tasks.push(dbUpdateRow("materials", material.id, patch).then(() => {
        materials = materials.map((m) => (m.id === material.id ? { ...m, ...patch } : m));
      }));
    }
    await Promise.all(tasks);
  }

  const jobsHistoryList = document.getElementById("jobsHistoryList");
  jobsHistoryList.addEventListener("click", async (e) => {
    const delBtn = e.target.closest('[data-action="delete-job"]');
    const soldBtn = e.target.closest('[data-action="mark-sold"]');
    const receiptBtn = e.target.closest('[data-action="print-receipt"]');
    if (soldBtn) {
      const job = jobs.find((j) => j.id === soldBtn.dataset.id);
      if (job) openSaleDialog(job);
      return;
    }
    if (receiptBtn) {
      const job = jobs.find((j) => j.id === receiptBtn.dataset.id);
      if (job && job.sale) printReceipt(job);
      return;
    }
    if (!delBtn) return;
    const job = jobs.find((j) => j.id === delBtn.dataset.id);
    if (!job) return;
    if (!confirm("¿Eliminar este trabajo del historial? Esto también devuelve el stock de material y resta las horas a la impresora.")) return;
    await undoJobEffects(job);
    if (await dbDeleteRow("jobs", job.id)) {
      jobs = jobs.filter((j) => j.id !== job.id);
    }
    renderPrinters();
    renderMaterials();
    refreshCalcSelects();
    renderDashboard();
  });

  // ---------- Ventas (registro interno, no es boleta SII) ----------
  const saleDialog = document.getElementById("saleDialog");
  const saleForm = document.getElementById("saleForm");
  let payingJobId = null;

  function openSaleDialog(job) {
    payingJobId = job.id;
    document.getElementById("sPrice").value = Math.round(job.suggestedPrice);
    document.getElementById("sDate").value = new Date().toISOString().slice(0, 10);
    document.getElementById("sBuyer").value = "";
    document.getElementById("sPaymentMethod").value = "efectivo";
    saleDialog.showModal();
  }
  document.getElementById("saleCancel").addEventListener("click", () => saleDialog.close());

  saleForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!payingJobId) return;
    const sale = {
      price: num("sPrice"),
      date: document.getElementById("sDate").value || new Date().toISOString().slice(0, 10),
      buyer: document.getElementById("sBuyer").value.trim(),
      paymentMethod: document.getElementById("sPaymentMethod").value,
      receiptNumber: jobs.filter((j) => j.sale).length + 1,
    };
    if (await dbUpdateRow("jobs", payingJobId, { sale })) {
      jobs = jobs.map((j) => (j.id === payingJobId ? { ...j, sale } : j));
      renderDashboard();
      saleDialog.close();
    }
  });

  function printReceipt(job) {
    const today = new Date().toLocaleDateString("es-CL");
    printSheet.innerHTML = `
      <h1>Comprobante interno #${job.sale.receiptNumber}</h1>
      <div class="print-meta">Taller3D · Emitido el ${today} — <strong>Este comprobante es un registro interno, no es una boleta ni un documento tributario válido ante el SII.</strong></div>
      <table>
        <tr><td>Proyecto</td><td>${escapeHtml(job.name)}</td></tr>
        <tr><td>Fecha de venta</td><td>${new Date(job.sale.date).toLocaleDateString("es-CL")}</td></tr>
        ${job.sale.buyer ? `<tr><td>Comprador</td><td>${escapeHtml(job.sale.buyer)}</td></tr>` : ""}
        <tr><td>Medio de pago</td><td>${PAYMENT_LABELS[job.sale.paymentMethod] || job.sale.paymentMethod}</td></tr>
        <tr><td>Impresora / material</td><td>${escapeHtml(job.printerName)} · ${escapeHtml(job.materialName)}</td></tr>
      </table>
      <div class="print-total"><span>Total pagado</span><span>${clpUnit(job.sale.price)}</span></div>
    `;
    printSheet.classList.add("active");
    window.print();
  }

  function renderDashboard() {
    // Alertas de stock bajo (siempre visibles, aunque todavía no haya trabajos registrados)
    const lowStockMaterials = materials.filter(isLowStock);
    document.getElementById("stockAlertsSection").hidden = lowStockMaterials.length === 0;
    document.getElementById("stockAlertsList").innerHTML = lowStockMaterials.map((m) => `
      <div class="list-row" data-id="${escapeHtml(m.id)}">
        ${m.image ? `<img class="swatch material-photo" src="${m.image}" alt="">` : `<div class="swatch" style="background:${escapeHtml(m.colorSwatch || "#cccccc")}"></div>`}
        <div class="info">
          <h3>${escapeHtml(m.material || "Material")} ${m.colorName ? "— " + escapeHtml(m.colorName) : ""}</h3>
          <div class="meta">Quedan ${m.stock ?? 0} ${m.type === "resina" ? "ml" : "g"} · tu aviso es a ${m.lowStockThreshold} ${m.type === "resina" ? "ml" : "g"}</div>
        </div>
        <span class="status-chip status-critical">Stock bajo</span>
      </div>
    `).join("");
    document.getElementById("dashboardTabDot").hidden = lowStockMaterials.length === 0;
    document.getElementById("materialsTabDot").hidden = lowStockMaterials.length === 0;

    const dashboardEmpty = document.getElementById("dashboardEmpty");
    const dashboardContent = document.getElementById("dashboardContent");
    dashboardEmpty.hidden = jobs.length > 0;
    dashboardContent.hidden = jobs.length === 0;
    if (jobs.length === 0) return;

    const totalHours = jobs.reduce((sum, j) => sum + j.printHours, 0);
    const totalRevenue = jobs.reduce((sum, j) => sum + j.suggestedPrice, 0);
    const totalProfit = jobs.reduce((sum, j) => sum + j.netProfit, 0);
    document.getElementById("statJobCount").textContent = jobs.length.toLocaleString("es-CL");
    document.getElementById("statTotalHours").textContent = formatHours(totalHours);
    document.getElementById("statTotalRevenue").textContent = clpUnit(totalRevenue);
    document.getElementById("statTotalProfit").textContent = clpUnit(totalProfit);

    // Material ranking
    const byMaterial = new Map();
    jobs.forEach((j) => {
      const key = j.materialId || j.materialName;
      const entry = byMaterial.get(key) || { name: j.materialName, swatch: j.materialColorSwatch, unit: j.materialType === "resina" ? "ml" : "g", total: 0 };
      entry.total += j.weightUsed;
      byMaterial.set(key, entry);
    });
    const ranked = [...byMaterial.values()].sort((a, b) => b.total - a.total).slice(0, 8);
    const maxTotal = ranked.length ? ranked[0].total : 1;
    const materialRanking = document.getElementById("materialRanking");
    materialRanking.innerHTML = ranked.map((entry) => `
      <div class="rank-row">
        <div class="rank-label">
          <span class="rank-swatch" style="background:${escapeHtml(entry.swatch || "#cccccc")}"></span>
          <span>${escapeHtml(entry.name)}</span>
        </div>
        <div class="rank-track"><div class="rank-fill" style="width:${maxTotal > 0 ? (entry.total / maxTotal) * 100 : 0}%"></div></div>
        <div class="rank-value">${Math.round(entry.total).toLocaleString("es-CL")} ${entry.unit}</div>
      </div>
    `).join("");

    // Printer usage + maintenance
    const printerUsageList = document.getElementById("printerUsageList");
    printerUsageList.innerHTML = printers.map((p) => {
      const lifespan = Math.max(p.lifespanHours || 1, 1);
      const interval = Math.max(p.maintenanceIntervalHours || 1, 1);
      const totalH = p.totalHours || 0;
      const sinceMaint = p.hoursSinceMaintenance || 0;
      const lifeRatio = Math.min(totalH / lifespan, 1);
      const maintRatio = Math.min(sinceMaint / interval, 1);
      const lifeStatus = statusForRatio(totalH / lifespan);
      const maintStatus = statusForRatio(sinceMaint / interval);
      return `
        <div class="usage-card" data-id="${escapeHtml(p.id)}">
          <div class="usage-card-head">
            <h4>${escapeHtml(p.name || "Sin nombre")} <span class="badge ${p.type === "resin" ? "badge-resin" : "badge-fdm"}">${p.type === "resin" ? "Resina" : "FDM"}</span></h4>
            <span class="status-chip status-${maintStatus}">Mantención: ${MAINTENANCE_LABELS[maintStatus]}</span>
          </div>
          <div class="usage-meter">
            <div class="usage-meter-label"><span>Horas usadas vs. vida útil</span><strong>${formatHours(totalH)} / ${formatHours(lifespan)}</strong></div>
            <div class="usage-meter-track"><div class="usage-meter-fill status-${lifeStatus}" style="width:${lifeRatio * 100}%"></div></div>
          </div>
          <div class="usage-meter">
            <div class="usage-meter-label"><span>Desde la última mantención</span><strong>${formatHours(sinceMaint)} / ${formatHours(interval)}</strong></div>
            <div class="usage-meter-track"><div class="usage-meter-fill status-${maintStatus}" style="width:${maintRatio * 100}%"></div></div>
          </div>
          <p class="maintenance-note">${MAINTENANCE_NOTES[p.type] || MAINTENANCE_NOTES.fdm}</p>
          <div class="card-actions">
            <button class="btn btn-icon" data-action="maintain-printer" data-id="${escapeHtml(p.id)}">Registrar mantención</button>
          </div>
        </div>
      `;
    }).join("") || '<p class="inline-note">Agrega impresoras en la pestaña "Impresoras" para ver su uso aquí.</p>';

    // Ventas reales (solo trabajos marcados como vendidos)
    const soldJobs = jobs.filter((j) => j.sale);
    const realRevenue = soldJobs.reduce((sum, j) => sum + j.sale.price, 0);
    const realCost = soldJobs.reduce((sum, j) => sum + j.totalCost, 0);
    document.getElementById("statSalesCount").textContent = soldJobs.length.toLocaleString("es-CL");
    document.getElementById("statRealRevenue").textContent = clpUnit(realRevenue);
    document.getElementById("statRealCost").textContent = clpUnit(realCost);
    document.getElementById("statRealProfit").textContent = clpUnit(realRevenue - realCost);

    // Jobs history
    jobsHistoryList.innerHTML = jobs.slice().reverse().map((j) => `
      <div class="list-row" data-id="${escapeHtml(j.id)}">
        <div class="info">
          <h3>${escapeHtml(j.name)} ${j.sale ? '<span class="status-chip status-good">Vendido</span>' : ""}</h3>
          <div class="meta">${new Date(j.date).toLocaleDateString("es-CL")} · ${escapeHtml(j.printerName)} · ${escapeHtml(j.materialName)} · ${formatHours(j.printHours)}</div>
          ${j.sale ? `<div class="meta">Vendido en ${clpUnit(j.sale.price)} el ${new Date(j.sale.date).toLocaleDateString("es-CL")}${j.sale.buyer ? " a " + escapeHtml(j.sale.buyer) : ""} (${PAYMENT_LABELS[j.sale.paymentMethod] || j.sale.paymentMethod})</div>` : ""}
        </div>
        <div class="quote-summary">
          Costo: <strong>${clpUnit(j.totalCost)}</strong><br>
          ${j.sale ? `Vendido: <strong>${clpUnit(j.sale.price)}</strong>` : `Venta estimada: <strong>${clpUnit(j.suggestedPrice)}</strong>`}
        </div>
        <div class="row-actions">
          ${j.sale
            ? `<button class="btn btn-icon" data-action="print-receipt" data-id="${escapeHtml(j.id)}">Comprobante</button>`
            : `<button class="btn btn-icon" data-action="mark-sold" data-id="${escapeHtml(j.id)}">Marcar como vendido</button>`}
          <button class="btn btn-icon btn-danger-ghost" data-action="delete-job" data-id="${escapeHtml(j.id)}">Eliminar</button>
        </div>
      </div>
    `).join("");
  }

  document.getElementById("printerUsageList").addEventListener("click", async (e) => {
    const maintainBtn = e.target.closest('[data-action="maintain-printer"]');
    if (!maintainBtn) return;
    if (!confirm("¿Registrar que acabas de hacer mantención a esta impresora? Esto pone en cero las horas acumuladas desde la última mantención.")) return;
    const id = maintainBtn.dataset.id;
    const patch = { hoursSinceMaintenance: 0, lastMaintenanceAt: new Date().toISOString() };
    if (await dbUpdateRow("printers", id, patch)) {
      printers = printers.map((p) => (p.id === id ? { ...p, ...patch } : p));
      renderPrinters();
      renderDashboard();
    }
  });

  // ---------- Print a client-facing quote ----------
  const printSheet = document.getElementById("printSheet");

  function printQuoteDocument(quote) {
    const { inputs, result } = quote;
    const issuedDate = new Date(quote.createdAt);
    const today = issuedDate.toLocaleDateString("es-CL");
    const validityDays = shopSettings.validityDays || 15;
    const validUntil = new Date(issuedDate.getTime() + validityDays * 24 * 60 * 60 * 1000).toLocaleDateString("es-CL");
    const unitLabel = result.isResin ? "ml" : "g";
    const detail = `${result.isResin ? "Resina" : "Filamento"} · ${inputs.filamentWeight} ${unitLabel} · ${result.printHours.toFixed(1)} h de impresión`;
    const footerParts = [shopSettings.phone, shopSettings.contact].filter(Boolean);

    printSheet.innerHTML = `
      <div class="print-quote-number">Cotización N° ${quote.quoteNumber || "—"}</div>
      <h1>${escapeHtml(shopSettings.name || "Cotización")}</h1>
      <div class="print-meta">
        Emitida el ${today} · Válida hasta ${validUntil}
        ${quote.clientName ? `<br>Cliente: ${escapeHtml(quote.clientName)}` : ""}
      </div>
      <table>
        <tr>
          <td>${escapeHtml(quote.name)}<span class="print-detail">${escapeHtml(detail)}</span></td>
          <td>${clpUnit(result.suggestedPrice)}</td>
        </tr>
      </table>
      <div class="print-total"><span>Total</span><span>${clpUnit(result.suggestedPrice)}</span></div>
      ${footerParts.length ? `<div class="print-footer">${footerParts.map(escapeHtml).join(" · ")}</div>` : ""}
    `;
    printSheet.classList.add("active");
    window.print();
  }

  window.addEventListener("afterprint", () => {
    printSheet.classList.remove("active");
  });

  // ---------- Shop settings (para el encabezado de las cotizaciones) ----------
  const shopDialog = document.getElementById("shopDialog");
  const shopForm = document.getElementById("shopForm");

  document.getElementById("btn-shop-settings").addEventListener("click", () => {
    document.getElementById("shopName").value = shopSettings.name || "";
    document.getElementById("shopPhone").value = shopSettings.phone || "";
    document.getElementById("shopContact").value = shopSettings.contact || "";
    document.getElementById("shopValidityDays").value = shopSettings.validityDays || 15;
    shopDialog.showModal();
  });
  document.getElementById("shopCancel").addEventListener("click", () => shopDialog.close());

  shopForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const data = {
      name: document.getElementById("shopName").value.trim(),
      phone: document.getElementById("shopPhone").value.trim(),
      contact: document.getElementById("shopContact").value.trim(),
      validityDays: num("shopValidityDays") || 15,
    };
    if (await dbUpdateRow("shop_settings", 1, data)) {
      shopSettings = data;
      shopDialog.close();
    }
  });

  // ---------- Data backup (export / import / clear) ----------
  const dataDialog = document.getElementById("dataDialog");
  document.getElementById("btn-data-menu").addEventListener("click", () => dataDialog.showModal());
  document.getElementById("dataDialogClose").addEventListener("click", () => dataDialog.close());

  document.getElementById("btn-export-data").addEventListener("click", () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      app: "Taller3D",
      version: 2,
      printers, materials, tools: toolsItems, quotes, jobs,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `taller3d-respaldo-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  });

  const importFileInput = document.getElementById("importFileInput");
  document.getElementById("btn-import-data").addEventListener("click", () => importFileInput.click());

  importFileInput.addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const payload = JSON.parse(reader.result);
        if (!confirm("Esto reemplazará TODOS tus datos en la base de datos (impresoras, materiales, herramientas, cotizaciones y trabajos) por los del archivo. Esto afecta a todos los que usan esta app, en cualquier dispositivo. ¿Continuar?")) return;
        const newPrinters = Array.isArray(payload.printers) ? payload.printers : [];
        const newMaterials = Array.isArray(payload.materials) ? payload.materials : [];
        const newTools = Array.isArray(payload.tools) ? payload.tools : [];
        const newQuotes = Array.isArray(payload.quotes) ? payload.quotes : [];
        const newJobs = Array.isArray(payload.jobs) ? payload.jobs : [];
        await Promise.all([
          dbDeleteAll("printers"), dbDeleteAll("materials"), dbDeleteAll("tools"),
          dbDeleteAll("quotes"), dbDeleteAll("jobs"),
        ]);
        await Promise.all([
          dbBulkInsert("printers", newPrinters), dbBulkInsert("materials", newMaterials),
          dbBulkInsert("tools", newTools), dbBulkInsert("quotes", newQuotes), dbBulkInsert("jobs", newJobs),
        ]);
        printers = newPrinters; materials = newMaterials; toolsItems = newTools; quotes = newQuotes; jobs = newJobs;
        renderPrinters();
        renderMaterials();
        renderTools();
        renderQuotes();
        renderDashboard();
        refreshCalcSelects();
        dataDialog.close();
        alert("Datos importados correctamente.");
      } catch (err) {
        console.error(err);
        alert("El archivo no parece un respaldo válido de Taller3D.");
      }
    };
    reader.readAsText(file);
    importFileInput.value = "";
  });

  const importMergeFileInput = document.getElementById("importMergeFileInput");
  document.getElementById("btn-import-merge-data").addEventListener("click", () => importMergeFileInput.click());

  importMergeFileInput.addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const payload = JSON.parse(reader.result);
        const incomingPrinters = (Array.isArray(payload.printers) ? payload.printers : []).map((p) => ({ ...p, id: genId() }));
        const incomingMaterials = (Array.isArray(payload.materials) ? payload.materials : []).map((m) => ({ ...m, id: genId() }));
        const incomingTools = (Array.isArray(payload.tools) ? payload.tools : []).map((t) => ({ ...t, id: genId() }));
        const total = incomingPrinters.length + incomingMaterials.length + incomingTools.length;
        if (total === 0) {
          alert("El archivo no tiene impresoras, materiales ni herramientas para agregar.");
          return;
        }
        if (!confirm(`Esto agregará ${incomingPrinters.length} impresora(s), ${incomingMaterials.length} material(es) y ${incomingTools.length} herramienta(s) a la base de datos. No se borra nada existente. ¿Continuar?`)) return;
        const ok = await Promise.all([
          dbBulkInsert("printers", incomingPrinters),
          dbBulkInsert("materials", incomingMaterials),
          dbBulkInsert("tools", incomingTools),
        ]);
        if (ok.every(Boolean)) {
          printers = printers.concat(incomingPrinters);
          materials = materials.concat(incomingMaterials);
          toolsItems = toolsItems.concat(incomingTools);
          renderPrinters();
          renderMaterials();
          renderTools();
          renderDashboard();
          refreshCalcSelects();
          dataDialog.close();
          alert("Datos agregados correctamente.");
        }
      } catch (err) {
        console.error(err);
        alert("El archivo no parece un respaldo válido de Taller3D.");
      }
    };
    reader.readAsText(file);
    importMergeFileInput.value = "";
  });

  document.getElementById("btn-clear-data").addEventListener("click", async () => {
    if (!confirm("Esto borra impresoras, materiales, herramientas, cotizaciones y el historial de trabajos de la base de datos, para TODOS los dispositivos, sin poder deshacerlo. ¿Continuar?")) return;
    await Promise.all([
      dbDeleteAll("printers"), dbDeleteAll("materials"), dbDeleteAll("tools"),
      dbDeleteAll("quotes"), dbDeleteAll("jobs"),
    ]);
    printers = []; materials = []; toolsItems = []; quotes = []; jobs = [];
    renderPrinters();
    renderMaterials();
    renderTools();
    renderQuotes();
    renderDashboard();
    refreshCalcSelects();
    dataDialog.close();
  });

  // ---------- Init: load everything from Supabase, then render ----------
  async function loadAllData() {
    const [p, m, t, q, j, shopRes] = await Promise.all([
      dbFetchAll("printers"),
      dbFetchAll("materials"),
      dbFetchAll("tools"),
      dbFetchAll("quotes"),
      dbFetchAll("jobs"),
      sb.from("shop_settings").select("*").eq("id", 1).single(),
    ]);
    printers = p; materials = m; toolsItems = t; quotes = q; jobs = j;
    shopSettings = shopRes.data ? objFromDb(shopRes.data) : {};

    applyMaterialType();
    calculate();
    renderPrinters();
    renderMaterials();
    renderTools();
    renderQuotes();
    refreshCalcSelects();
    renderDashboard();

    await offerLegacyRecovery();
  }

  // ---------- Recuperar cotizaciones/trabajos guardados en este navegador antes de pasar a la nube ----------
  const LEGACY_KEYS = { quotes: "taller3d_quotes", jobs: "taller3d_jobs" };
  const LEGACY_MIGRATED_KEY = "taller3d_legacy_migrated_v1";

  async function offerLegacyRecovery() {
    try {
      if (localStorage.getItem(LEGACY_MIGRATED_KEY) === "1") return;
    } catch (e) { return; }

    let legacyQuotes = [];
    let legacyJobs = [];
    try { legacyQuotes = JSON.parse(localStorage.getItem(LEGACY_KEYS.quotes) || "[]"); } catch (e) { /* ignore */ }
    try { legacyJobs = JSON.parse(localStorage.getItem(LEGACY_KEYS.jobs) || "[]"); } catch (e) { /* ignore */ }
    if (!Array.isArray(legacyQuotes)) legacyQuotes = [];
    if (!Array.isArray(legacyJobs)) legacyJobs = [];

    const existingQuoteIds = new Set(quotes.map((q) => q.id));
    const existingJobIds = new Set(jobs.map((j) => j.id));
    const newQuotes = legacyQuotes.filter((q) => q && q.id && !existingQuoteIds.has(q.id));
    const newJobs = legacyJobs.filter((j) => j && j.id && !existingJobIds.has(j.id));

    if (newQuotes.length === 0 && newJobs.length === 0) {
      try { localStorage.setItem(LEGACY_MIGRATED_KEY, "1"); } catch (e) { /* ignore */ }
      return;
    }

    const msg = `Encontramos ${newQuotes.length} cotización(es) y ${newJobs.length} trabajo(s) guardados en este navegador de antes de pasar a la nube.\n\n¿Quieres recuperarlos y agregarlos a tu cuenta en la nube? (No vuelve a descontar stock ni horas, solo recupera el historial.)`;
    if (!confirm(msg)) return;

    const [okQuotes, okJobs] = await Promise.all([
      dbBulkInsert("quotes", newQuotes),
      dbBulkInsert("jobs", newJobs),
    ]);
    if (okQuotes) quotes = quotes.concat(newQuotes);
    if (okJobs) jobs = jobs.concat(newJobs);
    if (okQuotes && okJobs) {
      try { localStorage.setItem(LEGACY_MIGRATED_KEY, "1"); } catch (e) { /* ignore */ }
    }
    renderQuotes();
    renderDashboard();
    alert(`Se recuperaron ${newQuotes.length} cotización(es) y ${newJobs.length} trabajo(s) guardados en este navegador.`);
  }

  loadAllData();
  } // end initApp
})();

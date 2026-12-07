import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";
import {
  getFirestore,
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  query,
  where,
  onSnapshot,
  runTransaction
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyCbjE_zj_1HQK-BAKayb4BmAk2muHbgluA",
  authDomain: "latia-7d0b9.firebaseapp.com",
  projectId: "latia-7d0b9",
  storageBucket: "latia-7d0b9.firebasestorage.app",
  messagingSenderId: "672503619912",
  appId: "1:672503619912:web:e38d6891b539dc72a3137d",
  measurementId: "G-28SHYE7ED8"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const ordersCol = collection(db, "orders");

// Credenciales y cierre diario de sesión a las 11:00 PM (23:00)
const ADMIN_USER = "tia";
const ADMIN_PASS = "0658";
const ADMIN_AUTH_KEY = "menu_la_tia_admin_session_v2";
const ADMIN_CLOSE_HOUR = 23; // 11:00 PM

function getDailyCloseTimestampMs(dateObj = new Date()) {
  return new Date(
    dateObj.getFullYear(),
    dateObj.getMonth(),
    dateObj.getDate(),
    ADMIN_CLOSE_HOUR,
    0,
    0,
    0
  ).getTime();
}

function hasValidAdminSession() {
  try {
    const raw = localStorage.getItem(ADMIN_AUTH_KEY);
    if (!raw) return false;
    const data = JSON.parse(raw);
    const now = new Date();
    const todayKey = todayKeyLocal(now);

    if (!data || data.dateKey !== todayKey || typeof data.expiresAtMs !== "number") {
      localStorage.removeItem(ADMIN_AUTH_KEY);
      return false;
    }

    if (now.getTime() >= data.expiresAtMs) {
      localStorage.removeItem(ADMIN_AUTH_KEY);
      return false;
    }

    return true;
  } catch (err) {
    localStorage.removeItem(ADMIN_AUTH_KEY);
    return false;
  }
}

function saveAdminSession() {
  const now = new Date();
  const payload = {
    loggedIn: true,
    dateKey: todayKeyLocal(now),
    expiresAtMs: getDailyCloseTimestampMs(now)
  };
  localStorage.setItem(ADMIN_AUTH_KEY, JSON.stringify(payload));
}

// Áreas:
//   P = Pupusas
//   M = Comida Mexicana
//   T = Típicos
//   D = Despacho (Bebidas)
const MENU_ITEMS = [
  // PUPUSAS (ID: P)
  { id: "p-revuelta", name: "Pupusa Revuelta", area: "P", price: 0.75, badge: "Más Pedida" },
  { id: "p-frijol-queso", name: "Frijol con Queso", area: "P", price: 0.75 },
  { id: "p-queso-loroco", name: "Queso con Loroco", area: "P", price: 1.00, badge: "Típica" },
  { id: "p-chicharron-queso", name: "Chicharrón con Queso", area: "P", price: 1.00 },
  { id: "p-queso", name: "Queso", area: "P", price: 1.00 },
  { id: "p-ayote-queso", name: "Ayote con queso", area: "P", price: 1.00 },
  { id: "p-zanahoria-queso", name: "Zanahoria con queso", area: "P", price: 1.00 },
  { id: "p-mora-queso", name: "Mora con queso", area: "P", price: 1.00 },
  { id: "p-pollo-queso", name: "Pollo con queso", area: "P", price: 1.00 },
  { id: "p-camaron-queso", name: "Camarón con queso", area: "P", price: 1.00, badge: "Especial" },
  { id: "p-chorizo-queso", name: "Chorizo con queso", area: "P", price: 1.00 },
  { id: "p-pescado-queso", name: "Pescado con queso", area: "P", price: 1.00 },
  { id: "p-ajo-queso", name: "Ajo con queso", area: "P", price: 1.00 },
  { id: "p-jamon-queso", name: "Jamón con queso", area: "P", price: 1.00 },
  { id: "p-jalapeno-queso", name: "Jalapeño con queso", area: "P", price: 1.00 },
  { id: "p-chipilin-queso", name: "Chipilín con queso", area: "P", price: 1.00 },

  // TÍPICOS (ID: T)
  { id: "t-platano-miel", name: "Plátano en Miel", area: "T", price: 0.75 },
  { id: "t-nuegados", name: "Orden de Nuégados", area: "T", price: 2.00 },
  { id: "t-yuca", name: "Yuca Frita o Sancochada", area: "T", price: 2.00 },
  { id: "t-atol-maiz", name: "Atol de Maíz Tostado", area: "T", price: 0.50 },
  { id: "t-chilate", name: "Chilate", area: "T", price: 0.50 },
  { id: "t-empanadas", name: "Empanadas (2X)", area: "T", price: 1.00, badge: "2x1" },

  // COMIDA MEXICANA (ID: M)
  { id: "m-tacos-res", name: "Tacos de Res", area: "M", price: 5.00, badge: "Orden de 4" },
  { id: "m-tacos-pollo", name: "Tacos de Pollo", area: "M", price: 5.00, badge: "Orden de 4" },
  { id: "m-tacos-cerdo", name: "Tacos de Cerdo", area: "M", price: 5.00, badge: "Orden de 4" },

  { id: "m-gringa-res", name: "La Gringa de Res", area: "M", price: 5.00 },
  { id: "m-gringa-pollo", name: "La Gringa de Pollo", area: "M", price: 5.00 },
  { id: "m-gringa-cerdo", name: "La Gringa de Cerdo", area: "M", price: 5.00 },
  { id: "m-gringa-mixta", name: "La Gringa Mixta", area: "M", price: 5.00 },

  { id: "m-burrito-res", name: "Burrito Especial de Res", area: "M", price: 5.50, badge: "Especial" },
  { id: "m-burrito-pollo", name: "Burrito Especial de Pollo", area: "M", price: 5.50, badge: "Especial" },
  { id: "m-burrito-cerdo", name: "Burrito Especial de Cerdo", area: "M", price: 5.50, badge: "Especial" },
  { id: "m-burrito-mixta", name: "Burrito Especial Mixto", area: "M", price: 5.50, badge: "Especial" },

  { id: "m-torta-res", name: "Torta Mexicana de Res", area: "M", price: 5.50 },
  { id: "m-torta-pollo", name: "Torta Mexicana de Pollo", area: "M", price: 5.50 },
  { id: "m-torta-cerdo", name: "Torta Mexicana de Cerdo", area: "M", price: 5.50 },
  { id: "m-torta-mixta", name: "Torta Mexicana Mixta", area: "M", price: 5.50 },

  // BEBIDAS -> DESPACHO (ID: D)
  { id: "b-chocolate", name: "Chocolate Artesanal", area: "D", price: 1.00, badge: "Calientito" },
  { id: "b-agua", name: "Agua Embotellada", area: "D", price: 1.00 },
  { id: "b-sodas", name: "Sodas / Gaseosas", area: "D", price: 1.00 },
  { id: "b-jugos", name: "Jugos Del Valle", area: "D", price: 1.00 }
];

const AREA_META = {
  P: { code: "P", name: "Pupusas", label: "Área P · Pupusas" },
  M: { code: "M", name: "Comida Mexicana", label: "Área M · Comida Mexicana" },
  T: { code: "T", name: "Típicos", label: "Área T · Típicos" },
  D: { code: "D", name: "Bebidas", label: "Despacho · Bebidas" }
};

function money(num) {
  return `$${Number(num || 0).toFixed(2)}`;
}

function todayKeyLocal(dateObj = new Date()) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, "0");
  const d = String(dateObj.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatTime12h(dateObj) {
  return dateObj.toLocaleTimeString("es-SV", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true
  });
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function showToast(msg) {
  const el = document.createElement("div");
  el.className = "toast";
  el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 3000);
}

async function createOrderInFirestore({ items, paymentMethod, customerNote }) {
  const now = new Date();
  const dateKey = todayKeyLocal(now);
  const counterRef = doc(db, "dailyCounters", dateKey);

  const nextOrderNumber = await runTransaction(db, async (transaction) => {
    const counterSnap = await transaction.get(counterRef);
    const currentCount = counterSnap.exists()
      ? (Number(counterSnap.data().lastOrderNumber) || 0)
      : 0;
    const nextNum = currentCount + 1;

    transaction.set(
      counterRef,
      {
        dateKey,
        lastOrderNumber: nextNum,
        updatedAtMs: now.getTime()
      },
      { merge: true }
    );

    return nextNum;
  });

  const cleanItems = items.map((it) => {
    const qty = Math.max(1, parseInt(it.qty, 10) || 1);
    const price = Math.max(0, Number(it.price) || 0);
    return {
      id: it.id,
      name: it.name,
      area: it.area,
      price,
      qty,
      subtotal: Number((qty * price).toFixed(2))
    };
  });

  const total = Number(cleanItems.reduce((acc, item) => acc + item.subtotal, 0).toFixed(2));
  const areasPresent = Array.from(new Set(cleanItems.map((i) => i.area)));
  const areaStatus = {};
  areasPresent.forEach((a) => {
    areaStatus[a] = "pendiente";
  });

  const orderData = {
    orderNumber: nextOrderNumber,
    dateKey,
    createdAtMs: now.getTime(),
    dateFormatted: now.toLocaleDateString("es-SV", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    }),
    timeFormatted: formatTime12h(now),
    paymentMethod: paymentMethod || "Efectivo",
    customerNote: (customerNote || "").trim(),
    items: cleanItems,
    total,
    areasPresent,
    areaStatus,
    dispatchStatus: "pendiente"
  };

  const docRef = await addDoc(ordersCol, orderData);
  return { id: docRef.id, ...orderData };
}

function listenOrdersByDate(dateKey, callback) {
  const q = query(ordersCol, where("dateKey", "==", dateKey));
  return onSnapshot(
    q,
    (snapshot) => {
      const list = [];
      snapshot.forEach((docSnap) => {
        list.push({ id: docSnap.id, ...docSnap.data() });
      });
      callback(list);
    },
    (err) => {
      console.error("Error en Firestore:", err);
      showToast("Revisa tu conexión o reglas de Firestore.");
    }
  );
}

/* ---------------- VISTA CAJA ---------------- */
function initCajaPage() {
  const cart = new Map();
  let activeFilter = "all";

  function renderProducts() {
    const grid = document.getElementById("products-grid");
    if (!grid) return;
    const list = activeFilter === "all"
      ? MENU_ITEMS
      : MENU_ITEMS.filter((i) => i.area === activeFilter);

    grid.innerHTML = list.map((item) => {
      const entry = cart.get(item.id);
      const qty = entry ? entry.qty : 0;
      const areaLabel = item.area === "D" ? "D · Bebida" : `${item.area} · ${AREA_META[item.area].name}`;
      return `
        <div class="product-card">
          <div>
            <div class="product-top">
              <span class="pill pill-${item.area.toLowerCase()}">${areaLabel}</span>
              <span class="product-price">${money(item.price)}</span>
            </div>
            <div class="product-name">${escapeHtml(item.name)}</div>
            ${item.badge ? `<div class="product-sub">${escapeHtml(item.badge)}</div>` : ""}
          </div>
          <div class="qty-controls">
            <button class="btn btn-secondary btn-sm qty-minus" data-id="${item.id}" type="button">-</button>
            <span class="qty-box">${qty}</span>
            <button class="btn btn-primary btn-sm qty-plus" data-id="${item.id}" type="button">+</button>
          </div>
        </div>
      `;
    }).join("");
  }

  function changeQty(itemId, delta) {
    const item = MENU_ITEMS.find((m) => m.id === itemId);
    if (!item) return;
    const current = cart.get(itemId);
    const nextQty = (current ? current.qty : 0) + delta;
    if (nextQty <= 0) {
      cart.delete(itemId);
    } else {
      cart.set(itemId, { item, qty: nextQty });
    }
    renderProducts();
    renderCart();
  }

  function renderCart() {
    const box = document.getElementById("ticket-items");
    const totalEl = document.getElementById("ticket-total");
    if (!box || !totalEl) return;

    const entries = Array.from(cart.values());
    if (entries.length === 0) {
      box.innerHTML = `<div class="empty-state">Selecciona un platillo o bebida para sumar.</div>`;
      totalEl.textContent = money(0);
      return;
    }

    let total = 0;
    box.innerHTML = entries.map(({ item, qty }) => {
      const sub = item.price * qty;
      total += sub;
      return `
        <div class="ticket-row">
          <div>
            <strong>${qty}x</strong> ${escapeHtml(item.name)}
            <div><span class="pill pill-${item.area.toLowerCase()}">Área ${item.area}</span></div>
          </div>
          <strong>${money(sub)}</strong>
        </div>
      `;
    }).join("");

    totalEl.textContent = money(total);
  }

  document.getElementById("products-grid")?.addEventListener("click", (e) => {
    const plus = e.target.closest(".qty-plus");
    const minus = e.target.closest(".qty-minus");
    if (plus) changeQty(plus.dataset.id, 1);
    if (minus) changeQty(minus.dataset.id, -1);
  });

  document.getElementById("filter-bar")?.addEventListener("click", (e) => {
    const btn = e.target.closest(".filter-chip");
    if (!btn) return;
    document.querySelectorAll(".filter-chip").forEach((c) => c.classList.remove("active"));
    btn.classList.add("active");
    activeFilter = btn.dataset.filter;
    renderProducts();
  });

  document.getElementById("clear-btn")?.addEventListener("click", () => {
    cart.clear();
    const noteInput = document.getElementById("customer-note");
    if (noteInput) noteInput.value = "";
    renderProducts();
    renderCart();
  });

  document.getElementById("send-order-btn")?.addEventListener("click", async () => {
    const entries = Array.from(cart.values());
    if (entries.length === 0) {
      return showToast("Agrega al menos un producto antes de enviar.");
    }

    const btn = document.getElementById("send-order-btn");
    if (btn) btn.disabled = true;

    try {
      const order = await createOrderInFirestore({
        paymentMethod: document.getElementById("payment-method")?.value || "Efectivo",
        customerNote: document.getElementById("customer-note")?.value || "",
        items: entries.map(({ item, qty }) => ({
          id: item.id,
          name: item.name,
          area: item.area,
          price: item.price,
          qty
        }))
      });

      cart.clear();
      const noteInput = document.getElementById("customer-note");
      if (noteInput) noteInput.value = "";
      renderProducts();
      renderCart();
      showToast(`Orden #${order.orderNumber} (${money(order.total)}) enviada a áreas.`);
    } catch (err) {
      console.error(err);
      showToast("Error al guardar en Firebase.");
    } finally {
      if (btn) btn.disabled = false;
    }
  });

  renderProducts();
  renderCart();
}

/* ---------------- VISTA ÁREA (P, M, T) ---------------- */
function initAreaPage() {
  const params = new URLSearchParams(window.location.search);
  const areaCode = ["P", "M", "T"].includes((params.get("area") || "").toUpperCase())
    ? params.get("area").toUpperCase()
    : "P";

  const meta = AREA_META[areaCode];
  document.title = `La Tía · ${meta.label}`;
  const titleEl = document.getElementById("area-title");
  const subEl = document.getElementById("area-subtitle");
  if (titleEl) titleEl.textContent = meta.label;
  if (subEl) subEl.textContent = `Prefijo de orden: ${areaCode}-# · Tiempo real con Firebase`;

  document.querySelectorAll(`.nav-link[data-nav="${areaCode}"]`).forEach((el) => {
    el.classList.add("active");
  });

  // Por defecto muestra pendientes para que al marcar "Listo" salga de la vista activa
  let statusFilter = "pendiente";
  document.querySelectorAll(".filter-status").forEach((b) => {
    b.classList.toggle("active", b.dataset.status === statusFilter);
  });

  let orders = [];

  function renderCards() {
    const container = document.getElementById("area-cards");
    if (!container) return;

    const relevant = orders
      .filter((o) => Array.isArray(o.items) && o.items.some((it) => it.area === areaCode))
      .map((o) => ({
        order: o,
        areaItems: o.items.filter((it) => it.area === areaCode),
        status: (o.areaStatus && o.areaStatus[areaCode]) || "pendiente"
      }));

    const pendingNum = relevant.filter((r) => r.status !== "listo").length;
    const pendingEl = document.getElementById("pending-count");
    if (pendingEl) pendingEl.textContent = `${pendingNum} pendientes en ${areaCode}`;

    const filtered = relevant
      .filter((r) => {
        if (statusFilter === "pendiente") return r.status !== "listo";
        if (statusFilter === "listo") return r.status === "listo";
        return true;
      })
      .sort((a, b) => a.order.orderNumber - b.order.orderNumber);

    if (filtered.length === 0) {
      const emptyMsg = statusFilter === "pendiente"
        ? `No hay pedidos pendientes en el área ${areaCode}.`
        : `No hay pedidos para el área ${areaCode} en este filtro.`;
      container.innerHTML = `<div class="empty-state">${emptyMsg}</div>`;
      return;
    }

    container.innerHTML = filtered.map(({ order, areaItems, status }) => {
      const isDone = status === "listo";
      return `
        <article class="order-card ${isDone ? "done" : ""}">
          <div>
            <div class="order-card-header">
              <div>
                <div class="order-num">${areaCode}-${order.orderNumber} <span class="order-subnum">(Orden #${order.orderNumber})</span></div>
                <div class="order-time">${escapeHtml(order.dateFormatted)} · ${escapeHtml(order.timeFormatted)}</div>
              </div>
              <span class="pill pill-${status}">${status}</span>
            </div>
            <ul class="item-list">
              ${areaItems.map((it) => `<li><span><strong>${it.qty}x</strong> ${escapeHtml(it.name)}</span></li>`).join("")}
            </ul>
            ${order.customerNote ? `<p class="order-note"><strong>Nota:</strong> ${escapeHtml(order.customerNote)}</p>` : ""}
          </div>
          <div class="order-card-footer">
            ${
              isDone
                ? `<button class="btn btn-secondary btn-sm area-toggle" data-id="${order.id}" data-status="pendiente" type="button">Marcar Pendiente</button>`
                : `<button class="btn btn-ok btn-sm area-toggle" data-id="${order.id}" data-status="listo" type="button">Marcar Listo (${areaCode})</button>`
            }
          </div>
        </article>
      `;
    }).join("");
  }

  document.getElementById("area-cards")?.addEventListener("click", async (e) => {
    const btn = e.target.closest(".area-toggle");
    if (!btn) return;
    const nextStatus = btn.dataset.status;
    await updateDoc(doc(db, "orders", btn.dataset.id), {
      [`areaStatus.${areaCode}`]: nextStatus
    });
    if (nextStatus === "listo") {
      showToast(`Pedido marcado como listo en ${areaCode}. Ya visible en Despacho.`);
    }
  });

  document.querySelectorAll(".filter-status").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".filter-status").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      statusFilter = btn.dataset.status;
      renderCards();
    });
  });

  listenOrdersByDate(todayKeyLocal(), (list) => {
    orders = list;
    renderCards();
  });
}

/* ---------------- VISTA DESPACHO ---------------- */
function initDespachoPage() {
  let orders = [];

  function renderDispatch() {
    const container = document.getElementById("dispatch-cards");
    if (!container) return;

    const sorted = [...orders].sort((a, b) => a.orderNumber - b.orderNumber);
    if (sorted.length === 0) {
      container.innerHTML = `<div class="empty-state">No hay órdenes registradas hoy.</div>`;
      return;
    }

    container.innerHTML = sorted.map((order) => {
      const isDispatched = order.dispatchStatus === "despachado";
      const areas = order.areasPresent || [];
      const readyCount = areas.filter((a) => (order.areaStatus && order.areaStatus[a]) === "listo").length;
      const allAreasReady = areas.length > 0 && readyCount === areas.length;

      const areaPills = areas.map((a) => {
        const st = (order.areaStatus && order.areaStatus[a]) || "pendiente";
        return `<span class="pill pill-${a.toLowerCase()}">${a}-${order.orderNumber}: ${st}</span>`;
      }).join(" ");

      const readyBanner = !isDispatched && allAreasReady
        ? `<div class="order-note" style="background:var(--ronron-soft);color:var(--ronron-dark);margin-top:10px;"><strong>¡Todas las áreas listas!</strong> Lista para entregar.</div>`
        : !isDispatched && readyCount > 0
          ? `<div class="order-note" style="margin-top:10px;"><strong>Avance:</strong> ${readyCount} de ${areas.length} áreas listas.</div>`
          : "";

      return `
        <article class="order-card ${isDispatched ? "done" : ""}">
          <div>
            <div class="order-card-header">
              <div>
                <div class="order-num">Orden #${order.orderNumber}</div>
                <div class="order-time">${escapeHtml(order.dateFormatted)} · ${escapeHtml(order.timeFormatted)}</div>
              </div>
              <span class="pill pill-${isDispatched ? "despachado" : allAreasReady ? "listo" : "pendiente"}">
                ${isDispatched ? "despachado" : allAreasReady ? "lista para entregar" : "en proceso"}
              </span>
            </div>

            <div class="filter-group" style="margin-top:8px;">
              ${areaPills}
            </div>
            ${readyBanner}

            <ul class="item-list">
              ${(order.items || []).map((it) => {
                const badgeTxt = it.area === "D" ? `Bebida · #${order.orderNumber}` : `${it.area}-${order.orderNumber}`;
                return `
                  <li>
                    <span><strong>${it.qty}x</strong> ${escapeHtml(it.name)}</span>
                    <span class="pill pill-${it.area.toLowerCase()}">${badgeTxt}</span>
                  </li>
                `;
              }).join("")}
            </ul>
            ${order.customerNote ? `<p class="order-note"><strong>Nota:</strong> ${escapeHtml(order.customerNote)}</p>` : ""}
          </div>

          <div class="dispatch-footer">
            <strong>Total: ${money(order.total)}</strong>
            ${
              isDispatched
                ? `<button class="btn btn-secondary btn-sm dispatch-toggle" data-id="${order.id}" data-status="pendiente" type="button">Reabrir</button>`
                : `<button class="btn btn-primary btn-sm dispatch-toggle" data-id="${order.id}" data-status="despachado" type="button">Marcar Despachado</button>`
            }
          </div>
        </article>
      `;
    }).join("");
  }

  document.getElementById("dispatch-cards")?.addEventListener("click", async (e) => {
    const btn = e.target.closest(".dispatch-toggle");
    if (!btn) return;
    await updateDoc(doc(db, "orders", btn.dataset.id), {
      dispatchStatus: btn.dataset.status
    });
  });

  listenOrdersByDate(todayKeyLocal(), (list) => {
    orders = list;
    renderDispatch();
  });
}

/* ---------------- VISTA REPORTE PDF ---------------- */
function initReportePage() {
  const dateInput = document.getElementById("report-date");
  if (!dateInput) return;
  dateInput.value = todayKeyLocal();

  let currentOrders = [];
  let unsubscribe = null;

  function renderReport(dateKey, list) {
    currentOrders = [...list].sort((a, b) => a.orderNumber - b.orderNumber);
    const totalDay = Number(
      currentOrders.reduce((s, o) => s + (Number(o.total) || 0), 0).toFixed(2)
    );

    const heading = document.getElementById("report-heading");
    const summary = document.getElementById("report-summary");
    const tbody = document.getElementById("report-tbody");

    if (heading) heading.textContent = `Cierre Diario · La Tía (${dateKey})`;
    if (summary) summary.textContent = `Total de pedidos: ${currentOrders.length} · Venta total del día: ${money(totalDay)}`;
    if (!tbody) return;

    if (currentOrders.length === 0) {
      tbody.innerHTML = `<tr><td colspan="5" class="empty-state">No hay pedidos registrados en esta fecha.</td></tr>`;
      return;
    }

    tbody.innerHTML = currentOrders.map((o) => {
      const itemsTxt = (o.items || [])
        .map((it) => `[${it.area}-${o.orderNumber}] ${it.qty}x ${it.name}`)
        .join(" · ");
      return `
        <tr>
          <td><strong>#${o.orderNumber}</strong></td>
          <td>${escapeHtml(o.timeFormatted)}</td>
          <td>${escapeHtml(itemsTxt)}</td>
          <td>${escapeHtml(o.paymentMethod || "Efectivo")}</td>
          <td><strong>${money(o.total)}</strong></td>
        </tr>
      `;
    }).join("");
  }

  function subscribeDate(dateKey) {
    if (typeof unsubscribe === "function") unsubscribe();
    unsubscribe = listenOrdersByDate(dateKey, (list) => renderReport(dateKey, list));
  }

  document.getElementById("print-pdf-btn")?.addEventListener("click", () => {
    window.print();
  });

  document.getElementById("wa-btn")?.addEventListener("click", () => {
    const dateKey = dateInput.value;
    const totalDay = Number(
      currentOrders.reduce((s, o) => s + (Number(o.total) || 0), 0).toFixed(2)
    );
    const lines = [
      `*Cierre Diario - La Tía (${dateKey})*`,
      `Pedidos: ${currentOrders.length} | Total: *${money(totalDay)}*`,
      ""
    ];
    currentOrders.forEach((o) => {
      const det = (o.items || []).map((it) => `${it.qty}x ${it.name} (${it.area})`).join(", ");
      lines.push(`• *Orden #${o.orderNumber}* (${o.timeFormatted}) - ${money(o.total)}: ${det}`);
    });
    const text = encodeURIComponent(lines.join("\n"));
    window.open(`https://wa.me/50370039897?text=${text}`, "_blank", "noopener");
  });

  dateInput.addEventListener("change", () => subscribeDate(dateInput.value));
  subscribeDate(dateInput.value);
}

/* ---------------- VISTA ADMIN (PDF + BORRADO + SESIÓN HASTA 11 PM + SUMA DIARIA) ---------------- */
function initAdminPage() {
  const wrap = document.querySelector(".page-wrap");
  if (!wrap) return;

  let currentOrders = [];
  let unsubscribe = null;
  let sessionWatcherId = null;

  function stopWatchers() {
    if (typeof unsubscribe === "function") {
      unsubscribe();
      unsubscribe = null;
    }
    if (sessionWatcherId !== null) {
      clearInterval(sessionWatcherId);
      sessionWatcherId = null;
    }
  }

  function renderLoginScreen(reasonMsg = "") {
    stopWatchers();
    wrap.innerHTML = `
      <div class="orders-history" style="max-width:420px;margin:32px auto;">
        <h2 style="margin-top:0;">Acceso Admin · La Tía</h2>
        <p class="report-summary">La sesión permanece activa hasta las 11:00 PM de cada día.</p>
        ${reasonMsg ? `<p class="order-note" style="margin-bottom:12px;">${escapeHtml(reasonMsg)}</p>` : ""}
        <form id="admin-login-form">
          <label for="admin-user-input" class="field-label">Usuario</label>
          <input id="admin-user-input" class="note-input" type="text" autocomplete="username" required />

          <label for="admin-pass-input" class="field-label">Contraseña</label>
          <input id="admin-pass-input" class="note-input" type="password" autocomplete="current-password" required />

          <button type="submit" class="btn btn-primary" style="width:100%;">Entrar al Panel Admin</button>
        </form>
      </div>
    `;

    document.getElementById("admin-login-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const userVal = (document.getElementById("admin-user-input")?.value || "").trim();
      const passVal = (document.getElementById("admin-pass-input")?.value || "").trim();

      if (userVal === ADMIN_USER && passVal === ADMIN_PASS) {
        saveAdminSession();
        showToast("Sesión iniciada. Activa hasta las 11:00 PM.");
        renderAdminPanel();
      } else {
        showToast("Usuario o contraseña incorrectos.");
      }
    });
  }

  function renderAdminPanel() {
    stopWatchers();

    wrap.innerHTML = `
      <div class="orders-history report-box">
        <div class="no-print report-toolbar">
          <div class="date-filter">
            <label for="admin-date">Fecha:</label>
            <input type="date" id="admin-date" class="select-input compact-input" />
          </div>
          <div class="report-actions">
            <button class="btn btn-primary" type="button" id="admin-pdf-btn">Guardar / Imprimir PDF</button>
            <button class="btn btn-ok" type="button" id="admin-wa-btn">WhatsApp (+503 7003-9897)</button>
            <button class="btn btn-secondary" type="button" id="delete-day-btn">Borrar Pedidos de la Fecha</button>
            <button class="btn btn-secondary" type="button" id="admin-logout-btn">Salir</button>
          </div>
        </div>

        <h2 id="admin-heading">Reporte y Gestión · La Tía</h2>
        <p id="admin-summary" class="report-summary"></p>

        <div class="table-responsive">
          <table>
            <thead>
              <tr>
                <th># Orden</th>
                <th>Hora</th>
                <th>Detalle por Área (P / M / T / D)</th>
                <th>Cobro</th>
                <th>Total</th>
                <th class="no-print">Acción</th>
              </tr>
            </thead>
            <tbody id="admin-tbody"></tbody>
          </table>
        </div>
      </div>
    `;

    const dateInput = document.getElementById("admin-date");
    dateInput.value = todayKeyLocal();

    function renderRows(dateKey, list) {
      currentOrders = [...list].sort((a, b) => a.orderNumber - b.orderNumber);
      const totalDay = Number(
        currentOrders.reduce((s, o) => s + (Number(o.total) || 0), 0).toFixed(2)
      );

      const heading = document.getElementById("admin-heading");
      const summary = document.getElementById("admin-summary");
      const tbody = document.getElementById("admin-tbody");

      if (heading) heading.textContent = `Cierre y Gestión · La Tía (${dateKey})`;
      if (summary) {
        summary.innerHTML = `Pedidos del día: <strong>${currentOrders.length}</strong> · Venta total del día: <strong>${money(totalDay)}</strong>`;
      }
      if (!tbody) return;

      if (currentOrders.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" class="empty-state">No hay pedidos registrados en esta fecha.</td></tr>`;
        return;
      }

      tbody.innerHTML = currentOrders.map((o) => {
        const itemsTxt = (o.items || [])
          .map((it) => `[${it.area}-${o.orderNumber}] ${it.qty}x ${it.name}`)
          .join(" · ");
        return `
          <tr>
            <td><strong>#${o.orderNumber}</strong></td>
            <td>${escapeHtml(o.timeFormatted)}</td>
            <td>${escapeHtml(itemsTxt)}</td>
            <td>${escapeHtml(o.paymentMethod || "Efectivo")}</td>
            <td><strong>${money(o.total)}</strong></td>
            <td class="no-print">
              <button class="btn btn-secondary btn-sm admin-del-btn" data-id="${o.id}" data-num="${o.orderNumber}" type="button">
                Borrar
              </button>
            </td>
          </tr>
        `;
      }).join("");
    }

    function subscribeDate(dateKey) {
      if (typeof unsubscribe === "function") unsubscribe();
      unsubscribe = listenOrdersByDate(dateKey, (list) => renderRows(dateKey, list));
    }

    sessionWatcherId = setInterval(() => {
      if (!hasValidAdminSession()) {
        renderLoginScreen("La sesión diaria se cerró automáticamente a las 11:00 PM.");
      }
    }, 30000);

    document.getElementById("admin-tbody")?.addEventListener("click", async (e) => {
      const btn = e.target.closest(".admin-del-btn");
      if (!btn) return;
      const orderId = btn.dataset.id;
      const orderNum = btn.dataset.num;
      if (!window.confirm(`¿Eliminar la Orden #${orderNum}? No se podrá recuperar.`)) return;

      btn.disabled = true;
      try {
        await deleteDoc(doc(db, "orders", orderId));
        showToast(`Orden #${orderNum} eliminada.`);
      } catch (err) {
        console.error(err);
        showToast("Error al eliminar la orden.");
        btn.disabled = false;
      }
    });

    document.getElementById("delete-day-btn")?.addEventListener("click", async () => {
      const dateKey = dateInput.value;
      if (currentOrders.length === 0) {
        return showToast("No hay pedidos en esa fecha para borrar.");
      }
      const ok = window.confirm(
        `¿Borrar los ${currentOrders.length} pedido(s) de la fecha ${dateKey}? Asegúrate de guardar tu PDF primero.`
      );
      if (!ok) return;

      try {
        await Promise.all(currentOrders.map((o) => deleteDoc(doc(db, "orders", o.id))));
        showToast(`Pedidos de ${dateKey} eliminados.`);
      } catch (err) {
        console.error(err);
        showToast("Error al borrar los pedidos de la fecha.");
      }
    });

    document.getElementById("admin-pdf-btn")?.addEventListener("click", () => {
      window.print();
    });

    document.getElementById("admin-wa-btn")?.addEventListener("click", () => {
      const dateKey = dateInput.value;
      const totalDay = Number(
        currentOrders.reduce((s, o) => s + (Number(o.total) || 0), 0).toFixed(2)
      );
      const lines = [
        `*Cierre Diario - La Tía (${dateKey})*`,
        `Pedidos: ${currentOrders.length} | Total: *${money(totalDay)}*`,
        ""
      ];
      currentOrders.forEach((o) => {
        const det = (o.items || []).map((it) => `${it.qty}x ${it.name} (${it.area})`).join(", ");
        lines.push(`• *Orden #${o.orderNumber}* (${o.timeFormatted}) - ${money(o.total)}: ${det}`);
      });
      const text = encodeURIComponent(lines.join("\n"));
      window.open(`https://wa.me/50370039897?text=${text}`, "_blank", "noopener");
    });

    document.getElementById("admin-logout-btn")?.addEventListener("click", () => {
      localStorage.removeItem(ADMIN_AUTH_KEY);
      renderLoginScreen("Cerraste sesión manualmente.");
    });

    dateInput.addEventListener("change", () => subscribeDate(dateInput.value));
    subscribeDate(dateInput.value);
  }

  if (hasValidAdminSession()) {
    renderAdminPanel();
  } else {
    renderLoginScreen();
  }
}

/* ---------------- ARRANQUE SEGÚN PÁGINA ---------------- */
document.addEventListener("DOMContentLoaded", () => {
  const page = document.body.dataset.page;
  if (page === "area") {
    initAreaPage();
  } else if (page === "despacho") {
    initDespachoPage();
  } else if (page === "reporte") {
    initReportePage();
  } else if (page === "admin") {
    initAdminPage();
  } else {
    initCajaPage();
  }
});
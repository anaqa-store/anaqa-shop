// ═══ الحالة ═══
let products = JSON.parse(localStorage.getItem("cf_products")) || (typeof DEFAULT_PRODUCTS !== 'undefined' ? [...DEFAULT_PRODUCTS] : []);
let cart = JSON.parse(localStorage.getItem("cf_cart")) || [];
let currentCategory = "all";
let searchQuery = "";

// ✅ التصنيفات الجديدة
const NEW_CATEGORIES = [
  { id: "رجالي", name: "رجالي", icon: "👔" },
  { id: "نسائي", name: "نسائي", icon: "👗" },
  { id: "لانجري", name: "لانجري", icon: "👙" },
  { id: "أطفال", name: "أطفال", icon: "🧒" },
  { id: "بيبي", name: "بيبي", icon: "👶" },
  { id: "إضافات", name: "إضافات", icon: "✨" }
];

// ═══ عناصر DOM ═══
const $ = id => document.getElementById(id);
const productsGrid = $("productsGrid");
const categoriesEl = $("categories");
const cartDrawer = $("cartDrawer");
const cartOverlay = $("cartOverlay");
const cartItemsEl = $("cartItems");
const cartCountEl = $("cartCount");
const cartTotalEl = $("cartTotal");
const cartCurrencyEl = $("cartCurrency");
const modalOverlay = $("modalOverlay");
const checkoutModal = $("checkoutModal");
const checkoutForm = $("checkoutForm");
const orderSummary = $("orderSummary");
const searchInput = $("searchInput");
const sectionTitle = $("sectionTitle");
const emptyMsg = $("emptyMsg");

// ✅ دالة مساعدة: أول صورة للمنتج
function getFirstImage(p) {
  if (p.images && p.images.length) return p.images[0];
  return p.image || "";
}

// ✅ دالة مساعدة: عدد الصور للمنتج
function getImageCount(p) {
  if (p.images && p.images.length) return p.images.length;
  return p.image ? 1 : 0;
}

// ✅ دالة مساعدة: كل صور المنتج
function getAllImages(p) {
  if (p.images && p.images.length) return p.images;
  return p.image ? [p.image] : [];
}

// ═══ تهيئة ═══
async function init() {
  $("announcement").textContent = STORE_CONFIG.announcement;
  $("logo").textContent = STORE_CONFIG.storeName;
  cartCurrencyEl.textContent = STORE_CONFIG.currency;

  try {
    const res = await fetch(`https://raw.githubusercontent.com/${GITHUB_CONFIG.owner}/${GITHUB_CONFIG.repo}/${GITHUB_CONFIG.branch}/settings.json?t=${Date.now()}`);
    if (res.ok) {
      const s = await res.json();
      if (s.whatsapp) STORE_CONFIG.whatsapp = s.whatsapp;
      if (s.freeShippingThreshold !== undefined) STORE_CONFIG.freeShippingThreshold = s.freeShippingThreshold;
      if (s.shippingCost !== undefined) STORE_CONFIG.shippingCost = s.shippingCost;
      if (s.announcement) {
        STORE_CONFIG.announcement = s.announcement;
        $("announcement").textContent = s.announcement;
      }
    }
  } catch (e) { console.log("استخدام الإعدادات الافتراضية"); }

  $("whatsappFloat").href = `https://wa.me/${STORE_CONFIG.whatsapp.replace(/\D/g,"")}?text=${encodeURIComponent("مرحباً، عندي استفسار عن منتجاتكم")}`;
  renderCategories();
  renderProducts();
  updateCartUI();
}

// ═══ التصنيفات ═══
function renderCategories() {
  let html = `<button class="cat-chip active" data-cat="all">الكل</button>`;
  NEW_CATEGORIES.forEach(c => {
    html += `<button class="cat-chip" data-cat="${c.id}">${c.icon} ${c.name}</button>`;
  });
  categoriesEl.innerHTML = html;
  categoriesEl.querySelectorAll(".cat-chip").forEach(btn => {
    btn.addEventListener("click", () => {
      categoriesEl.querySelectorAll(".cat-chip").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      currentCategory = btn.dataset.cat;
      sectionTitle.textContent = currentCategory === "all" ? "كل المنتجات" : NEW_CATEGORIES.find(c => c.id === currentCategory).name;
      renderProducts();
    });
  });
}

// ═══ المنتجات ═══
function renderProducts() {
  let filtered = products.filter(p => {
    const matchCat = currentCategory === "all" || p.category === currentCategory;
    const name = (p.name || "").toLowerCase();
    const desc = (p.desc || p.description || "").toLowerCase();
    const matchSearch = name.includes(searchQuery.toLowerCase()) || desc.includes(searchQuery.toLowerCase());
    return matchCat && matchSearch;
  });

  if (filtered.length === 0) {
    productsGrid.innerHTML = "";
    emptyMsg.style.display = "block";
    return;
  }
  emptyMsg.style.display = "none";

  productsGrid.innerHTML = filtered.map(p => {
    const imgSrc = getFirstImage(p);
    const imgCount = getImageCount(p);
    return `
    <div class="product-card" data-id="${p.id}" data-product-id="${p.id}">
      <div class="product-img-wrap" style="position:relative;">
        <img class="product-img" src="${imgSrc}" alt="${p.name}" loading="lazy" style="cursor:zoom-in;">
        ${imgCount > 1 ? `<span class="img-count-badge" style="position:absolute; bottom:8px; left:8px; background:rgba(0,0,0,0.7); color:#fff; padding:4px 10px; border-radius:16px; font-size:12px; font-weight:600; pointer-events:none;">📸 ${imgCount}</span>` : ""}
      </div>
      <div class="product-info">
        <div class="product-name">${p.name}</div>
        <div class="product-desc">${p.desc || p.description || ""}</div>
        <div class="product-rating">⭐ ${p.rating || 0} (${p.reviews || 0})</div>
        <div class="product-price-row">
          <span class="product-price">${p.price} ${STORE_CONFIG.currency}</span>
          ${p.oldPrice ? `<span class="product-old">${p.oldPrice} ${STORE_CONFIG.currency}</span>` : ""}
        </div>
        ${p.sizes && p.sizes.length ? `
          <span class="option-label">المقاس:</span>
          <div class="product-options">
            ${p.sizes.map(s => `<button class="option-btn size-btn" data-size="${s}">${s}</button>`).join("")}
          </div>
        ` : ""}
        ${p.colors && p.colors.length ? `
          <span class="option-label">اللون:</span>
          <div class="product-options">
            ${p.colors.map(c => `<button class="option-btn color-btn" data-color="${c}">${c}</button>`).join("")}
          </div>
        ` : ""}
        <button class="add-btn" data-id="${p.id}">أضف للسلة</button>
      </div>
    </div>
  `;
  }).join("");

  productsGrid.querySelectorAll(".product-card").forEach(card => {
    card.querySelectorAll(".size-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        card.querySelectorAll(".size-btn").forEach(b => b.classList.remove("selected"));
        btn.classList.add("selected");
      });
    });
    card.querySelectorAll(".color-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        card.querySelectorAll(".color-btn").forEach(b => b.classList.remove("selected"));
        btn.classList.add("selected");
      });
    });
  });

  productsGrid.querySelectorAll(".add-btn").forEach(btn => {
    btn.addEventListener("click", () => addToCart(Number(btn.dataset.id)));
  });
}

// ═══ السلة ═══
function addToCart(id) {
  const product = products.find(p => p.id === id);
  if (!product) return;

  const card = document.querySelector(`.add-btn[data-id="${id}"]`)?.closest(".product-card");
  const size = card?.querySelector(".size-btn.selected")?.dataset.size || "";
  const color = card?.querySelector(".color-btn.selected")?.dataset.color || "";

  if (product.sizes?.length && !size) {
    alert("الرجاء اختيار المقاس أولاً");
    return;
  }
  if (product.colors?.length && !color) {
    alert("الرجاء اختيار اللون أولاً");
    return;
  }

  const key = `${id}-${size}-${color}`;
  const existing = cart.find(i => i.key === key);
  if (existing) existing.qty++;
  else cart.push({ key, id, name: product.name, price: product.price, image: getFirstImage(product), size, color, qty: 1 });

  saveCart();
  updateCartUI();
  openCart();
}

function saveCart() {
  localStorage.setItem("cf_cart", JSON.stringify(cart));
}

function updateCartUI() {
  const totalQty = cart.reduce((s, i) => s + i.qty, 0);
  cartCountEl.textContent = totalQty;

  if (cart.length === 0) {
    cartItemsEl.innerHTML = `<p style="text-align:center;color:var(--muted);padding:30px;">السلة فارغة</p>`;
  } else {
    cartItemsEl.innerHTML = cart.map(i => `
      <div class="cart-item">
        <img src="${i.image}" alt="${i.name}">
        <div class="cart-item-info">
          <div class="cart-item-name">${i.name}${i.size ? ` — ${i.size}` : ""}${i.color ? ` — ${i.color}` : ""}</div>
          <div class="cart-item-price">${i.price} ${STORE_CONFIG.currency}</div>
          <div class="qty-controls">
            <button data-action="dec" data-key="${i.key}">−</button>
            <span>${i.qty}</span>
            <button data-action="inc" data-key="${i.key}">+</button>
          </div>
        </div>
        <button class="remove-btn" data-action="remove" data-key="${i.key}">🗑</button>
      </div>
    `).join("");

    cartItemsEl.querySelectorAll("button").forEach(btn => {
      btn.addEventListener("click", () => {
        const key = btn.dataset.key;
        const action = btn.dataset.action;
        const item = cart.find(i => i.key === key);
        if (!item) return;
        if (action === "inc") item.qty++;
        else if (action === "dec") {
          item.qty--;
          if (item.qty <= 0) cart = cart.filter(i => i.key !== key);
        }
        else if (action === "remove") cart = cart.filter(i => i.key !== key);
        saveCart();
        updateCartUI();
      });
    });
  }

  const subtotal = cart.reduce((s, i) => s + i.price * i.qty, 0);
  cartTotalEl.textContent = subtotal;
}

function openCart() {
  cartDrawer.classList.add("open");
  cartOverlay.classList.add("open");
}
function closeCart() {
  cartDrawer.classList.remove("open");
  cartOverlay.classList.remove("open");
}

// ═══ إتمام الطلب ═══
function openCheckout() {
  if (cart.length === 0) return;
  closeCart();
  modalOverlay.classList.add("open");
  checkoutModal.classList.add("open");
  renderOrderSummary();
}

function renderOrderSummary() {
  const subtotal = cart.reduce((s, i) => s + i.price * i.qty, 0);
  const shipping = subtotal >= STORE_CONFIG.freeShippingThreshold ? 0 : STORE_CONFIG.shippingCost;
  const total = subtotal + shipping;

  orderSummary.innerHTML = `
    ${cart.map(i => `<div class="row"><span>${i.name}${i.size ? ` (${i.size})` : ""}${i.color ? ` (${i.color})` : ""} × ${i.qty}</span><span>${i.price * i.qty} ${STORE_CONFIG.currency}</span></div>`).join("")}
    <div class="row"><span>المجموع الفرعي</span><span>${subtotal} ${STORE_CONFIG.currency}</span></div>
    <div class="row"><span>التوصيل</span><span>${shipping === 0 ? "مجاني" : shipping + " " + STORE_CONFIG.currency}</span></div>
    <div class="row total"><span>الإجمالي</span><span>${total} ${STORE_CONFIG.currency}</span></div>
  `;
}

function closeCheckout() {
  modalOverlay.classList.remove("open");
  checkoutModal.classList.remove("open");
}

// ═══ إرسال الطلب عبر واتساب ═══
checkoutForm.addEventListener("submit", e => {
  e.preventDefault();
  const name = $("custName").value.trim();
  const phone = $("custPhone").value.trim();
  const city = $("custCity").value.trim();
  const address = $("custAddress").value.trim();
  const notes = $("custNotes").value.trim();

  const subtotal = cart.reduce((s, i) => s + i.price * i.qty, 0);
  const shipping = subtotal >= STORE_CONFIG.freeShippingThreshold ? 0 : STORE_CONFIG.shippingCost;
  const total = subtotal + shipping;

  let msg = `🛒 *طلب جديد*%0A%0A`;
  msg += `👤 الاسم: ${name}%0A`;
  msg += `📞 الهاتف: ${phone}%0A`;
  msg += `🏙️ المدينة: ${city}%0A`;
  msg += `🏠 العنوان: ${address}%0A`;
  if (notes) msg += `📝 ملاحظات: ${notes}%0A`;
  msg += `%0A📦 *المنتجات:*%0A`;
  cart.forEach(i => {
    msg += `• ${i.name}${i.size ? ` [${i.size}]` : ""}${i.color ? ` [${i.color}]` : ""} × ${i.qty} = ${i.price * i.qty} ${STORE_CONFIG.currency}%0A`;
  });
  msg += `%0Aالمجموع الفرعي: ${subtotal} ${STORE_CONFIG.currency}%0A`;
  msg += `التوصيل: ${shipping === 0 ? "مجاني" : shipping + " " + STORE_CONFIG.currency}%0A`;
  msg += `*الإجمالي: ${total} ${STORE_CONFIG.currency}*`;

  const url = `https://wa.me/${STORE_CONFIG.whatsapp.replace(/\D/g,"")}?text=${msg}`;
  window.open(url, "_blank");

  cart = [];
  saveCart();
  updateCartUI();
  closeCheckout();
  checkoutForm.reset();
});

// ═══ البحث ═══
searchInput.addEventListener("input", e => {
  searchQuery = e.target.value;
  renderProducts();
});
$("searchBtn").addEventListener("click", () => renderProducts());

// ═══ ربط الأحداث ═══
$("cartBtn").addEventListener("click", openCart);
$("closeCart").addEventListener("click", closeCart);
cartOverlay.addEventListener("click", closeCart);
$("checkoutBtn").addEventListener("click", openCheckout);
$("closeModal").addEventListener("click", closeCheckout);
modalOverlay.addEventListener("click", closeCheckout);

// ═══ بدء ═══
init();

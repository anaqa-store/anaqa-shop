// ═══ الحالة ═══
let products = [];
let cart = JSON.parse(localStorage.getItem("cf_cart")) || [];
let currentCategory = "all";
let searchQuery = "";

// ✅ API
const API_URL = 'https://anaqa-api.wwwbaseel518.workers.dev';

// مسح أي منتجات قديمة مخزنة في المتصفح
localStorage.removeItem("cf_products");

// ✅ التصنيفات الجديدة
const NEW_CATEGORIES = [
  { id: "رجالي", name: "رجالي", icon: "👔" },
  { id: "نسائي", name: "نسائي", icon: "👗" },
  { id: "لانجري", name: "لانجري", icon: "👙" },
  { id: "أطفال", name: "أطفال", icon: "🧒" },
  { id: "بيبي", name: "بيبي", icon: "👶" },
  { id: "إكسسوارات", name: "إكسسوارات", icon: "👜" },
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

// ✅ دوال مساعدة
function getFirstImage(p) {
  if (p.images && p.images.length) return p.images[0];
  return p.image || "";
}

function getImageCount(p) {
  if (p.images && p.images.length) return p.images.length;
  return p.image ? 1 : 0;
}

function getAllImages(p) {
  if (p.images && p.images.length) return p.images;
  return p.image ? [p.image] : [];
}

function normalizeArray(arr) {
  if (!Array.isArray(arr)) return [];
  if (arr.length === 1 && typeof arr[0] === 'string') {
    const text = arr[0];
    if (/[,،.\s|\/\\-]/.test(text)) {
      return text.split(/[,،.\s|\/\\-]+/).map(s => s.trim()).filter(Boolean);
    }
  }
  return arr;
}

function normalizeProducts() {
  products = products.map(p => ({
    ...p,
    sizes: normalizeArray(p.sizes),
    colors: normalizeArray(p.colors)
  }));
}

function ensureProductIds() {
  products = products.map((p, idx) => ({
    ...p,
    id: (p.id !== undefined && p.id !== null && p.id !== '') ? p.id : `p-${idx}`
  }));
}

// ✅ قراءة المخزون لتركيبة (لون + مقاس)
function getStock(product, color, size) {
  if (!product.stock) return null; // مافيش stock → غير محدود
  const key = `${color || ''}|${size || ''}`;
  return product.stock[key] !== undefined ? product.stock[key] : 0;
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

  // ✅ تحميل المنتجات من GitHub
  try {
    const prodRes = await fetch(`https://raw.githubusercontent.com/${GITHUB_CONFIG.owner}/${GITHUB_CONFIG.repo}/${GITHUB_CONFIG.branch}/${GITHUB_CONFIG.productsPath}?t=${Date.now()}`);
    if (prodRes.ok) {
      const data = await prodRes.json();
      products = Array.isArray(data) ? data : [];
    }
  } catch (e) { console.log("خطأ في تحميل المنتجات"); }

  normalizeProducts();
  ensureProductIds();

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
  ensureProductIds();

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
    const sizes = normalizeArray(p.sizes);
    const colors = normalizeArray(p.colors);

    const dots = imgCount > 1
      ? `<div class="img-dots">${Array.from({length: imgCount}).map((_, i) => `<span class="dot${i === 0 ? ' active' : ''}"></span>`).join('')}</div>`
      : '';

    return `
    <div class="product-card" data-id="${p.id}" data-product-id="${p.id}">
      <div class="product-img-wrap" style="position:relative;">
        <img class="product-img" src="${imgSrc}" alt="${p.name}" loading="lazy" style="cursor:zoom-in;">
        ${dots}
      </div>
      <div class="product-info">
        <div class="product-name">${p.name}</div>
        <div class="product-desc">${p.desc || p.description || ""}</div>
        <div class="product-rating">⭐ ${p.rating || 0} (${p.reviews || 0})</div>
        <div class="product-price-row">
          <span class="product-price">${p.price} ${STORE_CONFIG.currency}</span>
          ${p.oldPrice ? `<span class="product-old">${p.oldPrice} ${STORE_CONFIG.currency}</span>` : ""}
        </div>
        ${sizes.length ? `
          <span class="option-label">المقاس:</span>
          <div class="product-options">
            ${sizes.map(s => `<button class="option-btn size-btn" data-size="${s}">${s}</button>`).join("")}
          </div>
        ` : ""}
        ${colors.length ? `
          <span class="option-label">اللون:</span>
          <div class="product-options">
            ${colors.map(c => `<button class="option-btn color-btn" data-color="${c}">${c}</button>`).join("")}
          </div>
        ` : ""}
        <div class="stock-info" style="display:none;"></div>
        <button class="add-btn" data-id="${p.id}">أضف للسلة</button>
      </div>
    </div>
  `;
  }).join("");

  // ✅ ربط أزرار المقاسات + تحديث المخزون
  productsGrid.querySelectorAll(".product-card").forEach(card => {
    card.querySelectorAll(".size-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        card.querySelectorAll(".size-btn").forEach(b => b.classList.remove("selected"));
        btn.classList.add("selected");
        updateStockDisplay(card);
      });
    });
    card.querySelectorAll(".color-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        card.querySelectorAll(".color-btn").forEach(b => b.classList.remove("selected"));
        btn.classList.add("selected");
        updateStockDisplay(card);
      });
    });
  });

  productsGrid.querySelectorAll(".add-btn").forEach((btn, idx) => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.id && btn.dataset.id !== 'undefined' ? btn.dataset.id : idx;
      addToCart(id);
    });
  });
}

// ✅ تحديث عرض المخزون
function updateStockDisplay(card) {
  const productId = card.getAttribute('data-id');
  const product = products.find(p => String(p.id) === String(productId));
  if (!product) return;

  const size = card.querySelector(".size-btn.selected")?.dataset.size || "";
  const color = card.querySelector(".color-btn.selected")?.dataset.color || "";
  const sizes = normalizeArray(product.sizes);
  const colors = normalizeArray(product.colors);

  if ((sizes.length && !size) || (colors.length && !color)) {
    card.querySelector('.stock-info').style.display = 'none';
    return;
  }

  const stock = getStock(product, color, size);
  const stockEl = card.querySelector('.stock-info');
  const addBtn = card.querySelector('.add-btn');

  if (stock === null) {
    stockEl.style.display = 'none';
    addBtn.disabled = false;
    addBtn.textContent = 'أضف للسلة';
    return;
  }

  stockEl.style.display = 'block';
  if (stock > 0) {
    stockEl.textContent = `✅ متوفر: ${stock} قطع`;
    stockEl.style.color = '#27ae60';
    addBtn.disabled = false;
    addBtn.textContent = 'أضف للسلة';
  } else {
    stockEl.textContent = `❌ نفد من المخزون`;
    stockEl.style.color = '#e74c3c';
    addBtn.disabled = true;
    addBtn.textContent = 'نفد من المخزون';
  }
}

// ═══ السلة ═══
function addToCart(id) {
  let product = products.find(p => String(p.id) === String(id));
  if (!product) {
    const idx = Number(id);
    if (!isNaN(idx) && products[idx]) product = products[idx];
  }
  if (!product) return;

  const card = document.querySelector(`.product-card[data-id="${product.id}"]`)
            || document.querySelector(`.add-btn[data-id="${id}"]`)?.closest(".product-card");

  const size = card?.querySelector(".size-btn.selected")?.dataset.size || "";
  const color = card?.querySelector(".color-btn.selected")?.dataset.color || "";

  const sizes = normalizeArray(product.sizes);
  const colors = normalizeArray(product.colors);

  if (sizes.length && !size) {
    alert("الرجاء اختيار المقاس أولاً");
    return;
  }
  if (colors.length && !color) {
    alert("الرجاء اختيار اللون أولاً");
    return;
  }

  const stock = getStock(product, color, size);
  if (stock !== null && stock <= 0) {
    alert("نفد من المخزون");
    return;
  }

  const key = `${product.id}-${size}-${color}`;
  const existing = cart.find(i => i.key === key);
  
  if (stock !== null) {
    const currentQty = existing ? existing.qty : 0;
    if (currentQty + 1 > stock) {
      alert(`الكمية المتوفرة: ${stock} فقط`);
      return;
    }
  }

  if (existing) existing.qty++;
  else cart.push({
    key,
    id: product.id,
    name: product.name,
    price: product.price,
    image: getFirstImage(product),
    size,
    color,
    qty: 1
  });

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

// ═══ إرسال الطلب عبر واتساب + API ═══
checkoutForm.addEventListener("submit", async e => {
  e.preventDefault();
  const name = $("custName").value.trim();
  const phone = $("custPhone").value.trim();
  const city = $("custCity").value.trim();
  const address = $("custAddress").value.trim();
  const notes = $("custNotes").value.trim();

  if (!name || !phone || !city || !address) {
    alert("الرجاء إكمال البيانات المطلوبة");
    return;
  }

  const subtotal = cart.reduce((s, i) => s + i.price * i.qty, 0);
  const shipping = subtotal >= STORE_CONFIG.freeShippingThreshold ? 0 : STORE_CONFIG.shippingCost;
  const total = subtotal + shipping;

  // ✅ إرسال الطلب إلى API
  const orderData = {
    customer: { name, phone, city, address, notes },
    items: cart.map(i => ({
      productId: i.id,
      name: i.name,
      size: i.size,
      color: i.color,
      qty: i.qty,
      price: i.price
    })),
    subtotal,
    shipping,
    total
  };

  try {
    const res = await fetch(`${API_URL}/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(orderData)
    });
    
    if (!res.ok) {
      console.error('فشل حفظ الطلب:', await res.text());
    }
  } catch (err) {
    console.error('خطأ في الاتصال بالـ API:', err);
  }

  // ✅ رسالة واتساب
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

// ✅ Lightbox (كما هو)
(function() {
  let currentImages = [];
  let currentIndex = 0;

  let lb = document.getElementById('lightbox');
  if (!lb) {
    lb = document.createElement('div');
    lb.id = 'lightbox';
    lb.style.cssText = 'display:none; position:fixed; inset:0; background:rgba(0,0,0,0.95); z-index:10000; align-items:center; justify-content:center; padding:16px; direction:ltr;';
    lb.innerHTML = `
      <button id="lbClose" style="position:absolute; top:16px; right:16px; background:#f27a1a; color:#fff; border:none; width:44px; height:44px; border-radius:50%; font-size:22px; cursor:pointer; font-weight:bold; z-index:10;">✕</button>
      <button id="lbPrev" style="position:absolute; left:16px; top:50%; transform:translateY(-50%); background:rgba(255,255,255,0.9); color:#333; border:none; width:46px; height:46px; border-radius:50%; font-size:24px; cursor:pointer; font-weight:bold; z-index:10;">‹</button>
      <button id="lbNext" style="position:absolute; right:16px; top:50%; transform:translateY(-50%); background:rgba(255,255,255,0.9); color:#333; border:none; width:46px; height:46px; border-radius:50%; font-size:24px; cursor:pointer; font-weight:bold; z-index:10;">›</button>
      <img id="lbImg" src="" alt="" style="max-width:94%; max-height:90%; object-fit:contain; border-radius:10px; box-shadow:0 10px 50px rgba(0,0,0,0.8);">
      <div id="lbCounter" style="position:absolute; bottom:16px; left:50%; transform:translateX(-50%); background:rgba(0,0,0,0.7); color:#fff; padding:6px 16px; border-radius:20px; font-size:14px; font-weight:600;"></div>
    `;
    document.body.appendChild(lb);
  }

  const lbImg = document.getElementById('lbImg');
  const lbCounter = document.getElementById('lbCounter');
  const lbPrev = document.getElementById('lbPrev');
  const lbNext = document.getElementById('lbNext');
  const lbClose = document.getElementById('lbClose');

  function showImage(idx) {
    if (!currentImages.length) return;
    currentIndex = (idx + currentImages.length) % currentImages.length;
    lbImg.src = currentImages[currentIndex];
    lbCounter.textContent = `${currentIndex + 1} / ${currentImages.length}`;
    lbPrev.style.display = currentImages.length > 1 ? 'block' : 'none';
    lbNext.style.display = currentImages.length > 1 ? 'block' : 'none';
  }

  function openLightbox(images, startIdx = 0) {
    currentImages = images.filter(Boolean);
    if (!currentImages.length) return;
    showImage(startIdx);
    lb.style.display = 'flex';
    document.body.style.overflow = 'hidden';
  }

  function closeLightbox() {
    lb.style.display = 'none';
    document.body.style.overflow = '';
    currentImages = [];
  }

  document.addEventListener('click', function(e) {
    const img = e.target.closest('.product-img, .product-card img');
    if (!img) return;

    const card = img.closest('.product-card');
    let images = [];

    if (card) {
      const productId = card.getAttribute('data-id') || card.getAttribute('data-product-id');
      const product = products.find(p => String(p.id) === String(productId));
      if (product) images = getAllImages(product);
    }

    if (!images.length && img.src) images = [img.src];

    if (images.length) {
      e.preventDefault();
      e.stopPropagation();
      const startIdx = images.indexOf(img.src);
      openLightbox(images, startIdx >= 0 ? startIdx : 0);
    }
  });

  lbPrev.addEventListener('click', e => { e.stopPropagation(); showImage(currentIndex - 1); });
  lbNext.addEventListener('click', e => { e.stopPropagation(); showImage(currentIndex + 1); });
  lbClose.addEventListener('click', e => { e.stopPropagation(); closeLightbox(); });
  lb.addEventListener('click', function(e) { if (e.target === lb) closeLightbox(); });

  document.addEventListener('keydown', function(e) {
    if (lb.style.display !== 'flex') return;
    if (e.key === 'Escape') closeLightbox();
    if (e.key === 'ArrowLeft') showImage(currentIndex - 1);
    if (e.key === 'ArrowRight') showImage(currentIndex + 1);
  });

  let touchStartX = 0;
  lb.addEventListener('touchstart', e => { touchStartX = e.touches[0].clientX; }, { passive: true });
  lb.addEventListener('touchend', e => {
    const dx = e.changedTouches[0].clientX - touchStartX;
    if (Math.abs(dx) > 50) {
      if (dx > 0) showImage(currentIndex - 1);
      else showImage(currentIndex + 1);
    }
  }, { passive: true });
})();

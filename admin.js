// ═══════════════════════════════════════════
// admin.js — لوحة تحكم متجر أناقة
// ═══════════════════════════════════════════

const $ = (id) => document.getElementById(id);

let products = [];
let settings = {};
let currentImageBase64 = null;
let currentImageExt = "png";

// ─── تسجيل الدخول ───────────────────────────
$("loginBtn").addEventListener("click", async () => {
  const user = $("adminUser").value.trim();
  const pass = $("adminPass").value;// ============================================
// admin.js — لوحة تحكم أناقة (نسخة نهائية)
// ============================================

const $ = (id) => document.getElementById(id);

let products = [];
let settings = {};
let currentImageBase64 = null;

// ============================================
// 1) تسجيل الدخول
// ============================================
async function initLogin() {
  const savedToken = localStorage.getItem('cf_gh_token');
  if (savedToken && $('ghToken')) {
    $('ghToken').value = savedToken;
  }

  $('loginBtn')?.addEventListener('click', async () => {
    const user = $('adminUser').value.trim();
    const pass = $('adminPass').value;
    const token = $('ghToken').value.trim();

    if (user !== STORE_CONFIG.adminUser || pass !== STORE_CONFIG.adminPassword) {
      $('loginError').classList.remove('hidden');
      return;
    }

    if (!token) {
      $('loginError').textContent = 'الرجاء إدخال GitHub Token';
      $('loginError').classList.remove('hidden');
      return;
    }

    localStorage.setItem('cf_gh_token', token);
    $('loginError').classList.add('hidden');

    $('loginBox').classList.add('hidden');
    $('adminPanel').classList.remove('hidden');
    $('logoutBtn')?.classList.remove('hidden');

    await loadAllData();
  });

  $('logoutBtn')?.addEventListener('click', () => {
    localStorage.removeItem('cf_gh_token');
    location.reload();
  });
}

// ============================================
// 2) تحميل البيانات من GitHub
// ============================================
async function loadAllData() {
  try {
    const settingsRes = await fetch('settings.json?t=' + Date.now());
    if (settingsRes.ok) {
      settings = await settingsRes.json();
      fillSettingsForm(settings);
    }

    const productsRes = await fetch('products.json?t=' + Date.now());
    if (productsRes.ok) {
      products = await productsRes.json();
      renderProducts();
    }
  } catch (e) {
    console.error('خطأ في تحميل البيانات:', e);
  }
}

// ============================================
// 3) تعبئة نموذج الإعدادات
// ============================================
function fillSettingsForm(s) {
  if ($('settingStoreName')) $('settingStoreName').value = s.storeName || '';
  if ($('settingWhatsapp')) $('settingWhatsapp').value = s.whatsapp || '';
  if ($('settingCurrency')) $('settingCurrency').value = s.currency || '';
  if ($('settingFreeShipping')) $('settingFreeShipping').value = s.freeShippingThreshold || 0;
  if ($('settingShippingCost')) $('settingShippingCost').value = s.shippingCost || 0;
  if ($('settingAnnouncement')) $('settingAnnouncement').value = s.announcement || '';
}

// ============================================
// 4) حفظ الإعدادات
// ============================================
async function saveSettings() {
  const btn = $('saveSettingsBtn');
  const status = $('statusMessage');

  btn.disabled = true;
  btn.textContent = '⏳ جاري الحفظ...';
  status.className = '';
  status.textContent = '';

  const newSettings = {
    storeName: $('settingStoreName').value.trim(),
    whatsapp: $('settingWhatsapp').value.trim(),
    currency: $('settingCurrency').value.trim(),
    freeShippingThreshold: Number($('settingFreeShipping').value) || 0,
    shippingCost: Number($('settingShippingCost').value) || 0,
    announcement: $('settingAnnouncement').value.trim()
  };

  try {
    await publishFileToGithub(
      'settings.json',
      JSON.stringify(newSettings, null, 2),
      'تحديث الإعدادات من لوحة التحكم'
    );
    settings = newSettings;
    status.className = 'success';
    status.textContent = '✅ تم حفظ الإعدادات بنجاح! سيتم تحديث المتجر خلال لحظات.';
    showToast('✅ تم الحفظ بنجاح', 'success');
  } catch (e) {
    console.error(e);
    status.className = 'error';
    status.textContent = '❌ خطأ: ' + (e.message || e);
    showToast('❌ ' + (e.message || e), 'error');
  } finally {
    btn.disabled = false;
    btn.textContent = '💾 حفظ ونشر الإعدادات';
  }
}

// ============================================
// 5) النشر إلى GitHub (آمن للأندرويد + UTF-8)
// ============================================
async function publishFileToGithub(path, content, message) {
  const token = localStorage.getItem('cf_gh_token');
  if (!token) throw new Error('التوكن مفقود — سجل دخول من جديد');

  const apiUrl = `https://api.github.com/repos/${GITHUB_CONFIG.owner}/${GITHUB_CONFIG.repo}/contents/${path}`;

  // ترميز UTF-8 آمن لكل المتصفحات (بدل btoa(unescape(...)))
  function toBase64(str) {
    const bytes = new TextEncoder().encode(str);
    let binary = '';
    for (let i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  }

  // 1) جلب SHA الحالي
  let sha = null;
  try {
    const getRes = await fetch(apiUrl + '?ref=' + GITHUB_CONFIG.branch + '&_t=' + Date.now(), {
      headers: { 'Authorization': 'token ' + token }
    });
    if (getRes.ok) {
      const data = await getRes.json();
      sha = data.sha;
    }
  } catch (e) {
    // الملف جديد
  }

  // 2) رفع الملف
  const body = {
    message: message || 'تحديث',
    content: toBase64(content),
    branch: GITHUB_CONFIG.branch
  };
  if (sha) body.sha = sha;

  const putRes = await fetch(apiUrl, {
    method: 'PUT',
    headers: {
      'Authorization': 'token ' + token,
      'Content-Type': 'application/json',
      'Accept': 'application/vnd.github.v3+json'
    },
    body: JSON.stringify(body)
  });

  if (!putRes.ok) {
    const err = await putRes.json().catch(() => ({}));
    throw new Error(err.message || ('فشل الرفع (كود ' + putRes.status + ')'));
  }
  return putRes.json();
}

// ============================================
// 6) عرض المنتجات
// ============================================
function renderProducts() {
  const list = $('productsList');
  const count = $('productsCount');
  if (count) count.textContent = products.length;
  if (!list) return;

  if (products.length === 0) {
    list.innerHTML = '<p style="color:#666">لا توجد منتجات بعد</p>';
    return;
  }

  list.innerHTML = products.map((p, i) => `
    <div class="product-row">
      <img src="${p.image || 'https://via.placeholder.com/60'}" alt="">
      <div class="info">
        <h3>${p.name || 'بدون اسم'}</h3>
        <p>${p.price || 0} ${settings.currency || 'ل.س'} — ${p.category || ''}</p>
      </div>
      <div class="actions">
        <button class="btn-secondary" onclick="editProduct(${i})">✏️</button>
        <button class="btn-danger" onclick="deleteProduct(${i})">🗑️</button>
      </div>
    </div>
  `).join('');
}

// ============================================
// 7) المودال
// ============================================
function openModal() {
  const modal = $('productModal');
  modal.classList.remove('hidden');
  modal.style.display = 'flex';
}

function closeModal() {
  const modal = $('productModal');
  modal.classList.add('hidden');
  modal.style.display = 'none';
}

// ============================================
// 8) إضافة / تعديل / حذف منتج
// ============================================
function resetProductForm() {
  $('productId').value = '';
  $('productName').value = '';
  $('productPrice').value = '';
  $('productOldPrice').value = '';
  $('productDesc').value = '';
  $('productSizes').value = '';
  $('productColors').value = '';
  $('productImage').value = '';
  $('imagePreview').innerHTML = '';
  currentImageBase64 = null;
  $('modalTitle').textContent = 'إضافة منتج جديد';
}

window.editProduct = function(index) {
  const p = products[index];
  resetProductForm();
  $('productId').value = index;
  $('productName').value = p.name || '';
  $('productPrice').value = p.price || '';
  $('productOldPrice').value = p.oldPrice || '';
  $('productDesc').value = p.description || '';
  $('productSizes').value = (p.sizes || []).join(', ');
  $('productColors').value = (p.colors || []).join(', ');
  $('productCategory').value = p.category || '';
  $('modalTitle').textContent = 'تعديل المنتج';
  if (p.image) {
    $('imagePreview').innerHTML = `<img src="${p.image}" alt="">`;
    currentImageBase64 = p.image;
  }
  openModal();
};

window.deleteProduct = async function(index) {
  if (!confirm('هل تريد حذف هذا المنتج؟')) return;
  products.splice(index, 1);
  try {
    await publishFileToGithub('products.json', JSON.stringify(products, null, 2), 'حذف منتج');
    renderProducts();
    showToast('تم حذف المنتج ✅', 'success');
  } catch (e) {
    showToast('خطأ: ' + e.message, 'error');
  }
};

async function saveProduct() {
  const btn = $('saveProductBtn');
  const statusMsg = $('statusMessageModal');

  btn.disabled = true;
  btn.textContent = '⏳ جاري النشر...';
  if (statusMsg) statusMsg.textContent = '';

  try {
    const id = $('productId').value;
    const name = $('productName').value.trim();

    if (!name) {
      showToast('⚠️ الرجاء إدخال اسم المنتج', 'error');
      btn.disabled = false;
      btn.textContent = '🚀 نشر المنتج';
      return;
    }

    const sizes = $('productSizes').value.split(',').map(s => s.trim()).filter(Boolean);
    const colors = $('productColors').value.split(',').map(s => s.trim()).filter(Boolean);

    const product = {
      name: name,
      price: Number($('productPrice').value) || 0,
      oldPrice: Number($('productOldPrice').value) || 0,
      category: $('productCategory').value || 'عام',
      description: $('productDesc').value.trim(),
      sizes,
      colors,
      image: currentImageBase64 || ''
    };

    if (id !== '') {
      products[Number(id)] = product;
    } else {
      products.push(product);
    }

    if (statusMsg) statusMsg.textContent = '⏳ جاري الرفع إلى GitHub...';

    await publishFileToGithub(
      'products.json',
      JSON.stringify(products, null, 2),
      'تحديث المنتجات من الأدمن'
    );

    renderProducts();
    closeModal();
    showToast('✅ تم نشر المنتج بنجاح!', 'success');
  } catch (e) {
    console.error('خطأ:', e);
    showToast('❌ خطأ: ' + (e.message || e), 'error');
    if (statusMsg) statusMsg.textContent = '❌ ' + (e.message || e);
  } finally {
    btn.disabled = false;
    btn.textContent = '🚀 نشر المنتج';
  }
}

// ============================================
// 9) رفع الصورة
// ============================================
function handleImageUpload(file) {
  const reader = new FileReader();
  reader.onload = function(e) {
    currentImageBase64 = e.target.result;
    $('imagePreview').innerHTML = `<img src="${currentImageBase64}" alt="">`;
  };
  reader.readAsDataURL(file);
}

// ============================================
// 10) Toast
// ============================================
function showToast(msg, type = '') {
  const toast = document.createElement('div');
  toast.className = 'toast ' + type;
  toast.textContent = msg;
  document.body.appendChild(toast);
  setTimeout(() => toast.classList.add('show'), 100);
  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

// ============================================
// 11) التهيئة
// ============================================
document.addEventListener('DOMContentLoaded', () => {
  initLogin();

  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const tab = btn.dataset.tab;
      ['settings', 'products', 'addProduct'].forEach(t => {
        const el = $('tab-' + t);
        if (el) el.classList.toggle('hidden', t !== tab);
      });
    });
  });

  $('saveSettingsBtn')?.addEventListener('click', saveSettings);

  $('addProductBtn')?.addEventListener('click', () => {
    resetProductForm();
    openModal();
  });

  $('saveProductBtn')?.addEventListener('click', saveProduct);

  $('cancelProductBtn')?.addEventListener('click', closeModal);

  $('productImage')?.addEventListener('change', (e) => {
    if (e.target.files[0]) handleImageUpload(e.target.files[0]);
  });

  const categorySelect = $('productCategory');
  if (categorySelect && categorySelect.options.length === 0) {
    ['ملابس', 'إكسسوارات', 'ساعات', 'هدايا'].forEach(cat => {
      const opt = document.createElement('option');
      opt.value = cat;
      opt.textContent = cat;
      categorySelect.appendChild(opt);
    });
  }
});
  
  const token = $("ghToken").value.trim();

  if (user !== STORE_CONFIG.adminUser || pass !== STORE_CONFIG.adminPassword) {
    $("loginError").style.display = "block";
    return;
  }

  if (token) {
    localStorage.setItem("cf_gh_token", token);
  }

  $("loginError").style.display = "none";
  $("loginBox").style.display = "none";
  $("adminPanel").style.display = "block";
  await fetchFromGitHub();
});

// ─── تسجيل الخروج ───────────────────────────
$("logoutBtn").addEventListener("click", () => {
  $("adminPanel").style.display = "none";
  $("loginBox").style.display = "block";
  $("adminPass").value = "";
  $("ghToken").value = "";
});

// ─── التبويبات ──────────────────────────────
document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".tab-content").forEach((c) => c.classList.remove("active"));
    btn.classList.add("active");
    $("tab-" + btn.dataset.tab).classList.add("active");
  });
});

// ─── جلب البيانات من GitHub ─────────────────
async function fetchFromGitHub() {
  try {
    // جلب المنتجات
    const prodRes = await fetch(
      `https://raw.githubusercontent.com/${GITHUB_CONFIG.owner}/${GITHUB_CONFIG.repo}/${GITHUB_CONFIG.branch}/${GITHUB_CONFIG.productsPath}?t=${Date.now()}`
    );
    if (prodRes.ok) {
      products = await prodRes.json();
    } else {
      products = DEFAULT_PRODUCTS.slice();
    }

    // جلب الإعدادات
    try {
      const setRes = await fetch(
        `https://raw.githubusercontent.com/${GITHUB_CONFIG.owner}/${GITHUB_CONFIG.repo}/${GITHUB_CONFIG.branch}/settings.json?t=${Date.now()}`
      );
      if (setRes.ok) {
        settings = await setRes.json();
      } else {
        settings = { ...STORE_CONFIG };
      }
    } catch {
      settings = { ...STORE_CONFIG };
    }

    renderProducts();
    fillSettingsForm();
    showStatus("✅ تم تحميل البيانات", "success");
  } catch (err) {
    console.error(err);
    products = DEFAULT_PRODUCTS.slice();
    renderProducts();
    showStatus("⚠️ تعذر التحميل — تم استخدام البيانات الافتراضية", "error");
  }
}

// ─── عرض المنتجات ───────────────────────────
function renderProducts() {
  const list = $("productsList");
  list.innerHTML = "";
  $("productsCount").textContent = `(${products.length} منتج)`;

  if (products.length === 0) {
    list.innerHTML = '<p style="text-align:center;color:#888;">لا توجد منتجات بعد</p>';
    return;
  }

  products.forEach((p, idx) => {
    const card = document.createElement("div");
    card.className = "product-card";
    card.innerHTML = `
      <img src="${p.image}" alt="${p.name}" onerror="this.src='https://picsum.photos/seed/placeholder/400/500'">
      <div class="product-info">
        <h3>${p.name}</h3>
        <p class="price">${p.price.toLocaleString()} ${STORE_CONFIG.currency}</p>
        <p class="category">${p.category}</p>
      </div>
      <div class="product-actions">
        <button class="admin-btn btn-secondary" onclick="editProduct(${idx})">✏️ تعديل</button>
        <button class="admin-btn btn-danger" onclick="deleteProduct(${idx})">🗑️ حذف</button>
      </div>
    `;
    list.appendChild(card);
  });
}

// ─── ملء نموذج الإعدادات ────────────────────
function fillSettingsForm() {
  $("settingStoreName").value = settings.storeName || STORE_CONFIG.storeName;
  $("settingWhatsapp").value = settings.whatsapp || STORE_CONFIG.whatsapp;
  $("settingCurrency").value = settings.currency || STORE_CONFIG.currency;
  $("settingFreeShipping").value = settings.freeShippingThreshold || STORE_CONFIG.freeShippingThreshold;
  $("settingShippingCost").value = settings.shippingCost || STORE_CONFIG.shippingCost;
  $("settingAnnouncement").value = settings.announcement || STORE_CONFIG.announcement;
}

// ─── حفظ الإعدادات ──────────────────────────
$("saveSettingsBtn").addEventListener("click", async () => {
  const token = localStorage.getItem("cf_gh_token");
  if (!token) {
    showStatus("❌ التوكن غير موجود — أعد تسجيل الدخول", "error");
    return;
  }

  settings = {
    storeName: $("settingStoreName").value.trim(),
    whatsapp: $("settingWhatsapp").value.trim(),
    currency: $("settingCurrency").value.trim(),
    freeShippingThreshold: Number($("settingFreeShipping").value),
    shippingCost: Number($("settingShippingCost").value),
    announcement: $("settingAnnouncement").value.trim()
  };

  try {
    showStatus("⏳ جاري حفظ الإعدادات...", "info");
    await publishFileToGitHub("settings.json", JSON.stringify(settings, null, 2), "تحديث الإعدادات");
    showStatus("✅ تم حفظ الإعدادات", "success");
  } catch (err) {
    console.error(err);
    showStatus("❌ فشل الحفظ: " + err.message, "error");
  }
});

// ─── فتح نافذة منتج جديد ────────────────────
$("addProductBtn").addEventListener("click", () => {
  $("modalTitle").textContent = "➕ منتج جديد";
  $("productId").value = "";
  $("productName").value = "";
  $("productPrice").value = "";
  $("productOldPrice").value = "";
  $("productDesc").value = "";
  $("productSizes").value = "";
  $("productColors").value = "";
  $("productImage").value = "";
  $("imagePreview").innerHTML = "";
  currentImageBase64 = null;
  fillCategorySelect();
  $("productModal").style.display = "flex";
});

// ─── ملء قائمة الفئات ───────────────────────
function fillCategorySelect() {
  const sel = $("productCategory");
  sel.innerHTML = "";
  CATEGORIES.forEach((c) => {
    const opt = document.createElement("option");
    opt.value = c.id;
    opt.textContent = `${c.icon} ${c.name}`;
    sel.appendChild(opt);
  });
}

// ─── إغلاق النافذة ──────────────────────────
$("cancelProductBtn").addEventListener("click", () => {
  $("productModal").style.display = "none";
});

// ─── معاينة الصورة ──────────────────────────
$("productImage").addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (ev) => {
    currentImageBase64 = ev.target.result;
    currentImageExt = file.name.split(".").pop().toLowerCase();
    $("imagePreview").innerHTML = `<img src="${currentImageBase64}" style="max-width:150px;border-radius:8px;margin-top:8px;">`;
  };
  reader.readAsDataURL(file);
});

// ─── نشر المنتج ─────────────────────────────
$("saveProductBtn").addEventListener("click", async () => {
  const token = localStorage.getItem("cf_gh_token");
  if (!token) {
    showStatus("❌ التوكن غير موجود — أعد تسجيل الدخول", "error");
    return;
  }

  const name = $("productName").value.trim();
  const price = Number($("productPrice").value);
  const oldPrice = Number($("productOldPrice").value) || 0;
  const category = $("productCategory").value;
  const desc = $("productDesc").value.trim();
  const sizes = $("productSizes").value.split(",").map(s => s.trim()).filter(Boolean);
  const colors = $("productColors").value.split(",").map(c => c.trim()).filter(Boolean);

  if (!name || !price) {
    showStatus("❌ الاسم والسعر مطلوبان", "error");
    return;
  }

  try {
    let imageUrl = "https://picsum.photos/seed/" + Date.now() + "/400/500";

    // رفع الصورة أولاً
    if (currentImageBase64) {
      showStatus("⏳ جاري رفع الصورة إلى GitHub...", "info");
      imageUrl = await publishImageToGitHub(currentImageBase64, currentImageExt);
    }

    // تجهيز المنتج
    const id = $("productId").value ? Number($("productId").value) : Date.now();
    const product = {
      id,
      name,
      price,
      oldPrice,
      category,
      image: imageUrl,
      desc,
      rating: 4.5,
      reviews: 0,
      sizes,
      colors
    };

    // تحديث القائمة
    const existingIdx = products.findIndex(p => p.id === id);
    if (existingIdx >= 0) {
      products[existingIdx] = product;
    } else {
      products.push(product);
    }

    showStatus("⏳ جاري الرفع إلى GitHub...", "info");
    await publishFileToGitHub("products.json", JSON.stringify(products, null, 2), "تحديث المنتجات");

    $("productModal").style.display = "none";
    renderProducts();
    showStatus("✅ تم نشر المنتج على الموقع!", "success");
  } catch (err) {
    console.error(err);
    showStatus("❌ فشل النشر: " + err.message, "error");
  }
});

// ─── تعديل منتج ─────────────────────────────
function editProduct(idx) {
  const p = products[idx];
  $("modalTitle").textContent = "✏️ تعديل منتج";
  $("productId").value = p.id;
  $("productName").value = p.name;
  $("productPrice").value = p.price;
  $("productOldPrice").value = p.oldPrice || "";
  $("productDesc").value = p.desc || "";
  $("productSizes").value = (p.sizes || []).join(",");
  $("productColors").value = (p.colors || []).join(",");
  $("productImage").value = "";
  $("imagePreview").innerHTML = `<img src="${p.image}" style="max-width:150px;border-radius:8px;margin-top:8px;">`;
  currentImageBase64 = null;
  fillCategorySelect();
  $("productCategory").value = p.category;
  $("productModal").style.display = "flex";
}

// ─── حذف منتج ───────────────────────────────
async function deleteProduct(idx) {
  if (!confirm("هل أنت متأكد من حذف هذا المنتج؟")) return;

  const token = localStorage.getItem("cf_gh_token");
  if (!token) {
    showStatus("❌ التوكن غير موجود — أعد تسجيل الدخول", "error");
    return;
  }

  products.splice(idx, 1);
  try {
    showStatus("⏳ جاري الحذف...", "info");
    await publishFileToGitHub("products.json", JSON.stringify(products, null, 2), "حذف منتج");
    renderProducts();
    showStatus("✅ تم حذف المنتج", "success");
  } catch (err) {
    console.error(err);
    showStatus("❌ فشل الحذف: " + err.message, "error");
  }
}

// ─── نشر ملف إلى GitHub ─────────────────────
async function publishFileToGitHub(path, content, message) {
  const token = localStorage.getItem("cf_gh_token");
  if (!token) throw new Error("التوكن غير موجود — أعد تسجيل الدخول");

  const url = `https://api.github.com/repos/${GITHUB_CONFIG.owner}/${GITHUB_CONFIG.repo}/contents/${path}`;

  // جلب SHA الحالي
  let sha = null;
  try {
    const res = await fetch(url + `?ref=${GITHUB_CONFIG.branch}`, {
      headers: { Authorization: `token ${token}` }
    });
    if (res.ok) {
      const data = await res.json();
      sha = data.sha;
    }
  } catch {}

  // رفع
  const body = {
    message,
    content: btoa(unescape(encodeURIComponent(content))),
    branch: GITHUB_CONFIG.branch
  };
  if (sha) body.sha = sha;

  const res = await fetch(url, {
    method: "PUT",
    headers: {
      Authorization: `token ${token}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(body)
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || "فشل الرفع إلى GitHub");
  }
  return await res.json();
}

// ─── نشر صورة إلى GitHub ────────────────────
async function publishImageToGitHub(base64Data, ext = "png") {
  const token = localStorage.getItem("cf_gh_token");
  if (!token) throw new Error("التوكن غير موجود — أعد تسجيل الدخول");

  const filename = `product-${Date.now()}.${ext}`;
  const path = `${GITHUB_CONFIG.imagesPath}/${filename}`;
  const url = `https://api.github.com/repos/${GITHUB_CONFIG.owner}/${GITHUB_CONFIG.repo}/contents/${path}`;

  const base64 = base64Data.split(",")[1] || base64Data;

  const res = await fetch(url, {
    method: "PUT",
    headers: {
      Authorization: `token ${token}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      message: `رفع صورة ${filename}`,
      content: base64,
      branch: GITHUB_CONFIG.branch
    })
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || "فشل رفع الصورة");
  }

  // رابط الصورة عبر raw.githubusercontent
  return `https://raw.githubusercontent.com/${GITHUB_CONFIG.owner}/${GITHUB_CONFIG.repo}/${GITHUB_CONFIG.branch}/${path}`;
}

// ─── رسائل الحالة ───────────────────────────
function showStatus(msg, type = "info") {
  const el = $("statusMessage");
  el.textContent = msg;
  el.className = "status-message " + type;
  el.style.display = "block";
  if (type === "success") {
    setTimeout(() => { el.style.display = "none"; }, 4000);
  }
}

// ─── جعل الدوال متاحة للنقر ─────────────────
window.editProduct = editProduct;
window.deleteProduct = deleteProduct;

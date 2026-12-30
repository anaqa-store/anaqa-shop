// ============================================
// admin.js — لوحة تحكم أناقة (نسخة نهائية كاملة)
// ============================================

const $ = (id) => document.getElementById(id);

let products = [];
let settings = {};
let currentImageBase64 = null;

// ============================================
// 1) تسجيل الدخول
// ============================================
function initLogin() {
  const savedToken = localStorage.getItem('cf_gh_token');
  if (savedToken && $('ghToken')) $('ghToken').value = savedToken;

  $('loginBtn').addEventListener('click', async () => {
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
    const s = await fetch('settings.json?t=' + Date.now());
    if (s.ok) {
      settings = await s.json();
      fillSettingsForm(settings);
    }
    const p = await fetch('products.json?t=' + Date.now());
    if (p.ok) {
      products = await p.json();
      renderProducts();
    }
  } catch (e) {
    console.error(e);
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
    await publishFileToGithub('settings.json', JSON.stringify(newSettings, null, 2), 'تحديث الإعدادات');
    settings = newSettings;
    status.className = 'success';
    status.textContent = '✅ تم حفظ الإعدادات بنجاح!';
    showToast('✅ تم الحفظ', 'success');
  } catch (e) {
    status.className = 'error';
    status.textContent = '❌ خطأ: ' + (e.message || e);
    showToast('❌ ' + (e.message || e), 'error');
  } finally {
    btn.disabled = false;
    btn.textContent = '💾 حفظ ونشر الإعدادات';
  }
}

// ============================================
// 5) النشر إلى GitHub
// ============================================
async function publishFileToGithub(path, content, message) {
  const token = localStorage.getItem('cf_gh_token');
  if (!token) throw new Error('التوكن مفقود');

  const apiUrl = `https://api.github.com/repos/${GITHUB_CONFIG.owner}/${GITHUB_CONFIG.repo}/contents/${path}`;

  function toBase64(str) {
    const bytes = new TextEncoder().encode(str);
    let binary = '';
    for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
    return btoa(binary);
  }

  let sha = null;
  try {
    const getRes = await fetch(apiUrl + '?ref=' + GITHUB_CONFIG.branch + '&_t=' + Date.now(), {
      headers: { 'Authorization': 'token ' + token }
    });
    if (getRes.ok) sha = (await getRes.json()).sha;
  } catch (e) {}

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
    throw new Error(err.message || 'فشل الرفع (كود ' + putRes.status + ')');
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
      <img src="${p.image || ''}" alt="">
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
  const m = $('productModal');
  m.classList.remove('hidden');
  m.style.display = 'flex';
}

function closeModal() {
  const m = $('productModal');
  m.classList.add('hidden');
  m.style.display = 'none';
}

// ============================================
// 8) إضافة / تعديل / حذف منتج
// ============================================
function resetProductForm() {
  ['productId','productName','productPrice','productOldPrice','productDesc','productSizes','productColors'].forEach(id => {
    if ($(id)) $(id).value = '';
  });
  if ($('productImage')) $('productImage').value = '';
  if ($('imagePreview')) $('imagePreview').innerHTML = '';
  currentImageBase64 = null;
  if ($('modalTitle')) $('modalTitle').textContent = 'إضافة منتج جديد';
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
  if (!confirm('حذف المنتج؟')) return;
  products.splice(index, 1);
  try {
    await publishFileToGithub('products.json', JSON.stringify(products, null, 2), 'حذف منتج');
    renderProducts();
    showToast('تم الحذف ✅', 'success');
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
      showToast('⚠️ أدخل اسم المنتج', 'error');
      btn.disabled = false;
      btn.textContent = '🚀 نشر المنتج';
      return;
    }

    const product = {
      name,
      price: Number($('productPrice').value) || 0,
      oldPrice: Number($('productOldPrice').value) || 0,
      category: $('productCategory').value || 'عام',
      description: $('productDesc').value.trim(),
      sizes: $('productSizes').value.split(',').map(s => s.trim()).filter(Boolean),
      colors: $('productColors').value.split(',').map(s => s.trim()).filter(Boolean),
      image: currentImageBase64 || ''
    };

    if (id !== '') products[Number(id)] = product;
    else products.push(product);

    await publishFileToGithub('products.json', JSON.stringify(products, null, 2), 'تحديث المنتجات');
    renderProducts();
    closeModal();
    showToast('✅ تم النشر', 'success');
  } catch (e) {
    showToast('❌ ' + (e.message || e), 'error');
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
  reader.onload = e => {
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
function initAll() {
  initLogin();

  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const tab = btn.dataset.tab;
      ['settings','products','addProduct'].forEach(t => {
        const el = $('tab-' + t);
        if (el) el.classList.toggle('hidden', t !== tab);
      });
    });
  });

  $('saveSettingsBtn')?.addEventListener('click', saveSettings);
  $('addProductBtn')?.addEventListener('click', () => { resetProductForm(); openModal(); });
  $('saveProductBtn')?.addEventListener('click', saveProduct);
  $('cancelProductBtn')?.addEventListener('click', closeModal);
  $('productImage')?.addEventListener('change', e => {
    if (e.target.files[0]) handleImageUpload(e.target.files[0]);
  });

  const catSel = $('productCategory');
  if (catSel && catSel.options.length === 0) {
    ['ملابس','إكسسوارات','ساعات','هدايا'].forEach(cat => {
      const o = document.createElement('option');
      o.value = cat; o.textContent = cat;
      catSel.appendChild(o);
    });
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initAll);
} else {
  initAll();
}

// ============================================
// admin.js — لوحة تحكم أناقة (v12)
// مع إحصائيات + تصفير الطلبات
// ============================================

const $ = (id) => document.getElementById(id);
let products = [];
let settings = {};
let currentImages = [];
let currentStock = {};

const MAX_IMAGES = 5;
const MAX_WIDTH = 800;
const JPEG_QUALITY = 0.75;

const API_URL = 'https://anaqa-api.wwwbaseel518.workers.dev';
const ADMIN_TOKEN = 'anaqa-admin-2027';

// ✅ فصل ذكي
function splitList(str) {
  return String(str || '')
    .split(/[,،\s]+/)
    .map(s => s.trim())
    .filter(Boolean);
}

// ✅ تحويل الأرقام العربية إلى إنجليزية
function toEnglishDigits(str) {
  return String(str).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
}

function forceShowPanel() {
  const lb = $('loginBox');
  const ap = $('adminPanel');
  const lo = $('logoutBtn');
  if (lb) { lb.classList.add('hidden'); lb.style.display = 'none'; }
  if (ap) { ap.classList.remove('hidden'); ap.style.display = 'block'; }
  if (lo) lo.classList.remove('hidden');
}

function forceShowLogin() {
  const lb = $('loginBox');
  const ap = $('adminPanel');
  const lo = $('logoutBtn');
  if (lb) { lb.classList.remove('hidden'); lb.style.display = 'block'; }
  if (ap) { ap.classList.add('hidden'); ap.style.display = 'none'; }
  if (lo) lo.classList.add('hidden');
}

async function getLoginCredentials() {
  let user = STORE_CONFIG.adminUser;
  let pass = STORE_CONFIG.adminPassword;
  try {
    const res = await fetch('settings.json?t=' + Date.now());
    if (res.ok) {
      const data = await res.json();
      if (data.adminUser) user = data.adminUser;
      if (data.adminPass) pass = data.adminPass;
    }
  } catch (e) {}
  return { user, pass };
}

async function isTokenValid(token) {
  if (!token) return false;
  try {
    const r = await fetch('https://api.github.com/user', {
      headers: {
        'Authorization': 'token ' + token,
        'User-Agent': 'anaqa-admin'
      }
    });
    return r.ok;
  } catch (e) {
    return false;
  }
}

function initLogin() {
  const savedToken = localStorage.getItem('cf_gh_token');
  if (savedToken && $('ghToken')) $('ghToken').value = savedToken;

  const loginBtn = $('loginBtn');
  if (loginBtn) {
    loginBtn.onclick = async () => {
      const user = $('adminUser').value.trim();
      const pass = $('adminPass').value;
      const token = $('ghToken').value.trim();
      $('loginError').classList.add('hidden');

      if (!token) {
        $('loginError').textContent = 'الرجاء إدخال GitHub Token';
        $('loginError').classList.remove('hidden');
        return;
      }

      const creds = await getLoginCredentials();
      if (user !== creds.user || pass !== creds.pass) {
        $('loginError').textContent = 'بيانات غير صحيحة';
        $('loginError').classList.remove('hidden');
        return;
      }

      const tokenValid = await isTokenValid(token);
      if (!tokenValid) {
        $('loginError').textContent = 'التوكن غير صالح';
        $('loginError').classList.remove('hidden');
        return;
      }

      localStorage.setItem('cf_gh_token', token);
      forceShowPanel();
      await loadAllData();
    };
  }

  const forgotBtn = $('forgotPassLink');
  if (forgotBtn) {
    forgotBtn.onclick = () => {
      const modal = $('forgotPassModal');
      if (modal) modal.classList.remove('hidden');
      const err = $('recoverError');
      if (err) err.style.display = 'none';
      const input = $('recoverToken');
      if (input) {
        input.value = savedToken || '';
        input.focus();
      }
    };
  }

  const recoverBtn = $('recoverLoginBtn');
  if (recoverBtn) {
    recoverBtn.onclick = async () => {
      const token = $('recoverToken').value.trim();
      const err = $('recoverError');
      if (!token) {
        err.textContent = 'الرجاء إدخال التوكن';
        err.style.display = 'block';
        err.style.color = '#e74c3c';
        return;
      }
      err.textContent = '⏳ جاري التحقق...';
      err.style.display = 'block';
      err.style.color = '#f27a1a';
      const valid = await isTokenValid(token);
      if (!valid) {
        err.textContent = '❌ التوكن غير صالح';
        err.style.color = '#e74c3c';
        return;
      }
      localStorage.setItem('cf_gh_token', token);
      $('forgotPassModal').classList.add('hidden');
      forceShowPanel();
      await loadAllData();
    };
  }

  const cancelBtn = $('recoverCancelBtn');
  if (cancelBtn) {
    cancelBtn.onclick = () => { $('forgotPassModal').classList.add('hidden'); };
  }

  const logoutBtn = $('logoutBtn');
  if (logoutBtn) {
    logoutBtn.onclick = () => {
      localStorage.removeItem('cf_gh_token');
      location.reload();
    };
  }
}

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

function fillSettingsForm(s) {
  if ($('settingStoreName')) $('settingStoreName').value = s.storeName || '';
  if ($('settingWhatsapp')) $('settingWhatsapp').value = s.whatsapp || '';
  if ($('settingCurrency')) $('settingCurrency').value = s.currency || '';
  if ($('settingFreeShipping')) $('settingFreeShipping').value = s.freeShippingThreshold || 0;
  if ($('settingShippingCost')) $('settingShippingCost').value = s.shippingCost || 0;
  if ($('settingAnnouncement')) $('settingAnnouncement').value = s.announcement || '';
  if ($('settingAdminUser')) $('settingAdminUser').value = s.adminUser || STORE_CONFIG.adminUser;
  if ($('settingAdminPass')) $('settingAdminPass').value = '';
}

async function saveSettings() {
  const btn = $('saveSettingsBtn');
  const status = $('statusMessage');
  btn.disabled = true;
  btn.textContent = '⏳ جاري الحفظ...';
  status.className = '';
  status.textContent = '';

  const newUser = $('settingAdminUser')?.value.trim();
  const newPass = $('settingAdminPass')?.value.trim();

  const newSettings = {
    storeName: $('settingStoreName').value.trim(),
    whatsapp: $('settingWhatsapp').value.trim(),
    currency: $('settingCurrency').value.trim(),
    freeShippingThreshold: Number($('settingFreeShipping').value) || 0,
    shippingCost: Number($('settingShippingCost').value) || 0,
    announcement: $('settingAnnouncement').value.trim(),
    adminUser: newUser || settings.adminUser || STORE_CONFIG.adminUser,
    adminPass: newPass || settings.adminPass || STORE_CONFIG.adminPassword
  };

  try {
    await publishFileToGithub('settings.json', JSON.stringify(newSettings, null, 2), 'تحديث الإعدادات');
    settings = newSettings;
    if ($('settingAdminPass')) $('settingAdminPass').value = '';
    status.className = 'success';
    status.textContent = '✅ تم حفظ الإعدادات بنجاح!' + (newPass ? ' (كلمة السر تغيرت)' : '');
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

async function uploadImageToGithub(base64Data, fileName) {
  const token = localStorage.getItem('cf_gh_token');
  if (!token) throw new Error('التوكن مفقود');
  const path = `products/${fileName}`;
  const apiUrl = `https://api.github.com/repos/${GITHUB_CONFIG.owner}/${GITHUB_CONFIG.repo}/contents/${path}`;
  const base64Only = base64Data.split(',')[1] || base64Data;
  const body = {
    message: `رفع صورة ${fileName}`,
    content: base64Only,
    branch: GITHUB_CONFIG.branch
  };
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
    throw new Error(err.message || 'فشل رفع الصورة (كود ' + putRes.status + ')');
  }
  return putRes.json();
}

function getFirstImage(p) {
  if (p.images && p.images.length) return p.images[0];
  return p.image || '';
}

function renderProducts() {
  const list = $('productsList');
  const count = $('productsCount');
  if (count) count.textContent = products.length;
  if (!list) return;
  if (products.length === 0) {
    list.innerHTML = '<p style="color:#666">لا توجد منتجات بعد</p>';
    return;
  }
  list.innerHTML = products.map((p, i) => {
    const imgSrc = getFirstImage(p);
    const imgCount = (p.images && p.images.length) || (p.image ? 1 : 0);
    const stockKeys = p.stock ? Object.keys(p.stock).length : 0;
    return `
    <div class="product-row">
      <img src="${imgSrc}" alt="">
      <div class="info">
        <h3>${p.name || 'بدون اسم'} ${imgCount > 1 ? `(${imgCount} صور)` : ''}</h3>
        <p>${p.price || 0} ${settings.currency || 'ل.س'} — ${p.category || ''} ${stockKeys ? `| ${stockKeys} تركيبة` : '| لا stock'}</p>
      </div>
      <div class="actions">
        <button class="btn-secondary" onclick="editProduct(${i})">✏️</button>
        <button class="btn-danger" onclick="deleteProduct(${i})">🗑️</button>
      </div>
    </div>
  `;
  }).join('');
}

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

function getSizesFromInput() {
  return splitList($('productSizes')?.value);
}

function getAllColors() {
  const fromInput = splitList($('productColors')?.value);
  const fromStock = Object.keys(currentStock).map(k => k.split('|')[0]);
  return [...new Set([...fromInput, ...fromStock])].filter(Boolean);
}

function renderStockTable() {
  const container = $('stockTableContainer');
  if (!container) return;

  const sizes = getSizesFromInput();
  const colors = getAllColors();

  if (sizes.length === 0) {
    container.innerHTML = '<p style="color:#999;font-size:12px;">أدخل المقاسات أولاً</p>';
    return;
  }

  if (colors.length === 0) {
    container.innerHTML = '<p style="color:#999;font-size:12px;">أضف الألوان</p>';
    return;
  }

  let html = '<table class="stock-table"><thead><tr><th>اللون</th>';
  sizes.forEach(s => html += `<th>${s}</th>`);
  html += '<th>حذف</th></tr></thead><tbody>';

  colors.forEach(color => {
    html += `<tr><td class="color-cell">${color}</td>`;
    sizes.forEach(size => {
      const key = `${color}|${size}`;
      const qty = toEnglishDigits(currentStock[key] ?? 0);
      html += `<td><input type="text" inputmode="numeric" value="${qty}" dir="ltr" lang="en" style="direction:ltr;text-align:center;width:50px;padding:4px;border:1px solid #ddd;border-radius:4px;font-size:13px;" data-color="${color}" data-size="${size}" oninput="updateStock('${color}', '${size}', this.value)"></td>`;
    });
    html += `<td><button type="button" class="remove-color-btn" onclick="removeColor('${color}')">✕</button></td></tr>`;
  });

  html += '</tbody></table>';
  container.innerHTML = html;
}

window.updateStock = function(color, size, value) {
  const eng = toEnglishDigits(value).replace(/[^0-9]/g, '');
  currentStock[`${color}|${size}`] = Number(eng) || 0;
};

window.removeColor = function(color) {
  if (!confirm(`حذف لون "${color}"؟`)) return;
  Object.keys(currentStock).forEach(key => {
    if (key.startsWith(color + '|')) delete currentStock[key];
  });
  const colors = splitList($('productColors')?.value).filter(c => c !== color);
  if ($('productColors')) $('productColors').value = colors.join(' ');
  renderStockTable();
};

function openColorModal() {
  const modal = $('colorModal');
  if (!modal) return;
  modal.classList.remove('hidden');
  modal.style.display = 'flex';
  if ($('newColorName')) {
    $('newColorName').value = '';
    $('newColorName').focus();
  }

  const sizes = getSizesFromInput();
  const container = $('colorStockInputs');
  if (!container) return;

  if (sizes.length === 0) {
    container.innerHTML = '<p style="color:#999;font-size:12px;">أدخل المقاسات أولاً</p>';
    return;
  }

  container.innerHTML = sizes.map(s => `
    <div>
      <label style="margin-top:0; font-size:12px;">${s}</label>
      <input type="text" inputmode="numeric" id="newStock_${s}" value="5" dir="ltr" lang="en" style="direction:ltr;text-align:center;width:100%;padding:6px;border:1px solid #ddd;border-radius:6px;">
    </div>
  `).join('');
}

function closeColorModal() {
  const modal = $('colorModal');
  if (modal) {
    modal.classList.add('hidden');
    modal.style.display = 'none';
  }
}

function saveColor() {
  const name = $('newColorName')?.value.trim();
  if (!name) { alert('أدخل اسم اللون'); return; }

  const sizes = getSizesFromInput();
  sizes.forEach(s => {
    const key = `${name}|${s}`;
    currentStock[key] = Number(toEnglishDigits($(`newStock_${s}`)?.value).replace(/[^0-9]/g, '')) || 0;
  });

  const colors = splitList($('productColors')?.value);
  if (!colors.includes(name)) {
    colors.push(name);
    if ($('productColors')) $('productColors').value = colors.join(' ');
  }

  closeColorModal();
  renderStockTable();
}

function renderImagePreview() {
  const box = $('imagePreview');
  if (!box) return;
  if (currentImages.length === 0) {
    box.innerHTML = '';
    return;
  }
  box.innerHTML = currentImages.map((src, idx) => `
    <div style="display:inline-block; position:relative; margin:6px; vertical-align:top;">
      <img src="${src}" alt="" style="width:80px; height:80px; object-fit:cover; border-radius:6px; border:1px solid #ddd;">
      <button type="button" onclick="removeImage(${idx})" style="position:absolute; top:-6px; right:-6px; background:#e74c3c; color:#fff; border:none; width:22px; height:22px; border-radius:50%; cursor:pointer; font-size:12px; line-height:1; padding:0;">✕</button>
    </div>
  `).join('');
}

window.removeImage = function(idx) {
  currentImages.splice(idx, 1);
  renderImagePreview();
};

function resetProductForm() {
  ['productId','productName','productPrice','productOldPrice','productDesc','productSizes','productColors'].forEach(id => {
    if ($(id)) $(id).value = '';
  });
  if ($('productImage')) $('productImage').value = '';
  if ($('imagePreview')) $('imagePreview').innerHTML = '';
  currentImages = [];
  currentStock = {};
  if ($('modalTitle')) $('modalTitle').textContent = 'إضافة منتج جديد';
  renderStockTable();
}

window.editProduct = function(index) {
  const p = products[index];
  resetProductForm();
  $('productId').value = index;
  $('productName').value = p.name || '';
  $('productPrice').value = p.price || '';
  $('productOldPrice').value = p.oldPrice || '';
  $('productDesc').value = p.description || '';
  $('productSizes').value = (p.sizes || []).join(' ');
  $('productColors').value = (p.colors || []).join(' ');
  $('productCategory').value = p.category || '';
  $('modalTitle').textContent = 'تعديل المنتج';

  currentStock = {};
  if (p.stock) {
    Object.keys(p.stock).forEach(key => {
      currentStock[key] = Number(toEnglishDigits(p.stock[key])) || 0;
    });
  }

  if (p.images && p.images.length) currentImages = [...p.images];
  else if (p.image) currentImages = [p.image];
  else currentImages = [];
  renderImagePreview();
  renderStockTable();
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
  btn.disabled = true;
  btn.textContent = '⏳ جاري النشر...';

  try {
    const id = $('productId').value;
    const name = $('productName').value.trim();
    if (!name) {
      showToast('⚠️ أدخل اسم المنتج', 'error');
      btn.disabled = false;
      btn.textContent = '🚀 نشر المنتج';
      return;
    }

    const imagePaths = [];
    for (let i = 0; i < currentImages.length; i++) {
      const img = currentImages[i];
      if (img.startsWith('data:')) {
        const fileName = `product-${Date.now()}-${i}.jpg`;
        await uploadImageToGithub(img, fileName);
        imagePaths.push(`products/${fileName}`);
      } else {
        imagePaths.push(img);
      }
    }

    const sizes = splitList($('productSizes').value);
    const colors = getAllColors();

    const finalStock = {};
    colors.forEach(c => {
      sizes.forEach(s => {
        const key = `${c}|${s}`;
        const raw = currentStock[key];
        finalStock[key] = Number(toEnglishDigits(raw).replace(/[^0-9]/g, '')) || 0;
      });
    });

    const product = {
      id: id !== '' ? products[Number(id)]?.id : `p-${Date.now()}`,
      name,
      price: Number(toEnglishDigits($('productPrice').value)) || 0,
      oldPrice: Number(toEnglishDigits($('productOldPrice').value)) || 0,
      category: $('productCategory').value || 'عام',
      description: $('productDesc').value.trim(),
      sizes,
      colors,
      stock: finalStock,
      images: imagePaths,
      image: imagePaths[0] || ''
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

function compressImage(file) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let w = img.width, h = img.height;
        if (w > MAX_WIDTH) {
          h = Math.round((h * MAX_WIDTH) / w);
          w = MAX_WIDTH;
        }
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        canvas.toBlob((blob) => {
          const reader2 = new FileReader();
          reader2.onload = (e2) => resolve(e2.target.result);
          reader2.readAsDataURL(blob);
        }, 'image/jpeg', JPEG_QUALITY);
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });
}

async function handleImagesUpload(files) {
  const remaining = MAX_IMAGES - currentImages.length;
  if (remaining <= 0) {
    showToast('⚠️ الحد الأقصى ' + MAX_IMAGES + ' صور', 'error');
    return;
  }
  const toRead = Array.from(files).slice(0, remaining);
  if (files.length > remaining) {
    showToast('⚠️ تم أخذ أول ' + remaining + ' صور فقط', 'error');
  }
  for (const file of toRead) {
    const compressed = await compressImage(file);
    currentImages.push(compressed);
    renderImagePreview();
  }
}

// ============================================
// ✅ الطلبات + الإحصائيات + تصفير الطلبات
// ============================================

async function loadOrders() {
  try {
    const res = await fetch(`${API_URL}/orders`, {
      headers: { 'Authorization': 'Bearer ' + ADMIN_TOKEN }
    });
    if (!res.ok) throw new Error('فشل جلب الطلبات');
    const orders = await res.json();
    renderOrders(orders);
    updateStats(orders);
  } catch (e) {
    console.error(e);
    showToast('خطأ في جلب الطلبات: ' + e.message, 'error');
  }
}

// ✅ حساب وتحديث الإحصائيات
function updateStats(orders) {
  if (!orders) orders = [];

  const total = orders.length;
  const accepted = orders.filter(o => o.status === 'accepted').length;
  const rejected = orders.filter(o => o.status === 'rejected').length;
  const pending = orders.filter(o => o.status === 'pending').length;

  // إجمالي المبيعات = مجموع total للطلبات المقبولة فقط
  const sales = orders
    .filter(o => o.status === 'accepted')
    .reduce((sum, o) => sum + (Number(o.total) || 0), 0);

  if ($('statTotal')) $('statTotal').textContent = total;
  if ($('statAccepted')) $('statAccepted').textContent = accepted;
  if ($('statRejected')) $('statRejected').textContent = rejected;
  if ($('statPending')) $('statPending').textContent = pending;
  if ($('statSales')) $('statSales').textContent = sales.toLocaleString();
}

// ✅ تصفير الطلبات
async function clearOrders() {
  const total = $('statTotal')?.textContent || '0';
  const confirmMsg = `⚠️ تحذير!\n\nسيتم حذف جميع الطلبات (${total} طلب) نهائياً.\n\nلا يمكن التراجع عن هذه العملية.\n\nالمنتجات والمخزون والإعدادات لن تتأثر.\n\nهل أنت متأكد؟`;

  if (!confirm(confirmMsg)) return;

  const btn = $('clearOrdersBtn');
  if (btn) {
    btn.disabled = true;
    btn.textContent = '⏳ جاري الحذف...';
  }

  try {
    const res = await fetch(`${API_URL}/admin/clear-orders`, {
      method: 'POST',
      headers: { 'Authorization': 'Bearer ' + ADMIN_TOKEN }
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`HTTP ${res.status}: ${errText}`);
    }

    const data = await res.json();
    console.log('Clear orders result:', data);

    showToast(`✅ تم تصفير ${data.cleared || 0} طلب بنجاح`, 'success');

    // تحديث الجدول والإحصائيات
    await loadOrders();
  } catch (e) {
    console.error('Clear orders error:', e);
    showToast('❌ خطأ في التصفير: ' + e.message, 'error');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = '🗑️ تصفير الطلبات';
    }
  }
}

function getStatusText(status) {
  return { pending: '⏳ قيد الانتظار', accepted: '✅ مقبول', rejected: '❌ مرفوض' }[status] || status;
}

function renderOrders(orders) {
  const tbody = $('ordersTableBody');
  const emptyMsg = $('emptyOrdersMsg');
  if (!tbody) return;

  if (!orders || orders.length === 0) {
    tbody.innerHTML = '';
    if (emptyMsg) emptyMsg.style.display = 'block';
    return;
  }
  if (emptyMsg) emptyMsg.style.display = 'none';

  tbody.innerHTML = orders.map((o, index) => `
    <tr>
      <td><strong>${index + 1}</strong></td>
      <td style="font-size:11px;">${(o.createdAt || '').slice(0, 10)}</td>
      <td>${o.customer?.name || '-'}</td>
      <td>${o.customer?.phone || '-'}</td>
      <td style="font-size:11px;">${o.customer?.city || ''} - ${o.customer?.address || ''}</td>
      <td>
        <div class="mini-items">
          ${(o.items || []).map(item => `<p>• ${item.name} (${item.color || ''}/${item.size || ''}) × ${item.qty}</p>`).join('')}
        </div>
      </td>
      <td><strong>${(o.total || 0).toLocaleString()} ل.س</strong></td>
      <td><span class="status-badge status-${o.status}">${getStatusText(o.status)}</span></td>
      <td>
        <div class="actions-cell">
          ${o.status === 'pending' ? `
            <button class="btn-action btn-accept" onclick="acceptOrder('${o.id}')">✅ قبول</button>
            <button class="btn-action btn-reject" onclick="rejectOrder('${o.id}')">❌ رفض</button>
          ` : ''}
          <button class="btn-action btn-whatsapp" onclick="window.open('https://wa.me/${(o.customer?.phone || '').replace(/\\D/g, '')}', '_blank')">📞</button>
        </div>
      </td>
    </tr>
  `).join('');
}

window.acceptOrder = async function(orderId) {
  if (!confirm(`قبول الطلب #${orderId}؟\n\nسيتم إنقاص المخزون تلقائياً`)) return;
  try {
    const res = await fetch(`${API_URL}/orders/${orderId}/accept`, {
      method: 'POST',
      headers: { 'Authorization': 'Bearer ' + ADMIN_TOKEN }
    });
    if (!res.ok) throw new Error('فشل قبول الطلب');
    showToast('✅ تم قبول الطلب', 'success');
    await loadOrders();
    await loadAllData();
  } catch (e) {
    showToast('خطأ: ' + e.message, 'error');
  }
};

window.rejectOrder = async function(orderId) {
  if (!confirm(`رفض الطلب #${orderId}؟`)) return;
  try {
    const res = await fetch(`${API_URL}/orders/${orderId}/reject`, {
      method: 'POST',
      headers: { 'Authorization': 'Bearer ' + ADMIN_TOKEN }
    });
    if (!res.ok) throw new Error('فشل رفض الطلب');
    showToast('❌ تم رفض الطلب', 'success');
    await loadOrders();
  } catch (e) {
    showToast('خطأ: ' + e.message, 'error');
  }
};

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

function initAll() {
  initLogin();

  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.onclick = () => {
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const tab = btn.dataset.tab;
      ['settings','products','addProduct','orders'].forEach(t => {
        const el = $('tab-' + t);
        if (el) el.classList.toggle('hidden', t !== tab);
      });
      if (tab === 'orders') loadOrders();
    };
  });

  if ($('saveSettingsBtn')) $('saveSettingsBtn').onclick = saveSettings;
  if ($('addProductBtn')) $('addProductBtn').onclick = () => { resetProductForm(); openModal(); };
  if ($('saveProductBtn')) $('saveProductBtn').onclick = saveProduct;
  if ($('cancelProductBtn')) $('cancelProductBtn').onclick = closeModal;

  // ✅ ربط زر تصفير الطلبات
  if ($('clearOrdersBtn')) $('clearOrdersBtn').onclick = clearOrders;

  if ($('productSizes')) {
    $('productSizes').oninput = renderStockTable;
  }
  if ($('productColors')) {
    $('productColors').oninput = renderStockTable;
  }
  if ($('addColorBtn')) $('addColorBtn').onclick = openColorModal;
  if ($('saveColorBtn')) $('saveColorBtn').onclick = saveColor;
  if ($('cancelColorBtn')) $('cancelColorBtn').onclick = closeColorModal;

  if ($('productImage')) {
    $('productImage').multiple = true;
    $('productImage').onchange = e => {
      if (e.target.files && e.target.files.length) {
        handleImagesUpload(e.target.files);
        e.target.value = '';
      }
    };
  }

  const catSel = $('productCategory');
  if (catSel && catSel.options.length === 0) {
    ['رجالي','نسائي','لانجري','أطفال','بيبي','إكسسوارات','إضافات'].forEach(cat => {
      const o = document.createElement('option');
      o.value = cat; o.textContent = cat;
      catSel.appendChild(o);
    });
  }

  if (localStorage.getItem('cf_gh_token')) {
    forceShowPanel();
    loadAllData();
  } else {
    forceShowLogin();
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initAll);
} else {
  initAll();
}
window.addEventListener('load', () => setTimeout(initAll, 500));

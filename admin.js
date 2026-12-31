// ============================================
// admin.js — لوحة تحكم أناقة (نسيت كلمة السر منفصل)
// ============================================

const $ = (id) => document.getElementById(id);
let products = [];
let settings = {};
let currentImages = [];

const MAX_IMAGES = 5;
const MAX_WIDTH = 800;
const JPEG_QUALITY = 0.75;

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

// ✅ قراءة بيانات الدخول من settings.json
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

// ✅ التحقق من صحة التوكن مع GitHub
async function isTokenValid(token) {
  if (!token) return false;
  try {
    const r = await fetch('https://api.github.com/user', {
      headers: { 'Authorization': 'token ' + token }
    });
    return r.ok;
  } catch (e) {
    return false;
  }
}

function initLogin() {
  const savedToken = localStorage.getItem('cf_gh_token');
  if (savedToken && $('ghToken')) $('ghToken').value = savedToken;

  // ✅ الدخول العادي: لازم user + pass + token صح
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

      // 1) تحقق من user + pass
      const creds = await getLoginCredentials();
      if (user !== creds.user || pass !== creds.pass) {
        $('loginError').textContent = 'بيانات غير صحيحة';
        $('loginError').classList.remove('hidden');
        return;
      }

      // 2) تحقق من التوكن مع GitHub
      const tokenValid = await isTokenValid(token);
      if (!tokenValid) {
        $('loginError').textContent = 'التوكن غير صالح';
        $('loginError').classList.remove('hidden');
        return;
      }

      // ✅ كل شيء صح → دخول
      localStorage.setItem('cf_gh_token', token);
      forceShowPanel();
      await loadAllData();
    };
  }

  // ✅ زر نسيت كلمة السر → فتح نافذة التوكن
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

  // ✅ دخول بالتوكن فقط (من نافذة نسيت كلمة السر)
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

      // ✅ توكن صحيح → دخول مباشر
      localStorage.setItem('cf_gh_token', token);
      $('forgotPassModal').classList.add('hidden');
      forceShowPanel();
      await loadAllData();
    };
  }

  // ✅ إلغاء
  const cancelBtn = $('recoverCancelBtn');
  if (cancelBtn) {
    cancelBtn.onclick = () => {
      $('forgotPassModal').classList.add('hidden');
    };
  }

  // ✅ خروج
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
    return `
    <div class="product-row">
      <img src="${imgSrc}" alt="">
      <div class="info">
        <h3>${p.name || 'بدون اسم'} ${imgCount > 1 ? `(${imgCount} صور)` : ''}</h3>
        <p>${p.price || 0} ${settings.currency || 'ل.س'} — ${p.category || ''}</p>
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
  if (p.images && p.images.length) currentImages = [...p.images];
  else if (p.image) currentImages = [p.image];
  else currentImages = [];
  renderImagePreview();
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

    const product = {
      name,
      price: Number($('productPrice').value) || 0,
      oldPrice: Number($('productOldPrice').value) || 0,
      category: $('productCategory').value || 'عام',
      description: $('productDesc').value.trim(),
      sizes: $('productSizes').value.split(',').map(s => s.trim()).filter(Boolean),
      colors: $('productColors').value.split(',').map(s => s.trim()).filter(Boolean),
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
    showToast('⚠️ تم أخذ أول ' + remaining + ' صور فقط (الحد ' + MAX_IMAGES + ')', 'error');
  }
  for (const file of toRead) {
    const compressed = await compressImage(file);
    currentImages.push(compressed);
    renderImagePreview();
  }
}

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
      ['settings','products','addProduct'].forEach(t => {
        const el = $('tab-' + t);
        if (el) el.classList.toggle('hidden', t !== tab);
      });
    };
  });

  if ($('saveSettingsBtn')) $('saveSettingsBtn').onclick = saveSettings;
  if ($('addProductBtn')) $('addProductBtn').onclick = () => { resetProductForm(); openModal(); };
  if ($('saveProductBtn')) $('saveProductBtn').onclick = saveProduct;
  if ($('cancelProductBtn')) $('cancelProductBtn').onclick = closeModal;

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

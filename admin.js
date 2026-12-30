// ═══ الحالة ═══
let products = [];
let settings = {};
let editingId = null;
let currentImage = "";
let isLoading = false;

const $ = id => document.getElementById(id);

function showStatus(msg, type = "success") {
  const el = $("statusMsg");
  el.textContent = msg;
  el.className = "status-msg show " + type;
  setTimeout(() => { el.classList.remove("show"); }, 4000);
}

async function fetchFromGitHub() {
  const { owner, repo, branch, productsPath } = GITHUB_CONFIG;
  const base = `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/`;

  try {
    const [prodRes, setRes] = await Promise.all([
      fetch(base + productsPath + "?t=" + Date.now()),
      fetch(base + "settings.json?t=" + Date.now())
    ]);

    if (prodRes.ok) {
      const data = await prodRes.json();
      if (Array.isArray(data)) products = data;
    }

    if (setRes.ok) {
      settings = await setRes.json();
    } else {
      settings = {
        whatsapp: STORE_CONFIG.whatsapp,
        freeShippingThreshold: STORE_CONFIG.freeShippingThreshold,
        shippingCost: STORE_CONFIG.shippingCost,
        announcement: STORE_CONFIG.announcement
      };
    }

    renderTable();
    showStatus(`✅ تم تحميل ${products.length} منتج من GitHub`, "success");
  } catch (err) {
    console.warn("فشل التحميل:", err);
    products = JSON.parse(localStorage.getItem("cf_products")) || [...DEFAULT_PRODUCTS];
    settings = JSON.parse(localStorage.getItem("cf_settings")) || {
      whatsapp: STORE_CONFIG.whatsapp,
      freeShippingThreshold: STORE_CONFIG.freeShippingThreshold,
      shippingCost: STORE_CONFIG.shippingCost,
      announcement: STORE_CONFIG.announcement
    };
    renderTable();
  }
}

$("loginBtn").addEventListener("click", async () => {
  const user = $("adminUser").value.trim();
  const pass = $("adminPass").value;

  if (user !== STORE_CONFIG.adminUser || pass !== STORE_CONFIG.adminPassword) {
    $("loginError").style.display = "block";
    return;
  }

  $("loginError").style.display = "none";
  $("loginBox").style.display = "none";
  $("adminPanel").classList.add("show");
  await fetchFromGitHub();
});

$("adminPass").addEventListener("keypress", e => {
  if (e.key === "Enter") $("loginBtn").click();
});

$("logoutBtn").addEventListener("click", () => {
  if (confirm("هل تريد تسجيل الخروج؟")) location.reload();
});

CATEGORIES.forEach(c => {
  const opt = document.createElement("option");
  opt.value = c.id;
  opt.textContent = `${c.icon} ${c.name}`;
  $("pCategory").appendChild(opt);
});

function renderTable() {
  if (products.length === 0) {
    $("productsBody").innerHTML = "";
    $("emptyState").style.display = "block";
    return;
  }
  $("emptyState").style.display = "none";
  $("productsBody").innerHTML = products.map(p => {
    const cat = CATEGORIES.find(c => c.id === p.category);
    return `
      <tr>
        <td><img src="${p.image}" alt="${p.name}"></td>
        <td>${p.name}</td>
        <td>${cat ? cat.icon + " " + cat.name : p.category}</td>
        <td>${p.price} ${STORE_CONFIG.currency}</td>
        <td>${p.sizes?.length ? p.sizes.join(", ") : "—"}</td>
        <td>
          <div class="table-actions">
            <button class="admin-btn btn-outline" onclick="editProduct(${p.id})">✏️</button>
            <button class="admin-btn btn-danger" onclick="deleteProduct(${p.id})">🗑️</button>
          </div>
        </td>
      </tr>
    `;
  }).join("");
}

$("settingsBtn").addEventListener("click", () => {
  $("sWhatsapp").value = settings.whatsapp || STORE_CONFIG.whatsapp;
  $("sFreeShip").value = settings.freeShippingThreshold || STORE_CONFIG.freeShippingThreshold;
  $("sShipCost").value = settings.shippingCost || STORE_CONFIG.shippingCost;
  $("sAnnouncement").value = settings.announcement || STORE_CONFIG.announcement;
  $("settingsPanel").classList.add("show");
  $("formPanel").classList.remove("show");
});

$("closeSettingsBtn").addEventListener("click", () => {
  $("settingsPanel").classList.remove("show");
});

$("saveSettingsBtn").addEventListener("click", async () => {
  const token = GITHUB_CONFIG.token;
  if (!token) { showStatus("❌ التوكن غير موجود", "error"); return; }

  settings = {
    whatsapp: $("sWhatsapp").value.trim(),
    freeShippingThreshold: Number($("sFreeShip").value) || 0,
    shippingCost: Number($("sShipCost").value) || 0,
    announcement: $("sAnnouncement").value.trim()
  };

  if (!settings.whatsapp) { alert("الرجاء إدخال رقم الواتساب"); return; }

  showStatus("⏳ جاري حفظ الإعدادات...", "loading");

  try {
    await publishFileToGitHub("settings.json", JSON.stringify(settings, null, 2), "تحديث الإعدادات");
    localStorage.setItem("cf_settings", JSON.stringify(settings));
    showStatus("✅ تم حفظ الإعدادات ونشرها على الموقع!", "success");
    $("settingsPanel").classList.remove("show");
  } catch (err) {
    showStatus(`❌ ${err.message}`, "error");
  }
});

$("addNewBtn").addEventListener("click", () => {
  editingId = null;
  currentImage = "";
  $("formTitle").textContent = "إضافة منتج جديد";
  $("productId").value = "";
  $("pName").value = "";
  $("pCategory").value = CATEGORIES[0].id;
  $("pPrice").value = "";
  $("pOldPrice").value = "";
  $("pDesc").value = "";
  $("pSizes").value = "";
  $("pColors").value = "";
  $("imagePreview").classList.remove("show");
  $("formPanel").classList.add("show");
  $("settingsPanel").classList.remove("show");
  $("pName").focus();
});

window.editProduct = function(id) {
  const p = products.find(x => x.id === id);
  if (!p) return;
  editingId = id;
  currentImage = p.image;
  $("formTitle").textContent = "تعديل المنتج";
  $("productId").value = id;
  $("pName").value = p.name;
  $("pCategory").value = p.category;
  $("pPrice").value = p.price;
  $("pOldPrice").value = p.oldPrice || "";
  $("pDesc").value = p.desc || "";
  $("pSizes").value = (p.sizes || []).join(", ");
  $("pColors").value = (p.colors || []).join(", ");
  if (p.image) {
    $("imagePreview").src = p.image;
    $("imagePreview").classList.add("show");
  }
  $("formPanel").classList.add("show");
  $("settingsPanel").classList.remove("show");
  $("formPanel").scrollIntoView({ behavior: "smooth" });
};

window.deleteProduct = async function(id) {
  if (!confirm("هل تريد حذف هذا المنتج؟")) return;
  products = products.filter(p => p.id !== id);
  localStorage.setItem("cf_products", JSON.stringify(products));
  renderTable();
  await publishAllToGitHub("حذف منتج");
};

$("uploadBox").addEventListener("click", () => $("pImageFile").click());
$("pImageFile").addEventListener("change", e => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = ev => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      const maxW = 600;
      const scale = Math.min(maxW / img.width, 1);
      canvas.width = img.width * scale;
      canvas.height = img.height * scale;
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
      currentImage = canvas.toDataURL("image/jpeg", 0.75);
      $("imagePreview").src = currentImage;
      $("imagePreview").classList.add("show");
    };
    img.src = ev.target.result;
  };
  reader.readAsDataURL(file);
});

async function publishFileToGitHub(path, content, message) {
  const token = GITHUB_CONFIG.token;
  if (!token) throw new Error("التوكن غير موجود");

  const { owner, repo, branch } = GITHUB_CONFIG;
  const api = `https://api.github.com/repos/${owner}/${repo}/contents/${path}`;

  let sha = null;
  const getRes = await fetch(`${api}?ref=${branch}`, {
    headers: { "Authorization": `Bearer ${token}` }
  });
  if (getRes.ok) {
    const getData = await getRes.json();
    sha = getData.sha;
  }

  const encoded = btoa(unescape(encodeURIComponent(content)));
  const body = { message, content: encoded, branch };
  if (sha) body.sha = sha;

  const res = await fetch(api, {
    method: "PUT",
    headers: {
      "Authorization": `Bearer ${token}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(body)
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || "فشل الرفع");
  }
}

async function publishImageToGitHub(base64Data) {
  const token = GITHUB_CONFIG.token;
  if (!token) throw new Error("التوكن غير موجود");

  const { owner, repo, branch, imagesPath } = GITHUB_CONFIG;
  const api = `https://api.github.com/repos/${owner}/${repo}/contents/${imagesPath}`;
  const filename = `img-${Date.now()}.jpg`;
  const base64Content = base64Data.split(",")[1];

  const res = await fetch(`${api}/${filename}`, {
    method: "PUT",
    headers: {
      "Authorization": `Bearer ${token}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      message: `رفع صورة: ${filename}`,
      content: base64Content,
      branch
    })
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || "فشل رفع الصورة");
  }

  return `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${imagesPath}/${filename}`;
}

async function publishProductsToGitHub() {
  await publishFileToGitHub(
    GITHUB_CONFIG.productsPath,
    JSON.stringify(products, null, 2),
    `نشر ${products.length} منتج`
  );
}

async function publishAllToGitHub(reason = "نشر") {
  if (isLoading) return;
  isLoading = true;
  try {
    await publishProductsToGitHub();
    showStatus(`✅ ${reason} — تم النشر على الموقع!`, "success");
  } catch (err) {
    showStatus(`❌ ${err.message}`, "error");
  } finally {
    isLoading = false;
  }
}

$("saveBtn").addEventListener("click", async () => {
  const name = $("pName").value.trim();
  const price = Number($("pPrice").value);
  if (!name || !price) { alert("الرجاء إدخال اسم المنتج والسعر"); return; }

  showStatus("⏳ جاري الرفع إلى GitHub...", "loading");

  try {
    let imageUrl = currentImage || "https://picsum.photos/seed/placeholder/400/500";

    if (currentImage && currentImage.startsWith("data:image")) {
      imageUrl = await publishImageToGitHub(currentImage);
    }

    const product = {
      id: editingId || Date.now(),
      name,
      price,
      oldPrice: Number($("pOldPrice").value) || 0,
      category: $("pCategory").value,
      desc: $("pDesc").value.trim(),
      image: imageUrl,
      sizes: $("pSizes").value.split(",").map(s => s.trim()).filter(Boolean),
      colors: $("pColors").value.split(",").map(c => c.trim()).filter(Boolean),
      rating: 4.5,
      reviews: 0
    };

    if (editingId) {
      const idx = products.findIndex(p => p.id === editingId);
      products[idx] = { ...products[idx], ...product };
    } else {
      products.push(product);
    }

    localStorage.setItem("cf_products", JSON.stringify(products));
    await publishProductsToGitHub();
    renderTable();
    closeForm();
    showStatus("✅ تم نشر المنتج على الموقع!", "success");
  } catch (err) {
    showStatus(`❌ ${err.message}`, "error");
  }
});

$("cancelBtn").addEventListener("click", closeForm);
function closeForm() {
  $("formPanel").classList.remove("show");
  editingId = null;
  currentImage = "";
}

$("refreshBtn").addEventListener("click", () => fetchFromGitHub());

$("resetBtn").addEventListener("click", () => {
  if (!confirm("سيتم حذف المنتجات المحلية فقط (GitHub لا يتأثر)")) return;
  localStorage.removeItem("cf_products");
  products = [...DEFAULT_PRODUCTS];
  renderTable();
  showStatus("تم إعادة التعيين المحلي", "success");
});
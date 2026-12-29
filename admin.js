// ═══ الحالة ═══
let products = [];
let editingId = null;
let currentImage = "";
let isLoading = false;

const $ = id => document.getElementById(id);

// ═══ عرض رسالة الحالة ═══
function showStatus(msg, type = "success") {
  const el = $("statusMsg");
  el.textContent = msg;
  el.className = "status-msg show " + type;
  setTimeout(() => { el.classList.remove("show"); }, 4000);
}

// ═══ جلب المنتجات من GitHub ═══
async function fetchProductsFromGitHub() {
  const { owner, repo, branch, productsPath } = GITHUB_CONFIG;
  const url = `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${productsPath}?t=${Date.now()}`;
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error("لم يتم العثور على products.json");
    const data = await res.json();
    if (Array.isArray(data)) {
      products = data;
      renderTable();
      showStatus(`✅ تم تحميل ${products.length} منتج من GitHub`, "success");
    }
  } catch (err) {
    console.warn("فشل التحميل من GitHub:", err);
    products = JSON.parse(localStorage.getItem("cf_products")) || [...DEFAULT_PRODUCTS];
    renderTable();
  }
}

// ═══ تسجيل الدخول ═══
$("loginBtn").addEventListener("click", async () => {
  const user = $("adminUser").value.trim();
  const pass = $("adminPass").value;
  const token = $("githubToken").value.trim();

  if (user !== "admin" || pass !== STORE_CONFIG.adminPassword) {
    $("loginError").style.display = "block";
    return;
  }

  if (token) {
    localStorage.setItem("cf_gh_token", token);
  }

  $("loginError").style.display = "none";
  $("loginBox").style.display = "none";
  $("adminPanel").classList.add("show");
  await fetchProductsFromGitHub();
});

$("adminPass").addEventListener("keypress", e => {
  if (e.key === "Enter") $("loginBtn").click();
});

// ═══ خروج ═══
$("logoutBtn").addEventListener("click", () => {
  if (confirm("هل تريد تسجيل الخروج؟ (التوكن يبقى محفوظ)")) location.reload();
});

// ═══ قائمة التصنيفات ═══
CATEGORIES.forEach(c => {
  const opt = document.createElement("option");
  opt.value = c.id;
  opt.textContent = `${c.icon} ${c.name}`;
  $("pCategory").appendChild(opt);
});

// ═══ عرض الجدول ═══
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

// ═══ منتج جديد ═══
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
  $("pName").focus();
});

// ═══ تعديل منتج ═══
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
  $("formPanel").scrollIntoView({ behavior: "smooth" });
};

// ═══ حذف منتج ═══
window.deleteProduct = async function(id) {
  if (!confirm("هل تريد حذف هذا المنتج؟")) return;
  products = products.filter(p => p.id !== id);
  localStorage.setItem("cf_products", JSON.stringify(products));
  renderTable();
  await publishAllToGitHub("حذف منتج");
};

// ═══ رفع صورة ═══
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

// ═══ النشر إلى GitHub ═══
async function publishImageToGitHub(base64Data) {
  const token = localStorage.getItem("cf_gh_token");
  if (!token) throw new Error("التوكن غير موجود — أدخله أولاً");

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
  const token = localStorage.getItem("cf_gh_token");
  if (!token) throw new Error("التوكن غير موجود — أدخله أولاً");

  const { owner, repo, branch, productsPath } = GITHUB_CONFIG;
  const api = `https://api.github.com/repos/${owner}/${repo}/contents/${productsPath}`;

  let sha = null;
  const getRes = await fetch(`${api}?ref=${branch}`, {
    headers: { "Authorization": `Bearer ${token}` }
  });
  if (getRes.ok) {
    const getData = await getRes.json();
    sha = getData.sha;
  }

  const content = btoa(unescape(encodeURIComponent(JSON.stringify(products, null, 2))));

  const body = {
    message: `نشر ${products.length} منتج`,
    content,
    branch
  };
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
    throw new Error(err.message || "فشل نشر المنتجات");
  }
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

// ═══ حفظ المنتج + نشر ═══
$("saveBtn").addEventListener("click", async () => {
  const name = $("pName").value.trim();
  const price = Number($("pPrice").value);
  if (!name || !price) {
    alert("الرجاء إدخال اسم المنتج والسعر");
    return;
  }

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

// ═══ إلغاء ═══
$("cancelBtn").addEventListener("click", closeForm);
function closeForm() {
  $("formPanel").classList.remove("show");
  editingId = null;
  currentImage = "";
}

// ═══ تحديث من GitHub ═══
$("refreshBtn").addEventListener("click", () => fetchProductsFromGitHub());

// ═══ إعادة تعيين محلي ═══
$("resetBtn").addEventListener("click", () => {
  if (!confirm("سيتم حذف المنتجات المحلية فقط (GitHub لا يتأثر)")) return;
  localStorage.removeItem("cf_products");
  products = [...DEFAULT_PRODUCTS];
  renderTable();
  showStatus("تم إعادة التعيين المحلي", "success");
});
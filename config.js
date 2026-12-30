// ═══════════════════════════════════════════
// إعدادات متجر أناقة المركزية
// ═══════════════════════════════════════════
const STORE_CONFIG = {
  storeName: "أناقة",
  whatsapp: "+905343283015",
  currency: "ل.س",
  adminUser: "basel1992",              // ← اسم المستخدم الجديد
  adminPassword: "b0534328",      // ← كلمة السر الجديدة
  freeShippingThreshold: 500000,
  shippingCost: 30000,
  announcement: "🚚 توصيل مجاني للطلبات فوق 500,000 ل.س — استبدال خلال 7 أيام"
};

// إعدادات GitHub
const GITHUB_CONFIG = {
  owner: "anaqa-store",
  repo: "anaqa-shop",
  branch: "main",
  productsPath: "products.json",
  imagesPath: "products/",
  token: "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"     // ← التوكن الحقيقي
};

const CATEGORIES = [
  { id: "clothes", name: "ملابس", icon: "👕" },
  { id: "accessories", name: "إكسسوارات", icon: "👜" },
  { id: "watches", name: "ساعات", icon: "⌚" },
  { id: "gifts", name: "هدايا", icon: "🎁" }
];

const DEFAULT_PRODUCTS = [
  { id: 1, name: "تيشيرت قطن أساسي", price: 120000, oldPrice: 150000, category: "clothes", image: "https://picsum.photos/seed/tshirt/400/500", desc: "تيشيرت قطن 100%، مريح.", rating: 4.5, reviews: 12, sizes: ["S","M","L","XL","XXL"], colors: ["أبيض","أسود","أزرق"] },
  { id: 2, name: "جاكيت جينز", price: 350000, oldPrice: 420000, category: "clothes", image: "https://picsum.photos/seed/jacket/400/500", desc: "جاكيت جينز كلاسيكي.", rating: 4.8, reviews: 8, sizes: ["M","L","XL","XXL"], colors: ["أزرق","أسود"] },
  { id: 3, name: "حقيبة يد جلدية", price: 280000, oldPrice: 0, category: "accessories", image: "https://picsum.photos/seed/bag/400/500", desc: "حقيبة يد جلد طبيعي.", rating: 4.3, reviews: 5, sizes: [], colors: ["بني","أسود"] },
  { id: 4, name: "ساعة يد كلاسيكية", price: 450000, oldPrice: 550000, category: "watches", image: "https://picsum.photos/seed/watch/400/500", desc: "ساعة يد بسوار جلد.", rating: 4.7, reviews: 15, sizes: [], colors: ["أسود","فضي"] },
  { id: 5, name: "طقم هدية فاخر", price: 200000, oldPrice: 0, category: "gifts", image: "https://picsum.photos/seed/gift/400/500", desc: "طقم هدية فاخر.", rating: 4.9, reviews: 20, sizes: [], colors: [] },
  { id: 6, name: "نظارة شمسية", price: 180000, oldPrice: 220000, category: "accessories", image: "https://picsum.photos/seed/glasses/400/500", desc: "نظارة شمسية بحماية UV400.", rating: 4.4, reviews: 7, sizes: [], colors: ["أسود","بني"] }
];
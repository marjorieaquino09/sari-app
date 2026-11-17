import { db, auth } from "./firebase-config.js";
import { logoutUser } from "./auth.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";
import {
  collection,
  query,
  where,
  onSnapshot,
  doc,
  getDoc
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

import { initializeDefaultProducts } from "./init-products.js";

const LOW_STOCK_THRESHOLD = 10;

let currentUserId = null;
let selectedCategory = "";
let searchQuery = "";
let rawUserInventory = [];
let mergedProducts = [];

let unsubscribeUserInventory = null;

onAuthStateChanged(auth, async (user) => {
  const isAuthPage = window.location.pathname.endsWith("login.html") ||
                     window.location.pathname.endsWith("signup.html") ||
                     window.location.pathname.endsWith("index.html");

  if (isAuthPage) return;

  if (!user) {
    window.location.href = "login.html";
    return;
  }

  currentUserId = user.uid;

  loadTopbarUserData(user);

  try {
    if (typeof initializeDefaultProducts === "function") {
      await initializeDefaultProducts(currentUserId);
    }
  } catch (seedErr) {
    console.error("Error initializing default products:", seedErr);
  }

  loadProductsRealtime();
});

async function loadTopbarUserData(user) {
  const topbarStoreName = document.getElementById("topbarStoreName");
  const avatarContainer =
    document.getElementById("avatarContainer") ||
    document.getElementById("topbarAvatarContainer");

  if (topbarStoreName) {
    topbarStoreName.style.color = "#ffffff";
    topbarStoreName.style.fontWeight = "700";
  }

  try {
    const userDocRef = doc(db, "users", user.uid);
    const userSnap = await getDoc(userDocRef);

    let storeName = "My Store";
    let profileImg = null;

    if (userSnap.exists()) {
      const data = userSnap.data();
      storeName = data.store_name || data.full_name || "My Store";
      profileImg = data.profile_image || null;
    }

    if (topbarStoreName) {
      topbarStoreName.innerText = storeName;
    }

    if (avatarContainer) {
      if (profileImg) {
        avatarContainer.style.backgroundImage = `url("${profileImg}")`;
        avatarContainer.style.backgroundSize = "cover";
        avatarContainer.style.backgroundPosition = "center";
        avatarContainer.innerHTML = "";
      } else {
        avatarContainer.style.backgroundImage = "";
        avatarContainer.style.backgroundColor = "#ffffff";
        avatarContainer.style.color = "#1b382b";
        avatarContainer.style.display = "flex";
        avatarContainer.style.alignItems = "center";
        avatarContainer.style.justifyContent = "center";
        avatarContainer.style.borderRadius = "50%";
        avatarContainer.style.width = "32px";
        avatarContainer.style.height = "32px";
        avatarContainer.innerHTML = `<i class="fa-solid fa-user"></i>`;
      }
    }
  } catch (error) {
    console.error("Error loading topbar user data:", error);
  }
}

function loadProductsRealtime() {
  if (unsubscribeUserInventory) unsubscribeUserInventory();

  const userInvRef = collection(db, "users", currentUserId, "inventory");
  unsubscribeUserInventory = onSnapshot(userInvRef, (querySnapshot) => {
    rawUserInventory = [];
    querySnapshot.forEach((docSnap) => {
      rawUserInventory.push({ id: docSnap.id, ...docSnap.data() });
    });
    combineAndRenderProducts();
  }, (error) => {
    console.error("Error fetching user inventory:", error);
  });
}

function stockRank(stock) {
  if (stock <= 0) return 0;
  if (stock <= LOW_STOCK_THRESHOLD) return 1;
  return 2;
}

function compareProducts(a, b) {
  const stockA = Number(a.stock || 0);
  const stockB = Number(b.stock || 0);
  const rankA = stockRank(stockA);
  const rankB = stockRank(stockB);

  if (rankA !== rankB) return rankA - rankB;
  if (rankA === 1 && stockA !== stockB) return stockA - stockB;

  return (a.name || "").localeCompare(b.name || "");
}

function combineAndRenderProducts() {
  mergedProducts = rawUserInventory.map((p) => ({
    ...p,
    stock: Number(p.stock ?? p.stock_quantity ?? 0),
    price: Number(p.price || 0),
    image: p.imageUrl || p.image || "default.jpg"
  }));

  mergedProducts.sort(compareProducts);

  renderProducts();
}

function getStockStatus(stock) {
  if (stock <= 0) {
    return { key: "out", label: "Out of Stock" };
  }
  if (stock <= LOW_STOCK_THRESHOLD) {
    return { key: "low", label: "Low Stock" };
  }
  return { key: "in", label: "In Stock" };
}

function renderProducts() {
  const productGrid = document.getElementById("productGrid");
  if (!productGrid) return;

  const filtered = mergedProducts.filter((p) => {
    const matchCategory = !selectedCategory || selectedCategory === "All" || p.category === selectedCategory;
    const matchSearch = !searchQuery ||
      (p.name && p.name.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (p.barcode && String(p.barcode).toLowerCase().includes(searchQuery.toLowerCase()));
    return matchCategory && matchSearch;
  });

  if (filtered.length === 0) {
    productGrid.innerHTML = `<p class="empty-products">Wala pang nahanap na produkto.</p>`;
    return;
  }

  productGrid.innerHTML = filtered.map((p) => {
    const stock = Number(p.stock || 0);
    const status = getStockStatus(stock);

    let imgSource = "uploads/default.jpg";
    if (p.image) {
      if (p.image.startsWith("http") || p.image.startsWith("data:")) {
        imgSource = p.image;
      } else if (p.image.startsWith("uploads/")) {
        imgSource = p.image;
      } else {
        imgSource = `uploads/${p.image}`;
      }
    }

    return `
      <div class="product-card stock-${status.key}">
        <div class="product-card-img-wrap">
          <img src="${imgSource}" alt="${p.name || 'Product'}" onerror="this.onerror=null; this.src='https://via.placeholder.com/150?text=SARI';">
        </div>
        <div class="product-info">
          <div class="product-category">${p.category || 'General'}</div>
          <div class="product-title">${p.name || ''}</div>
          <div class="product-barcode">Barcode: ${p.barcode || 'N/A'}</div>
          <div class="product-price">₱${Number(p.price || 0).toFixed(2)}</div>
        </div>
        <div class="product-bottom-row">
          <span class="stock-badge stock-badge-${status.key}">
            <span class="stock-dot"></span>${status.label}
          </span>
          <span class="product-stock stock-count-${status.key}">${stock} pcs</span>
        </div>
      </div>
    `;
  }).join("");
}

const searchForm = document.getElementById("searchForm");
if (searchForm) {
  searchForm.addEventListener("submit", (e) => {
    e.preventDefault();
    searchQuery = document.getElementById("searchInput").value.trim();
    renderProducts();
  });
}

const searchInput = document.getElementById("searchInput");
if (searchInput) {
  searchInput.addEventListener("input", (e) => {
    searchQuery = e.target.value.trim();
    renderProducts();
  });
}

document.querySelectorAll(".category-pill").forEach((pill) => {
  pill.addEventListener("click", () => {
    document.querySelectorAll(".category-pill").forEach((p) => p.classList.remove("active"));
    pill.classList.add("active");
    selectedCategory = pill.dataset.category || "";
    renderProducts();
  });
});

const logoutBtn = document.getElementById("logoutBtn");
if (logoutBtn) {
  logoutBtn.addEventListener("click", (e) => {
    e.preventDefault();
    logoutUser();
  });
}
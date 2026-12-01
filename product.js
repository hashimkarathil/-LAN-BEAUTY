
/* =========================================
   ÉLAN BEAUTY - PRODUCT PAGE
========================================= */

const KEYS = {
  products: "elan_products_v1",
  cart: "elan_cart_v1",
  settings: "elan_settings_v1"
};

const DEFAULT_SETTINGS = {
  whatsapp: "7736948900"
};

const $ = id => document.getElementById(id);

const money = amount =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0
  }).format(Number(amount) || 0);

const safe = value =>
  String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);

function read(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

function save(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (error) {
    console.error("Storage error:", error);
    showToast("Unable to save changes. Browser storage may be full.");
    return false;
  }
}

let products = [];
let cart = read(KEYS.cart, []);
let settings = read(KEYS.settings, DEFAULT_SETTINGS);

cart = Array.isArray(cart)
  ? cart.map(item => ({
      ...item,
      id: String(item.id),
      qty: Math.max(1, Number(item.qty) || 1)
    }))
  : [];

let quantity = 1;
let selectedCategory = "All";
let searchText = "";
let sortType = "featured";

const productId = new URLSearchParams(location.search).get("id");

/* =========================================
   TOAST MESSAGE
========================================= */

function showToast(message) {
  const toast = $("toast");

  if (!toast) return;

  toast.textContent = message;
  toast.classList.add("show");

  setTimeout(() => {
    toast.classList.remove("show");
  }, 2200);
}

/* =========================================
   NORMALIZE PRODUCT
========================================= */

function normalizeProduct(product) {
  return {
    ...product,
    id: String(product.id),
    name: String(product.name || ""),
    description: String(product.description || ""),
    price: Number(product.price) || 0,
    category: product.category || "Skincare",
    image: product.image || "",
    featured: product.featured === true,
    inStock: product.inStock !== false,
    style: product.style || "",
    badge: product.badge || ""
  };
}

/* =========================================
   LOAD PRODUCTS.JSON
========================================= */

async function loadProducts() {
  try {
    const response = await fetch("products.json", {
      cache: "no-store"
    });

    if (!response.ok) {
      throw new Error("Could not load products.json");
    }

    const data = await response.json();

    const jsonProducts = Array.isArray(data)
      ? data
      : data.products;

    if (!Array.isArray(jsonProducts)) {
      throw new Error("Invalid products.json format");
    }

    const defaults = jsonProducts.map(normalizeProduct);

    const storedProducts = read(KEYS.products, []);

    // Ignore old demo products.
    const validStoredProducts = Array.isArray(storedProducts)
      ? storedProducts
          .filter(product =>
            product &&
            product.id &&
            !/^p[1-8]$/.test(String(product.id))
          )
          .map(normalizeProduct)
      : [];

    // Apply saved admin edits.
    const storedById = new Map(
      validStoredProducts.map(product => [
        product.id,
        product
      ])
    );

    const mergedProducts = defaults.map(product => ({
      ...product,
      ...(storedById.get(product.id) || {})
    }));

    // Include custom admin products.
    const jsonIds = new Set(
      defaults.map(product => product.id)
    );

    const customProducts = validStoredProducts.filter(
      product => !jsonIds.has(product.id)
    );

    products = [...mergedProducts, ...customProducts];

    save(KEYS.products, products);

    // Remove products that no longer exist.
    cart = cart.filter(item =>
      products.some(product => product.id === item.id)
    );

    save(KEYS.cart, cart);

    updateCart();
    updateContactLink();

    if (productId) {
      showDetail();
    } else {
      showListing();
    }

  } catch (error) {
    console.error("Product loading error:", error);

    const grid = $("productGrid");

    if (grid) {
      grid.innerHTML = `
        <p class="empty-state">
          Products could not be loaded.
          Please make sure products.json is uploaded
          in the same folder as product.html.
        </p>
      `;
    }

    if ($("productResultCount")) {
      $("productResultCount").textContent =
        "Unable to load products";
    }

    updateCart();
  }
}

/* =========================================
   PRODUCT IMAGE
========================================= */

function productArtwork(product) {
  return `
    <div class="product-art ${safe(product.style || "")}">
      ${safe(String(product.name || "É").charAt(0))}
    </div>
  `;
}

function productImage(product) {
  if (!product.image) {
    return productArtwork(product);
  }

  return `
    ${productArtwork(product)}

    <img
      src="${safe(product.image)}"
      alt="${safe(product.name)}"
      loading="lazy"
      onerror="this.style.display='none'"
    >
  `;
}

/* =========================================
   STOCK STATUS
========================================= */

function isOutOfStock(product) {
  return product.inStock === false;
}

function stockBadge(product) {
  return isOutOfStock(product)
    ? `<span class="product-badge">OUT OF STOCK</span>`
    : "";
}

/* =========================================
   LISTING VIEW
========================================= */

function showListing() {
  if ($("listingView")) {
    $("listingView").hidden = false;
  }

  if ($("detailView")) {
    $("detailView").hidden = true;
  }

  document.title = "Shop All Products — ÉLAN BEAUTY";

  renderProducts();
}

function renderProducts() {
  const grid = $("productGrid");
  const emptyState = $("emptyState");

  if (!grid) return;

  let filtered = [...products];

  // Category filter.
  if (selectedCategory !== "All") {
    filtered = filtered.filter(product =>
      product.category === selectedCategory
    );
  }

  // Search.
  if (searchText.trim()) {
    const term = searchText.trim().toLowerCase();

    filtered = filtered.filter(product =>
      [
        product.name,
        product.category,
        product.description
      ].some(value =>
        String(value || "").toLowerCase().includes(term)
      )
    );
  }

  // Sorting.
  switch (sortType) {
    case "low":
      filtered.sort((a, b) =>
        Number(a.price) - Number(b.price)
      );
      break;

    case "high":
      filtered.sort((a, b) =>
        Number(b.price) - Number(a.price)
      );
      break;

    case "az":
      filtered.sort((a, b) =>
        String(a.name).localeCompare(String(b.name))
      );
      break;

    case "za":
      filtered.sort((a, b) =>
        String(b.name).localeCompare(String(a.name))
      );
      break;

    case "featured":
    default:
      filtered.sort((a, b) =>
        Number(b.featured === true) -
        Number(a.featured === true)
      );
      break;
  }

  if ($("productResultCount")) {
    $("productResultCount").textContent =
      `${filtered.length} product${filtered.length !== 1 ? "s" : ""} found`;
  }

  if (!filtered.length) {
    grid.innerHTML = "";

    if (emptyState) {
      emptyState.hidden = false;
    }

    return;
  }

  if (emptyState) {
    emptyState.hidden = true;
  }

  grid.innerHTML = filtered.map(product => `
    <article
      class="product-card"
      data-product="${safe(product.id)}"
      tabindex="0"
      role="link"
      aria-label="View ${safe(product.name)}"
    >

      <div class="product-visual ${product.image ? "has-photo" : ""}">

        ${productImage(product)}

        ${
          product.badge && !isOutOfStock(product)
            ? `<span class="product-badge">${safe(product.badge)}</span>`
            : ""
        }

        ${stockBadge(product)}

        ${
          !isOutOfStock(product)
            ? `
              <button
                class="add-to-bag"
                type="button"
                data-add="${safe(product.id)}"
                aria-label="Add ${safe(product.name)} to bag"
                >
                <span>ADD TO BAG</span>
                <span class="bag-arrow">↗</span>
                </button>
            `
            : ""
        }

      </div>

      <div class="product-meta">

        <span class="product-category">
          ${safe(product.category)}
        </span>

        <h3 class="product-name">
          ${safe(product.name)}
        </h3>

        <div class="product-price">
          ${money(product.price)}
        </div>

      </div>

    </article>
  `).join("");
}

/* =========================================
   CATEGORY FILTER
========================================= */

$("categoryFilters")?.addEventListener("click", event => {
  const button = event.target.closest("[data-category]");

  if (!button) return;

  selectedCategory = button.dataset.category;

  $("categoryFilters")
    .querySelectorAll(".filter-chip")
    .forEach(chip => {
      chip.classList.toggle("selected", chip === button);
    });

  renderProducts();
});

/* =========================================
   SEARCH
========================================= */

$("productSearch")?.addEventListener("input", event => {
  searchText = event.target.value || "";
  renderProducts();
});

/* =========================================
   SORT
========================================= */

$("productSort")?.addEventListener("change", event => {
  sortType = event.target.value;
  renderProducts();
});

/* =========================================
   PRODUCT CARD CLICK
========================================= */

$("productGrid")?.addEventListener("click", event => {
  const addButton = event.target.closest("[data-add]");

  if (addButton) {
    event.preventDefault();
    event.stopPropagation();

    addToCart(addButton.dataset.add);
    return;
  }

  const card = event.target.closest("[data-product]");

  if (card) {
    location.href =
      `product.html?id=${encodeURIComponent(card.dataset.product)}`;
  }
});

$("productGrid")?.addEventListener("keydown", event => {
  if (event.key !== "Enter" && event.key !== " ") return;

  const card = event.target.closest("[data-product]");

  if (card && event.target === card) {
    event.preventDefault();

    location.href =
      `product.html?id=${encodeURIComponent(card.dataset.product)}`;
  }
});

/* =========================================
   PRODUCT DETAIL VIEW
========================================= */

function showDetail() {
  if ($("listingView")) {
    $("listingView").hidden = true;
  }

  if ($("detailView")) {
    $("detailView").hidden = false;
  }

  const product = products.find(
    item => item.id === String(productId)
  );

  if (!product) {
    if ($("detailContent")) {
      $("detailContent").innerHTML = `
        <div class="empty-state">
          <h2>Product not found</h2>
          <p>This product may have been removed or is unavailable.</p>
          <a class="button button-dark" href="product.html">
            Browse all products
          </a>
        </div>
      `;
    }

    if ($("relatedGrid")) {
      $("relatedGrid").innerHTML = "";
    }

    document.title = "Product Not Found — ÉLAN BEAUTY";
    return;
  }

  quantity = 1;

  document.title = `${product.name} — ÉLAN BEAUTY`;

  if ($("crumbName")) {
    $("crumbName").textContent = product.name;
  }

  if ($("detailCategory")) {
    $("detailCategory").textContent = product.category;
  }

  if ($("detailName")) {
    $("detailName").textContent = product.name;
  }

  if ($("detailPrice")) {
    $("detailPrice").textContent = money(product.price);
  }

  if ($("detailDescription")) {
    $("detailDescription").textContent =
      product.description ||
      "A lovely addition to your everyday beauty routine.";
  }

  if ($("detailImage")) {
    $("detailImage").innerHTML = productImage(product);
  }

  if ($("qtyValue")) {
    $("qtyValue").textContent = quantity;
  }

  const addButton = $("detailAdd");
  const buyButton = $("detailBuy");

  const outOfStock = isOutOfStock(product);

  if (addButton) {
    addButton.disabled = outOfStock;
    addButton.textContent = outOfStock
      ? "Out of stock"
      : "Add to bag";
  }

  if (buyButton) {
    buyButton.disabled = outOfStock;
    buyButton.textContent = outOfStock
      ? "Currently unavailable"
      : "Buy now ↗";
  }

  renderRelatedProducts(product);
}

/* =========================================
   RELATED PRODUCTS
========================================= */

function renderRelatedProducts(currentProduct) {
  const grid = $("relatedGrid");

  if (!grid) return;

  let related = products.filter(product =>
    product.category === currentProduct.category &&
    product.id !== currentProduct.id
  );

  if (!related.length) {
    related = products.filter(product =>
      product.id !== currentProduct.id
    );
  }

  related = related.slice(0, 4);

  grid.innerHTML = related.map(product => `
    <article
      class="product-card"
      data-product="${safe(product.id)}"
      tabindex="0"
      role="link"
      aria-label="View ${safe(product.name)}"
    >

      <div class="product-visual ${product.image ? "has-photo" : ""}">

        ${productImage(product)}

        ${stockBadge(product)}

        ${
          product.badge && !isOutOfStock(product)
            ? `<span class="product-badge">${safe(product.badge)}</span>`
            : ""
        }

      </div>

      <div class="product-meta">

        <span class="product-category">
          ${safe(product.category)}
        </span>

        <h3 class="product-name">
          ${safe(product.name)}
        </h3>

        <div class="product-price">
          ${money(product.price)}
        </div>

      </div>

    </article>
  `).join("");
}

$("relatedGrid")?.addEventListener("click", event => {
  const card = event.target.closest("[data-product]");

  if (!card) return;

  location.href =
    `product.html?id=${encodeURIComponent(card.dataset.product)}`;
});

$("relatedGrid")?.addEventListener("keydown", event => {
  if (event.key !== "Enter" && event.key !== " ") return;

  const card = event.target.closest("[data-product]");

  if (card && event.target === card) {
    event.preventDefault();

    location.href =
      `product.html?id=${encodeURIComponent(card.dataset.product)}`;
  }
});

/* =========================================
   DETAIL QUANTITY
========================================= */

$("qtyMinus")?.addEventListener("click", () => {
  quantity = Math.max(1, quantity - 1);

  if ($("qtyValue")) {
    $("qtyValue").textContent = quantity;
  }
});

$("qtyPlus")?.addEventListener("click", () => {
  const product = products.find(
    item => item.id === String(productId)
  );

  if (product && isOutOfStock(product)) {
    showToast("This product is currently out of stock.");
    return;
  }

  quantity = Math.min(99, quantity + 1);

  if ($("qtyValue")) {
    $("qtyValue").textContent = quantity;
  }
});

/* =========================================
   ADD TO CART
========================================= */

function addToCart(id, qty = 1) {
  const product = products.find(
    item => item.id === String(id)
  );

  if (!product) {
    showToast("Product not found.");
    return;
  }

  if (isOutOfStock(product)) {
    showToast("This product is currently out of stock.");
    return;
  }

  const amount = Math.max(1, Number(qty) || 1);

  const existing = cart.find(
    item => item.id === product.id
  );

  if (existing) {
    existing.qty += amount;
  } else {
    cart.push({
      id: product.id,
      qty: amount
    });
  }

  updateCart();
  showToast("Added to your bag ✦");
}

$("detailAdd")?.addEventListener("click", () => {
  if (productId) {
    addToCart(productId, quantity);
  }
});

$("detailBuy")?.addEventListener("click", () => {
  if (productId) {
    checkout([{
      id: String(productId),
      qty: quantity
    }]);
  }
});

/* =========================================
   CART STORAGE
========================================= */

function saveCart() {
  return save(KEYS.cart, cart);
}

/* =========================================
   CART DISPLAY
========================================= */

function updateCart() {
  const count = cart.reduce(
    (sum, item) => sum + Number(item.qty || 0),
    0
  );

  if ($("cartCount")) {
    $("cartCount").textContent = count;
  }

  if ($("drawerCount")) {
    $("drawerCount").textContent = `(${count})`;
  }

  const subtotal = cart.reduce((sum, item) => {
    const product = products.find(p => p.id === item.id);

    return sum + (
      product
        ? Number(product.price) * Number(item.qty || 0)
        : 0
    );
  }, 0);

  if ($("cartSubtotal")) {
    $("cartSubtotal").textContent = money(subtotal);
  }

  const cartItems = $("cartItems");

  if (!cartItems) {
    saveCart();
    return;
  }

  cartItems.innerHTML = cart.length
    ? cart.map(item => {
        const product = products.find(
          p => p.id === item.id
        );

        if (!product) return "";

        const outOfStock = isOutOfStock(product);

        return `
          <div class="cart-line">

            <div class="cart-thumb">
              ${
                product.image
                  ? `
                    <img
                      src="${safe(product.image)}"
                      alt="${safe(product.name)}"
                      style="width:100%;height:100%;object-fit:cover"
                      onerror="this.style.display='none'"
                    >
                  `
                  : productArtwork(product)
              }
            </div>

            <div>
              <h3>${safe(product.name)}</h3>

              <p>${money(product.price)} each</p>

              ${
                outOfStock
                  ? `
                    <small style="color:#a24e45">
                      Currently out of stock
                    </small>
                  `
                  : ""
              }

              <div class="quantity-controls">

                <button
                  type="button"
                  data-qty="${safe(product.id)}"
                  data-change="-1"
                >
                  −
                </button>

                <span>${Number(item.qty)}</span>

                <button
                  type="button"
                  data-qty="${safe(product.id)}"
                  data-change="1"
                  ${outOfStock ? "disabled" : ""}
                >
                  +
                </button>

              </div>
            </div>

            <button
              type="button"
              class="remove-item"
              data-remove="${safe(product.id)}"
            >
              Remove
            </button>

          </div>
        `;
      }).join("")
    : `<div class="empty-state">Your bag is empty.</div>`;

  saveCart();
}

/* =========================================
   CART QUANTITY AND REMOVE
========================================= */

$("cartItems")?.addEventListener("click", event => {
  const quantityButton = event.target.closest("[data-qty]");
  const removeButton = event.target.closest("[data-remove]");

  if (quantityButton) {
    const id = quantityButton.dataset.qty;
    const change = Number(quantityButton.dataset.change);

    const item = cart.find(product => product.id === id);
    const product = products.find(p => p.id === id);

    if (!item || !product) return;

    if (change > 0 && isOutOfStock(product)) {
      showToast("This product is currently out of stock.");
      return;
    }

    item.qty += change;

    if (item.qty <= 0) {
      cart = cart.filter(product => product.id !== id);
    }

    updateCart();
  }

  if (removeButton) {
    const id = removeButton.dataset.remove;

    cart = cart.filter(product => product.id !== id);

    updateCart();
  }
});

/* =========================================
   CART DRAWER
========================================= */

function openCart() {
  $("cartDrawer")?.classList.add("open");
  $("overlay")?.classList.add("visible");

  $("cartDrawer")?.setAttribute("aria-hidden", "false");
}

function closeCart() {
  $("cartDrawer")?.classList.remove("open");
  $("overlay")?.classList.remove("visible");

  $("cartDrawer")?.setAttribute("aria-hidden", "true");
}

$("openCart")?.addEventListener("click", openCart);
$("closeCart")?.addEventListener("click", closeCart);
$("overlay")?.addEventListener("click", closeCart);

$("buyAll")?.addEventListener("click", () => {
  checkout(cart);
});

/* =========================================
   WHATSAPP CHECKOUT
========================================= */

function checkout(items) {
  const unavailableItems = items.filter(item => {
    const product = products.find(
      p => p.id === String(item.id)
    );

    return !product || isOutOfStock(product);
  });

  if (unavailableItems.length) {
    showToast(
      "Remove unavailable products before checkout."
    );

    updateCart();
    return;
  }

  const validItems = items.filter(item =>
    products.some(
      product => product.id === String(item.id)
    )
  );

  if (!validItems.length) {
    showToast("Your bag is empty.");
    return;
  }

  const lines = validItems.map(item => {
    const product = products.find(
      p => p.id === String(item.id)
    );

    return product
      ? `• ${product.name} x ${item.qty} — ${money(
          product.price * item.qty
        )}`
      : null;
  }).filter(Boolean);

  const total = validItems.reduce((sum, item) => {
    const product = products.find(
      p => p.id === String(item.id)
    );

    return sum + (
      product
        ? Number(product.price) * Number(item.qty)
        : 0
    );
  }, 0);

  const message = `
Hello Élan Beauty! I'd like to place an order:

${lines.join("\n")}

Subtotal: ${money(total)}

Please confirm availability, delivery charges and payment details.
  `.trim();

  const number = String(settings.whatsapp || "")
    .replace(/\D/g, "");

  if (!number) {
    showToast("WhatsApp number is not configured.");
    return;
  }

  const url =
    `https://wa.me/${number}?text=${encodeURIComponent(message)}`;

  window.open(url, "_blank", "noopener");
}

/* =========================================
   WHATSAPP CONTACT LINK
========================================= */

function updateContactLink() {
  const contactButton = $("contactWhatsApp");

  if (!contactButton) return;

  const number = String(settings.whatsapp || "")
    .replace(/\D/g, "");

  if (number) {
    const message = encodeURIComponent(
      "Hello Élan Beauty! I would like to know more about your products."
    );

    contactButton.href =
      `https://wa.me/${number}?text=${message}`;
  } else {
    contactButton.href = "#";
  }
}

/* =========================================
   MOBILE NAVIGATION
========================================= */

const menuToggle = $("menuToggle");
const mainNav = $("mainNav");

menuToggle?.addEventListener("click", () => {
  const isOpen = mainNav?.classList.toggle("open");

  menuToggle.setAttribute(
    "aria-expanded",
    String(Boolean(isOpen))
  );
});

mainNav?.querySelectorAll("a").forEach(link => {
  link.addEventListener("click", () => {
    mainNav.classList.remove("open");

    menuToggle?.setAttribute(
      "aria-expanded",
      "false"
    );
  });
});

/* =========================================
   FOOTER YEAR
========================================= */

if ($("year")) {
  $("year").textContent = new Date().getFullYear();
}

/* =========================================
   INITIALIZE PRODUCT PAGE
========================================= */

settings = read(KEYS.settings, DEFAULT_SETTINGS);

loadProducts();

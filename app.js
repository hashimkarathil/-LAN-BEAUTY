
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
    showToast("Could not save changes. Browser storage may be full.");
    return false;
  }
}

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

/* ----------------------------------
   TOAST MESSAGE
---------------------------------- */

function showToast(message) {
  const toast = $("toast");
  if (!toast) return;

  toast.textContent = message;
  toast.classList.add("show");

  setTimeout(() => {
    toast.classList.remove("show");
  }, 2200);
}

/* ----------------------------------
   LOAD PRODUCTS FROM products.json
---------------------------------- */

async function loadProducts() {
  try {
    const response = await fetch("products.json", {
      cache: "no-store"
    });

    if (!response.ok) {
      throw new Error("Unable to load products.json");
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

    // Apply admin edits to original JSON products.
    const storedById = new Map(
      validStoredProducts.map(product => [
        String(product.id),
        product
      ])
    );

    const mergedProducts = defaults.map(product => ({
      ...product,
      ...(storedById.get(product.id) || {})
    }));

    // Keep products added through admin.
    const jsonIds = new Set(
      defaults.map(product => product.id)
    );

    const customProducts = validStoredProducts.filter(
      product => !jsonIds.has(product.id)
    );

    products = [...mergedProducts, ...customProducts];

    save(KEYS.products, products);

    // Remove cart items whose products no longer exist.
    cart = cart.filter(item =>
      products.some(product => product.id === item.id)
    );

    save(KEYS.cart, cart);

    renderFeaturedProducts();
    updateCart();

  } catch (error) {
    console.error("Product loading error:", error);

    const grid = $("productGrid");

    if (grid) {
      grid.innerHTML = `
        <p class="empty-state">
          Products could not be loaded. Please check that
          products.json is uploaded in the same folder as index.html.
        </p>
      `;
    }

    updateCart();
  }
}

/* ----------------------------------
   PRODUCT ARTWORK FALLBACK
---------------------------------- */

function productArtwork(product) {
  return `
    <div class="product-art ${safe(product.style || "")}">
      ${safe(String(product.name || "É").charAt(0))}
    </div>
  `;
}

/* ----------------------------------
   FEATURED PRODUCTS - HOME PAGE
---------------------------------- */

function renderFeaturedProducts() {
  const grid = $("productGrid");
  const emptyState = $("emptyState");

  if (!grid) return;

  const featuredProducts = products
    .filter(product =>
      product.featured === true &&
      product.inStock !== false
    )
    .slice(0, 8);

  if (!featuredProducts.length) {
    grid.innerHTML = "";

    if (emptyState) {
      emptyState.hidden = false;
    }

    return;
  }

  if (emptyState) {
    emptyState.hidden = true;
  }

  grid.innerHTML = featuredProducts.map(product => `
    <article
      class="product-card"
      data-product="${safe(product.id)}"
      tabindex="0"
      role="link"
      aria-label="View ${safe(product.name)}"
    >

      <div class="product-visual ${product.image ? "has-photo" : ""}">

        ${productArtwork(product)}

        ${
          product.image
            ? `
              <img
                src="${safe(product.image)}"
                alt="${safe(product.name)}"
                loading="lazy"
                onerror="this.style.display='none'"
              >
            `
            : ""
        }

        ${
          product.badge
            ? `<span class="product-badge">${safe(product.badge)}</span>`
            : ""
        }

        <button
          class="add-to-bag"
          type="button"
          data-add="${safe(product.id)}"
          aria-label="Add ${safe(product.name)} to bag"
        >
          <span>ADD TO BAG</span>
          <span class="bag-arrow">↗</span>
        </button>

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

/* ----------------------------------
   CART STORAGE
---------------------------------- */

function saveCart() {
  return save(KEYS.cart, cart);
}

/* ----------------------------------
   CART RENDER
---------------------------------- */

function updateCart() {
  const count = cart.reduce(
    (total, item) => total + Number(item.qty || 0),
    0
  );

  if ($("cartCount")) {
    $("cartCount").textContent = count;
  }

  if ($("drawerCount")) {
    $("drawerCount").textContent = `(${count})`;
  }

  const subtotal = cart.reduce((total, item) => {
    const product = products.find(p => p.id === item.id);

    return total + (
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

  cart = cart.filter(item =>
    products.some(product => product.id === item.id)
  );

  if (!cart.length) {
    cartItems.innerHTML = `
      <div class="empty-state">
        Your bag is empty.
      </div>
    `;
  } else {
    cartItems.innerHTML = cart.map(item => {
      const product = products.find(p => p.id === item.id);

      if (!product) return "";

      const outOfStock = product.inStock === false;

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
                aria-label="Increase quantity"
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
    }).join("");
  }

  saveCart();
}

/* ----------------------------------
   ADD TO CART
---------------------------------- */

function addToCart(productId, quantity = 1) {
  const product = products.find(
    p => p.id === String(productId)
  );

  if (!product) {
    showToast("Product not found.");
    return;
  }

  if (product.inStock === false) {
    showToast("This product is currently out of stock.");
    return;
  }

  const amount = Math.max(1, Number(quantity) || 1);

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

/* ----------------------------------
   CART DRAWER
---------------------------------- */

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

/* ----------------------------------
   WHATSAPP CHECKOUT
---------------------------------- */

function checkout(items) {
  const validItems = items.filter(item => {
    const product = products.find(p => p.id === item.id);

    return product && product.inStock !== false;
  });

  const unavailableItems = items.filter(item => {
    const product = products.find(p => p.id === item.id);

    return product && product.inStock === false;
  });

  if (unavailableItems.length) {
    showToast(
      "Remove out-of-stock products before checkout."
    );

    updateCart();
    return;
  }

  if (!validItems.length) {
    showToast("Your bag is empty.");
    return;
  }

  const lines = validItems.map(item => {
    const product = products.find(p => p.id === item.id);

    return product
      ? `• ${product.name} x ${item.qty} — ${money(
          product.price * item.qty
        )}`
      : null;
  }).filter(Boolean);

  const total = validItems.reduce((sum, item) => {
    const product = products.find(p => p.id === item.id);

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

/* ----------------------------------
   PRODUCT CARD EVENTS
---------------------------------- */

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

/* ----------------------------------
   CART EVENTS
---------------------------------- */

$("openCart")?.addEventListener("click", openCart);
$("closeCart")?.addEventListener("click", closeCart);
$("overlay")?.addEventListener("click", closeCart);

$("buyAll")?.addEventListener("click", () => {
  checkout(cart);
});

$("cartItems")?.addEventListener("click", event => {
  const quantityButton = event.target.closest("[data-qty]");
  const removeButton = event.target.closest("[data-remove]");

  if (quantityButton) {
    const productId = quantityButton.dataset.qty;
    const change = Number(quantityButton.dataset.change);

    const item = cart.find(x => x.id === productId);
    const product = products.find(p => p.id === productId);

    if (!item || !product) return;

    if (change > 0 && product.inStock === false) {
      showToast("This product is currently out of stock.");
      return;
    }

    item.qty += change;

    if (item.qty <= 0) {
      cart = cart.filter(x => x.id !== productId);
    }

    updateCart();
  }

  if (removeButton) {
    const productId = removeButton.dataset.remove;

    cart = cart.filter(x => x.id !== productId);

    updateCart();
  }
});

/* ----------------------------------
   WHATSAPP CONTACT BUTTON
---------------------------------- */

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

/* ----------------------------------
   MOBILE NAVIGATION
---------------------------------- */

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

/* ----------------------------------
   FOOTER YEAR
---------------------------------- */

if ($("year")) {
  $("year").textContent = new Date().getFullYear();
}

/* ----------------------------------
   INITIALIZE HOME PAGE
---------------------------------- */

async function initializeHomePage() {
  settings = read(KEYS.settings, DEFAULT_SETTINGS);

  updateContactLink();

  await loadProducts();
}

initializeHomePage();

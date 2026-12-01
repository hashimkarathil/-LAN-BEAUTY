
/* =====================================================
   ÉLAN BEAUTY - ADMIN PANEL
   GitHub + Cloudflare Worker API
===================================================== */

const API_URL = "https://elan-beauty-api.officialhashimk.workers.dev";

const ADMIN_USERNAME = "admin";
const SESSION_KEY = "elan_admin_session";
const API_PASSWORD_KEY = "elan_api_password";

const KEYS = {
  products: "elan_products_v1",
  settings: "elan_settings_v1",
  cart: "elan_cart_v1"
};

const DEFAULT_SETTINGS = {
  whatsapp: "7736948900"
};

const $ = id => document.getElementById(id);

const read = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
};

let products = [];
let settings = read(KEYS.settings, DEFAULT_SETTINGS);

let selectedImage = "";
let imageChanged = false;
let catalogueLoaded = false;
let adminApiPassword = sessionStorage.getItem(API_PASSWORD_KEY) || "";

const money = value =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0
  }).format(Number(value) || 0);


/* =====================================================
   HELPERS
===================================================== */

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[char]));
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

function showMessage(elementId, message) {
  const element = $(elementId);
  if (!element) return;

  element.textContent = message;
}

function clearMessage(elementId) {
  showMessage(elementId, "");
}


/* =====================================================
   GITHUB API
===================================================== */

async function apiRequest(method = "GET", body = null) {
  const headers = {};

  if (body) {
    headers["Content-Type"] = "application/json";
  }

  if (method === "PUT") {
    headers["X-Admin-Password"] = adminApiPassword;
  }

  const response = await fetch(`${API_URL}/products`, {
    method,
    headers,
    cache: "no-store",
    ...(body ? { body: JSON.stringify(body) } : {})
  });

  let result;

  try {
    result = await response.json();
  } catch {
    throw new Error("Invalid response from API.");
  }

  if (!response.ok) {
    if (response.status === 401) {
      sessionStorage.removeItem(API_PASSWORD_KEY);
      sessionStorage.removeItem(SESSION_KEY);
      adminApiPassword = "";
    }

    throw new Error(result.error || `API error: ${response.status}`);
  }

  return result;
}

async function loadCatalogue() {
  try {
    const data = await apiRequest("GET");

    if (!data || !Array.isArray(data.products)) {
      throw new Error("Invalid GitHub catalogue format.");
    }

    products = data.products.map(normalizeProduct);

    localStorage.setItem(
      KEYS.products,
      JSON.stringify(products)
    );

    catalogueLoaded = true;

    return true;

  } catch (error) {
    console.error("Catalogue loading failed:", error);

    products = [];
    catalogueLoaded = false;

    return false;
  }
}

async function saveProducts() {
  if (!catalogueLoaded) {
    alert("Catalogue is not loaded. Please reload the Admin Panel.");
    return false;
  }

  // Base64 image uploads are not supported by this JSON API.
  if (products.some(product =>
    typeof product.image === "string" &&
    product.image.startsWith("data:")
  )) {
    alert(
      "Image upload is not connected to shared image storage yet. " +
      "Please remove the newly uploaded image and try again."
    );
    return false;
  }

  try {
    const result = await apiRequest("PUT", {
      store: "ÉLAN BEAUTY",
      currency: "INR",
      products
    });

    if (!result.success) {
      throw new Error("GitHub did not confirm the update.");
    }

    localStorage.setItem(
      KEYS.products,
      JSON.stringify(products)
    );

    return true;

  } catch (error) {
    console.error("GitHub save failed:", error);

    alert(
      "Could not save products to GitHub.\n\n" +
      error.message
    );

    return false;
  }
}


/* =====================================================
   LOCAL SETTINGS
   WhatsApp setting is currently browser-only.
===================================================== */

function saveSettings() {
  try {
    localStorage.setItem(
      KEYS.settings,
      JSON.stringify(settings)
    );

    return true;

  } catch (error) {
    console.error(error);
    alert("Could not save store settings in this browser.");
    return false;
  }
}


/* =====================================================
   LOGIN AND DASHBOARD
===================================================== */

function showDashboard() {
  $("loginView").hidden = true;
  $("dashboard").hidden = false;

  render();

  $("whatsappNumber").value = settings.whatsapp || "";
}

async function login(event) {
  event.preventDefault();

  const username = $("username").value.trim();
  const password = $("password").value;

  if (username !== ADMIN_USERNAME || !password) {
    $("loginError").textContent = "Incorrect username or password.";
    return;
  }

  adminApiPassword = password;

  $("loginError").textContent = "Checking connection...";

  try {
    // Test password by attempting an authenticated update is unsafe.
    // Instead, load the catalogue and retain password for future saves.
    const data = await apiRequest("GET");

    if (!data || !Array.isArray(data.products)) {
      throw new Error("Could not load product catalogue.");
    }

    products = data.products.map(normalizeProduct);
    catalogueLoaded = true;

    sessionStorage.setItem(API_PASSWORD_KEY, password);
    sessionStorage.setItem(SESSION_KEY, "active");

    localStorage.setItem(
      KEYS.products,
      JSON.stringify(products)
    );

    $("loginError").textContent = "";

    showDashboard();

  } catch (error) {
    console.error(error);

    adminApiPassword = "";

    $("loginError").textContent =
      "Could not connect. Check your login and API settings.";

    $("password").value = "";
  }
}

$("loginForm").addEventListener("submit", login);

$("logout").addEventListener("click", () => {
  sessionStorage.removeItem(SESSION_KEY);
  sessionStorage.removeItem(API_PASSWORD_KEY);

  adminApiPassword = "";

  $("dashboard").hidden = true;
  $("loginView").hidden = false;

  $("loginForm").reset();
  $("loginError").textContent = "";
});


/* =====================================================
   INVENTORY RENDER
===================================================== */

function render() {
  $("statProducts").textContent = products.length;

  $("statCategories").textContent =
    new Set(products.map(product => product.category)).size;

  $("productCount").textContent = `${products.length} items`;

  $("productRows").innerHTML = products.length
    ? products.map(product => {
        const featuredStatus = product.featured
          ? '<span class="featured-badge">FEATURED</span>'
          : '<span class="not-featured">No</span>';

        const stockStatus = product.inStock
          ? '<span class="status-badge status-instock">IN STOCK</span>'
          : '<span class="status-badge status-outstock">OUT OF STOCK</span>';

        return `
          <tr>
            <td class="product-cell">
              <strong>${escapeHtml(product.name)}</strong>
              <small>${escapeHtml(product.description)}</small>
            </td>

            <td>${escapeHtml(product.category)}</td>
            <td>${money(product.price)}</td>
            <td>${featuredStatus}</td>
            <td>${stockStatus}</td>

            <td>
              <div class="row-actions">
                <button type="button" data-edit="${escapeHtml(product.id)}">
                  Edit
                </button>

                <button
                  type="button"
                  class="delete"
                  data-delete="${escapeHtml(product.id)}"
                >
                  Delete
                </button>
              </div>
            </td>
          </tr>
        `;
      }).join("")
    : `
      <tr>
        <td colspan="6" class="empty-row">
          No products yet. Add your first product above.
        </td>
      </tr>
    `;
}


/* =====================================================
   RESET PRODUCT FORM
===================================================== */

function resetForm() {
  $("productForm").reset();

  $("productId").value = "";

  selectedImage = "";
  imageChanged = false;

  $("imagePreview").hidden = true;
  $("imagePreview").src = "";

  $("removeImage").hidden = true;

  $("formHeading").textContent = "Add a product";
  $("saveProduct").textContent = "Add product";

  $("cancelEdit").hidden = true;

  $("productInStock").checked = true;
  $("featuredProduct").checked = false;
}

$("cancelEdit").addEventListener("click", resetForm);


/* =====================================================
   IMAGE UPLOAD
   Shared image hosting is not connected yet.
===================================================== */

$("productImage").addEventListener("change", event => {
  const file = event.target.files[0];

  if (!file) return;

  if (!file.type.startsWith("image/")) {
    alert("Please choose a valid image file.");
    event.target.value = "";
    return;
  }

  if (file.size > 1.5 * 1024 * 1024) {
    alert("Please choose an image smaller than 1.5 MB.");
    event.target.value = "";
    return;
  }

  const reader = new FileReader();

  reader.onload = () => {
    selectedImage = reader.result;
    imageChanged = true;

    $("imagePreview").src = selectedImage;
    $("imagePreview").hidden = false;
    $("removeImage").hidden = false;
  };

  reader.onerror = () => {
    alert("Could not read this image.");
  };

  reader.readAsDataURL(file);
});

$("removeImage").addEventListener("click", () => {
  selectedImage = "";
  imageChanged = true;

  $("imagePreview").src = "";
  $("imagePreview").hidden = true;

  $("removeImage").hidden = true;
  $("productImage").value = "";
});


/* =====================================================
   ADD AND UPDATE PRODUCT
===================================================== */

$("productForm").addEventListener("submit", async event => {
  event.preventDefault();

  if (!catalogueLoaded) {
    alert("Please reload the catalogue before saving.");
    return;
  }

  const id = $("productId").value;
  const existing = products.find(product => product.id === id);

  const item = {
    id: id || `elan-custom-${Date.now()}`,

    name: $("productName").value.trim(),

    description: $("productDescription").value.trim(),

    price: Number($("productPrice").value),

    category: $("productCategory").value,

    style: $("productStyle").value,

    badge: $("productBadge").value.trim().toUpperCase(),

    image: imageChanged
      ? selectedImage
      : (existing?.image || ""),

    featured: $("featuredProduct").checked,

    inStock: $("productInStock").checked
  };

  if (!item.name) {
    alert("Please enter a product name.");
    return;
  }

  if (!Number.isFinite(item.price) || item.price < 0) {
    alert("Please enter a valid product price.");
    return;
  }

  if (item.image.startsWith("data:")) {
    alert(
      "Shared image storage is not connected yet. " +
      "Please remove the uploaded image before saving."
    );
    return;
  }

  const previousProducts = [...products];

  if (id) {
    products = products.map(product =>
      product.id === id ? item : product
    );
  } else {
    products.unshift(item);
  }

  $("saveProduct").disabled = true;
  $("saveProduct").textContent = "Saving...";

  const saved = await saveProducts();

  $("saveProduct").disabled = false;
  $("saveProduct").textContent = id ? "Save changes" : "Add product";

  if (!saved) {
    products = previousProducts;
    render();
    return;
  }

  render();
  resetForm();

  showMessage(
    "formMessage",
    id
      ? "Product updated successfully on the website!"
      : "Product added successfully to the website!"
  );

  setTimeout(() => clearMessage("formMessage"), 3000);
});


/* =====================================================
   EDIT AND DELETE PRODUCTS
===================================================== */

$("productRows").addEventListener("click", async event => {
  const editButton = event.target.closest("[data-edit]");
  const deleteButton = event.target.closest("[data-delete]");

  if (editButton) {
    const product = products.find(
      item => item.id === editButton.dataset.edit
    );

    if (!product) return;

    selectedImage = product.image || "";
    imageChanged = false;

    $("imagePreview").src = selectedImage;
    $("imagePreview").hidden = !selectedImage;
    $("removeImage").hidden = !selectedImage;

    $("productId").value = product.id;
    $("productName").value = product.name;
    $("productDescription").value = product.description || "";
    $("productPrice").value = product.price;
    $("productCategory").value = product.category;
    $("productStyle").value = product.style || "";
    $("productBadge").value = product.badge || "";

    $("featuredProduct").checked = product.featured === true;
    $("productInStock").checked = product.inStock !== false;

    $("formHeading").textContent = "Edit product";
    $("saveProduct").textContent = "Save changes";
    $("cancelEdit").hidden = false;

    window.scrollTo({
      top: 0,
      behavior: "smooth"
    });
  }

  if (deleteButton) {
    const product = products.find(
      item => item.id === deleteButton.dataset.delete
    );

    if (!product) return;

    if (!confirm(`Delete "${product.name}" from the website?`)) {
      return;
    }

    const previousProducts = [...products];

    products = products.filter(
      item => item.id !== product.id
    );

    const saved = await saveProducts();

    if (!saved) {
      products = previousProducts;
      render();
      return;
    }

    render();

    if ($("productId").value === product.id) {
      resetForm();
    }

    alert("Product deleted successfully from the website.");
  }
});


/* =====================================================
   WHATSAPP SETTINGS
   Currently saved only in this browser.
===================================================== */

$("settingsForm").addEventListener("submit", event => {
  event.preventDefault();

  const number = $("whatsappNumber").value.replace(/\D/g, "");

  if (number.length < 10 || number.length > 15) {
    $("settingsMessage").textContent =
      "Enter a valid number including country code where required.";

    return;
  }

  settings = {
    ...settings,
    whatsapp: number
  };

  if (!saveSettings()) return;

  $("settingsMessage").textContent =
    "WhatsApp number saved in this browser only.";

  setTimeout(() => {
    $("settingsMessage").textContent = "";
  }, 3000);
});


/* =====================================================
   EXPORT JSON BACKUP
===================================================== */

$("exportData").addEventListener("click", () => {
  const backup = {
    store: "ÉLAN BEAUTY",
    currency: "INR",
    products,
    settings
  };

  const blob = new Blob(
    [JSON.stringify(backup, null, 2)],
    { type: "application/json" }
  );

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = "elan-store-backup.json";

  document.body.appendChild(link);
  link.click();
  link.remove();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
});


/* =====================================================
   IMPORT JSON BACKUP
===================================================== */

$("importData").addEventListener("change", async event => {
  const file = event.target.files[0];

  if (!file) return;

  try {
    const data = JSON.parse(await file.text());

    if (!Array.isArray(data.products)) {
      throw new Error("Invalid backup file.");
    }

    const importedProducts = data.products.map(product => {
      if (
        !product ||
        !product.id ||
        !product.name ||
        !Number.isFinite(Number(product.price))
      ) {
        throw new Error("Invalid product data.");
      }

      return normalizeProduct(product);
    });

    if (importedProducts.some(product =>
      typeof product.image === "string" &&
      product.image.startsWith("data:")
    )) {
      throw new Error(
        "This backup contains embedded images. " +
        "Shared image storage is not connected yet."
      );
    }

    if (!confirm("Import these products and replace the current GitHub catalogue?")) {
      return;
    }

    const previousProducts = products;

    products = importedProducts;

    const saved = await saveProducts();

    if (!saved) {
      products = previousProducts;
      render();
      return;
    }

    if (data.settings && typeof data.settings.whatsapp === "string") {
      settings = {
        ...DEFAULT_SETTINGS,
        ...data.settings
      };

      saveSettings();
      $("whatsappNumber").value = settings.whatsapp || "";
    }

    render();
    resetForm();

    alert("Backup imported and products saved to GitHub.");

  } catch (error) {
    console.error(error);

    alert(
      "Could not import this file.\n\n" + error.message
    );
  } finally {
    event.target.value = "";
  }
});


/* =====================================================
   REFRESH CATALOGUE FROM GITHUB
===================================================== */

$("resetData").addEventListener("click", async () => {
  if (
    !confirm(
      "Reload the latest catalogue from GitHub? " +
      "Unsaved local changes will be discarded."
    )
  ) {
    return;
  }

  const loaded = await loadCatalogue();

  if (!loaded) {
    alert("Could not reload the GitHub catalogue.");
    return;
  }

  render();
  resetForm();

  alert("Latest GitHub catalogue loaded successfully.");
});


/* =====================================================
   INITIALIZE
===================================================== */

async function initializeAdmin() {
  const active = sessionStorage.getItem(SESSION_KEY) === "active";

  if (active && adminApiPassword) {
    const loaded = await loadCatalogue();

    if (loaded) {
      showDashboard();
      return;
    }

    sessionStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(API_PASSWORD_KEY);
    adminApiPassword = "";
  }

  $("dashboard").hidden = true;
  $("loginView").hidden = false;
}

initializeAdmin();

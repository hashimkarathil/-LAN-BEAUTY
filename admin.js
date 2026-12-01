
/* =====================================================
   ÉLAN BEAUTY - ADMIN PANEL
   GitHub Products API + Cloudflare Worker Login
===================================================== */

const API_URL = "https://elan-beauty-api.officialhashimk.workers.dev";

const ADMIN_USERNAME = "admin";

const SESSION_KEY = "elan_admin_session";
const API_PASSWORD_KEY = "elan_api_password";

const KEYS = {
  products: "elan_products_v1",
  settings: "elan_settings_v1"
};

const DEFAULT_SETTINGS = {
  whatsapp: "7736948900"
};

const $ = id => document.getElementById(id);

let products = [];
let settings = { ...DEFAULT_SETTINGS };
let adminApiPassword = "";
let editingProductId = null;

/* =====================================================
   HELPERS
===================================================== */

function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function money(amount) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2
  }).format(Number(amount) || 0);
}

function makeProductId() {
  return "elan-" + Date.now().toString(36);
}

function showMessage(elementId, message, isError = false) {
  const element = $(elementId);
  if (!element) return;

  element.textContent = message;
  element.style.color = isError ? "#c0392b" : "#27834a";
}

/* =====================================================
   API CONNECTION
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
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store"
  });

  const result = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(result.error || `API error: ${response.status}`);
  }

  return result;
}

async function loadCatalogue() {
  try {
    const data = await apiRequest("GET");

    if (!Array.isArray(data.products)) {
      throw new Error("Invalid catalogue response.");
    }

    products = data.products;

    localStorage.setItem(KEYS.products, JSON.stringify(products));

    return true;
  } catch (error) {
    console.error("Catalogue loading failed:", error);
    throw error;
  }
}

async function saveProducts() {
  // Base64 images are not supported by the current shared API.
  const hasBase64Image = products.some(product =>
    typeof product.image === "string" &&
    product.image.startsWith("data:")
  );

  if (hasBase64Image) {
    throw new Error(
      "Base64 image upload is not supported yet. Remove the uploaded image and try again."
    );
  }

  const result = await apiRequest("PUT", {
    store: "ÉLAN BEAUTY",
    currency: "INR",
    products
  });

  localStorage.setItem(KEYS.products, JSON.stringify(products));

  return result;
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

  $("loginError").textContent = "Verifying login...";

  const submitButton = $("loginForm").querySelector('button[type="submit"]');

  if (submitButton) submitButton.disabled = true;

  try {
    const response = await fetch(`${API_URL}/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ password }),
      cache: "no-store"
    });

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error("Incorrect username or password.");
    }

    adminApiPassword = password;

    await loadCatalogue();

    sessionStorage.setItem(API_PASSWORD_KEY, password);
    sessionStorage.setItem(SESSION_KEY, "active");

    $("loginError").textContent = "";

    showDashboard();

  } catch (error) {
    console.error("Login failed:", error);

    adminApiPassword = "";

    sessionStorage.removeItem(API_PASSWORD_KEY);
    sessionStorage.removeItem(SESSION_KEY);

    $("loginError").textContent =
      error.message || "Could not connect to the server.";

    $("password").value = "";

  } finally {
    if (submitButton) submitButton.disabled = false;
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
   PRODUCT RENDERING
===================================================== */

function render() {
  renderProducts();
  renderStats();
}

function renderStats() {
  $("statProducts").textContent = products.length;

  const categories = new Set(
    products.map(product => product.category).filter(Boolean)
  );

  $("statCategories").textContent = categories.size;
  $("productCount").textContent = products.length;
}

function renderProducts() {
  const container = $("productRows");

  if (!container) return;

  if (!products.length) {
    container.innerHTML = `
      <tr>
        <td colspan="6">No products found.</td>
      </tr>
    `;
    return;
  }

  container.innerHTML = products.map(product => `
    <tr>
      <td>
        <strong>${escapeHTML(product.name)}</strong>
        <br>
        <small>${escapeHTML(product.id)}</small>
      </td>

      <td>${escapeHTML(product.category || "Other")}</td>

      <td>${money(product.price)}</td>

      <td>
        ${product.inStock
          ? '<span class="status-in-stock">In Stock</span>'
          : '<span class="status-out-stock">Out of Stock</span>'}
      </td>

      <td>
        ${product.featured ? "Yes" : "No"}
      </td>

      <td>
        <button type="button" data-edit="${escapeHTML(product.id)}">
          Edit
        </button>

        <button type="button" data-delete="${escapeHTML(product.id)}">
          Delete
        </button>
      </td>
    </tr>
  `).join("");
}

$("productRows").addEventListener("click", event => {
  const editButton = event.target.closest("[data-edit]");
  const deleteButton = event.target.closest("[data-delete]");

  if (editButton) {
    editProduct(editButton.dataset.edit);
  }

  if (deleteButton) {
    deleteProduct(deleteButton.dataset.delete);
  }
});

/* =====================================================
   PRODUCT FORM
===================================================== */

function resetProductForm() {
  $("productForm").reset();

  $("productId").value = "";
  $("formHeading").textContent = "Add New Product";
  $("saveProduct").textContent = "Save Product";

  $("cancelEdit").hidden = true;

  editingProductId = null;

  const preview = $("imagePreview");

  if (preview) {
    preview.src = "";
    preview.hidden = true;
  }

  showMessage("formMessage", "");
}

$("productForm").addEventListener("submit", async event => {
  event.preventDefault();

  const name = $("productName").value.trim();
  const description = $("productDescription").value.trim();
  const price = Number($("productPrice").value);

  if (!name || !Number.isFinite(price) || price < 0) {
    showMessage("formMessage", "Enter a valid product name and price.", true);
    return;
  }

  const existingProduct = editingProductId
    ? products.find(product => product.id === editingProductId)
    : null;

  const imageInput = $("productImage");
  const uploadedImage = imageInput.files && imageInput.files[0];

  let image = existingProduct?.image || "";

  if (uploadedImage) {
    try {
      image = await readImageAsDataURL(uploadedImage);
    } catch (error) {
      showMessage("formMessage", error.message, true);
      return;
    }
  }

  const product = {
    id: editingProductId || makeProductId(),
    name,
    description,
    price,
    category: $("productCategory").value || "Other",
    style: $("productStyle").value || "default",
    badge: $("productBadge").value.trim(),
    image,
    featured: $("featuredProduct").checked,
    inStock: $("productInStock").checked
  };

  const previousProducts = [...products];

  if (editingProductId) {
    products = products.map(item =>
      item.id === editingProductId ? product : item
    );
  } else {
    products.unshift(product);
  }

  $("saveProduct").disabled = true;
  showMessage("formMessage", "Saving to GitHub...");

  try {
    await saveProducts();

    render();
    resetProductForm();

    showMessage(
      "formMessage",
      "Product saved successfully to GitHub."
    );

  } catch (error) {
    products = previousProducts;
    render();

    showMessage(
      "formMessage",
      error.message || "Could not save product.",
      true
    );

  } finally {
    $("saveProduct").disabled = false;
  }
});

/* =====================================================
   IMAGE PREVIEW
===================================================== */

function readImageAsDataURL(file) {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) {
      reject(new Error("Please select a valid image."));
      return;
    }

    if (file.size > 3 * 1024 * 1024) {
      reject(new Error("Image size must be below 3 MB."));
      return;
    }

    const reader = new FileReader();

    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("Could not read image."));

    reader.readAsDataURL(file);
  });
}

$("productImage").addEventListener("change", async event => {
  const file = event.target.files[0];

  if (!file) return;

  try {
    const imageData = await readImageAsDataURL(file);

    $("imagePreview").src = imageData;
    $("imagePreview").hidden = false;

  } catch (error) {
    showMessage("formMessage", error.message, true);
    event.target.value = "";
  }
});

$("removeImage").addEventListener("click", () => {
  $("productImage").value = "";

  const preview = $("imagePreview");

  if (preview) {
    preview.src = "";
    preview.hidden = true;
  }

  if (editingProductId) {
    const product = products.find(item => item.id === editingProductId);

    if (product) {
      product.image = "";
    }
  }
});

/* =====================================================
   EDIT PRODUCT
===================================================== */

function editProduct(id) {
  const product = products.find(item => item.id === id);

  if (!product) return;

  editingProductId = id;

  $("productId").value = product.id;
  $("productName").value = product.name || "";
  $("productDescription").value = product.description || "";
  $("productPrice").value = product.price ?? "";
  $("productCategory").value = product.category || "Other";
  $("productStyle").value = product.style || "";
  $("productBadge").value = product.badge || "";

  $("featuredProduct").checked = Boolean(product.featured);
  $("productInStock").checked = product.inStock !== false;

  $("productImage").value = "";

  if (product.image && !product.image.startsWith("data:")) {
    $("imagePreview").src = product.image;
    $("imagePreview").hidden = false;
  } else {
    $("imagePreview").src = "";
    $("imagePreview").hidden = true;
  }

  $("formHeading").textContent = "Edit Product";
  $("saveProduct").textContent = "Update Product";
  $("cancelEdit").hidden = false;

  showMessage("formMessage", "");

  $("productForm").scrollIntoView({
    behavior: "smooth",
    block: "start"
  });
}

$("cancelEdit").addEventListener("click", resetProductForm);

/* =====================================================
   DELETE PRODUCT
===================================================== */

async function deleteProduct(id) {
  const product = products.find(item => item.id === id);

  if (!product) return;

  if (!confirm(`Delete "${product.name}"?`)) return;

  const previousProducts = [...products];

  products = products.filter(item => item.id !== id);

  render();

  try {
    await saveProducts();

    showMessage("formMessage", "Product deleted successfully.");

    if (editingProductId === id) {
      resetProductForm();
    }

  } catch (error) {
    products = previousProducts;
    render();

    showMessage(
      "formMessage",
      error.message || "Could not delete product.",
      true
    );
  }
}

/* =====================================================
   WHATSAPP SETTINGS
   Currently saved only in this browser.
===================================================== */

try {
  const savedSettings = JSON.parse(
    localStorage.getItem(KEYS.settings) || "{}"
  );

  settings = {
    ...DEFAULT_SETTINGS,
    ...savedSettings
  };
} catch {
  settings = { ...DEFAULT_SETTINGS };
}

$("settingsForm").addEventListener("submit", event => {
  event.preventDefault();

  settings.whatsapp = $("whatsappNumber").value.trim();

  localStorage.setItem(KEYS.settings, JSON.stringify(settings));

  showMessage(
    "settingsMessage",
    "WhatsApp setting saved in this browser."
  );
});

/* =====================================================
   EXPORT PRODUCTS
===================================================== */

$("exportData").addEventListener("click", () => {
  const data = {
    store: "ÉLAN BEAUTY",
    currency: "INR",
    products
  };

  const blob = new Blob(
    [JSON.stringify(data, null, 2)],
    { type: "application/json" }
  );

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = "elan-beauty-products.json";

  link.click();

  URL.revokeObjectURL(url);
});

/* =====================================================
   IMPORT PRODUCTS
===================================================== */

$("importData").addEventListener("change", async event => {
  const file = event.target.files[0];

  if (!file) return;

  try {
    const imported = JSON.parse(await file.text());

    if (!Array.isArray(imported.products)) {
      throw new Error("Invalid JSON file. Products array is missing.");
    }

    if (!confirm(
      `Import ${imported.products.length} products? This replaces the current catalogue.`
    )) {
      return;
    }

    const previousProducts = [...products];

    products = imported.products;

    await saveProducts();

    render();

    showMessage("formMessage", "Products imported successfully.");

  } catch (error) {
    showMessage(
      "formMessage",
      error.message || "Could not import products.",
      true
    );
  }

  event.target.value = "";
});

/* =====================================================
   RESET / RELOAD CATALOGUE
===================================================== */

$("resetData").addEventListener("click", async () => {
  if (!confirm(
    "Reload the latest catalogue from GitHub? Unsaved changes will be lost."
  )) {
    return;
  }

  try {
    await loadCatalogue();

    resetProductForm();
    render();

    showMessage("formMessage", "Catalogue reloaded from GitHub.");

  } catch (error) {
    showMessage(
      "formMessage",
      error.message || "Could not reload catalogue.",
      true
    );
  }
});

/* =====================================================
   INITIALIZE ADMIN
===================================================== */

async function initializeAdmin() {
  const savedSession = sessionStorage.getItem(SESSION_KEY);
  const savedPassword = sessionStorage.getItem(API_PASSWORD_KEY);

  if (savedSession === "active" && savedPassword) {
    adminApiPassword = savedPassword;

    try {
      await loadCatalogue();
      showDashboard();
      return;

    } catch (error) {
      console.error("Session restore failed:", error);

      sessionStorage.removeItem(SESSION_KEY);
      sessionStorage.removeItem(API_PASSWORD_KEY);

      adminApiPassword = "";
    }
  }

  $("dashboard").hidden = true;
  $("loginView").hidden = false;
}

initializeAdmin();

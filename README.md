# Élan Beauty — Static Cosmetics Store

A responsive, single-page cosmetics storefront with a browser-local admin panel. Built with HTML, CSS and vanilla JavaScript for GitHub Pages.

## Files

- `index.html` — customer storefront
- `styles.css` — responsive storefront styling
- `app.js` — product rendering, category filters, cart and WhatsApp checkout
- `admin.html` — admin login and dashboard (`/admin.html`)
- `admin.css` — admin styling
- `admin.js` — demo login, product CRUD, photo upload, WhatsApp setting and JSON backup/restore
- `product.html`, `product.css`, `product.js` — separate product detail page with related products

## Run locally

Open `index.html` in a browser, or run a local static server from this folder:

```bash
python -m http.server 8000
```

Then visit `http://localhost:8000`.

## Publish on GitHub Pages

1. Create a GitHub repository.
2. Upload all six website files to the repository root.
3. Open **Settings → Pages**.
4. Under **Build and deployment**, choose **Deploy from a branch**.
5. Select your main branch and `/ (root)`, then save.
6. Visit the published Pages URL. The admin page is at `/admin.html`.

## Demo admin login

- Username: `admin`
- Password: `elan@123`

Change `ADMIN_USERNAME` and `ADMIN_PASSWORD` in `admin.js` before publishing, but understand that this does **not** make the login secure. Both values are visible to anyone who downloads or inspects the JavaScript.

## Important: static-site limitations

This project deliberately uses browser storage only; there is no server, database, API or shared account system.

- Admin login is a convenience gate only. It is not secure authentication. `sessionStorage` tracks a tab/browser session, while the credentials are exposed in `admin.js`.
- Product changes and the WhatsApp number are stored in the administrator's browser `localStorage`. They do not automatically sync to customer browsers or other devices.
- A customer opening the store on another device sees the products shipped in `app.js` unless they already have matching local browser data. To publish catalogue changes to all visitors, update the `DEFAULT_PRODUCTS` array in both `app.js` and `admin.js` and redeploy the site.
- To change the WhatsApp destination for every visitor, update the default number in `app.js` (`settings` default) and redeploy. The admin setting changes only the current browser.
- `localStorage` may be cleared by the browser. Use **Export backup** in the admin panel to save product and settings data. Import the JSON backup in the same browser to restore it.
- GitHub Pages is public hosting. Do not put secrets, payment credentials or private customer information in these files.

The default WhatsApp destination is `7736948900`. WhatsApp `wa.me` links generally require the full international number without a `+`, spaces or punctuation. If this is an Indian number, use `91` plus the 10-digit number (for example, `917736948900`) when setting the number.

## Product appearance

Product visuals fall back to CSS illustrations. In the admin form, choose a product photo (JPG/PNG/WebP, under 1.5 MB). It is stored as a base64 data URL in this browser's localStorage. Browser storage is limited, so use compressed images and export backups regularly. Product detail pages open at `product.html?id=PRODUCT_ID`, and related products from the same category appear below. The storefront includes search, category filters and sorting by price/name.

For global publishing, localStorage changes still need to be copied into the default product data and redeployed. No payment gateway or shared cloud storage is included.

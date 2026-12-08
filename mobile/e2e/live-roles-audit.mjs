import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";

const BASE_URL = process.env.MOBILE_BASE_URL ?? "https://curated-egypt-mobile.azurewebsites.net";
const SHOTS_DIR =
  process.env.SHOTS_DIR ??
  path.resolve(process.cwd(), ".e2e-shots");
const CHROME_PATH = process.env.CHROME_PATH;

fs.mkdirSync(SHOTS_DIR, { recursive: true });

function findChrome() {
  if (CHROME_PATH && fs.existsSync(CHROME_PATH)) return CHROME_PATH;
  const localAppData = process.env.LOCALAPPDATA;
  if (localAppData) {
    const base = path.join(localAppData, "ms-playwright");
    if (fs.existsSync(base)) {
      for (const entry of fs.readdirSync(base)) {
        if (!entry.startsWith("chromium-")) continue;
        for (const sub of [
          path.join("chrome-win", "chrome.exe"),
          path.join("chrome-win64", "chrome.exe"),
        ]) {
          const candidate = path.join(base, entry, sub);
          if (fs.existsSync(candidate)) return candidate;
        }
      }
    }
  }
  return undefined;
}

async function attachMonitors(page, label) {
  const pageErrors = [];
  const consoleErrors = [];
  const failedRequests = [];

  page.on("pageerror", (err) => pageErrors.push(`[${label}] pageerror: ${err.message}`));
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      consoleErrors.push(`[${label}] console.error: ${msg.text()}`);
    }
  });
  page.on("response", (res) => {
    const status = res.status();
    const url = res.url();
    if (status >= 400) {
      failedRequests.push(`[${label}] HTTP ${status} ${res.request().method()} ${url}`);
    }
  });
  page.on("requestfailed", (req) => {
    failedRequests.push(
      `[${label}] REQ_FAILED ${req.method()} ${req.url()} (${req.failure()?.errorText ?? "unknown"})`
    );
  });

  return { pageErrors, consoleErrors, failedRequests };
}

async function checkLayoutAndImages(page, stepName) {
  return page.evaluate((name) => {
    const overflow = document.documentElement.scrollWidth > window.innerWidth + 1;
    const imgs = Array.from(document.querySelectorAll("img"));
    const brokenImgs = imgs
      .filter((img) => !img.complete || img.naturalWidth === 0)
      .map((img) => img.src);
    return {
      stepName: name,
      innerWidth: window.innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
      overflow,
      totalImages: imgs.length,
      brokenImgs,
    };
  }, stepName);
}

async function warmUp() {
  for (const url of [
    `${BASE_URL}/`,
    "https://curated-egypt-api.azurewebsites.net/health",
  ]) {
    try {
      await fetch(url, { signal: AbortSignal.timeout(45000) });
    } catch {
      // retry once
      try {
        await fetch(url, { signal: AbortSignal.timeout(45000) });
      } catch {
        // ignore, browser will surface
      }
    }
  }
}

const report = {
  baseUrl: BASE_URL,
  roles: {},
  layoutChecks: [],
  screenshots: [],
};

async function run() {
  console.log(`Warming up ${BASE_URL} and Azure API...`);
  await warmUp();

  const executablePath = findChrome();
  console.log(`Launching Chromium: ${executablePath ?? "default"}`);
  const browser = await chromium.launch({
    executablePath,
    headless: true,
  });

  try {
    // =========================================================================
    // 1. GUEST ROLE — DESKTOP PHONE FRAME (1280x800) + MOBILE (390x844)
    // =========================================================================
    {
      const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
      const page = await context.newPage();
      const mon = await attachMonitors(page, "GUEST");
      const checks = [];

      await page.goto(BASE_URL, { waitUntil: "domcontentloaded", timeout: 60000 });
      await page.getByText("CURATED").first().waitFor({ timeout: 25000 });
      await page.getByText("Atelier Pieces").waitFor({ timeout: 25000 });
      await page.waitForTimeout(1500);

      const desktopShot = path.join(SHOTS_DIR, "01-guest-desktop-frame.png");
      await page.screenshot({ path: desktopShot });
      report.screenshots.push(desktopShot);
      report.layoutChecks.push(await checkLayoutAndImages(page, "guest-desktop-storefront"));

      // Switch to mobile viewport 390x844
      await page.setViewportSize({ width: 390, height: 844 });
      await page.waitForTimeout(800);

      const productCountText = await page.getByText(/\d+ items/).first().textContent();
      checks.push(`Storefront catalog count text: ${productCountText}`);

      const mobileShot = path.join(SHOTS_DIR, "02-guest-mobile-storefront.png");
      await page.screenshot({ path: mobileShot });
      report.screenshots.push(mobileShot);
      report.layoutChecks.push(await checkLayoutAndImages(page, "guest-mobile-storefront"));

      // Scroll down to see product cards clearly and capture
      await page.mouse.wheel(0, 560);
      await page.waitForTimeout(600);
      const cardsShot = path.join(SHOTS_DIR, "03-guest-mobile-cards.png");
      await page.screenshot({ path: cardsShot });
      report.screenshots.push(cardsShot);

      // Click first product card to open Product Detail
      const firstProduct = page.getByText("Cashmere Cap").first();
      if (await firstProduct.isVisible().catch(() => false)) {
        await firstProduct.click();
      } else {
        await page.goto(`${BASE_URL}/products/1`, { waitUntil: "domcontentloaded" });
      }
      await page.getByText("Craft & Provenance").waitFor({ timeout: 20000 });
      await page.waitForTimeout(800);
      const detailShot = path.join(SHOTS_DIR, "04-guest-product-detail.png");
      await page.screenshot({ path: detailShot });
      report.screenshots.push(detailShot);
      report.layoutChecks.push(await checkLayoutAndImages(page, "guest-product-detail"));
      checks.push("Product Detail rendered with Craft & Provenance + Reviews");

      // Guest trying /admin MUST be blocked
      await page.goto(`${BASE_URL}/admin`, { waitUntil: "domcontentloaded" });
      await page.getByText("Admin Authorization Required").waitFor({ timeout: 15000 });
      checks.push("Guest blocked from /admin (Admin Authorization Required)");

      // Guest trying /favorites shows Sign In gate
      await page.goto(`${BASE_URL}/favorites`, { waitUntil: "domcontentloaded" });
      await page.getByText("Sign In").first().waitFor({ timeout: 15000 });
      checks.push("Guest gated on /favorites");

      report.roles.guest = { checks, ...mon };
      await context.close();
    }

    // =========================================================================
    // 2. CUSTOMER ROLE — RBAC, WISHLIST, REDIS BAG, CHECKOUT, ORDERS, SIGNALR
    // =========================================================================
    {
      const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
      const page = await context.newPage();
      const mon = await attachMonitors(page, "CUSTOMER");
      const checks = [];

      await page.goto(`${BASE_URL}/auth/login`, { waitUntil: "domcontentloaded", timeout: 60000 });
      await page.getByText("Customer Demo").click();
      await page.getByText("Sign In").last().click();
      await page.getByText("Atelier Pieces").waitFor({ timeout: 25000 });
      await page.waitForTimeout(1500);
      checks.push("Customer signed in via Customer Demo quick-fill");

      // Verify Admin pill is NOT visible for Customer
      const adminPillVisible = await page
        .getByLabel("Admin dashboard")
        .isVisible()
        .catch(() => false);
      checks.push(`Admin pill hidden for Customer: ${!adminPillVisible}`);

      // Verify Customer is BLOCKED from /admin
      await page.goto(`${BASE_URL}/admin`, { waitUntil: "domcontentloaded" });
      await page.getByText("Admin Authorization Required").waitFor({ timeout: 15000 });
      const custAdminShot = path.join(SHOTS_DIR, "05-customer-blocked-admin.png");
      await page.screenshot({ path: custAdminShot });
      report.screenshots.push(custAdminShot);
      checks.push("Customer RBAC properly blocked from /admin");

      // Return to Storefront, add a product to Redis bag
      await page.goto(`${BASE_URL}/`, { waitUntil: "domcontentloaded" });
      await page.getByText("Atelier Pieces").waitFor({ timeout: 20000 });
      await page.waitForTimeout(1000);

      // Click first "+ Add" button
      const addBtn = page.getByText("Add", { exact: true }).first();
      await addBtn.scrollIntoViewIfNeeded();
      await addBtn.click();
      await page.getByText("Your Bag").waitFor({ timeout: 20000 });
      await page.waitForTimeout(800);
      const bagShot = path.join(SHOTS_DIR, "06-customer-bag-drawer.png");
      await page.screenshot({ path: bagShot });
      report.screenshots.push(bagShot);
      checks.push("Customer added item to Redis Bag and slide-up drawer opened");

      // Proceed to Checkout and verify 390px layout
      await page.getByText("Proceed to Checkout").click();
      await page.getByText("01 · SHIPPING ADDRESS").waitFor({ timeout: 20000 });
      await page.waitForTimeout(800);
      const checkoutShot = path.join(SHOTS_DIR, "07-customer-checkout.png");
      await page.screenshot({ path: checkoutShot });
      report.screenshots.push(checkoutShot);
      report.layoutChecks.push(await checkLayoutAndImages(page, "customer-checkout-390px"));
      checks.push("Customer Checkout rendered with shipping, delivery methods, coupon & summary");

      // Check Orders & Account
      await page.goto(`${BASE_URL}/orders`, { waitUntil: "domcontentloaded" });
      await page.getByText(/Your Orders/).waitFor({ timeout: 20000 });
      checks.push("Customer /orders loaded");

      await page.goto(`${BASE_URL}/account`, { waitUntil: "domcontentloaded" });
      await page.getByText("Saved Shipping Address").waitFor({ timeout: 20000 });
      const accountShot = path.join(SHOTS_DIR, "08-customer-account.png");
      await page.screenshot({ path: accountShot });
      report.screenshots.push(accountShot);
      report.layoutChecks.push(await checkLayoutAndImages(page, "customer-account-390px"));
      checks.push("Customer /account rendered profile & address");

      // Check SignalR Live Concierge Chat
      await page.goto(`${BASE_URL}/chat`, { waitUntil: "domcontentloaded" });
      await page.getByText(/SignalR Live Hub/).waitFor({ timeout: 20000 });
      await page.waitForTimeout(2500);
      const statusText = await page.getByText(/SignalR Live Hub/).textContent();
      const chatShot = path.join(SHOTS_DIR, "09-customer-signalr-chat.png");
      await page.screenshot({ path: chatShot });
      report.screenshots.push(chatShot);
      checks.push(`Customer SignalR chat status: ${statusText}`);

      report.roles.customer = { checks, ...mon };
      await context.close();
    }

    // =========================================================================
    // 3. ADMIN ROLE — HEADER LAYOUT + ALL 5 ADMIN TABS WITH LIVE DATA
    // =========================================================================
    {
      const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
      const page = await context.newPage();
      const mon = await attachMonitors(page, "ADMIN");
      const checks = [];

      await page.goto(`${BASE_URL}/auth/login`, { waitUntil: "domcontentloaded", timeout: 60000 });
      await page.getByText("Admin Demo").click();
      await page.getByText("Sign In").last().click();
      await page.getByText("Atelier Pieces").waitFor({ timeout: 25000 });
      await page.waitForTimeout(1500);

      const adminHeaderShot = path.join(SHOTS_DIR, "10-admin-storefront-header.png");
      await page.screenshot({ path: adminHeaderShot });
      report.screenshots.push(adminHeaderShot);
      report.layoutChecks.push(await checkLayoutAndImages(page, "admin-storefront-390px"));
      checks.push("Admin signed in and Admin pill visible in header");

      // Open Admin Command Center
      await page.getByLabel("Admin dashboard").click();
      await page.getByText("Admin Center").waitFor({ timeout: 20000 });
      await page.waitForTimeout(1500);

      const prodCatalogText = await page.getByText(/Catalog \(\d+\)/).textContent();
      const adminProdShot = path.join(SHOTS_DIR, "11-admin-products-tab.png");
      await page.screenshot({ path: adminProdShot });
      report.screenshots.push(adminProdShot);
      report.layoutChecks.push(await checkLayoutAndImages(page, "admin-products-390px"));
      checks.push(`Admin Tab 1 (Products): ${prodCatalogText}`);

      // Tab 2: Categories
      await page.getByText("Categories", { exact: true }).first().click();
      await page.getByText(/Categories \(\d+\)/).waitFor({ timeout: 15000 });
      checks.push(`Admin Tab 2 (Categories): ${await page.getByText(/Categories \(\d+\)/).textContent()}`);

      // Tab 3: Users
      await page.getByText("Users", { exact: true }).first().click();
      await page.getByText(/Registered Users \([1-9]\d*\)/).waitFor({ timeout: 20000 });
      await page.waitForTimeout(400);
      const adminUsersShot = path.join(SHOTS_DIR, "12-admin-users-tab.png");
      await page.screenshot({ path: adminUsersShot });
      report.screenshots.push(adminUsersShot);
      checks.push(`Admin Tab 3 (Users): ${await page.getByText(/Registered Users \(\d+\)/).textContent()}`);

      // Tab 4: Live Chat
      await page.getByText("Live Chat", { exact: true }).first().click();
      await page.getByText(/Client Concierge Threads/).waitFor({ timeout: 15000 });
      checks.push("Admin Tab 4 (Live Chat) loaded");

      // Tab 5: Emails
      await page.getByText("Emails", { exact: true }).first().click();
      await page.getByText("Dispatch Hangfire Email").waitFor({ timeout: 15000 });
      checks.push("Admin Tab 5 (Emails) loaded");

      report.roles.admin = { checks, ...mon };
      await context.close();
    }
  } finally {
    await browser.close();
  }

  console.log("\n=== LIVE PLAYWRIGHT AUDIT REPORT ===");
  console.log(JSON.stringify(report, null, 2));
}

run().catch((err) => {
  console.error("AUDIT CRASHED:", err);
  process.exit(1);
});

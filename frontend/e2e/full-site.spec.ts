import { test, expect, Page } from "@playwright/test";

const ADMIN_EMAIL = process.env.ADMIN_EMAIL || "admin@shopping.com";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "Admin@123456";
const CUSTOMER_EMAIL = process.env.CUSTOMER_EMAIL || "customer@shopping.com";
const CUSTOMER_PASSWORD = process.env.CUSTOMER_PASSWORD || "Customer@123456";

interface RuntimeIssues {
  pageErrors: string[];
  consoleErrors: string[];
  serverErrors: string[];
  failedRequests: string[];
}

function attachMonitors(page: Page): RuntimeIssues {
  const issues: RuntimeIssues = {
    pageErrors: [],
    consoleErrors: [],
    serverErrors: [],
    failedRequests: [],
  };

  page.on("pageerror", (err) => {
    issues.pageErrors.push(err.message);
  });

  page.on("console", (msg) => {
    if (msg.type() === "error") {
      issues.consoleErrors.push(msg.text());
    }
  });

  page.on("response", (res) => {
    const status = res.status();
    if (status >= 500) {
      issues.serverErrors.push(`${status} ${res.request().method()} ${res.url()}`);
    }
  });

  page.on("requestfailed", (req) => {
    const failure = req.failure()?.errorText || "unknown";
    if (!failure.includes("ERR_ABORTED")) {
      issues.failedRequests.push(`${req.method()} ${req.url()} -> ${failure}`);
    }
  });

  return issues;
}

async function loginAs(page: Page, email: string, password: string) {
  await page.goto("/auth/login", { waitUntil: "domcontentloaded" });
  const emailInput = page.getByPlaceholder("you@example.com");
  await expect(emailInput).toBeVisible({ timeout: 15000 });
  await emailInput.fill(email);
  await page.getByPlaceholder("••••••••").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).not.toHaveURL(/\/auth\/login/, { timeout: 10000 });
}

async function checkBrokenImages(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const imgs = Array.from(document.querySelectorAll("img"));
    return imgs
      .filter((img) => img.complete && img.naturalWidth === 0)
      .map((img) => img.getAttribute("src") || "(no src)");
  });
}

test.describe("1. Storefront & Product Discovery", () => {
  test("homepage loads products, images, hero, and has no runtime/5xx errors", async ({ page }) => {
    const issues = attachMonitors(page);
    await page.goto("/");

    await expect(page.getByRole("link", { name: "CURATED" })).toBeVisible();
    await expect(page.getByText(/Showing \d+ of \d+ pieces/)).toBeVisible();

    // Verify at least one product card renders
    const productLinks = page.locator('a[href^="/products/"]');
    const count = await productLinks.count();
    expect(count).toBeGreaterThan(0);

    // Wait for images to settle and check for broken images
    await page.waitForLoadState("networkidle");
    const brokenImages = await checkBrokenImages(page);
    expect(brokenImages, `Broken images found: ${brokenImages.join(", ")}`).toEqual([]);

    expect(issues.pageErrors, `Page errors: ${issues.pageErrors.join(" | ")}`).toEqual([]);
    expect(issues.serverErrors, `5xx responses: ${issues.serverErrors.join(" | ")}`).toEqual([]);
  });

  test("category filtering, search, sort, and empty state reset work", async ({ page }) => {
    const issues = attachMonitors(page);
    await page.goto("/");

    // Click a category pill (skip "All")
    const categoryButtons = page.locator("main button").filter({ hasNotText: /^(All|Previous|Next|Reset filters)$/ });
    if ((await categoryButtons.count()) > 0) {
      await categoryButtons.first().click();
      await page.waitForTimeout(400);
    }

    // Reset to All
    await page.getByRole("button", { name: "All", exact: true }).click();

    // Sort options
    const sortSelect = page.getByLabel("Sort products");
    await sortSelect.selectOption("priceasc");
    await page.waitForTimeout(300);
    await sortSelect.selectOption("pricedesc");
    await page.waitForTimeout(300);
    await sortSelect.selectOption("name");

    // Search for non-existent product -> empty state -> Reset filters
    const searchInput = page.getByPlaceholder("Search pieces...").first();
    await searchInput.fill("zzznonexistentpiece999");
    await expect(page.getByText("No pieces match your selection.")).toBeVisible({ timeout: 5000 });
    await page.getByRole("button", { name: "Reset filters" }).click();
    await expect(page.getByText(/Showing \d+ of \d+ pieces/)).toBeVisible();

    expect(issues.serverErrors).toEqual([]);
    expect(issues.pageErrors).toEqual([]);
  });

  test("pagination controls work if multiple pages exist", async ({ page }) => {
    await page.goto("/");
    const nextBtn = page.getByRole("button", { name: /Next/i });
    const prevBtn = page.getByRole("button", { name: /Previous/i });
    await expect(prevBtn).toBeDisabled();

    if (await nextBtn.isEnabled()) {
      await nextBtn.click();
      await expect(page.getByText(/Page 2 of/)).toBeVisible();
      await expect(prevBtn).toBeEnabled();
      await prevBtn.click();
      await expect(page.getByText(/Page 1 of/)).toBeVisible();
    }
  });
});

test.describe("2. Product Detail, Variants, Comments & Guest Gates", () => {
  test("product detail page renders details, variants, images, and guest gates", async ({ page }) => {
    const issues = attachMonitors(page);
    await page.goto("/");

    const firstProduct = page.locator('a[href^="/products/"]').first();
    await firstProduct.click();
    await expect(page).toHaveURL(/\/products\/\d+/);

    await page.waitForLoadState("networkidle");
    const brokenImages = await checkBrokenImages(page);
    expect(brokenImages, `Broken images on product detail: ${brokenImages.join(", ")}`).toEqual([]);

    // Customer Reviews section visible
    await expect(page.getByText(/Customer Reviews \(\d+\)/)).toBeVisible();
    await expect(page.getByRole("link", { name: "Sign in to write a review" })).toBeVisible();

    // Guest clicking Add to Bag should redirect to login with next=
    const addToBagBtn = page.getByRole("button", { name: /Add to Bag/i });
    if (await addToBagBtn.isVisible() && (await addToBagBtn.isEnabled())) {
      await addToBagBtn.click();
      await expect(page).toHaveURL(/\/auth\/login\?next=/);
    }

    expect(issues.pageErrors).toEqual([]);
    expect(issues.serverErrors).toEqual([]);
  });
});

test.describe("3. Authentication & Account Pages (Guest & Validation)", () => {
  test("auth pages load and validate forms", async ({ page }) => {
    const issues = attachMonitors(page);

    // Login validation
    await page.goto("/auth/login");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByText("Valid email is required")).toBeVisible();
    await expect(page.getByText("Password is required")).toBeVisible();

    // Invalid credentials
    await page.getByPlaceholder("you@example.com").fill("wrong@example.com");
    await page.getByPlaceholder("••••••••").fill("WrongPass123");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.locator("form").getByText(/invalid|failed|wrong|confirm|unauthorized/i)).toBeVisible({
      timeout: 8000,
    });

    // Register validation
    await page.goto("/auth/register");
    await page.getByRole("button", { name: /Create account/i }).click();
    await expect(page.getByText("Display name is required")).toBeVisible();

    // Forgot password, Reset password, Activate pages load without crash
    await page.goto("/auth/forgot-password");
    await expect(page.locator("h1")).toBeVisible();

    await page.goto("/auth/reset-password");
    await expect(page.locator("h1")).toBeVisible();

    await page.goto("/auth/activate");
    await expect(page.locator("h1")).toBeVisible();

    expect(issues.pageErrors).toEqual([]);
    expect(issues.serverErrors).toEqual([]);
  });

  test("guest access to protected/gated pages shows sign-in prompts without 500s", async ({ page }) => {
    const issues = attachMonitors(page);

    await page.goto("/account");
    await expect(page.getByText(/Sign in to manage your profile/i)).toBeVisible();

    await page.goto("/favorites");
    await expect(page.getByText(/Sign in to view your saved pieces/i)).toBeVisible();

    await page.goto("/orders");
    await expect(page.getByText(/Sign in to view your order history/i)).toBeVisible();

    await page.goto("/checkout");
    await expect(page.getByText(/Please sign in to complete your order/i)).toBeVisible();

    await page.goto("/admin");
    // Should deny access or prompt sign in for guest
    await expect(page.getByText(/Admin|Sign in|Access|Unauthorized|Forbidden/i).first()).toBeVisible();

    expect(issues.pageErrors).toEqual([]);
    expect(issues.serverErrors).toEqual([]);
  });
});

test.describe("4. Registration Flow", () => {
  test("registering a new user succeeds and navigates to activation", async ({ page }) => {
    const issues = attachMonitors(page);
    const ts = Date.now();
    const email = `e2e.user.${ts}@example.com`;

    await page.goto("/auth/register", { waitUntil: "domcontentloaded" });
    await page.getByPlaceholder("Helena McNeil", { exact: true }).fill("E2E Test User");
    await page.getByPlaceholder("helena", { exact: true }).fill(`e2euser${ts}`);
    await page.getByPlaceholder("helena@example.com", { exact: true }).fill(email);
    await page.locator('input[name="password"]').fill("Test@123456");
    await page.getByRole("button", { name: /Create account/i }).click();

    await expect(page).toHaveURL(/\/auth\/activate/, { timeout: 10000 });
    expect(issues.serverErrors, `5xx on register: ${issues.serverErrors.join(" | ")}`).toEqual([]);
    expect(issues.pageErrors).toEqual([]);
  });
});

test.describe("5. Authenticated User Flows (Bag, Favorites, Comments, Checkout, Orders, Account, Chat)", () => {
  test.beforeAll(async () => {
    // Allow the 30s API GlobalLimiter window to reset after Sections 1-4
    await new Promise((r) => setTimeout(r, 22000));
  });

  test("full shopping flow: login, favorite, comment, add to bag, checkout, orders, account", async ({ page }) => {
    const issues = attachMonitors(page);
    await loginAs(page, ADMIN_EMAIL, ADMIN_PASSWORD);

    // 1. Account page
    await page.goto("/account");
    await expect(page.getByText(ADMIN_EMAIL)).toBeVisible();

    // Update shipping address on Account page
    const saveAddressBtn = page.getByRole("button", { name: /Save Address/i });
    if (await saveAddressBtn.isVisible()) {
      await page.locator('input[name="firstName"]').fill("Store");
      await page.locator('input[name="lastName"]').fill("Admin");
      await page.locator('input[name="street"]').fill("123 Atelier Ave");
      await page.locator('input[name="city"]').fill("New York");
      await page.locator('input[name="state"]').fill("NY");
      await page.locator('input[name="zipCode"]').fill("10001");
      await saveAddressBtn.click();
      await expect(page.getByText(/saved|updated|success/i).first()).toBeVisible({ timeout: 5000 });
    }

    // 2. Product detail -> Favorite + Comment + Add to Bag (clear basket & pick an in-stock product)
    await page.request.delete("/api/v1/basket").catch(() => undefined);
    const prodRes = await page.request.get("/api/v1/products?pageNumber=1&pageSize=8&sort=name");
    expect(prodRes.ok(), `Products API returned ${prodRes.status()}`).toBeTruthy();
    const prodJson = await prodRes.json();
    const inStockProduct = prodJson.data.find((p: { id: number; stockQuantity: number }) => p.stockQuantity > 2);
    expect(inStockProduct, "Expected at least one in-stock product").toBeTruthy();

    await page.goto(`/products/${inStockProduct.id}`);
    await expect(page).toHaveURL(/\/products\/\d+/);

    // Post a comment
    const reviewText = `E2E Review ${Date.now()}`;
    await page.getByPlaceholder(/Share your thoughts/i).fill(reviewText);
    await page.getByRole("button", { name: "Post Review" }).click();
    await expect(page.getByText(reviewText)).toBeVisible({ timeout: 8000 });

    // Toggle favorite
    const favBtn = page.getByRole("button", { name: /favorite|wishlist/i }).first();
    if (await favBtn.isVisible()) {
      await favBtn.click();
      await page.waitForTimeout(400);
    }

    // Check Favorites page
    await page.goto("/favorites");
    await expect(page.getByRole("heading", { name: "Saved Wishlist" })).toBeVisible();

    // Go back to in-stock product and Add to Bag
    await page.goto(`/products/${inStockProduct.id}`);
    const addBtn = page.getByRole("button", { name: /Add to Bag/i });
    await expect(addBtn).toBeEnabled({ timeout: 5000 });
    await addBtn.click();

    // Basket drawer should open
    const bagHeading = page.getByRole("heading", { name: /Your Bag/i });
    await expect(bagHeading).toBeVisible({ timeout: 5000 });
    const drawer = page.locator("div.fixed.inset-0.z-50");

    // Increase quantity in drawer
    await drawer.getByRole("button", { name: "Increase quantity" }).first().click();
    await page.waitForTimeout(400);

    // Proceed to Checkout
    await drawer.getByRole("link", { name: /Checkout/i }).click();
    await expect(page).toHaveURL(/\/checkout/);

    // Coupon validation (invalid coupon)
    const couponInput = page.getByPlaceholder(/Coupon/i);
    if (await couponInput.isVisible()) {
      await couponInput.fill("INVALID999");
      await page.getByRole("button", { name: /Apply/i }).click();
      await expect(page.getByText(/invalid|not found|expired|not valid/i).first()).toBeVisible({ timeout: 5000 });
    }

    // Fill address if empty & Place Order
    await page.locator('input[name="firstName"]').fill("Store");
    await page.locator('input[name="lastName"]').fill("Admin");
    await page.locator('input[name="street"]').fill("123 Atelier Ave");
    await page.locator('input[name="city"]').fill("New York");
    await page.locator('input[name="state"]').fill("NY");
    await page.locator('input[name="zipCode"]').fill("10001");

    await page.getByRole("button", { name: /Place Order/i }).click();
    await expect(page).toHaveURL(/\/orders\/\d+/, { timeout: 10000 });
    await expect(page.getByRole("heading", { name: /Order #\d+/ })).toBeVisible();

    // Verify in /orders list
    await page.goto("/orders");
    await expect(page.getByRole("heading", { name: "Your Orders" })).toBeVisible();
    await expect(page.locator('a[href^="/orders/"]').first()).toBeVisible();

    expect(issues.pageErrors, `Page errors: ${issues.pageErrors.join(" | ")}`).toEqual([]);
    expect(issues.serverErrors, `5xx errors: ${issues.serverErrors.join(" | ")}`).toEqual([]);
  });

  test("chat widget and email notification bell work for authenticated user", async ({ page }) => {
    const issues = attachMonitors(page);
    await loginAs(page, ADMIN_EMAIL, ADMIN_PASSWORD);
    await page.goto("/");

    // Email notification bell
    const bellBtn = page.getByRole("button", { name: /email|notification/i }).first();
    if (await bellBtn.isVisible()) {
      await bellBtn.click();
    }

    // Customer chat widget
    const chatToggle = page.getByRole("button", { name: /chat|concierge/i }).first();
    if (await chatToggle.isVisible()) {
      await chatToggle.click();
      await expect(page.getByText("ATELIER CONCIERGE")).toBeVisible();
    }

    expect(issues.pageErrors).toEqual([]);
    expect(issues.serverErrors).toEqual([]);
  });

  test("customer role: RBAC blocks /admin, hides Admin nav, and allows full shopping + chat", async ({ page }) => {
    await page.waitForTimeout(25000);
    const issues = attachMonitors(page);
    await loginAs(page, CUSTOMER_EMAIL, CUSTOMER_PASSWORD);

    await page.goto("/");
    // Customer must NOT see Admin link in header
    await expect(page.getByRole("link", { name: /^Admin$/i })).toHaveCount(0);

    // Customer accessing /admin must see Admin Access Required
    await page.goto("/admin");
    await expect(page.getByRole("heading", { name: "Admin Access Required" })).toBeVisible({ timeout: 8000 });

    // Customer can access /account, /favorites, /orders
    await page.goto("/account");
    await expect(page.getByText(CUSTOMER_EMAIL)).toBeVisible();

    await page.goto("/favorites");
    await expect(page.getByRole("heading", { name: "Saved Wishlist" })).toBeVisible();

    // Clear any stale basket items, then Add to Bag -> Checkout -> Order (pick an in-stock product)
    await page.request.delete("/api/v1/basket").catch(() => undefined);
    const custProdRes = await page.request.get("/api/v1/products?pageNumber=1&pageSize=8&sort=name");
    expect(custProdRes.ok(), `Products API returned ${custProdRes.status()}`).toBeTruthy();
    const custProdJson = await custProdRes.json();
    const custInStock = custProdJson.data.find((p: { id: number; stockQuantity: number }) => p.stockQuantity > 1);
    expect(custInStock, "Expected at least one in-stock product").toBeTruthy();

    await page.goto(`/products/${custInStock.id}`);
    await expect(page).toHaveURL(/\/products\/\d+/);
    const addBtn = page.getByRole("button", { name: /Add to Bag/i });
    await expect(addBtn).toBeEnabled({ timeout: 5000 });
    await addBtn.click();

    const drawer = page.locator("div.fixed.inset-0.z-50");
    await expect(page.getByRole("heading", { name: /Your Bag/i })).toBeVisible({ timeout: 5000 });
    await drawer.getByRole("link", { name: /Checkout/i }).click();
    await expect(page).toHaveURL(/\/checkout/);

    await page.locator('input[name="firstName"]').fill("Demo");
    await page.locator('input[name="lastName"]').fill("Customer");
    await page.locator('input[name="street"]').fill("456 Mercer St");
    await page.locator('input[name="city"]').fill("New York");
    await page.locator('input[name="state"]').fill("NY");
    await page.locator('input[name="zipCode"]').fill("10013");

    await page.getByRole("button", { name: /Place Order/i }).click();
    await expect(page).toHaveURL(/\/orders\/\d+/, { timeout: 10000 });

    expect(issues.pageErrors, `Customer page errors: ${issues.pageErrors.join(" | ")}`).toEqual([]);
    expect(issues.serverErrors, `Customer 5xx errors: ${issues.serverErrors.join(" | ")}`).toEqual([]);
  });
});

test.describe("6. Admin Dashboard (All Tabs)", () => {
  test.beforeAll(async () => {
    await new Promise((r) => setTimeout(r, 25000));
  });

  test("admin can access all tabs: products, categories, users, chat, emails", async ({ page }) => {
    const issues = attachMonitors(page);
    await loginAs(page, ADMIN_EMAIL, ADMIN_PASSWORD);

    await page.goto("/admin", { waitUntil: "domcontentloaded" });
    await expect(page.getByText("CURATED ADMIN")).toBeVisible({ timeout: 10000 });

    // Switch through all tabs
    for (const tabLabel of ["Products", "Categories", "Users", "Live Chat", "Email SSE Stream"]) {
      const tabBtn = page.getByRole("button", { name: new RegExp(tabLabel, "i") }).first();
      await expect(tabBtn).toBeVisible();
      await tabBtn.click();
      await page.waitForTimeout(400);
    }

    // Create & delete a test category in Categories tab
    await page.getByRole("button", { name: /Categories/i }).first().click();
    const catName = `E2E-Cat-${Date.now()}`;
    const catNameInput = page.getByPlaceholder(/Category name|Outerwear/i).first();
    if (await catNameInput.isVisible()) {
      await catNameInput.fill(catName);
      const catDescInput = page.getByPlaceholder(/Description/i).first();
      if (await catDescInput.isVisible()) {
        await catDescInput.fill("E2E test category");
      }
      await page.getByRole("button", { name: /Create Category|Add Category/i }).click();
      await expect(page.getByText(catName)).toBeVisible({ timeout: 5000 });
    }

    // Users tab search
    await page.getByRole("button", { name: /Users/i }).first().click();
    await expect(page.getByText(ADMIN_EMAIL)).toBeVisible({ timeout: 5000 });

    expect(issues.pageErrors, `Admin page errors: ${issues.pageErrors.join(" | ")}`).toEqual([]);
    expect(issues.serverErrors, `Admin 5xx errors: ${issues.serverErrors.join(" | ")}`).toEqual([]);
  });
});

test.describe("7. Responsive Layout (Desktop 1280x800 & Mobile 375x812)", () => {
  const routesToCheck = ["/", "/auth/login", "/auth/register", "/favorites", "/orders", "/account", "/checkout"];

  for (const vp of [
    { name: "desktop", width: 1280, height: 800 },
    { name: "mobile", width: 375, height: 812 },
  ]) {
    test(`no horizontal overflow on ${vp.name} (${vp.width}x${vp.height})`, async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });

      for (const route of routesToCheck) {
        await page.goto(route);
        await page.waitForLoadState("domcontentloaded");
        const overflow = await page.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
        }));
        expect(
          overflow.scrollWidth,
          `Horizontal overflow on ${route} at ${vp.name}: scrollWidth=${overflow.scrollWidth} > innerWidth=${overflow.innerWidth}`
        ).toBeLessThanOrEqual(overflow.innerWidth);
      }

      if (vp.name === "mobile") {
        await page.goto("/");
        await expect(page.getByLabel("Mobile navigation")).toBeVisible();
      }
    });
  }
});

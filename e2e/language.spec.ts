import { expect, test } from "./fixtures";
import { heading } from "./reports";

test("switch the language to Spanish", async ({ page }) => {
    await page.goto("/");
    await expect(heading(page, "New Report")).toBeVisible();
    await expect(page.getByRole("tab", { name: "Explore" })).toBeVisible();

    await page.getByRole("button", { name: "Language" }).click();
    await page.getByRole("menuitem", { name: "Español" }).click();

    await expect(heading(page, "Nuevo reporte")).toBeVisible();
    await expect(page.getByRole("tab", { name: "Mapa" })).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("lang", "es");

    // The Explore page is not available in Spanish.
    await expect(page.getByRole("tab")).toHaveCount(2);
});

import { expect, test } from "./fixtures";
import { heading, map } from "./reports";

test("the map loads and shows the details of an existing report", async ({ page }) => {
    await page.goto("/");
    await expect(heading(page, "New Report")).toBeVisible();
    await expect(map(page).locator("canvas").first()).toBeVisible();

    // The marker is drawn on a canvas, so click until its data and icon have loaded.
    await expect(async () => {
        await map(page).click();
        await expect(map(page).getByText("Seeded bench report")).toBeVisible({ timeout: 1_000 });
    }).toPass({ timeout: 20_000 });

    await expect(map(page).getByText("Benches")).toBeVisible();
});

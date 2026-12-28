import { Page } from "@playwright/test";

import { amenityDetail, expect, fakeJwt, test } from "./fixtures";
import { field } from "./reports";

const login = async (page: Page, password: string) => {
    await page.getByLabel("Username").fill("admin");
    await page.getByLabel("Password").fill(password);
    await page.getByRole("button", { name: "Login", exact: true }).click();
};

test("log in and edit a report", async ({ api, page }) => {
    // A protected page sends the user to the login page, then back again.
    await page.goto("/reports/amenity");
    await expect(page).toHaveURL("/reports/login");
    await login(page, "correct-password");
    await expect(page).toHaveURL("/reports/amenity");

    await page.getByRole("row", { name: "42" }).getByRole("link", { name: "Edit" }).click();
    await expect(page).toHaveURL("/reports/amenity/42");
    await expect(page.getByText("Editing Amenity: 42")).toBeVisible();

    const description = field(page, "amenity-description");
    await expect(description).toHaveValue(amenityDetail.description);
    await description.fill("edited description");
    // The same buttons are at the top and bottom of the form.
    await page.getByRole("button", { name: "Save" }).first().click();
    await expect(page.getByText("The changes were successfully saved.")).toBeVisible();

    // Only the description changes. Everything else is sent back as it was received.
    const update = api.write("/admin/amenity/42");
    expect(update.headers()["authorization"]).toBe(`Bearer ${fakeJwt}`);
    expect(update.postDataJSON()).toMatchObject({ ...amenityDetail, description: "edited description" });

    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page).toHaveURL("/reports/amenity");
});

test("a wrong password is rejected", async ({ page }) => {
    await page.goto("/reports/login");
    await login(page, "wrong-password");
    await expect(page.getByText("Invalid username or password.")).toBeVisible();
    await expect(page).toHaveURL("/reports/login");
});

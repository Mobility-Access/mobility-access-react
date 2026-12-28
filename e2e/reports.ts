import { expect, Page } from "@playwright/test";

export const map = (page: Page) => page.locator("#map");

// The fields use the ids set by the app, which do not depend on the version of MUI.
export const field = (page: Page, id: string) => page.locator(`[id="${id}"]`);

export const heading = (page: Page, name: string) => page.getByRole("heading", { name, exact: true });

export const clickNext = (page: Page) => page.getByRole("button", { name: "Next", exact: true }).click();

export const choose = async (page: Page, id: string, option: string | RegExp) => {
    await field(page, id).click();
    await page.getByRole("listbox").getByText(option, { exact: true }).click();
    await expect(page.getByRole("listbox")).toBeHidden();
};

export const pickLocation = async (page: Page) => {
    // Away from the centre, where the seeded report is.
    const box = await map(page).boundingBox();
    if (!box) {
        throw new Error("The map is not visible");
    }
    await map(page).click({ position: { x: box.width * 0.35, y: box.height * 0.6 } });
    await expect(page.getByText("Success! Click Next to continue.")).toBeVisible();
};

export const fillPersonalDetails = async (page: Page) => {
    await expect(heading(page, "Personal Details")).toBeVisible();
    await choose(page, "gender", "Other");
    await field(page, "gender-self-description").fill("self described");

    // This is a multiple choice list that stays open until OK is clicked.
    await field(page, "identity").click();
    await page.getByRole("option", { name: "White" }).click();
    await page.getByRole("listbox").getByText("OK", { exact: true }).click();
    await expect(page.getByRole("listbox")).toBeHidden();

    await choose(page, "birth-year", "1980");
    await clickNext(page);
};

export const fillAdditionalDetailsAndSubmit = async (page: Page) => {
    await expect(heading(page, "Additional Details")).toBeVisible();
    await choose(page, "disability", "No");
    await page.locator("#terms-and-conditions-checkbox").check();
    await page.getByRole("button", { name: "Submit", exact: true }).click();
    await expect(heading(page, "Success!")).toBeVisible();
};

// The answers given by the two functions above, as the API receives them.
export const expectedPersonalDetails = {
    birth_year: 1980,
    date: expect.any(Number),
    disability: "no",
    gender: "other - self described",
    geom: [expect.any(Number), expect.any(Number)],
    race: ["white"],
};

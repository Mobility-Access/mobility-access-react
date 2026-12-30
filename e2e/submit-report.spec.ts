import { expect, test } from "./fixtures";
import {
    choose,
    clickNext,
    expectedPersonalDetails,
    field,
    fillAdditionalDetailsAndSubmit,
    fillPersonalDetails,
    heading,
    map,
    pickLocation,
} from "./reports";

test("submit a missing amenity report", async ({ api, page }) => {
    await page.goto("/");
    await page.getByText("Suggest a Missing Amenity").click();

    // A location is required.
    await expect(heading(page, "Location")).toBeVisible();
    await clickNext(page);
    await expect(page.getByText("You must choose a location on the map before continuing.")).toBeVisible();
    await pickLocation(page);
    await clickNext(page);

    // So are the type and description.
    await expect(heading(page, "Missing Amenity Details")).toBeVisible();
    await clickNext(page);
    await expect(page.getByText("Required", { exact: true })).toHaveCount(2);
    await choose(page, "amenity", "Benches");
    await field(page, "amenity-description").fill("No bench at the bus stop");
    await clickNext(page);

    await fillPersonalDetails(page);
    await fillAdditionalDetailsAndSubmit(page);

    expect(api.write("/api/amenity").postDataJSON()).toMatchObject({
        ...expectedPersonalDetails,
        amenity_type: "benches",
        description: "No bench at the bus stop",
        type: "amenity",
    });

    await page.getByRole("button", { name: "New Report" }).click();
    await expect(page.getByText("Suggest a Missing Amenity")).toBeVisible();
});

test("submit a hazard report", async ({ api, page }) => {
    await page.goto("/");
    await page.getByText("Report a Hazard or Concern").click();
    await pickLocation(page);
    await clickNext(page);

    await expect(heading(page, "Hazard or Concern")).toBeVisible();
    await choose(page, "hazard-type", "Sidewalk issue");
    await choose(page, "hazard-subtype-sidewalk", "Slope issues (e.g. driveways)");
    await field(page, "hazard-description").fill("Steep driveway");
    await field(page, "hazard-suggested-solution").fill("Level the sidewalk");
    await clickNext(page);

    await fillPersonalDetails(page);
    await fillAdditionalDetailsAndSubmit(page);

    expect(api.write("/api/hazard").postDataJSON()).toMatchObject({
        ...expectedPersonalDetails,
        description: "Steep driveway",
        hazard_subtype: "slope issues (eg. driveways)",
        hazard_type: "side walk infrastructure issue",
        suggestedSolution: "Level the sidewalk",
        type: "hazard-concern",
    });
});

test("submit an incident report", async ({ api, page }) => {
    await page.goto("/");
    await page.getByText("Report an Incident").click();
    await pickLocation(page);
    await clickNext(page);

    await expect(heading(page, "Incident Details")).toBeVisible();
    await choose(page, "incident-type", "Fall");
    await choose(page, "incident-fall-type", "Slipped");
    await choose(page, "incident-involvement", "This happened to me");
    await choose(page, "incident-injury-severity", "Not injured");
    await clickNext(page);

    await expect(heading(page, "Incident Description")).toBeVisible();
    await field(page, "incident-description").fill("Slipped on ice");
    await clickNext(page);

    await fillPersonalDetails(page);
    await fillAdditionalDetailsAndSubmit(page);

    expect(api.write("/api/incident").postDataJSON()).toMatchObject({
        ...expectedPersonalDetails,
        description: "Slipped on ice",
        incident_type: "fall",
        incident_with: "slipped",
        injury_type: "no injury",
        involvement: "self",
        type: "incident",
    });
});

test.describe("on a small screen", () => {
    test.use({ viewport: { width: 390, height: 844 } });

    // Small screens choose the location first, then show the form in a full screen dialog.
    test("submit a missing amenity report", async ({ api, page }) => {
        await page.goto("/");
        await map(page).getByRole("button", { name: "New Report" }).click();
        await pickLocation(page);
        await clickNext(page);

        await page.getByRole("dialog").getByText("Suggest a Missing Amenity").click();
        await choose(page, "amenity", "Benches");
        await field(page, "amenity-description").fill("No bench at the bus stop");
        await clickNext(page);

        await fillPersonalDetails(page);
        await fillAdditionalDetailsAndSubmit(page);

        expect(api.write("/api/amenity").postDataJSON()).toMatchObject({
            ...expectedPersonalDetails,
            amenity_type: "benches",
            description: "No bench at the bus stop",
        });

        await page.getByRole("button", { name: "Close" }).click();
        await expect(page.getByRole("dialog")).toBeHidden();
    });
});

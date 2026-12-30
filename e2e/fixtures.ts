import { test as base, expect, Page, Request } from "@playwright/test";

const API_PATH = "/mock-api";

// Centre of VITE_DEFAULT_EXTENT in playwright.config.ts, so this report is drawn in the middle of the map.
export const MAP_CENTER = [-10778280.25, 7500000];

export const seededAmenity = {
    type: "Feature",
    geometry: { type: "Point", coordinates: MAP_CENTER },
    properties: {
        id: 42,
        type: "amenity",
        amenity_type: "benches",
        date: 1700000000000,
        date_reported: 1700000000000,
        description: "seeded bench report",
    },
};

export const amenityDetail = {
    archived: false,
    amenity_type: "benches",
    birth_year: 1980,
    date: 1700000000000,
    description: "seeded bench report",
    disability: "no",
    disability_type: "",
    gender: "female",
    geom: MAP_CENTER,
    heard_about: "",
    mobility_aid: "",
    mobility_aid_type: "",
    race: "white",
    suggestedSolution: "",
    visible: true,
};

const TRANSPARENT_PNG = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
    "base64"
);

const base64Url = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");

// An unsigned token that react-jwt will treat as unexpired.
export const fakeJwt = `${base64Url({ alg: "none", typ: "JWT" })}.${base64Url({ exp: 4102444800 })}.signature`;

export class MockApi {
    readonly unexpectedRequests: string[] = [];
    private readonly writes: Request[] = [];

    // The only write to the given API path. Fails if there were none, or if it was sent twice.
    write(path: string): Request {
        const matches = this.writes.filter((request) => new URL(request.url()).pathname === `${API_PATH}${path}`);
        expect(matches, `POST requests to ${path}`).toHaveLength(1);
        return matches[0];
    }

    async install(page: Page) {
        // Playwright uses the most recently added route first, so this one is the fallback.
        await page.route("**/*", (route) => {
            const url = new URL(route.request().url());

            if (url.hostname === "localhost" && !url.pathname.startsWith(API_PATH)) {
                return route.continue();
            }

            this.unexpectedRequests.push(`${route.request().method()} ${url.href}`);
            return route.abort();
        });

        await page.route(/tile\.openstreetmap\.org/, (route) =>
            route.fulfill({
                body: TRANSPARENT_PNG,
                contentType: "image/png",
                headers: { "Access-Control-Allow-Origin": "*" },
            })
        );

        for (const type of ["amenity", "hazard", "incident"]) {
            await page.route(new RegExp(`${API_PATH}/api/${type}(\\?.*)?$`), (route) => {
                if (route.request().method() === "POST") {
                    this.writes.push(route.request());
                    const report = route.request().postDataJSON();
                    return route.fulfill({
                        json: {
                            type: "Feature",
                            geometry: { type: "Point", coordinates: report.geom },
                            properties: { ...report, id: 100 },
                        },
                    });
                }

                const features = type === "amenity" ? [seededAmenity] : [];
                return route.fulfill({
                    json: { type: "FeatureCollection", features, totalCount: features.length },
                });
            });
        }

        await page.route(`**${API_PATH}/admin/token`, (route) => {
            this.writes.push(route.request());
            const expected = `Basic ${Buffer.from("admin:correct-password").toString("base64")}`;

            return route.request().headers()["authorization"] === expected
                ? route.fulfill({ json: { duration: 3600, token: fakeJwt } })
                : route.fulfill({ status: 401, json: {} });
        });

        await page.route(`**${API_PATH}/admin/amenity/42`, (route) => {
            if (route.request().method() === "POST") {
                this.writes.push(route.request());
                return route.fulfill({ json: { success: true } });
            }

            return route.fulfill({ json: { success: true, feature: amenityDetail } });
        });
    }
}

// Every test runs against the mock API, and fails on an uncaught page error or an unmocked request.
export const test = base.extend<{ api: MockApi }>({
    api: [
        async ({ page }, use) => {
            const api = new MockApi();
            const pageErrors: string[] = [];
            page.on("pageerror", (error) => pageErrors.push(error.stack ?? error.message));
            await api.install(page);

            await use(api);

            expect(pageErrors, "uncaught page errors").toEqual([]);
            expect(api.unexpectedRequests, "unmocked requests").toEqual([]);
        },
        { auto: true },
    ],
});

export { expect };

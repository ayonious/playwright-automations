import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium, type Locator, type Page } from "playwright";

type EventDraft = {
  groupUrl: string;
  title: string;
  date: string;
  startTime: string;
  location: string;
  description: string;
};

const configPath = process.argv[2] ?? "event.json";
const draft = JSON.parse(await readFile(resolve(configPath), "utf8")) as EventDraft;
const profilePath = resolve("meetup-profile");

async function firstVisible(...locators: Locator[]): Promise<Locator> {
  for (const locator of locators) {
    if (await locator.count() && await locator.first().isVisible()) return locator.first();
  }
  throw new Error("Expected Meetup editor control was not found.");
}

async function setStart(page: Page, date: string, time: string) {
  const dateInput = page.locator('input[type="date"]');
  if (await dateInput.count()) {
    await dateInput.first().fill(date);
  } else {
    throw new Error("Meetup did not expose a date input; update the date selector in src/create-draft.ts.");
  }

  const timeInput = page.locator('input[type="time"]');
  if (await timeInput.count()) {
    await timeInput.first().fill(time);
    return;
  }

  const [hour, minute] = time.split(":");
  const hourInput = await firstVisible(
    page.locator('input[aria-label*="Startzeit"]').filter({ hasText: "" }),
    page.getByRole("spinbutton").nth(0),
  );
  const minuteInput = page.getByRole("spinbutton").nth(1);
  await hourInput.fill(hour);
  await minuteInput.fill(minute);
}

const context = await chromium.launchPersistentContext(profilePath, { headless: false });
const page = context.pages()[0] ?? await context.newPage();

try {
  await page.goto(draft.groupUrl);
  await page.getByPlaceholder(/Eventname|Event name/i).fill(draft.title);
  await setStart(page, draft.date, draft.startTime);
  await page.getByText(/Beschreibung|Description/i).locator("..").getByRole("textbox").fill(draft.description);

  const location = await firstVisible(
    page.getByPlaceholder(/Ort suchen|Search or add location/i),
    page.getByRole("textbox", { name: /Ort|Location/i }),
  );
  await location.fill(draft.location);
  await location.press("ArrowDown");
  await location.press("Enter");

  if (await page.getByPlaceholder(/Eventname|Event name/i).inputValue() !== draft.title) {
    throw new Error("Meetup did not retain the event title.");
  }
  await page.getByRole("button", { name: /Als Entwurf speichern|Save as draft/i }).click();
  await page.waitForTimeout(1_000);
  console.log(`Saved Meetup draft: ${draft.title}`);
} finally {
  await context.close();
}

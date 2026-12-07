import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";

const GLB = readFileSync("public/models/reed-vase.glb");

// Software WebGL is slow, so give the first render room.
async function openViewer(page: Page) {
  await page.goto("/viewer");
  const stage = page.getByTestId("stage");
  await expect(stage).toHaveAttribute("data-mode", "3d");
  await expect(stage.locator("canvas")).toBeVisible();
  // The panel lists the model's materials once it has loaded.
  await expect(page.getByLabel("Part").locator("option")).toHaveCount(4, {
    timeout: 30_000,
  });
  return stage;
}

async function stopSpin(page: Page) {
  await page.getByLabel(/Auto-rotate speed/).fill("0");
  await page.waitForTimeout(400);
}

test("the default model loads, and changing a material changes the picture", async ({
  page,
}) => {
  // Three full-page/canvas screenshots with software WebGL: on a slow CI runner the
  // default 30 s was not enough (flaky timeouts), so give this test room.
  test.setTimeout(120_000);
  const stage = await openViewer(page);
  await expect(page.getByTestId("model-name")).toContainText("reed-vase.glb");
  await stopSpin(page);

  const before = await stage.screenshot({ timeout: 60_000 });
  await page.screenshot({ path: "evidence/viewer/default.png" });

  await page.getByLabel("Part").selectOption({ label: "Reed body" });
  await page.getByLabel("Colour").fill("#2f6bd0");
  await page.getByLabel("Metalness").fill("0.8");
  await page.waitForTimeout(500);
  const after = await stage.screenshot({ timeout: 60_000 });
  expect(after.equals(before)).toBe(false);
  await page.screenshot({ path: "evidence/viewer/configured.png" });

  await page.getByLabel("Wireframe").check();
  await page.getByLabel("Environment").selectOption("night");
  await page.waitForTimeout(500);
  await page.screenshot({ path: "evidence/viewer/wireframe-night.png" });
});

test("clicking a part in the scene selects it in the panel", async ({ page }) => {
  const stage = await openViewer(page);
  await stopSpin(page);
  await expect(page.getByLabel("Part")).toHaveValue("all");
  const box = (await stage.boundingBox())!;
  // The vase body sits in the middle of the framed scene.
  await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.45);
  await expect(page.getByLabel("Part")).not.toHaveValue("all");
  await expect(page.getByLabel("Part").locator("option:checked")).toHaveText(
    "Reed body",
  );
});

test("dropping a .glb file loads it; a wrong file shows an error", async ({
  page,
}) => {
  await openViewer(page);

  await page.getByLabel("Open a .glb file").setInputFiles({
    name: "notes.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("hello"),
  });
  await expect(page.locator("p[role=alert]")).toContainText("Only .glb files");

  await page.getByLabel("Open a .glb file").setInputFiles({
    name: "my-vase.glb",
    mimeType: "model/gltf-binary",
    buffer: GLB,
  });
  await expect(page.getByTestId("model-name")).toContainText("my-vase.glb");
  await expect(page.getByLabel("Part").locator("option")).toHaveCount(4);
  await expect(page.locator("p[role=alert]")).toHaveCount(0);
});

test("a corrupt .glb falls back to the default model with a message", async ({
  page,
}) => {
  await openViewer(page);
  await page.getByLabel("Open a .glb file").setInputFiles({
    name: "broken.glb",
    mimeType: "model/gltf-binary",
    buffer: Buffer.from("this is not a glb"),
  });
  await expect(page.locator("p[role=alert]")).toContainText("could not be read");
  await expect(page.getByTestId("model-name")).toContainText("reed-vase.glb");
});

test("reduced motion gets a static poster and loads no 3D code until asked", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const scripts: string[] = [];
  page.on("response", (r) => {
    if (r.request().resourceType() === "script") scripts.push(r.url());
  });
  await page.goto("/viewer");
  const stage = page.getByTestId("stage");
  await expect(stage).toHaveAttribute("data-mode", "static");
  await expect(stage.locator("canvas")).toHaveCount(0);
  await expect(page.getByRole("status")).toContainText("reduced motion");
  await page.waitForLoadState("networkidle");
  const before = scripts.length;
  await page.screenshot({ path: "evidence/viewer/reduced-motion.png" });

  await page.getByRole("button", { name: "Start the 3D scene" }).click();
  await expect(stage).toHaveAttribute("data-mode", "3d");
  await expect(stage.locator("canvas")).toBeVisible();
  expect(scripts.length).toBeGreaterThan(before);
  // Auto-rotate stays off for this visitor until they choose otherwise.
  await expect(page.getByLabel(/Auto-rotate speed/)).toHaveValue("0");
});

import { chromium } from 'playwright';
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
await page.getByRole('button', { name: 'Settings' }).click();
await page.getByRole('button', { name: 'Restore sample campaign' }).click();
await page.waitForTimeout(400);
await page.keyboard.press('Escape');

// Card editor
await page.getByRole('button', { name: 'Cast' }).click();
await page.getByRole('button', { name: 'Edit' }).first().click();
await page.waitForSelector('.marinara-shell');
await page.screenshot({ path: '/opt/cursor/artifacts/marinara_card.png' });

// Docked compendium beside card
await page.getByRole('button', { name: 'SRD' }).click();
await page.waitForSelector('.compendium-dock');
await page.screenshot({ path: '/opt/cursor/artifacts/compendium_dock_card.png' });

// Back to play and open full compendium
await page.getByRole('button', { name: '← Back' }).click();
await page.getByRole('button', { name: 'Compendium' }).click();
await page.waitForSelector('.compendium-dock');
await page.getByRole('button', { name: 'Monsters' }).click();
await page.getByRole('button', { name: /Aboleth/ }).first().click();
await page.waitForTimeout(300);
await page.screenshot({ path: '/opt/cursor/artifacts/srd_compendium.png' });

// Dock next to game area
await page.keyboard.press('Escape');
await page.screenshot({ path: '/opt/cursor/artifacts/compendium_dock_game.png' });
console.log('shots ok');
await browser.close();

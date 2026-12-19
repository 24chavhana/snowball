import { test, expect } from '@playwright/test';

test('demo journey flow: home -> plan -> radar -> what-if -> recovery -> results', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });

  // Home
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /When fog delays/i })).toBeVisible();
  await expect(page.getByText('Simulated data')).toBeVisible();

  // Plan (empty by default, load demo)
  await page.getByRole('link', { name: 'Plan a journey' }).click();
  await expect(page.getByText('Tell us what must not be missed')).toBeVisible();
  await page.getByRole('button', { name: 'Or load the demo journey' }).click();
  await expect(page.getByText('Delhi → Jaipur')).toBeVisible();

  // Radar (Live fog + 4 consequences)
  await page.getByRole('button', { name: /Simulate fog delay/i }).click();
  await expect(page.getByText('What the fog touches')).toBeVisible();
  await expect(page.getByText('Your connecting flight is missed')).toBeVisible();

  // What-If Lab sweep
  await page.getByRole('tab', { name: /What-If Lab/i }).click();
  await expect(page.getByText(/Safe margin/i)).toBeVisible();
  await page.getByRole('button', { name: /Save scenario/i }).click();
  await expect(page.getByText(/Saved what-if scenarios/i)).toBeVisible();

  // Recovery
  await page.getByRole('tab', { name: /Live fog/i }).click();
  await page.getByRole('button', { name: /Recover my journey/i }).click();
  await expect(page.getByText('Alternative train')).toBeVisible();
  await expect(page.getByText('Rs 1,800')).toBeVisible();
  await page.getByRole('button', { name: 'Why not the flight?' }).click();
  await expect(page.getByText(/exceeds your budget/i)).toBeVisible();

  // Results (real measured batch numbers)
  await page.getByRole('link', { name: 'Results' }).click();
  await expect(page.getByText('Proof, not promises')).toBeVisible();
  await expect(page.getByText('Measured · seed 2026')).toBeVisible();

  expect(errors).toEqual([]);
});

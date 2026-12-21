import { expect, test, type Page } from '@playwright/test';

async function completeFirstRunOnboarding(page: Page) {
  const startInput = page.getByLabel('Workday Start');
  await expect(startInput).toBeVisible();
  await startInput.fill('09:00');
  await page.getByLabel('Workday End').fill('18:00');
  await page.getByLabel('Lunch Anchor').fill('12:00');
  await page.getByRole('button', { name: 'Start Healthy Workday' }).click();
  await expect(page.getByRole('dialog', { name: 'Welcome to Cadence' })).toBeHidden();
  await expect(page.getByRole('heading', { name: /Daily Timeline/i })).toBeVisible();
}

test.describe('Cadence v0.1.0 E2E', () => {
  test('1. completes first-run onboarding in under 60s and loads dashboard with zero errors', async ({
    page,
  }) => {
    // Arrange
    const consoleErrors: string[] = [];
    const failedUrls: string[] = [];
    const pageErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(`${msg.text()} [${msg.location().url}]`);
    });
    page.on('response', (res) => {
      if (res.status() >= 400) failedUrls.push(`${res.status()} ${res.url()}`);
    });
    page.on('pageerror', (err) => {
      pageErrors.push(err.message);
    });
    const startedAt = Date.now();

    // Act
    await page.goto('/');
    const onboardingDialog = page.getByRole('dialog', { name: 'Welcome to Cadence' });
    await expect(onboardingDialog).toBeVisible();
    await page.getByLabel('Workday Start').fill('08:30');
    await page.getByLabel('Workday End').fill('17:30');
    await page.getByLabel('Lunch Anchor').fill('12:30');
    await page.getByRole('button', { name: 'Start Healthy Workday' }).click();
    await expect(onboardingDialog).toBeHidden();
    const timelineHeading = page.getByRole('heading', { name: /Daily Timeline/i });
    await expect(timelineHeading).toBeVisible();
    const elapsedMs = Date.now() - startedAt;

    // Assert
    expect(elapsedMs).toBeLessThan(60_000);
    await expect(page.getByTestId('timecard-status-badge')).toHaveText('Working');
    await expect(page.getByTestId('active-timer-countdown')).toBeVisible();
    await expect(page.getByText('08:30–17:30')).toBeVisible();
    expect(failedUrls).toEqual([]);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('2. records Lunch Out -> Lunch In punches and renders overrun delta badge & balance', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/');
    await completeFirstRunOnboarding(page);

    // Act
    await page.getByRole('button', { name: 'Lunch Out' }).click();
    await expect(page.getByTestId('timecard-status-badge')).toHaveText('On Lunch');
    await page.getByRole('button', { name: 'Lunch In' }).click();

    // Assert
    await expect(page.getByTestId('timecard-status-badge')).toHaveText('Working');
    await expect(page.getByTestId('lunch-overrun-badge')).toHaveText('+15m over');
    await expect(page.getByTestId('expected-exit-time')).toHaveText('18:15');
    await expect(page.getByTestId('hour-balance-pill')).toContainText('Deficit');
    await expect(page.getByTestId('hour-balance-pill')).toContainText('-360m');
  });

  test('3. creates local-only event with v0.3.0 notice and hides/unhides a calendar meeting locally', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/');
    await completeFirstRunOnboarding(page);

    // Act — create local-only event
    await page.getByRole('button', { name: 'New Event' }).click();
    const dialog = page.getByRole('dialog', { name: 'New Local Event' });
    await expect(dialog).toBeVisible();
    const notice = dialog.getByText(
      'Stored locally in Cadence SQLite. External calendar writes arrive in v0.3.0.',
    );
    await expect(notice).toBeVisible();
    await dialog.getByLabel('Title').fill('Deep Architecture Review');
    await dialog.getByLabel('Start time').fill('14:30');
    await dialog.getByLabel('Duration (minutes)').fill('45');
    await dialog.getByRole('button', { name: 'Add Event' }).click();
    await expect(dialog).toBeHidden();

    // Act — hide & unhide synced meeting locally
    await page.getByRole('button', { name: 'Hide Daily Standup' }).click();
    const hiddenRegion = page.getByRole('region', { name: 'Locally hidden meetings' });
    await expect(hiddenRegion).toBeVisible();
    await page.getByRole('button', { name: 'Unhide Daily Standup' }).click();

    // Assert
    await expect(page.getByTestId('timeline-list').getByText('Deep Architecture Review')).toBeVisible();
    await expect(page.getByRole('region', { name: 'Locally hidden meetings' })).toBeHidden();
    await expect(page.getByRole('button', { name: 'Hide Daily Standup' })).toBeVisible();
  });

  test('4. toggles Auto-DND to suppress Tier 2/3 alerts and hide mini-widget, and closes Settings with Escape', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/');
    await completeFirstRunOnboarding(page);

    // Act — preview mini-widget and Tier 2 toast before DND
    await page.getByRole('button', { name: 'Mini-Widget' }).click();
    const miniWidget = page.getByTestId('floating-mini-widget');
    await expect(miniWidget).toBeVisible();

    await page.getByRole('button', { name: 'Preview Alerts' }).click();
    await page.getByRole('button', { name: 'Test Tier 2 Toast' }).click();
    await expect(page.getByTestId('tier2-toast')).toBeVisible();

    // Act — enable DND
    await page.getByRole('button', { name: 'DND: OFF' }).click();
    const dndOnBtn = page.getByRole('button', { name: 'DND: ON' });
    await expect(dndOnBtn).toHaveAttribute('aria-pressed', 'true');

    // Attempt Tier 3 alert while DND is active
    await page.getByRole('button', { name: 'Preview Alerts' }).click();
    await expect(page.getByText('Suppressed while DND is active')).toBeVisible();
    await page.getByRole('button', { name: 'Test Tier 3 Calm Break' }).click();

    // Act — open Settings modal and dismiss with Escape
    await page.getByRole('button', { name: 'Settings' }).click();
    const settingsDialog = page.getByRole('dialog', { name: 'Preferences' });
    await expect(settingsDialog).toBeVisible();
    await page.keyboard.press('Escape');

    // Assert
    await expect(page.getByTestId('tier2-toast')).toBeHidden();
    await expect(page.getByTestId('tier3-calm-break')).toBeHidden();
    await expect(miniWidget).toHaveAttribute('data-hidden-by-dnd', 'true');
    await expect(miniWidget).toBeHidden();
    await expect(settingsDialog).toBeHidden();
  });

  test('5. verifies Dark/Light WCAG AA tokens and decoupled locale vs country_code in Settings', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/');
    await completeFirstRunOnboarding(page);
    const darkThemeAttr = await page.evaluate(() => document.documentElement.dataset.theme);

    // Act — switch to Light mode and read CSS custom property tokens
    await page.getByRole('button', { name: 'Light' }).click();
    await expect(page.getByRole('button', { name: 'Dark' })).toBeVisible();
    const lightTokens = await page.evaluate(() => {
      const style = getComputedStyle(document.documentElement);
      return {
        theme: document.documentElement.dataset.theme,
        emerald: style.getPropertyValue('--emerald-text').trim().toLowerCase(),
        amber: style.getPropertyValue('--amber-text').trim().toLowerCase(),
        danger: style.getPropertyValue('--danger-text').trim().toLowerCase(),
        focus: style.getPropertyValue('--focus-text').trim().toLowerCase(),
      };
    });

    // Act — decouple locale (pt-BR) and country_code (US) in Settings
    await page.getByRole('button', { name: 'Settings' }).click();
    const settingsDialog = page.getByRole('dialog', { name: 'Preferences' });
    await settingsDialog.getByRole('tab', { name: 'Desktop & Shortcuts' }).click();
    await settingsDialog.getByLabel('Interface language (locale)').selectOption('pt-BR');
    const countryInput = settingsDialog.getByLabel('Holiday country code');
    await countryInput.fill('US');
    await settingsDialog.getByRole('button', { name: 'Save Preferences' }).click();
    await expect(settingsDialog).toBeHidden();

    // Check translated heading before re-opening modal (Radix sets aria-hidden on background)
    const ptHeadingVisible = await page.getByRole('heading', { name: 'Ponto do Dia' }).isVisible();

    // Re-open Settings in pt-BR to verify country_code stayed US independently of locale
    await page.getByRole('button', { name: 'Configurações' }).click();
    const ptDialog = page.getByRole('dialog', { name: 'Preferências' });
    await ptDialog.getByRole('tab', { name: 'Desktop e Atalhos' }).click();
    const persistedLocale = await ptDialog.getByLabel('Idioma da interface (locale)').inputValue();
    const persistedCountry = await ptDialog.getByLabel('País dos feriados').inputValue();

    // Assert
    expect(darkThemeAttr).toBe('dark');
    expect(lightTokens.theme).toBe('light');
    expect(lightTokens.emerald).toBe('#047857');
    expect(lightTokens.amber).toBe('#b45309');
    expect(lightTokens.danger).toBe('#b91c1c');
    expect(lightTokens.focus).toBe('#4338ca');
    expect(persistedLocale).toBe('pt-BR');
    expect(persistedCountry).toBe('US');
    expect(ptHeadingVisible).toBe(true);
  });

  test('6. renders standalone ?surface=mini-widget pill cleanly with idle fade and zero errors', async ({
    page,
  }) => {
    // Arrange
    const consoleErrors: string[] = [];
    const failedUrls: string[] = [];
    const pageErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(`${msg.text()} [${msg.location().url}]`);
    });
    page.on('response', (res) => {
      if (res.status() >= 400) failedUrls.push(`${res.status()} ${res.url()}`);
    });
    page.on('pageerror', (err) => {
      pageErrors.push(err.message);
    });

    // Act
    await page.goto('/?surface=mini-widget');
    const widget = page.getByTestId('floating-mini-widget');
    await expect(widget).toBeVisible();
    const box = await widget.boundingBox();
    const opacity = await widget.evaluate((el) => Number(getComputedStyle(el).opacity));
    const hasFadeIdleClass = await widget.evaluate((el) => el.getAttribute('data-fade-idle'));
    await page.getByRole('button', { name: 'Up Next' }).click();
    const upNextVisible = await page.getByText('Morning Coffee').isVisible();

    // Assert
    expect(hasFadeIdleClass).toBe('true');
    expect(opacity).toBeCloseTo(0.65, 2);
    expect(box).not.toBeNull();
    expect(box!.height).toBeLessThanOrEqual(68);
    expect(upNextVisible).toBe(true);
    await expect(page.getByRole('heading', { name: /Daily Timeline/i })).toBeHidden();
    expect(failedUrls).toEqual([]);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});

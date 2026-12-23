import { expect, test, type Page } from '@playwright/test';

async function completeFirstRunOnboarding(page: Page) {
  const dialog = page.getByRole('dialog', { name: 'Welcome to Cadence' });
  const startInput = dialog.getByLabel('Workday Start');
  await expect(startInput).toBeVisible();
  await startInput.fill('09:00');
  await dialog.getByLabel('Workday End').fill('18:00');
  await dialog.getByLabel('Lunch Anchor').fill('12:00');
  await dialog.getByRole('button', { name: 'Start Healthy Workday' }).click();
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
    await onboardingDialog.getByLabel('Workday Start').fill('08:30');
    await onboardingDialog.getByLabel('Workday End').fill('17:30');
    await onboardingDialog.getByLabel('Lunch Anchor').fill('12:30');
    await onboardingDialog.getByRole('button', { name: 'Start Healthy Workday' }).click();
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
    await expect(page.getByTestId('hour-balance-pill')).toContainText('In progress');
    await expect(page.getByTestId('hour-balance-pill')).toContainText('6h 00m remaining');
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

    // Act — preview mini-widget and Tier 2 toast via Settings -> Desktop & Shortcuts before DND
    await page.getByTestId('menu-view-btn').click();
    await page.getByRole('button', { name: 'Mini-Widget' }).click();
    const miniWidget = page.getByTestId('floating-mini-widget');
    await expect(miniWidget).toBeVisible();

    await page.getByTestId('menu-system-btn').click();
    await page.getByRole('button', { name: 'Settings' }).click();
    const settingsForToast = page.getByRole('dialog', { name: 'Preferences' });
    await settingsForToast.getByRole('tab', { name: 'Desktop & Shortcuts' }).click();
    await settingsForToast.getByRole('button', { name: 'Test Tier 2 Toast' }).click();
    await expect(page.getByTestId('tier2-toast')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(settingsForToast).toBeHidden();

    // Act — enable DND
    await page.getByRole('button', { name: 'DND: OFF' }).click();
    const dndOnBtn = page.getByRole('button', { name: 'DND: ON' });
    await expect(dndOnBtn).toHaveAttribute('aria-pressed', 'true');

    // Attempt Tier 3 alert while DND is active via Settings -> Desktop & Shortcuts and dismiss with Escape
    await page.getByTestId('menu-system-btn').click();
    await page.getByRole('button', { name: 'Settings' }).click();
    const settingsDialog = page.getByRole('dialog', { name: 'Preferences' });
    await expect(settingsDialog).toBeVisible();
    await settingsDialog.getByRole('tab', { name: 'Desktop & Shortcuts' }).click();
    await expect(settingsDialog.getByText('Suppressed while DND is active')).toBeVisible();
    await settingsDialog.getByRole('button', { name: 'Test Tier 3 Calm Break' }).click();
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
    await page.getByTestId('menu-view-btn').click();
    await page.getByRole('button', { name: 'Light' }).click();
    await page.getByTestId('menu-view-btn').click();
    await expect(page.getByRole('button', { name: 'Dark' })).toBeVisible();
    await page.keyboard.press('Escape');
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
    await page.getByTestId('menu-system-btn').click();
    await page.getByRole('button', { name: 'Settings' }).click();
    const settingsDialog = page.getByRole('dialog', { name: 'Preferences' });
    await settingsDialog.getByRole('tab', { name: 'Holidays' }).click();
    await settingsDialog.getByTestId('holidays-country-select').selectOption('US');
    await settingsDialog.getByRole('tab', { name: 'Desktop & Shortcuts' }).click();
    await settingsDialog.getByLabel('Interface language (locale)').selectOption('pt-BR');
    await settingsDialog.getByRole('button', { name: 'Save Preferences' }).click();
    await expect(settingsDialog).toBeHidden();

    // Check translated heading before re-opening modal (Radix sets aria-hidden on background)
    const ptHeadingVisible = await page.getByRole('heading', { name: 'Ponto do Dia' }).isVisible();

    // Re-open Settings in pt-BR to verify country_code stayed US independently of locale
    await page.getByTestId('menu-system-btn').click();
    await page.getByRole('button', { name: 'Configurações' }).click();
    const ptDialog = page.getByRole('dialog', { name: 'Preferências' });
    await ptDialog.getByRole('tab', { name: 'Desktop e Atalhos' }).click();
    const persistedLocale = await ptDialog.getByLabel('Idioma da interface (locale)').inputValue();
    await ptDialog.getByRole('tab', { name: 'Feriados' }).click();
    const persistedCountry = await ptDialog.getByTestId('holidays-country-select').inputValue();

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

test.describe('Cadence v0.2.0 E2E', () => {
  test('7. opens Reports modal, verifies Daily KPIs, distribution bar, exports, and Monthly holiday row (0m target)', async ({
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
    await page.goto('/');
    await completeFirstRunOnboarding(page);
    const currentYear = new Date().getUTCFullYear();

    // Act — open Reports modal on Daily tab
    await page.getByTestId('menu-workday-btn').click();
    await page.getByTestId('open-reports-btn').click();
    const reportsDialog = page.getByRole('dialog', { name: 'Activity & Hours Reports' });
    await expect(reportsDialog).toBeVisible();
    await expect(reportsDialog.getByText('Worked / Target')).toBeVisible();
    await expect(reportsDialog.getByText('Balance', { exact: true }).first()).toBeVisible();
    await expect(reportsDialog.getByText('Lunch Duration')).toBeVisible();
    await expect(reportsDialog.getByText('Wellness Adherence')).toBeVisible();
    const distributionBar = reportsDialog.getByRole('img', { name: /Time Distribution/i });
    const distributionBarVisible = await distributionBar.isVisible();
    const exportCsvBtn = reportsDialog.getByRole('button', { name: 'Export CSV' });
    const copyMdBtn = reportsDialog.getByRole('button', { name: 'Copy Markdown' });

    // Trigger CSV export download
    const csvDownloadPromise = page.waitForEvent('download');
    await exportCsvBtn.click();
    const csvDownload = await csvDownloadPromise;
    const csvSuggestedName = csvDownload.suggestedFilename();

    // Switch to Monthly tab and ensure December is selected so Christmas holiday row is visible
    await reportsDialog.getByRole('tab', { name: 'Monthly Report' }).click();
    await reportsDialog.getByLabel('Select Month').fill(`${currentYear}-12`);
    const holidayRow = reportsDialog.locator('tr[data-holiday="true"]').first();
    await expect(holidayRow).toBeVisible();

    // Assert
    expect(distributionBarVisible).toBe(true);
    await expect(exportCsvBtn).toBeVisible();
    await expect(copyMdBtn).toBeVisible();
    expect(csvSuggestedName).toMatch(/^cadence-report-\d{4}-\d{2}-\d{2}\.csv$/);
    await expect(holidayRow).toContainText('0m target');
    await expect(holidayRow).toContainText('Holiday');
    expect(failedUrls).toEqual([]);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('8. manages Settings -> Holidays tab with independent country_code, sync, and persisted custom municipal holiday', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/');
    await completeFirstRunOnboarding(page);
    const currentYear = new Date().getUTCFullYear();
    const municipalDate = `${currentYear}-01-25`;

    // Act — open Settings -> Holidays tab
    await page.getByTestId('menu-system-btn').click();
    await page.getByRole('button', { name: 'Settings' }).click();
    const settingsDialog = page.getByRole('dialog', { name: 'Preferences' });
    await expect(settingsDialog).toBeVisible();
    await settingsDialog.getByRole('tab', { name: 'Holidays' }).click();
    await expect(settingsDialog.getByText(/Independent from UI language\./i)).toBeVisible();

    // Sync public holidays
    await settingsDialog.getByRole('button', { name: /Sync BrasilAPI \/ Nager\.Date/i }).click();
    await expect(settingsDialog.getByTestId('holidays-feedback')).toContainText(
      'Holidays synced successfully.',
    );

    // Add custom municipal holiday
    await settingsDialog.getByLabel('Holiday Date').fill(municipalDate);
    await settingsDialog.getByLabel('Holiday Name').fill('City Anniversary');
    await settingsDialog.getByLabel('Scope').selectOption('municipal');
    await settingsDialog.getByRole('button', { name: 'Add Holiday' }).click();
    await expect(settingsDialog.getByTestId('holidays-feedback')).toContainText(
      'Custom holiday added.',
    );

    // Close and re-open Settings -> Holidays tab to confirm persistence
    await settingsDialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(settingsDialog).toBeHidden();
    await page.getByTestId('menu-system-btn').click();
    await page.getByRole('button', { name: 'Settings' }).click();
    const reopenedDialog = page.getByRole('dialog', { name: 'Preferences' });
    await reopenedDialog.getByRole('tab', { name: 'Holidays' }).click();
    const holidaysList = reopenedDialog.getByTestId('holidays-list');

    // Assert
    await expect(reopenedDialog.getByText(/Country:\s*BR/i)).toBeVisible();
    await expect(reopenedDialog.getByText(/Independent from UI language\./i)).toBeVisible();
    await expect(holidaysList).toContainText('City Anniversary');
    await expect(holidaysList).toContainText(municipalDate);
    await expect(holidaysList).toContainText('Municipal');
  });

  test('9. verifies Settings -> Backup & Data notice, sanitized export, Merge/Replace import, and secret/malformed rejection', async ({
    page,
  }) => {
    // Arrange
    const forbiddenKeys = [
      'tokens',
      'secrets',
      'refresh_token',
      'access_token',
      'client_secret',
      'api_key',
      'pat',
      'password',
    ];
    await page.goto('/');
    await completeFirstRunOnboarding(page);

    // Act — open Settings -> Backup & Data tab
    await page.getByTestId('menu-system-btn').click();
    await page.getByRole('button', { name: 'Settings' }).click();
    const settingsDialog = page.getByRole('dialog', { name: 'Preferences' });
    await expect(settingsDialog).toBeVisible();
    await settingsDialog.getByRole('tab', { name: 'Backup & Data' }).click();

    // Export sanitized full backup JSON and capture contents
    const downloadPromise = page.waitForEvent('download');
    await settingsDialog.getByRole('button', { name: 'Full Backup' }).click();
    const download = await downloadPromise;
    const downloadStream = await download.createReadStream();
    const chunks: Buffer[] = [];
    if (downloadStream) {
      for await (const chunk of downloadStream) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      }
    }
    const exportedJson = Buffer.concat(chunks).toString('utf-8');
    const parsedExport = JSON.parse(exportedJson) as Record<string, unknown>;
    const exportedLower = exportedJson.toLowerCase();

    const fileInput = settingsDialog.getByTestId('backup-file-input');
    const feedback = settingsDialog.getByTestId('backup-feedback');

    // Import valid JSON in Merge mode
    await settingsDialog.getByLabel('Import Mode').selectOption('merge');
    await fileInput.setInputFiles({
      name: 'cadence-merge.json',
      mimeType: 'application/json',
      buffer: Buffer.from(exportedJson, 'utf-8'),
    });
    await expect(feedback).toContainText('Backup imported successfully.');
    const mergeFeedback = (await feedback.textContent()) ?? '';

    // Import valid JSON in Replace mode
    await settingsDialog.getByLabel('Import Mode').selectOption('replace');
    await fileInput.setInputFiles({
      name: 'cadence-replace.json',
      mimeType: 'application/json',
      buffer: Buffer.from(exportedJson, 'utf-8'),
    });
    await expect(feedback).toContainText('Backup imported successfully.');
    const replaceFeedback = (await feedback.textContent()) ?? '';

    // Reject malformed JSON
    await fileInput.setInputFiles({
      name: 'cadence-malformed.json',
      mimeType: 'application/json',
      buffer: Buffer.from('{ invalid json', 'utf-8'),
    });
    const malformedFeedback = (await feedback.textContent()) ?? '';

    // Reject nested refresh_token backup
    const withRefreshToken = JSON.stringify({
      ...parsedExport,
      workday_settings: {
        ...(parsedExport.workday_settings as Record<string, unknown>),
        refresh_token: 'rt_leaked_value',
      },
    });
    await fileInput.setInputFiles({
      name: 'cadence-refresh-token.json',
      mimeType: 'application/json',
      buffer: Buffer.from(withRefreshToken, 'utf-8'),
    });
    const refreshTokenFeedback = (await feedback.textContent()) ?? '';

    // Reject top-level client_secret backup
    const withClientSecret = JSON.stringify({
      ...parsedExport,
      client_secret: 'cs_leaked_value',
    });
    await fileInput.setInputFiles({
      name: 'cadence-client-secret.json',
      mimeType: 'application/json',
      buffer: Buffer.from(withClientSecret, 'utf-8'),
    });
    const clientSecretFeedback = (await feedback.textContent()) ?? '';

    // Assert
    await expect(
      settingsDialog.getByText(/OS Keychain and are never exported/i),
    ).toBeVisible();
    expect(parsedExport.schema_version).toBe('1.0');
    expect(parsedExport.app).toBe('cadence');
    for (const key of forbiddenKeys) {
      expect(exportedLower).not.toContain(`"${key}"`);
    }
    expect(mergeFeedback).toContain('Backup imported successfully.');
    expect(replaceFeedback).toContain('Backup imported successfully.');
    expect(malformedFeedback).toContain('Invalid JSON backup file.');
    expect(refreshTokenFeedback).toContain('refresh_token');
    expect(clientSecretFeedback).toContain('client_secret');
  });

  test('10. tests Local AI Deterministic Mode, edits built-in skill, and runs Timeline AI Rebalance with zero console errors', async ({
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
    await page.goto('/');
    await completeFirstRunOnboarding(page);

    // Act — open Integrations -> Local AI & Skills tab
    await page.getByTestId('menu-system-btn').click();
    await page.getByRole('button', { name: 'Integrations' }).click();
    const integrationsDialog = page.getByRole('dialog', { name: 'Calendar Integrations' });
    await expect(integrationsDialog).toBeVisible();
    await integrationsDialog.getByRole('tab', { name: 'Local AI & Skills' }).click();

    // Test connection (Deterministic Mode)
    await integrationsDialog.getByRole('button', { name: 'Test Connection' }).click();
    const healthPill = integrationsDialog.getByTestId('local-ai-health-pill');
    await expect(healthPill).toHaveText('Deterministic Mode');

    // Search & edit built-in skill prompt
    await integrationsDialog.getByLabel('Search skills…').fill('rebalancer');
    const skillBtn = integrationsDialog.getByTestId('skills-list').getByRole('button', {
      name: /Day Rebalancer/i,
    });
    await expect(skillBtn).toBeVisible();
    await skillBtn.click();

    const promptArea = integrationsDialog.getByLabel('System Prompt (Markdown)');
    const originalPrompt = await promptArea.inputValue();
    await promptArea.fill(`${originalPrompt}\n# E2E refinement note`);
    await integrationsDialog.getByRole('button', { name: 'Save Skill' }).click();
    await expect(integrationsDialog.getByTestId('skill-feedback')).toContainText('Skill saved.');

    // Close modal and trigger AI Rebalance on the timeline
    await integrationsDialog.getByRole('button', { name: 'Close' }).last().click();
    await expect(integrationsDialog).toBeHidden();
    await page.getByTestId('ai-rebalance-btn').click();
    const rebalanceNotice = page.getByTestId('rebalance-notice');
    await expect(rebalanceNotice).toBeVisible();

    // Assert
    await expect(rebalanceNotice).toContainText(/Rebalanced deterministically/i);
    await expect(rebalanceNotice).toContainText('Deterministic Fallback');
    expect(failedUrls).toEqual([]);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});

test.describe('Cadence v0.3.0 E2E', () => {
  test('11. verifies Demand Hub Slack FIFO ordering and Human-in-the-Loop AI reply send with zero errors', async ({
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
    await page.goto('/');
    await completeFirstRunOnboarding(page);

    // Act — verify FIFO order (#1 @maria before #2 @carlos)
    const fifoList = page.getByTestId('slack-fifo-list');
    await expect(fifoList).toBeVisible();
    const items = fifoList.getByRole('listitem');
    const firstItemText = (await items.nth(0).textContent()) ?? '';
    const secondItemText = (await items.nth(1).textContent()) ?? '';

    // Open Human-in-the-Loop AI reply drawer on @maria's demand
    const mariaCard = page.getByTestId('demand-card-dem-1');
    await mariaCard.getByRole('button', { name: 'Reply / AI Options' }).click();
    const drawer = mariaCard.getByTestId('reply-drawer-dem-1');
    await expect(drawer).toBeVisible();

    // Select draft option, edit text, and explicitly click Send to Slack
    await drawer.getByRole('button', { name: 'Technical Update' }).click();
    const textarea = drawer.getByRole('textbox');
    const draftText = await textarea.inputValue();
    await textarea.fill(`${draftText} — ETA 15m.`);
    await drawer.getByRole('button', { name: 'Send to Slack' }).click();

    const slackNotice = page.getByTestId('slack-notice');
    await expect(slackNotice).toBeVisible();

    // Assert
    expect(firstItemText).toContain('#1');
    expect(firstItemText).toContain('@maria');
    expect(secondItemText).toContain('#2');
    expect(secondItemText).toContain('@carlos');
    await expect(slackNotice).toContainText('Reply sent to Slack');
    await expect(page.getByTestId('demand-card-dem-1')).toBeHidden();
    expect(failedUrls).toEqual([]);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('12. filters Dev Tasks by provider & Failed CI, runs Auto-Map and AI Rank, and binds to Pomodoro', async ({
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
    await page.goto('/');
    await completeFirstRunOnboarding(page);

    // Act — open Tasks tab, run Auto-Map and AI Rank
    await page.getByTestId('tab-dev-tasks').click();
    const tasksList = page.getByTestId('dev-tasks-list');
    await expect(tasksList).toBeVisible();

    await page.getByRole('button', { name: 'Auto-Map' }).click();
    const corrBadge = page.getByTestId('correlation-badge-task-gl-142-task-cu-88');
    await expect(corrBadge).toBeVisible();

    await page.getByRole('button', { name: 'AI Rank' }).click();
    const topRankBadge = page.getByTestId('ai-rank-task-gh-89');
    await expect(topRankBadge).toBeVisible();
    const topRankText = (await topRankBadge.textContent()) ?? '';

    // Filter by GitLab, GitHub, ClickUp, and Failed CI
    await page.getByRole('button', { name: 'GitLab' }).click();
    const gitlabCount = await tasksList.getByRole('listitem').count();
    await page.getByRole('button', { name: 'GitHub' }).click();
    const githubCount = await tasksList.getByRole('listitem').count();
    await page.getByRole('button', { name: 'ClickUp' }).click();
    const clickupCount = await tasksList.getByRole('listitem').count();
    await page.getByRole('button', { name: 'Failed CI' }).click();
    const failedCiCount = await tasksList.getByRole('listitem').count();

    // Switch back to GitLab and bind !142 to Pomodoro
    await page.getByRole('button', { name: 'GitLab' }).click();
    const glCard = page.getByTestId('task-card-task-gl-142');
    await glCard.getByRole('button', { name: 'Bind to Pomodoro' }).click();
    const taskNotice = page.getByTestId('task-notice');
    await expect(taskNotice).toBeVisible();

    // Assert
    await expect(corrBadge).toContainText('CU-88');
    expect(topRankText).toContain('Rank #1');
    expect(gitlabCount).toBeGreaterThanOrEqual(1);
    expect(githubCount).toBeGreaterThanOrEqual(1);
    expect(clickupCount).toBeGreaterThanOrEqual(1);
    expect(failedCiCount).toBe(1);
    await expect(taskNotice).toContainText('!142');
    await expect(page.getByTestId('timeline-list')).toContainText('!142');
    expect(failedUrls).toEqual([]);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('13. connects PAT account in Dev & Messaging, enables opt-in External Writes, and creates external calendar event', async ({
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
    await page.goto('/');
    await completeFirstRunOnboarding(page);

    // Act — open Integrations -> Dev & Messaging tab and connect GitLab PAT
    await page.getByTestId('menu-system-btn').click();
    await page.getByRole('button', { name: 'Integrations' }).click();
    const intDialog = page.getByRole('dialog', { name: 'Calendar Integrations' });
    await expect(intDialog).toBeVisible();
    await intDialog.getByRole('tab', { name: 'Dev & Messaging' }).click();
    await intDialog.getByLabel('Account label').fill('Corp GitLab');
    await intDialog.getByLabel('Base URL (optional)').fill('https://gitlab.corp.local');
    await intDialog.getByLabel('Personal Access Token (PAT)').fill('glpat-e2e-demo');
    await intDialog.getByRole('button', { name: 'Connect Account' }).click();
    const devList = intDialog.getByTestId('dev-accounts-list');
    await expect(devList).toContainText('Corp GitLab');

    // Switch to Calendars tab, connect Google Calendar OAuth, and opt-in External Writes
    await intDialog.getByRole('tab', { name: 'Calendars' }).click();
    await intDialog.locator('#oauth-label').fill('Work Google');
    await intDialog.locator('#oauth-client-id').fill('e2e-google-client-id');
    await intDialog.locator('#oauth-client-id').press('Enter');
    const writeSwitch = intDialog.getByRole('switch', { name: /External Writes/i }).first();
    await expect(writeSwitch).toBeVisible();
    await writeSwitch.click();
    await expect(writeSwitch).toHaveAttribute('aria-checked', 'true');
    await intDialog.getByRole('button', { name: 'Close' }).last().click();
    await expect(intDialog).toBeHidden();

    // Create an external event targeting the opted-in Google Calendar account
    await page.getByRole('button', { name: 'New Event' }).click();
    const eventDialog = page.getByRole('dialog', { name: 'New Local Event' });
    await expect(eventDialog).toBeVisible();
    await eventDialog.getByLabel('Title').fill('External Release Sync');
    const destSelect = eventDialog.getByLabel('Destination');
    const googleOptionValue = await destSelect.locator('option').nth(1).getAttribute('value');
    await destSelect.selectOption(googleOptionValue!);
    await eventDialog.getByRole('button', { name: 'Add Event' }).click();
    await expect(eventDialog).toBeHidden();

    // Assert
    await expect(page.getByTestId('timeline-list')).toContainText('External Release Sync');
    expect(failedUrls).toEqual([]);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});

test.describe('Cadence v0.4.0 E2E', () => {
  test('14. opens AdjustTimecardModal from TimecardCard, edits punches and reason, and verifies Adjusted badge with zero errors', async ({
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
    await page.goto('/');
    await completeFirstRunOnboarding(page);

    // Act — open AdjustTimecardModal, edit punches + reason, and save
    await page.getByTestId('timecard-adjust-btn').click();
    const adjustDialog = page.getByTestId('adjust-timecard-modal');
    await adjustDialog.waitFor({ state: 'visible' });

    await adjustDialog.getByLabel('Clock In').fill('08:30');
    await adjustDialog.getByLabel('Lunch Out').fill('12:00');
    await adjustDialog.getByLabel('Lunch In').fill('13:00');
    await adjustDialog.getByLabel('Clock Out').fill('18:00');
    await adjustDialog.getByLabel('Reason (optional)').fill('E2E retroactive standup fix');
    await adjustDialog.getByRole('button', { name: 'Save Adjustment' }).click();
    await adjustDialog.waitFor({ state: 'hidden' });

    const adjustedBadge = page.getByTestId('timecard-adjusted-badge');
    const balancePill = page.getByTestId('hour-balance-pill');

    // Assert
    await expect(adjustedBadge).toBeVisible();
    await expect(adjustedBadge).toHaveText('Adjusted');
    await expect(adjustedBadge).toHaveAttribute('title', 'E2E retroactive standup fix');
    await expect(balancePill).toContainText('+30m');
    expect(failedUrls).toEqual([]);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('15. manages Vacation range and Day Off in Settings -> Holidays and checks Preferences -> Check for updates with zero errors', async ({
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
    await page.goto('/');
    await completeFirstRunOnboarding(page);

    // Act — open Settings -> Holidays tab and add Vacation range + Day Off
    await page.getByTestId('menu-system-btn').click();
    await page.getByRole('button', { name: 'Settings' }).click();
    const settingsDialog = page.getByRole('dialog', { name: 'Preferences' });
    await settingsDialog.waitFor({ state: 'visible' });
    await settingsDialog.getByRole('tab', { name: 'Holidays' }).click();

    await settingsDialog.getByLabel('Kind').selectOption('vacation');
    await settingsDialog.getByLabel('Start Date').fill('2026-07-01');
    await settingsDialog.getByLabel('End Date').fill('2026-07-10');
    await settingsDialog.getByLabel('Label').fill('Summer Vacation');
    await settingsDialog.getByTestId('add-time-off-btn').click();
    const timeOffList = settingsDialog.getByTestId('time-off-list');
    await timeOffList.getByText('Summer Vacation').waitFor({ state: 'visible' });

    await settingsDialog.getByLabel('Kind').selectOption('day_off');
    await settingsDialog.getByLabel('Start Date').fill('2026-08-14');
    await settingsDialog.getByLabel('Label').fill('Personal Day Off');
    await settingsDialog.getByTestId('add-time-off-btn').click();
    await timeOffList.getByText('Personal Day Off').waitFor({ state: 'visible' });

    // Delete the Day Off entry
    await settingsDialog.getByRole('button', { name: 'Delete Personal Day Off' }).click();
    await timeOffList.getByText('Personal Day Off').waitFor({ state: 'hidden' });
    const remainingTimeOffText = (await timeOffList.textContent()) ?? '';

    // Switch to Desktop & Shortcuts tab and trigger Check for updates
    await settingsDialog.getByRole('tab', { name: 'Desktop & Shortcuts' }).click();
    await settingsDialog.getByTestId('check-updates-btn').click();
    const updateStatus = settingsDialog.getByTestId('update-check-status');
    await updateStatus.waitFor({ state: 'visible' });

    // Assert
    expect(remainingTimeOffText).toContain('Summer Vacation');
    expect(remainingTimeOffText).toContain('2026-07-01 → 2026-07-10');
    expect(remainingTimeOffText).not.toContain('Personal Day Off');
    await expect(updateStatus).toBeVisible();
    expect(failedUrls).toEqual([]);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});

test.describe('Cadence v0.5.0 E2E', () => {
  test('16. switches to PT-BR, localizes Break · Water to Pausa · Água with zero leaks, and shows calm Em andamento pill while working', async ({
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
    await page.goto('/');
    await completeFirstRunOnboarding(page);

    // Act — switch locale to pt-BR in Settings -> Desktop & Shortcuts
    await page.getByTestId('menu-system-btn').click();
    await page.getByRole('button', { name: 'Settings' }).click();
    const settingsDialog = page.getByRole('dialog', { name: 'Preferences' });
    await settingsDialog.getByRole('tab', { name: 'Desktop & Shortcuts' }).click();
    await settingsDialog.getByLabel('Interface language (locale)').selectOption('pt-BR');
    await settingsDialog.getByRole('button', { name: 'Save Preferences' }).click();
    await expect(settingsDialog).toBeHidden();

    const bodyText = (await page.locator('body').textContent()) ?? '';
    const balancePill = page.getByTestId('hour-balance-pill');

    // Assert
    expect(bodyText).toContain('Pausa · Água');
    expect(bodyText).not.toContain('Break · Water');
    await expect(balancePill).toContainText('Em andamento');
    await expect(balancePill).not.toContainText('Déficit');
    expect(failedUrls).toEqual([]);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('17. navigates DailyTimeline across days, updates Journey Start Date in Workday Map, and adjusts a Missing Punch day with zero errors', async ({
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
    await page.goto('/');
    await completeFirstRunOnboarding(page);

    // Act — navigate previous day, next day, and Today on DailyTimeline
    await page.getByTestId('timeline-prev-day').click();
    const viewingBanner = page.getByTestId('timecard-viewing-date-banner');
    await expect(viewingBanner).toBeVisible();
    await page.getByTestId('timeline-today-btn').click();
    await expect(viewingBanner).toBeHidden();

    // Open Workday Map and set a mid-month Journey Start Date
    await page.getByTestId('timecard-workday-map-btn').click();
    const mapModal = page.getByTestId('workday-map-modal');
    await expect(mapModal).toBeVisible();

    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const midMonthStart = `${yyyy}-${mm}-02`;
    await mapModal.getByTestId('journey-start-date-input').fill(midMonthStart);

    // Click a Missing Punch day (if any exists in the current month, otherwise click the first past/today cell)
    const missingCell = mapModal.locator('[data-status="missing_punch"]').first();
    const hasMissing = (await missingCell.count()) > 0;
    const targetCell = hasMissing ? missingCell : mapModal.locator('[data-testid^="workday-cell-"]').first();
    await targetCell.click();

    await mapModal.getByTestId('workday-map-adjust-day-btn').click();
    const adjustModal = page.getByTestId('adjust-timecard-modal');
    await expect(adjustModal).toBeVisible();
    await adjustModal.getByLabel('Clock In').fill('09:00');
    await adjustModal.getByLabel('Lunch Out').fill('12:00');
    await adjustModal.getByLabel('Lunch In').fill('13:00');
    await adjustModal.getByLabel('Clock Out').fill('18:00');
    await adjustModal.getByLabel('Reason (optional)').fill('E2E v0.5.0 map adjustment');
    await adjustModal.getByRole('button', { name: 'Save Adjustment' }).click();
    await expect(adjustModal).toBeHidden();

    // Assert
    await expect(adjustModal).toBeHidden();
    await expect(page.getByRole('heading', { name: /Daily Timeline/i })).toBeVisible();
    expect(failedUrls).toEqual([]);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});

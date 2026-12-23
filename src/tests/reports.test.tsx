import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { App } from '../App';
import { createInMemoryCadenceClient } from '../api/cadenceClient';

describe('ReportsModal (Daily & Monthly + Export)', () => {
  it('renders Daily KPIs, time distribution bar, and Monthly tab with holiday 0m target row', async () => {
    // Arrange
    const user = userEvent.setup();
    const client = createInMemoryCadenceClient({
      onboarding_completed: true,
      workday_date: '2026-12-21',
    });
    render(<App client={client} />);
    const workdayMenuBtn = await screen.findByTestId('menu-workday-btn');

    // Act
    await user.click(workdayMenuBtn);
    await user.click(await screen.findByTestId('open-reports-btn'));
    const dialog = await screen.findByRole('dialog', { name: /Activity & Hours Reports/i });
    const hadWorkedKpi = (await within(dialog).findByText('Worked / Target')).isConnected;
    const hadDistBar = within(dialog).getByRole('img', { name: /Time Distribution/i }).isConnected;
    await user.click(within(dialog).getByRole('tab', { name: 'Monthly Report' }));
    const holidayRow = await within(dialog).findByText(/Holiday — Natal \(0m target\)/i);
    const totalWorkedKpi = within(dialog).getByText('Total Worked');
    const hourBankKpi = within(dialog).getByText('Hour Bank');

    // Assert
    expect(hadWorkedKpi).toBe(true);
    expect(hadDistBar).toBe(true);
    expect(totalWorkedKpi).toBeInTheDocument();
    expect(hourBankKpi).toBeInTheDocument();
    expect(holidayRow).toBeInTheDocument();
  });

  it('shows Day-0 empty state when selecting a date with no recorded activity', async () => {
    // Arrange
    const user = userEvent.setup();
    const client = createInMemoryCadenceClient({
      onboarding_completed: true,
      workday_date: '2026-12-21',
    });
    render(<App client={client} />);
    const workdayMenuBtn = await screen.findByTestId('menu-workday-btn');

    // Act
    await user.click(workdayMenuBtn);
    await user.click(await screen.findByTestId('open-reports-btn'));
    const dialog = await screen.findByRole('dialog', { name: /Activity & Hours Reports/i });
    const dateInput = await within(dialog).findByLabelText('Select Day');
    await user.clear(dateInput);
    await user.type(dateInput, '2026-12-01');
    const emptyState = await within(dialog).findByTestId('reports-empty-state');

    // Assert
    expect(emptyState).toBeInTheDocument();
    expect(emptyState).toHaveTextContent('No activity recorded yet');
  });

  it('exports CSV and copies Markdown report to clipboard', async () => {
    // Arrange
    const user = userEvent.setup();
    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: writeTextMock },
    });
    const client = createInMemoryCadenceClient({
      onboarding_completed: true,
      workday_date: '2026-12-21',
    });
    render(<App client={client} />);
    const workdayMenuBtn = await screen.findByTestId('menu-workday-btn');

    // Act
    await user.click(workdayMenuBtn);
    await user.click(await screen.findByTestId('open-reports-btn'));
    const dialog = await screen.findByRole('dialog', { name: /Activity & Hours Reports/i });
    await within(dialog).findByText('Worked / Target');
    await user.click(within(dialog).getByRole('button', { name: 'Export CSV' }));
    const csvFeedback = (await within(dialog).findByTestId('reports-feedback')).textContent;
    await user.click(within(dialog).getByRole('button', { name: 'Copy Markdown' }));
    const mdFeedback = await within(dialog).findByText(/Markdown report copied/i);

    // Assert
    expect(csvFeedback).toContain('cadence-report-2026-12-21.csv');
    expect(writeTextMock).toHaveBeenCalledTimes(1);
    expect(writeTextMock.mock.calls[0]?.[0]).toContain('# Daily Report — 2026-12-21');
    expect(mdFeedback).toBeInTheDocument();
  });
});

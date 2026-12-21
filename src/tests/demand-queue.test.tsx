import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '../App';
import { createInMemoryCadenceClient } from '../api/cadenceClient';

describe('DemandHubPanel — Slack FIFO & Human-in-the-Loop AI Replies', () => {
  it('renders Slack demands in strict oldest-first FIFO order (@maria before @carlos)', async () => {
    // Arrange
    const client = createInMemoryCadenceClient({ onboarding_completed: true });
    render(<App client={client} />);

    // Act
    const fifoList = await screen.findByTestId('slack-fifo-list');
    const items = within(fifoList).getAllByRole('listitem');
    const firstText = items[0]?.textContent ?? '';
    const secondText = items[1]?.textContent ?? '';

    // Assert
    expect(items.length).toBeGreaterThanOrEqual(2);
    expect(firstText).toContain('#1');
    expect(firstText).toContain('@maria');
    expect(secondText).toContain('#2');
    expect(secondText).toContain('@carlos');
  });

  it('drafts 3 AI reply options, allows editing, and explicitly sends to Slack (Human-in-the-Loop)', async () => {
    // Arrange
    const user = userEvent.setup();
    const client = createInMemoryCadenceClient({ onboarding_completed: true });
    render(<App client={client} />);
    const mariaCard = await screen.findByTestId('demand-card-dem-1');

    // Act
    await user.click(within(mariaCard).getByRole('button', { name: 'Reply / AI Options' }));
    const drawer = await within(mariaCard).findByTestId('reply-drawer-dem-1');
    const quickEtaChip = await within(drawer).findByRole('button', { name: 'Quick ETA' });
    const techChip = within(drawer).getByRole('button', { name: 'Technical Update' });
    const clarifyChip = within(drawer).getByRole('button', { name: 'Clarify' });
    const hadThreeOptions = quickEtaChip.isConnected && techChip.isConnected && clarifyChip.isConnected;
    await user.click(techChip);
    const textarea = within(drawer).getByRole('textbox');
    await user.type(textarea, ' — ETA 15m.');
    const editedValue = (textarea as HTMLTextAreaElement).value;
    await user.click(within(drawer).getByRole('button', { name: 'Send to Slack' }));
    const notice = await screen.findByTestId('slack-notice');
    const remainingDemands = await client.listDemandQueue(false);

    // Assert
    expect(hadThreeOptions).toBe(true);
    expect(editedValue).toContain('ETA 15m.');
    expect(notice).toHaveTextContent('Reply sent to Slack');
    expect(remainingDemands.some((d) => d.id === 'dem-1')).toBe(false);
  });

  it('marks remaining demands done and displays the friendly empty state', async () => {
    // Arrange
    const user = userEvent.setup();
    const client = createInMemoryCadenceClient({ onboarding_completed: true });
    render(<App client={client} />);
    const fifoList = await screen.findByTestId('slack-fifo-list');

    // Act
    const doneButtons = within(fifoList).getAllByRole('button', { name: 'Mark Done' });
    for (const btn of doneButtons) {
      await user.click(btn);
    }
    const emptyState = await screen.findByTestId('slack-empty-state');
    const queuedBadge = screen.getByTestId('slack-queued-count');

    // Assert
    expect(emptyState).toHaveTextContent('Queue is clear');
    expect(queuedBadge).toHaveTextContent('0');
  });
});

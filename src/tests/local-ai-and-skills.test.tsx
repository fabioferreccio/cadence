import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '../App';
import { createInMemoryCadenceClient } from '../api/cadenceClient';

describe('Local AI, Skill Editor & AI Rebalance', () => {
  it('opens Local AI & Skills tab from ConnectionsCard and runs health check showing Deterministic Mode', async () => {
    // Arrange
    const user = userEvent.setup();
    const client = createInMemoryCadenceClient({ onboarding_completed: true });
    render(<App client={client} />);
    const localAiRow = await screen.findByTestId('connections-local-ai-row');

    // Act
    await user.click(localAiRow);
    const dialog = await screen.findByRole('dialog', { name: 'Calendar Integrations' });
    const aiTab = within(dialog).getByRole('tab', { name: 'Local AI & Skills' });
    const enabledSwitch = await within(dialog).findByLabelText('Enable Local AI assistance');
    await user.click(enabledSwitch);
    await user.click(within(dialog).getByRole('button', { name: 'Test Connection' }));
    const healthPill = await within(dialog).findByTestId('local-ai-health-pill');
    const modeBadge = screen.getByTestId('ai-mode-badge');

    // Assert
    expect(aiTab).toHaveAttribute('data-state', 'active');
    expect(healthPill).toHaveTextContent('Deterministic Mode');
    expect(modeBadge).toHaveTextContent('Deterministic Mode');
    expect(client.getState().local_ai_config.enabled).toBe(true);
  });

  it('searches, creates, edits, and saves a custom AI skill in the split-pane editor', async () => {
    // Arrange
    const user = userEvent.setup();
    const client = createInMemoryCadenceClient({ onboarding_completed: true });
    render(<App client={client} />);
    const localAiRow = await screen.findByTestId('connections-local-ai-row');

    // Act
    await user.click(localAiRow);
    const dialog = await screen.findByRole('dialog', { name: 'Calendar Integrations' });
    const searchInput = await within(dialog).findByLabelText('Search skills…');
    await within(dialog).findByText('Day Rebalancer');
    await user.type(searchInput, 'slack');
    const filteredList = within(dialog).getByTestId('skills-list');
    const hadSlackMatch = within(filteredList).queryByText('Slack Drafter') !== null;
    const hidOtherSkill = within(filteredList).queryByText('Day Rebalancer') === null;

    await user.clear(searchInput);
    await user.click(within(dialog).getByRole('button', { name: '+ New Skill' }));
    const nameInput = within(dialog).getByLabelText('Skill Name');
    const fileInput = within(dialog).getByLabelText('File Name');
    const promptInput = within(dialog).getByLabelText('System Prompt (Markdown)');
    await user.clear(nameInput);
    await user.type(nameInput, 'Focus Coach');
    await user.clear(fileInput);
    await user.type(fileInput, 'focus-coach.md');
    await user.clear(promptInput);
    await user.type(promptInput, 'Coach deep focus calmly.');
    await user.click(within(dialog).getByRole('button', { name: 'Save Skill' }));
    const savedMsg = await within(dialog).findByTestId('skill-feedback');
    const skills = await client.listAiSkills();

    // Assert
    expect(hadSlackMatch).toBe(true);
    expect(hidOtherSkill).toBe(true);
    expect(savedMsg).toHaveTextContent('Skill saved.');
    expect(skills.some((s) => s.name === 'Focus Coach' && s.file_name === 'focus-coach.md')).toBe(
      true,
    );
  });

  it('triggers AI Rebalance from DailyTimeline and displays rationale notice', async () => {
    // Arrange
    const user = userEvent.setup();
    const client = createInMemoryCadenceClient({ onboarding_completed: true });
    render(<App client={client} />);
    const rebalanceBtn = await screen.findByTestId('ai-rebalance-btn');

    // Act
    await user.click(rebalanceBtn);
    const notice = await screen.findByTestId('rebalance-notice');
    const timelineList = screen.getByTestId('timeline-list');

    // Assert
    expect(notice).toBeInTheDocument();
    expect(notice).toHaveTextContent(/deterministically/i);
    expect(notice).toHaveTextContent('Deterministic Fallback');
    expect(timelineList.children.length).toBeGreaterThan(0);
  });
});

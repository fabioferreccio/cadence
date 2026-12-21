import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '../App';
import { createInMemoryCadenceClient } from '../api/cadenceClient';

describe('DemandHubPanel — Dev Tasks, Correlation, AI Rank & Pomodoro Binding', () => {
  it('filters tasks by Failed CI and auto-correlates GitLab !142 with ClickUp CU-88', async () => {
    // Arrange
    const user = userEvent.setup();
    const client = createInMemoryCadenceClient({ onboarding_completed: true });
    render(<App client={client} />);
    const tasksTab = await screen.findByTestId('tab-dev-tasks');

    // Act
    await user.click(tasksTab);
    await screen.findByTestId('dev-tasks-list');
    await user.click(screen.getByRole('button', { name: 'Auto-Map' }));
    const corrBadge = await screen.findByTestId('correlation-badge-task-gl-142-task-cu-88');
    await user.click(screen.getByRole('button', { name: 'Failed CI' }));
    const filteredList = screen.getByTestId('dev-tasks-list');
    const visibleItems = within(filteredList).getAllByRole('listitem');

    // Assert
    expect(corrBadge).toHaveTextContent('CU-88');
    expect(visibleItems).toHaveLength(1);
    expect(visibleItems[0]).toHaveTextContent('#89');
    expect(visibleItems[0]).toHaveTextContent('Failed');
  });

  it('ranks tasks with AI Rank prioritizing failed CI and binds task to Pomodoro block', async () => {
    // Arrange
    const user = userEvent.setup();
    const client = createInMemoryCadenceClient({ onboarding_completed: true });
    render(<App client={client} />);
    const tasksTab = await screen.findByTestId('tab-dev-tasks');

    // Act
    await user.click(tasksTab);
    await screen.findByTestId('dev-tasks-list');
    await user.click(screen.getByRole('button', { name: 'AI Rank' }));
    const topRankBadge = await screen.findByTestId('ai-rank-task-gh-89');
    const glCard = screen.getByTestId('task-card-task-gl-142');
    await user.click(within(glCard).getByRole('button', { name: 'Bind to Pomodoro' }));
    const taskNotice = await screen.findByTestId('task-notice');
    const timelineList = screen.getByTestId('timeline-list');

    // Assert
    expect(topRankBadge).toHaveTextContent('Rank #1');
    expect(taskNotice).toHaveTextContent('!142');
    expect(timelineList).toHaveTextContent('!142');
  });
});

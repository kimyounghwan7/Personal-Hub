import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { EmptyState } from '@/components/molecules/EmptyState';

describe('EmptyState molecule', () => {
  it('renders icon and descriptive message', () => {
    render(<EmptyState icon={<span data-testid="empty-icon">icon</span>} message="No items yet." />);

    expect(screen.getByTestId('empty-icon')).toBeInTheDocument();
    expect(screen.getByText('No items yet.')).toBeInTheDocument();
  });
});

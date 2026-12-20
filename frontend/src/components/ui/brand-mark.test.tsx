import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BrandMark } from '@/components/ui/brand-mark';

describe('BrandMark pentagon atom', () => {
  it('renders pentagon vector path and inner check mark', () => {
    const { container } = render(<BrandMark size="lg" variant="filled" />);
    const paths = container.querySelectorAll('svg path');

    expect(paths.length).toBe(2);
    expect(container.querySelector('svg')).toHaveClass('h-11', 'w-11');
  });
});

// @vitest-environment jsdom
import '@testing-library/jest-dom';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DomainsDisplay } from './domains-display.component';

/** The icon in the pill whose code is `code` */
function iconOf(code: string) {
  const pill = screen.getByText(code).parentElement;
  return pill?.querySelector('svg');
}

describe('DomainsDisplay', () => {
  it('shows a domain by its name only', () => {
    render(
      <DomainsDisplay
        domains={[{ code: '1.2.3', label: 'Land', taxonomy: 'SDBH-Lexical' }]}
        domainText="{taxonomy} Domain"
      />,
    );
    expect(screen.getByText('Land')).toBeInTheDocument();
    expect(screen.queryByText('1.2.3')).not.toBeInTheDocument();
  });

  it('falls back to the code when a domain has no name', () => {
    render(
      <DomainsDisplay
        domains={[{ code: '198', taxonomy: 'SDBH-Contextual' }]}
        domainText="{taxonomy} Domain"
      />,
    );
    expect(screen.getByText('198')).toBeInTheDocument();
  });

  it('falls back to the code when a domain has an empty name', () => {
    render(
      <DomainsDisplay
        domains={[{ code: '198', label: '', taxonomy: 'SDBH-Contextual' }]}
        domainText="{taxonomy} Domain"
      />,
    );
    expect(screen.getByText('198')).toBeInTheDocument();
  });

  it('picks the icon from the taxonomy: book for lexical, land plot for contextual, box otherwise', () => {
    render(
      <DomainsDisplay
        domainText="{taxonomy}"
        domains={[
          { taxonomy: 'SDBH-Lexical', code: '001' },
          { taxonomy: 'SDBG-Lexical', code: '002' },
          { taxonomy: 'SDBH-Contextual', code: '003' },
          { taxonomy: 'SDBG-Contextual', code: '004' },
          { taxonomy: 'Louw-Nida', code: '005' },
        ]}
      />,
    );

    expect(iconOf('001')).toHaveClass('lucide-book-a');
    expect(iconOf('002')).toHaveClass('lucide-book-a');
    expect(iconOf('003')).toHaveClass('lucide-land-plot');
    expect(iconOf('004')).toHaveClass('lucide-land-plot');
    expect(iconOf('005')).toHaveClass('lucide-box');
  });
});

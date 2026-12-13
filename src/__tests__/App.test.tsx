import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import App from '../App';

describe('Thervu App integration, bilingual Tamil/EN switch & privacy default mode', () => {
  it('renders demo plan on first run with zero outbound network calls and switches cleanly to Tamil', () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');

    render(<App />);
    expect(screen.getByText("Today's Plan")).toBeInTheDocument();
    expect(screen.getByText(/Rest days respected/i)).toBeInTheDocument();

    // Switch to Tamil
    fireEvent.click(screen.getByRole('button', { name: 'தமிழ்' }));
    expect(screen.getByText('இன்றைய திட்டம்')).toBeInTheDocument();
    expect(screen.getByText(/ஓய்வு நாட்கள் மதிக்கப்படும்/)).toBeInTheDocument();

    // Navigate tabs
    fireEvent.click(screen.getByRole('button', { name: 'பாடம்' }));
    expect(screen.getByText('பாடத்திட்ட மர அமைப்பு')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'மாதிரி' }));
    expect(screen.getByText('மாதிரித் தேர்வுகள்')).toBeInTheDocument();

    // Zero outbound network requests in default mode
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});

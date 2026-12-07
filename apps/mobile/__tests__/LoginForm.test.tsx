import '@/lib/i18n';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { LoginForm } from '@/components/LoginForm';

describe('LoginForm', () => {
  it('validates input before submitting', async () => {
    const onSubmit = jest.fn();
    await render(<LoginForm onSubmit={onSubmit} />);
    await fireEvent.changeText(screen.getByTestId('email'), 'kein-mail');
    await fireEvent.changeText(screen.getByTestId('password'), '123');
    await fireEvent.press(screen.getByTestId('submit'));
    expect(await screen.findByText('Bitte eine gültige E-Mail-Adresse eingeben.')).toBeTruthy();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('submits valid credentials and shows server errors', async () => {
    const onSubmit = jest.fn().mockResolvedValue('E-Mail oder Passwort ist falsch.');
    await render(<LoginForm onSubmit={onSubmit} />);
    await fireEvent.changeText(screen.getByTestId('email'), ' tech@firma.de ');
    await fireEvent.changeText(screen.getByTestId('password'), 'geheim123');
    await fireEvent.press(screen.getByTestId('submit'));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledWith({ email: 'tech@firma.de', password: 'geheim123' }));
    expect(await screen.findByText('E-Mail oder Passwort ist falsch.')).toBeTruthy();
  });
});

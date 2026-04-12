import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { normalizeEmail } from '../../utils/emailValidation';
import OnboardingShowcase from './components/OnboardingShowcase';
import './register.css';

const INITIAL_RESEND_SECONDS = 60;

export default function VerifyEmail() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, verifyEmailCode, resendEmailCode, isEmailVerified, clearAuth } = useAuth();

  const queryEmail = new URLSearchParams(location.search).get('email') || '';
  const initialEmail = location.state?.email || queryEmail || user?.email || '';
  const [email, setEmail] = useState(initialEmail);
  const [code, setCode] = useState('');
  const [message, setMessage] = useState(
    location.state?.message || 'Un code de vérification a été envoyé à votre adresse email.'
  );
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [alreadyVerified, setAlreadyVerified] = useState(Boolean(user && isEmailVerified));

  useEffect(() => {
    if (user && isEmailVerified) {
      setAlreadyVerified(true);
      setMessage('Votre adresse email est déjà vérifiée.');
    }
  }, [user, isEmailVerified]);

  useEffect(() => {
    if (cooldown <= 0) return undefined;

    const timer = window.setTimeout(() => {
      setCooldown((current) => Math.max(current - 1, 0));
    }, 1000);

    return () => window.clearTimeout(timer);
  }, [cooldown]);

  const expirationHint = useMemo(() => {
    const minutes = location.state?.expiresInMinutes;
    if (!minutes) return 'Le code expire après quelques minutes.';

    return `Le code expire dans ${minutes} minutes.`;
  }, [location.state?.expiresInMinutes]);

  const handleCodeChange = (event) => {
    setCode(event.target.value.replace(/\D/g, '').slice(0, 6));
    setError('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    const normalizedEmail = normalizeEmail(email);
    if (!normalizedEmail) {
      setError("L'adresse email est requise.");
      return;
    }

    if (!/^\d{6}$/.test(code)) {
      setError('Veuillez saisir le code à 6 chiffres.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const data = await verifyEmailCode({ email: normalizedEmail, code });

      if (data.already_verified) {
        setAlreadyVerified(true);
        setMessage(data.message || 'Votre adresse email est déjà vérifiée.');
        return;
      }

      clearAuth();
      navigate('/login', {
        replace: true,
        state: {
          message: data.message || 'Adresse email vérifiée avec succès. Vous pouvez maintenant vous connecter.',
        },
      });
    } catch (err) {
      setError(err.response?.data?.message || 'Code invalide ou expiré.');
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    const normalizedEmail = normalizeEmail(email);
    if (!normalizedEmail) {
      setError("L'adresse email est requise pour renvoyer le code.");
      return;
    }

    setResending(true);
    setError('');

    try {
      const data = await resendEmailCode(normalizedEmail);
      if (data.already_verified) {
        setAlreadyVerified(true);
        setMessage(data.message || 'Votre adresse email est déjà vérifiée.');
        return;
      }

      setMessage(data.message || 'Un nouveau code de vérification a été envoyé.');
      setCooldown(INITIAL_RESEND_SECONDS);
    } catch (err) {
      setError(err.response?.data?.message || "Impossible d'envoyer un nouveau code pour le moment.");
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="register-shell">
      <div className="register-shell__card">
        <aside className="register-shell__panel register-shell__panel--brand">
          <OnboardingShowcase
            title="Vérification email"
            subtitle="Confirmez votre adresse pour activer votre accès à la plateforme de copropriété."
          />
        </aside>

        <div className="register-shell__panel register-shell__panel--form">
          <div className="register-copy register-copy--mobile">
            <span className="register-copy__eyebrow">SaaS Copropriété</span>
            <h2 className="register-copy__title">Vérifier votre email</h2>
            <p className="register-copy__text">{expirationHint}</p>
          </div>

          {message && (
            <div className="register-alert register-alert--success" role="status">
              {message}
            </div>
          )}

          {error && (
            <div className="register-alert" role="alert">
              {error}
            </div>
          )}

          {alreadyVerified ? (
            <div className="verify-email__done">
              <p>Votre inscription est déjà finalisée. Vous pouvez vous connecter normalement avec votre email et votre mot de passe.</p>
              <button
                className="register-submit"
                type="button"
                onClick={() => navigate(user ? '/dashboard' : '/login', { replace: true })}
              >
                {user ? 'Accéder à mon espace' : 'Se connecter'}
              </button>
            </div>
          ) : (
          <form className="register-form" onSubmit={handleSubmit} noValidate>
            <div className="register-field">
              <label className="register-field__label" htmlFor="email">
                Adresse e-mail
              </label>
              <div className="register-field__control">
                <input
                  id="email"
                  className="register-field__input"
                  type="email"
                  name="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="jean@gmail.com"
                  autoComplete="email"
                />
              </div>
            </div>

            <div className="register-field">
              <label className="register-field__label" htmlFor="code">
                Code de vérification
              </label>
              <div className="register-field__control">
                <input
                  id="code"
                  className="register-field__input verify-email__code"
                  type="text"
                  inputMode="numeric"
                  name="code"
                  value={code}
                  onChange={handleCodeChange}
                  placeholder="000000"
                  autoComplete="one-time-code"
                />
              </div>
              <div className="register-field__message" aria-live="polite">
                Saisissez les 6 chiffres reçus par email.
              </div>
            </div>

            <div className="register-form__footer verify-email__footer">
              <button className="register-submit" type="submit" disabled={loading}>
                {loading ? <span className="register-submit__spinner" aria-hidden="true" /> : null}
                <span>{loading ? 'Vérification...' : 'Vérifier mon email'}</span>
              </button>

              <button
                className="verify-email__resend"
                type="button"
                onClick={handleResend}
                disabled={resending || cooldown > 0}
              >
                {resending
                  ? 'Envoi...'
                  : cooldown > 0
                    ? `Renvoyer dans ${cooldown}s`
                    : 'Renvoyer le code'}
              </button>
            </div>
          </form>
          )}

          <p className="register-switch">
            Déjà vérifié ? <Link to="/login">Se connecter</Link>
          </p>
        </div>
      </div>
    </div>
  );
}

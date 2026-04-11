import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import OnboardingShowcase from './components/OnboardingShowcase';
import FormInput from './components/FormInput';
import { resetPassword } from '../../services/authService';
import { normalizeEmail } from '../../utils/emailValidation';
import './register.css';

const INITIAL_FORM = {
  password: '',
  password_confirmation: '',
};

export default function ResetPassword() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get('token') || '';
  const email = normalizeEmail(searchParams.get('email') || '');

  const [form, setForm] = useState(INITIAL_FORM);
  const [touched, setTouched] = useState({});
  const [errors, setErrors] = useState({});
  const [successMessage, setSuccessMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const clientErrors = useMemo(() => validate(form, token, email), [form, token, email]);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: undefined, general: undefined }));
    setSuccessMessage('');
  };

  const handleBlur = (event) => {
    const { name } = event.target;
    setTouched((prev) => ({ ...prev, [name]: true }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setTouched({
      password: true,
      password_confirmation: true,
    });

    if (Object.keys(clientErrors).length > 0) {
      setErrors(clientErrors);
      return;
    }

    setLoading(true);
    setErrors({});
    setSuccessMessage('');

    try {
      const data = await resetPassword({
        token,
        email,
        password: form.password,
        password_confirmation: form.password_confirmation,
      });
      setSuccessMessage(data.message || 'Mot de passe réinitialisé avec succès.');
      setTimeout(() => navigate('/login', { replace: true }), 1400);
    } catch (err) {
      const data = err.response?.data;

      if (data?.errors) {
        const mapped = {};
        Object.entries(data.errors).forEach(([key, msgs]) => {
          mapped[key] = Array.isArray(msgs) ? msgs[0] : msgs;
        });
        setErrors(mapped);
      } else {
        setErrors({ general: data?.message || 'Une erreur est survenue.' });
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="register-shell">
      <div className="register-shell__card">
        <aside className="register-shell__panel register-shell__panel--brand">
          <OnboardingShowcase
            title="Nouveau mot de passe"
            subtitle="Choisissez un mot de passe robuste pour sécuriser votre accès."
          />
        </aside>

        <div className="register-shell__panel register-shell__panel--form">
          <div className="register-copy register-copy--mobile">
            <span className="register-copy__eyebrow">SaaS Copropriété</span>
            <h2 className="register-copy__title">Réinitialiser le mot de passe</h2>
            <p className="register-copy__text">
              Le lien reçu par e-mail permet de définir un nouveau mot de passe.
            </p>
          </div>

          {errors.general && (
            <div className="register-alert" role="alert">
              {errors.general}
            </div>
          )}

          {(errors.token || errors.email) && (
            <div className="register-alert" role="alert">
              {errors.token || errors.email}
            </div>
          )}

          {successMessage && (
            <div className="register-alert register-alert--success" role="status">
              {successMessage}
            </div>
          )}

          <form className="register-form" onSubmit={handleSubmit} noValidate>
            <FormInput
              label="Nouveau mot de passe"
              name="password"
              type="password"
              value={form.password}
              onChange={handleChange}
              onBlur={handleBlur}
              error={errors.password || clientErrors.password}
              touched={touched.password}
              placeholder="Minimum 8 caractères"
              autoComplete="new-password"
            />

            <FormInput
              label="Confirmer le mot de passe"
              name="password_confirmation"
              type="password"
              value={form.password_confirmation}
              onChange={handleChange}
              onBlur={handleBlur}
              error={errors.password_confirmation || clientErrors.password_confirmation}
              touched={touched.password_confirmation}
              placeholder="Répéter le mot de passe"
              autoComplete="new-password"
            />

            <div className="register-form__footer">
              <button className="register-submit" type="submit" disabled={loading || !!successMessage}>
                {loading ? <span className="register-submit__spinner" aria-hidden="true" /> : null}
                <span>{loading ? 'Réinitialisation...' : 'Réinitialiser'}</span>
              </button>
            </div>
          </form>

          <p className="register-switch">
            Retour à la connexion ? <Link to="/login">Se connecter</Link>
          </p>
        </div>
      </div>
    </div>
  );
}

function validate(form, token, email) {
  const nextErrors = {};

  if (!token) {
    nextErrors.token = 'Lien de réinitialisation incomplet.';
  }

  if (!email) {
    nextErrors.email = 'Adresse e-mail manquante dans le lien.';
  } else if (!/\S+@\S+\.\S+/.test(email)) {
    nextErrors.email = 'Adresse e-mail invalide dans le lien.';
  }

  if (!form.password) {
    nextErrors.password = 'Le mot de passe est requis.';
  } else if (form.password.length < 8) {
    nextErrors.password = 'Minimum 8 caractères.';
  } else if (!/[A-Za-z]/.test(form.password) || !/\d/.test(form.password)) {
    nextErrors.password = 'Le mot de passe doit contenir au moins une lettre et un chiffre.';
  }

  if (!form.password_confirmation) {
    nextErrors.password_confirmation = 'Veuillez confirmer le mot de passe.';
  } else if (form.password !== form.password_confirmation) {
    nextErrors.password_confirmation = 'Les mots de passe ne correspondent pas.';
  }

  return nextErrors;
}

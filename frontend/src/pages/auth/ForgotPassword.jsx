import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import OnboardingShowcase from './components/OnboardingShowcase';
import FormInput from './components/FormInput';
import { forgotPassword } from '../../services/authService';
import { normalizeEmail } from '../../utils/emailValidation';
import './register.css';

const INITIAL_FORM = {
  email: '',
};

export default function ForgotPassword() {
  const [form, setForm] = useState(INITIAL_FORM);
  const [touched, setTouched] = useState({});
  const [errors, setErrors] = useState({});
  const [successMessage, setSuccessMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const clientErrors = useMemo(() => validate(form), [form]);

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
    setTouched({ email: true });

    if (Object.keys(clientErrors).length > 0) {
      setErrors(clientErrors);
      return;
    }

    setLoading(true);
    setErrors({});
    setSuccessMessage('');

    try {
      const data = await forgotPassword(normalizeEmail(form.email));
      setSuccessMessage(data.message || 'Si cette adresse existe, un lien a été envoyé.');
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
            title="Réinitialisation sécurisée"
            subtitle="Recevez un lien personnel pour choisir un nouveau mot de passe."
          />
        </aside>

        <div className="register-shell__panel register-shell__panel--form">
          <div className="register-copy register-copy--mobile">
            <span className="register-copy__eyebrow">SaaS Copropriété</span>
            <h2 className="register-copy__title">Mot de passe oublié</h2>
            <p className="register-copy__text">
              Entrez l'adresse e-mail associée à votre compte.
            </p>
          </div>

          {errors.general && (
            <div className="register-alert" role="alert">
              {errors.general}
            </div>
          )}

          {successMessage && (
            <div className="register-alert register-alert--success" role="status">
              {successMessage}
            </div>
          )}

          <form className="register-form" onSubmit={handleSubmit} noValidate>
            <FormInput
              label="Adresse e-mail"
              name="email"
              type="email"
              value={form.email}
              onChange={handleChange}
              onBlur={handleBlur}
              error={errors.email || clientErrors.email}
              touched={touched.email}
              placeholder="jean@gmail.com"
              autoComplete="email"
            />

            <div className="register-form__footer">
              <button className="register-submit" type="submit" disabled={loading}>
                {loading ? <span className="register-submit__spinner" aria-hidden="true" /> : null}
                <span>{loading ? 'Envoi...' : 'Envoyer le lien'}</span>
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

function validate(form) {
  const nextErrors = {};
  const email = normalizeEmail(form.email);

  if (!email) {
    nextErrors.email = "L'email est requis.";
  } else if (!/\S+@\S+\.\S+/.test(email)) {
    nextErrors.email = 'Email invalide.';
  }

  return nextErrors;
}

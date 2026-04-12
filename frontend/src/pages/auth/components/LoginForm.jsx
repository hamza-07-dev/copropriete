import { Link } from 'react-router-dom';
import FormInput from './FormInput';

export default function LoginForm({
  form,
  errors,
  notice,
  touched,
  loading,
  unverifiedEmail,
  resendingVerification,
  onChange,
  onBlur,
  onSubmit,
  onResendVerification,
}) {
  return (
    <div className="register-shell__panel register-shell__panel--form">
      <div className="register-copy register-copy--mobile">
        <span className="register-copy__eyebrow">SaaS Copropriete</span>
        <h2 className="register-copy__title">Se connecter</h2>
        <p className="register-copy__text">
          Accedez a votre espace CoproGest pour suivre votre copropriete selon votre role.
        </p>
      </div>

      {errors.general && (
        <div className="register-alert" role="alert">
          {errors.general}
          {unverifiedEmail ? (
            <button
              className="verify-email__resend verify-email__resend--inline"
              type="button"
              onClick={onResendVerification}
              disabled={resendingVerification}
            >
              {resendingVerification ? 'Envoi...' : 'Renvoyer le code'}
            </button>
          ) : null}
        </div>
      )}

      {notice && !errors.general ? (
        <div className="register-alert register-alert--success" role="status">
          {notice}
        </div>
      ) : null}

      <form className="register-form" onSubmit={onSubmit} noValidate>
        <FormInput
          label="Adresse e-mail"
          name="email"
          type="email"
          value={form.email}
          onChange={onChange}
          onBlur={onBlur}
          error={errors.email}
          touched={touched.email}
          placeholder="jean@coprogest.ma"
          autoComplete="email"
        />

        <FormInput
          label="Mot de passe"
          name="password"
          type="password"
          value={form.password}
          onChange={onChange}
          onBlur={onBlur}
          error={errors.password}
          touched={touched.password}
          placeholder="Votre mot de passe"
          autoComplete="current-password"
        />

        <div className="auth-inline-row">
          <label className="auth-checkbox">
            <input
              className="auth-checkbox__input"
              type="checkbox"
              name="remember"
              checked={form.remember}
              onChange={onChange}
            />
            <span className="auth-checkbox__box" aria-hidden="true" />
            <span className="auth-checkbox__label">Se souvenir de moi</span>
          </label>

          <Link className="auth-inline-row__link" to="/forgot-password">
            Mot de passe oublié ?
          </Link>
        </div>

        <div className="register-form__footer">
          <button className="register-submit" type="submit" disabled={loading}>
            {loading ? <span className="register-submit__spinner" aria-hidden="true" /> : null}
            <span>{loading ? 'Connexion...' : 'Se connecter'}</span>
          </button>
        </div>
      </form>

      <p className="register-switch">
        Pas encore de compte ? <Link to="/register">S'inscrire</Link>
      </p>
    </div>
  );
}

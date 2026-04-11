import { Link } from 'react-router-dom';
import FormInput from './FormInput';
import RoleSelector from './RoleSelector';

export default function RegisterForm({
  form,
  errors,
  touched,
  loading,
  onChange,
  onBlur,
  onSubmit,
}) {
  return (
    <div className="register-shell__panel register-shell__panel--form">
      <div className="register-copy register-copy--mobile">
        <span className="register-copy__eyebrow">SaaS Copropriété</span>
        <h2 className="register-copy__title">Créer un compte</h2>
        <p className="register-copy__text">
          Rejoignez la plateforme et configurez votre profil pour accéder aux espaces adaptés à votre rôle.
        </p>
      </div>

      {errors.general && (
        <div className="register-alert" role="alert">
          {errors.general}
        </div>
      )}

      <form className="register-form" onSubmit={onSubmit} noValidate>
        <div className="register-form__grid">
          <FormInput
            label="Nom complet"
            name="name"
            value={form.name}
            onChange={onChange}
            onBlur={onBlur}
            error={errors.name}
            touched={touched.name}
            placeholder="Jean Dupont"
            autoComplete="name"
          />

          <FormInput
            label="Adresse e-mail"
            name="email"
            type="email"
            value={form.email}
            onChange={onChange}
            onBlur={onBlur}
            error={errors.email}
            touched={touched.email}
            placeholder="jean@gmail.com"
            autoComplete="email"
          />
        </div>

        <RoleSelector
          value={form.role}
          onChange={onChange}
          onBlur={onBlur}
          error={errors.role}
          touched={touched.role}
        />

        <div className="register-form__grid">
          <FormInput
            label="Mot de passe"
            name="password"
            type="password"
            value={form.password}
            onChange={onChange}
            onBlur={onBlur}
            error={errors.password}
            touched={touched.password}
            placeholder="Minimum 8 caractères"
            autoComplete="new-password"
          />

          <FormInput
            label="Confirmer le mot de passe"
            name="password_confirmation"
            type="password"
            value={form.password_confirmation}
            onChange={onChange}
            onBlur={onBlur}
            error={errors.password_confirmation}
            touched={touched.password_confirmation}
            placeholder="Répéter le mot de passe"
            autoComplete="new-password"
          />
        </div>

        <div className="register-form__footer">
          <div className="register-form__note">
            Le formulaire enverra : <code>name</code>, <code>email</code>, <code>password</code>, <code>password_confirmation</code>, <code>role</code>.
          </div>
          <button className="register-submit" type="submit" disabled={loading}>
            {loading ? <span className="register-submit__spinner" aria-hidden="true" /> : null}
            <span>{loading ? 'Création...' : 'Créer mon compte'}</span>
          </button>
        </div>
      </form>

      <p className="register-switch">
        Déjà un compte ? <Link to="/login">Se connecter</Link>
      </p>
    </div>
  );
}

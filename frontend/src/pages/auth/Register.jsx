import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import OnboardingShowcase from './components/OnboardingShowcase';
import RegisterForm from './components/RegisterForm';
import { GMAIL_ONLY_MESSAGE, isGmailAddress, normalizeEmail } from '../../utils/emailValidation';
import './register.css';

const INITIAL_FORM = {
  name: '',
  email: '',
  password: '',
  password_confirmation: '',
  role: 'proprietaire',
};

const SELF_REGISTER_ROLES = ['proprietaire', 'locataire', 'prestataire'];
const ADMIN_ASSIGNED_ROLE_MESSAGE = "Ce rôle est attribué par l'administrateur.";

export default function Register() {
  const { user, register } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState(INITIAL_FORM);
  const [touched, setTouched] = useState({});
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (user) navigate('/dashboard', { replace: true });
  }, [user, navigate]);

  const clientErrors = useMemo(() => validate(form), [form]);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: undefined, general: undefined }));
  };

  const handleBlur = (event) => {
    const { name } = event.target;
    setTouched((prev) => ({ ...prev, [name]: true }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    const nextTouched = {
      name: true,
      email: true,
      password: true,
      password_confirmation: true,
      role: true,
    };

    setTouched(nextTouched);

    if (Object.keys(clientErrors).length > 0) {
      setErrors(clientErrors);
      return;
    }

    setLoading(true);
    setErrors({});

    try {
      const data = await register({
        name: form.name.trim(),
        email: normalizeEmail(form.email),
        password: form.password,
        password_confirmation: form.password_confirmation,
        role: form.role,
      });

      const email = data.email || normalizeEmail(form.email);

      navigate(`/verify-email?email=${encodeURIComponent(email)}`, {
        replace: true,
        state: {
          email,
          message: data.message || 'Un code de vérification a été envoyé à votre adresse email.',
          expiresInMinutes: data.expires_in_minutes,
        },
      });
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
          <OnboardingShowcase />
        </aside>

        <RegisterForm
          form={form}
          errors={{ ...clientErrors, ...errors }}
          touched={touched}
          loading={loading}
          onChange={handleChange}
          onBlur={handleBlur}
          onSubmit={handleSubmit}
        />
      </div>
    </div>
  );
}

function validate(form) {
  const nextErrors = {};

  if (!form.name.trim()) {
    nextErrors.name = 'Le nom est requis.';
  }

  const normalizedEmail = normalizeEmail(form.email);

  if (!normalizedEmail) {
    nextErrors.email = "L'email est requis.";
  } else if (!/\S+@\S+\.\S+/.test(normalizedEmail)) {
    nextErrors.email = 'Email invalide.';
  } else if (!isGmailAddress(normalizedEmail)) {
    nextErrors.email = GMAIL_ONLY_MESSAGE;
  }

  if (!form.password) {
    nextErrors.password = 'Le mot de passe est requis.';
  } else if (form.password.length < 8) {
    nextErrors.password = 'Minimum 8 caractères.';
  }

  if (!form.password_confirmation) {
    nextErrors.password_confirmation = 'Veuillez confirmer le mot de passe.';
  } else if (form.password !== form.password_confirmation) {
    nextErrors.password_confirmation = 'Les mots de passe ne correspondent pas.';
  }

  if (!form.role) {
    nextErrors.role = 'Veuillez choisir un rôle.';
  } else if (!SELF_REGISTER_ROLES.includes(form.role)) {
    nextErrors.role = ADMIN_ASSIGNED_ROLE_MESSAGE;
  }

  return nextErrors;
}

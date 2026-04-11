import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import LoginForm from './components/LoginForm';
import OnboardingShowcase from './components/OnboardingShowcase';
import './register.css';

const LOGIN_SLIDES = [
  {
    key: 'building',
    title: 'Gestion intelligente',
    description: 'Gerez vos immeubles facilement avec une vue claire sur les documents, lots et operations.',
  },
  {
    key: 'users',
    title: 'Communication fluide',
    description: 'Messages et notifications en temps reel pour residents, syndic et equipes de gestion.',
  },
  {
    key: 'finance',
    title: 'Suivi financier',
    description: 'Charges et paiements simplifies avec une lecture immediate de la situation financiere.',
  },
];

const INITIAL_FORM = {
  email: '',
  password: '',
  remember: false,
};

export default function Login() {
  const { user, login } = useAuth();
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
    const { name, type, value, checked } = event.target;
    const nextValue = type === 'checkbox' ? checked : value;

    setForm((prev) => ({ ...prev, [name]: nextValue }));
    setErrors((prev) => ({ ...prev, [name]: undefined, general: undefined }));
  };

  const handleBlur = (event) => {
    const { name } = event.target;
    setTouched((prev) => ({ ...prev, [name]: true }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    const nextTouched = {
      email: true,
      password: true,
    };

    setTouched(nextTouched);

    if (Object.keys(clientErrors).length > 0) {
      setErrors(clientErrors);
      return;
    }

    setLoading(true);
    setErrors({});

    try {
      await login(form.email, form.password);
    } catch (err) {
      const data = err.response?.data;

      if (data?.errors) {
        const mapped = {};
        Object.entries(data.errors).forEach(([key, msgs]) => {
          mapped[key] = Array.isArray(msgs) ? msgs[0] : msgs;
        });
        setErrors(mapped);
      } else {
        setErrors({ general: data?.message || 'Identifiants incorrects.' });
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
            title="Bienvenue sur CoproGest"
            subtitle="Retrouvez un espace unifie pour la gestion de copropriete, la communication des residents et le suivi des operations."
            slides={LOGIN_SLIDES}
          />
        </aside>

        <LoginForm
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

  if (!form.email) {
    nextErrors.email = "L'email est requis.";
  } else if (!/\S+@\S+\.\S+/.test(form.email)) {
    nextErrors.email = 'Email invalide.';
  }

  if (!form.password) {
    nextErrors.password = 'Le mot de passe est requis.';
  }

  return nextErrors;
}

import { useEffect, useState } from 'react';
import AuthLogo from './AuthLogo';

const DEFAULT_SLIDES = [
  {
    key: 'building',
    title: 'Gestion intelligente',
    description: 'Gerez vos immeubles facilement avec une vue claire sur les lots, documents et interventions.',
  },
  {
    key: 'users',
    title: 'Communication fluide',
    description: 'Messagerie et notifications en temps reel pour residents, syndic et parties prenantes.',
  },
  {
    key: 'finance',
    title: 'Suivi financier',
    description: 'Charges, paiements et rapports clairs pour piloter la copropriete avec precision.',
  },
];

export default function OnboardingShowcase({
  eyebrow = 'Plateforme copropriete',
  title = 'Bienvenue sur CoproGest',
  subtitle = 'Centralisez la gestion de votre copropriete avec un espace moderne pour residents, syndic, finances, incidents et documents.',
  slides = DEFAULT_SLIDES,
}) {
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      setActiveIndex((current) => (current + 1) % slides.length);
    }, 3000);

    return () => window.clearInterval(intervalId);
  }, [slides]);

  return (
    <div className="register-brand">
      <div className="register-brand__backdrop register-brand__backdrop--one" aria-hidden="true" />
      <div className="register-brand__backdrop register-brand__backdrop--two" aria-hidden="true" />
      <div className="register-brand__backdrop register-brand__backdrop--three" aria-hidden="true" />

      <AuthLogo />

      <span className="register-brand__eyebrow">{eyebrow}</span>
      <h1 className="register-brand__title">{title}</h1>
      <p className="register-brand__text">{subtitle}</p>

      <div className="register-carousel" aria-label="Presentation des fonctionnalites">
        <div className="register-carousel__track">
          {slides.map((slide, index) => (
            <article
              key={slide.key}
              className={`register-carousel__card ${index === activeIndex ? 'is-active' : 'is-inactive'}`}
              aria-hidden={index !== activeIndex}
            >
              <div className="register-carousel__icon" aria-hidden="true">
                <SlideIcon kind={slide.key} />
              </div>

              <div className="register-carousel__body">
                <h2 className="register-carousel__title">{slide.title}</h2>
                <p className="register-carousel__description">{slide.description}</p>
              </div>
            </article>
          ))}
        </div>

        <div className="register-carousel__dots" aria-label="Indicateur de slide">
          {slides.map((slide, index) => (
            <span
              key={slide.key}
              className={`register-carousel__dot ${index === activeIndex ? 'is-active' : ''}`}
              aria-hidden="true"
            />
          ))}
        </div>
      </div>
    </div>
  );
}

function SlideIcon({ kind }) {
  if (kind === 'users') {
    return (
      <svg className="register-carousel__icon-svg" viewBox="0 0 24 24" role="presentation">
        <path d="M16.5 18a3.5 3.5 0 0 1 3.5-3.5A3.5 3.5 0 0 1 23.5 18" />
        <path d="M9.5 18a5.5 5.5 0 0 1 11 0" />
        <circle cx="15" cy="9" r="3" />
        <path d="M1 18a4.5 4.5 0 0 1 9 0" />
        <circle cx="5.5" cy="10" r="2.5" />
      </svg>
    );
  }

  if (kind === 'finance') {
    return (
      <svg className="register-carousel__icon-svg" viewBox="0 0 24 24" role="presentation">
        <path d="M4 18h16" />
        <path d="M6 18V9.5" />
        <path d="M12 18V6" />
        <path d="M18 18v-5" />
        <path d="M3 10.5 8.5 5 12 8l6-6 3 3" />
      </svg>
    );
  }

  return (
    <svg className="register-carousel__icon-svg" viewBox="0 0 24 24" role="presentation">
      <path d="M4 20V8l8-4 8 4v12" />
      <path d="M9 20v-5h6v5" />
      <path d="M9 10h.01" />
      <path d="M15 10h.01" />
      <path d="M9 13h.01" />
      <path d="M15 13h.01" />
    </svg>
  );
}

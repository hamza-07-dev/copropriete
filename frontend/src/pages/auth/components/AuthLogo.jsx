export default function AuthLogo() {
  return (
    <div className="register-logo" aria-hidden="true">
      <div className="register-logo__halo" />
      <svg className="register-logo__svg" viewBox="0 0 88 88" role="presentation">
        <rect x="20" y="18" width="48" height="54" rx="10" className="register-logo__tower" />
        <rect x="10" y="34" width="20" height="38" rx="8" className="register-logo__wing" />
        <rect x="58" y="34" width="20" height="38" rx="8" className="register-logo__wing" />
        <rect x="37" y="52" width="14" height="20" rx="4" className="register-logo__door" />
        <rect x="28" y="28" width="8" height="8" rx="2" className="register-logo__window register-logo__window--a" />
        <rect x="40" y="28" width="8" height="8" rx="2" className="register-logo__window register-logo__window--b" />
        <rect x="52" y="28" width="8" height="8" rx="2" className="register-logo__window register-logo__window--c" />
        <rect x="28" y="40" width="8" height="8" rx="2" className="register-logo__window register-logo__window--b" />
        <rect x="52" y="40" width="8" height="8" rx="2" className="register-logo__window register-logo__window--a" />
      </svg>
    </div>
  );
}

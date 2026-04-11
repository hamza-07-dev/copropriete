export default function FormInput({
  label,
  name,
  type = 'text',
  value,
  onChange,
  onBlur,
  error,
  touched,
  placeholder,
  autoComplete,
}) {
  const isInvalid = touched && !!error;
  const isValid = touched && !error && String(value ?? '').trim() !== '';

  return (
    <div className="register-field">
      <label className="register-field__label" htmlFor={name}>
        {label}
      </label>
      <div
        className={[
          'register-field__control',
          isInvalid ? 'is-error' : '',
          isValid ? 'is-valid' : '',
        ].filter(Boolean).join(' ')}
      >
        <input
          id={name}
          name={name}
          type={type}
          value={value}
          onChange={onChange}
          onBlur={onBlur}
          placeholder={placeholder}
          autoComplete={autoComplete}
          aria-invalid={isInvalid}
          aria-describedby={isInvalid ? `${name}-error` : undefined}
          className="register-field__input"
        />
        <span className="register-field__status" aria-hidden="true">
          {isInvalid ? '!' : isValid ? '✓' : ''}
        </span>
      </div>
      <div id={`${name}-error`} className="register-field__message" aria-live="polite">
        {isInvalid ? error : ''}
      </div>
    </div>
  );
}

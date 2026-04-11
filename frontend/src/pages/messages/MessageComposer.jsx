import { useEffect, useMemo, useRef, useState } from 'react';

const EMOJIS = [
  '\u{1F600}',
  '\u{1F602}',
  '\u{1F60A}',
  '\u{1F609}',
  '\u{1F60D}',
  '\u{1F60E}',
  '\u{1F64F}',
  '\u{1F44D}',
  '\u{1F44F}',
  '\u{1F389}',
  '\u{1F4CC}',
  '\u{1F4E3}',
  '\u{2705}',
  '\u{26A0}\u{FE0F}',
  '\u{1F3E2}',
  '\u{1F6E0}\u{FE0F}',
  '\u{1F4AC}',
  '\u{1F4C4}',
];

export default function MessageComposer({
  value,
  sending,
  disabled,
  onChange,
  onSend,
}) {
  const [isEmojiOpen, setIsEmojiOpen] = useState(false);
  const pickerRef = useRef(null);
  const buttonRef = useRef(null);
  const canSend = useMemo(() => !disabled && !sending && !!value.trim(), [disabled, sending, value]);

  useEffect(() => {
    if (!isEmojiOpen) return;

    const handleOutsideClick = (event) => {
      if (pickerRef.current?.contains(event.target) || buttonRef.current?.contains(event.target)) {
        return;
      }
      setIsEmojiOpen(false);
    };

    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setIsEmojiOpen(false);
      }
    };

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);

    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isEmojiOpen]);

  const handleEmojiPick = (emoji) => {
    onChange(`${value}${emoji}`);
    setIsEmojiOpen(false);
  };

  const handleSendClick = () => {
    onSend();
    setIsEmojiOpen(false);
  };

  return (
    <div className="mi-chat-ft">
      <div className="mi-input-row">
        <div className="mi-input-wrap">
          <textarea
            className="mi-iw-text"
            value={value}
            onChange={(event) => onChange(event.target.value)}
            placeholder={disabled ? 'Selectionnez une conversation...' : 'Ecrire un message...'}
            rows={1}
            disabled={disabled || sending}
          />
          <button
            ref={buttonRef}
            className="mi-emoji-btn"
            type="button"
            onClick={() => setIsEmojiOpen((open) => !open)}
            disabled={disabled || sending}
            aria-label="Choisir un emoji"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="12" r="10" />
              <path d="M8 14s1.5 2 4 2 4-2 4-2" />
              <line x1="9" y1="9" x2="9.01" y2="9" />
              <line x1="15" y1="9" x2="15.01" y2="9" />
            </svg>
          </button>
        </div>

        <button
          className="mi-send-btn"
          type="button"
          onClick={handleSendClick}
          disabled={!canSend}
          aria-label="Envoyer"
        >
          {sending ? (
            <span className="mi-send-spinner" />
          ) : (
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <line x1="22" y1="2" x2="11" y2="13" />
              <polygon points="22 2 15 22 11 13 2 9 22 2" />
            </svg>
          )}
        </button>
      </div>

      {isEmojiOpen && (
        <div className="mi-emoji-popover" ref={pickerRef}>
          <div className="mi-emoji-grid">
            {EMOJIS.map((emoji) => (
              <button
                key={emoji}
                className="mi-emoji-item"
                type="button"
                onClick={() => handleEmojiPick(emoji)}
              >
                {emoji}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

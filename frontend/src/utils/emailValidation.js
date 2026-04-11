export const GMAIL_ONLY_MESSAGE = 'Seules les adresses Gmail (@gmail.com) sont autorisées.';

export function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

export function isGmailAddress(email) {
  return /^[^@\s]+@gmail\.com$/i.test(normalizeEmail(email));
}

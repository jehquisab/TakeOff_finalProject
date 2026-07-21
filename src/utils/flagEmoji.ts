export const flagEmoji = (code?: string) => {
  if (!code || code.length !== 2) return '';
  const base = 127397; // regional indicator symbol letter A
  const chars = code.toUpperCase().split('').map(c => base + c.charCodeAt(0));
  return String.fromCodePoint(...chars);
};
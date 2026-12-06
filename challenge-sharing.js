const SHARE_VERSION = 1;

export function encodeSharedChallenge(challenge) {
  const payload = {
    version:SHARE_VERSION,
    name:challenge.name,
    duration:challenge.duration,
    items:challenge.items.map(item => ({id:item.id, repetitions:item.repetitions}))
  };
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeSharedChallenge(encoded) {
  if (typeof encoded !== 'string' || encoded.length > 100000 || !/^[A-Za-z0-9_-]+$/.test(encoded)) return null;
  try {
    const base64 = encoded.replace(/-/g, '+').replace(/_/g, '/');
    const binary = atob(base64 + '='.repeat((4 - base64.length % 4) % 4));
    const bytes = Uint8Array.from(binary, character => character.charCodeAt(0));
    const payload = JSON.parse(new TextDecoder('utf-8', {fatal:true}).decode(bytes));
    if (payload.version !== SHARE_VERSION || typeof payload.name !== 'string' ||
        !payload.name.trim() || payload.name.length > 100 ||
        !Number.isInteger(payload.duration) || payload.duration < 1 || payload.duration > 365 ||
        !Array.isArray(payload.items) || payload.items.length < 1 || payload.items.length > 4) return null;
    const ids = new Set();
    for (const item of payload.items) {
      if (!item || typeof item.id !== 'string' || !item.id || item.id.length > 120 || ids.has(item.id) ||
          !Array.isArray(item.repetitions) || item.repetitions.length !== payload.duration ||
          !item.repetitions.every(value => Number.isInteger(value) && value >= 1 && value <= 10000)) return null;
      ids.add(item.id);
    }
    return {name:payload.name, duration:payload.duration, items:payload.items};
  } catch {
    return null;
  }
}

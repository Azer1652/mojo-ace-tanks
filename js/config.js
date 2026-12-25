// Networking settings. The defaults use PeerJS's free public server, which only
// introduces phones to each other; game traffic then goes phone to phone.
//
// STUN finds a direct route between networks. TURN relays traffic when there is
// no direct route, which happens on some mobile networks. PeerJS's own free relay
// no longer exists (checked in December 2026), so without one of your own in
// RELAYS those phones need the same Wi-Fi as the host, or another player who is in
// already and can pass everything on (see js/net.js).
// A relay looks like: { urls: ['turn:host:3478', 'turn:host:443?transport=tcp'], username: '', credential: '' }
export const RELAYS = [];
export const ICE_SERVERS = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }, ...RELAYS];

/** `token` proves to the server that a room is ours, so a reloaded host gets it straight back. */
export function peerOptions(token) {
  const opt = { debug: 1, config: { iceServers: ICE_SERVERS }, ...(token ? { token } : {}) };
  // For development: ?peer=localhost:9000 uses a local PeerServer instead.
  const dev = new URLSearchParams(location.search).get('peer');
  if (dev) {
    const [host, port] = dev.split(':');
    Object.assign(opt, { host, port: +port || 9000, path: '/', secure: false, config: { iceServers: [] } });
  }
  return opt;
}

/** Bump when messages or rules change, or with a new game, so old tabs are told to refresh. */
export const PROTOCOL = 19;

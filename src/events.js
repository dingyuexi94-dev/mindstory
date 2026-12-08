export const SCHEMA_VERSION = 1;

export function newSession(cryptoApi = globalThis.crypto) {
  return { version: SCHEMA_VERSION, id: cryptoApi.randomUUID(), seed: cryptoApi.getRandomValues(new Uint32Array(1))[0], events: [] };
}

export function recorder(session, clock = () => performance.now(), viewport = () => ({
  width: globalThis.innerWidth, height: globalThis.innerHeight,
})) {
  const origin = clock();
  let previous = 0;
  return (type, fields = {}) => {
    const t = Math.max(previous, clock() - origin);
    previous = t;
    const size = viewport();
    const event = { sequence: session.events.length + 1, t_ms: t, type,
      viewport_width: size.width, viewport_height: size.height, ...fields };
    session.events.push(event);
    return event;
  };
}

export function pointerGeometry(rect, point) {
  if (!point || !(rect.width > 0 && rect.height > 0)) return {};
  const x = (point.x - rect.left) / rect.width;
  const y = (point.y - rect.top) / rect.height;
  const offset = Math.hypot((x - .5) * 2, (y - .5) * 2);
  return { x_rel: x, y_rel: y, width_px: rect.width, height_px: rect.height, offset };
}

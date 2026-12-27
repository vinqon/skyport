// Game coefficients in SI units. Dry and rain are two pavement presets,
// not measured coefficients or a prediction for a particular aircraft.
export function contactForces(f, v, vertical, g, autoBrake, pedal) {
  const wet = f.wet ? 1 : 0;
  const speedFactor = Math.min(1, v / 73);
  const load = Math.max(0, Math.min(g * 1.2, -vertical));
  const mu = 0.53 - 0.074 * speedFactor - wet * (0.133 + 0.131 * speedFactor);
  const capacity = mu * load;
  const demand = !f.brake
    ? 0
    : autoBrake && !pedal && !f.park
      ? [0, 1.4, 2.25, 3.45][f.systems.autobrake]
      : 3.1;
  const radius = 15 + 0.17 * f.a.len;
  const turn = f.steering * Math.min((v * v) / radius, 2.65);
  // Anti-skid approximation: a tyre shares adhesion between braking and
  // lateral force. Ground spoilers affect wheel load through vertical force.
  const share = Math.min(
    1,
    capacity / Math.max(0.001, Math.hypot(turn, demand)),
  );
  return {
    brake: demand * share,
    turn: turn * share,
    limited: share < 0.996,
    rolling: (0.0165 + 0.0025 * wet) * load,
  };
}

export function landingRoll(f) {
  const m = f.landed;
  if (!m?.runway) return;
  const [at, offset] = m.runway.local(f.x, f.z);
  m.roll = Math.max(0, f.distance - m.distance);
  m.remaining = Math.max(0, m.forward ? m.runway.len - at : at);
  m.deviation = Math.max(m.deviation, Math.abs(offset));
  if (f.brake && f.gripLimited) m.limited = true;
}

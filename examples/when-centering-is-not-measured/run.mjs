const DEG = Math.PI / 180;
const toRadians = (degrees) => degrees * DEG;
const round = (value) => Number(value.toFixed(3));

const sampleCount = 60;
const radiusUm = 200;
const angleDeg = 45;
const disturbanceUm = 2;
const offsetX = radiusUm * Math.cos(toRadians(angleDeg));
const offsetY = radiusUm * Math.sin(toRadians(angleDeg));

function makeSamples(x, y) {
  return Array.from({ length: sampleCount }, (_, index) => {
    const theta = (2 * Math.PI * index) / sampleCount;
    const signal =
      x * Math.cos(theta) +
      y * Math.sin(theta) +
      disturbanceUm * Math.sin(3 * theta);
    return { theta, signal };
  });
}

function recoverVector(samples, phaseErrorDeg = 0) {
  const phase = toRadians(phaseErrorDeg);
  let x = 0;
  let y = 0;

  for (const { theta, signal } of samples) {
    x += signal * Math.cos(theta - phase);
    y += signal * Math.sin(theta - phase);
  }

  x *= 2 / sampleCount;
  y *= 2 / sampleCount;

  return {
    x,
    y,
    radius: Math.hypot(x, y),
    angle: (Math.atan2(y, x) / DEG + 360) % 360
  };
}

function assertClose(actual, expected, tolerance, label) {
  if (Math.abs(actual - expected) > tolerance) {
    throw new Error(`${label}: expected ${expected}, got ${actual}`);
  }
}

const correct = recoverVector(makeSamples(offsetX, offsetY));
const miscalibrated = recoverVector(makeSamples(offsetX, offsetY), 28);
const zeroOffset = recoverVector(makeSamples(0, 0));

assertClose(correct.x, offsetX, 1e-9, "correct X");
assertClose(correct.y, offsetY, 1e-9, "correct Y");
assertClose(correct.radius, radiusUm, 1e-9, "correct radius");
assertClose(correct.angle, angleDeg, 1e-9, "correct angle");
assertClose(zeroOffset.radius, 0, 1e-9, "zero-offset negative control");

if (Math.abs(miscalibrated.angle - angleDeg) < 20) {
  throw new Error("phase counterexample did not move the recovered direction");
}

function acceptsMeasurementClaim(evidence) {
  return evidence.kind === "measurement";
}

const provenanceAssertion = { kind: "simulation", label: "sensor trace" };
if (acceptsMeasurementClaim(provenanceAssertion)) {
  throw new Error("provenance assertion: simulation was accepted as measurement");
}

console.log(JSON.stringify({
  calculated: {
    xUm: round(offsetX),
    yUm: round(offsetY),
    radiusUm,
    angleDeg
  },
  recovered: {
    xUm: round(correct.x),
    yUm: round(correct.y),
    radiusUm: round(correct.radius),
    angleDeg: round(correct.angle)
  },
  phaseErrorDeg: 28,
  miscalibrated: {
    radiusUm: round(miscalibrated.radius),
    angleDeg: round(miscalibrated.angle)
  },
  zeroOffsetNegativeControl: {
    radiusUm: round(zeroOffset.radius),
    accepted: zeroOffset.radius <= 1e-9
  },
  provenanceAssertion: "simulation rejected as measurement"
}, null, 2));

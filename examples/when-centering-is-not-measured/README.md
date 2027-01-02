# When a centering simulation is not a measurement

This fixture is an original, synthetic model. It does not access a platter, sensor, audio signal or external data.

Run it with Node.js 22 or newer:

```sh
node examples/when-centering-is-not-measured/run.mjs
```

It calculates a 200 micrometre vector at 45 degrees, generates 60 sector samples with a third-harmonic disturbance, recovers the vector with sine/cosine sums, and then repeats the decode with a 28-degree phase error. The expected result is a correct 200 micrometre radius at 45 degrees and a plausible 200 micrometre radius at 17 degrees after the calibration error.

The negative control ensures that a simulated trace is not accepted as a physical measurement. This is a reproducibility check for the example, not evidence about a real turntable.

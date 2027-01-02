# What the Record Centering Simulator Can—and Cannot—Show

This fixture is an original, deterministic synthetic model. It does not access a platter, sensor, audio signal or external data.

Run it with Node.js 22 or newer:

```sh
node examples/when-centering-is-not-measured/run.mjs
```

The dependency-free script uses 60 samples with θₖ = 2πk/60, a 200 micrometre vector at 45 degrees and a 2 micrometre third-harmonic disturbance. It recovers the vector with orthogonal sine/cosine sums, repeats the decode with a 28-degree phase error, and runs a zero-offset negative control. The numerical tolerance is 1e−9 micrometres.

The expected checked values are 200 micrometres at 45 degrees for the correct recovery, 200 micrometres at 17 degrees after the stated phase error, and zero once-per-revolution radius for the negative control. The separate provenance assertion rejects a simulation as a physical measurement.

This is a reproducibility check for the example, not evidence about a real turntable.

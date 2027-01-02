# Independent artifact acceptance

The example is synthetic; no AI model or robot is exercised. Run `node run.mjs` (Node 22 or newer). The expected output is 9 / 9 decisions verified. Alter the candidate, receipt or check state to exercise the negative paths. The diagram describes the production adaptation; the fixture does not authenticate receipts or enforce isolation.

## Observed local result

```
v24.24.0
complete receipt         PASS
producer only            RETEST
self review              UNVERIFIED
infrastructure failed    BLOCKED
failing bounds           FAIL
unexecuted check         UNVERIFIED
changed artifact         STALE_ARTIFACT
old review               RETEST
not finished             INCOMPLETE
9 / 9 expected decisions verified
```

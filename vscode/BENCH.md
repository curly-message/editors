## Benchmark of curly-message-format

Node v24.22.3, linux x64. A time is per run: the median of 20 samples, and the range of the samples without their fastest and slowest quarter.

| Row | Kind | 1.0.0 | |
|---|---|--:|---|
| the .vsix | size | 26,222 B |  |
| grammar: 2,000 placeholders tokenised | time | 17.4 ms (13.6 ms–19.3 ms) |  |
| grammar: 2,000 placeholders tokenised in a JSON string | time | 30 ms (29 ms–38.7 ms) |  |
| grammar: 2,000 placeholders tokenised in a double-quoted YAML scalar | time | 50.8 ms (49.7 ms–53 ms) |  |
| grammar: 2,000 placeholders tokenised in a single-quoted YAML scalar | time | 28.1 ms (27.7 ms–33.2 ms) |  |
| grammar: 2,000 placeholders tokenised in a plain YAML scalar | time | 29.8 ms (28.6 ms–32.7 ms) |  |
| grammar: 2,000 placeholders tokenised in a YAML block scalar | time | 25.8 ms (24.6 ms–30.8 ms) |  |

Passed; nothing was compared.

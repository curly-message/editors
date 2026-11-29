## Benchmark of curly-message-format

Node v24.22.3, linux x64. A time is per run: the median of 20 samples, and the range of the samples without their fastest and slowest quarter.

| Row | Kind | 0.1.0 | |
|---|---|--:|---|
| the .vsix | size | 18,199 B |  |
| grammar: 2,000 placeholders tokenised | time | 24.9 ms (23.8 ms–28.7 ms) |  |
| grammar: 2,000 placeholders tokenised in a JSON string | time | 58.7 ms (54.6 ms–61.5 ms) |  |
| grammar: 2,000 placeholders tokenised in a double-quoted YAML scalar | time | 93.7 ms (92.1 ms–105 ms) |  |
| grammar: 2,000 placeholders tokenised in a single-quoted YAML scalar | time | 51.9 ms (48.6 ms–65.4 ms) |  |
| grammar: 2,000 placeholders tokenised in a plain YAML scalar | time | 54.2 ms (51.1 ms–67.8 ms) |  |
| grammar: 2,000 placeholders tokenised in a YAML block scalar | time | 46.6 ms (43.9 ms–56.8 ms) |  |

Passed; nothing was compared.

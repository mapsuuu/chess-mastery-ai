# Does the coach tell the truth?

Made by `TRUTH=600 npx vitest run tests/truth.test.ts`. In 600 positions the coach judged a move, gave advice, and explained a move of the opponent. A reader written separately from the coach tested every statement it understands about pieces and squares. It shares only the rules library, and one helper for the words "isolated" and "passed" inside running sentences.

- Statements checked: 4288
- False: 0

Not covered: general advice, and whether an idea is the most important one.

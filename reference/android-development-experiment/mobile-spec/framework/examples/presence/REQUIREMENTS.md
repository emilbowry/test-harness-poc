# Presence and numeric polarity

<requirements>
- 1. The description operation shall classify the supplied value slot.
    - 1.1. When the value field is absent, the description operation shall return the word `missing`.
    - 1.2. When the value field is present with undefined, the description operation shall return the word `undefined`.
    - 1.3. When the value field is present with null, the description operation shall return the word `null`.
    - 1.4. When the value field is zero, the description operation shall return the word `zero`.
    - 1.5. When the value field is a positive integer, the description operation shall return either `positive` or `+`.
    - 1.6. When the value field is a negative integer, the description operation shall return either `negative` or `-`.
- 2. The negation operation shall invert the numeric polarity of the supplied value slot.
    - 2.1. When the value field is absent, the negation operation shall omit the field from the result.
    - 2.2. When the value field is present with undefined, the negation operation shall return a present field with undefined.
    - 2.3. When the value field is present with null, the negation operation shall return a present field with null.
    - 2.4. When the value field is an integer, the negation operation shall return a present field containing the additive inverse of that integer.
</requirements>

Both operations use the same slot type. A slot has at most one own field named `value`. Integers are bounded by the largest exactly representable safe JavaScript integer in both directions. Zero has one mathematical representation. The native cases cover all nonnumeric variants and selected integer values, including both bounds.

The description admits either spelling for each nonzero sign independently. The alternative spelling is an allowed result. Each case also carries a forbidden observation to test the effect of deleting an applicable clause.

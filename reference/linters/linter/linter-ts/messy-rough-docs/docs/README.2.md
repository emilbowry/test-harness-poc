
The biggest issues with agentic coding tends not to be actual “buggy-ness” anymore. It tends to be:
- Spec drift
- Steering effort by humans
- Slight variations in functionality
I believe this is due to one primary factor - not the core capabilities of a model. It is because we have an unconstrained probabilistic generation for an infinite universe of possible programs.
My hypothesis is to:
> Constrain the space of possible programs to generate
Supporting ideas are to:
- Catch early so it is less effort to fix, i.e hooks on every update, write and read.
    - This also allows the code generated to be a known canonical corpus
    - Ephemerally inject the tooling such that agents cannot bypass
    -  Models negotiate with advice; they adapt to physics. 
- Minimise prose (comments, explanatory docs, these assume the author can perfectly convey all information a priori)
- Bounded generation: Restrict the allowable code to be, heavily pure, and choosing on opinionated format where isomorphic other programs exist 
    - Bound impurities to external code only - put it in one place and wrap the interface, all code can be written purely (even effectual functions like i.o as monad - moggi 1991)
    - Pure code seems initially overwhelming for humans but after they get the hang of it - it is far easier to reason about 
- Write code in atoms:
    - Extension is trivial
    - Fixes are trivial
    - Reasoning is trivial
- Unbound reasoning - intercept errors before the human turn 
    - Typical advice is to use smaller models for easier tasks 
    - Instead use big model and intercept tool result - bounce results as physics
        - anecdotally performs quicker and cheaper than an constrained or unconstrained small model
        - Unbounded thinking budget gets spent proportional to uncertainty. Move the regime from conventions - flat with many acceptable answers. Moving depth to the real issues: proving that theorems are trivial once the right concepts have been found
    
Above is a typescript lint, and hooks that attempt to do exactly that. “src” is an example of generated code - i bootstrapped this part. The plumbing is an example of unconstrained generation (although it did have src in context so is likely better than naive attempts)

Methodology to write good code has three factors that helps agents:
- If working with a non-compliant codebase the best methodology is to build from ground up.
    - Nuke all docs and comments
    - copy as reference to new location
- Enforce that type files written first (this is actually the only valid path to start), hence the pre-write hook
***
To do:
- re-bootstrap, providing src as prepopulated, and plumbing as reference to implement
- Check enforcement of *.interface.ts files to ensure
    - Only external imports are allowed
- Restrict commit hooks to just agents (signed by claud etc), allows me to bypass if i judge impurity viable
- Perhaps compile and inject as tool,  models sometimes miss or do not execute in direnv. I've ephemerally injected things directly via nix and .envrc before but cant remember how
- Allow seperate property of the flake when imported is that it modifies/creates the .claude file with these additional hooks
- Currently I think it is dependent on repo/codebase's own tsconfig
    - [Deffered] Ideally we provide our own, just parse the actual code (can collapse into one file since unique symbols)
- [Deffered] Port to a monorepo
    -  perhaps decouple the language
        - Judgements live once, other languages just compile
    -  Add in mdlint (for markdown grammar)
- [Deffered] Warm cache
    - Pure so already feasible - just a fold
- [IDEA] in the pre write hook, similar to our *.types.ts i have issues with agents commiting massive sets of changes - i prefer granular commits. I think a sensible modification is fail when the file modified is typescript - and the changes contain typescript files that do not share a prefix. (allows blocks of x.ts, x.tsx, x.types.ts, x.interfaces.ts to be commited together but not other groupings so we dont over constrain)
Open questions:
- Representation of effectful functions
    - can’t write monads as types in ts (or at least not easily)
    - *.interface.ts becomes harder to verify when we add in our own sigs for effectful functions, we need a convention to identify and force these
        - “declare function” seems initially good but violates immutability (adding a second impurity to our effectual function)
        - unsure if even necessary since main initial cases are react hooks (external) and probably console logs (also defined externally)
        - void is banned so either explicit return (need to check compatibility)
        - could potentially semantically enforce monads (similar to effect - cleanup defined, lattice/deps declared)[
- Does testing become more generatable? Our type literals and canonical form means we can near deterministically generate test cases
    - It may require additional lints to further restrict allowable code and/or to better infer return types
        - although agents are bad at typing, they won’t use array recursive types. Boolean inference is also not obvious - have to use a lot of convoluted tuples and indexing since conditional types are heavily restricted 
- Since function bodies become near identical, a useful - heuristic lint would be to try to spot where two functions have wildly different bodies, but same type
- Example fixes are not viable, since often the code produce applies multiple rules at the same time (confusing and often not the correct fix), correct fixes scoped only to that error also often violate other rules.
    - Give a "model" codebase
        - May be unnecessary because work becomes model as more code

Platform TODO:
- We should probably add lints to the pkl and nix for consistency — the TS fragments are linted, but the platform's own pkl/nix surface is not.
- Add a hook to blacklist certain file names, driven by a blacklist defined in config/ in pkl. It will eventually evolve to a whitelist, but while so much is spinning, preventing things like js, mjs, zsh is better than defining the whitelist up front.
- jsx/tsx inference belongs with ts-tools.nix (derive the jsx compiler option from whether the project traces .tsx, alongside the rest of the project-type strategy).


---
post mortem fetching
compare hashes with organisational post mortem 
copy new ones into org-platform (adding a suffix/modifying name if already exists)

---
Even tho the CLAUDE.md, AGENTS.md literally should explain that its pinned and knowable from CONFIG.pkl they always recheck.
```
Source exists and nix/direnv are available (node/npm correctly absent globally). Let me look at the source contents and check mk5a-competency's own flake for a node version to match.
```
Seems minor but it hapens every time
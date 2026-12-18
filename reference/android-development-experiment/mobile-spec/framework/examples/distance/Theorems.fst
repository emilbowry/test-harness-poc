module Theorems
open Suite

let satisfies (p:pair) : Lemma (ascending p (measure p) /\ descending p (measure p)) = ()
let unique (p:pair) (d:int) : Lemma (requires ascending p d /\ descending p d)
                                     (ensures d == measure p) = ()
let symmetry (x y:int) : Lemma (measure (x,y) == measure (y,x)) = ()
let translation (x y k:int) : Lemma (measure (x+k,y+k) == measure (x,y)) = ()

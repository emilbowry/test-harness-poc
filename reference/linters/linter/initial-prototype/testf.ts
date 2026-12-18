type TUnionA = "t" | "u" | "v";
type TUnionB = "w" | "x" | "y";
type TJoin = TUnionA | TUnionB;
type TIntersectionCondition<T extends TJoin> = T & TUnionA;
type TestA1 = TIntersectionCondition<"t">; // t
type TestA2 = TIntersectionCondition<"xu">; // never

type TUnionCondition<T extends TJoin> = T | TUnionA;
type TestB1 = TUnionCondition<"t">; // TUnionA
type TestB2 = TUnionCondition<"x">; //  TUnionA | "x"

/* 

wait i think you were incorrect earlier in your statements about using | and &, 
without mapping, i cant really return the entire uniION

What i really want to construct without a map
is 

*/
type TestC1 = TUnionCondition<"t">; // TUnionA
type TestC2 = TUnionCondition<"x">; // never

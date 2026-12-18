// type TAbsoluteValue<T extends number> = `${T}` extends `-${infer U}` ? U : T; //idk

// type MinusPrefix<T extends number> = `-${T}`;
// type StringNumber<T extends number> = `${T}`;
// // seems more "moraally correct", perhaps we need to add literals to "no-nested-types"
// type TAbsoluteValueAlt<T extends number> =
//     StringNumber<T> extends MinusPrefix<infer U extends number> ? U : T;

// // but the following seems "morally correct", tuple construction feels different but i cant quantify
// // unsure because if we treat a condition as a nesting level, this  is flagged
// // type TIterateUtilStatus<
// //     T extends unknown,
// //     U extends Array<unknown>,
// // > = U extends [infer V, ...infer W] ? TInnerIterate<T, W, V> : never;

// // seems more morally correct
// type TConstructTuple<T extends unknown, U extends unknown[]> = [T, ...U];
// type TIterateUtilStatus<T extends unknown, U extends Array<unknown>> =
//     U extends TConstructTuple<infer V, infer W>
//         ? TInnerIterate<T, W, V>
//         : never;

// type TInnerIterate<
//     T extends unknown,
//     U extends Array<unknown>,
//     V extends unknown,
// > = T extends V ? V : TIterateUtilStatus<T, U>;
// type f = TAbsoluteValueAlt<-1>;
// // type f = number extends null? true:false
// type TIsNegative<
//     T extends number,
//     U extends true = true,
//     V extends false = false,
// > = `${T}` extends `-${infer W}` ? U : V;
// type test = TIsNegative<-1>; // true, implicitly bypassing our restriction on using type vars constructs + never
// // that goes i

// type TXMLKeys = "opening" | "body" | "role" | "instruction" | "related";

// type TXMLValue<T extends TXMLKeys> = `<${T}>${string}</${T}>`;

// type TXMLMap = {
//     [K in TXMLKeys]: TXMLValue<K>;
// };
// /*
// type TXMLMap = {
//     opening: `<opening>${string}</opening>`;
//     body: `<body>${string}</body>`;
//     role: `<role>${string}</role>`;
//     instruction: `<instruction>${string}</instruction>`;
//     related: `<related>${string}</related>`;
// */

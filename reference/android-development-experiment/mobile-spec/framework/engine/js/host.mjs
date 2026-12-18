// The neutral bundle imports public package functions and this transport.
// Only synchronous, receiver-independent calls returning plain data are
// supported. Neither engine exposes Node's native proxy detection.
import bindings from "./bindings.json";

export function run(tests) {
    const raw = typeof std === "undefined" ? readline() : std.in.readAsString();
    const observations = [];
    for (const {operation, id, input} of requests(raw, bindings, tests)) {
        const value = prepare(bindings[operation], decode(input));
        const actual = tests.get(operation)(value);
        observations.push({id, actual: encode(actual)});
    }
    print(JSON.stringify(observations));
}

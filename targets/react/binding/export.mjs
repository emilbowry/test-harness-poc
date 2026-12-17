import { classify } from "../draft";
for (const arg of process.argv.slice(2)) {
  const { text, eligible } = classify(Buffer.from(arg, "base64").toString("utf8"));
  console.log(eligible + ":" + Buffer.from(text).toString("base64"));
}

import { inspectAdtProject } from "../../pure-adt-checker.mjs";
const p=inspectAdtProject(new URL("../53-generator-flow",import.meta.url).pathname);
const s=p.schema("src/generator/generator.ts","append");
const seen=new Set();
const visit=id=>{if(seen.has(id))return;seen.add(id);const n=s.nodes[id];console.log(id,JSON.stringify(n));for(const c of n.items??n.choices??[])visit(c);};
console.log(JSON.stringify({parameters:s.parameters,result:s.result}));
s.parameters.forEach(visit);visit(s.result);

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const root=dirname(fileURLToPath(import.meta.url));
const original=resolve(root,"../53-generator-flow");
const source=readFileSync(resolve(original,"src/generator/generator.ts"),"utf8");
const types=readFileSync(resolve(original,"src/generator/generator.types.ts"),"utf8");
const hash=value=>createHash("sha256").update(value).digest("hex");
const queue='        append(args[0][2], args[1]);';
const appendBase='    ? ["cons", args[1], ["nil"]]';
const each=[
    {name:"01-original",expected:"proved",source,types},
    {name:"02-alpha-renamed",expected:"proved",source:source.replace(/\bappend\b/g,"put").replace(/\bargs\b/g,"xs").replace(/\bqueue\b/g,"qs"),types},
    {name:"03-factored-staged",expected:"proved",source:source.replace("import type {","import type {\n    TLink, TActivePhase,")
        .replace("const append: TAppend",'const link: TLink = (...parts) => ["cons", parts[0], parts[1]];\n\nconst append: TAppend')
        .replace(appendBase,'    ? link(args[1], ["nil"])')
        .replace('    return ["active", args[0][1], queue, args[0][3]];', '    const retained: TActivePhase<(typeof args)[1][0]> = args[0][1];\n    return ["active", retained, queue, args[0][3]];'),
     types:types.replace("export type {",'type TLinkArgs<V extends TListItem> = [V, TList<V>];\ntype TLink = <V extends TListItem>(...args: TLinkArgs<V>) => TCons<V>;\n\nexport type {\n    TLink,')},
    {name:"04-prepend-queue",expected:"unknown",counterexample:true,source:source.replace(queue,'        ["cons", args[1], args[0][2]];'),types},
    {name:"05-drop-queue",expected:"unknown",counterexample:true,source:source.replace(queue,'        ["nil"];'),types},
    {name:"06-duplicate-item",expected:"unknown",counterexample:true,source:source.replace('    const queue: TRequestList<(typeof args)[1][0]> =\n'+queue,
        '    const once: TRequestList<(typeof args)[1][0]> =\n        append(args[0][2], args[1]);\n    const queue: TRequestList<(typeof args)[1][0]> =\n        append(once, args[1]);'),types},
    {name:"07-ignore-item",expected:"unknown",counterexample:true,source:source.replace(appendBase,'    ? ["nil"]'),types},
    {name:"08-change-induction-item",expected:"unknown",counterexample:true,source:source.replace('append(args[0][2], args[1])];','append(args[0][2], args[0][1])];'),types},
    {name:"09-same-name-foreign-helper",expected:"unknown",counterexample:true,
     source:'import { append as appendFromElsewhere } from "../foreign/foreign.ts";\n'+source.replace(queue,'        appendFromElsewhere(args[0][2], args[1]);'),types,
     extra:{"src/foreign/foreign.ts":'import type { TAppend } from "../generator/generator.types.ts";\nconst append: TAppend = (...args) => ["cons", args[1], args[0]];\nexport { append };\n'}},
    {name:"10-unsupported-equivalent-condition",expected:"unknown",counterexample:false,
     source:source.replace("import type {","import type {\n    TActivePhase,")
        .replace('    return ["active", args[0][1], queue, args[0][3]];', '    const retained: TActivePhase<(typeof args)[1][0]> =\n        args[0][1][0] === "yield-first" ? args[0][1] : args[0][1];\n    return ["active", retained, queue, args[0][3]];'),types},
];
for(const fixture of each){
    const target=resolve(root,"fixtures",fixture.name);
    mkdirSync(resolve(target,"src/generator"),{recursive:true});
    writeFileSync(resolve(target,"CONFIG.pkl"),`amends "modulepath:/CONFIG.types.pkl"\nname = "probe-fifo-${fixture.name}"\nversion = "1.0.0"\n\u0060project-type\u0060 = "node"\n`);
    writeFileSync(resolve(target,"package.json"),'{"private":true,"type":"module"}\n');
    writeFileSync(resolve(target,"src/generator/generator.ts"),fixture.source);
    writeFileSync(resolve(target,"src/generator/generator.types.ts"),fixture.types);
    for(const[path,bytes]of Object.entries(fixture.extra??{})){mkdirSync(dirname(resolve(target,path)),{recursive:true});writeFileSync(resolve(target,path),bytes);}
}
writeFileSync(resolve(root,"fixtures.json"),JSON.stringify({original:"cases/53-generator-flow",sourceSha256:hash(source),typesSha256:hash(types),fixtures:each.map(({name,expected,counterexample})=>({name,expected,counterexample:counterexample??false}))},null,2)+"\n");
console.log(JSON.stringify({fixtures:each.length}));

import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { inspectAdtProject, verifyBuiltImports } from "./pure-adt-checker.mjs";

// This small trusted proof checker is not a verified TypeScript compiler.
// It checks the two induction obligations of an independently fixed relation.
const freeze = value => { if(value!==null&&typeof value==="object"){Object.values(value).forEach(freeze);Object.freeze(value);}return value; };
export const FIFO_SPEC = freeze({
    domain: "Finite acyclic free lists over an arbitrary opaque element domain, in ideal finite constructor semantics; correspondence to emitted JavaScript is conditional on successful execution within host resources",
    constructors: { nil: ["nil"], cons: ["cons", "head", "tail"] },
    equations: [
        "snoc(Nil, X) = Cons(X, Nil)",
        "snoc(Cons(H, T), X) = Cons(H, snoc(T, X))",
    ],
    induction: "The hypothesis may replace only a call to the identical source function on the exact strict tail T and unchanged item X.",
    activeInsertion: "enqueue(Active(P, Q, L), R) = Active(P, snoc(Q, R), L)",
    exclusions: "No theorem about drain, request completion, whole-generator ordering, arbitrary TypeScript equivalence, or reference identity.",
});

const binary = process.env.PATH.split(":").map(path => join(path,"linter-ts")).find(existsSync);
assert.ok(binary?.startsWith("/nix/store/"),"Enter the experiments Nix shell");
const compilerPath = resolve(dirname(binary),"../lib/node_modules/linter-ts/node_modules/typescript/lib/typescript.js");
const ts = createRequire(import.meta.url)(compilerPath);
const digest = value => createHash("sha256").update(value).digest("hex");
const walk = directory => readdirSync(directory,{withFileTypes:true}).flatMap(item=>item.isDirectory()?walk(join(directory,item.name)):[join(directory,item.name)]);
const literal = value => ({kind:"literal",value});
const tuple = items => ({kind:"tuple",items});
const atom = (name,sort) => ({kind:"atom",name,sort});
const equal = (a,b) => JSON.stringify(a)===JSON.stringify(b);
const nil = () => tuple([literal("nil")]);
const cons = (head,tail) => tuple([literal("cons"),head,tail]);
const isNil = value => value.kind==="tuple"&&value.items.length===1&&equal(value.items[0],literal("nil"));
const isCons = value => value.kind==="tuple"&&value.items.length===3&&equal(value.items[0],literal("cons"));
const snoc = (list,item) => isNil(list)?cons(item,nil()):isCons(list)?cons(list.items[1],snoc(list.items[2],item)):{kind:"snoc",list,item};
const unknown = (code,node,message) => { const error=new Error(message);Object.assign(error,{code,node});throw error; };

export function inspectFifoProject(request) {
    const root=resolve(request.directory);
    const sourceFile=resolve(root,request.file);
    const admitted=inspectAdtProject(root);
    const sourceHashes=admitted.result.sourceHashes;
    const proofHash=digest(readFileSync(fileURLToPath(import.meta.url)));
    const header={schemaVersion:1,root,entry:{file:request.file,name:request.name},specification:FIFO_SPEC,
        specificationSha256:digest(JSON.stringify(FIFO_SPEC)),proofCheckerSha256:proofHash,
        purityCheckerSha256:digest(readFileSync(new URL("./pure-adt-checker.mjs",import.meta.url))),
        compilerPath,compilerVersion:ts.version,sourceHashes,admission:admitted.result};
    if(!admitted.result.accepted) return freeze({...header,verdict:"unknown",reason:"SOURCE_NOT_ADMITTED",lemmas:[],activeObligation:null});
    let builtImports;
    try { builtImports=verifyBuiltImports(root,admitted.result); }
    catch(error){ return freeze({...header,verdict:"unknown",reason:"BUILD_CORRESPONDENCE",detail:error.message,lemmas:[],activeObligation:null}); }
    const files=walk(join(root,"src")).filter(path=>path.endsWith(".ts"));
    const owned=new Set(files);
    const program=ts.createProgram(files,{target:ts.ScriptTarget.ESNext,module:ts.ModuleKind.NodeNext,moduleResolution:ts.ModuleResolutionKind.NodeNext,strict:true,noUncheckedIndexedAccess:true,allowImportingTsExtensions:true,noEmit:true});
    const checker=program.getTypeChecker();
    const symbolAt=node=>{const symbol=checker.getSymbolAtLocation(node);return symbol?.flags&ts.SymbolFlags.Alias?checker.getAliasedSymbol(symbol):symbol;};
    const location=node=>{const source=node.getSourceFile();const at=source.getLineAndCharacterOfPosition(node.getStart());return {file:relative(root,source.fileName),line:at.line+1,column:at.character+1};};
    const functions=new Map();
    for(const source of program.getSourceFiles().filter(item=>owned.has(item.fileName))) for(const statement of source.statements){
        if(!ts.isVariableStatement(statement))continue;
        for(const definition of statement.declarationList.declarations){
            if(!ts.isIdentifier(definition.name)||!definition.initializer||!ts.isArrowFunction(definition.initializer))continue;
            const id=location(definition);
            const metadata=admitted.result.functions.find(item=>item.file===id.file&&item.line===id.line&&item.column===id.column);
            if(!metadata)unknown("BINDING_CORRESPONDENCE",definition,"Function missing from the admitted source graph");
            const schema=admitted.schema(id.file,definition.name.text);
            functions.set(symbolAt(definition.name),{definition,arrow:definition.initializer,metadata,schema,id:{...id,name:definition.name.text}});
        }
    }
    const variants=(nodes,id)=>nodes[id].kind==="union"?nodes[id].choices.flatMap(child=>variants(nodes,child)):[id];
    // The compiler can allocate two alias schema nodes with the identical
    // constructor-node set. This is transparent alias identity, not widening
    // or matching type variables by their printed names.
    const sameSchema=(nodes,left,right)=>left===right||(
        nodes[left].kind==="union"&&nodes[right].kind==="union"&&
        equal([...nodes[left].choices].sort((a,b)=>a-b),[...nodes[right].choices].sort((a,b)=>a-b))
    );
    const exactList=(schema,listId,itemId)=>{
        const nodes=schema.nodes, choices=variants(nodes,listId);
        if(choices.length!==2)return null;
        const tupleChoices=choices.map(id=>({id,node:nodes[id]}));
        if(tupleChoices.some(item=>item.node.kind!=="tuple"))return null;
        const tag=id=>nodes[id].kind==="literal"?nodes[id].value:undefined;
        const empty=tupleChoices.find(item=>item.node.items.length===1&&tag(item.node.items[0])==="nil");
        const nonempty=tupleChoices.find(item=>item.node.items.length===3&&tag(item.node.items[0])==="cons");
        if(!empty||!nonempty||!sameSchema(nodes,nonempty.node.items[1],itemId)||!sameSchema(nodes,nonempty.node.items[2],listId))return null;
        return {list:listId,item:itemId,nil:empty.id,cons:nonempty.id,tailSchema:nonempty.node.items[2],tailIdentity:"Identical schema ID or identical union constructor-node set; type variable IDs are never equated by name or replaced by bounds",schemaSha256:digest(JSON.stringify(schema))};
    };
    const listSignature=info=>{
        const s=info.schema;
        if(s.parameters.length!==2||!sameSchema(s.nodes,s.result,s.parameters[0]))return null;
        return exactList(s,s.parameters[0],s.parameters[1]);
    };
    const lemmas=new Map(), proving=new Set();
    let reductionSteps=0;
    const limit=100000;
    const tick=node=>{if(++reductionSteps>limit)unknown("PROOF_RESOURCE_LIMIT",node,"Symbolic reduction budget exceeded");};
    const issue=error=>({code:error.code??"PROOF_CHECKER_ERROR",detail:error.message,...(error.node?location(error.node):{})});
    const project=(value,index,node)=>{
        if(value.kind==="tuple"){
            if(!Number.isInteger(index)||index<0||index>=value.items.length)unknown("PROJECTION",node,"Projection outside a known constructor");
            return value.items[index];
        }
        return {kind:"projection",value,index};
    };
    function execute(info,args,context){
        tick(info.definition);
        if(context.stack.includes(info))unknown("UNSUPPORTED_CYCLE",info.definition,"A call cycle lacks an applicable induction hypothesis");
        const env=new Map([[symbolAt(info.arrow.parameters[0].name),tuple(args)]]);
        const inner={...context,stack:[...context.stack,info]};
        function expression(node){
            tick(node);
            if(ts.isParenthesizedExpression(node))return expression(node.expression);
            if(ts.isStringLiteral(node)||ts.isNoSubstitutionTemplateLiteral(node))return literal(node.text);
            if(ts.isNumericLiteral(node))return literal(Number(node.text));
            if(node.kind===ts.SyntaxKind.TrueKeyword)return literal(true);
            if(node.kind===ts.SyntaxKind.FalseKeyword)return literal(false);
            if(node.kind===ts.SyntaxKind.NullKeyword)return literal(null);
            if(ts.isIdentifier(node)){
                const symbol=symbolAt(node);
                if(env.has(symbol))return env.get(symbol);
                unknown("UNSUPPORTED_CAPTURE",node,"The proof fragment only reduces bound parameters and evaluated const locals");
            }
            if(ts.isArrayLiteralExpression(node)){
                if(node.elements.some(ts.isSpreadElement))unknown("SPREAD",node,"Spread is outside this relation fragment");
                return tuple(node.elements.map(expression));
            }
            if(ts.isElementAccessExpression(node)){
                const index=expression(node.argumentExpression);
                if(index.kind!=="literal"||!Number.isSafeInteger(index.value))unknown("DYNAMIC_PROJECTION",node,"Only literal tuple projections are reduced");
                return project(expression(node.expression),index.value,node);
            }
            if(ts.isBinaryExpression(node)){
                const left=expression(node.left),right=expression(node.right);
                if(![ts.SyntaxKind.EqualsEqualsEqualsToken,ts.SyntaxKind.ExclamationEqualsEqualsToken].includes(node.operatorToken.kind)||left.kind!=="literal"||right.kind!=="literal")unknown("UNSUPPORTED_CONDITION",node,"Only comparisons of known scalar constructors are reduced");
                const same=left.value===right.value;
                return literal(node.operatorToken.kind===ts.SyntaxKind.EqualsEqualsEqualsToken?same:!same);
            }
            if(ts.isConditionalExpression(node)){
                const condition=expression(node.condition);
                if(condition.kind!=="literal"||typeof condition.value!=="boolean")unknown("UNSUPPORTED_CONDITION",node.condition,"Constructor case did not determine the branch");
                inner.trace.push({kind:"branch",...location(node.condition),selected:condition.value});
                return expression(condition.value?node.whenTrue:node.whenFalse);
            }
            if(ts.isCallExpression(node)){
                if(!ts.isIdentifier(node.expression))unknown("CALL_TARGET",node,"Only bound named owned function calls are reduced");
                const callee=functions.get(symbolAt(node.expression));
                if(!callee)unknown("CALL_TARGET",node,"Call does not resolve to an admitted owned arrow");
                const values=node.arguments.map(expression);
                inner.trace.push({kind:"call",...location(node),target:callee.id});
                if(inner.induction?.function===callee){
                    if(values.length!==2||!equal(values[0],inner.induction.tail)||!equal(values[1],inner.induction.item))unknown("IH_ARGUMENT_MISMATCH",node,"Induction requires exact strict tail and unchanged item");
                    inner.trace.push({kind:"induction-hypothesis",...location(node),tail:values[0],item:values[1],sourceBinding:callee.id});
                    return snoc(values[0],values[1]);
                }
                if(listSignature(callee)){
                    const lemma=proveList(callee);
                    if(lemma.verdict==="proved"){
                        inner.dependencies.add(callee);
                        inner.trace.push({kind:"proved-lemma",target:callee.id,lemmaSha256:lemma.certificateSha256});
                        return snoc(values[0],values[1]);
                    }
                }
                return execute(callee,values,inner);
            }
            unknown("UNSUPPORTED_EXPRESSION",node,ts.SyntaxKind[node.kind]);
        }
        function statements(items){
            for(const statement of items){
                if(ts.isVariableStatement(statement)){
                    if((statement.declarationList.flags&ts.NodeFlags.BlockScoped)!==ts.NodeFlags.Const)unknown("LOCAL_MUTATION",statement,"Only const locals are reduced");
                    for(const definition of statement.declarationList.declarations){
                        if(!ts.isIdentifier(definition.name)||!definition.initializer)unknown("LOCAL_BINDING",definition,"Named initialized locals only");
                        env.set(symbolAt(definition.name),expression(definition.initializer));
                    }
                }else if(ts.isReturnStatement(statement)&&statement.expression)return {returned:true,value:expression(statement.expression)};
                else unknown("UNSUPPORTED_STATEMENT",statement,ts.SyntaxKind[statement.kind]);
            }
            unknown("MISSING_RETURN",info.arrow,"The relation fragment requires a final return");
        }
        return ts.isBlock(info.arrow.body)?statements(info.arrow.body.statements).value:expression(info.arrow.body);
    }
    function proveList(info){
        if(lemmas.has(info))return lemmas.get(info);
        if(proving.has(info))return {verdict:"unknown",reason:"CIRCULAR_LEMMA"};
        const shape=listSignature(info);
        if(!shape)return {verdict:"unknown",reason:"LIST_SCHEMA"};
        proving.add(info);
        const H=atom("H","element"),T=atom("T","list"),X=atom("X","element");
        const proof={function:info.id,schema:shape,sourceSchema:info.schema,
            theorem:"In ideal finite constructor semantics, forall finite lists L and elements X: this source function(L,X) = snoc(L,X); emitted execution correspondence is conditional on successful evaluation within host resources",
            obligations:[],dependencies:[]};
        const dependencies=new Set();
        for(const [constructor,input,expected]of [["Nil",nil(),cons(X,nil())],["Cons",cons(H,T),cons(H,snoc(T,X))]]){
            const trace=[];
            const obligation={constructor,input:[input,X],expected,trace};
            try{
                const actual=execute(info,[input,X],{stack:[],trace,dependencies,induction:constructor==="Cons"?{function:info,tail:T,item:X}:null});
                obligation.actual=actual;obligation.established=equal(actual,expected);
                if(!obligation.established)obligation.reason="NORMAL_FORM_MISMATCH";
            }catch(error){obligation.established=false;obligation.issue=issue(error);}
            proof.obligations.push(obligation);
        }
        proof.dependencies=[...dependencies].map(item=>item.id);
        proof.verdict=proof.obligations.every(item=>item.established)?"proved":"unknown";
        proof.induction={measure:"Finite list length",baseCase:"Nil",stepCase:"Cons(H,T)",strictDescent:"T is the immediate constructor tail, so length(T) < length(Cons(H,T))",item:"X unchanged",sourceTermination:info.metadata.recursiveEdges};
        proof.certificateSha256=digest(JSON.stringify(proof));
        proving.delete(info);lemmas.set(info,proof);return proof;
    }
    for(const info of functions.values())if(listSignature(info))proveList(info);
    const module=program.getSourceFile(sourceFile);
    const moduleSymbol=module&&checker.getSymbolAtLocation(module);
    const exported=moduleSymbol&&checker.getExportsOfModule(moduleSymbol).find(item=>item.name===request.name);
    const actualSymbol=exported?.flags&ts.SymbolFlags.Alias?checker.getAliasedSymbol(exported):exported;
    const entry=functions.get(actualSymbol);
    const activeObligation={theorem:FIFO_SPEC.activeInsertion,trace:[]};
    try{
        if(!entry)unknown("ENTRY_BINDING",module,"Export does not resolve to an admitted owned arrow");
        const s=entry.schema,nodes=s.nodes;
        if(s.parameters.length!==2)unknown("ENTRY_SCHEMA",entry.definition,"Active insertion expects state and request");
        const active=variants(nodes,s.parameters[0]).map(id=>({id,node:nodes[id]})).filter(item=>item.node.kind==="tuple"&&item.node.items.length===4&&nodes[item.node.items[0]].kind==="literal"&&nodes[item.node.items[0]].value==="active");
        if(active.length!==1)unknown("ENTRY_SCHEMA",entry.definition,"Expected exactly one four-field active constructor");
        const list=exactList(s,active[0].node.items[2],s.parameters[1]);
        if(!list)unknown("ENTRY_SCHEMA",entry.definition,"Active queue must be the exact recursive list of the request schema");
        activeObligation.sourceSchema=s;activeObligation.queueSchema=list;
        const P=atom("P","phase"),Q=atom("Q","list"),L=atom("L","trace"),R=atom("R","request");
        const inputs=[tuple([literal("active"),P,Q,L]),R];
        const expected=tuple([literal("active"),P,snoc(Q,R),L]);
        const dependencies=new Set();
        const actual=execute(entry,inputs,{stack:[],trace:activeObligation.trace,dependencies,induction:null});
        Object.assign(activeObligation,{input:inputs,expected,actual,established:equal(actual,expected),dependencies:[...dependencies].map(info=>info.id)});
        if(!activeObligation.established)activeObligation.reason="NORMAL_FORM_MISMATCH";
    }catch(error){activeObligation.established=false;activeObligation.issue=issue(error);}
    const current=walk(join(root,"src")).sort().map(path=>({file:relative(root,path),sha256:digest(readFileSync(path))}));
    const unchanged=equal(current,sourceHashes)&&equal(builtImports,verifyBuiltImports(root,admitted.result));
    return freeze({...header,builtImports,sourceAndBuildUnchanged:unchanged,verdict:activeObligation.established&&unchanged?"proved":"unknown",
        reason:unchanged?activeObligation.established?null:"RELATION_NOT_ESTABLISHED":"SOURCE_CHANGED",
        lemmas:[...lemmas.values()],activeObligation,reductionSteps,resourceLimit:limit,
        trust:["Official check supplies TypeScript typing; it must be recorded separately for these exact bytes.","The frozen all-body checker supplies the admitted pure-data/source/termination precondition.","This JavaScript proof kernel, TypeScript binder/schema extraction, hashing, compiler and runtime are trusted components, not mechanically verified here.","Only source-bound free-constructor normal forms and strict-tail induction are used. Unsupported reductions yield unknown, never a semantic disproof.","Structural induction describes ideal finite constructor semantics, not successful execution for arbitrarily large native lists. Node stack/memory limits and decoder/interpreter RESOURCE_LIMIT remain.","Observed source/emitted witnesses compare JSON data and are finite correspondence evidence, separate from the inductive relation certificate; no object-identity equivalence is claimed."]});
}

export function replayFifoProof(directory, text) {
    assert.equal(typeof text,"string","Proof replay accepts primitive JSON text only");
    assert.ok(text.length<=32*1024*1024,"Proof replay text limit");
    const recorded=JSON.parse(text);
    assert.equal(recorded.root,resolve(directory),"Replay source directory differs");
    assert.equal(recorded.proofCheckerSha256,digest(readFileSync(fileURLToPath(import.meta.url))),"Proof checker differs");
    assert.equal(recorded.specificationSha256,digest(JSON.stringify(FIFO_SPEC)),"Independent relation differs");
    const actual=inspectFifoProject({directory,file:recorded.entry.file,name:recorded.entry.name});
    assert.deepEqual(actual,recorded,"Replayed source obligations differ from recorded certificate");
    return freeze({replayed:true,verdict:actual.verdict,sourceHashes:actual.sourceHashes,
        certificateSha256:digest(JSON.stringify(actual)),proofCheckerSha256:actual.proofCheckerSha256});
}

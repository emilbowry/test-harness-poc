module Suite
open Conformance
module L = FStar.List.Tot

type membership = { project:string; stage:nat }
type step = | History | Settings | Options : bool -> step | Projects : bool -> step
          | Completed : bool -> step | Costs : bool -> step | Online : bool -> step | Select : nat -> step
type prefs = { tab:string; chosen:nat; options:bool; projects:bool; completed:bool; costs:bool; online:bool }
let initial (n:nat) = {tab="Work";chosen=n;options=false;projects=false;completed=false;costs=false;online=true}
let update (p:prefs) = function
  | History -> {p with tab="Work History"}
  | Settings -> {p with tab="Settings"}
  | Options true -> {p with options=true}
  | Options false -> {p with options=false;projects=false;completed=false;costs=false}
  | Projects b -> {p with projects=b} | Completed b -> {p with completed=b}
  | Costs b -> {p with costs=b} | Online b -> {p with online=b}
  | Select n -> {p with chosen=n}
let rec available (bound:nat) (p:prefs) (steps:list step) : Tot bool (decreases steps) =
  match steps with
  | [] -> true
  | e::es -> (match e with
     | History | Settings -> true
     | Select n -> p.tab = "Settings" && n < bound
     | Options _ -> p.tab = "Settings"
     | _ -> p.tab = "Settings" && p.options) && available bound (update p e) es
let encode_step (e:step) =
  let (command,enabled,index) = match e with
    | History -> "history",false,0 | Settings -> "settings",false,0
    | Options b -> "options",b,0 | Projects b -> "projects",b,0
    | Completed b -> "completed",b,0 | Costs b -> "costs",b,0
    | Online b -> "online",b,0 | Select n -> "select",false,n in
  JObj [("command",JStr command);("enabled",JBool enabled);("index",JInt index)]
type choices = { members:ms:list membership{L.length ms > 0};
                 choose:i:nat{i < L.length members};
                 steps:list step }
type view = { selected:bool; prepared:bool; projects:list string; labels:list string;
              after_tabs:list (list int); chooser:list string; tabs:list string; first:string; last:string;
              roles:list string; marked:list int; user:string; visible_options:list bool }
let fallback (m:membership) = "Worker · Stage " ^ string_of_int (m.stage+1)
let label (m:membership) = m.project ^ " · " ^ fallback m
let several (x:choices) = L.length x.members > 1
let final (x:choices) = L.fold_left update (initial x.choose) x.steps
let exposed (p:prefs) = if p.options then [p.projects;p.completed;p.costs;p.online] else []
let switch (x:choices) = (final x).chosen <> x.choose
let rec retained (p:prefs) (es:list step) : Tot (list (list int)) (decreases es) =
  match es with
  | [] -> []
  | e::rest ->
    let later = retained (update p e) rest in
    match e with History | Settings -> [p.chosen]::later | _ -> later
let valid (x:choices) (o:view) =
  o.selected = not (several x) && o.prepared = not (several x) &&
  o.projects = L.map (fun m -> m.project) x.members && o.labels = L.map fallback x.members &&
  o.after_tabs = retained (initial x.choose) x.steps &&
  o.chooser = (if several x then L.map label x.members else []) &&
  o.tabs = ["Work";"Work History";"Settings"] && o.first = "Work" && o.last = (final x).tab &&
  o.roles = L.map fallback x.members && o.marked = [(final x).chosen] &&
  o.user = "ada@example.invalid" && o.visible_options = exposed (final x)
let answer (x:choices) : o:view{valid x o} =
  let rows = if L.length x.members = 1 then [] else L.map label x.members in
  {selected=L.length x.members = 1;prepared=L.length x.members = 1;
   projects=L.map (fun m -> m.project) x.members;labels=L.map fallback x.members;
   after_tabs=retained (initial x.choose) x.steps;chooser=rows;tabs=["Work";"Work History";"Settings"];first="Work";last=(final x).tab;
   roles=L.map fallback x.members;marked=[(final x).chosen];
   user="ada@example.invalid";visible_options=exposed (final x)}
let one (i:choices) (a b:view) : Lemma (requires (valid i a /\ valid i b)) (ensures (a == b)) = ()

let red : membership = {project="Red";stage=1}
let blue : membership = {project="Blue";stage=0}
let green : membership = {project="Green";stage=0}
let many = [red;blue;green]

let visit = [History;Settings]
let changed = visit @ [Options true;Projects true;Completed true;Costs true;Online false]
let memberships : list (string * choices) = [
  ("automatic",{members=[blue];choose=0;steps=visit});
  ("choose-red",{members=many;choose=0;steps=visit});
  ("choose-green",{members=many;choose=2;steps=visit});
  ("blue-to-green",{members=many;choose=1;steps=changed @ [Select 2]});
  ("green-to-red",{members=many;choose=2;steps=changed @ [Select 0]});
  ("reordered",{members=[green;red;blue];choose=0;steps=changed @ [Select 2]});
  ("revisit",{members=many;choose=1;steps=[Settings;Options true;Costs true;Select 2;Select 1]});
  ("reset",{members=many;choose=1;steps=changed @ [Options false;Options true;Select 0]})]
let strings = array_of text.shape
let membership_spec : specification choices view = {
  title="membership";extent="Worker chooser and Settings presentation with absent role labels and duplicate fallback labels";
  input={shape=record_of [("members",array_of (record_of [("project",text.shape);("stage",integer.shape)] []));
                          ("choose",integer.shape);("steps",array_of (record_of [("command",text.shape);("enabled",boolean.shape);("index",integer.shape)] []))] [];
         encode=(fun x -> JObj [("members",arr (fun m -> JObj [("project",JStr m.project);("stage",JInt m.stage)]) x.members);
                         ("choose",JInt x.choose);("steps",arr encode_step x.steps)])};
  output={shape=record_of [("selected",boolean.shape);("prepared",boolean.shape);("projects",strings);
                           ("labels",strings);("afterTabs",array_of (array_of integer.shape));("chooser",strings);("tabs",strings);("firstTab",text.shape);("lastTab",text.shape);
                           ("roles",strings);("marked",array_of integer.shape);("user",text.shape);("visibleOptions",array_of boolean.shape)] [];
          encode=(fun o -> JObj [("selected",JBool o.selected);("prepared",JBool o.prepared);
                                 ("projects",arr JStr o.projects);("labels",arr JStr o.labels);
                                 ("afterTabs",arr (arr JInt) o.after_tabs);("chooser",arr JStr o.chooser);("tabs",arr JStr o.tabs);("firstTab",JStr o.first);
                                 ("lastTab",JStr o.last);("roles",arr JStr o.roles);("marked",arr JInt o.marked);
                                 ("user",JStr o.user);("visibleOptions",arr JBool o.visible_options)])};
  valid=valid;answer=answer;unique=one;
  controls=[
    ("each step is available",L.for_all (fun (_,x) -> available (L.length x.members) (initial x.choose) x.steps) memberships);
    ("one-based fallback",label red = "Red · Worker · Stage 2");
    ("same visible role",fallback blue = fallback green && label blue <> label green);
    ("no automatic choice",(answer {members=many;choose=1;steps=visit}).chooser <>
      [])];
  fixtures=memberships
}

let changed_tabs (x:choices) = L.mem History x.steps || L.mem Settings x.steps
let states (x:choices) (o:view) =
  o.last = (final x).tab && o.visible_options = exposed (final x)
let after_tabs (x:choices) (o:view) = o.after_tabs = retained (initial x.choose) x.steps
let worker_tabs (tabs:list string) = L.filter (fun t -> t <> "Active Workflows") tabs
let laws : list (clause choices view) = [
  {requirement=Ears.r_2_7_1;enabled=(fun x -> not (several x));
   holds=(fun _ o -> o.prepared && o.selected && o.chooser = []);
   violate=(fun _ o -> {o with prepared=false})};
  {requirement=Ears.r_2_7_2;enabled=several;holds=(fun _ o -> not o.selected);
   violate=(fun _ o -> {o with selected=true})};
  {requirement=Ears.r_2_7_3;enabled=(fun _ -> true);holds=(fun x o -> o.projects = L.map (fun m -> m.project) x.members);
   violate=(fun _ o -> {o with projects=[]})};
  {requirement=Ears.r_2_7_4;enabled=several;holds=(fun x o -> o.chooser = L.map label x.members);
   violate=(fun _ o -> {o with chooser=o.labels})};
  {requirement=Ears.r_2_7_7;enabled=(fun _ -> true);holds=(fun x o -> o.labels = L.map fallback x.members);
   violate=(fun _ o -> {o with labels=[]})};
  {requirement=Ears.r_2_7_10;enabled=several;holds=(fun _ o -> not o.prepared);
   violate=(fun _ o -> {o with prepared=true})};
  {requirement=Ears.r_2_8_5;enabled=(fun _ -> true);holds=(fun x o -> o.first = "Work" && (switch x || states x o));
   violate=(fun _ o -> {o with first="Settings"})};
  {requirement=Ears.r_2_8_6;enabled=(fun _ -> true);
   holds=(fun x o -> worker_tabs o.tabs = ["Work";"Work History";"Settings"] && (changed_tabs x || after_tabs x o));
   violate=(fun _ o -> {o with tabs=["Settings"]})};
  {requirement=Ears.r_10_1_3;enabled=(fun _ -> true);
   holds=(fun _ o -> worker_tabs o.tabs = o.tabs);
   violate=(fun _ o -> {o with tabs="Active Workflows"::o.tabs})};
  {requirement=Ears.r_2_8_7;enabled=changed_tabs;holds=after_tabs;violate=(fun _ o -> {o with after_tabs=[]})};
  {requirement=Ears.r_2_9_1;enabled=(fun _ -> true);holds=(fun _ o -> o.user = "ada@example.invalid");
   violate=(fun _ o -> {o with user=""})};
  {requirement=Ears.r_2_9_5;enabled=(fun _ -> true);holds=(fun x o -> o.marked = [(final x).chosen]);
   violate=(fun _ o -> {o with marked=[]})};
  {requirement=Ears.r_2_9_9;enabled=switch;holds=(fun x o -> o.last = (final x).tab);
   violate=(fun _ o -> {o with last="Work"})};
  {requirement=Ears.r_2_9_10;enabled=switch;holds=(fun x o -> o.visible_options = exposed (final x));
   violate=(fun _ o -> {o with visible_options=[]})};
  {requirement=Ears.r_2_9_13;enabled=(fun _ -> true);holds=(fun x o -> o.roles = L.map fallback x.members);
   violate=(fun _ o -> {o with roles=[]})}]
module T = FStar.Tactics
let complete (x:choices) (o:view) : Lemma (requires (clauses_hold laws x o)) (ensures (valid x o)) =
  expand_tests laws x o;
  assert (each_test laws x o ==> valid x o) by
    (T.norm [iota;zeta;delta_only [`%laws;`%each_test;`%enabled_test;`%valid;`%states;`%after_tabs]];T.smt ()); ()
let consistent (x:choices) : Lemma (ensures (clauses_hold laws x (answer x))) =
  expand_tests laws x (answer x);
  assert (each_test laws x (answer x)) by
    (T.norm [iota;zeta;delta_only [`%laws;`%each_test;`%enabled_test;`%valid;`%states;`%after_tabs]];T.smt ())
let operations = [Provider.operation;Login.operation;Entry.operation;distinguish membership_spec laws complete consistent;Renewal.operation;Authority.operation]

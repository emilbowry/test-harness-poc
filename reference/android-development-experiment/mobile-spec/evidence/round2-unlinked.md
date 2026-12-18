# Requirements without direct generated cases

This list is the exact complement of the [generated catalogue](../generated/README.md) on 16 December: **413 unlinked leaves** (**386 Tier A** host-testable paths and **27 Tier B** device, operating-system, window or assistive boundaries; see the per-chapter breakdown in the [suitability audit](requirement-suitability-audit.md#direct-coverage-on-16-december)). Each entry links to its normative text. **A** keeps a host-testable part open. Some of these paths also need integration or device evidence. **B** identifies a real operating system, input method, window, secure device storage or sharing boundary. These labels guide the next checks. Neither label counts as verification. A linked requirement can also have outstanding histories or platform assumptions.

For example, a controlled storage response can expose the outcome of a removal confirmation. It cannot show that an installation retained the photographs still shared by other work. Reopening a local store is a host obligation. Protection after copying data between devices needs separate device evidence.

## Chapter 2

| Requirement | Tier | Open behaviour |
| --- | --- | --- |
| [2.1.4](../requirements/requirement-2/REQUIREMENT.md#L9) | A | If the stored token issuer is absent or differs from the configured issuer, the app shall open a blank Email step. |
| [2.1.5](../requirements/requirement-2/REQUIREMENT.md#L10) | A | If the stored token audience is absent or differs from the configured client, the app shall open a blank Email step. |
| [2.1.6](../requirements/requirement-2/REQUIREMENT.md#L11) | A | If a matching session has expired, the app shall deny access to the previous workspace even after a further launch. |
| [2.1.7](../requirements/requirement-2/REQUIREMENT.md#L12) | A | When the expired session is cleared during launch, the app shall open Email without an expiry message. |
| [2.2.12](../requirements/requirement-2/REQUIREMENT.md#L27) | B | While the worker enters a password or a replacement password, the form shall mask its value. |
| [2.2.13](../requirements/requirement-2/REQUIREMENT.md#L28) | B | When the worker submits from the keyboard, the form shall apply the same conditions and action as the current step's submit button. |
| [2.3.1](../requirements/requirement-2/REQUIREMENT.md#L30) | A | If an earlier account could still be restored locally after starting a new sign-in, the app shall withhold the new credentials from the identity provider. |
| [2.3.7](../requirements/requirement-2/REQUIREMENT.md#L36) | A | When sign-in succeeds but account retrieval is interrupted, the app shall let the worker resume with the authenticated session while it remains valid. |
| [2.3.8](../requirements/requirement-2/REQUIREMENT.md#L37) | A | When sign-in succeeds, the app shall set the local deadline to 48 hours after session establishment. |
| [2.3.9](../requirements/requirement-2/REQUIREMENT.md#L38) | A | The app shall retain neither passwords nor temporary challenge credentials across launches. |
| [2.3.10](../requirements/requirement-2/REQUIREMENT.md#L39) | A | When a newer sign-in supersedes an attempt, the app shall prevent the older result from opening a workspace or replacing the current sign-in outcome. |
| [2.4.2](../requirements/requirement-2/REQUIREMENT.md#L42) | A | When a new session starts, the app shall fetch the authenticated account from the configured service. |
| [2.4.3](../requirements/requirement-2/REQUIREMENT.md#L43) | A | When restoring a valid session with a matching cached account, the app shall permit account acquisition without a connection. |
| [2.4.4](../requirements/requirement-2/REQUIREMENT.md#L44) | A | If the cached workspace is absent or undecodable, the app shall request the current account from the service. |
| [2.4.5](../requirements/requirement-2/REQUIREMENT.md#L45) | A | If the decoded account belongs to a different subject, the app shall enter recovery. |
| [2.4.6](../requirements/requirement-2/REQUIREMENT.md#L46) | A | When a returned account no longer matches the active session, the app shall leave the active account and its accessible work unchanged. |
| [2.4.7](../requirements/requirement-2/REQUIREMENT.md#L47) | A | When the worker relaunches offline with a valid session after successful account retrieval, the app shall offer that account's last authorised memberships. |
| [2.4.9](../requirements/requirement-2/REQUIREMENT.md#L49) | A | If the account is an administrator, the app shall discard the administrator session locally. |
| [2.5.1](../requirements/requirement-2/REQUIREMENT.md#L54) | A | The recovery screen shall offer Retry and Sign out independently of the current connection indicator. |
| [2.5.6](../requirements/requirement-2/REQUIREMENT.md#L59) | A | The recovery screen shall display Unable to open your workspace without exposing the underlying service error. |
| [2.6.6](../requirements/requirement-2/REQUIREMENT.md#L66) | A | If a root cannot be loaded, the app shall retain its membership in the list of choices. |
| [2.6.8](../requirements/requirement-2/REQUIREMENT.md#L68) | A | When a changed default has been accepted for a root, the next fresh selection for that root shall use the new publication. |
| [2.6.9](../requirements/requirement-2/REQUIREMENT.md#L69) | A | When a default changes, the app shall preserve the catalogue of an existing inspection with an established configuration. |
| [2.7.5](../requirements/requirement-2/REQUIREMENT.md#L75) | A | If a role has a unique usable name, the membership label shall display that name with an initial capital. |
| [2.7.6](../requirements/requirement-2/REQUIREMENT.md#L76) | A | If a role name matches another stage's name ignoring case, the membership label shall prefix it with the one-based stage number. |
| [2.7.8](../requirements/requirement-2/REQUIREMENT.md#L78) | A | When the worker chooses a row, the app shall open the project and role represented by that row even when another row has the same label. |
| [2.7.9](../requirements/requirement-2/REQUIREMENT.md#L79) | A | When more than one membership is restored, the app shall require a fresh selection. |
| [2.7.11](../requirements/requirement-2/REQUIREMENT.md#L81) | A | While the signed-in worker has no available membership, the app shall explain the absence of workspaces and offer Sign Out. |
| [2.8.1](../requirements/requirement-2/REQUIREMENT.md#L83) | A | The work context shall use the selected membership's project and role index. |
| [2.8.2](../requirements/requirement-2/REQUIREMENT.md#L84) | A | The work context shall limit local work to the signed-in subject in the selected project. |
| [2.8.3](../requirements/requirement-2/REQUIREMENT.md#L85) | A | When a membership first opens, the workspace shall offer locally available work in Work and Work History before online offers are confirmed. |
| [2.8.4](../requirements/requirement-2/REQUIREMENT.md#L86) | A | If one initial load fails, the app shall report that failure in the affected tab without blocking the other tab. |
| [2.8.8](../requirements/requirement-2/REQUIREMENT.md#L90) | A | When the worker leaves Work for another tab, the workspace shall retain the open inspection. |
| [2.8.9](../requirements/requirement-2/REQUIREMENT.md#L91) | A | When the worker explicitly selects Work before an earlier history selection finishes, the workspace shall prevent that selection from subsequently replacing Work. |
| [2.9.2](../requirements/requirement-2/REQUIREMENT.md#L94) | A | When Work supplies project labels, the Settings screen shall display the distinct labels in first-seen order regardless of project step visibility. |
| [2.9.3](../requirements/requirement-2/REQUIREMENT.md#L95) | A | If Work supplies no project labels, the Settings screen shall omit the Project row. |
| [2.9.4](../requirements/requirement-2/REQUIREMENT.md#L96) | A | When Settings opens, the workspace shall show membership labels reflecting the latest locally available configuration. |
| [2.9.6](../requirements/requirement-2/REQUIREMENT.md#L98) | A | When the worker reselects the current row, the workspace shall leave the work context unchanged. |
| [2.9.7](../requirements/requirement-2/REQUIREMENT.md#L99) | A | While a different membership is being prepared, the Settings screen shall retain the previous selection. |
| [2.9.8](../requirements/requirement-2/REQUIREMENT.md#L100) | A | When a different membership becomes active, the workspace shall replace the previous work context with a fresh one. |
| [2.9.11](../requirements/requirement-2/REQUIREMENT.md#L103) | A | When a different membership becomes active, the workspace shall dismiss any pending sign-out prompt. |
| [2.9.12](../requirements/requirement-2/REQUIREMENT.md#L104) | A | When the worker returns to an earlier membership, the app shall make that subject's saved work available in the original project. |
| [2.9.14](../requirements/requirement-2/REQUIREMENT.md#L106) | A | When a different membership starts opening, the workspace shall stop initiating deliveries for the previous membership. |
| [2.9.15](../requirements/requirement-2/REQUIREMENT.md#L107) | A | When several membership selections overlap, the workspace shall let only the most recent outstanding selection change the active project and role. |
| [2.10.2](../requirements/requirement-2/REQUIREMENT.md#L110) | A | While the workspace remains active and the app can run continuously, the app shall end access within 30 seconds of local session expiry. |
| [2.10.4](../requirements/requirement-2/REQUIREMENT.md#L112) | A | When the worker resumes a valid workspace, the workspace shall reflect intervening local work changes without requiring a tab change. |
| [2.10.6](../requirements/requirement-2/REQUIREMENT.md#L114) | A | When an active workspace session expires, the app shall initiate no further uploads under that session. |
| [2.10.7](../requirements/requirement-2/REQUIREMENT.md#L115) | A | The app shall preserve the original local deadline across relaunch and token renewal. |
| [2.10.8](../requirements/requirement-2/REQUIREMENT.md#L116) | A | If the active account has lost its session record, the workspace expiry check shall report expiry. |
| [2.11.5](../requirements/requirement-2/REQUIREMENT.md#L122) | A | If renewal completes after the original session has been replaced, the app shall leave the replacement session and its service access unchanged. |
| [2.12.1](../requirements/requirement-2/REQUIREMENT.md#L131) | A | When the workspace requests sign-out, the app shall initiate no further work deliveries for the departing session. |
| [2.12.2](../requirements/requirement-2/REQUIREMENT.md#L132) | A | When the app deactivates configuration for the departing session, the app shall attempt to remove any matching installation registration. |
| [2.12.3](../requirements/requirement-2/REQUIREMENT.md#L133) | A | While removing a local session, the app shall refuse to delete a different account's record. |
| [2.12.4](../requirements/requirement-2/REQUIREMENT.md#L134) | A | If the departing session remains locally restorable, the app shall withhold the global sign-out request. |
| [2.12.5](../requirements/requirement-2/REQUIREMENT.md#L135) | A | If global sign-out fails, the app shall leave the deleted local session absent. |
| [2.12.8](../requirements/requirement-2/REQUIREMENT.md#L138) | A | The app shall preserve the departing worker's local inspections and drafts through sign-out. |
| [2.12.9](../requirements/requirement-2/REQUIREMENT.md#L139) | A | When a previous session's outstanding request finishes after a new login, the app shall leave the new session's work and permissions unchanged even for the same subject. |

## Chapter 3

| Requirement | Tier | Open behaviour |
| --- | --- | --- |
| [3.1.3](../requirements/requirement-3/REQUIREMENT.md#L8) | A | If preparation fails, the wizard shall display the failure with Retry. |
| [3.1.4](../requirements/requirement-3/REQUIREMENT.md#L9) | A | When an unprepared wizard reappears or comes online, the wizard shall retry preparation. |
| [3.1.5](../requirements/requirement-3/REQUIREMENT.md#L10) | A | While initial configuration remains unavailable, the wizard shall keep the recovery choice available through unrelated work changes. |
| [3.1.7](../requirements/requirement-3/REQUIREMENT.md#L12) | A | When Work or Work History first appears, the workspace shall show work appropriate to the current membership and connectivity in both tabs. |
| [3.1.8](../requirements/requirement-3/REQUIREMENT.md#L13) | A | When connectivity or local work changes or a workspace option changes, the workspace shall update both eligible lists. |
| [3.1.9](../requirements/requirement-3/REQUIREMENT.md#L14) | A | While a final selection is opening, the wizard shall keep the selected target unchanged across connectivity and work updates. |
| [3.1.10](../requirements/requirement-3/REQUIREMENT.md#L15) | A | When a newer selection supersedes a pending one, the wizard shall prevent a late success or failure from changing the current choices or showing an obsolete error. |
| [3.1.11](../requirements/requirement-3/REQUIREMENT.md#L16) | A | If an ordinary recalculation fails, the wizard shall retain its previous presentation with an error and Retry. |
| [3.1.12](../requirements/requirement-3/REQUIREMENT.md#L17) | A | When the worker retries a failed refresh, the wizard shall restore the still-valid choices without starting checkout. |
| [3.3.4](../requirements/requirement-3/REQUIREMENT.md#L30) | A | The wizard shall exclude paths that revisit an ancestor. |
| [3.3.5](../requirements/requirement-3/REQUIREMENT.md#L31) | A | When an entity supplies its own choices of a kind, the wizard shall omit inherited choices of that kind even if the supplied list is empty. |
| [3.3.6](../requirements/requirement-3/REQUIREMENT.md#L32) | A | The wizard shall restrict children to those whose term, type and relationship all permit the selected view. |
| [3.3.9](../requirements/requirement-3/REQUIREMENT.md#L35) | A | When next choices have the same stage and identity, the wizard shall keep only the first occurrence. |
| [3.3.12](../requirements/requirement-3/REQUIREMENT.md#L38) | A | Where no parent order applies, the wizard shall preserve source order. |
| [3.4.9](../requirements/requirement-3/REQUIREMENT.md#L48) | A | When a search among available options yields no matches, the wizard shall keep the query available for revision or clearing. |
| [3.5.1](../requirements/requirement-3/REQUIREMENT.md#L50) | A | When the worker taps an option, the wizard shall clear the search. |
| [3.5.3](../requirements/requirement-3/REQUIREMENT.md#L52) | A | If a tapped option is no longer eligible, the wizard shall show the remaining valid path without opening an inspection. |
| [3.5.9](../requirements/requirement-3/REQUIREMENT.md#L58) | A | When the worker returns to the first completed stage of the full path, the wizard shall start a fresh selection. |
| [3.5.11](../requirements/requirement-3/REQUIREMENT.md#L60) | A | When the worker goes back to a completed step, the wizard shall clear the search. |
| [3.6.9](../requirements/requirement-3/REQUIREMENT.md#L76) | A | The Work History tab shall order groups as Available Offline, Available Online, Completed and Closed. |
| [3.6.12](../requirements/requirement-3/REQUIREMENT.md#L79) | A | When Work History opens, the workspace shall show changes to local availability made since the previous visit. |
| [3.6.13](../requirements/requirement-3/REQUIREMENT.md#L80) | A | If an online contribution lookup fails, the workspace shall keep eligible local history accessible. |
| [3.7.6](../requirements/requirement-3/REQUIREMENT.md#L88) | A | If a different phase cannot be resolved, the stage label shall show Unknown phase. |
| [3.7.7](../requirements/requirement-3/REQUIREMENT.md#L89) | A | The row shall show a Local badge exactly for locally held Completed or Closed entries. |
| [3.7.8](../requirements/requirement-3/REQUIREMENT.md#L90) | A | If the inspection view lacks a witnessed root timestamp, the row shall identify the opening as still initialising. |
| [3.8.14](../requirements/requirement-3/REQUIREMENT.md#L105) | A | When availability is restricted or a stage is selected, the history view shall indicate an active filter independently of the text search. |
| [3.9.8](../requirements/requirement-3/REQUIREMENT.md#L114) | A | While an opening request is pending for a visible final option, the wizard shall identify which option is opening. |
| [3.10.2](../requirements/requirement-3/REQUIREMENT.md#L117) | A | When the worker selects the active workflow and evidence view again, the workspace shall show Work with the existing inspection and return route intact. |
| [3.10.4](../requirements/requirement-3/REQUIREMENT.md#L119) | A | When the worker opens a Closed entry, the workspace shall present the retained closed evidence read-only. |
| [3.10.5](../requirements/requirement-3/REQUIREMENT.md#L120) | A | When a later choice or connection change supersedes a history opening, the workspace shall prevent late success or failure from replacing the current destination or error. |
| [3.10.7](../requirements/requirement-3/REQUIREMENT.md#L122) | A | When the worker selects a history entry for opening, the history view shall identify the selected entry before the opening result arrives. |
| [3.11.2](../requirements/requirement-3/REQUIREMENT.md#L125) | A | While loading or awaiting Retry, the screen shall prevent inspection edits. |
| [3.11.7](../requirements/requirement-3/REQUIREMENT.md#L130) | A | When the worker leaves or replaces a loading screen, the workspace shall prevent a late result from reopening the inspection or displaying an obsolete failure. |
| [3.12.1](../requirements/requirement-3/REQUIREMENT.md#L132) | A | The workspace shall require one permitted value per view dimension matching at least one complete domain where domains are supplied. |
| [3.12.2](../requirements/requirement-3/REQUIREMENT.md#L133) | A | The workspace shall require an admissible root and child sequence through the configured dispatch entity. |
| [3.12.6](../requirements/requirement-3/REQUIREMENT.md#L137) | A | When a new inspection starts for a previously closed path, the workspace shall keep earlier closed evidence separate from current work. |
| [3.13.1](../requirements/requirement-3/REQUIREMENT.md#L139) | A | The workspace shall exclude closed history, unconfigured roles, other phases and the worker's current signed-off occurrence from membership requests. |
| [3.13.2](../requirements/requirement-3/REQUIREMENT.md#L140) | A | When an eligible nonmember opens existing work, the workspace shall keep the join request eligible for delivery even if the local copy or connection is unavailable. |
| [3.13.3](../requirements/requirement-3/REQUIREMENT.md#L141) | A | When a matching local record exists, the workspace shall use it without waiting for a membership acknowledgement. |
| [3.13.4](../requirements/requirement-3/REQUIREMENT.md#L142) | A | If the attempt starts offline without a matching local record, the workspace shall report that the copy is unavailable. |
| [3.13.5](../requirements/requirement-3/REQUIREMENT.md#L143) | A | While an online opening awaits a missing inspection, the workspace shall open the matching copy on arrival if the worker is still waiting. |
| [3.13.6](../requirements/requirement-3/REQUIREMENT.md#L144) | A | When the worker leaves the wait, the workspace shall keep the current route unchanged if the missing copy arrives later. |
| [3.14.1](../requirements/requirement-3/REQUIREMENT.md#L146) | A | When the worker leaves a loading or ready inspection, the workspace shall preserve committed work without reopening it on late completion. |
| [3.14.2](../requirements/requirement-3/REQUIREMENT.md#L147) | A | When returning from a wizard opening, the wizard shall rebuild the original valid path excluding its final choice even after a vehicle change. |
| [3.14.3](../requirements/requirement-3/REQUIREMENT.md#L148) | A | When the wizard returns from an inspection, the wizard shall clear the search. |
| [3.14.4](../requirements/requirement-3/REQUIREMENT.md#L149) | A | When returning from a history opening, the workspace shall select Work History. |
| [3.14.5](../requirements/requirement-3/REQUIREMENT.md#L150) | A | If the return calculation fails, the wizard shall show a blank presentation with the failure and Retry. |
| [3.14.6](../requirements/requirement-3/REQUIREMENT.md#L151) | A | If the return calculation fails after opening from history, the Work History tab shall display the action failure. |
| [3.15.6](../requirements/requirement-3/REQUIREMENT.md#L158) | A | When Clear Saved completes on current work, the app shall delete only saved drafts for that workflow. |
| [3.15.7](../requirements/requirement-3/REQUIREMENT.md#L159) | A | When Remove Local Copy completes, the app shall remove the local closed view without deleting service records. |
| [3.15.8](../requirements/requirement-3/REQUIREMENT.md#L160) | A | When a current view shares the removed closed view's identifier, the app shall preserve the current inspection including its saved drafts. |
| [3.15.9](../requirements/requirement-3/REQUIREMENT.md#L161) | A | The app shall retain any photograph still referenced by other local work. |
| [3.15.12](../requirements/requirement-3/REQUIREMENT.md#L164) | A | When the worker confirms removal after the same path has reopened, the app shall preserve the new inspection and its evidence. |

## Chapter 4

| Requirement | Tier | Open behaviour |
| --- | --- | --- |
| [4.1.1](../requirements/requirement-4/REQUIREMENT.md#L6) | A | When the Wizard supplies a target to an empty Work tab, the app shall open that target. |
| [4.1.2](../requirements/requirement-4/REQUIREMENT.md#L7) | A | When the worker selects the active workflow in History with the same current or closed designation, the app shall resume the existing surface with its original return route. |
| [4.1.4](../requirements/requirement-4/REQUIREMENT.md#L9) | A | While opening work, the surface shall allow the worker to leave. |
| [4.1.5](../requirements/requirement-4/REQUIREMENT.md#L10) | A | If a new Wizard inspection is requested offline, the surface shall explain that initialisation requires a connection. |
| [4.1.6](../requirements/requirement-4/REQUIREMENT.md#L11) | A | Where matching existing work is stored locally, the surface shall allow opening it offline. |
| [4.1.7](../requirements/requirement-4/REQUIREMENT.md#L12) | A | If existing work is absent locally on an offline attempt, the surface shall report that it cannot open the inspection. |
| [4.1.8](../requirements/requirement-4/REQUIREMENT.md#L13) | A | While the worker waits for an existing inspection after opening online, the app shall accept the matching local copy on arrival without a join timeout. |
| [4.1.9](../requirements/requirement-4/REQUIREMENT.md#L14) | A | If opening fails, the surface shall offer Retry for the same target using connectivity at the next attempt. |
| [4.1.10](../requirements/requirement-4/REQUIREMENT.md#L15) | A | When the worker retries the same target, the surface shall display only the result of the current attempt. |
| [4.1.13](../requirements/requirement-4/REQUIREMENT.md#L18) | A | When the worker changes tabs, the app shall retain the open surface. |
| [4.1.14](../requirements/requirement-4/REQUIREMENT.md#L19) | A | When the worker leaves via Wizard or dismisses the destination, the app shall rebuild the original Wizard route without its last choice irrespective of subsequent vehicle changes. |
| [4.1.15](../requirements/requirement-4/REQUIREMENT.md#L20) | A | When the worker returns from an inspection, the app shall stop offering actions on that inspection until it is opened again. |
| [4.1.16](../requirements/requirement-4/REQUIREMENT.md#L21) | A | Where the inspection originated in History, the app shall return the worker to History. |
| [4.1.17](../requirements/requirement-4/REQUIREMENT.md#L22) | A | If the current return fails, the app shall expose the failure in the Wizard. |
| [4.1.18](../requirements/requirement-4/REQUIREMENT.md#L23) | A | If a return to History fails, the app shall also show an action issue in History. |
| [4.1.19](../requirements/requirement-4/REQUIREMENT.md#L24) | A | When returning from Work, the app shall clear the original Wizard search. |
| [4.1.20](../requirements/requirement-4/REQUIREMENT.md#L25) | A | When the worker leaves a surface, the app shall preserve pending committed requests without presenting later screen updates from the departed surface. |
| [4.1.21](../requirements/requirement-4/REQUIREMENT.md#L26) | A | When connectivity returns after a failed opening, the surface shall wait for Retry before reopening. |
| [4.1.22](../requirements/requirement-4/REQUIREMENT.md#L27) | A | While opening a target, the surface shall identify the pending target and prevent interaction with work from the preceding inspection. |
| [4.2.9](../requirements/requirement-4/REQUIREMENT.md#L43) | A | When the worker attempts to change a suppressed or disabled mode or chooses the current mode again, the surface shall preserve the mode preference and work. |
| [4.3.1](../requirements/requirement-4/REQUIREMENT.md#L45) | A | Where the selected dispatch entity has eligible siblings, the surface shall offer them in configured order under the same parent regardless of the name of the dispatch kind. |
| [4.3.2](../requirements/requirement-4/REQUIREMENT.md#L46) | A | The surface shall exclude neighbours outside the selected parent's permitted view. |
| [4.3.3](../requirements/requirement-4/REQUIREMENT.md#L47) | A | Where the configured Area selection designates a cab, the surface shall offer only the distinct first and last eligible dispatch siblings. |
| [4.3.4](../requirements/requirement-4/REQUIREMENT.md#L48) | A | Where the selected dispatch entity has no eligible neighbours, the surface shall retain the selected entity without offering a switch. |
| [4.3.5](../requirements/requirement-4/REQUIREMENT.md#L49) | A | The diagram shall show pins only on the selected entity. |
| [4.3.6](../requirements/requirement-4/REQUIREMENT.md#L50) | A | When the worker taps an enabled neighbour in the diagram or selector, the surface shall request that vehicle without placing an item. |
| [4.3.7](../requirements/requirement-4/REQUIREMENT.md#L51) | A | While an editor or row operation or diagram join is active, the surface shall ignore vehicle changes. |
| [4.3.8](../requirements/requirement-4/REQUIREMENT.md#L52) | A | The surface shall ignore destinations outside the displayed sequence. |
| [4.3.14](../requirements/requirement-4/REQUIREMENT.md#L58) | A | When a switch succeeds, the surface shall present the destination under the same captured views with the filters from the start of that switch. |
| [4.3.16](../requirements/requirement-4/REQUIREMENT.md#L60) | A | While Work is visible outside closed History, the app shall include the selected workflow and locally active or advertised neighbours in viewing interest. |
| [4.3.17](../requirements/requirement-4/REQUIREMENT.md#L61) | A | While Work is hidden or showing closed History, the surface shall contribute no viewing interest. |
| [4.3.18](../requirements/requirement-4/REQUIREMENT.md#L62) | A | When the worker requests the adjacent entity, the surface shall move by at most one position without wrapping or skipping an unavailable destination. |
| [4.4.1](../requirements/requirement-4/REQUIREMENT.md#L64) | A | The surface shall use local destination facts in preference to an online advertisement. |
| [4.4.7](../requirements/requirement-4/REQUIREMENT.md#L70) | A | Where an existing non-closed neighbour awaits its first witnessed root, the surface shall withhold creation without offering fresh initialisation. |
| [4.4.8](../requirements/requirement-4/REQUIREMENT.md#L71) | A | Where no local or applicable advertised workflow exists, the surface shall offer initialisation only to an initial-stage worker whose selected dispatch path and views resolve in the current cached publication. |
| [4.4.9](../requirements/requirement-4/REQUIREMENT.md#L72) | A | Where a fresh neighbour qualifies for initialisation, the surface shall permit the worker to request it even offline. |
| [4.4.11](../requirements/requirement-4/REQUIREMENT.md#L74) | A | While browsing only or awaiting a required join, the surface shall suppress row actions and sign-off. |
| [4.4.12](../requirements/requirement-4/REQUIREMENT.md#L75) | A | When the worker taps an idle fresh preview eligible for initialisation, the diagram shall ask to join without retaining a placement. |
| [4.4.13](../requirements/requirement-4/REQUIREMENT.md#L76) | A | When a Create placement requires joining, the diagram shall ask to join with the chosen point retained. |
| [4.4.14](../requirements/requirement-4/REQUIREMENT.md#L77) | A | When the worker cancels or dismisses the join prompt, the surface shall discard the proposed request without creating work. |
| [4.4.15](../requirements/requirement-4/REQUIREMENT.md#L78) | A | When the worker confirms joining, the surface shall proceed only for the same available target outside closure or competing row operations or vehicle changes. |
| [4.4.16](../requirements/requirement-4/REQUIREMENT.md#L79) | A | If a neighbour is no longer eligible at confirmation, the app shall leave that inspection unchanged without requesting membership. |
| [4.4.19](../requirements/requirement-4/REQUIREMENT.md#L82) | A | If local membership remains pending for 30 seconds, the surface shall release the current join with a retry message. |
| [4.4.20](../requirements/requirement-4/REQUIREMENT.md#L83) | A | If joining becomes unavailable, the surface shall release the current join with the reason. |
| [4.4.21](../requirements/requirement-4/REQUIREMENT.md#L84) | A | The app shall retain a committed membership request across a timeout or departure from Work. |
| [4.4.22](../requirements/requirement-4/REQUIREMENT.md#L85) | A | When membership is confirmed without a point, the surface shall refresh the matching inspection without creating a contribution. |
| [4.4.23](../requirements/requirement-4/REQUIREMENT.md#L86) | A | When membership is confirmed with a point, the surface shall resume placement there only if the same target still permits creation in Create mode. |
| [4.4.24](../requirements/requirement-4/REQUIREMENT.md#L87) | A | When a timed-out join succeeds after the worker has moved on, the surface shall leave the current vehicle and draft unchanged. |
| [4.5.1](../requirements/requirement-4/REQUIREMENT.md#L89) | A | The diagram shall number four columns by two rows from 1 to 8 in left-to-right reading order. |
| [4.5.2](../requirements/requirement-4/REQUIREMENT.md#L90) | A | The diagram shall express new points at zero depth using unit coordinates increasing rightwards and downwards from the top left. |
| [4.5.3](../requirements/requirement-4/REQUIREMENT.md#L91) | A | When a worker places an item on a scaled drawing, the diagram shall associate the placement with the corresponding logical point on the entity bounded by its edges. |
| [4.5.7](../requirements/requirement-4/REQUIREMENT.md#L95) | A | When a permitted single tap in Create lands on the selected entity, the diagram shall request a new item there even over an existing pin. |
| [4.5.8](../requirements/requirement-4/REQUIREMENT.md#L96) | A | When the worker taps empty space in Edit, the diagram shall leave the work unchanged. |
| [4.5.9](../requirements/requirement-4/REQUIREMENT.md#L97) | A | When the worker taps a pin in Edit, the diagram shall request the winning item. |
| [4.5.10](../requirements/requirement-4/REQUIREMENT.md#L98) | A | When the worker requests a valid placement with no join outstanding, the surface shall open a new contribution at that point. |
| [4.5.11](../requirements/requirement-4/REQUIREMENT.md#L99) | A | While a switch is pending or the record is missing, the surface shall block placement. |
| [4.5.13](../requirements/requirement-4/REQUIREMENT.md#L101) | A | When the scale or size of the diagram changes, the diagram shall preserve stored locations and grid references. |
| [4.5.14](../requirements/requirement-4/REQUIREMENT.md#L102) | A | When eligible pin targets overlap in Edit, the diagram shall select the nearest displayed centre by straight-line distance and break equal distances by lowest item identifier. |
| [4.5.15](../requirements/requirement-4/REQUIREMENT.md#L103) | A | When the worker activates a grid square in Create instead of choosing a point, the diagram shall request placement at its logical centre. |
| [4.5.16](../requirements/requirement-4/REQUIREMENT.md#L104) | A | When the worker directly identifies a particular pin in either mode, the diagram shall request that exact item independently of other overlapping pins. |
| [4.5.17](../requirements/requirement-4/REQUIREMENT.md#L105) | A | While the worker previews a pin in Edit, the diagram shall identify the current target even if a list filter hides its row. |
| [4.5.18](../requirements/requirement-4/REQUIREMENT.md#L106) | A | When the worker commits a pin preview, the diagram shall request only the target selected at release. |
| [4.5.19](../requirements/requirement-4/REQUIREMENT.md#L107) | A | If the preview is interrupted or ends outside all targets, the diagram shall clear the preview without opening an item. |
| [4.5.20](../requirements/requirement-4/REQUIREMENT.md#L108) | A | While the worker creates a placed item, the diagram shall distinguish the unsaved placement from stored work. |
| [4.6.3](../requirements/requirement-4/REQUIREMENT.md#L112) | A | If the representative item has no applicable status, the surface shall omit its group from both the list and diagram. |
| [4.6.11](../requirements/requirement-4/REQUIREMENT.md#L120) | A | When the worker selects a visible row or its pin outside vehicle changes and record loss, the surface shall open that item with the selected workflow's restrictions. |
| [4.6.12](../requirements/requirement-4/REQUIREMENT.md#L121) | A | While switching vehicles or showing a missing record, the surface shall block item opening. |
| [4.6.13](../requirements/requirement-4/REQUIREMENT.md#L122) | A | The row shall present available draft photos before photos from other contributions in newest card order. |
| [4.6.14](../requirements/requirement-4/REQUIREMENT.md#L123) | A | When the worker selects a row photograph, the surface shall open the row's photo collection at that image for viewing only without opening the item editor. |
| [4.6.16](../requirements/requirement-4/REQUIREMENT.md#L125) | A | When the worker opens a placed item, the diagram shall identify its corresponding pin. |
| [4.7.1](../requirements/requirement-4/REQUIREMENT.md#L127) | A | The list shall start with all filters unrestricted. |
| [4.7.3](../requirements/requirement-4/REQUIREMENT.md#L129) | A | The Saved/Other menu shall restrict the list to at most one selected status. |
| [4.7.4](../requirements/requirement-4/REQUIREMENT.md#L130) | A | When the worker selects the active status again, the list shall clear that restriction. |
| [4.7.9](../requirements/requirement-4/REQUIREMENT.md#L135) | A | Where the configured severity view is active, the Severity filter shall distinguish the configured severities even when their display labels coincide. |
| [4.7.12](../requirements/requirement-4/REQUIREMENT.md#L138) | A | When the worker searches a multi-select menu, the menu shall match the trimmed query as a localised case-insensitive substring of the label or identifier. |
| [4.7.13](../requirements/requirement-4/REQUIREMENT.md#L139) | A | When the worker chooses Select All, the menu shall clear the whole dimension regardless of search. |
| [4.7.14](../requirements/requirement-4/REQUIREMENT.md#L140) | A | When the worker toggles an option from All, the menu shall remove that option from the full current set. |
| [4.7.15](../requirements/requirement-4/REQUIREMENT.md#L141) | A | When the worker toggles an option from a partial selection, the menu shall invert its membership in the selection. |
| [4.7.19](../requirements/requirement-4/REQUIREMENT.md#L145) | A | When the worker changes a filter, the list shall apply the change immediately without undo on dismissal. |
| [4.7.21](../requirements/requirement-4/REQUIREMENT.md#L147) | A | The surface shall exclude list filters from the scope of sign-off and export. |
| [4.7.22](../requirements/requirement-4/REQUIREMENT.md#L148) | A | The list shall report its current number of visible items. |
| [4.7.23](../requirements/requirement-4/REQUIREMENT.md#L149) | A | Where a displayed filter has a nonempty selection differing from its complete option set, the list shall also report the unfiltered item count. |
| [4.7.24](../requirements/requirement-4/REQUIREMENT.md#L150) | A | When no items match, the list shall distinguish the empty result while keeping the count and filters available. |
| [4.7.25](../requirements/requirement-4/REQUIREMENT.md#L151) | A | Where a multi-select filter has no available options, the surface shall disable that filter. |
| [4.7.26](../requirements/requirement-4/REQUIREMENT.md#L152) | A | While the worker searches the available filter options, the filter shall keep Select All available. |
| [4.7.27](../requirements/requirement-4/REQUIREMENT.md#L153) | A | When a multi-select filter has no selection or includes all current options, the surface shall indicate All and otherwise identify the number selected. |
| [4.7.28](../requirements/requirement-4/REQUIREMENT.md#L154) | A | While the status filter has a selection matching an available option, the surface shall indicate that option's label. |
| [4.9.3](../requirements/requirement-4/REQUIREMENT.md#L172) | A | When a previewed neighbour becomes initialised, the surface shall offer the controls permitted by the newly available inspection and membership. |
| [4.9.5](../requirements/requirement-4/REQUIREMENT.md#L174) | A | If a list filter hides an item already open in the editor, the surface shall keep that item available for review without changing the filters. |
| [4.9.6](../requirements/requirement-4/REQUIREMENT.md#L175) | A | If an open item is no longer present in the inspection, the surface shall identify it as missing even when filters hide it. |
| [4.9.8](../requirements/requirement-4/REQUIREMENT.md#L177) | A | While showing closed History, the surface shall ignore vehicle changes. |
| [4.9.9](../requirements/requirement-4/REQUIREMENT.md#L178) | A | When all retained root data close in place, the surface shall show closed evidence without changing the entry route. |
| [4.9.13](../requirements/requirement-4/REQUIREMENT.md#L182) | A | While the record is missing, the surface shall keep retained thumbnails and the return route accessible. |
| [4.9.14](../requirements/requirement-4/REQUIREMENT.md#L183) | A | When a worker reopens an inspection offline, the surface shall show the same item statuses and actions as before closing it given unchanged evidence, membership and role. |

## Chapter 5

| Requirement | Tier | Open behaviour |
| --- | --- | --- |
| [5.1.1](../requirements/requirement-5/REQUIREMENT.md#L6) | A | When new work opens, the editor shall start with an unchanged empty draft. |
| [5.1.4](../requirements/requirement-5/REQUIREMENT.md#L9) | A | While the item is read-only, the editor shall restrict the worker to viewing it. |
| [5.1.5](../requirements/requirement-5/REQUIREMENT.md#L10) | A | While a join is required for an existing item, the editor shall keep its contribution history readable. |
| [5.1.6](../requirements/requirement-5/REQUIREMENT.md#L11) | A | When the worker attempts to edit or take a photo before a required join, the editor shall request confirmation to join that workflow. |
| [5.1.7](../requirements/requirement-5/REQUIREMENT.md#L12) | A | While the required workflow join is outstanding, the editor shall prevent changes to the item. |
| [5.1.8](../requirements/requirement-5/REQUIREMENT.md#L13) | A | If the join fails, the editor shall offer another attempt with the same draft. |
| [5.1.9](../requirements/requirement-5/REQUIREMENT.md#L14) | A | When the worker cancels the join, the editor shall retain the draft unchanged. |
| [5.1.10](../requirements/requirement-5/REQUIREMENT.md#L15) | A | When a required join succeeds, the editor shall resume a requested photo capture without applying unconfirmed edits. |
| [5.1.11](../requirements/requirement-5/REQUIREMENT.md#L16) | A | When the item refreshes, the editor shall retain unsaved field values. |
| [5.1.12](../requirements/requirement-5/REQUIREMENT.md#L17) | A | When the item refreshes, the editor shall update the actions available to the worker. |
| [5.1.13](../requirements/requirement-5/REQUIREMENT.md#L18) | A | If a refresh fails, the editor shall show the error alongside the retained item. |
| [5.1.14](../requirements/requirement-5/REQUIREMENT.md#L19) | A | When an earlier editor's operation finishes after another editor has opened for the same item, the editor shall retain the current draft and available actions without dismissing it. |
| [5.2.5](../requirements/requirement-5/REQUIREMENT.md#L25) | A | When the worker searches a level, the picker shall retain options containing the trimmed query in their label or identifier without regard to case. |
| [5.2.6](../requirements/requirement-5/REQUIREMENT.md#L26) | A | When the worker backs out of a picker, the editor shall preserve the path. |
| [5.2.7](../requirements/requirement-5/REQUIREMENT.md#L27) | A | When the worker selects or reselects a choice, the editor shall replace the path after the preceding level with that choice alone. |
| [5.2.8](../requirements/requirement-5/REQUIREMENT.md#L28) | A | While the chosen path has permitted children, the editor shall require a further choice. |
| [5.2.9](../requirements/requirement-5/REQUIREMENT.md#L29) | A | While a required choice is missing, the editor shall disable Save and all decision actions. |
| [5.2.11](../requirements/requirement-5/REQUIREMENT.md#L31) | A | The editor shall reject free-text additions to the catalogue. |
| [5.2.12](../requirements/requirement-5/REQUIREMENT.md#L32) | A | When the worker selects a complete path for new work, the editor shall enable the authorised actions without requiring notes or photos. |
| [5.2.13](../requirements/requirement-5/REQUIREMENT.md#L33) | A | If a required catalogue choice is no longer valid when the worker submits an edit, the editor shall preserve the saved evidence and let the worker correct the selection. |
| [5.2.14](../requirements/requirement-5/REQUIREMENT.md#L34) | A | When the worker submits a catalogue search with exactly one result, the picker shall select that result. |
| [5.2.15](../requirements/requirement-5/REQUIREMENT.md#L35) | A | When the worker submits a catalogue search with zero or multiple results, the picker shall stay open without choosing a value. |
| [5.2.16](../requirements/requirement-5/REQUIREMENT.md#L36) | A | When the selected catalogue path changes, the editor shall identify any newly required choices without losing valid earlier selections. |
| [5.3.1](../requirements/requirement-5/REQUIREMENT.md#L38) | A | When a new severity-enabled finding opens, the editor shall default its severity to Medium. |
| [5.3.5](../requirements/requirement-5/REQUIREMENT.md#L42) | A | When the worker enters a non-positive quantity, the editor shall retain the previous effective quantity. |
| [5.3.6](../requirements/requirement-5/REQUIREMENT.md#L43) | A | When a finding is created with quantity omitted or cleared, the editor shall create one occurrence at the selected point. |
| [5.3.14](../requirements/requirement-5/REQUIREMENT.md#L51) | A | When the worker requests a decrease from a quantity of one, the editor shall keep the quantity at one. |
| [5.4.6](../requirements/requirement-5/REQUIREMENT.md#L58) | A | When the worker closes Breakdown, the editor shall retain its edits in the unsaved draft. |
| [5.5.1](../requirements/requirement-5/REQUIREMENT.md#L64) | A | The editor shall use the inspection's pinned photo allowance with zero as the default for a missing or null limit. |
| [5.6.1](../requirements/requirement-5/REQUIREMENT.md#L74) | A | When the worker cancels capture or selection, the editor shall return to the unchanged draft. |
| [5.6.2](../requirements/requirement-5/REQUIREMENT.md#L75) | A | When the requested image is ready and the originating draft remains eligible, the editor shall add that image exactly once. |
| [5.6.3](../requirements/requirement-5/REQUIREMENT.md#L76) | A | If image preparation fails, the editor shall report the failure without altering the draft. |
| [5.6.4](../requirements/requirement-5/REQUIREMENT.md#L77) | A | If the originating draft has been dismissed or replaced before a photo arrives, the app shall leave every current draft unchanged. |
| [5.6.5](../requirements/requirement-5/REQUIREMENT.md#L78) | A | If editing authority or the last available photo slot has been lost before a photo arrives, the editor shall leave the draft photos unchanged. |
| [5.6.6](../requirements/requirement-5/REQUIREMENT.md#L79) | B | When the worker requests a photo for an eligible draft with an available authorised camera, the editor shall offer direct capture. |
| [5.6.7](../requirements/requirement-5/REQUIREMENT.md#L80) | B | When the worker requests a photo for an eligible draft on a device without a camera, the editor shall offer selection of one existing image. |
| [5.7.11](../requirements/requirement-5/REQUIREMENT.md#L92) | A | The editor shall leave the item's decision unchanged during history review. |
| [5.7.13](../requirements/requirement-5/REQUIREMENT.md#L94) | A | When the worker expands earlier contributions, the editor shall reveal the remaining evidence in descending creation order and allow the worker to collapse it again. |
| [5.7.14](../requirements/requirement-5/REQUIREMENT.md#L95) | A | When the worker closes a contribution report, the editor shall restore its preceding history expansion. |
| [5.7.15](../requirements/requirement-5/REQUIREMENT.md#L96) | A | The contribution card shall show the contribution's attributed phase label without opening the full report. |
| [5.8.1](../requirements/requirement-5/REQUIREMENT.md#L98) | A | When opened from a card or report, the viewer shall include only that contribution's photos. |
| [5.8.2](../requirements/requirement-5/REQUIREMENT.md#L99) | A | When opened from a work row, the viewer shall show saved images before those from cards in card order. |
| [5.8.3](../requirements/requirement-5/REQUIREMENT.md#L100) | A | When the worker requests deletion from the draft field, the viewer shall ask for confirmation for the currently displayed photo. |
| [5.8.4](../requirements/requirement-5/REQUIREMENT.md#L101) | A | When the worker cancels deletion, the editor shall keep the photo. |
| [5.8.5](../requirements/requirement-5/REQUIREMENT.md#L102) | A | When deletion is confirmed for a present photo in an idle editable draft, the editor shall remove only that draft entry. |
| [5.8.6](../requirements/requirement-5/REQUIREMENT.md#L103) | A | If the deletion target is absent or the draft is no longer editable, the editor shall leave the photos unchanged. |
| [5.8.7](../requirements/requirement-5/REQUIREMENT.md#L104) | A | When the worker saves a draft after confirmed photo deletion, the saved contribution shall omit the deleted entry. |
| [5.8.8](../requirements/requirement-5/REQUIREMENT.md#L105) | A | When the worker opens a particular photograph, the viewer shall begin at that image in the originating collection. |
| [5.8.9](../requirements/requirement-5/REQUIREMENT.md#L106) | A | When the worker opens the remaining photographs from a shortened preview, the viewer shall begin at the first photograph omitted from that preview. |
| [5.8.10](../requirements/requirement-5/REQUIREMENT.md#L107) | A | When a collection contains several photographs, the viewer shall identify the current position starting at one and the total count. |
| [5.8.11](../requirements/requirement-5/REQUIREMENT.md#L108) | A | When the worker reaches either end of a collection, the viewer shall stop navigation in that direction without wrapping. |
| [5.8.12](../requirements/requirement-5/REQUIREMENT.md#L109) | A | If a selected photograph cannot be displayed, the viewer shall identify that photograph as unavailable. |
| [5.8.13](../requirements/requirement-5/REQUIREMENT.md#L110) | A | When the worker closes the viewer, the app shall return to the originating view. |
| [5.8.14](../requirements/requirement-5/REQUIREMENT.md#L111) | A | The viewer shall offer deletion only for photographs in the editable draft field. |
| [5.8.15](../requirements/requirement-5/REQUIREMENT.md#L112) | A | The viewer shall allow enlargement of the selected photograph without modifying the stored image. |
| [5.8.16](../requirements/requirement-5/REQUIREMENT.md#L113) | A | While a photograph preview collection is presented before opening the viewer, the app shall convey the collection's total photograph count including through assistive technology. |
| [5.8.17](../requirements/requirement-5/REQUIREMENT.md#L114) | A | Where a photograph preview omits additional photographs before opening the viewer, the app shall indicate the remaining photograph count on a separate control for the omitted photographs. |
| [5.9.6](../requirements/requirement-5/REQUIREMENT.md#L121) | A | When the worker saves an unchanged existing item, the editor shall close without creating a contribution. |
| [5.9.8](../requirements/requirement-5/REQUIREMENT.md#L123) | A | While a write is in progress, the editor shall block further edits and submissions. |
| [5.9.9](../requirements/requirement-5/REQUIREMENT.md#L124) | A | While a write is in progress, the editor shall prevent dismissal. |
| [5.9.10](../requirements/requirement-5/REQUIREMENT.md#L125) | A | When the worker completes an edited draft offline, the editor shall return to the Work Surface without waiting for the service. |
| [5.9.14](../requirements/requirement-5/REQUIREMENT.md#L129) | A | While a contribution remains Saved, the client shall withhold it from other workers. |
| [5.9.15](../requirements/requirement-5/REQUIREMENT.md#L130) | A | When the worker saves an initial finding after changing the selected path, the editor shall create occurrences only for the final path. |
| [5.10.1](../requirements/requirement-5/REQUIREMENT.md#L132) | A | When connectivity changes, the editor shall leave the draft uncommitted. |
| [5.10.2](../requirements/requirement-5/REQUIREMENT.md#L133) | A | When the worker chooses Close on an idle unchanged form, the editor shall dismiss immediately. |
| [5.10.6](../requirements/requirement-5/REQUIREMENT.md#L137) | A | While unsaved changes exist, the editor shall prevent dismissal that bypasses the discard decision. |

## Chapter 7

| Requirement | Tier | Open behaviour |
| --- | --- | --- |
| [7.1.3](../requirements/requirement-7/REQUIREMENT.md#L8) | A | When the role changes, the workspace shall evaluate subsequent actions under the newly selected role. |
| [7.1.5](../requirements/requirement-7/REQUIREMENT.md#L10) | A | While a different tenant is active, the workspace shall exclude the previous tenant's evidence from delivery. |
| [7.1.6](../requirements/requirement-7/REQUIREMENT.md#L11) | A | When the session ends, the app shall initiate no further deliveries for that session. |
| [7.1.7](../requirements/requirement-7/REQUIREMENT.md#L12) | A | When the session ends, the runtime shall retain local checkouts for their owner. |
| [7.1.8](../requirements/requirement-7/REQUIREMENT.md#L13) | A | If a previous workspace finishes loading after the worker has changed membership, the workspace shall preserve the active membership's work and permissions. |
| [7.1.9](../requirements/requirement-7/REQUIREMENT.md#L14) | A | When a replacement workspace starts opening, the app shall stop initiating deliveries for the departing workspace. |
| [7.1.10](../requirements/requirement-7/REQUIREMENT.md#L15) | A | When a worker returns to a previously used membership, the app shall keep the returning worker's current inspection independent of late results from the previous activation. |
| [7.2.1](../requirements/requirement-7/REQUIREMENT.md#L18) | A | While offline, the workspace shall exclude online-only offers from the available work list. |
| [7.2.2](../requirements/requirement-7/REQUIREMENT.md#L19) | A | While offline, the workspace shall refuse to initialise a new inspection from the wizard. |
| [7.2.3](../requirements/requirement-7/REQUIREMENT.md#L20) | A | When a downloaded inspection reopens offline, the workspace shall present its retained contributions. |
| [7.2.4](../requirements/requirement-7/REQUIREMENT.md#L21) | A | When a downloaded inspection reopens offline, the workspace shall make its retained photographs viewable. |
| [7.2.5](../requirements/requirement-7/REQUIREMENT.md#L22) | A | When a worker starts a selection, the wizard shall use the publication current for that account and project at the start of selection. |
| [7.2.6](../requirements/requirement-7/REQUIREMENT.md#L23) | A | When a replacement default arrives, the wizard shall retain the publication used by the selection in progress. |
| [7.2.7](../requirements/requirement-7/REQUIREMENT.md#L24) | A | When a replacement default arrives, the runtime shall preserve the configuration pin of each established inspection. |
| [7.2.8](../requirements/requirement-7/REQUIREMENT.md#L25) | A | When an established inspection reopens, the runtime shall use the configuration identified by that inspection's pin. |
| [7.2.10](../requirements/requirement-7/REQUIREMENT.md#L27) | A | When a worker cancels a wait for missing work, the app shall stop advertising viewing interest solely associated with that wait. |
| [7.2.11](../requirements/requirement-7/REQUIREMENT.md#L28) | A | When a worker cancels the wait for missing local work, the runtime shall retain the outstanding fork request. |
| [7.2.12](../requirements/requirement-7/REQUIREMENT.md#L29) | A | When the same configuration delivery is repeated, the runtime shall leave the current default unchanged. |
| [7.2.13](../requirements/requirement-7/REQUIREMENT.md#L30) | A | When the account activates, the app shall request missing defaults only for authorised roots without duplicating a request for a shared root. |
| [7.2.16](../requirements/requirement-7/REQUIREMENT.md#L33) | A | When a permitted initial-stage checkout loses connectivity after local creation but before service confirmation, the workspace shall retain its provisional opening and locally authorised work for later reconciliation. |
| [7.2.17](../requirements/requirement-7/REQUIREMENT.md#L34) | A | When a witnessed root contribution with a delta arrives for the provisional opening, the workspace shall retire the temporary opening without counting it towards the confirmed phase. |
| [7.5.1](../requirements/requirement-7/REQUIREMENT.md#L61) | A | The app shall keep the contents of each project's local workflow database unreadable without its owner's encryption key. |
| [7.5.2](../requirements/requirement-7/REQUIREMENT.md#L62) | A | When the worker restarts with the original valid key, the app shall restore the existing inspection evidence and outstanding work. |
| [7.5.3](../requirements/requirement-7/REQUIREMENT.md#L63) | A | If the key for existing local work is unavailable, the app shall report that recovery is needed without replacing that work. |
| [7.5.4](../requirements/requirement-7/REQUIREMENT.md#L64) | A | If an incorrect key is supplied, the app shall withhold access to the existing local work. |
| [7.5.5](../requirements/requirement-7/REQUIREMENT.md#L65) | A | If an attempt to open intact local work fails, the app shall preserve the ability to recover it with the original key. |
| [7.5.6](../requirements/requirement-7/REQUIREMENT.md#L66) | A | The app shall identify each photograph exchanged with the service by the SHA-256 digest of its bytes. |
| [7.5.7](../requirements/requirement-7/REQUIREMENT.md#L67) | A | When a worker clears saved work on an active inspection, the runtime shall remove only that inspection's drafts. |
| [7.5.9](../requirements/requirement-7/REQUIREMENT.md#L69) | A | When a worker removes a local copy, the runtime shall leave the service archive intact. |
| [7.5.11](../requirements/requirement-7/REQUIREMENT.md#L71) | A | When local removal and photo cleanup succeed, the app shall release local copies of photographs used solely by the removed work. |
| [7.5.12](../requirements/requirement-7/REQUIREMENT.md#L72) | A | If cleanup fails after commit, the runtime shall preserve the committed removal. |
| [7.5.13](../requirements/requirement-7/REQUIREMENT.md#L73) | A | Where a device stores work for multiple accounts or projects, the app shall deny access to one scope's work using another scope's key. |
| [7.5.15](../requirements/requirement-7/REQUIREMENT.md#L75) | B | When local application data alone is copied to another device, the app shall prevent access to the original device's protected work through that copy. |
| [7.8.5](../requirements/requirement-7/REQUIREMENT.md#L126) | A | When connectivity is lost, the client shall stop accepting observations from the disconnected stream. |
| [7.8.10](../requirements/requirement-7/REQUIREMENT.md#L131) | A | When the viewing interest changes, the client shall advertise the changed lease immediately. |
| [7.8.11](../requirements/requirement-7/REQUIREMENT.md#L132) | A | While Work is hidden, the client shall exclude any viewing identifier from the lease. |
| [7.8.12](../requirements/requirement-7/REQUIREMENT.md#L133) | A | While closed history is visible, the client shall exclude its identifier from the viewing field. |
| [7.8.13](../requirements/requirement-7/REQUIREMENT.md#L134) | A | While the lease body is unchanged, the client shall suppress ordinary renewal attempts for 300 seconds after the later of the last advertisement and the last matching author witness. |
| [7.8.14](../requirements/requirement-7/REQUIREMENT.md#L135) | A | When a specific repair is due, the client shall bypass ordinary renewal suppression for that request. |
| [7.8.16](../requirements/requirement-7/REQUIREMENT.md#L137) | A | When requesting contribution history, the client shall partition local non-terminal workflow identifiers into batches of at most 64. |
| [7.8.17](../requirements/requirement-7/REQUIREMENT.md#L138) | A | If the history request has no local identifiers, the client shall issue one request without the identifier query. |
| [7.8.20](../requirements/requirement-7/REQUIREMENT.md#L141) | A | While the workspace is inactive or offline, the client shall make no new observation connections. |
| [7.8.21](../requirements/requirement-7/REQUIREMENT.md#L142) | A | When an earlier connection delivers data after a replacement connection has opened, the client shall prevent that data from changing the active workspace. |
| [7.9.1](../requirements/requirement-7/REQUIREMENT.md#L144) | A | The app shall make the accepted changes from one observation visible together without exposing a partial update. |
| [7.9.12](../requirements/requirement-7/REQUIREMENT.md#L155) | A | If an unknown workflow is only partially observed, the app shall exclude it from work available offline. |
| [7.9.13](../requirements/requirement-7/REQUIREMENT.md#L156) | A | If a partial observation supplies a different pin, the runtime shall preserve the existing provisional pin. |
| [7.9.14](../requirements/requirement-7/REQUIREMENT.md#L157) | A | When a full observation supplies an available replacement configuration for a provisional checkout, the runtime shall adopt the observed pin. |
| [7.9.15](../requirements/requirement-7/REQUIREMENT.md#L158) | A | When an inspection closes, the app shall preserve its witnessed evidence in history without counting it towards the next inspection's phase. |
| [7.10.1](../requirements/requirement-7/REQUIREMENT.md#L162) | A | When a worker reopens an inspection, the app shall attribute new evidence to the active subject even after another account used the device. |
| [7.10.2](../requirements/requirement-7/REQUIREMENT.md#L163) | A | When a worker reopens a saved finding offline, the app shall restore its catalogue path, placement, note and available photographs together. |
| [7.10.3](../requirements/requirement-7/REQUIREMENT.md#L164) | A | When a worker edits and saves a draft offline, the app shall show the edited version once after restart without making it visible to a colleague. |
| [7.10.4](../requirements/requirement-7/REQUIREMENT.md#L165) | A | When two operations on the same work overlap, the app shall expose a result consistent with a possible order of the completed operations including any refusal. |
| [7.10.5](../requirements/requirement-7/REQUIREMENT.md#L166) | A | If local evidence cannot be read, the app shall report the failure without presenting an empty inspection as a successful read. |
| [7.10.6](../requirements/requirement-7/REQUIREMENT.md#L167) | A | When equivalent workers follow the same supported actions on both platforms, the apps shall agree on visible findings, status, authority and available decisions after each action. |
| [7.10.7](../requirements/requirement-7/REQUIREMENT.md#L168) | A | When both platforms recover the same committed work, the apps shall offer the same outstanding evidence, placements, photos and departures under the same delivery conditions. |
| [7.10.8](../requirements/requirement-7/REQUIREMENT.md#L169) | A | When a worker confirms a decision once in a release build, the app shall show the resulting decision once and preserve it on reopening. |

## Chapter 8

| Requirement | Tier | Open behaviour |
| --- | --- | --- |
| [8.1.3](../requirements/requirement-8/REQUIREMENT.md#L8) | A | When the worker activates Privacy Policy, the app shall ask the system to open https://www.visaris-inspect.com/privacy-policy/ unchanged. |
| [8.1.4](../requirements/requirement-8/REQUIREMENT.md#L9) | A | When the worker activates Privacy Policy during sign-in, the app shall preserve the current sign-in step. |
| [8.2.9](../requirements/requirement-8/REQUIREMENT.md#L19) | A | When the worker navigates back, the app shall return to Settings without saving a draft. |
| [8.4.15](../requirements/requirement-8/REQUIREMENT.md#L46) | A | When an attachment can be previewed, the form shall associate its preview with that attachment's number. |
| [8.5.8](../requirements/requirement-8/REQUIREMENT.md#L55) | A | When the connection returns after failure, the app shall await deliberate resubmission. |

## Chapter 9

| Requirement | Tier | Open behaviour |
| --- | --- | --- |
| [9.1.1](../requirements/requirement-9/REQUIREMENT.md#L6) | A | When the worker returns to a tab, the app shall show its current work without requiring another interaction to refresh it. |
| [9.1.2](../requirements/requirement-9/REQUIREMENT.md#L7) | A | When the selected vehicle changes, the app shall show findings, counts and actions for the same vehicle as the displayed diagram. |
| [9.1.3](../requirements/requirement-9/REQUIREMENT.md#L8) | A | When several changes arrive while a screen is hidden, the app shall show their combined current result on return. |
| [9.1.4](../requirements/requirement-9/REQUIREMENT.md#L9) | A | While the app displays a warning that an action is unavailable, the app shall prevent the worker from performing that action through an alternative control. |
| [9.1.5](../requirements/requirement-9/REQUIREMENT.md#L10) | A | When the worker activates one enabled control once, the app shall apply its intended change once. |
| [9.1.6](../requirements/requirement-9/REQUIREMENT.md#L11) | A | When the worker makes several valid choices in quick succession, the app shall honour those choices in the order made. |
| [9.1.7](../requirements/requirement-9/REQUIREMENT.md#L12) | A | When the service settles an inspection, the app shall show the resulting stage and obligations even if local decisions alone suggested another stage. |
| [9.1.8](../requirements/requirement-9/REQUIREMENT.md#L13) | A | While the app is applying a decision, the app shall prevent repeated taps on that control from submitting the same decision twice. |
| [9.1.9](../requirements/requirement-9/REQUIREMENT.md#L14) | A | When the worker selects a second workspace before the first choice finishes opening, the app shall open only the latest choice. |
| [9.1.10](../requirements/requirement-9/REQUIREMENT.md#L15) | A | When the worker dismisses an editor, the app shall keep that editor closed if its earlier lookup finishes later. |
| [9.1.11](../requirements/requirement-9/REQUIREMENT.md#L16) | A | If a superseded selection fails after a new selection succeeds, the app shall leave the new selection usable without an error from the old selection. |
| [9.1.12](../requirements/requirement-9/REQUIREMENT.md#L17) | A | When an account ceases to be active, the app shall stop displaying that account's work. |
| [9.1.13](../requirements/requirement-9/REQUIREMENT.md#L18) | A | When the worker leaves and reopens the same finding, the app shall keep the new draft independent of unfinished requests from the discarded editor. |
| [9.1.14](../requirements/requirement-9/REQUIREMENT.md#L19) | A | If a signed-out account receives a late result, the app shall prevent that result from reopening its workspace or changing the current worker's route. |
| [9.2.1](../requirements/requirement-9/REQUIREMENT.md#L21) | B | When the worker selects a finding then resizes the window, the app shall keep the selected finding open. |
| [9.2.2](../requirements/requirement-9/REQUIREMENT.md#L22) | B | When the worker resizes a window during a vehicle switch, the app shall show the selected vehicle and its own findings together once the switch succeeds. |
| [9.2.3](../requirements/requirement-9/REQUIREMENT.md#L23) | B | When the worker taps Save once after repeated rotation, the app shall save the edited contribution once. |
| [9.2.4](../requirements/requirement-9/REQUIREMENT.md#L24) | B | When the worker changes orientation during an image selection, the app shall preserve the report text and existing attachments. |
| [9.2.5](../requirements/requirement-9/REQUIREMENT.md#L25) | B | When the window changes while a submission is in progress, the app shall continue showing its progress or outcome without initiating a second submission. |
| [9.2.6](../requirements/requirement-9/REQUIREMENT.md#L26) | A | When the worker explicitly requests another capture after finishing one, the app shall allow a new capture if capacity remains. |
| [9.2.7](../requirements/requirement-9/REQUIREMENT.md#L27) | B | When the window changes with a confirmation open, the app shall retain the decision without submitting it until the worker responds or it ceases to apply. |
| [9.2.8](../requirements/requirement-9/REQUIREMENT.md#L28) | A | When the worker returns from the camera or image picker, the app shall keep it closed across further screen updates until a new request. |
| [9.2.9](../requirements/requirement-9/REQUIREMENT.md#L29) | B | When the worker changes orientation while viewing a photo, the app shall keep the same photo selected. |
| [9.2.10](../requirements/requirement-9/REQUIREMENT.md#L30) | A | When a process restarts with a valid restored account, the app shall recover committed work for that account. |
| [9.2.11](../requirements/requirement-9/REQUIREMENT.md#L31) | B | When only the window size or orientation changes, the app shall preserve the selected vehicle and list filters. |
| [9.2.12](../requirements/requirement-9/REQUIREMENT.md#L32) | B | When only the window size or orientation changes, the app shall preserve the open editor's draft and allow continued editing of the same finding. |
| [9.2.13](../requirements/requirement-9/REQUIREMENT.md#L33) | B | When only the window size or orientation changes, the app shall preserve the sign-in step, entered values and any current error. |
| [9.2.14](../requirements/requirement-9/REQUIREMENT.md#L34) | A | When the worker switches tabs and returns in the same workspace, the app shall restore the previous screen on that tab unless its task has ended. |
| [9.3.1](../requirements/requirement-9/REQUIREMENT.md#L36) | A | When the worker returns to an expired session, the app shall require sign-in before allowing further work. |
| [9.3.2](../requirements/requirement-9/REQUIREMENT.md#L37) | A | When a valid worker workspace resumes, the app shall show changes to retained work made during its absence. |
| [9.3.3](../requirements/requirement-9/REQUIREMENT.md#L38) | A | When the device goes offline, the app shall keep downloaded work usable under the worker's current permissions. |
| [9.3.4](../requirements/requirement-9/REQUIREMENT.md#L39) | A | When the worker initiates a service operation, the app shall submit the selected operation and supplied data to the intended service under the active account's authority. |
| [9.3.5](../requirements/requirement-9/REQUIREMENT.md#L40) | A | If a request reaches its service timeout without a reply, the app shall end the wait for that attempt and apply the operation's failure rules. |
| [9.3.6](../requirements/requirement-9/REQUIREMENT.md#L41) | A | When the worker cancels a wait for a remote result, the app shall release the waiting screen without requiring the remote operation to finish. |
| [9.3.7](../requirements/requirement-9/REQUIREMENT.md#L42) | A | If a service rejects a request but returns a body shaped like a success, the app shall honour the rejection status. |
| [9.3.8](../requirements/requirement-9/REQUIREMENT.md#L43) | A | If the network fails before a service response arrives, the app shall refrain from treating the interruption as an account rejection. |
| [9.3.9](../requirements/requirement-9/REQUIREMENT.md#L44) | A | When a request is interrupted, the app shall respect the retry rules of the affected operation even after connectivity returns. |
| [9.3.10](../requirements/requirement-9/REQUIREMENT.md#L45) | A | When a media operation completes, the shell shall associate the outcome with the request that opened the camera or picker. |
| [9.3.11](../requirements/requirement-9/REQUIREMENT.md#L46) | A | If a media result belongs to a dismissed or replaced editor, the app shall leave the current draft unchanged. |
| [9.3.12](../requirements/requirement-9/REQUIREMENT.md#L47) | B | The app shall keep retained session credentials inaccessible to other applications unless they have explicit platform authorisation. |
| [9.3.13](../requirements/requirement-9/REQUIREMENT.md#L48) | A | The app shall exclude credentials and private report content from diagnostic logs. |
| [9.3.14](../requirements/requirement-9/REQUIREMENT.md#L49) | A | When a worker follows an external link, the app shall hand off its specified destination without appending private context. |
| [9.3.15](../requirements/requirement-9/REQUIREMENT.md#L50) | B | Where media access requires permission, the app shall obtain the required authorisation before accessing the media. |
| [9.4.14](../requirements/requirement-9/REQUIREMENT.md#L65) | B | When the app launches or becomes active on a device supporting background notifications, the app shall request notification registration. |
| [9.4.15](../requirements/requirement-9/REQUIREMENT.md#L66) | A | If processing has not completed by the permitted background deadline, the app shall report failure once and suppress any later outcome for that notification. |
| [9.4.16](../requirements/requirement-9/REQUIREMENT.md#L67) | A | When a background configuration notification arrives, the app shall process it without alerting the worker or changing their route. |
| [9.5.1](../requirements/requirement-9/REQUIREMENT.md#L69) | B | While an action is disabled, the app shall communicate its unavailability and prevent activation through any supported input method. |
| [9.5.2](../requirements/requirement-9/REQUIREMENT.md#L70) | B | While an action is enabled, the app shall allow the same named action through assistive navigation. |
| [9.5.3](../requirements/requirement-9/REQUIREMENT.md#L71) | B | When the available window size or input area changes, the editor shall keep the active field, required choices, navigation and applicable decisions reachable without a mandatory rotation or resize. |
| [9.5.4](../requirements/requirement-9/REQUIREMENT.md#L72) | B | When an editor opens or the worker switches findings, the editor shall make all applicable fields and actions reachable in the current window. |
| [9.5.5](../requirements/requirement-9/REQUIREMENT.md#L73) | B | When the worker changes the input method for placement, the diagram shall preserve ordinary point placement while allowing each grid square and each pin to be selected independently. |
| [9.5.6](../requirements/requirement-9/REQUIREMENT.md#L74) | B | While a mode, vehicle or severity selector is presented, the app shall convey its active selection through assistive technology. |
| [9.5.7](../requirements/requirement-9/REQUIREMENT.md#L75) | B | The diagram shall convey each displayed entity's label and work item count through assistive technology. |
| [9.6.1](../requirements/requirement-9/REQUIREMENT.md#L77) | B | While Options is off, the Settings screen shall exclude all four subordinate options from direct and assistive interaction. |
| [9.6.2](../requirements/requirement-9/REQUIREMENT.md#L78) | A | While Options is on, the Settings screen shall offer Show project selection, Show completed workflows, Offer Costs and Show online work signed off. |
| [9.6.3](../requirements/requirement-9/REQUIREMENT.md#L79) | A | While Options is off, the Work History tab shall continue to apply the last choice for Show online work signed off. |
| [9.6.4](../requirements/requirement-9/REQUIREMENT.md#L80) | A | While sign-out is in progress, the Settings screen shall indicate progress and prevent another sign-out attempt. |

## Chapter 10

| Requirement | Tier | Open behaviour |
| --- | --- | --- |
| [10.1.4](../requirements/requirement-10/REQUIREMENT.md#L9) | A | The worker workspace shall exclude controls for removing participants or closing a cohort administratively. |
| [10.1.5](../requirements/requirement-10/REQUIREMENT.md#L10) | A | The worker workspace shall exclude the Reports catalogue and its archive exports. |
| [10.2.3](../requirements/requirement-10/REQUIREMENT.md#L14) | A | The surface shall allow export from a read-only inspection. |
| [10.2.6](../requirements/requirement-10/REQUIREMENT.md#L17) | A | When a vehicle switch finishes after format selection, the export shall retain its original target. |
| [10.2.8](../requirements/requirement-10/REQUIREMENT.md#L19) | A | When the worker requests the available formats, the surface shall offer Spreadsheet (.xlsx) and PDF (.pdf) without starting an export. |
| [10.2.9](../requirements/requirement-10/REQUIREMENT.md#L20) | A | When the worker dismisses the format choice without selecting a format, the surface shall preserve the current export state and any existing error. |
| [10.3.7](../requirements/requirement-10/REQUIREMENT.md#L29) | A | When work changes during export, the report shall keep the item's details, status and evidence consistent with one point in time. |
| [10.3.8](../requirements/requirement-10/REQUIREMENT.md#L30) | A | The exporter shall leave the worker's list filters unchanged. |
| [10.3.10](../requirements/requirement-10/REQUIREMENT.md#L32) | A | The exporter shall prepare the report without initiating a network request. |
| [10.6.1](../requirements/requirement-10/REQUIREMENT.md#L62) | A | If any included photo cannot be decoded, the PDF exporter shall fail preparation before sharing. |
| [10.6.2](../requirements/requirement-10/REQUIREMENT.md#L63) | A | When exporting a spreadsheet, the exporter shall preserve the original creation timestamp as text. |
| [10.6.3](../requirements/requirement-10/REQUIREMENT.md#L64) | A | When exporting a spreadsheet, the exporter shall associate each embedded photograph with its own contribution. |
| [10.6.4](../requirements/requirement-10/REQUIREMENT.md#L65) | A | When exporting a PDF, the exporter shall count contribution rows independently of item quantities. |
| [10.6.5](../requirements/requirement-10/REQUIREMENT.md#L66) | A | If no rows qualify, the PDF shall state that no contributions have been recorded. |
| [10.6.6](../requirements/requirement-10/REQUIREMENT.md#L67) | A | If a creation timestamp cannot be parsed, the PDF shall retain its original text. |
| [10.6.7](../requirements/requirement-10/REQUIREMENT.md#L68) | A | When a note spans several pages, the PDF shall preserve its entire text in reading order. |
| [10.6.8](../requirements/requirement-10/REQUIREMENT.md#L69) | A | The PDF shall disclose that saved and pending contributions are included and identify the local export date and time. |
| [10.7.2](../requirements/requirement-10/REQUIREMENT.md#L72) | A | When the worker returns from the surface before sharing begins, the app shall leave the export behind without presenting a share sheet on the destination screen. |
| [10.7.3](../requirements/requirement-10/REQUIREMENT.md#L73) | A | When the worker leaves the account before sharing begins, the app shall prevent a later handoff of that account's file. |
| [10.7.4](../requirements/requirement-10/REQUIREMENT.md#L74) | B | When the worker exports a report, the app shall make only the complete file for that export available to the receiving application. |
| [10.7.6](../requirements/requirement-10/REQUIREMENT.md#L76) | A | When the worker retries, the exporter shall read a fresh snapshot. |
| [10.7.7](../requirements/requirement-10/REQUIREMENT.md#L77) | A | When the app relaunches, the app shall leave prior export attempts inactive. |
| [10.7.8](../requirements/requirement-10/REQUIREMENT.md#L78) | A | When a file is ready for a current export, the app shall offer only that single complete file for sharing. |
| [10.7.9](../requirements/requirement-10/REQUIREMENT.md#L79) | A | When sharing completes or is cancelled, the app shall retire the temporary copy from further sharing. |
| [10.7.11](../requirements/requirement-10/REQUIREMENT.md#L81) | A | If local reading or rendering fails for a reason other than cancellation, the surface shall report a preparation error. |

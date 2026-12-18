import Foundation
import Testing
#if LEGACY
import ComposableArchitecture
@testable import VisarisInspectApplication
typealias State = SettingsFeature.State
typealias Action = SettingsFeature.Action
#else
import VisarisInspectCore
typealias State = SettingsState
typealias Action = SettingsAction
#endif

struct Profile: Codable, Sendable, Equatable {
    let canaryEnabled, showsProjectSelection, showsCompletedWorkflows, offersCosts: Bool
    let includesOnlineCompletedWorkflows, isConfirmingSignOut, isSigningOut: Bool
}

struct Preference: Decodable, Sendable {
    let history: [Interaction]
}

struct Interaction: Decodable, Sendable {
    let action: Command
    let value: Bool?
}

struct Decision: Codable, Sendable, Equatable {
    let state: Profile
    let showsProjectStage, presentsCompletedWorkflows, offersCostsEnabled: Bool
    let usesDispatchCompletionScope: Bool
    let signOutRequested: Bool
}

struct Clock: Decodable, Sendable {
    let session: Int64?
    let token, now: Int64
}

struct Expiry: Codable, Sendable {
    let effective: Int64
    let expired: Bool
}

func instant(_ milliseconds: Int64) -> Date {
    Date(timeIntervalSinceReferenceDate: Double(milliseconds - 978_307_200_000) / 1000.0)
}

struct Connection: Decodable, Sendable {
    let pool, client, url: String
}


enum Command: String, Codable, Sendable {
    case canaryChanged, showsProjectSelectionChanged, showsCompletedWorkflowsChanged
    case offersCostsChanged, includesOnlineCompletedWorkflowsChanged
    case signOutTapped, signOutConfirmed, signOutCancelled
}

// Compiled against each production action enum. Extra cases require a binding decision.
private func externalName(_ action: Action) -> Command? {
    switch action {
    case .canaryChanged: .canaryChanged
    case .showsProjectSelectionChanged: .showsProjectSelectionChanged
    case .showsCompletedWorkflowsChanged: .showsCompletedWorkflowsChanged
    case .offersCostsChanged: .offersCostsChanged
    case .includesOnlineCompletedWorkflowsChanged: .includesOnlineCompletedWorkflowsChanged
    case .signOutTapped: .signOutTapped
    case .signOutConfirmed: .signOutConfirmed
    case .signOutCancelled: .signOutCancelled
    #if LEGACY
    case .delegate(.signOut): nil
    #else
    case .delegateSignOut: nil
    #endif
    }
}

@MainActor
func observeSettings(_ input: Preference) async throws -> Decision {
    var state = State()
    var signOut = false
    #if LEGACY
    let actions = LockIsolated<[Action]>([])
    let store = StoreOf<SettingsFeature>(initialState: state) {
        SettingsFeature()
        Reduce { _, event in
            actions.withValue { $0.append(event) }
            return .none
        }
    }
    #endif
    for interaction in input.history {
        signOut = false
        let action: Action
        switch interaction.action {
        case .canaryChanged: action = .canaryChanged(try #require(interaction.value))
        case .showsProjectSelectionChanged: action = .showsProjectSelectionChanged(try #require(interaction.value))
        case .showsCompletedWorkflowsChanged: action = .showsCompletedWorkflowsChanged(try #require(interaction.value))
        case .offersCostsChanged: action = .offersCostsChanged(try #require(interaction.value))
        case .includesOnlineCompletedWorkflowsChanged:
            action = .includesOnlineCompletedWorkflowsChanged(try #require(interaction.value))
        case .signOutTapped: action = .signOutTapped
        case .signOutConfirmed: action = .signOutConfirmed
        case .signOutCancelled: action = .signOutCancelled
        }
        try #require(externalName(action) == interaction.action)
        #if LEGACY
        actions.withValue { $0.removeAll(keepingCapacity: true) }
        await store.send(action).finish()
        state = store.state
        let emitted = actions.value
        try #require(emitted.first == action)
        try #require(emitted.count == 1 || emitted == [action, .delegate(.signOut)])
        signOut = emitted.count == 2
        #else
        let next = reduceSettings(state: state, action: action)
        state = next.state
        switch next.effect {
        case .none: break
        case .signOut: signOut = true
        }
        #endif
    }
    return Decision(
        state: Profile(canaryEnabled: state.canaryEnabled, showsProjectSelection: state.showsProjectSelection,
                       showsCompletedWorkflows: state.showsCompletedWorkflows, offersCosts: state.offersCosts,
                       includesOnlineCompletedWorkflows: state.includesOnlineCompletedWorkflows,
                       isConfirmingSignOut: state.isConfirmingSignOut, isSigningOut: state.isSigningOut),
        showsProjectStage: state.showsProjectStage,
        presentsCompletedWorkflows: state.presentsCompletedWorkflows,
        offersCostsEnabled: state.offersCostsEnabled,
        usesDispatchCompletionScope: state.usesDispatchCompletionScope,
        signOutRequested: signOut
    )
}

func observeClock(_ input: Clock) throws -> Expiry {
    #if LEGACY
    let clock = StoredSession(account: SessionAccount(subject: "test"), idToken: "id",
                              accessToken: "access", refreshToken: "refresh",
                              idTokenExpiresAt: instant(input.token),
                              sessionExpiresAt: input.session.map(instant))
    #else
    let clock = SessionClock(idTokenExpiresAt: instant(input.token), sessionExpiresAt: input.session.map(instant))
    #endif
    return Expiry(effective: Int64((clock.localDeadline.timeIntervalSinceReferenceDate * 1000).rounded()) + 978_307_200_000,
                  expired: clock.isExpired(at: instant(input.now)))
}

#if !LEGACY
private func validated(_ input: Connection) throws(RuntimeConfigurationError) -> RuntimeConfiguration {
    try RuntimeConfiguration(cognitoUserPoolIdentifier: input.pool,
                             cognitoAppClientIdentifier: input.client, apiBaseURL: input.url)
}
#endif

func observeConnection(_ input: Connection) throws -> [String: String] {
    do {
        #if LEGACY
        let config = try RuntimeConfiguration(cognitoUserPoolIdentifier: input.pool,
                                              cognitoAppClientIdentifier: input.client, apiBaseURL: input.url)
        #else
        let config = try validated(input)
        #endif
        return ["pool": config.cognitoUserPoolIdentifier, "client": config.cognitoAppClientIdentifier,
                "url": config.apiBaseURL.absoluteString, "region": config.cognitoRegion]
    } catch {
        #if LEGACY
        guard let failure = error as? RuntimeConfigurationError else { throw error }
        #else
        let failure = error
        #endif
        switch failure {
        case .keyEmpty(let value): return ["error": "keyEmpty", "value": value]
        case .userPoolIdentifierUnstructured(let value):
            return ["error": "userPoolIdentifierUnstructured", "value": value]
        case .apiBaseURLUnreadable(let value): return ["error": "apiBaseURLUnreadable", "value": value]
        case .apiBaseURLNotHTTPS(let value): return ["error": "apiBaseURLNotHTTPS", "value": value]
        #if LEGACY
        case .resourceMissing, .resourceMalformed, .keySetMismatch, .keyMissing: throw failure
        #endif
        }
    }
}

import Testing
import Ruler

@Suite
struct GeneratedCases {
    @Test("distance/distance/forward EARS 1.1, 1.2")
    func test_distance_distance_forward_2c363809a9b9() throws {
        let call: (Int, Int) throws -> Int = `Ruler`.`separation`
        let result = try observe("distance/forward", index: 0, count: 5,
                                 permitted: [5]) {
            try call(-2, 3)
        }
        #expect(result.accepted, "Observed \(result.actual)")
    }

    @Test("distance/distance/reverse EARS 1.1, 1.2")
    func test_distance_distance_reverse_f3a4a9b6f619() throws {
        let call: (Int, Int) throws -> Int = `Ruler`.`separation`
        let result = try observe("distance/reverse", index: 1, count: 5,
                                 permitted: [5]) {
            try call(3, -2)
        }
        #expect(result.accepted, "Observed \(result.actual)")
    }

    @Test("distance/distance/same EARS 1.1, 1.2")
    func test_distance_distance_same_72f66a5f53eb() throws {
        let call: (Int, Int) throws -> Int = `Ruler`.`separation`
        let result = try observe("distance/same", index: 2, count: 5,
                                 permitted: [0]) {
            try call(8, 8)
        }
        #expect(result.accepted, "Observed \(result.actual)")
    }

    @Test("distance/distance/one EARS 1.1, 1.2")
    func test_distance_distance_one_89e317b1b86e() throws {
        let call: (Int, Int) throws -> Int = `Ruler`.`separation`
        let result = try observe("distance/one", index: 3, count: 5,
                                 permitted: [1]) {
            try call(0, -1)
        }
        #expect(result.accepted, "Observed \(result.actual)")
    }

    @Test("distance/distance/negative EARS 1.1, 1.2")
    func test_distance_distance_negative_3276b9e2f0bb() throws {
        let call: (Int, Int) throws -> Int = `Ruler`.`separation`
        let result = try observe("distance/negative", index: 4, count: 5,
                                 permitted: [2]) {
            try call(-8, -6)
        }
        #expect(result.accepted, "Observed \(result.actual)")
    }

}

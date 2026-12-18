-- Primitive command port for the frozen store's unchanged EVAL scripts.
-- One isolated key space per native example. No server, sockets or peers.
local json = require("cjson")
local input = json.decode(io.read("*a"))
local db = input.db
local function count(t)
    local n = 0
    for _ in pairs(t) do n = n + 1 end
    return n
end
local function call(op, key, ...)
    local args = {...}
    local k, v = args[1], args[2]
    if op == "TIME" then return {"1800000000", "0"} end
    if op == "EXISTS" then return db[key] and 1 or 0 end
    if op == "GET" then return db[key] or false end
    if op == "SET" then
        -- TIME is fixed for the entire trace. A positive whole-second EX
        -- cannot mature in that interval. This port never tests expiry.
        if #args ~= 1 then
            local ttl = tonumber(args[3])
            assert(#args == 3 and v == "EX" and ttl and ttl > 0 and ttl < math.huge
                and ttl == math.floor(ttl), "unsupported SET expiry")
        end
        db[key] = k
        return "OK"
    end
    if op == "DEL" then
        local deleted = 0
        for _, id in ipairs({key, ...}) do
            if db[id] then db[id] = nil; deleted = deleted + 1 end
        end
        return deleted
    end
    local t = db[key] or {}
    if op == "HGET" then return t[k] or false end
    if op == "SCARD" then return count(t) end
    if op == "HEXISTS" or op == "SISMEMBER" then return t[k] and 1 or 0 end
    if op == "HGETALL" or op == "SMEMBERS" then
        local result = {}
        for id, value in pairs(t) do
            table.insert(result, id)
            if op == "HGETALL" then table.insert(result, value) end
        end
        return result
    end
    if op == "SREM" or op == "HDEL" then
        assert(#args == 1)
        local removed = t[k] and 1 or 0
        t[k] = nil
        if not next(t) then db[key] = nil end
        return removed
    end
    db[key] = t
    if op == "HINCRBY" then
        t[k] = tostring(tonumber(t[k] or "0") + tonumber(v))
        return tonumber(t[k])
    end
    if op == "SADD" or op == "HSETNX" then
        assert(#args == (op == "SADD" and 1 or 2))
        if t[k] then return 0 end
        t[k] = v or true
        return 1
    end
    if op == "HSET" then
        local n = count(t)
        for i=1,#args,2 do t[args[i]] = args[i+1] end
        return count(t) - n
    end
    error("unsupported command " .. op)
end
local script = assert(loadstring(input.script))
setfenv(script, {KEYS=input.keys, ARGV=input.argv, redis={call=call}, cjson=json,
                 string=string, table=table, ipairs=ipairs, pairs=pairs, tonumber=tonumber,
                 tostring=tostring, type=type, next=next, math=math})
io.write(json.encode({reply=script(), db=db}))

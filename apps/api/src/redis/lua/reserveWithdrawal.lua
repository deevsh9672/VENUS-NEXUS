-- Atomic daily withdrawal reservation (Global + Per-User) in integer cents.
-- KEYS[1] = withdrawal:daily:{YYYY-MM-DD}
-- KEYS[2] = withdrawal:user:{userId}:{YYYY-MM-DD}
-- ARGV[1] = amountCents
-- ARGV[2] = globalCapCents (default 5000000 = $50,000.00)
-- ARGV[3] = userCapCents (default 5000000 = $50,000.00)
-- ARGV[4] = ttlSeconds (e.g. 172800 = 48h)

local amount = tonumber(ARGV[1])
local globalCap = tonumber(ARGV[2])
local userCap = tonumber(ARGV[3])
local ttl = tonumber(ARGV[4])

if not amount or amount <= 0 then
  return {0, 'INVALID_AMOUNT', 0}
end

local currentGlobal = tonumber(redis.call('GET', KEYS[1]) or '0')
local currentUser = tonumber(redis.call('GET', KEYS[2]) or '0')

if (currentGlobal + amount) > globalCap then
  return {0, 'GLOBAL_CAP_EXCEEDED', currentGlobal}
end

if (currentUser + amount) > userCap then
  return {0, 'USER_CAP_EXCEEDED', currentUser}
end

local newGlobal = redis.call('INCRBY', KEYS[1], amount)
local newUser = redis.call('INCRBY', KEYS[2], amount)

if redis.call('TTL', KEYS[1]) < 0 then
  redis.call('EXPIRE', KEYS[1], ttl)
end
if redis.call('TTL', KEYS[2]) < 0 then
  redis.call('EXPIRE', KEYS[2], ttl)
end

return {1, newGlobal, newUser}

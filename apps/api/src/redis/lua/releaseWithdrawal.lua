-- Atomic rollback for daily withdrawal reservation (Global + Per-User).
-- Executed when PostgreSQL transaction rolls back or an admin rejects a withdrawal.
-- KEYS[1] = withdrawal:daily:{YYYY-MM-DD}
-- KEYS[2] = withdrawal:user:{userId}:{YYYY-MM-DD}
-- ARGV[1] = amountCents

local amount = tonumber(ARGV[1])
if not amount or amount <= 0 then
  return {0, 0, 0}
end

local currentGlobal = tonumber(redis.call('GET', KEYS[1]) or '0')
local currentUser = tonumber(redis.call('GET', KEYS[2]) or '0')

local newGlobal = currentGlobal - amount
if newGlobal < 0 then newGlobal = 0 end

local newUser = currentUser - amount
if newUser < 0 then newUser = 0 end

redis.call('SET', KEYS[1], newGlobal, 'KEEPTTL')
redis.call('SET', KEYS[2], newUser, 'KEEPTTL')

return {1, newGlobal, newUser}

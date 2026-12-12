import { getDb } from './db'
import { ApiError } from './http'

// Dedicated connection holds the lock across remote/child-process issuance.
// All gateway instances sharing the database share this single issuance slot.
let pending = false
export async function withIssuanceSlot<T>(operation: () => Promise<T>): Promise<T> {
  if (pending) throw new ApiError('Issuance is busy. Try again later.', 429)
  pending = true
  let client
  try {
    client = await getDb().connect()
    const result = await client.query('SELECT pg_try_advisory_lock(73421002) AS acquired')
    if (!result.rows[0].acquired) throw new ApiError('Issuance is busy. Try again later.', 429)
    return await operation()
  } finally {
    // Destroy the connection to release its session lock even on errors.
    client?.release(true)
    pending = false
  }
}

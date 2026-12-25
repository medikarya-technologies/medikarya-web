type DeliveryState = "accepted" | "rejected" | "uncertain"

// Only an explicit authentication refusal is safe to retry. After a timeout
// the first copy may already be in the student's inbox.
export async function deliverWithRefresh<T>(
  session: T,
  send: (session: T) => Promise<Response>,
  refresh: () => Promise<T>,
): Promise<DeliveryState> {
  try {
    let response = await send(session)
    if (response.status === 401) {
      let fresh: T
      try {
        fresh = await refresh()
      } catch {
        return "rejected"
      }
      response = await send(fresh)
    }
    if (response.status >= 400 && response.status < 500) return "rejected"
    const result = await response.json() as { data?: { messageId?: string }; status?: { code?: number } }
    if (response.ok && result.data?.messageId) return "accepted"
    const code = result.status?.code ?? 0
    if (code >= 400 && code < 500) return "rejected"
  } catch {
    return "uncertain"
  }
  return "uncertain"
}

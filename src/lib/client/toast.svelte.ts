// Remote commands don't surface their errors anywhere (unlike forms), so failures are shown
// as toasts. Wrap command calls with `attempt` to report errors automatically.

export type ToastKind = 'error' | 'success' | 'info'

interface Toast {
	id: number
	kind: ToastKind
	message: string
	// Optional link, e.g. to the room of a new message
	href?: string
}

const TOAST_DURATION_MS = 5000

let nextId = 0
const toasts: Toast[] = $state([])

export const getToasts = () => toasts

export const dismissToast = (id: number) => {
	const index = toasts.findIndex((toast) => toast.id === id)
	if (index !== -1) toasts.splice(index, 1)
}

export const toast = (message: string, kind: ToastKind = 'info', href?: string) => {
	const id = nextId++
	toasts.push({ id, kind, message, href })
	setTimeout(() => dismissToast(id), TOAST_DURATION_MS)
}

// Extracts a human readable message from errors thrown by remote functions (HttpError has a
// `body.message`), the Web Crypto API and everything else
export const errorMessage = (error: unknown): string => {
	if (typeof error === 'object' && error !== null) {
		const body = (error as { body?: { message?: unknown } }).body
		if (body && typeof body.message === 'string') return body.message
		if (error instanceof DOMException && error.name === 'OperationError') {
			return 'Decryption failed'
		}
		if (error instanceof Error && error.message) return error.message
	}
	if (typeof error === 'string') return error
	return 'Something went wrong'
}

// The generic 401 of an ended session: the user is being sent to the sign in page anyway
const isSessionEnded = (error: unknown) => {
	const { status, body } = (error ?? {}) as { status?: unknown; body?: { message?: unknown } }
	return status === 401 && body?.message === 'Unauthorized'
}

export const toastError = (error: unknown) => {
	console.error(error)
	if (isSessionEnded(error)) return
	toast(errorMessage(error), 'error')
}

// Runs `fn`, showing a toast if it throws. Returns the result, or undefined on failure
export const attempt = async <T>(fn: () => Promise<T>, successMessage?: string): Promise<T | undefined> => {
	try {
		const result = await fn()
		if (successMessage) toast(successMessage, 'success')
		return result
	} catch (error) {
		toastError(error)
		return undefined
	}
}

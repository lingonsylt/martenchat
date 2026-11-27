
const memberNames: Record<string, Uint8Array | null> = $state({})

export const setMemberName = (id: string, name: Uint8Array) =>
	memberNames[id] = name

export const getMemberName = (id: string) =>
	memberNames[id]

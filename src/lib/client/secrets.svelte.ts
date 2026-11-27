import type { UUID } from "crypto";

type MaybeKey = CryptoKey | null
type KeyMap = Record<UUID, MaybeKey>

interface Secrets {
	masterKey: MaybeKey
	roomKeys: KeyMap
}

const secrets: Secrets = $state({
	masterKey: null,
	roomKeys: {}
});

export const getMasterKey = () => secrets.masterKey

export const setMasterKey = (key: MaybeKey) => secrets.masterKey = key

export const getRoomKey = (roomId: string) =>
	secrets.roomKeys[roomId as UUID]

export const setRoomKey = (roomId: string, key: MaybeKey) =>
	secrets.roomKeys[roomId as UUID] = key

export const clearRoomKey = (roomId: string) => delete secrets.roomKeys[roomId as UUID]

export const clearKeys = () => {
	setMasterKey(null)
	Object.entries(secrets.roomKeys).forEach(((x) => clearRoomKey(x[0])))
}

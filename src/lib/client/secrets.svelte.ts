import type { UUID } from "crypto";

type KeyMap = Record<UUID, CryptoKey | null>

interface Secrets {
	masterKey: CryptoKey | null
	roomKeys: KeyMap
}

export const secrets: Secrets = $state({
	masterKey: null,
	roomKeys: {}
});

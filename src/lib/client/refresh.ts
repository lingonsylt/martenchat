// Runs a remote command, then refreshes the given queries.
// (In SvelteKit 3, `command().updates(query)` only requests a refresh, which the command has to
// handle on the server with `requested()`; refreshing on the client keeps commands simple)
export const thenRefresh = async <T>(
	command: Promise<T>,
	...queries: { refresh(): Promise<unknown> }[]
): Promise<T> => {
	const result = await command;
	await Promise.all(queries.map((query) => query.refresh()));
	return result;
};

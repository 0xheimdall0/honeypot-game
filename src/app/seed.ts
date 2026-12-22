/** `?test` makes every start the same, for the browser tests. */
export const testing = new URLSearchParams(location.search).has('test');
export const newSeed = (): number => (testing ? 1 : crypto.getRandomValues(new Int32Array(1))[0]!);

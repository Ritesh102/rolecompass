// @ts-nocheck
/** Unwrap default-exported CJS modules under NodeNext / bundlers. */
export function cjsCallable<T extends (...args: never[]) => unknown>(mod: T | { default: T }): T {
  if (typeof mod === "function") return mod;
  return (mod as { default: T }).default;
}

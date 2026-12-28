// DSH Go prompt-context.js · AGPL-3.0 · 8d197d8a9f0f77bdcaf953cc5c05e514425a1032
export const contextJson = v => JSON.stringify(v).replaceAll('<', '\\u003c').replaceAll('>', '\\u003e').replaceAll('&', '\\u0026');

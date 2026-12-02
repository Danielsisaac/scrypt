import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

type RewriterPackage = typeof import("scrypt-rewriter");
const importRuntimeModule = new Function("specifier", "return import(specifier)") as (specifier: string) => Promise<RewriterPackage>;

export function loadRewriterPackage() {
  const packagePath = resolve(process.cwd(), "..", "scrypt_rewriter", "dist", "index.js");
  return importRuntimeModule(pathToFileURL(packagePath).href);
}

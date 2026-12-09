function checkSwc() {
  try {
    const swc = require("@swc/core");
    const { target } = swc.getBinaryMetadata();
    if (!target) throw new Error("SWC did not load a native binding.");
    swc.parseSync("export const ready: boolean = true;", { syntax: "typescript" });
    return { version: swc.version, target };
  } catch (error) {
    const causes = Array.isArray(error.cause) ? error.cause : [error.cause];
    const cacheError = causes.find((cause) => cause?.code === "ERR_SWC_NATIVE_CACHE");
    const detail = cacheError ?? error;
    const hint = cacheError
      ? "Check the cache owner and permissions for the account running this command. For a custom cache, set SWC_NATIVE_BINDING_CACHE to a private, writable absolute path owned by that account."
      : "Run pnpm install --frozen-lockfile for this OS and architecture, including optional native dependencies.";
    throw new Error(
      `[check:swc] ${process.platform}/${process.arch} with Node ${process.version}: ${detail.message}\n${hint}`,
      { cause: error },
    );
  }
}

module.exports = checkSwc;

if (require.main === module) {
  try {
    const { version, target } = checkSwc();
    console.log(`[check:swc] SWC ${version} (${target}) parsed TypeScript successfully.`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

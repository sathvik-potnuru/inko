declare module "pdf-lib/dist/pdf-lib.min.js" {
  export * from "pdf-lib";
  const all: typeof import("pdf-lib");
  export default all;
}

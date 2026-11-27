/**
 * fit-file-parser ships no types. Minimal declaration for the surface this
 * codebase uses: a constructor taking options, with a callback-based parse().
 */
declare module "fit-file-parser" {
  export default class FitParser {
    constructor(options?: Record<string, unknown>);
    parse(
      content: ArrayBuffer,
      cb: (err: Error | null, data: any) => void
    ): void;
  }
}

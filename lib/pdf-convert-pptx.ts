import type PptxGenJS from "pptxgenjs";
let script: Promise<typeof PptxGenJS> | undefined;
export function browserPowerPoint(): Promise<typeof PptxGenJS> {
  if (!script)
    script = new Promise((resolve, reject) => {
      const el = document.createElement("script");
      el.src = "/ocr-assets/pptxgen.bundle.js";
      el.async = true;
      el.onload = () => {
        const api = window as unknown as {
          pptxgen?: typeof PptxGenJS;
          PptxGenJS?: typeof PptxGenJS;
        };
        const Constructor = api.pptxgen || api.PptxGenJS;
        if (!Constructor) {
          script = undefined;
          reject(new Error("PowerPoint browser engine did not initialize."));
        } else resolve(Constructor);
      };
      el.onerror = () => {
        script = undefined;
        el.remove();
        reject(
          new Error("The local PowerPoint browser engine could not load."),
        );
      };
      document.head.appendChild(el);
    });
  return script;
}

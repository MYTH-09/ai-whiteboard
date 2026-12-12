import { toast } from "sonner";
import {
  defaultHandleExternalTextContent,
  defaultHandleExternalTldrawContent,
  type Editor,
  type TLUiOverrides,
} from "tldraw";

const disabledActions = [
  "insert-media",
  "image-replace",
  "insert-embed",
  "convert-to-embed",
  "convert-to-bookmark",
  "download-original",
  "flatten-to-image",
  "export-as-svg",
  "export-as-png",
  "export-all-as-svg",
  "export-all-as-png",
  "copy-as-svg",
  "copy-as-png",
  "print",
  "toggle-transparent",
  "toggle-dark-mode",
];

export const canvasUiOverrides: TLUiOverrides = {
  actions(_editor, actions) {
    for (const id of disabledActions) delete actions[id];
    return actions;
  },
  tools(_editor, tools) {
    delete tools.asset;
    delete tools.embed;
    return tools;
  },
};

export function configureCanvasContent(editor: Editor) {
  const rejectMedia = () => {
    toast.info("Canvas media and file imports are unavailable.", {
      id: "unsupported-canvas-content",
    });
  };

  editor.registerExternalAssetHandler("file", null);
  editor.registerExternalAssetHandler("url", null);
  editor.registerExternalContentHandler("files", rejectMedia);
  editor.registerExternalContentHandler("file-replace", rejectMedia);
  editor.registerExternalContentHandler("svg-text", rejectMedia);
  editor.registerExternalContentHandler("embed", rejectMedia);
  editor.registerExternalContentHandler("excalidraw", rejectMedia);
  editor.registerExternalContentHandler("url", ({ url, point }) =>
    defaultHandleExternalTextContent(editor, { text: url, point }),
  );
  editor.registerExternalContentHandler("tldraw", (info) => {
    const { content } = info;
    if (
      content.assets.length > 0 ||
      content.shapes.some(({ type }) =>
        ["image", "video", "bookmark", "embed"].includes(type),
      )
    ) {
      rejectMedia();
      return;
    }
    return defaultHandleExternalTldrawContent(editor, info);
  });
}

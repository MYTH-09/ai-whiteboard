import {
  defaultAssetUtils,
  defaultBindingUtils,
  defaultShapeUtils,
  useTLStore,
  type TLAssetStore,
} from "tldraw";

const disabledAssetStore: TLAssetStore = {
  async upload() {
    throw new Error("Canvas asset uploads are unavailable.");
  },
  resolve: () => null,
};

// This store belongs to a single mounted board. Step 4 can supply a sync store
// to the same editor presentation.
export function useBoardDocument() {
  return useTLStore({
    shapeUtils: defaultShapeUtils,
    bindingUtils: defaultBindingUtils,
    assetUtils: defaultAssetUtils,
    assets: disabledAssetStore,
  });
}

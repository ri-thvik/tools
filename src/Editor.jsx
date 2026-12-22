import ScreenshotEditor from "./creative/ScreenshotEditor";
import TextOnImage from "./creative/TextOnImage";
import ThumbnailMaker from "./creative/ThumbnailMaker";
import SocialPostMaker from "./creative/SocialPostMaker";
import CollageMaker from "./creative/CollageMaker";
import MemeGenerator from "./creative/MemeGenerator";
import LogoMaker from "./creative/LogoMaker";
import ImageOverlay from "./creative/ImageOverlay";
import QRCodeMaker from "./creative/QRCodeMaker";

/*
 * Each creative tool gets its own purpose-built workspace. Shared primitives
 * (upload, canvas export, history, form controls) live in ./creative/kit.
 * Do not route unrelated tools to the same editor.
 */
const EDITORS = {
  26: ScreenshotEditor,
  68: QRCodeMaker,
  101: TextOnImage,
  102: ThumbnailMaker,
  103: SocialPostMaker,
  104: CollageMaker,
  105: MemeGenerator,
  106: LogoMaker,
  115: ImageOverlay,
};

export default function Editor({ id }) {
  const Component = EDITORS[id];
  return Component ? (
    <Component />
  ) : (
    <p className="err">No editor is configured for this tool.</p>
  );
}

import { Composition } from "remotion";
import { Film } from "./Film";
import { Test } from "./Test";
import { LastHuman } from "./last/LastHuman";
import { FaceTest } from "./toolkit/FaceTest";
import { StickTest } from "./stick/StickTest";
import { StickDemo } from "./stick/StickDemo";
import { OneDollar } from "./stick/OneDollar";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition id="Film" component={Film} durationInFrames={1200} fps={30} width={1920} height={1080} />
      <Composition id="FilmPreview" component={Film} durationInFrames={1200} fps={30} width={960} height={540} />
      <Composition id="Test" component={Test as any} durationInFrames={60} fps={30} width={1280} height={720} defaultProps={{ cam: 0, clip: "idle" }} />
      <Composition id="LastHuman" component={LastHuman} durationInFrames={960} fps={24} width={720} height={1280} />
      <Composition id="LastPreview" component={LastHuman} durationInFrames={960} fps={24} width={360} height={640} />
      <Composition id="FaceTest" component={FaceTest as any} durationInFrames={48} fps={24} width={600} height={600} defaultProps={{ expr: "sad" }} />
      <Composition id="StickTest" component={StickTest as any} durationInFrames={90} fps={30} width={1280} height={1280} defaultProps={{ sheet: 0 }} />
      <Composition id="StickDemo" component={StickDemo} durationInFrames={510} fps={30} width={720} height={1280} />
      <Composition id="OneDollar" component={OneDollar} durationInFrames={1380} fps={30} width={720} height={1280} />
    </>
  );
};

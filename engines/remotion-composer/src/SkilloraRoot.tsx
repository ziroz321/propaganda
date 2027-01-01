import React from "react";
import { Composition } from "remotion";
import { SkilloraPromo } from "./SkilloraPromo";

export const SkilloraRoot: React.FC = () => {
  return (
    <Composition
      id="SkilloraPromo"
      component={SkilloraPromo}
      durationInFrames={1473}
      fps={30}
      width={1440}
      height={1080}
    />
  );
};

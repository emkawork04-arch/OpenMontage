import React from 'react';
import { Composition } from 'remotion';
import { MemeVideoComposition } from './MemeVideoComposition';
import { defaultMemeVideoProps, MemeVideoSchema, MemeVideoProps } from './config/memeVideoConfig';

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="MemeEditorialVideo"
      component={MemeVideoComposition}
      schema={MemeVideoSchema}
      defaultProps={defaultMemeVideoProps}
      durationInFrames={1}
      fps={defaultMemeVideoProps.fps}
      width={defaultMemeVideoProps.width}
      height={defaultMemeVideoProps.height}
      // duration always follows the scenes (also when props come from --props=file.json)
      calculateMetadata={({ props }: { props: MemeVideoProps }) => ({
        durationInFrames: props.scenes.reduce((sum, s) => sum + s.durationInFrames, 0),
        fps: props.fps,
        width: props.width,
        height: props.height,
      })}
    />
  );
};

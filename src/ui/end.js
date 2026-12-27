/* Ending the match being played, from iPhone: asked first, wherever it is asked for (the scoreboard, Playing Now), and then
   ended as it stands (umpire.js end): not finished, or won by one side where the other couldn’t go on.

     const [end, sheet] = useEnd(match);
     … {sheet} last over the screen */
import { useEffect } from 'react';
import { sideLabels } from '../core/match';
import { previewMenu } from '../preview';
import { end } from '../umpire';
import { useAsk } from './ask';

export const retiredWords = (label) => `${{ Us: 'We', Them: 'They' }[label] || label} Retired`;

export function useEnd(match) {
  const [ask, sheet] = useAsk();
  const asks = () => ask(match && match.won ? {
    title: 'End This Match?',
    message: 'The score so far is saved in Matches. If someone couldn’t go on, the other side wins.',
    confirm: 'End as Not Finished',
    onConfirm: () => end(),
    also: sideLabels(match.setup).map((label, side) => ({ words: retiredWords(label), onPress: () => end(side) })),
  } : { title: 'End This Match?', message: 'No points have been played, so it won’t be saved.', confirm: 'End Match', onConfirm: () => end() });
  useEffect(() => { if (previewMenu === 'end') asks(); }, []);
  return [asks, sheet];
}

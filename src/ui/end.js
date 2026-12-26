/* Ending the match being played, from iPhone: asked first, wherever it is asked for (the scoreboard, Playing Now), and then
   ended as it stands (umpire.js end).

     const [end, sheet] = useEnd(match);
     … {sheet} last over the screen */
import { useEffect } from 'react';
import { previewMenu } from '../preview';
import { end } from '../umpire';
import { useAsk } from './ask';

export function useEnd(match) {
  const [ask, sheet] = useAsk();
  const message = match && match.won ? 'The score as it stands is kept in Matches.' : 'No point has been played, so it isn’t kept.';
  const asks = () => ask({ title: 'End This Match?', message, confirm: 'End Match', onConfirm: end });
  useEffect(() => { if (previewMenu === 'end') asks(); }, []);
  return [asks, sheet];
}

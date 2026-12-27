import { SPOTS } from '../docs/js/wave.js'; export const spotFor = l => ({ ...SPOTS[l.spot || 'point'], sections: l.sections, patience: l.patience ?? 1.4 });

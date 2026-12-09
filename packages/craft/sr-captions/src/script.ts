// The build turns this into a file a page can load with a script tag, with no setup call. The
// engine stays a separate file that loads on demand.
import { defineSrCaptions } from './element.js';

defineSrCaptions();

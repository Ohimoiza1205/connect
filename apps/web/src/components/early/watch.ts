export interface Early {
  /** The last press: a button, or a form with the button that sent it. */
  press: { el: HTMLElement; by: HTMLElement | null; at: number } | null;
  /** Fields that were filled in, with what they held. */
  typed: Map<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement, string | boolean>;
  /** Set by the page once it runs: something new was noted. */
  noted?: () => void;
  forget: () => void;
}

/** After this long a press is no longer what the person wants. */
export const TOO_LATE = 20_000;

/**
 * Runs before anything else, so it is plain and short. React stops clicks and typing in a part of
 * the page that is still on its way, so this hears them first. When React can bring that part to life
 * during the press it does, and the press is done; so a click is only judged right after it. What has
 * no React properties by then was pressed too early. A page comes alive in parts, so this goes on
 * listening; for a part that is alive it does nothing.
 */
export const WATCH = `(()=>{
const w=window,early={press:null,typed:new Map()};
const alive=el=>Object.keys(el).some(k=>k.startsWith("__reactProps"));
const mark=p=>p&&(p.by||p.el);
early.forget=()=>{const m=mark(early.press);if(m)m.removeAttribute("data-early");early.press=null};
const note=(el,by)=>{early.forget();const mine=early.press={el,by,at:Date.now()};
mark(mine).setAttribute("data-early","");
setTimeout(()=>{if(early.press===mine)early.forget()},${TOO_LATE});
if(early.noted)early.noted()};
w.addEventListener("click",e=>{const b=e.target.closest&&e.target.closest("button");
if(b&&!b.disabled&&(b.type==="button"||!b.form)&&!alive(b))setTimeout(()=>{if(!alive(b))note(b,null)})},true);
w.addEventListener("submit",e=>{if(e.target.hasAttribute("action")||alive(e.target))return;e.preventDefault();note(e.target,e.submitter)});
w.addEventListener("input",e=>{const f=e.target;if(!("value" in f))return;if(alive(f)){early.typed.delete(f);return}
early.typed.set(f,f.type==="checkbox"||f.type==="radio"?f.checked:f.value);if(early.noted)early.noted()},true);
w.addEventListener("pagehide",()=>{early.forget();early.typed.clear()});
w.__early=early})()`;

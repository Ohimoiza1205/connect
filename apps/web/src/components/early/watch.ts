export interface Early {
  /** The last press: a button, or a form with the button that sent it. */
  press: { el: HTMLElement; by: HTMLElement | null; at: number } | null;
  typed: Set<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>;
  stop: () => void;
}

/**
 * Runs before anything else, so it is plain and short. Once React listens to the document it deals
 * with presses itself, also while it is still starting, so nothing may be noted twice.
 */
export const WATCH = `(()=>{
const d=document,early={press:null,typed:new Set()};
const react=()=>Object.keys(d).some(k=>k.startsWith("_reactListening"));
const note=(el,by)=>{const old=early.press;if(old)(old.by||old.el).removeAttribute("data-early");
early.press={el,by,at:Date.now()};(by||el).setAttribute("data-early","")};
const click=e=>{if(react())return;const b=e.target.closest&&e.target.closest("button");
if(b&&!b.disabled&&(b.type==="button"||!b.form))note(b,null)};
const submit=e=>{if(react()||e.target.hasAttribute("action"))return;e.preventDefault();note(e.target,e.submitter)};
const input=e=>{if(!react()&&"value" in e.target)early.typed.add(e.target)};
d.addEventListener("click",click,true);d.addEventListener("submit",submit,true);d.addEventListener("input",input,true);
early.stop=()=>{d.removeEventListener("click",click,true);d.removeEventListener("submit",submit,true);d.removeEventListener("input",input,true)};
window.__early=early})()`;

// Applies the saved dashboard/recruitment theme before first paint to avoid
// a flash of the wrong theme. "system" (or no saved value) follows prefers-color-scheme.
export const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem("debsoc-theme");var d=t==="dark"||((!t||t==="system")&&window.matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.toggle("dark",d);}catch(e){}})();`;

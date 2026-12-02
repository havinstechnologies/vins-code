// Migration shim: this code began as plain JavaScript that reads element-specific
// properties (input.value, el.dataset, event.target.closest, window.customGlobal...)
// without casting. These index signatures let that code type-check as it is.
// Remove them file by file as the code gets precise DOM types.
interface EventTarget {
  [key: string]: any;
}
interface Event {
  [key: string]: any;
}

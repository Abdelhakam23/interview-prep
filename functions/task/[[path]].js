import { handle } from "../_lib/page.js";

export const onRequestGet = (context) => handle(context, "c");
export const onRequestHead = (context) => handle(context, "c");
